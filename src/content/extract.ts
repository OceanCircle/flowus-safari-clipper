import { Readability } from "@mozilla/readability";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";
import { buildAssetManifest, parseMarkdown } from "../shared/markdown";
import type { ClipContent, ClipDraft, SourceMetadata } from "../shared/model";

export async function extractCurrentPage(): Promise<ClipDraft> {
  const source = extractMetadata();
  const article = extractArticleHtml();
  const articleContent = await htmlToClipContent(
    article.html,
    source.url,
    article.warning ? [article.warning] : []
  );
  const selectionHtml = extractSelectionHtml();
  const selection = selectionHtml
    ? await htmlToClipContent(selectionHtml, source.url, [])
    : undefined;

  return {
    id: crypto.randomUUID(),
    source: {
      ...source,
      title: article.title || source.title,
      excerpt: article.excerpt || source.excerpt
    },
    article: articleContent,
    selection,
    extractedAt: new Date().toISOString()
  };
}

function extractMetadata(): SourceMetadata {
  const jsonLd = extractArticleJsonLd();
  const canonicalCandidate =
    document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ||
    meta("og:url") ||
    location.href;
  const canonicalUrl = absoluteUrl(canonicalCandidate, location.href) || location.href;
  return {
    url: location.href,
    canonicalUrl,
    title: meta("og:title") || document.title || "未命名网页",
    siteName: meta("og:site_name") || location.hostname,
    author:
      meta("author") ||
      meta("article:author") ||
      stringValue(jsonLd?.author, "name"),
    tags: uniqueTags([
      ...metaTagValues("article:tag"),
      ...metaTagValues("keywords"),
      ...tagValues(jsonLd?.keywords)
    ]),
    publishedAt:
      meta("article:published_time") ||
      meta("date") ||
      stringValue(jsonLd?.datePublished),
    language: document.documentElement.lang || navigator.language || "",
    excerpt:
      meta("description") ||
      meta("og:description") ||
      stringValue(jsonLd?.description)
  };
}

function extractArticleHtml(): { html: string; title: string; excerpt: string; warning?: string } {
  const cloned = document.cloneNode(true) as Document;
  const parsed = new Readability(cloned, {
    keepClasses: false
  }).parse();
  if (parsed?.content?.trim()) {
    return {
      html: parsed.content,
      title: parsed.title || "",
      excerpt: parsed.excerpt || ""
    };
  }
  const fallback = document.querySelector("main, article") ?? document.body;
  if (!fallback) {
    throw new Error("当前页面没有可提取的正文");
  }
  return {
    html: fallback.innerHTML,
    title: document.title,
    excerpt: "",
    warning: "未识别到独立正文，已使用页面主体内容"
  };
}

function extractSelectionHtml(): string {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return "";
  }
  const container = document.createElement("div");
  for (let index = 0; index < selection.rangeCount; index += 1) {
    container.append(selection.getRangeAt(index).cloneContents());
  }
  return container.innerHTML.trim();
}

async function htmlToClipContent(
  html: string,
  baseUrl: string,
  warnings: string[]
): Promise<ClipContent> {
  const parsed = new DOMParser().parseFromString(`<main>${html}</main>`, "text/html");
  const main = parsed.querySelector("main");
  if (!main) {
    throw new Error("正文解析失败");
  }
  normalizeDomUrls(main, baseUrl);
  const turndown = createTurndown();
  const markdown = turndown.turndown(main).trim();
  if (!markdown) {
    throw new Error("提取结果为空");
  }
  const ast = parseMarkdown(markdown);
  return {
    markdown,
    ast,
    assets: await buildAssetManifest(ast, baseUrl),
    warnings
  };
}

function normalizeDomUrls(root: Element, baseUrl: string): void {
  for (const element of root.querySelectorAll<HTMLElement>(
    "script, style, noscript, template, form, button"
  )) {
    element.remove();
  }
  for (const link of root.querySelectorAll<HTMLAnchorElement>("a[href]")) {
    const normalized = absoluteUrl(link.getAttribute("href") || "", baseUrl);
    if (normalized) {
      link.setAttribute("href", normalized);
    } else {
      link.removeAttribute("href");
    }
  }
  for (const image of root.querySelectorAll<HTMLImageElement>("img")) {
    const normalized = bestImageUrl(image, baseUrl);
    if (!normalized) {
      image.remove();
      continue;
    }
    image.setAttribute("src", normalized);
    image.removeAttribute("srcset");
    image.removeAttribute("data-src");
    image.removeAttribute("data-original");
    image.removeAttribute("data-lazy-src");
    image.removeAttribute("data-url");
    image.removeAttribute("data-srcset");
  }
}

function bestImageUrl(image: HTMLImageElement, baseUrl: string): string {
  const candidates = [
    ...srcsetCandidates(image.getAttribute("data-srcset") || ""),
    ...srcsetCandidates(image.getAttribute("srcset") || ""),
    image.getAttribute("data-src") || "",
    image.getAttribute("data-original") || "",
    image.getAttribute("data-lazy-src") || "",
    image.getAttribute("data-url") || "",
    image.getAttribute("src") || ""
  ];
  for (const candidate of candidates) {
    if (!candidate.trim()) {
      continue;
    }
    const normalized = absoluteUrl(candidate, baseUrl);
    if (normalized) {
      return normalized;
    }
  }
  return "";
}

function srcsetCandidates(value: string): string[] {
  return value
    .split(",")
    .map((candidate) => {
      const [url = "", descriptor = ""] = candidate.trim().split(/\s+/, 2);
      const number = Number.parseFloat(descriptor);
      const score = Number.isFinite(number)
        ? descriptor.endsWith("x")
          ? number * 10_000
          : number
        : 0;
      return { url, score };
    })
    .filter((candidate) => candidate.url)
    .sort((left, right) => right.score - left.score)
    .map((candidate) => candidate.url);
}

function createTurndown(): TurndownService {
  const service = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    emDelimiter: "*",
    strongDelimiter: "**"
  });
  service.use(gfm);
  service.addRule("remove-empty-links", {
    filter: (node) => node.nodeName === "A" && !(node.textContent || "").trim(),
    replacement: () => ""
  });
  return service;
}

function meta(name: string): string {
  return (
    document.querySelector<HTMLMetaElement>(
      `meta[name="${cssEscape(name)}"], meta[property="${cssEscape(name)}"]`
    )?.content?.trim() || ""
  );
}

function metaTagValues(name: string): string[] {
  return Array.from(
    document.querySelectorAll<HTMLMetaElement>(
      `meta[name="${cssEscape(name)}"], meta[property="${cssEscape(name)}"]`
    )
  )
    .flatMap((element) => tagValues(element.content))
    .filter(Boolean);
}

function tagValues(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(tagValues);
  }
  if (typeof value !== "string") {
    return [];
  }
  return value
    .split(/[,，;；|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function uniqueTags(values: string[]): string[] {
  return Array.from(new Set(values)).slice(0, 20);
}

function extractArticleJsonLd(): Record<string, unknown> | undefined {
  for (const script of document.querySelectorAll<HTMLScriptElement>(
    'script[type="application/ld+json"]'
  )) {
    try {
      const parsed = JSON.parse(script.textContent || "") as unknown;
      const candidates = Array.isArray(parsed)
        ? parsed
        : typeof parsed === "object" && parsed && "@graph" in parsed
          ? ((parsed as { "@graph": unknown[] })["@graph"] ?? [])
          : [parsed];
      const article = candidates.find((item) => {
        if (!item || typeof item !== "object") {
          return false;
        }
        const type = (item as { "@type"?: unknown })["@type"];
        const values = Array.isArray(type) ? type : [type];
        return values.some((value) =>
          ["Article", "NewsArticle", "BlogPosting", "TechArticle"].includes(String(value))
        );
      });
      if (article && typeof article === "object") {
        return article as Record<string, unknown>;
      }
    } catch {
      // Ignore invalid JSON-LD and continue with metadata tags.
    }
  }
  return undefined;
}

function stringValue(value: unknown, key?: string): string {
  if (typeof value === "string") {
    return value.trim();
  }
  if (Array.isArray(value)) {
    return value.map((item) => stringValue(item, key)).filter(Boolean).join(", ");
  }
  if (value && typeof value === "object" && key) {
    return stringValue((value as Record<string, unknown>)[key]);
  }
  return "";
}

function absoluteUrl(value: string, baseUrl: string): string {
  try {
    const url = new URL(value, baseUrl);
    if (!["http:", "https:"].includes(url.protocol)) {
      return "";
    }
    url.hash = "";
    return url.toString();
  } catch {
    return "";
  }
}

function cssEscape(value: string): string {
  return value.replace(/["\\]/g, "\\$&");
}
