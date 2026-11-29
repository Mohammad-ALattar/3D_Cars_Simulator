/**
 * Development tools (window.__configuratorDebug with renderer info and program keys) exist only
 * outside production. The Viewer also omits <DebugStats/> from production bundles at build time.
 */
export const devToolsEnabled = (nodeEnv: string | undefined) => nodeEnv !== 'production';
