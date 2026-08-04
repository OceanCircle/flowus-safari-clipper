import { CircleCheck, ExternalLink, TriangleAlert, X } from "lucide-react";

interface StatusBannerProps {
  kind: "success" | "warning" | "error";
  title: string;
  detail?: string;
  pageUrl?: string;
  onDismiss: () => void;
}

export function StatusBanner({
  kind,
  title,
  detail,
  pageUrl,
  onDismiss
}: StatusBannerProps) {
  const Icon = kind === "success" ? CircleCheck : TriangleAlert;
  return (
    <div className={`status-banner status-${kind}`} role="status">
      <Icon size={17} />
      <div>
        <strong>{title}</strong>
        {detail && <span>{detail}</span>}
      </div>
      {pageUrl && (
        <a href={pageUrl} target="_blank" rel="noreferrer">
          <span>打开页面</span>
          <ExternalLink size={14} />
        </a>
      )}
      <button type="button" aria-label="关闭状态" onClick={onDismiss}>
        <X size={16} />
      </button>
    </div>
  );
}
