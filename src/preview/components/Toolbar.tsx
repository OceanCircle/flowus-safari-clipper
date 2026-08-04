import {
  FileDown,
  LoaderCircle,
  RotateCcw,
  Save,
  Settings
} from "lucide-react";

interface ToolbarProps {
  sourceHost: string;
  canSave: boolean;
  isSaving: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenSettings: () => void;
  onSave: () => void;
}

export function Toolbar({
  sourceHost,
  canSave,
  isSaving,
  isRefreshing,
  onRefresh,
  onOpenSettings,
  onSave
}: ToolbarProps) {
  return (
    <header className="toolbar">
      <div className="brand-lockup">
        <span className="brand-mark" aria-hidden="true">
          <FileDown size={17} strokeWidth={2} />
        </span>
        <strong>FlowUS 剪藏</strong>
        {sourceHost && <span className="toolbar-source">{sourceHost}</span>}
      </div>
      <div className="toolbar-actions">
        <button
          className="icon-button"
          type="button"
          title="重新提取"
          aria-label="重新提取"
          disabled={isRefreshing || isSaving}
          onClick={onRefresh}
        >
          <RotateCcw
            size={17}
            className={isRefreshing ? "icon-spin" : undefined}
          />
        </button>
        <button
          className="icon-button"
          type="button"
          title="连接设置"
          aria-label="连接设置"
          disabled={isSaving}
          onClick={onOpenSettings}
        >
          <Settings size={18} />
        </button>
        <button
          className="primary-button save-button"
          type="button"
          title={isSaving ? "正在保存" : "保存到 FlowUS"}
          aria-label={isSaving ? "正在保存" : "保存到 FlowUS"}
          disabled={!canSave || isSaving}
          onClick={onSave}
        >
          {isSaving ? (
            <LoaderCircle size={16} className="icon-spin" />
          ) : (
            <Save size={16} />
          )}
          <span>{isSaving ? "正在保存" : "保存到 FlowUS"}</span>
        </button>
      </div>
    </header>
  );
}
