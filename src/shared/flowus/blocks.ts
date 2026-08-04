import type { Image, List, Node, Parent, Root, Table } from "mdast";
import type { UploadedAsset } from "../model";
import type { FlowUsBlock, RichTextInput } from "./types";

const MAX_RICH_TEXT_CHARS = 2000;

interface InlineStyle {
  bold: boolean;
  italic: boolean;
  strikethrough: boolean;
  code: boolean;
  link: string | null;
}

const defaultStyle: InlineStyle = {
  bold: false,
  italic: false,
  strikethrough: false,
  code: false,
  link: null
};

export function markdownAstToFlowUsBlocks(
  root: Root,
  uploadedAssets: Map<string, UploadedAsset> = new Map()
): FlowUsBlock[] {
  return convertBlockChildren(root.children, uploadedAssets);
}

export function sourceMetadataBlocks(
  sourceUrl: string,
  author: string,
  publishedAt: string
): FlowUsBlock[] {
  const metadata: RichTextInput[] = [
    ...textSegments("来源: ", defaultStyle),
    ...textSegments(sourceUrl, { ...defaultStyle, link: sourceUrl })
  ];
  if (author) {
    metadata.push(...textSegments(`\n作者: ${author}`, defaultStyle));
  }
  if (publishedAt) {
    metadata.push(...textSegments(`\n发布时间: ${publishedAt}`, defaultStyle));
  }
  return [
    textBlock("paragraph", metadata),
    {
      object: "block",
      type: "divider",
      divider: {}
    }
  ];
}

function convertBlockChildren(
  nodes: Node[],
  uploadedAssets: Map<string, UploadedAsset>
): FlowUsBlock[] {
  const blocks: FlowUsBlock[] = [];
  for (const node of nodes) {
    blocks.push(...convertBlock(node, uploadedAssets));
  }
  return blocks;
}

function convertBlock(
  node: Node,
  uploadedAssets: Map<string, UploadedAsset>
): FlowUsBlock[] {
  switch (node.type) {
    case "paragraph":
      return convertParagraph(node as Parent, uploadedAssets);
    case "heading": {
      const depth = Math.min(3, Math.max(1, Number((node as { depth?: number }).depth ?? 2)));
      return [textBlock(`heading_${depth}`, toRichText((node as Parent).children))];
    }
    case "blockquote":
      return [textBlock("quote", toRichText(flattenParagraphChildren(node as Parent)))];
    case "code": {
      const code = node as { value?: string; lang?: string | null };
      return [
        {
          object: "block",
          type: "code",
          code: {
            rich_text: textSegments(code.value ?? "", { ...defaultStyle, code: true }),
            language: normalizeCodeLanguage(code.lang)
          }
        }
      ];
    }
    case "thematicBreak":
      return [{ object: "block", type: "divider", divider: {} }];
    case "image": {
      const image = node as Image;
      if (isHttpUrl(image.url)) {
        return [imageBlock(image, uploadedAssets)];
      }
      return image.alt
        ? [textBlock("paragraph", textSegments(image.alt, defaultStyle))]
        : [];
    }
    case "list":
      return convertList(node as List, uploadedAssets);
    case "table":
      return [convertTable(node as Table)];
    case "html": {
      const text = stripHtml((node as { value?: string }).value ?? "");
      return text ? [textBlock("paragraph", textSegments(text, defaultStyle))] : [];
    }
    default: {
      if ("children" in node) {
        const richText = toRichText((node as Parent).children);
        return richText.length ? [textBlock("paragraph", richText)] : [];
      }
      return [];
    }
  }
}

function convertParagraph(
  node: Parent,
  uploadedAssets: Map<string, UploadedAsset>
): FlowUsBlock[] {
  const blocks: FlowUsBlock[] = [];
  let inlineBuffer: Node[] = [];

  const flushInline = () => {
    const richText = toRichText(inlineBuffer);
    if (richText.length) {
      blocks.push(textBlock("paragraph", richText));
    }
    inlineBuffer = [];
  };

  for (const child of node.children) {
    if (child.type === "image") {
      flushInline();
      const image = child as Image;
      if (isHttpUrl(image.url)) {
        blocks.push(imageBlock(image, uploadedAssets));
      } else if (image.alt) {
        blocks.push(textBlock("paragraph", textSegments(image.alt, defaultStyle)));
      }
    } else {
      inlineBuffer.push(child);
    }
  }
  flushInline();
  return blocks.length ? blocks : [textBlock("paragraph", textSegments(" ", defaultStyle))];
}

function convertList(
  list: List,
  uploadedAssets: Map<string, UploadedAsset>
): FlowUsBlock[] {
  const type = list.ordered ? "numbered_list_item" : "bulleted_list_item";
  return list.children.map((item) => {
    const firstParagraph = item.children.find((child) => child.type === "paragraph") as
      | Parent
      | undefined;
    const nested = item.children.filter((child) => child !== firstParagraph);
    const block = textBlock(type, toRichText(firstParagraph?.children ?? []));
    const children = convertBlockChildren(nested, uploadedAssets);
    if (children.length) {
      block.children = children;
    }
    return block;
  });
}

function convertTable(table: Table): FlowUsBlock {
  const width = Math.max(
    1,
    ...table.children.map((row) => row.children.length)
  );
  const rows: FlowUsBlock[] = table.children.map((row) => ({
    object: "block",
    type: "table_row",
    table_row: {
      cells: Array.from({ length: width }, (_, index) =>
        toRichText(row.children[index]?.children ?? [])
      )
    }
  }));
  return {
    object: "block",
    type: "table",
    table: {
      table_width: width,
      has_column_header: true,
      has_row_header: false
    },
    children: rows
  };
}

function imageBlock(
  image: Image,
  uploadedAssets: Map<string, UploadedAsset>
): FlowUsBlock {
  const uploaded = uploadedAssets.get(image.url);
  const caption = image.alt
    ? textSegments(image.alt, defaultStyle)
    : [];
  if (uploaded) {
    return {
      object: "block",
      type: "image",
      image: {
        type: "file",
        file: {
          oss_name: uploaded.ossName,
          content_type: uploaded.contentType,
          size: uploaded.size
        },
        caption
      }
    };
  }
  return {
    object: "block",
    type: "image",
    image: {
      type: "external",
      external: {
        url: image.url
      },
      caption
    }
  };
}

function textBlock(type: string, richText: RichTextInput[]): FlowUsBlock {
  return {
    object: "block",
    type,
    [type]: {
      rich_text: richText.length ? richText : textSegments(" ", defaultStyle)
    }
  };
}

function toRichText(nodes: Node[], style: InlineStyle = defaultStyle): RichTextInput[] {
  const result: RichTextInput[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case "text":
        result.push(...textSegments((node as { value?: string }).value ?? "", style));
        break;
      case "strong":
        result.push(...toRichText((node as Parent).children, { ...style, bold: true }));
        break;
      case "emphasis":
        result.push(...toRichText((node as Parent).children, { ...style, italic: true }));
        break;
      case "delete":
        result.push(
          ...toRichText((node as Parent).children, { ...style, strikethrough: true })
        );
        break;
      case "inlineCode":
        result.push(
          ...textSegments((node as { value?: string }).value ?? "", {
            ...style,
            code: true
          })
        );
        break;
      case "link": {
        const url = (node as { url?: string }).url ?? "";
        result.push(
          ...toRichText((node as Parent).children, {
            ...style,
            link: isHttpUrl(url) ? url : null
          })
        );
        break;
      }
      case "break":
        result.push(...textSegments("\n", style));
        break;
      case "image":
        result.push(...textSegments((node as Image).alt || (node as Image).url, style));
        break;
      case "html":
        result.push(
          ...textSegments(stripHtml((node as { value?: string }).value ?? ""), style)
        );
        break;
      default:
        if ("children" in node) {
          result.push(...toRichText((node as Parent).children, style));
        }
    }
  }
  return result;
}

function textSegments(value: string, style: InlineStyle): RichTextInput[] {
  const segments: RichTextInput[] = [];
  for (let start = 0; start < value.length; start += MAX_RICH_TEXT_CHARS) {
    const content = value.slice(start, start + MAX_RICH_TEXT_CHARS);
    segments.push({
      type: "text",
      text: {
        content,
        link: style.link ? { url: style.link } : null
      },
      annotations: {
        bold: style.bold,
        italic: style.italic,
        strikethrough: style.strikethrough,
        underline: false,
        code: style.code,
        color: "default"
      },
      plain_text: content,
      href: style.link
    });
  }
  return segments;
}

function flattenParagraphChildren(node: Parent): Node[] {
  const result: Node[] = [];
  for (const child of node.children) {
    if (child.type === "paragraph" && "children" in child) {
      if (result.length) {
        result.push({ type: "break" } as Node);
      }
      result.push(...(child as Parent).children);
    } else if ("children" in child) {
      result.push(...flattenParagraphChildren(child as Parent));
    }
  }
  return result;
}

function normalizeCodeLanguage(language?: string | null): string {
  return language?.trim().toLowerCase() || "plain text";
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function isHttpUrl(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}
