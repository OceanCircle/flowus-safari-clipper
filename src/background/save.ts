import { markdownAstToFlowUsBlocks, sourceMetadataBlocks } from "../shared/flowus/blocks";
import {
  FlowUsApiError,
  FlowUsClient,
  plainRichText
} from "../shared/flowus/client";
import type {
  FlowUsBlock,
  FlowUsDatabase
} from "../shared/flowus/types";
import {
  buildAssetManifest,
  normalizeAstUrls,
  parseMarkdown,
  sha256
} from "../shared/markdown";
import type {
  FlowUsConfig,
  SaveClipInput,
  SaveClipResult,
  SourceMetadata,
  UploadedAsset
} from "../shared/model";

const MAX_BLOCKS_PER_REQUEST = 100;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "image/bmp",
  "image/tiff"
]);

export class PartialSaveError extends Error {
  constructor(
    message: string,
    readonly pageId: string,
    readonly code?: string,
    readonly requestId?: string
  ) {
    super(message);
    this.name = "PartialSaveError";
  }
}

export async function saveClipToFlowUs(
  input: SaveClipInput,
  config: FlowUsConfig,
  imagePermissionDenied: boolean,
  fetcher: typeof fetch = fetch
): Promise<SaveClipResult> {
  if (!config.token.trim()) {
    throw new Error("请先配置 FlowUS Token");
  }
  const client = new FlowUsClient(config.token.trim(), fetcher);
  const title = input.title.trim() || "未命名剪藏";
  const parentPageId = config.parentPageId.trim() || undefined;
  const page = await createClipPage(
    client,
    input.saveJobId,
    title,
    parentPageId,
    input.source,
    input.addedAt || new Date().toISOString()
  );

  const warnings: string[] = [];
  const root = normalizeAstUrls(parseMarkdown(input.markdown), input.source.url);
  const assets = await buildAssetManifest(root, input.source.url);
  const uploaded = new Map<string, UploadedAsset>();

  if (input.copyImages && config.copyImages && imagePermissionDenied) {
    warnings.push("未授予图片来源访问权限，图片已保留原链接");
  } else if (input.copyImages && config.copyImages) {
    for (const asset of assets) {
      try {
        const result = await uploadImage(client, asset.sourceUrl, page.id, fetcher);
        uploaded.set(asset.sourceUrl, result);
      } catch (error) {
        warnings.push(
          `${asset.alt || asset.sourceUrl}: ${
            error instanceof Error ? error.message : "图片复制失败"
          }`
        );
      }
    }
  }

  const blocks = [
    ...sourceMetadataBlocks(
      input.source.canonicalUrl || input.source.url,
      input.source.author,
      input.source.publishedAt
    ),
    ...markdownAstToFlowUsBlocks(root, uploaded)
  ];

  try {
    for (const batch of chunk(blocks, MAX_BLOCKS_PER_REQUEST)) {
      await client.appendChildren(page.id, batch);
    }
  } catch (error) {
    if (error instanceof FlowUsApiError) {
      throw new PartialSaveError(error.message, page.id, error.code, error.requestId);
    }
    throw new PartialSaveError(
      error instanceof Error ? error.message : "内容写入失败",
      page.id
    );
  }

  return {
    pageId: page.id,
    pageUrl: page.url,
    uploadedAssets: uploaded.size,
    externalAssets: assets.length - uploaded.size,
    warnings
  };
}

async function createClipPage(
  client: FlowUsClient,
  saveJobId: string,
  title: string,
  parentPageId: string | undefined,
  source: SourceMetadata,
  addedAt: string
) {
  try {
    return await client.createPage({
      title,
      parentPageId,
      idempotencyKey: await pageIdempotencyKey(
        saveJobId,
        title,
        parentPageId,
        "page"
      )
    });
  } catch (error) {
    if (!parentPageId || !isDatabasePagePropertiesError(error)) {
      throw error;
    }
  }

  let database;
  try {
    database = await client.getDatabase(parentPageId);
  } catch (error) {
    if (error instanceof FlowUsApiError && error.status === 403) {
      throw new FlowUsApiError(
        "目标是 FlowUS 数据库，请为 Integration 开启 databases.read 权限",
        error.status,
        "database_read_required",
        error.requestId
      );
    }
    throw error;
  }
  const titlePropertyName = Object.entries(database.properties).find(
    ([, property]) => property.type === "title"
  )?.[0];
  if (!titlePropertyName) {
    throw new FlowUsApiError(
      "目标 FlowUS 数据库缺少标题字段",
      400,
      "database_title_property_missing"
    );
  }
  const properties = databaseClipProperties(database, source, addedAt);

  return client.createPage({
    title,
    parentDatabaseId: parentPageId,
    titlePropertyName,
    properties,
    idempotencyKey: await pageIdempotencyKey(
      saveJobId,
      title,
      parentPageId,
      "database",
      properties
    )
  });
}

function databaseClipProperties(
  database: FlowUsDatabase,
  source: SourceMetadata,
  addedAt: string
): Record<string, unknown> {
  const properties: Record<string, unknown> = {};
  const sourceUrl = source.canonicalUrl || source.url;
  const tags = source.tags?.length
    ? source.tags
    : source.siteName.trim()
      ? [source.siteName.trim()]
      : [];

  addDatabaseProperty(database, properties, "原文链接", ["url"], () => ({
    type: "url",
    url: sourceUrl
  }));
  addDatabaseProperty(
    database,
    properties,
    "标签",
    ["multi_select", "select"],
    (type) =>
      type === "multi_select"
        ? {
            type,
            multi_select: tags.map((name) => ({ name }))
          }
        : {
            type,
            select: tags[0] ? { name: tags[0] } : null
          },
    tags.length > 0
  );
  addDatabaseProperty(
    database,
    properties,
    "作者",
    ["select", "rich_text"],
    (type) =>
      type === "select"
        ? {
            type,
            select: { name: source.author }
          }
        : {
            type,
            rich_text: [plainRichText(source.author)]
          },
    Boolean(source.author.trim())
  );
  addDatabaseProperty(database, properties, "添加时间", ["date"], () => ({
    type: "date",
    date: {
      start: addedAt,
      end: null,
      time_zone: null
    }
  }));

  return properties;
}

function addDatabaseProperty(
  database: FlowUsDatabase,
  output: Record<string, unknown>,
  name: string,
  supportedTypes: string[],
  value: (type: string) => unknown,
  enabled = true
): void {
  if (!enabled) {
    return;
  }
  const entry = Object.entries(database.properties).find(
    ([propertyName, property]) =>
      propertyName.trim() === name &&
      supportedTypes.includes(property.type)
  );
  if (!entry) {
    return;
  }
  output[entry[0]] = value(entry[1].type);
}

function isDatabasePagePropertiesError(error: unknown): boolean {
  return (
    error instanceof FlowUsApiError &&
    error.status === 400 &&
    (error.code === "invalid_database_page_properties" ||
      error.message.toLowerCase().includes("invalid database page properties"))
  );
}

async function uploadImage(
  client: FlowUsClient,
  sourceUrl: string,
  pageId: string,
  fetcher: typeof fetch
): Promise<UploadedAsset> {
  const response = await fetcher.call(
    globalThis,
    sourceUrl,
    {
      method: "GET",
      credentials: "omit",
      referrerPolicy: "no-referrer"
    }
  );
  if (!response.ok) {
    throw new Error(`源图片下载失败: HTTP ${response.status}`);
  }
  const blob = await response.blob();
  const contentType = normalizeContentType(blob.type || response.headers.get("content-type"));
  if (!IMAGE_TYPES.has(contentType)) {
    throw new Error(`不支持的图片类型: ${contentType || "unknown"}`);
  }
  if (blob.size < 1 || blob.size > MAX_IMAGE_BYTES) {
    throw new Error(`图片大小超出 1 B-20 MB 范围: ${blob.size} B`);
  }
  const upload = await client.createUpload({
    filename: fileNameFor(sourceUrl, contentType),
    contentType,
    contentLength: blob.size,
    pageId
  });
  await client.uploadBytes(upload, blob);
  return {
    sourceUrl,
    ossName: upload.oss_name,
    contentType,
    size: blob.size,
    byteHash: await sha256(await blob.arrayBuffer())
  };
}

function normalizeContentType(value: string | null): string {
  return (value || "").split(";", 1)[0].trim().toLowerCase();
}

function fileNameFor(sourceUrl: string, contentType: string): string {
  const extensionByType: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/gif": ".gif",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
    "image/bmp": ".bmp",
    "image/tiff": ".tiff"
  };
  let name = "";
  try {
    name = decodeURIComponent(new URL(sourceUrl).pathname.split("/").pop() || "");
  } catch {
    name = "";
  }
  name = name.replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^-+|-+$/g, "");
  const extension = extensionByType[contentType] || "";
  if (!name) {
    return `image-${crypto.randomUUID().slice(0, 8)}${extension}`;
  }
  if (!/\.[a-z0-9]{2,5}$/i.test(name)) {
    name += extension;
  }
  return name.slice(0, 120);
}

function chunk<T>(items: T[], size: number): T[][] {
  const batches: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    batches.push(items.slice(index, index + size));
  }
  return batches;
}

export function chunkBlocks(blocks: FlowUsBlock[]): FlowUsBlock[][] {
  return chunk(blocks, MAX_BLOCKS_PER_REQUEST);
}

async function pageIdempotencyKey(
  saveJobId: string,
  title: string,
  parentPageId: string | undefined,
  parentType: "page" | "database",
  properties?: Record<string, unknown>
): Promise<string> {
  return sha256(
    JSON.stringify({
      saveJobId,
      title,
      parentPageId: parentPageId ?? null,
      parentType,
      properties: properties ?? null
    })
  );
}
