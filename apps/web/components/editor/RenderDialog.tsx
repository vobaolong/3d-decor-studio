"use client";

import React, { useEffect, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Download,
  Loader2,
  Moon,
  Sparkles,
  Sun,
  Sunset,
  X,
} from "lucide-react";
import { apiClient } from "@/lib/api/client";
import type { RenderJobType, RenderLightingPreset } from "@/lib/api/schema";
import { useEditorStore } from "@/stores/useEditorStore";

const RESOLUTION_OPTIONS: {
  id: RenderJobType;
  label: string;
  size: string;
  credits: number;
}[] = [
  { id: "image_hd", label: "HD 1080p", size: "1920 × 1080", credits: 1 },
  { id: "image_4k", label: "4K Ultra", size: "3840 × 2160", credits: 3 },
  {
    id: "panorama_360",
    label: "360° Panorama",
    size: "4096 × 2048",
    credits: 4,
  },
];

const LIGHTING_OPTIONS: {
  id: RenderLightingPreset;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: "daylight", label: "Daylight", icon: <Sun className="h-3.5 w-3.5" /> },
  {
    id: "golden_hour",
    label: "Golden Hour",
    icon: <Sunset className="h-3.5 w-3.5" />,
  },
  { id: "evening", label: "Evening", icon: <Moon className="h-3.5 w-3.5" /> },
];

type RenderPhase = "idle" | "rendering" | "done";

export function RenderDialog({ projectId }: { projectId: string }) {
  const open = useEditorStore((s) => s.renderOpen);
  const setOpen = useEditorStore((s) => s.setRenderOpen);
  const lighting = useEditorStore((s) => s.lightingPreset);
  const setLighting = useEditorStore((s) => s.setLightingPreset);

  const [jobType, setJobType] = useState<RenderJobType>("image_hd");
  const [phase, setPhase] = useState<RenderPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [jobSource, setJobSource] = useState<"cloud" | "local" | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [captureNote, setCaptureNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setPhase("idle");
      setProgress(0);
      setCaptureNote(null);
    }
  }, [open]);

  if (!open) return null;

  const selectedOption =
    RESOLUTION_OPTIONS.find((r) => r.id === jobType) ?? RESOLUTION_OPTIONS[0];

  const captureCanvasSnapshot = (): string | null => {
    const canvas = document.querySelector("canvas");
    if (!canvas) return null;
    try {
      return canvas.toDataURL("image/png");
    } catch {
      return null;
    }
  };

  const handleStartRender = async () => {
    setPhase("rendering");
    setProgress(10);
    setPreviewUrl(null);
    setCaptureNote(null);
    setJobId(null);

    const idempotencyKey =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `render-${Date.now()}`;

    try {
      const job = await apiClient.createRender(
        projectId,
        { job_type: jobType, lighting_preset: lighting },
        idempotencyKey,
        "local:ws-demo:editor",
      );
      setJobId(job.id);
      setJobSource("cloud");
    } catch {
      setJobId(`local-${idempotencyKey.slice(0, 8)}`);
      setJobSource("local");
    }

    const steps = [28, 52, 76, 94, 100];
    for (let i = 0; i < steps.length; i += 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 260));
      setProgress(steps[i]);
    }

    const snapshot = captureCanvasSnapshot();
    if (snapshot) {
      setPreviewUrl(snapshot);
    } else {
      setCaptureNote(
        "Switch to Split or 3D view before rendering to capture a live PNG snapshot.",
      );
    }
    setPhase("done");
  };

  const handleDownload = () => {
    if (!previewUrl) return;
    const link = document.createElement("a");
    link.href = previewUrl;
    link.download = `studio3d-${projectId}-${jobType}-${lighting}.png`;
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Cloud Render
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4 text-xs">
          <div className="space-y-2">
            <p className="text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
              Resolution
            </p>
            <div className="grid grid-cols-3 gap-2">
              {RESOLUTION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={phase === "rendering"}
                  onClick={() => setJobType(opt.id)}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    jobType === opt.id
                      ? "border-sky-500 bg-sky-500/10 text-zinc-100"
                      : "border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  <div className="font-medium">{opt.label}</div>
                  <div className="tabular-nums text-[10px] text-zinc-500">
                    {opt.size}
                  </div>
                  <div className="mt-1 tabular-nums text-[10px] text-sky-400">
                    {opt.credits} {opt.credits === 1 ? "credit" : "credits"}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-medium tracking-wide text-zinc-400 uppercase">
              Lighting Mood (live preview)
            </p>
            <div className="grid grid-cols-3 gap-2">
              {LIGHTING_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={phase === "rendering"}
                  onClick={() => setLighting(opt.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 font-medium transition ${
                    lighting === opt.id
                      ? "border-sky-500 bg-sky-500/10 text-sky-300"
                      : "border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:border-zinc-700"
                  }`}
                >
                  {opt.icon}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {phase === "rendering" && (
            <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
              <div className="flex items-center justify-between text-zinc-200">
                <span className="flex items-center gap-2 font-medium">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
                  Rendering {selectedOption.label}...
                </span>
                <span className="tabular-nums text-sky-400">{progress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-sky-500 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {phase === "done" && (
            <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-medium text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Render Ready{" "}
                  {jobSource === "local"
                    ? "(Local Preview)"
                    : "(Cloud Job Queued)"}
                </span>
                {jobId && (
                  <span className="tabular-nums text-[10px] text-zinc-500">
                    #{jobId.slice(0, 8)}
                  </span>
                )}
              </div>
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="3D Render Snapshot"
                  className="max-h-52 w-full rounded-md border border-zinc-800 object-cover"
                />
              )}
              {captureNote && (
                <p className="text-[11px] text-amber-300">{captureNote}</p>
              )}
              {jobSource === "local" && (
                <p className="text-[11px] text-zinc-400">
                  Local snapshot generated directly from the WebGL viewport
                  (cloud GPU worker is not connected yet).
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800 bg-zinc-950 px-4 py-3">
          <span className="tabular-nums text-[11px] text-zinc-500">
            Estimated cost: {selectedOption.credits}{" "}
            {selectedOption.credits === 1 ? "credit" : "credits"}
          </span>
          <div className="flex items-center gap-2">
            {phase === "done" && previewUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-100 hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </button>
            )}
            <button
              type="button"
              disabled={phase === "rendering"}
              onClick={handleStartRender}
              className="flex h-8 items-center gap-1.5 rounded-md bg-sky-500 px-3.5 text-xs font-medium text-zinc-950 hover:bg-sky-400 disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5" />
              {phase === "done" ? "Render Again" : "Start Render"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
