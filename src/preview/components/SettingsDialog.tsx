import { CircleCheck, KeyRound, LoaderCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FlowUsConfig, FlowUsIdentity } from "../../shared/model";

interface SettingsDialogProps {
  open: boolean;
  config: FlowUsConfig;
  identity?: FlowUsIdentity;
  onClose: () => void;
  onSave: (config: FlowUsConfig) => Promise<void>;
  onTest: (config: FlowUsConfig) => Promise<FlowUsIdentity>;
}

export function SettingsDialog({
  open,
  config,
  identity,
  onClose,
  onSave,
  onTest
}: SettingsDialogProps) {
  const [draft, setDraft] = useState(config);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testIdentity, setTestIdentity] = useState<FlowUsIdentity | undefined>(identity);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setDraft(config);
      setTestIdentity(identity);
      setError("");
    }
  }, [config, identity, open]);

  if (!open) {
    return null;
  }

  const testConnection = async () => {
    setTesting(true);
    setError("");
    try {
      setTestIdentity(await onTest(draft));
    } catch (testError) {
      setTestIdentity(undefined);
      setError(testError instanceof Error ? testError.message : "连接测试失败");
    } finally {
      setTesting(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave(draft);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "设置保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="dialog-header">
          <div>
            <h2 id="settings-title">连接设置</h2>
            <p>FlowUS V2 API</p>
          </div>
          <button className="icon-button" type="button" aria-label="关闭" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        <div className="dialog-body">
          <label className="field-label" htmlFor="flowus-token">
            Integration Token
          </label>
          <div className="input-with-icon">
            <KeyRound size={16} />
            <input
              id="flowus-token"
              className="text-input"
              type="password"
              autoComplete="off"
              value={draft.token}
              placeholder="粘贴 FlowUS Integration Token"
              onChange={(event) => setDraft({ ...draft, token: event.target.value })}
            />
          </div>

          <label className="field-label" htmlFor="settings-parent-page">
            默认父页面 ID
          </label>
          <input
            id="settings-parent-page"
            className="text-input"
            value={draft.parentPageId}
            placeholder="可选"
            onChange={(event) =>
              setDraft({ ...draft, parentPageId: event.target.value })
            }
          />

          {testIdentity && (
            <div className="connection-result">
              <CircleCheck size={17} />
              <span>
                <strong>{testIdentity.workspaceName}</strong>
                <small>{testIdentity.name}</small>
              </span>
            </div>
          )}
          {error && <p className="form-error">{error}</p>}
        </div>

        <footer className="dialog-footer">
          <button
            className="secondary-button"
            type="button"
            disabled={!draft.token.trim() || testing || saving}
            onClick={testConnection}
          >
            {testing && <LoaderCircle size={15} className="icon-spin" />}
            <span>{testing ? "正在验证" : "测试连接"}</span>
          </button>
          <div className="dialog-footer-main">
            <button className="text-button" type="button" onClick={onClose}>
              取消
            </button>
            <button
              className="primary-button"
              type="button"
              disabled={!draft.token.trim() || saving}
              onClick={save}
            >
              {saving && <LoaderCircle size={15} className="icon-spin" />}
              <span>保存</span>
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
