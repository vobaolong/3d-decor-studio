"use client";

import React, { useMemo, useState } from "react";
import {
  Command,
  FileSpreadsheet,
  Gauge,
  Magnet,
  Search,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { FURNITURE_CATALOG } from "@/lib/geometry/floorplan";
import { useEditorStore } from "@/stores/useEditorStore";
import { useSceneStore } from "@/stores/useSceneStore";

interface ActionItem {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette() {
  const open = useEditorStore((s) => s.commandOpen);
  const setOpen = useEditorStore((s) => s.setCommandOpen);
  const setMode = useEditorStore((s) => s.setMode);
  const setTool = useEditorStore((s) => s.setTool);
  const setUnit = useEditorStore((s) => s.setUnit);
  const setLightingPreset = useEditorStore((s) => s.setLightingPreset);
  const toggleSnap = useEditorStore((s) => s.toggleSnap);
  const toggleCeiling = useEditorStore((s) => s.toggleCeiling);
  const toggleLowPerf = useEditorStore((s) => s.toggleLowPerf);
  const setBomOpen = useEditorStore((s) => s.setBomOpen);
  const setRenderOpen = useEditorStore((s) => s.setRenderOpen);
  const select = useEditorStore((s) => s.select);
  const addObject = useSceneStore((s) => s.addObject);

  const [query, setQuery] = useState("");

  const actions = useMemo<ActionItem[]>(() => {
    const core: ActionItem[] = [
      {
        id: "mode-2d",
        label: "Switch to 2D Plan",
        group: "View",
        run: () => setMode("2d"),
      },
      {
        id: "mode-split",
        label: "Switch to Split 2D/3D View",
        group: "View",
        run: () => setMode("split"),
      },
      {
        id: "mode-3d",
        label: "Switch to 3D Viewport",
        group: "View",
        run: () => setMode("3d"),
      },
      {
        id: "mode-walk",
        label: "Enter First-Person Walkthrough",
        group: "View",
        run: () => setMode("walk"),
      },
      {
        id: "light-day",
        label: "Lighting: Daylight",
        group: "Lighting",
        run: () => setLightingPreset("daylight"),
      },
      {
        id: "light-golden",
        label: "Lighting: Golden Hour",
        group: "Lighting",
        run: () => setLightingPreset("golden_hour"),
      },
      {
        id: "light-evening",
        label: "Lighting: Evening",
        group: "Lighting",
        run: () => setLightingPreset("evening"),
      },
      {
        id: "tool-select",
        label: "Select Tool",
        group: "Tools",
        shortcut: "V",
        run: () => setTool("select"),
      },
      {
        id: "tool-wall",
        label: "Draw Wall Tool",
        group: "Tools",
        shortcut: "W",
        run: () => setTool("wall"),
      },
      {
        id: "tool-door",
        label: "Place Door Tool",
        group: "Tools",
        run: () => setTool("door"),
      },
      {
        id: "tool-window",
        label: "Place Window Tool",
        group: "Tools",
        run: () => setTool("window"),
      },
      {
        id: "toggle-snap",
        label: "Toggle Grid & Node Snap",
        group: "Preferences",
        run: () => toggleSnap(),
      },
      {
        id: "toggle-ceiling",
        label: "Toggle Ceiling Visibility",
        group: "Preferences",
        run: () => toggleCeiling(),
      },
      {
        id: "toggle-lowperf",
        label: "Toggle Low Performance Mode",
        group: "Preferences",
        run: () => toggleLowPerf(),
      },
      {
        id: "unit-m",
        label: "Set Unit: Meters (m)",
        group: "Units",
        run: () => setUnit("m"),
      },
      {
        id: "unit-cm",
        label: "Set Unit: Centimeters (cm)",
        group: "Units",
        run: () => setUnit("cm"),
      },
      {
        id: "unit-mm",
        label: "Set Unit: Millimeters (mm)",
        group: "Units",
        run: () => setUnit("mm"),
      },
      {
        id: "unit-ft",
        label: "Set Unit: Feet & Inches (ft/in)",
        group: "Units",
        run: () => setUnit("ft"),
      },
      {
        id: "open-render",
        label: "Open Cloud Render & PNG Snapshot",
        group: "Export",
        run: () => setRenderOpen(true),
      },
      {
        id: "open-bom",
        label: "Open Bill of Materials (BOM) & CSV Export",
        group: "Export",
        run: () => setBomOpen(true),
      },
    ];

    const catalogActions: ActionItem[] = FURNITURE_CATALOG.map((item) => ({
      id: `add-${item.assetId}`,
      label: `Place ${item.name}`,
      group: "Catalog",
      run: () => {
        const id = addObject(item.assetId, [
          3.0,
          item.ceilingMounted ? 2.8 : 0,
          2.25,
        ]);
        select("object", id);
        setTool("select");
      },
    }));

    return [...core, ...catalogActions];
  }, [
    addObject,
    select,
    setBomOpen,
    setLightingPreset,
    setMode,
    setRenderOpen,
    setTool,
    setUnit,
    toggleCeiling,
    toggleLowPerf,
    toggleSnap,
  ]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? actions.filter(
        (a) =>
          a.label.toLowerCase().includes(q) ||
          a.group.toLowerCase().includes(q),
      )
    : actions;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-[12vh] backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-zinc-800 px-3 py-2.5">
          <Search className="h-4 w-4 text-zinc-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search furniture..."
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder-zinc-500 outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-500">
              No matching commands found.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  setQuery("");
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-zinc-200 transition hover:bg-zinc-900"
              >
                <span className="flex items-center gap-2">
                  {item.group === "Lighting" ? (
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                  ) : item.id === "open-render" ? (
                    <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                  ) : item.group === "Export" ? (
                    <FileSpreadsheet className="h-3.5 w-3.5 text-sky-400" />
                  ) : item.id === "toggle-lowperf" ? (
                    <Gauge className="h-3.5 w-3.5 text-amber-400" />
                  ) : item.id === "toggle-snap" ? (
                    <Magnet className="h-3.5 w-3.5 text-sky-400" />
                  ) : item.group === "Catalog" ? (
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Command className="h-3.5 w-3.5 text-zinc-500" />
                  )}
                  {item.label}
                </span>
                <span className="text-[10px] text-zinc-500">
                  {item.shortcut ?? item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
