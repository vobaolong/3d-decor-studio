"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Box } from "lucide-react";
import { Viewport3D } from "@/components/viewport3d/Viewport3D";
import { useSceneStore } from "@/stores/useSceneStore";
import { useEditorStore } from "@/stores/useEditorStore";

export function ShareViewer({ slug }: { slug: string }) {
  const loadScene = useSceneStore((s) => s.loadScene);
  const projectTitle = useSceneStore((s) => s.projectTitle);
  const clearSelection = useEditorStore((s) => s.clearSelection);

  useEffect(() => {
    clearSelection();
    try {
      const raw = window.localStorage.getItem(`studio-scene-${slug}`);
      if (raw) {
        loadScene(JSON.parse(raw));
      }
    } catch {
      // Fallback to default scene
    }
  }, [slug, loadScene, clearSelection]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950/85 px-3 py-1.5 shadow-lg backdrop-blur">
        <Link
          href="/projects"
          className="flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-100"
          title="Back to projects"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </Link>
        <Box className="h-3.5 w-3.5 text-sky-400" />
        <span className="text-xs font-medium">{projectTitle}</span>
        <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] text-zinc-400">
          Read-only
        </span>
      </div>

      <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-full border border-zinc-800 bg-zinc-950/80 px-3 py-1 text-[11px] text-zinc-400 backdrop-blur">
        Drag to orbit · Scroll to zoom · Right-drag to pan
      </div>

      <Viewport3D readOnly />
    </div>
  );
}
