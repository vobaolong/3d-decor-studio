"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Armchair,
  Box,
  Command,
  Copy,
  DoorOpen,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Gauge,
  Grid3X3,
  Layers,
  Magnet,
  Moon,
  MousePointer2,
  Palette,
  PanelLeft,
  Redo2,
  RotateCcw,
  Share2,
  Sparkles,
  Sun,
  Sunset,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import {
  FURNITURE_CATALOG,
  MATERIAL_SWATCHES,
  computePolygonArea,
  formatArea,
  formatLength,
  getCatalogItem,
  wallLength,
  type CatalogCategory,
  type UnitSystem,
} from "@/lib/geometry/floorplan";
import { CatalogThumb } from "@/lib/geometry/thumbnails";
import type { RenderLightingPreset } from "@/lib/api/schema";
import { useAssetStore } from "@/stores/useAssetStore";
import {
  useEditorStore,
  type EditorTool,
  type ViewMode,
} from "@/stores/useEditorStore";
import { useSceneStore } from "@/stores/useSceneStore";
import { FloorPlanner2D } from "@/components/canvas2d/FloorPlanner2D";
import { Viewport3D } from "@/components/viewport3d/Viewport3D";
import { CommandPalette } from "@/components/editor/CommandPalette";
import { BomDialog } from "@/components/editor/BomDialog";
import { RenderDialog } from "@/components/editor/RenderDialog";

const LIGHTING_ORDER: RenderLightingPreset[] = [
  "daylight",
  "golden_hour",
  "evening",
];

const CATALOG_GROUPS: [CatalogCategory, string][] = [
  ["seating", "Seating"],
  ["tables", "Tables & Desks"],
  ["storage", "Storage"],
  ["bedroom", "Bedroom"],
  ["kitchen", "Kitchen"],
  ["lighting", "Lighting"],
  ["decor", "Decor"],
];

export function StudioEditor({ projectId }: { projectId: string }) {
  const scene = useSceneStore((s) => s.scene);
  const projectTitle = useSceneStore((s) => s.projectTitle);
  const setProjectTitle = useSceneStore((s) => s.setProjectTitle);
  const loadScene = useSceneStore((s) => s.loadScene);
  const loadTemplate = useSceneStore((s) => s.loadTemplate);
  const resetDemo = useSceneStore((s) => s.resetDemo);
  const addObject = useSceneStore((s) => s.addObject);
  const updateWall = useSceneStore((s) => s.updateWall);
  const updateRoomFloor = useSceneStore((s) => s.updateRoomFloor);
  const updateObject = useSceneStore((s) => s.updateObject);
  const duplicateObject = useSceneStore((s) => s.duplicateObject);
  const deleteElement = useSceneStore((s) => s.deleteElement);

  const mode = useEditorStore((s) => s.mode);
  const tool = useEditorStore((s) => s.tool);
  const unit = useEditorStore((s) => s.unit);
  const lightingPreset = useEditorStore((s) => s.lightingPreset);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const showCeiling = useEditorStore((s) => s.showCeiling);
  const lowPerfMode = useEditorStore((s) => s.lowPerfMode);
  const leftTab = useEditorStore((s) => s.leftTab);
  const leftOpen = useEditorStore((s) => s.leftOpen);
  const selectedId = useEditorStore((s) => s.selectedId);
  const selectedKind = useEditorStore((s) => s.selectedKind);
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const setMode = useEditorStore((s) => s.setMode);
  const setTool = useEditorStore((s) => s.setTool);
  const setUnit = useEditorStore((s) => s.setUnit);
  const setLightingPreset = useEditorStore((s) => s.setLightingPreset);
  const toggleSnap = useEditorStore((s) => s.toggleSnap);
  const toggleCeiling = useEditorStore((s) => s.toggleCeiling);
  const toggleLowPerf = useEditorStore((s) => s.toggleLowPerf);
  const setCommandOpen = useEditorStore((s) => s.setCommandOpen);
  const setBomOpen = useEditorStore((s) => s.setBomOpen);
  const setRenderOpen = useEditorStore((s) => s.setRenderOpen);
  const setLeftTab = useEditorStore((s) => s.setLeftTab);
  const toggleLeftOpen = useEditorStore((s) => s.toggleLeftOpen);
  const select = useEditorStore((s) => s.select);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const setSaveStatus = useEditorStore((s) => s.setSaveStatus);

  const [shareCopied, setShareCopied] = useState(false);
  const customAssets = useAssetStore((s) => s.customAssets);
  const registerLocalGlb = useAssetStore((s) => s.registerLocalGlb);
  const storageKey = `studio-scene-${projectId}`;

  const handleImportGlb = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!/\.(glb|gltf)$/i.test(file.name)) return;
    const asset = registerLocalGlb(file);
    const createdId = addObject(asset.assetId, [3.0, 0, 2.25]);
    select("object", createdId);
    setTool("select");
  };

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        loadScene(JSON.parse(raw));
        return;
      }
    } catch {
      // Ignore malformed draft
    }
    loadTemplate(projectId);
  }, [storageKey, projectId, loadScene, loadTemplate]);

  useEffect(() => {
    setSaveStatus("saving");
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(scene));
        setSaveStatus("saved");
      } catch {
        setSaveStatus("offline");
      }
    }, 800);
    return () => window.clearTimeout(timer);
  }, [scene, storageKey, setSaveStatus]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT"
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(true);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          useSceneStore.temporal.getState().redo();
        } else {
          useSceneStore.temporal.getState().undo();
        }
        return;
      }
      if (e.key === "Escape") {
        if (mode === "walk") {
          setMode("3d");
          return;
        }
        setTool("select");
        clearSelection();
      } else if (mode === "walk") {
        // Walk mode: W/A/S/D belong to the walkthrough, not to drawing tools.
        return;
      } else if (e.key.toLowerCase() === "v") {
        setTool("select");
      } else if (e.key.toLowerCase() === "w") {
        setTool("wall");
      } else if (
        (e.key === "Delete" || e.key === "Backspace") &&
        selectedId &&
        (selectedKind === "wall" || selectedKind === "object")
      ) {
        deleteElement(selectedKind, selectedId);
        clearSelection();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    mode,
    selectedId,
    selectedKind,
    setCommandOpen,
    setMode,
    setTool,
    clearSelection,
    deleteElement,
  ]);

  const floor = scene.floors[0];
  const selectedWall =
    selectedKind === "wall"
      ? floor?.walls.find((w) => w.id === selectedId)
      : undefined;
  const selectedRoom =
    selectedKind === "room"
      ? floor?.rooms.find((r) => r.id === selectedId)
      : undefined;
  const selectedObject =
    selectedKind === "object"
      ? floor?.objects.find((o) => o.id === selectedId)
      : undefined;

  const handleShare = async () => {
    try {
      const shareUrl = `${window.location.origin}/share/${projectId}`;
      await navigator.clipboard.writeText(shareUrl);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1800);
    } catch {
      setShareCopied(false);
    }
  };

  const cycleLighting = () => {
    const idx = LIGHTING_ORDER.indexOf(lightingPreset);
    setLightingPreset(LIGHTING_ORDER[(idx + 1) % LIGHTING_ORDER.length]);
  };

  const modes: { id: ViewMode; label: string }[] = [
    { id: "2d", label: "2D" },
    { id: "split", label: "Split" },
    { id: "3d", label: "3D" },
    { id: "walk", label: "Walk" },
  ];

  const tools: { id: EditorTool; label: string; icon: React.ReactNode }[] = [
    {
      id: "select",
      label: "Select",
      icon: <MousePointer2 className="h-3.5 w-3.5" />,
    },
    { id: "wall", label: "Wall", icon: <Grid3X3 className="h-3.5 w-3.5" /> },
    { id: "door", label: "Door", icon: <DoorOpen className="h-3.5 w-3.5" /> },
    { id: "window", label: "Window", icon: <Box className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-zinc-800 bg-zinc-950 px-3">
        <div className="flex items-center gap-2.5">
          <Link
            href="/projects"
            className="flex h-7 items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-semibold tracking-tight text-zinc-100 hover:bg-zinc-800"
            title="Back to Projects"
          >
            <Box className="h-3.5 w-3.5 text-sky-400" />
            Studio3D
          </Link>
          <button
            type="button"
            onClick={toggleLeftOpen}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            title="Toggle left panel"
          >
            <PanelLeft className="h-4 w-4" />
          </button>
          <input
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            className="w-40 rounded bg-transparent px-1.5 py-0.5 text-sm font-medium text-zinc-100 outline-none focus:bg-zinc-900 focus:ring-1 focus:ring-zinc-700"
          />
          <span className="hidden rounded-full border border-zinc-800 px-2 py-0.5 text-[11px] text-zinc-400 sm:inline">
            {saveStatus === "saving"
              ? "Saving..."
              : saveStatus === "saved"
                ? "Saved locally"
                : "Offline"}
          </span>
        </div>

        <div className="flex items-center rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                mode === m.id
                  ? "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="hidden h-7 items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 text-[11px] text-zinc-300 hover:bg-zinc-800 md:flex"
            title="Command Palette (Cmd+K)"
          >
            <Command className="h-3 w-3" />K
          </button>
          <button
            type="button"
            onClick={() => setBomOpen(true)}
            className="flex h-7 items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
            title="Bill of Materials & CSV Export"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">BOM</span>
          </button>
          <button
            type="button"
            onClick={() => setRenderOpen(true)}
            className="flex h-7 items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/10 px-2 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20"
            title="Cloud Render & PNG Snapshot"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Render</span>
          </button>
          <button
            type="button"
            onClick={() => useSceneStore.temporal.getState().undo()}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => useSceneStore.temporal.getState().redo()}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              resetDemo(projectId);
              clearSelection();
            }}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            title="Reset demo room"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="ml-1 flex h-7 items-center gap-1.5 rounded-md bg-sky-500 px-3 text-xs font-medium text-zinc-950 hover:bg-sky-400"
          >
            <Share2 className="h-3.5 w-3.5" />
            {shareCopied ? "Copied!" : "Share"}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {leftOpen && (
          <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-950">
            <div className="grid grid-cols-3 border-b border-zinc-800 p-1">
              {[
                {
                  id: "build" as const,
                  label: "Build",
                  icon: <Layers className="h-3.5 w-3.5" />,
                },
                {
                  id: "catalog" as const,
                  label: "Catalog",
                  icon: <Armchair className="h-3.5 w-3.5" />,
                },
                {
                  id: "materials" as const,
                  label: "Paint",
                  icon: <Palette className="h-3.5 w-3.5" />,
                },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setLeftTab(t.id)}
                  className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition ${
                    leftTab === t.id
                      ? "bg-zinc-800 text-zinc-100"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {leftTab === "build" && (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
                    Drafting Tools
                  </p>
                  {tools.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTool(t.id);
                        if (mode === "3d" || mode === "walk")
                          setMode("split");
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                        tool === t.id
                          ? "border-sky-500/60 bg-sky-500/10 text-sky-300"
                          : "border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700"
                      }`}
                    >
                      {t.icon}
                      {t.label}
                    </button>
                  ))}
                  <p className="pt-2 text-[11px] leading-relaxed text-zinc-500">
                    Tip: In <strong>2D Plan</strong>, select{" "}
                    <strong>Wall</strong> to draw segments or pick{" "}
                    <strong>Door / Window</strong> and click any wall to cut an
                    opening.
                  </p>
                </div>
              )}

              {leftTab === "catalog" && (
                <div className="space-y-2">
                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleImportGlb(e.dataTransfer.files);
                    }}
                    className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-sky-500/40 bg-sky-500/5 px-3 py-3 text-center transition hover:border-sky-400 hover:bg-sky-500/10"
                  >
                    <Upload className="h-4 w-4 text-sky-400" />
                    <span className="text-[11px] font-medium text-sky-300">
                      Import Real 3D (.glb / .gltf)
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Click or drag file from Poly Haven / Sketchfab
                    </span>
                    <input
                      type="file"
                      accept=".glb,.gltf"
                      className="hidden"
                      onChange={(e) => {
                        handleImportGlb(e.target.files);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>

                  {customAssets.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] font-medium tracking-wide text-emerald-400 uppercase">
                        Imported Models
                      </p>
                      {customAssets.map((asset) => (
                        <button
                          key={asset.assetId}
                          type="button"
                          onClick={() => {
                            const createdId = addObject(
                              asset.assetId,
                              [3.0, 0, 2.25],
                            );
                            select("object", createdId);
                            setTool("select");
                          }}
                          className="flex w-full items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-left transition hover:border-emerald-400/60"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-zinc-100">
                              {asset.name}
                            </div>
                            <div className="tabular-nums text-[10px] text-zinc-500">
                              {(asset.sizeBytes / 1024 / 1024).toFixed(2)} MB
                            </div>
                          </div>
                          <Box className="h-4 w-4 shrink-0 text-emerald-400" />
                        </button>
                      ))}
                    </div>
                  )}

                  <p className="pt-1 text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
                    Click to Place
                  </p>
                  {CATALOG_GROUPS.map(([category, label]) => (
                    <div key={category} className="space-y-1.5">
                      <p className="text-[10px] font-medium tracking-wide text-zinc-600 uppercase">
                        {label}
                      </p>
                      {FURNITURE_CATALOG.filter(
                        (item) => item.category === category,
                      ).map((item) => (
                        <button
                          key={item.assetId}
                          type="button"
                          onClick={() => {
                            const createdId = addObject(
                              item.assetId,
                              [3.0, item.ceilingMounted ? 2.8 : 0, 2.25],
                            );
                            select("object", createdId);
                            setTool("select");
                          }}
                          className="flex w-full items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-left transition hover:border-zinc-600"
                        >
                          <span className="flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-zinc-800/80">
                            <CatalogThumb
                              assetId={item.assetId}
                              color={item.color}
                              accent={item.accentColor}
                            />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-medium text-zinc-100">
                              {item.name}
                            </span>
                            <span className="tabular-nums block text-[10px] text-zinc-500">
                              {formatLength(item.width, unit)} ×{" "}
                              {formatLength(item.depth, unit)}
                            </span>
                          </span>
                          <span
                            className="h-4 w-4 shrink-0 rounded border border-zinc-700"
                            style={{ backgroundColor: item.color }}
                          />
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}

              {leftTab === "materials" && (
                <div className="space-y-3">
                  <p className="text-[11px] font-medium tracking-wide text-zinc-500 uppercase">
                    {selectedWall
                      ? "Apply to Selected Wall"
                      : selectedRoom
                        ? "Apply to Floor"
                        : "Select a Wall or Room"}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {MATERIAL_SWATCHES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (selectedWall) {
                            updateWall(selectedWall.id, {
                              materialLeft: m.id,
                              materialRight: m.id,
                            });
                          } else if (selectedRoom) {
                            updateRoomFloor(selectedRoom.id, m.id);
                          } else if (floor?.rooms[0]) {
                            updateRoomFloor(floor.rooms[0].id, m.id);
                          }
                        }}
                        className="flex flex-col gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 p-2 text-left transition hover:border-zinc-600"
                      >
                        <span
                          className="h-8 w-full rounded border border-zinc-700"
                          style={{ backgroundColor: m.color }}
                        />
                        <span className="truncate text-[11px] text-zinc-300">
                          {m.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        <main className="relative flex min-w-0 flex-1 overflow-hidden">
          {mode === "2d" && <FloorPlanner2D />}
          {(mode === "3d" || mode === "walk") && <Viewport3D />}
          {mode === "split" && (
            <div className="grid h-full w-full grid-cols-2 divide-x divide-zinc-800">
              <FloorPlanner2D />
              <Viewport3D />
            </div>
          )}

          <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950/90 px-2 py-1 shadow-xl backdrop-blur">
            {tools.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTool(t.id)}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  tool === t.id
                    ? "bg-sky-500 text-zinc-950"
                    : "text-zinc-300 hover:bg-zinc-800"
                }`}
              >
                {t.icon}
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}

            <div className="mx-1 h-4 w-px bg-zinc-800" />

            <button
              type="button"
              onClick={toggleSnap}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                snapEnabled
                  ? "bg-zinc-800 text-sky-300"
                  : "text-zinc-400 hover:bg-zinc-800"
              }`}
              title="Toggle snapping"
            >
              <Magnet className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleCeiling}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                showCeiling
                  ? "bg-zinc-800 text-sky-300"
                  : "text-zinc-400 hover:bg-zinc-800"
              }`}
              title="Toggle ceiling"
            >
              {showCeiling ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={cycleLighting}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                lightingPreset === "golden_hour"
                  ? "bg-amber-500/20 text-amber-300"
                  : lightingPreset === "evening"
                    ? "bg-indigo-500/20 text-indigo-300"
                    : "bg-zinc-800 text-sky-300"
              }`}
              title={`Lighting: ${lightingPreset} (click to cycle)`}
            >
              {lightingPreset === "daylight" ? (
                <Sun className="h-3.5 w-3.5" />
              ) : lightingPreset === "golden_hour" ? (
                <Sunset className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLowPerf}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                lowPerfMode
                  ? "bg-amber-500/20 text-amber-300"
                  : "text-zinc-400 hover:bg-zinc-800"
              }`}
              title="Toggle low performance mode"
            >
              <Gauge className="h-3.5 w-3.5" />
            </button>

            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as UnitSystem)}
              className="rounded-full bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-200 outline-none"
            >
              <option value="m">m</option>
              <option value="cm">cm</option>
              <option value="mm">mm</option>
              <option value="ft">ft/in</option>
            </select>
          </div>
        </main>

        {(selectedWall || selectedRoom || selectedObject) && floor && (
          <aside className="w-70 shrink-0 space-y-4 overflow-y-auto border-l border-zinc-800 bg-zinc-950 p-3.5">
            {selectedWall && (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold tracking-wide text-zinc-200 uppercase">
                    Wall
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      deleteElement("wall", selectedWall.id);
                      clearSelection();
                    }}
                    className="rounded p-1 text-red-400 hover:bg-red-500/10"
                    title="Delete wall"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1.5">
                    <span className="text-zinc-400">Length</span>
                    <span className="tabular-nums font-medium">
                      {formatLength(
                        wallLength(selectedWall, floor.nodes),
                        unit,
                      )}
                    </span>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-zinc-400">Thickness (m)</span>
                    <input
                      type="number"
                      step={0.01}
                      min={0.05}
                      max={0.6}
                      value={selectedWall.thickness}
                      onChange={(e) =>
                        updateWall(selectedWall.id, {
                          thickness: Math.max(0.05, Number(e.target.value)),
                        })
                      }
                      className="w-full rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 tabular-nums outline-none focus:border-sky-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-zinc-400">Height (m)</span>
                    <input
                      type="number"
                      step={0.1}
                      min={1.8}
                      max={5}
                      value={selectedWall.height}
                      onChange={(e) =>
                        updateWall(selectedWall.id, {
                          height: Math.max(1.8, Number(e.target.value)),
                        })
                      }
                      className="w-full rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 tabular-nums outline-none focus:border-sky-500"
                    />
                  </label>
                  <div className="space-y-1.5">
                    <span className="text-zinc-400">Paint Color</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {MATERIAL_SWATCHES.filter(
                        (m) => m.category === "wall",
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            updateWall(selectedWall.id, {
                              materialLeft: m.id,
                              materialRight: m.id,
                            })
                          }
                          className="h-7 rounded border border-zinc-700"
                          style={{ backgroundColor: m.color }}
                          title={m.name}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {selectedRoom && (
              <>
                <h3 className="text-xs font-semibold tracking-wide text-zinc-200 uppercase">
                  {selectedRoom.name}
                </h3>
                <div className="flex justify-between rounded border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs">
                  <span className="text-zinc-400">Area</span>
                  <span className="tabular-nums font-medium">
                    {formatArea(
                      computePolygonArea(selectedRoom.nodeIds, floor.nodes),
                      unit,
                    )}
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <span className="text-zinc-400">Floor Finish</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MATERIAL_SWATCHES.filter(
                      (m) => m.category === "floor",
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => updateRoomFloor(selectedRoom.id, m.id)}
                        className="flex items-center gap-2 rounded border border-zinc-800 bg-zinc-900 p-1.5 text-left hover:border-zinc-600"
                      >
                        <span
                          className="h-5 w-5 shrink-0 rounded border border-zinc-700"
                          style={{ backgroundColor: m.color }}
                        />
                        <span className="truncate text-[11px]">{m.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {selectedObject && (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold tracking-wide text-zinc-200 uppercase">
                    {getCatalogItem(selectedObject.assetId).name}
                  </h3>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const copyId = duplicateObject(selectedObject.id);
                        if (copyId) select("object", copyId);
                      }}
                      className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                      title="Duplicate"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteElement("object", selectedObject.id);
                        clearSelection();
                      }}
                      className="rounded p-1 text-red-400 hover:bg-red-500/10"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-zinc-400">Pos X (m)</span>
                      <input
                        type="number"
                        step={0.1}
                        value={Number(selectedObject.position[0].toFixed(2))}
                        onChange={(e) =>
                          updateObject(selectedObject.id, {
                            position: [
                              Number(e.target.value),
                              selectedObject.position[1],
                              selectedObject.position[2],
                            ],
                          })
                        }
                        className="w-full rounded border border-zinc-800 bg-zinc-900 px-2 py-1 tabular-nums outline-none focus:border-sky-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-zinc-400">Pos Z (m)</span>
                      <input
                        type="number"
                        step={0.1}
                        value={Number(selectedObject.position[2].toFixed(2))}
                        onChange={(e) =>
                          updateObject(selectedObject.id, {
                            position: [
                              selectedObject.position[0],
                              selectedObject.position[1],
                              Number(e.target.value),
                            ],
                          })
                        }
                        className="w-full rounded border border-zinc-800 bg-zinc-900 px-2 py-1 tabular-nums outline-none focus:border-sky-500"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <div className="flex justify-between text-zinc-400">
                      <span>Rotation</span>
                      <span className="tabular-nums">
                        {Math.round((selectedObject.rotationY * 180) / Math.PI)}
                        °
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={15}
                      value={Math.round(
                        (selectedObject.rotationY * 180) / Math.PI,
                      )}
                      onChange={(e) =>
                        updateObject(selectedObject.id, {
                          rotationY: (Number(e.target.value) * Math.PI) / 180,
                        })
                      }
                      className="w-full accent-sky-500"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-zinc-400">Finish Color</span>
                    <input
                      type="color"
                      value={
                        selectedObject.materialOverrides.primary ??
                        getCatalogItem(selectedObject.assetId).color
                      }
                      onChange={(e) =>
                        updateObject(selectedObject.id, {
                          colorOverride: e.target.value,
                        })
                      }
                      className="h-8 w-full cursor-pointer rounded border border-zinc-800 bg-zinc-900"
                    />
                  </label>
                </div>
              </>
            )}
          </aside>
        )}
      </div>

      <CommandPalette />
      <BomDialog />
      <RenderDialog projectId={projectId} />
    </div>
  );
}
