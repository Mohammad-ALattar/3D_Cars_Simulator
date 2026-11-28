/** Configurator UI strings (D6: one place per feature). */
export const configuratorCopy = {
  loading: (progress: number) => `Loading vehicle… ${Math.round(progress)}%`,
  loadFailed: "We couldn't load the 3D model. Check your connection and try again.",
  retry: 'Try again',
  notConfigured: "This shop hasn't set up its configurator yet.",
  canvasLabel: (vehicle: string) => `3D preview of the ${vehicle}`,
};
