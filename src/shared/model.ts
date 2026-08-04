import type { Root } from "mdast";

export type ClipMode = "article" | "selection";
export type AssetStatus = "pending" | "uploaded" | "external" | "failed";

export interface SourceMetadata {
  url: string;
  canonicalUrl: string;
  title: string;
  siteName: string;
  author: string;
  tags?: string[];
  publishedAt: string;
  language: string;
  excerpt: string;
}

export interface AssetManifestItem {
  id: string;
  sourceUrl: string;
  sourceHash: string;
  alt: string;
  title: string;
  status: AssetStatus;
  mimeType?: string;
  byteHash?: string;
  error?: string;
}

export interface ClipContent {
  markdown: string;
  ast: Root;
  assets: AssetManifestItem[];
  warnings: string[];
}

export interface ClipDraft {
  id: string;
  source: SourceMetadata;
  article: ClipContent;
  selection?: ClipContent;
  extractedAt: string;
}

export interface FlowUsConfig {
  token: string;
  parentPageId: string;
  copyImages: boolean;
  openAfterSave: boolean;
}

export interface FlowUsIdentity {
  id: string;
  name: string;
  workspaceId: string;
  workspaceName: string;
  capabilities: Record<string, boolean>;
}

export interface UploadedAsset {
  sourceUrl: string;
  ossName: string;
  contentType: string;
  size: number;
  byteHash: string;
}

export interface SaveClipInput {
  saveJobId: string;
  draftId: string;
  addedAt?: string;
  title: string;
  markdown: string;
  source: SourceMetadata;
  copyImages: boolean;
}

export interface SaveClipResult {
  pageId: string;
  pageUrl?: string;
  uploadedAssets: number;
  externalAssets: number;
  warnings: string[];
}
