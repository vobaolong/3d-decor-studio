import Link from "next/link";
import { ArrowRight, Box, Plus } from "lucide-react";

const TEMPLATES = [
  {
    id: "demo",
    title: "Nordic Living Room",
    area: "27.0 m²",
    desc: "Furnished 6.0m × 4.5m apartment lounge with window, door, sofa, and TV wall.",
    accent: "from-sky-500/20 to-emerald-500/10",
  },
  {
    id: "studio-loft",
    title: "Minimalist Studio Loft",
    area: "37.5 m²",
    desc: "Airy 7.5m × 5.0m concrete-floor loft with dual windows, slate accent wall, and warm lounge seating.",
    accent: "from-amber-500/20 to-orange-500/10",
  },
  {
    id: "blank-room",
    title: "New Custom Space",
    area: "20.0 m²",
    desc: "Clean 5.0m × 4.0m empty room with an entry door, ready to draw walls, openings, and custom furniture.",
    accent: "from-zinc-700/40 to-zinc-800/20",
  },
];

export default function ProjectsPage() {
  return (
    <main className="min-h-screen bg-zinc-950 px-6 py-10 text-zinc-100">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="flex items-center gap-2 text-sm font-semibold text-white"
            >
              <Box className="h-5 w-5 text-sky-400" />
              Studio3D
            </Link>
            <span className="text-zinc-700">/</span>
            <h1 className="text-sm font-medium text-zinc-300">Projects</h1>
          </div>
          <Link
            href="/editor/demo"
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-medium text-zinc-950 hover:bg-sky-400"
          >
            <Plus className="h-3.5 w-3.5" />
            New Project
          </Link>
        </header>

        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/50 transition hover:border-zinc-700"
            >
              <div
                className={`flex h-36 items-end justify-between bg-gradient-to-br p-4 ${tpl.accent}`}
              >
                <span className="rounded-full border border-zinc-700/80 bg-zinc-950/70 px-2.5 py-0.5 text-[11px] text-zinc-300 tabular-nums">
                  {tpl.area}
                </span>
                <Box className="h-10 w-10 text-zinc-200/40" />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h2 className="text-sm font-semibold text-zinc-100">
                  {tpl.title}
                </h2>
                <p className="mt-1 flex-1 text-xs leading-relaxed text-zinc-400">
                  {tpl.desc}
                </p>
                <div className="mt-4 flex items-center gap-2">
                  <Link
                    href={`/editor/${tpl.id}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 hover:bg-white"
                  >
                    Open Editor
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href={`/share/${tpl.id}`}
                    className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
                  >
                    Preview
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
