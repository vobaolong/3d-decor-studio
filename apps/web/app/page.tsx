import Link from "next/link";
import { ArrowRight, Box, Layers, Sparkles } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 text-zinc-100">
      <div className="max-w-2xl text-center">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs text-zinc-300">
          <Sparkles className="h-3.5 w-3.5 text-sky-400" />
          Phase 2 · Live 2D Floor Planner &amp; 3D Studio
        </div>

        <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
          Design interiors in real-time 2D &amp; 3D
        </h1>
        <p className="mt-4 text-base leading-relaxed text-zinc-400">
          Draw walls with snapping, cut doors and windows instantaneously,
          furnish rooms to scale, and inspect everything in a browser-native
          Three.js studio powered by Rust.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/editor/demo"
            className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-medium text-zinc-950 transition hover:bg-sky-400"
          >
            Open 3D Studio
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
          {[
            {
              icon: <Layers className="h-4 w-4 text-sky-400" />,
              title: "2D ↔ 3D Sync",
              desc: "Single SceneDocument source of truth in meters.",
            },
            {
              icon: <Box className="h-4 w-4 text-sky-400" />,
              title: "Clean Openings",
              desc: "THREE.Path holes extruded without runtime CSG.",
            },
            {
              icon: <Sparkles className="h-4 w-4 text-sky-400" />,
              title: "Undo / Redo",
              desc: "Zundo history with automatic local draft saving.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4"
            >
              {f.icon}
              <h2 className="mt-2.5 text-sm font-medium text-zinc-100">
                {f.title}
              </h2>
              <p className="mt-1 text-xs text-zinc-400">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
