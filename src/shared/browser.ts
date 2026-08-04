export function getExtensionApi(): typeof chrome | undefined {
  const globals = globalThis as typeof globalThis & {
    browser?: typeof chrome;
    chrome?: typeof chrome;
  };
  return globals.browser ?? globals.chrome;
}

export function isExtensionEnvironment(): boolean {
  return Boolean(getExtensionApi()?.runtime?.id);
}
