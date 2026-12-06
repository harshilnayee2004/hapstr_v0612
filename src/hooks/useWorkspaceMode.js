/** Realtor workspaces always use live data. */
export function useWorkspaceMode() {
  return { isDemo: false, basePath: '/app' };
}