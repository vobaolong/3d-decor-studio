"use client";

import React, { useMemo } from "react";
import { Download, FileSpreadsheet, X } from "lucide-react";
import {
  computePolygonArea,
  formatArea,
  formatLength,
  getCatalogItem,
  wallLength,
} from "@/lib/geometry/floorplan";
import { useEditorStore } from "@/stores/useEditorStore";
import { useSceneStore } from "@/stores/useSceneStore";

export function BomDialog() {
  const open = useEditorStore((s) => s.bomOpen);
  const setOpen = useEditorStore((s) => s.setBomOpen);
  const unit = useEditorStore((s) => s.unit);
  const scene = useSceneStore((s) => s.scene);
  const projectTitle = useSceneStore((s) => s.projectTitle);

  const summary = useMemo(() => {
    const floor = scene.floors[0];
    if (!floor) {
      return {
        floorArea: 0,
        totalWallLength: 0,
        netWallArea: 0,
        openings: 0,
        rows: [] as { assetId: string; name: string; qty: number }[],
      };
    }
    const floorArea = floor.rooms.reduce(
      (acc, r) => acc + computePolygonArea(r.nodeIds, floor.nodes),
      0,
    );
    let totalWallLength = 0;
    let netWallArea = 0;
    let openings = 0;
    for (const w of floor.walls) {
      const len = wallLength(w, floor.nodes);
      totalWallLength += len;
      const openingArea = w.openings.reduce(
        (acc, o) => acc + o.width * o.height,
        0,
      );
      openings += w.openings.length;
      netWallArea += Math.max(0, len * w.height - openingArea);
    }
    const map = new Map<string, number>();
    for (const obj of floor.objects) {
      map.set(obj.assetId, (map.get(obj.assetId) ?? 0) + 1);
    }
    const rows = Array.from(map.entries()).map(([assetId, qty]) => ({
      assetId,
      name: getCatalogItem(assetId).name,
      qty,
    }));
    return { floorArea, totalWallLength, netWallArea, openings, rows };
  }, [scene]);

  if (!open) return null;

  const handleExportCsv = () => {
    const lines = [
      ["Section", "Item", "Value", "Unit"].join(","),
      ["Space", "Floor Area", summary.floorArea.toFixed(2), "m2"].join(","),
      [
        "Space",
        "Total Wall Length",
        summary.totalWallLength.toFixed(2),
        "m",
      ].join(","),
      [
        "Space",
        "Net Paintable Wall Area",
        summary.netWallArea.toFixed(2),
        "m2",
      ].join(","),
      ["Space", "Doors & Windows", String(summary.openings), "count"].join(","),
      ...summary.rows.map((r) =>
        ["Furniture", `"${r.name}"`, String(r.qty), "pcs"].join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${projectTitle.toLowerCase().replace(/\s+/g, "-")}-bom.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Bill of Materials (BOM)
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

        <div className="space-y-4 p-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              {
                label: "Floor Area",
                value: formatArea(summary.floorArea, unit),
              },
              {
                label: "Wall Length",
                value: formatLength(summary.totalWallLength, unit),
              },
              {
                label: "Net Wall Area",
                value: `${summary.netWallArea.toFixed(1)} m²`,
              },
              { label: "Openings", value: String(summary.openings) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-2.5"
              >
                <div className="text-[10px] tracking-wide text-zinc-500 uppercase">
                  {stat.label}
                </div>
                <div className="mt-1 tabular-nums text-sm font-semibold text-zinc-100">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>

          <div className="overflow-hidden rounded-lg border border-zinc-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-900 text-zinc-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Furniture Item</th>
                  <th className="px-3 py-2 font-medium">Asset ID</th>
                  <th className="px-3 py-2 text-right font-medium">Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {summary.rows.map((row) => (
                  <tr key={row.assetId} className="text-zinc-200">
                    <td className="px-3 py-2">{row.name}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-zinc-500">
                      {row.assetId}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {row.qty}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-900"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-medium text-zinc-950 hover:bg-sky-400"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
