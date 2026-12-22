import { create } from "zustand";
import type { RenderLightingPreset } from "@/lib/api/schema";
import type { UnitSystem } from "@/lib/geometry/floorplan";

export type ViewMode = "2d" | "split" | "3d" | "walk";
export type CameraViewId = "iso" | "top" | "front" | "side" | "corner";
export type EditorTool = "select" | "wall" | "door" | "window";
export type SelectedKind = "wall" | "room" | "object" | null;
export type LeftTab = "build" | "catalog" | "materials";

interface EditorState {
  mode: ViewMode;
  cameraView: CameraViewId;
  tool: EditorTool;
  unit: UnitSystem;
  lightingPreset: RenderLightingPreset;
  snapEnabled: boolean;
  showCeiling: boolean;
  lowPerfMode: boolean;
  commandOpen: boolean;
  bomOpen: boolean;
  renderOpen: boolean;
  leftTab: LeftTab;
  leftOpen: boolean;
  selectedId: string | null;
  selectedKind: SelectedKind;
  saveStatus: "saved" | "saving" | "offline";
  setMode: (mode: ViewMode) => void;
  setCameraView: (view: CameraViewId) => void;
  setTool: (tool: EditorTool) => void;
  setUnit: (unit: UnitSystem) => void;
  setLightingPreset: (preset: RenderLightingPreset) => void;
  toggleSnap: () => void;
  toggleCeiling: () => void;
  toggleLowPerf: () => void;
  setCommandOpen: (open: boolean) => void;
  setBomOpen: (open: boolean) => void;
  setRenderOpen: (open: boolean) => void;
  setLeftTab: (tab: LeftTab) => void;
  toggleLeftOpen: () => void;
  select: (kind: SelectedKind, id: string | null) => void;
  clearSelection: () => void;
  setSaveStatus: (status: "saved" | "saving" | "offline") => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  mode: "split",
  cameraView: "iso",
  tool: "select",
  unit: "m",
  lightingPreset: "daylight",
  snapEnabled: true,
  showCeiling: false,
  lowPerfMode: false,
  commandOpen: false,
  bomOpen: false,
  renderOpen: false,
  leftTab: "catalog",
  leftOpen: true,
  selectedId: null,
  selectedKind: null,
  saveStatus: "saved",
  setMode: (mode) => set({ mode }),
  setCameraView: (cameraView) => set({ cameraView }),
  setTool: (tool) => set({ tool }),
  setUnit: (unit) => set({ unit }),
  setLightingPreset: (lightingPreset) => set({ lightingPreset }),
  toggleSnap: () => set((s) => ({ snapEnabled: !s.snapEnabled })),
  toggleCeiling: () => set((s) => ({ showCeiling: !s.showCeiling })),
  toggleLowPerf: () => set((s) => ({ lowPerfMode: !s.lowPerfMode })),
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  setBomOpen: (bomOpen) => set({ bomOpen }),
  setRenderOpen: (renderOpen) => set({ renderOpen }),
  setLeftTab: (leftTab) => set({ leftTab, leftOpen: true }),
  toggleLeftOpen: () => set((s) => ({ leftOpen: !s.leftOpen })),
  select: (selectedKind, selectedId) => set({ selectedKind, selectedId }),
  clearSelection: () => set({ selectedKind: null, selectedId: null }),
  setSaveStatus: (saveStatus) => set({ saveStatus }),
}));
