import type { FlowUsConfig } from "./model";
import { getExtensionApi } from "./browser";

export const CONFIG_STORAGE_KEY = "flowusConfig";

export const defaultFlowUsConfig: FlowUsConfig = {
  token: "",
  parentPageId: "",
  copyImages: true,
  openAfterSave: true
};

export async function loadFlowUsConfig(): Promise<FlowUsConfig> {
  const api = getExtensionApi();
  if (!api) {
    return defaultFlowUsConfig;
  }
  const values = await api.storage.local.get(CONFIG_STORAGE_KEY);
  const storedConfig = values[CONFIG_STORAGE_KEY] as
    | Partial<FlowUsConfig>
    | undefined;
  return {
    ...defaultFlowUsConfig,
    ...storedConfig,
    parentPageId: storedConfig?.parentPageId?.trim() || ""
  };
}

export async function saveFlowUsConfig(config: FlowUsConfig): Promise<void> {
  const api = getExtensionApi();
  if (!api) {
    return;
  }
  await api.storage.local.set({
    [CONFIG_STORAGE_KEY]: {
      token: config.token.trim(),
      parentPageId: config.parentPageId.trim(),
      copyImages: config.copyImages,
      openAfterSave: config.openAfterSave
    }
  });
}
