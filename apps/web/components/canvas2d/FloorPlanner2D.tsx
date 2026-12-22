"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  computePolygonArea,
  formatArea,
  formatLength,
  getCatalogItem,
  getMaterialById,
  snapPoint,
  wallLength,
} from "@/lib/geometry/floorplan";
import { useEditorStore } from "@/stores/useEditorStore";
import { useSceneStore } from "@/stores/useSceneStore";

const PX_PER_METER = 80;

export function FloorPlanner2D() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const floor = useSceneStore((s) => s.scene.floors[0]);
  const addWall = useSceneStore((s) => s.addWall);
  const addOpening = useSceneStore((s) => s.addOpening);
  const updateObject = useSceneStore((s) => s.updateObject);

  const tool = useEditorStore((s) => s.tool);
  const unit = useEditorStore((s) => s.unit);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);
  const selectedId = useEditorStore((s) => s.selectedId);
  const selectedKind = useEditorStore((s) => s.selectedKind);
  const select = useEditorStore((s) => s.select);
  const clearSelection = useEditorStore((s) => s.clearSelection);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [drawStart, setDrawStart] = useState<{
    x: number;
    y: number;
    nodeId?: string;
  } | null>(null);
  const [hoverPoint, setHoverPoint] = useState<{
    x: number;
    y: number;
    nodeId?: string;
  } | null>(null);
  const [draggingObjId, setDraggingObjId] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const panOrigin = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });

  const viewBox = useMemo(() => {
    const w = 9 / zoom;
    const h = 6.5 / zoom;
    const cx = 3 - pan.x / (PX_PER_METER * zoom);
    const cy = 2.25 - pan.y / (PX_PER_METER * zoom);
    return `${(cx - w / 2) * PX_PER_METER} ${(cy - h / 2) * PX_PER_METER} ${w * PX_PER_METER} ${h * PX_PER_METER}`;
  }, [zoom, pan]);

  if (!floor) return null;

  const clientToWorld = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const [vx, vy, vw, vh] = viewBox.split(" ").map(Number);
    const sx = vx + ((clientX - rect.left) / rect.width) * vw;
    const sy = vy + ((clientY - rect.top) / rect.height) * vh;
    return { x: sx / PX_PER_METER, y: sy / PX_PER_METER };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isPanning) {
      setPan({
        x: panOrigin.current.panX + (e.clientX - panOrigin.current.clientX),
        y: panOrigin.current.panY + (e.clientY - panOrigin.current.clientY),
      });
      return;
    }

    const raw = clientToWorld(e.clientX, e.clientY);
    if (draggingObjId) {
      const snapped = snapPoint(raw.x, raw.y, {}, snapEnabled);
      const obj = floor.objects.find((o) => o.id === draggingObjId);
      if (obj) {
        updateObject(draggingObjId, {
          position: [snapped.x, obj.position[1], snapped.y],
        });
      }
      return;
    }

    if (tool === "wall") {
      const snapped = snapPoint(
        raw.x,
        raw.y,
        floor.nodes,
        snapEnabled,
        drawStart ?? undefined,
      );
      setHoverPoint({
        x: snapped.x,
        y: snapped.y,
        nodeId: snapped.snappedNodeId,
      });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button === 1 || e.button === 2 || (e.button === 0 && e.shiftKey)) {
      setIsPanning(true);
      panOrigin.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      return;
    }

    if (tool === "wall") {
      const raw = clientToWorld(e.clientX, e.clientY);
      const snapped = snapPoint(
        raw.x,
        raw.y,
        floor.nodes,
        snapEnabled,
        drawStart ?? undefined,
      );
      if (!drawStart) {
        setDrawStart({
          x: snapped.x,
          y: snapped.y,
          nodeId: snapped.snappedNodeId,
        });
      } else {
        const created = addWall(
          drawStart.x,
          drawStart.y,
          snapped.x,
          snapped.y,
          drawStart.nodeId,
          snapped.snappedNodeId,
        );
        if (created) {
          select("wall", created);
        }
        setDrawStart(null);
      }
      return;
    }

    if (e.target === svgRef.current) {
      clearSelection();
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    setDraggingObjId(null);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    setZoom((z) => Math.max(0.4, Math.min(3.5, z * factor)));
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-950 select-none">
      <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-md border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-[11px] font-medium tracking-wide text-zinc-300 uppercase backdrop-blur">
        2D Plan
      </div>

      {tool === "wall" && (
        <div className="pointer-events-none absolute top-3 right-3 z-10 rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-300">
          {drawStart
            ? "Click end point to place wall (Esc cancels)"
            : "Click start point to draw a wall"}
        </div>
      )}

      <svg
        ref={svgRef}
        viewBox={viewBox}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onWheel={handleWheel}
        onContextMenu={(e) => e.preventDefault()}
        className={`h-full w-full ${tool === "wall" ? "cursor-crosshair" : draggingObjId ? "cursor-grabbing" : "cursor-default"}`}
      >
        <defs>
          <pattern
            id="grid-minor"
            width={PX_PER_METER * 0.5}
            height={PX_PER_METER * 0.5}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${PX_PER_METER * 0.5} 0 L 0 0 0 ${PX_PER_METER * 0.5}`}
              fill="none"
              stroke="#18181b"
              strokeWidth="1"
            />
          </pattern>
          <pattern
            id="grid-major"
            width={PX_PER_METER}
            height={PX_PER_METER}
            patternUnits="userSpaceOnUse"
          >
            <rect
              width={PX_PER_METER}
              height={PX_PER_METER}
              fill="url(#grid-minor)"
            />
            <path
              d={`M ${PX_PER_METER} 0 L 0 0 0 ${PX_PER_METER}`}
              fill="none"
              stroke="#27272a"
              strokeWidth="1.2"
            />
          </pattern>
        </defs>

        <rect
          x={-5000}
          y={-5000}
          width={10000}
          height={10000}
          fill="url(#grid-major)"
        />

        {/* Rooms */}
        {floor.rooms.map((room) => {
          const pts = room.nodeIds.map((id) => floor.nodes[id]).filter(Boolean);
          if (pts.length < 3) return null;
          const d =
            pts
              .map(
                (p, i) =>
                  `${i === 0 ? "M" : "L"} ${p.x * PX_PER_METER} ${p.y * PX_PER_METER}`,
              )
              .join(" ") + " Z";
          const cx =
            (pts.reduce((acc, p) => acc + p.x, 0) / pts.length) * PX_PER_METER;
          const cy =
            (pts.reduce((acc, p) => acc + p.y, 0) / pts.length) * PX_PER_METER;
          const area = computePolygonArea(room.nodeIds, floor.nodes);
          const floorMat = getMaterialById(room.floorMaterialId);
          const isSelected = selectedKind === "room" && selectedId === room.id;

          return (
            <g
              key={room.id}
              onClick={(e) => {
                e.stopPropagation();
                if (tool === "select") select("room", room.id);
              }}
              className="cursor-pointer"
            >
              <path
                d={d}
                fill={floorMat.color}
                fillOpacity={isSelected ? 0.28 : 0.16}
                stroke={isSelected ? "#38bdf8" : "none"}
                strokeWidth={2}
              />
              <text
                x={cx}
                y={cy - 4}
                textAnchor="middle"
                fill="#e4e4e7"
                fontSize="13"
                fontWeight="600"
              >
                {room.name}
              </text>
              <text
                x={cx}
                y={cy + 14}
                textAnchor="middle"
                fill="#a1a1aa"
                fontSize="11"
                className="tabular-nums"
              >
                {formatArea(area, unit)}
              </text>
            </g>
          );
        })}

        {/* Furniture Footprints */}
        {floor.objects.map((obj) => {
          const item = getCatalogItem(obj.assetId);
          const w = item.width * obj.scale[0] * PX_PER_METER;
          const d = item.depth * obj.scale[2] * PX_PER_METER;
          const x = obj.position[0] * PX_PER_METER;
          const y = obj.position[2] * PX_PER_METER;
          const deg = -(obj.rotationY * 180) / Math.PI;
          const fill = obj.materialOverrides.primary ?? item.color;
          const isSelected = selectedKind === "object" && selectedId === obj.id;

          return (
            <g
              key={obj.id}
              transform={`translate(${x}, ${y}) rotate(${deg})`}
              onPointerDown={(e) => {
                e.stopPropagation();
                if (tool === "select") {
                  select("object", obj.id);
                  setDraggingObjId(obj.id);
                }
              }}
              className="cursor-move"
            >
              <rect
                x={-w / 2}
                y={-d / 2}
                width={w}
                height={d}
                rx={4}
                fill={fill}
                fillOpacity={obj.assetId === "rug-01" ? 0.32 : 0.72}
                stroke={isSelected ? "#38bdf8" : "#18181b"}
                strokeWidth={isSelected ? 2.5 : 1.2}
              />
              <text
                x={0}
                y={3}
                textAnchor="middle"
                fill="#09090b"
                fontSize="8.5"
                fontWeight="600"
                className="pointer-events-none"
              >
                {item.name.split(" ")[0]}
              </text>
            </g>
          );
        })}

        {/* Walls & Openings */}
        {floor.walls.map((wall) => {
          const a = floor.nodes[wall.start];
          const b = floor.nodes[wall.end];
          if (!a || !b) return null;
          const len = wallLength(wall, floor.nodes);
          const angleDeg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
          const thickPx = wall.thickness * PX_PER_METER;
          const lenPx = len * PX_PER_METER;
          const isSelected = selectedKind === "wall" && selectedId === wall.id;

          return (
            <g
              key={wall.id}
              transform={`translate(${a.x * PX_PER_METER}, ${a.y * PX_PER_METER}) rotate(${angleDeg})`}
              onClick={(e) => {
                e.stopPropagation();
                if (tool === "door" || tool === "window") {
                  const local = clientToWorld(e.clientX, e.clientY);
                  const ux = (b.x - a.x) / (len || 1);
                  const uy = (b.y - a.y) / (len || 1);
                  const offset = (local.x - a.x) * ux + (local.y - a.y) * uy;
                  addOpening(wall.id, tool, offset);
                } else {
                  select("wall", wall.id);
                }
              }}
              className="cursor-pointer"
            >
              <rect
                x={0}
                y={-thickPx / 2}
                width={lenPx}
                height={thickPx}
                fill={isSelected ? "#38bdf8" : "#d4d4d8"}
                stroke={isSelected ? "#0284c7" : "#3f3f46"}
                strokeWidth={1}
              />

              {/* Openings */}
              {wall.openings.map((op) => {
                const ox = op.offset * PX_PER_METER;
                const ow = op.width * PX_PER_METER;
                if (op.type === "door") {
                  return (
                    <g key={op.id}>
                      <rect
                        x={ox}
                        y={-thickPx / 2 - 1}
                        width={ow}
                        height={thickPx + 2}
                        fill="#09090b"
                      />
                      <line
                        x1={ox}
                        y1={0}
                        x2={ox}
                        y2={ow}
                        stroke="#f59e0b"
                        strokeWidth={2}
                      />
                      <path
                        d={`M ${ox} ${ow} A ${ow} ${ow} 0 0 0 ${ox + ow} 0`}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth={1}
                        strokeDasharray="4 3"
                      />
                    </g>
                  );
                }
                return (
                  <g key={op.id}>
                    <rect
                      x={ox}
                      y={-thickPx / 2 - 1}
                      width={ow}
                      height={thickPx + 2}
                      fill="#0c4a6e"
                    />
                    <line
                      x1={ox}
                      y1={0}
                      x2={ox + ow}
                      y2={0}
                      stroke="#38bdf8"
                      strokeWidth={2}
                    />
                  </g>
                );
              })}

              {/* Live Dimension Label */}
              <g
                transform={`translate(${lenPx / 2}, ${-thickPx / 2 - 12}) rotate(${Math.abs(angleDeg) > 90 ? 180 : 0})`}
              >
                <rect
                  x={-26}
                  y={-9}
                  width={52}
                  height={15}
                  rx={3}
                  fill="#09090b"
                  fillOpacity={0.85}
                />
                <text
                  x={0}
                  y={2}
                  textAnchor="middle"
                  fill="#a1a1aa"
                  fontSize="9.5"
                  className="tabular-nums"
                >
                  {formatLength(len, unit)}
                </text>
              </g>
            </g>
          );
        })}

        {/* Wall Nodes */}
        {Object.entries(floor.nodes).map(([id, node]) => (
          <circle
            key={id}
            cx={node.x * PX_PER_METER}
            cy={node.y * PX_PER_METER}
            r={4.5}
            fill="#18181b"
            stroke="#a1a1aa"
            strokeWidth={1.5}
          />
        ))}

        {/* Active Wall Drawing Preview */}
        {tool === "wall" && drawStart && hoverPoint && (
          <g className="pointer-events-none">
            <line
              x1={drawStart.x * PX_PER_METER}
              y1={drawStart.y * PX_PER_METER}
              x2={hoverPoint.x * PX_PER_METER}
              y2={hoverPoint.y * PX_PER_METER}
              stroke="#38bdf8"
              strokeWidth={6}
              strokeLinecap="round"
              strokeOpacity={0.65}
            />
            <circle
              cx={hoverPoint.x * PX_PER_METER}
              cy={hoverPoint.y * PX_PER_METER}
              r={5}
              fill="#38bdf8"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
