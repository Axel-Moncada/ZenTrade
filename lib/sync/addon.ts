/**
 * Descarga del Add-On de NinjaTrader 8. Es también el interruptor de lanzamiento: mientras sea null,
 * /dashboard/integrations y su enlace en el menú solo los ve un admin. Cómo exportar el zip y sacar
 * el checksum: integrations/ninjatrader/README.md
 */
export interface AddonDownload {
  version: string;
  href: string;
  sha256: string;
}

// `as` evita que TypeScript lo reduzca a null y marque como inalcanzable la rama publicada
export const ADDON_DOWNLOAD = null as AddonDownload | null;

export const canSeeIntegrations = (isAdmin: boolean): boolean => isAdmin || ADDON_DOWNLOAD !== null;
