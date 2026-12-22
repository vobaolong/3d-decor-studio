import { create } from "zustand";

export interface CustomGlbAsset {
  assetId: string;
  name: string;
  filename: string;
  url: string;
  sizeBytes: number;
}

interface AssetStoreState {
  customAssets: CustomGlbAsset[];
  registerLocalGlb: (file: File) => CustomGlbAsset;
  getCustomAsset: (assetId: string) => CustomGlbAsset | undefined;
  removeCustomAsset: (assetId: string) => void;
}

function formatDisplayName(filename: string): string {
  return (
    filename
      .replace(/\.(glb|gltf)$/i, "")
      .replace(/[_-]+/g, " ")
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase()) || "Imported Model"
  );
}

export const useAssetStore = create<AssetStoreState>((set, get) => ({
  customAssets: [],
  registerLocalGlb: (file) => {
    const assetId = `custom-glb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const url = URL.createObjectURL(file);
    const asset: CustomGlbAsset = {
      assetId,
      name: formatDisplayName(file.name),
      filename: file.name,
      url,
      sizeBytes: file.size,
    };
    set((s) => ({ customAssets: [asset, ...s.customAssets] }));
    return asset;
  },
  getCustomAsset: (assetId) =>
    get().customAssets.find((a) => a.assetId === assetId),
  removeCustomAsset: (assetId) =>
    set((s) => {
      const target = s.customAssets.find((a) => a.assetId === assetId);
      if (target) {
        URL.revokeObjectURL(target.url);
      }
      return {
        customAssets: s.customAssets.filter((a) => a.assetId !== assetId),
      };
    }),
}));
