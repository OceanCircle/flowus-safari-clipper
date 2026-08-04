import {
  FileText,
  Image,
  Link2,
  MousePointer2,
  TriangleAlert
} from "lucide-react";
import type { ClipMode, SourceMetadata } from "../../shared/model";

interface SidebarProps {
  mode: ClipMode;
  hasSelection: boolean;
  wordCount: number;
  imageCount: number;
  warningCount: number;
  source: SourceMetadata;
  onModeChange: (mode: ClipMode) => void;
}

export function Sidebar({
  mode,
  hasSelection,
  wordCount,
  imageCount,
  warningCount,
  source,
  onModeChange
}: SidebarProps) {
  return (
    <aside className="left-sidebar" aria-label="提取状态">
      <section className="sidebar-section">
        <h2>提取内容</h2>
        <div className="mode-list">
          <button
            type="button"
            className={mode === "article" ? "mode-button is-active" : "mode-button"}
            onClick={() => onModeChange("article")}
          >
            <FileText size={17} />
            <span>正文</span>
          </button>
          <button
            type="button"
            className={mode === "selection" ? "mode-button is-active" : "mode-button"}
            disabled={!hasSelection}
            onClick={() => onModeChange("selection")}
          >
            <MousePointer2 size={17} />
            <span>选中内容</span>
          </button>
        </div>
      </section>

      <section className="sidebar-section metrics-list" aria-label="内容统计">
        <h2>内容状态</h2>
        <div className="metric-row">
          <FileText size={15} />
          <span>正文字符</span>
          <strong>{wordCount.toLocaleString("zh-CN")}</strong>
        </div>
        <div className="metric-row">
          <Image size={15} />
          <span>图片资源</span>
          <strong>{imageCount}</strong>
        </div>
        <div className={warningCount ? "metric-row has-warning" : "metric-row"}>
          <TriangleAlert size={15} />
          <span>提取警告</span>
          <strong>{warningCount}</strong>
        </div>
      </section>

      <section className="sidebar-section source-section">
        <h2>来源信息</h2>
        <p className="source-site">{source.siteName || new URL(source.url).hostname}</p>
        {source.author && <p>{source.author}</p>}
        {source.publishedAt && <p>{source.publishedAt}</p>}
        <a href={source.url} target="_blank" rel="noreferrer">
          <Link2 size={14} />
          <span>打开原网页</span>
        </a>
      </section>
    </aside>
  );
}
