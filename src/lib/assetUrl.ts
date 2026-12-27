/**
 * Resolves static asset paths cleanly across GitHub Pages (/learn-ML/),
 * Vite localhost (/), Electron desktop (./), and Capacitor Android (./).
 */
export function assetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const clean = relativePath.replace(/^(\.\/|\/)+/, '');
  return `${normalizedBase}${clean}`;
}
