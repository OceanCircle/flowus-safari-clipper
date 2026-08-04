import type { Image, Node, Parent, Root } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import type { AssetManifestItem } from "./model";

const parser = unified().use(remarkParse).use(remarkGfm);

export function parseMarkdown(markdown: string): Root {
  return parser.parse(markdown) as Root;
}

export async function buildAssetManifest(
  root: Root,
  baseUrl?: string
): Promise<AssetManifestItem[]> {
  const images = collectImages(root);
  const seen = new Set<string>();
  const assets: AssetManifestItem[] = [];

  for (const image of images) {
    const sourceUrl = normalizeUrl(image.url, baseUrl);
    if (!sourceUrl || seen.has(sourceUrl)) {
      continue;
    }
    seen.add(sourceUrl);
    const sourceHash = await sha256(sourceUrl);
    assets.push({
      id: sourceHash.slice(0, 16),
      sourceUrl,
      sourceHash,
      alt: image.alt ?? "",
      title: image.title ?? "",
      status: "pending"
    });
  }

  return assets;
}

export function collectImageUrls(root: Root, baseUrl?: string): string[] {
  return collectImages(root)
    .map((image) => normalizeUrl(image.url, baseUrl))
    .filter((url): url is string => Boolean(url));
}

export function normalizeAstUrls(root: Root, baseUrl: string): Root {
  visit(root, (node) => {
    if (node.type === "image" || node.type === "link") {
      const target = node as Image | (Node & { url: string });
      const normalized = normalizeUrl(target.url, baseUrl);
      target.url = normalized;
    }
  });
  return root;
}

function collectImages(node: Node): Image[] {
  const result: Image[] = [];
  if (node.type === "image") {
    result.push(node as Image);
  }
  if ("children" in node && Array.isArray((node as Parent).children)) {
    for (const child of (node as Parent).children) {
      result.push(...collectImages(child));
    }
  }
  return result;
}

function visit(node: Node, visitor: (node: Node) => void): void {
  visitor(node);
  if ("children" in node && Array.isArray((node as Parent).children)) {
    for (const child of (node as Parent).children) {
      visit(child, visitor);
    }
  }
}

function normalizeUrl(value: string, baseUrl?: string): string {
  try {
    const url = baseUrl ? new URL(value, baseUrl) : new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return "";
    }
    url.hash = "";
    return url.toString();
  } catch {
    return "";
  }
}

export async function sha256(value: string | ArrayBuffer): Promise<string> {
  const bytes =
    typeof value === "string" ? new TextEncoder().encode(value) : new Uint8Array(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
