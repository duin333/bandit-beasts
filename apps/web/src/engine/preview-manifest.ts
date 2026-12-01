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
import { generatedPreviews } from './preview-generated';
export const previewManifest: readonly PreviewEntry[] = generatedPreviews;
export function staticPreview(kind: PreviewKey['kind'], id: string, skin = 'default'): string | undefined {
  return previewManifest.find(entry => entry.key.kind === kind && entry.key.id === id && entry.key.skin === skin && entry.key.quality === 'high')?.src;
}
export const previewCacheKey = (key: PreviewKey): string =>
  JSON.stringify([key.kind, key.id, key.skin, key.quality, key.assetHash]);
