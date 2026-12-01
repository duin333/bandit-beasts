export type PreviewQuality = 'high' | 'medium' | 'low';
export interface PreviewKey {
  kind: 'mode' | 'map' | 'beast' | 'shop' | 'achievement';
  id: string;
  skin: string;
  quality: PreviewQuality;
  assetHash: string;
}
// This is an image contract, not another map catalogue. B3 supplies generated entries.
export interface PreviewEntry { key: PreviewKey; src: string; aspect: '16:9' | '1:1' }
export const previewManifest: readonly PreviewEntry[] = [];
export const previewCacheKey = (key: PreviewKey): string =>
  JSON.stringify([key.kind, key.id, key.skin, key.quality, key.assetHash]);
