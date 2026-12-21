import { create } from "zustand";
import type { UnitSystem } from "@/lib/geometry/floorplan";

export type ViewMode = "2d" | "split" | "3d";
export type EditorTool = "select" | "wall" | "door" | "window";
export type SelectedKind = "wall" | "room" | "object" | null;
export type LeftTab = "build" | "catalog" | "materials";

interface EditorState {
  mode: ViewMode;
  tool: EditorTool;
  unit: UnitSystem;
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
  setTool: (tool: EditorTool) => void;
  setUnit: (unit: UnitSystem) => void;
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
  tool: "select",
  unit: "m",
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
  setTool: (tool) => set({ tool }),
  setUnit: (unit) => set({ unit }),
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
