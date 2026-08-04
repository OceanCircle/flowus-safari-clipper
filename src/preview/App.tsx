import { FileWarning, LoaderCircle, RotateCcw } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { isExtensionEnvironment } from "../shared/browser";
import { collectImageUrls, parseMarkdown } from "../shared/markdown";
import type {
  ClipDraft,
  ClipMode,
  FlowUsConfig,
  FlowUsIdentity,
  SaveClipResult
} from "../shared/model";
import { defaultFlowUsConfig } from "../shared/storage";
import { ArticleEditor, type EditorView } from "./components/ArticleEditor";
import { Inspector } from "./components/Inspector";
import { SettingsDialog } from "./components/SettingsDialog";
import { Sidebar } from "./components/Sidebar";
import { StatusBanner } from "./components/StatusBanner";
import { Toolbar } from "./components/Toolbar";
import { createDemoDraft } from "./demo";
import { requestImagePermissions, sendExtensionMessage } from "./extension";

interface OperationError {
  message: string;
  requestId?: string;
  partialPageId?: string;
}

export function App() {
  const query = useMemo(() => new URLSearchParams(location.search), []);
  const demoMode = query.get("demo") === "1" || !isExtensionEnvironment();
  const tabId = Number(query.get("tabId"));
  const [draft, setDraft] = useState<ClipDraft>();
  const [config, setConfig] = useState<FlowUsConfig>(defaultFlowUsConfig);
  const [identity, setIdentity] = useState<FlowUsIdentity>();
  const [mode, setMode] = useState<ClipMode>("article");
  const [contents, setContents] = useState<Record<ClipMode, string>>({
    article: "",
    selection: ""
  });
  const [title, setTitle] = useState("");
  const [view, setView] = useState<EditorView>("preview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [imagePermissionDenied, setImagePermissionDenied] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [operationError, setOperationError] = useState<OperationError>();
  const [saveResult, setSaveResult] = useState<SaveClipResult>();
  const [saveCommitted, setSaveCommitted] = useState(false);
  const [saveJobId, setSaveJobId] = useState(() => crypto.randomUUID());
  const initialized = useRef(false);

  const markdown = contents[mode];
  const deferredMarkdown = useDeferredValue(markdown);
  const imageUrls = useMemo(() => {
    if (!draft || !deferredMarkdown.trim()) {
      return [];
    }
    try {
      return Array.from(
        new Set(collectImageUrls(parseMarkdown(deferredMarkdown), draft.source.url))
      );
    } catch {
      return [];
    }
  }, [deferredMarkdown, draft]);

  useEffect(() => {
    if (initialized.current) {
      return;
    }
    initialized.current = true;
    void initialize();
  }, []);

  const initialize = async () => {
    setLoading(true);
    setLoadError("");
    try {
      if (demoMode) {
        setConfig({
          ...defaultFlowUsConfig,
          token: "demo-token",
          parentPageId: "5f6f2b58-0000-4000-8000-000000000001"
        });
        setIdentity({
          id: "demo-bot",
          name: "Safari Clipper Integration",
          workspaceId: "demo-workspace",
          workspaceName: "个人知识库",
          capabilities: {
            "pages.write": true,
            "blocks.write": true
          }
        });
        applyDraft(await createDemoDraft());
      } else {
        const configResponse = await sendExtensionMessage({ type: "GET_CONFIG" });
        if (configResponse.ok && "config" in configResponse) {
          setConfig(configResponse.config);
        }
        await extractTab();
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "初始化失败");
    } finally {
      setLoading(false);
    }
  };

  const extractTab = async () => {
    if (!Number.isInteger(tabId) || tabId < 0) {
      throw new Error("缺少来源标签页，点击 Safari 工具栏按钮重新剪藏");
    }
    const response = await sendExtensionMessage({ type: "EXTRACT_TAB", tabId });
    if (!response.ok) {
      throw new Error(response.error);
    }
    if (!("draft" in response)) {
      throw new Error("扩展返回了无效的提取结果");
    }
    applyDraft(response.draft);
  };

  const applyDraft = (nextDraft: ClipDraft) => {
    setDraft(nextDraft);
    setTitle(nextDraft.source.title);
    setContents({
      article: nextDraft.article.markdown,
      selection: nextDraft.selection?.markdown ?? ""
    });
    setMode("article");
    setSaveResult(undefined);
    setSaveCommitted(false);
    setOperationError(undefined);
    setImagePermissionDenied(false);
    setSaveJobId(crypto.randomUUID());
  };

  const refresh = async () => {
    setRefreshing(true);
    setLoadError("");
    try {
      if (demoMode) {
        applyDraft(await createDemoDraft());
      } else {
        await extractTab();
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "重新提取失败");
    } finally {
      setRefreshing(false);
    }
  };

  const updateConfig = (nextConfig: FlowUsConfig) => {
    setConfig(nextConfig);
    if (!demoMode) {
      void sendExtensionMessage({ type: "SAVE_CONFIG", config: nextConfig });
    }
  };

  const saveSettings = async (nextConfig: FlowUsConfig) => {
    setConfig(nextConfig);
    if (!demoMode) {
      const response = await sendExtensionMessage({
        type: "SAVE_CONFIG",
        config: nextConfig
      });
      if (!response.ok) {
        throw new Error(response.error);
      }
    }
  };

  const testConnection = async (nextConfig: FlowUsConfig) => {
    if (demoMode) {
      const demoIdentity: FlowUsIdentity = {
        id: "demo-bot",
        name: "Safari Clipper Integration",
        workspaceId: "demo-workspace",
        workspaceName: "个人知识库",
        capabilities: { "pages.write": true, "blocks.write": true }
      };
      setIdentity(demoIdentity);
      return demoIdentity;
    }
    const response = await sendExtensionMessage({
      type: "TEST_CONNECTION",
      config: nextConfig
    });
    if (!response.ok) {
      throw new Error(response.error);
    }
    if (!("identity" in response)) {
      throw new Error("FlowUS 返回了无效身份");
    }
    setIdentity(response.identity);
    return response.identity;
  };

  const save = async () => {
    if (!draft || !title.trim() || !markdown.trim()) {
      return;
    }
    if (!config.token.trim()) {
      setSettingsOpen(true);
      return;
    }
    setSaving(true);
    setOperationError(undefined);
    setSaveResult(undefined);
    try {
      const permissionGranted =
        !config.copyImages ||
        !imageUrls.length ||
        demoMode ||
        (await requestImagePermissions(markdown, draft.source.url));
      setImagePermissionDenied(!permissionGranted);

      if (demoMode) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        setSaveResult({
          pageId: "demo-page-id",
          uploadedAssets: permissionGranted ? imageUrls.length : 0,
          externalAssets: permissionGranted ? 0 : imageUrls.length,
          warnings: permissionGranted ? [] : ["图片已保留原链接"]
        });
        return;
      }

      await saveSettings(config);
      const response = await sendExtensionMessage({
        type: "SAVE_CLIP",
        input: {
          saveJobId,
          draftId: draft.id,
          addedAt: draft.extractedAt,
          title,
          markdown,
          source: draft.source,
          copyImages: config.copyImages
        },
        imagePermissionDenied: !permissionGranted
      });
      if (!response.ok) {
        setOperationError({
          message: response.error,
          requestId: response.requestId,
          partialPageId: response.partialPageId
        });
        return;
      }
      if (!("result" in response)) {
        throw new Error("FlowUS 返回了无效保存结果");
      }
      setSaveResult(response.result);
      setSaveCommitted(true);
    } catch (error) {
      setOperationError({
        message: error instanceof Error ? error.message : "保存失败"
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="centered-state">
        <LoaderCircle size={24} className="icon-spin" />
        <strong>正在提取网页内容</strong>
      </div>
    );
  }

  if (!draft || loadError) {
    return (
      <div className="centered-state error-state">
        <FileWarning size={28} />
        <strong>无法准备剪藏内容</strong>
        <p>{loadError || "提取结果为空"}</p>
        <button className="secondary-button" type="button" onClick={refresh}>
          <RotateCcw size={15} />
          <span>重新提取</span>
        </button>
      </div>
    );
  }

  const activeContent = mode === "article" ? draft.article : draft.selection;
  const warningCount = (activeContent?.warnings.length ?? 0) +
    (imagePermissionDenied ? 1 : 0);
  const sourceHost = safeHostname(draft.source.url);
  const sourceLabel = [
    draft.source.siteName || sourceHost,
    estimateReadMinutes(markdown)
  ].filter(Boolean).join(" · ");

  return (
    <div className="app-shell">
      <Toolbar
        sourceHost={sourceHost}
        canSave={Boolean(
          title.trim() &&
          markdown.trim() &&
          !saveCommitted &&
          !operationError?.partialPageId
        )}
        isSaving={saving}
        isRefreshing={refreshing}
        onRefresh={refresh}
        onOpenSettings={() => setSettingsOpen(true)}
        onSave={save}
      />

      {saveResult && (
        <StatusBanner
          kind={saveResult.warnings.length ? "warning" : "success"}
          title={saveResult.warnings.length ? "已保存，部分图片使用原链接" : "已保存到 FlowUS"}
          detail={`${saveResult.uploadedAssets} 项图片已复制，${saveResult.externalAssets} 项保留原链接`}
          pageUrl={saveResult.pageUrl}
          onDismiss={() => setSaveResult(undefined)}
        />
      )}
      {operationError && (
        <StatusBanner
          kind="error"
          title={operationError.partialPageId ? "页面已创建，内容写入未完成" : "保存失败"}
          detail={[
            operationError.message,
            operationError.partialPageId && `页面 ID: ${operationError.partialPageId}`,
            operationError.requestId && `请求 ID: ${operationError.requestId}`,
            operationError.partialPageId &&
              "本次保存已锁定，请先在 FlowUS 检查该页面，再重新提取"
          ].filter(Boolean).join(" · ")}
          onDismiss={() => setOperationError(undefined)}
        />
      )}

      <div className="workspace-grid">
        <Sidebar
          mode={mode}
          hasSelection={Boolean(draft.selection)}
          wordCount={markdown.replace(/\s/g, "").length}
          imageCount={imageUrls.length}
          warningCount={warningCount}
          source={draft.source}
          onModeChange={setMode}
        />
        <ArticleEditor
          title={title}
          markdown={markdown}
          view={view}
          sourceLabel={sourceLabel}
          sourceUrl={draft.source.url}
          onTitleChange={setTitle}
          onMarkdownChange={(value) =>
            setContents((current) => ({ ...current, [mode]: value }))
          }
          onViewChange={setView}
        />
        <Inspector
          config={config}
          identity={identity}
          imageUrls={imageUrls}
          imagePermissionDenied={imagePermissionDenied}
          onConfigChange={updateConfig}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      </div>

      <SettingsDialog
        open={settingsOpen}
        config={config}
        identity={identity}
        onClose={() => setSettingsOpen(false)}
        onSave={saveSettings}
        onTest={testConnection}
      />
    </div>
  );
}

function safeHostname(value: string): string {
  try {
    return new URL(value).hostname;
  } catch {
    return "";
  }
}

function estimateReadMinutes(markdown: string): string {
  const characters = markdown.replace(/\s/g, "").length;
  return `${Math.max(1, Math.ceil(characters / 500))} 分钟阅读`;
}
