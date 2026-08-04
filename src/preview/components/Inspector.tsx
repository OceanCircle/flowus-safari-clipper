import {
  CircleCheck,
  Image as ImageIcon,
  KeyRound,
  Settings,
  TriangleAlert
} from "lucide-react";
import type { FlowUsConfig, FlowUsIdentity } from "../../shared/model";

interface InspectorProps {
  config: FlowUsConfig;
  identity?: FlowUsIdentity;
  imageUrls: string[];
  imagePermissionDenied: boolean;
  onConfigChange: (config: FlowUsConfig) => void;
  onOpenSettings: () => void;
}

export function Inspector({
  config,
  identity,
  imageUrls,
  imagePermissionDenied,
  onConfigChange,
  onOpenSettings
}: InspectorProps) {
  return (
    <aside className="right-inspector" aria-label="保存设置">
      <section className="inspector-section">
        <h2>目标位置</h2>
        <label className="field-label" htmlFor="parent-page-id">
          父页面 ID
        </label>
        <input
          id="parent-page-id"
          className="text-input"
          value={config.parentPageId}
          placeholder="留空则保存到工作区根目录"
          onChange={(event) =>
            onConfigChange({ ...config, parentPageId: event.target.value })
          }
        />
      </section>

      <section className="inspector-section">
        <h2>图片资源</h2>
        <label className="toggle-row">
          <span>
            <strong>优先复制到 FlowUS</strong>
            <small>{imageUrls.length} 项资源</small>
          </span>
          <input
            type="checkbox"
            checked={config.copyImages}
            onChange={(event) =>
              onConfigChange({ ...config, copyImages: event.target.checked })
            }
          />
          <span className="toggle-track" aria-hidden="true" />
        </label>
        {imagePermissionDenied && config.copyImages && (
          <div className="inline-warning">
            <TriangleAlert size={15} />
            <span>图片访问未授权，将保留原链接</span>
          </div>
        )}
        <div className="resource-list">
          {imageUrls.slice(0, 5).map((url, index) => (
            <div className="resource-row" key={url}>
              <ImageIcon size={15} />
              <span>{resourceName(url, index)}</span>
              <small>{config.copyImages ? "待复制" : "原链接"}</small>
            </div>
          ))}
          {imageUrls.length > 5 && (
            <p className="resource-more">另有 {imageUrls.length - 5} 项</p>
          )}
          {!imageUrls.length && <p className="empty-inline">没有图片资源</p>}
        </div>
      </section>

      <section className="inspector-section">
        <h2>保存行为</h2>
        <label className="toggle-row compact">
          <span>
            <strong>保存后打开页面</strong>
          </span>
          <input
            type="checkbox"
            checked={config.openAfterSave}
            onChange={(event) =>
              onConfigChange({ ...config, openAfterSave: event.target.checked })
            }
          />
          <span className="toggle-track" aria-hidden="true" />
        </label>
      </section>

      <section className="inspector-section connection-section">
        <h2>FlowUS 连接</h2>
        <div className="connection-status">
          {identity ? (
            <CircleCheck size={16} className="success-icon" />
          ) : (
            <KeyRound size={16} />
          )}
          <span>
            <strong>{identity?.workspaceName || (config.token ? "已配置" : "未连接")}</strong>
            <small>{identity?.name || (config.token ? "等待验证" : "需要 Token")}</small>
          </span>
        </div>
        <button className="secondary-button full-width" type="button" onClick={onOpenSettings}>
          <Settings size={15} />
          <span>连接设置</span>
        </button>
      </section>
    </aside>
  );
}

function resourceName(value: string, index: number): string {
  try {
    const name = decodeURIComponent(new URL(value).pathname.split("/").pop() || "");
    return name || `图片 ${index + 1}`;
  } catch {
    return `图片 ${index + 1}`;
  }
}
