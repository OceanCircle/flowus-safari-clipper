import { Code2, Eye, ExternalLink } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export type EditorView = "preview" | "markdown";

interface ArticleEditorProps {
  title: string;
  markdown: string;
  view: EditorView;
  sourceLabel: string;
  sourceUrl: string;
  onTitleChange: (value: string) => void;
  onMarkdownChange: (value: string) => void;
  onViewChange: (view: EditorView) => void;
}

export function ArticleEditor({
  title,
  markdown,
  view,
  sourceLabel,
  sourceUrl,
  onTitleChange,
  onMarkdownChange,
  onViewChange
}: ArticleEditorProps) {
  return (
    <main className="editor-shell">
      <div className="document-header">
        <input
          className="title-input"
          aria-label="页面标题"
          value={title}
          maxLength={240}
          onChange={(event) => onTitleChange(event.target.value)}
        />
        <a
          className="document-source"
          href={sourceUrl}
          target="_blank"
          rel="noreferrer"
        >
          <span>{sourceLabel}</span>
          <ExternalLink size={13} />
        </a>
        <div className="view-switch" aria-label="编辑视图">
          <button
            type="button"
            className={view === "preview" ? "is-active" : undefined}
            onClick={() => onViewChange("preview")}
          >
            <Eye size={15} />
            <span>预览</span>
          </button>
          <button
            type="button"
            className={view === "markdown" ? "is-active" : undefined}
            onClick={() => onViewChange("markdown")}
          >
            <Code2 size={15} />
            <span>Markdown</span>
          </button>
        </div>
      </div>

      {view === "preview" ? (
        <article className="markdown-preview">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ children, ...props }) => (
                <a {...props} target="_blank" rel="noreferrer">
                  {children}
                </a>
              ),
              img: ({ alt, ...props }) => (
                <img {...props} alt={alt || ""} loading="lazy" referrerPolicy="no-referrer" />
              )
            }}
          >
            {markdown}
          </ReactMarkdown>
        </article>
      ) : (
        <textarea
          className="markdown-editor"
          aria-label="Markdown 正文"
          spellCheck={false}
          value={markdown}
          onChange={(event) => onMarkdownChange(event.target.value)}
        />
      )}
    </main>
  );
}
