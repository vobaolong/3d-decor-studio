"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Grid,
  OrbitControls,
  PointerLockControls,
  RoundedBox,
  TransformControls,
} from "@react-three/drei";
import * as THREE from "three";
import type { Floor, SceneObject, Wall } from "@studio/scene-schema";
import type { RenderLightingPreset } from "@/lib/api/schema";
import {
  getCatalogItem,
  getMaterialById,
  wallLength,
} from "@/lib/geometry/floorplan";
import {
  getFabricTextures,
  getPlasterBumpTexture,
  getStoneTileTextures,
  getWoodPlankTextures,
} from "@/lib/geometry/textures";
import { GltfModel } from "@/components/viewport3d/GltfModel";
import { useAssetStore } from "@/stores/useAssetStore";
import { useEditorStore, type CameraViewId } from "@/stores/useEditorStore";
import { useSceneStore } from "@/stores/useSceneStore";

const LIGHTING_RIG: Record<
  RenderLightingPreset,
  {
    label: string;
    bg: string;
    ambient: number;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    dirColor: string;
    dirIntensity: number;
    dirPos: [number, number, number];
    gridCell: string;
    gridSection: string;
    envPreset: "apartment" | "sunset" | "night";
    envIntensity: number;
  }
> = {
  daylight: {
    label: "Daylight",
    bg: "#1f2228",
    ambient: 0.42,
    hemiSky: "#f8fafc",
    hemiGround: "#475569",
    hemiIntensity: 0.55,
    dirColor: "#fffaf0",
    dirIntensity: 1.45,
    dirPos: [9, 14, 7],
    gridCell: "#27272a",
    gridSection: "#3f3f46",
    envPreset: "apartment",
    envIntensity: 0.65,
  },
  golden_hour: {
    label: "Golden Hour",
    bg: "#231b17",
    ambient: 0.32,
    hemiSky: "#fed7aa",
    hemiGround: "#451a03",
    hemiIntensity: 0.5,
    dirColor: "#fdba74",
    dirIntensity: 1.8,
    dirPos: [14, 5.5, 9],
    gridCell: "#2f241f",
    gridSection: "#574033",
    envPreset: "sunset",
    envIntensity: 0.6,
  },
  evening: {
    label: "Evening",
    bg: "#0b101b",
    ambient: 0.2,
    hemiSky: "#93c5fd",
    hemiGround: "#0f172a",
    hemiIntensity: 0.38,
    dirColor: "#bfdbfe",
    dirIntensity: 0.8,
    dirPos: [-8, 10, -6],
    gridCell: "#172033",
    gridSection: "#2a3855",
    envPreset: "night",
    envIntensity: 0.45,
  },
};

function ExtrudedWall({
  wall,
  nodes,
  isSelected,
  castShadow,
  transparent,
  onSelect,
}: {
  wall: Wall;
  nodes: Floor["nodes"];
  isSelected: boolean;
  castShadow: boolean;
  /** Fades this wall when the camera views the room from its outer side. */
  transparent: boolean;
  onSelect: () => void;
}) {
  const start = nodes[wall.start];
  const end = nodes[wall.end];
  const len = wallLength(wall, nodes);

  const plasterBump = useMemo(
    () => (typeof document !== "undefined" ? getPlasterBumpTexture() : null),
    [],
  );

  const geometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(len, 0);
    shape.lineTo(len, wall.height);
    shape.lineTo(0, wall.height);
    shape.closePath();

    // ADR-004: Cut doors/windows via THREE.Path holes prior to extrusion (no runtime CSG).
    for (const op of wall.openings) {
      if (op.offset + op.width > len) continue;
      const hole = new THREE.Path();
      hole.moveTo(op.offset, op.sillHeight);
      hole.lineTo(op.offset + op.width, op.sillHeight);
      hole.lineTo(
        op.offset + op.width,
        Math.min(wall.height - 0.05, op.sillHeight + op.height),
      );
      hole.lineTo(
        op.offset,
        Math.min(wall.height - 0.05, op.sillHeight + op.height),
      );
      hole.closePath();
      shape.holes.push(hole);
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: wall.thickness,
      bevelEnabled: false,
    });
    geo.translate(0, 0, -wall.thickness / 2);
    return geo;
  }, [len, wall.height, wall.thickness, wall.openings]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  if (!start || !end || len < 0.05) return null;

  const angleY = -Math.atan2(end.y - start.y, end.x - start.x);
  const mat = getMaterialById(wall.materialLeft);

  // Split baseboard segments around doors (sillHeight === 0)
  const doorRanges = wall.openings
    .filter((op) => op.sillHeight < 0.05)
    .map((op) => [op.offset, op.offset + op.width] as const)
    .sort((a, b) => a[0] - b[0]);
  const baseboardSegs: [number, number][] = [];
  let cursor = 0;
  for (const [d0, d1] of doorRanges) {
    if (d0 - cursor > 0.05) baseboardSegs.push([cursor, d0]);
    cursor = Math.max(cursor, d1);
  }
  if (len - cursor > 0.05) baseboardSegs.push([cursor, len]);

  return (
    <group position={[start.x, 0, start.y]} rotation={[0, angleY, 0]}>
      <mesh
        geometry={geometry}
        castShadow={castShadow && !transparent}
        receiveShadow={castShadow}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <meshStandardMaterial
          color={isSelected ? "#38bdf8" : mat.color}
          roughness={mat.roughness}
          metalness={mat.metalness}
          bumpMap={plasterBump ?? undefined}
          bumpScale={0.008}
          transparent={transparent}
          opacity={transparent ? 0.16 : 1}
          depthWrite={!transparent}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Architectural Baseboards / Skirting */}
      {baseboardSegs.map(([a, b], idx) => (
        <mesh
          key={idx}
          position={[(a + b) / 2, 0.045, 0]}
          receiveShadow={castShadow}
        >
          <boxGeometry args={[b - a, 0.09, wall.thickness + 0.022]} />
          <meshStandardMaterial
            color="#e7e5e4"
            roughness={0.62}
            transparent={transparent}
            opacity={transparent ? 0.2 : 1}
          />
        </mesh>
      ))}

      {wall.openings.map((op) => {
        if (op.type === "window") {
          return (
            <group key={op.id} position={[op.offset, 0, 0]}>
              {/* Outer window frame */}
              <mesh
                position={[op.width / 2, op.sillHeight + op.height - 0.025, 0]}
              >
                <boxGeometry args={[op.width, 0.05, wall.thickness + 0.03]} />
                <meshStandardMaterial
                  color="#27272a"
                  roughness={0.35}
                  metalness={0.4}
                />
              </mesh>
              {/* Window sill */}
              <mesh
                position={[op.width / 2, op.sillHeight + 0.015, 0]}
                castShadow={castShadow}
                receiveShadow={castShadow}
              >
                <boxGeometry
                  args={[op.width + 0.08, 0.04, wall.thickness + 0.07]}
                />
                <meshStandardMaterial color="#f5f5f4" roughness={0.5} />
              </mesh>
              <mesh position={[0.025, op.sillHeight + op.height / 2, 0]}>
                <boxGeometry args={[0.05, op.height, wall.thickness + 0.03]} />
                <meshStandardMaterial
                  color="#27272a"
                  roughness={0.35}
                  metalness={0.4}
                />
              </mesh>
              <mesh
                position={[op.width - 0.025, op.sillHeight + op.height / 2, 0]}
              >
                <boxGeometry args={[0.05, op.height, wall.thickness + 0.03]} />
                <meshStandardMaterial
                  color="#27272a"
                  roughness={0.35}
                  metalness={0.4}
                />
              </mesh>
              {/* Center vertical mullion */}
              <mesh position={[op.width / 2, op.sillHeight + op.height / 2, 0]}>
                <boxGeometry args={[0.035, op.height - 0.04, 0.05]} />
                <meshStandardMaterial
                  color="#27272a"
                  roughness={0.35}
                  metalness={0.4}
                />
              </mesh>
              {/* Glass pane */}
              <mesh position={[op.width / 2, op.sillHeight + op.height / 2, 0]}>
                <boxGeometry args={[op.width - 0.06, op.height - 0.06, 0.02]} />
                <meshPhysicalMaterial
                  color="#bae6fd"
                  transparent
                  opacity={0.28}
                  roughness={0.05}
                  metalness={0.15}
                  reflectivity={0.9}
                />
              </mesh>
            </group>
          );
        }
        return (
          <group key={op.id} position={[op.offset, 0, 0]}>
            {/* Door casing */}
            <mesh position={[0.04, op.height / 2, 0]} castShadow={castShadow}>
              <boxGeometry args={[0.07, op.height, wall.thickness + 0.035]} />
              <meshStandardMaterial color="#6b4c33" roughness={0.62} />
            </mesh>
            <mesh
              position={[op.width - 0.04, op.height / 2, 0]}
              castShadow={castShadow}
            >
              <boxGeometry args={[0.07, op.height, wall.thickness + 0.035]} />
              <meshStandardMaterial color="#6b4c33" roughness={0.62} />
            </mesh>
            <mesh
              position={[op.width / 2, op.height - 0.035, 0]}
              castShadow={castShadow}
            >
              <boxGeometry
                args={[op.width + 0.02, 0.07, wall.thickness + 0.035]}
              />
              <meshStandardMaterial color="#6b4c33" roughness={0.62} />
            </mesh>
            {/* Slightly ajar wooden door leaf */}
            <group position={[0.07, 0, -0.02]} rotation={[0, -0.22, 0]}>
              <mesh
                position={[(op.width - 0.14) / 2, (op.height - 0.08) / 2, 0]}
                castShadow={castShadow}
              >
                <boxGeometry args={[op.width - 0.14, op.height - 0.08, 0.04]} />
                <meshStandardMaterial color="#8c6849" roughness={0.58} />
              </mesh>
              {/* Brass door handle */}
              <mesh position={[op.width - 0.25, 0.98, 0.04]}>
                <sphereGeometry args={[0.028, 12, 12]} />
                <meshStandardMaterial
                  color="#d4af37"
                  metalness={0.85}
                  roughness={0.22}
                />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
}

function RoomFloorMesh({
  nodeIds,
  nodes,
  materialId,
  showCeiling,
  ceilingHeight,
  isSelected,
  receiveShadow,
  onSelect,
}: {
  nodeIds: string[];
  nodes: Floor["nodes"];
  materialId?: string;
  showCeiling: boolean;
  ceilingHeight: number;
  isSelected: boolean;
  receiveShadow: boolean;
  onSelect: () => void;
}) {
  const geometry = useMemo(() => {
    const pts = nodeIds.map((id) => nodes[id]).filter(Boolean);
    if (pts.length < 3) return null;
    const shape = new THREE.Shape();
    shape.moveTo(pts[0].x, -pts[0].y);
    for (let i = 1; i < pts.length; i += 1) {
      shape.lineTo(pts[i].x, -pts[i].y);
    }
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    // Normalize UVs into meters so plank/tile textures have consistent real-world scale
    const pos = geo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i += 1) {
      uv[i * 2] = pos.getX(i) / 3.2;
      uv[i * 2 + 1] = pos.getY(i) / 3.2;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return geo;
  }, [nodeIds, nodes]);

  const floorTex = useMemo(() => {
    if (typeof document === "undefined") return null;
    if (materialId === "mat-walnut-floor")
      return getWoodPlankTextures("#6f4e37", "#5c3f2c", "walnut");
    if (materialId === "mat-terrazzo")
      return getStoneTileTextures("terrazzo", "#d1d5db");
    if (materialId === "mat-marble")
      return getStoneTileTextures("marble", "#e5e7eb");
    return getWoodPlankTextures("#c8a982", "#bd9d76", "oak");
  }, [materialId]);

  useEffect(() => {
    return () => {
      geometry?.dispose();
    };
  }, [geometry]);

  if (!geometry) return null;
  const mat = getMaterialById(materialId);

  return (
    <group>
      <mesh
        geometry={geometry}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.002, 0]}
        receiveShadow={receiveShadow}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        <meshStandardMaterial
          color={isSelected ? "#7dd3fc" : floorTex ? "#ffffff" : mat.color}
          map={floorTex?.map}
          bumpMap={floorTex?.bumpMap}
          bumpScale={0.018}
          roughness={mat.roughness}
          metalness={mat.metalness}
        />
      </mesh>
      {showCeiling && (
        <mesh
          geometry={geometry}
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, ceilingHeight, 0]}
        >
          <meshStandardMaterial
            color="#f4f4f5"
            roughness={0.95}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

function FurnitureMesh({
  obj,
  isSelected,
  enableGizmo,
  castShadow,
  eveningGlow,
  ceilingHeight,
  onSelect,
  onTransformChange,
  onDraggingChange,
}: {
  obj: SceneObject;
  isSelected: boolean;
  enableGizmo: boolean;
  castShadow: boolean;
  eveningGlow: boolean;
  ceilingHeight: number;
  onSelect: () => void;
  onTransformChange: (pos: [number, number, number]) => void;
  onDraggingChange: (dragging: boolean) => void;
}) {
  const [groupEl, setGroupEl] = useState<THREE.Group | null>(null);
  const customAsset = useAssetStore((s) => s.getCustomAsset(obj.assetId));
  const item = getCatalogItem(obj.assetId);
  // Ceiling fixtures hang downward from their anchor; everything else sits on the floor.
  const anchoredY = item.ceilingMounted ? ceilingHeight : obj.position[1];
  const primary = obj.materialOverrides.primary ?? item.color;
  const highlight = isSelected ? "#38bdf8" : undefined;
  const fabricTex = useMemo(
    () => (typeof document !== "undefined" ? getFabricTextures() : null),
    [],
  );

  const arcLampGeo = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.22, 0.05, 0),
      new THREE.Vector3(-0.25, 1.75, 0),
      new THREE.Vector3(0.28, 1.62, 0),
    );
    return new THREE.TubeGeometry(curve, 24, 0.016, 10, false);
  }, []);

  useEffect(() => {
    return () => {
      arcLampGeo.dispose();
    };
  }, [arcLampGeo]);

  const renderShape = () => {
    switch (obj.assetId) {
      case "sofa-l-01":
        return (
          <group>
            {/* Tapered oak legs */}
            {[
              [-item.width / 2 + 0.14, -item.depth / 2 + 0.14],
              [item.width / 2 - 0.14, -item.depth / 2 + 0.14],
              [-item.width / 2 + 0.14, item.depth / 2 - 0.14],
              [item.width / 2 - 0.14, item.depth / 2 - 0.14],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.06, lz]} castShadow={castShadow}>
                <cylinderGeometry args={[0.028, 0.018, 0.12, 12]} />
                <meshStandardMaterial color="#5c4028" roughness={0.55} />
              </mesh>
            ))}
            {/* Base plinth */}
            <RoundedBox
              args={[item.width, 0.16, item.depth]}
              radius={0.04}
              smoothness={3}
              position={[0, 0.19, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                map={fabricTex?.map}
                bumpMap={fabricTex?.bumpMap}
                bumpScale={0.008}
                roughness={0.92}
              />
            </RoundedBox>
            {/* 3 individual plush seat cushions */}
            {[-0.7, 0, 0.7].map((cx, i) => (
              <RoundedBox
                key={i}
                args={[0.68, 0.14, item.depth - 0.2]}
                radius={0.05}
                smoothness={4}
                position={[cx, 0.34, 0.08]}
                castShadow={castShadow}
                receiveShadow={castShadow}
              >
                <meshStandardMaterial
                  color={highlight ?? primary}
                  map={fabricTex?.map}
                  bumpMap={fabricTex?.bumpMap}
                  bumpScale={0.01}
                  roughness={0.93}
                />
              </RoundedBox>
            ))}
            {/* Backrest frame */}
            <RoundedBox
              args={[item.width, 0.56, 0.22]}
              radius={0.06}
              smoothness={4}
              position={[0, 0.52, -item.depth / 2 + 0.11]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                map={fabricTex?.map}
                bumpMap={fabricTex?.bumpMap}
                bumpScale={0.008}
                roughness={0.92}
              />
            </RoundedBox>
            {/* Back cushions */}
            {[-0.7, 0, 0.7].map((cx, i) => (
              <RoundedBox
                key={i}
                args={[0.64, 0.36, 0.14]}
                radius={0.055}
                smoothness={4}
                position={[cx, 0.58, -item.depth / 2 + 0.24]}
                rotation={[-0.14, 0, 0]}
                castShadow={castShadow}
              >
                <meshStandardMaterial
                  color={highlight ?? primary}
                  map={fabricTex?.map}
                  bumpMap={fabricTex?.bumpMap}
                  bumpScale={0.01}
                  roughness={0.94}
                />
              </RoundedBox>
            ))}
            {/* Left & Right rounded armrests */}
            <RoundedBox
              args={[0.2, 0.42, item.depth - 0.02]}
              radius={0.05}
              smoothness={4}
              position={[-item.width / 2 + 0.1, 0.42, 0.01]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                map={fabricTex?.map}
                bumpMap={fabricTex?.bumpMap}
                bumpScale={0.008}
                roughness={0.92}
              />
            </RoundedBox>
            <RoundedBox
              args={[0.2, 0.42, item.depth - 0.02]}
              radius={0.05}
              smoothness={4}
              position={[item.width / 2 - 0.1, 0.42, 0.01]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                map={fabricTex?.map}
                bumpMap={fabricTex?.bumpMap}
                bumpScale={0.008}
                roughness={0.92}
              />
            </RoundedBox>
            {/* Accent throw pillows */}
            <RoundedBox
              args={[0.32, 0.3, 0.1]}
              radius={0.04}
              smoothness={3}
              position={[-0.86, 0.54, -0.05]}
              rotation={[0.15, 0.42, -0.1]}
              castShadow={castShadow}
            >
              <meshStandardMaterial
                color="#8c9a86"
                map={fabricTex?.map}
                bumpMap={fabricTex?.bumpMap}
                bumpScale={0.012}
                roughness={0.95}
              />
            </RoundedBox>
            <RoundedBox
              args={[0.32, 0.3, 0.1]}
              radius={0.04}
              smoothness={3}
              position={[0.84, 0.54, -0.05]}
              rotation={[0.12, -0.38, 0.08]}
              castShadow={castShadow}
            >
              <meshStandardMaterial
                color="#c48a69"
                map={fabricTex?.map}
                bumpMap={fabricTex?.bumpMap}
                bumpScale={0.012}
                roughness={0.95}
              />
            </RoundedBox>
          </group>
        );
      case "coffee-table-01":
        return (
          <group>
            {/* Beveled oak tabletop */}
            <RoundedBox
              args={[item.width, 0.05, item.depth]}
              radius={0.015}
              smoothness={3}
              position={[0, item.height - 0.025, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.48}
                metalness={0.04}
              />
            </RoundedBox>
            {/* Lower shelf */}
            <RoundedBox
              args={[item.width - 0.16, 0.025, item.depth - 0.16]}
              radius={0.008}
              smoothness={2}
              position={[0, 0.16, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.55}
              />
            </RoundedBox>
            {/* Slim black steel legs */}
            {[
              [-0.5, -0.24],
              [0.5, -0.24],
              [-0.5, 0.24],
              [0.5, 0.24],
            ].map(([lx, lz], i) => (
              <mesh
                key={i}
                position={[lx, (item.height - 0.04) / 2, lz]}
                castShadow={castShadow}
              >
                <cylinderGeometry
                  args={[0.02, 0.014, item.height - 0.04, 12]}
                />
                <meshStandardMaterial
                  color="#27272a"
                  metalness={0.7}
                  roughness={0.32}
                />
              </mesh>
            ))}
            {/* Decorative stacked art books */}
            <mesh
              position={[-0.24, item.height + 0.018, 0.04]}
              rotation={[0, 0.12, 0]}
              castShadow={castShadow}
            >
              <boxGeometry args={[0.26, 0.036, 0.2]} />
              <meshStandardMaterial color="#e7e5e4" roughness={0.7} />
            </mesh>
            <mesh
              position={[-0.24, item.height + 0.046, 0.04]}
              rotation={[0, -0.05, 0]}
              castShadow={castShadow}
            >
              <boxGeometry args={[0.22, 0.022, 0.17]} />
              <meshStandardMaterial color="#57534e" roughness={0.65} />
            </mesh>
            {/* Minimalist ceramic vase */}
            <mesh
              position={[0.28, item.height + 0.09, -0.04]}
              castShadow={castShadow}
            >
              <cylinderGeometry args={[0.045, 0.068, 0.18, 18]} />
              <meshStandardMaterial color="#d6d3d1" roughness={0.55} />
            </mesh>
          </group>
        );
      case "tv-console-01":
        return (
          <group>
            {/* Slim walnut legs */}
            {[
              [-item.width / 2 + 0.12, -0.14],
              [item.width / 2 - 0.12, -0.14],
              [-item.width / 2 + 0.12, 0.14],
              [item.width / 2 - 0.12, 0.14],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.08, lz]} castShadow={castShadow}>
                <cylinderGeometry args={[0.02, 0.014, 0.16, 10]} />
                <meshStandardMaterial
                  color="#d4af37"
                  metalness={0.75}
                  roughness={0.28}
                />
              </mesh>
            ))}
            {/* Console cabinet */}
            <RoundedBox
              args={[item.width, item.height - 0.16, item.depth]}
              radius={0.015}
              smoothness={2}
              position={[0, 0.16 + (item.height - 0.16) / 2, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.55}
              />
            </RoundedBox>
            {/* Drawer seam lines & brass pulls */}
            {[-0.45, 0, 0.45].map((dx, i) => (
              <mesh
                key={i}
                position={[
                  dx,
                  0.16 + (item.height - 0.16) / 2 + 0.02,
                  item.depth / 2 + 0.01,
                ]}
              >
                <boxGeometry args={[0.14, 0.015, 0.018]} />
                <meshStandardMaterial
                  color="#d4af37"
                  metalness={0.8}
                  roughness={0.25}
                />
              </mesh>
            ))}
            {/* Soundbar */}
            <RoundedBox
              args={[0.92, 0.055, 0.09]}
              radius={0.012}
              smoothness={2}
              position={[0, item.height + 0.028, 0.08]}
              castShadow={castShadow}
            >
              <meshStandardMaterial
                color="#18181b"
                roughness={0.45}
                metalness={0.3}
              />
            </RoundedBox>
            {/* TV stand neck */}
            <mesh
              position={[0, item.height + 0.11, -0.05]}
              castShadow={castShadow}
            >
              <boxGeometry args={[0.26, 0.12, 0.08]} />
              <meshStandardMaterial
                color="#27272a"
                metalness={0.6}
                roughness={0.35}
              />
            </mesh>
            {/* Ultra-thin OLED screen bezel */}
            <RoundedBox
              args={[1.52, 0.86, 0.032]}
              radius={0.008}
              smoothness={2}
              position={[0, item.height + 0.56, -0.06]}
              castShadow={castShadow}
            >
              <meshPhysicalMaterial
                color="#09090b"
                roughness={0.08}
                metalness={0.35}
                reflectivity={0.95}
                clearcoat={1}
              />
            </RoundedBox>
          </group>
        );
      case "rug-01":
        return (
          <RoundedBox
            args={[item.width, 0.024, item.depth]}
            radius={0.008}
            smoothness={2}
            position={[0, 0.012, 0]}
            receiveShadow={castShadow}
          >
            <meshStandardMaterial
              color={highlight ?? primary}
              map={fabricTex?.map}
              bumpMap={fabricTex?.bumpMap}
              bumpScale={0.025}
              roughness={0.98}
            />
          </RoundedBox>
        );
      case "floor-lamp-01":
        return (
          <group>
            {/* Weighted marble base */}
            <mesh
              position={[0, 0.03, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <cylinderGeometry args={[0.2, 0.21, 0.06, 24]} />
              <meshStandardMaterial
                color="#e5e7eb"
                roughness={0.3}
                metalness={0.05}
              />
            </mesh>
            {/* Graceful arched brass tube */}
            <mesh geometry={arcLampGeo} castShadow={castShadow}>
              <meshStandardMaterial
                color="#b08d57"
                metalness={0.85}
                roughness={0.26}
              />
            </mesh>
            {/* Open linen drum shade */}
            <mesh position={[0.28, 1.54, 0]}>
              <cylinderGeometry args={[0.15, 0.22, 0.24, 24, 1, true]} />
              <meshStandardMaterial
                color={highlight ?? "#faf3e0"}
                emissive="#fde68a"
                emissiveIntensity={eveningGlow ? 1.5 : 0.4}
                roughness={0.75}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Glowing bulb */}
            <mesh position={[0.28, 1.55, 0]}>
              <sphereGeometry args={[0.045, 14, 14]} />
              <meshStandardMaterial
                color="#fef3c7"
                emissive="#fde68a"
                emissiveIntensity={eveningGlow ? 2.5 : 1.0}
              />
            </mesh>
            {eveningGlow && (
              <pointLight
                position={[0.28, 1.46, 0]}
                color="#fde68a"
                intensity={4.8}
                distance={7}
                decay={2}
              />
            )}
          </group>
        );
      case "plant-01":
        return (
          <group>
            {/* Ceramic planter */}
            <mesh
              position={[0, 0.21, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <cylinderGeometry args={[0.21, 0.16, 0.42, 22]} />
              <meshStandardMaterial color="#e7e5e4" roughness={0.72} />
            </mesh>
            {/* Potting soil */}
            <mesh position={[0, 0.415, 0]}>
              <cylinderGeometry args={[0.195, 0.195, 0.02, 18]} />
              <meshStandardMaterial color="#3b2f2f" roughness={0.98} />
            </mesh>
            {/* Trunk & subtle branches */}
            <mesh
              position={[0, 0.68, 0]}
              rotation={[0.04, 0, -0.05]}
              castShadow={castShadow}
            >
              <cylinderGeometry args={[0.018, 0.032, 0.56, 10]} />
              <meshStandardMaterial color="#6b4f3a" roughness={0.9} />
            </mesh>
            {/* Multi-layered fiddle leaf foliage */}
            {[
              [0.0, 1.04, 0.0, 0.22, 0.1, 0.2],
              [-0.14, 0.92, 0.1, 0.19, -0.3, 0.4],
              [0.16, 0.88, -0.08, 0.2, 0.35, -0.35],
              [-0.08, 1.12, -0.14, 0.18, -0.2, -0.3],
              [0.12, 1.06, 0.14, 0.17, 0.25, 0.35],
              [0.0, 1.24, 0.03, 0.16, 0.1, -0.1],
              [-0.18, 0.82, -0.06, 0.16, -0.45, -0.15],
            ].map(([lx, ly, lz, rad, rx, rz], i) => (
              <mesh
                key={i}
                position={[lx, ly, lz]}
                rotation={[rx, i * 0.9, rz]}
                scale={[1.0, 0.32, 1.35]}
                castShadow={castShadow}
              >
                <sphereGeometry args={[rad, 12, 10]} />
                <meshStandardMaterial
                  color={highlight ?? (i % 2 === 0 ? "#3f6a42" : "#4d7c52")}
                  roughness={0.62}
                />
              </mesh>
            ))}
          </group>
        );
      case "dining-table-01":
        return (
          <group>
            {/* Solid wood top */}
            <RoundedBox
              args={[item.width, 0.05, item.depth]}
              radius={0.012}
              smoothness={3}
              position={[0, item.height - 0.025, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.5}
                metalness={0.03}
              />
            </RoundedBox>
            {/* Chunky square legs */}
            {[
              [-item.width / 2 + 0.09, -item.depth / 2 + 0.09],
              [item.width / 2 - 0.09, -item.depth / 2 + 0.09],
              [-item.width / 2 + 0.09, item.depth / 2 - 0.09],
              [item.width / 2 - 0.09, item.depth / 2 - 0.09],
            ].map(([lx, lz], i) => (
              <mesh
                key={i}
                position={[lx, (item.height - 0.05) / 2, lz]}
                castShadow={castShadow}
              >
                <boxGeometry args={[0.07, item.height - 0.05, 0.07]} />
                <meshStandardMaterial
                  color={item.accentColor}
                  roughness={0.55}
                />
              </mesh>
            ))}
            {/* Apron */}
            <mesh position={[0, item.height - 0.11, 0]} castShadow={castShadow}>
              <boxGeometry args={[item.width - 0.2, 0.09, item.depth - 0.2]} />
              <meshStandardMaterial color={item.accentColor} roughness={0.55} />
            </mesh>
            {/* Center runner + vase */}
            <mesh position={[0, item.height + 0.003, 0]}>
              <boxGeometry args={[item.width * 0.7, 0.006, 0.34]} />
              <meshStandardMaterial color="#e7e5e4" roughness={0.9} />
            </mesh>
            <mesh position={[0, item.height + 0.07, 0]} castShadow={castShadow}>
              <cylinderGeometry args={[0.04, 0.06, 0.14, 16]} />
              <meshStandardMaterial color="#a8a29e" roughness={0.5} />
            </mesh>
          </group>
        );
      case "dining-chair-01":
        return (
          <group>
            {/* Four legs */}
            {[
              [-0.19, -0.21],
              [0.19, -0.21],
              [-0.19, 0.21],
              [0.19, 0.21],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.22, lz]} castShadow={castShadow}>
                <cylinderGeometry args={[0.017, 0.013, 0.44, 10]} />
                <meshStandardMaterial
                  color={item.accentColor}
                  roughness={0.55}
                />
              </mesh>
            ))}
            {/* Seat */}
            <RoundedBox
              args={[item.width, 0.05, item.depth - 0.06]}
              radius={0.015}
              smoothness={2}
              position={[0, 0.46, 0.02]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.7}
              />
            </RoundedBox>
            {/* Back posts + slat */}
            <mesh
              position={[-0.19, 0.7, -item.depth / 2 + 0.05]}
              castShadow={castShadow}
            >
              <cylinderGeometry args={[0.017, 0.017, 0.5, 10]} />
              <meshStandardMaterial color={item.accentColor} roughness={0.55} />
            </mesh>
            <mesh
              position={[0.19, 0.7, -item.depth / 2 + 0.05]}
              castShadow={castShadow}
            >
              <cylinderGeometry args={[0.017, 0.017, 0.5, 10]} />
              <meshStandardMaterial color={item.accentColor} roughness={0.55} />
            </mesh>
            <mesh
              position={[0, 0.84, -item.depth / 2 + 0.05]}
              castShadow={castShadow}
            >
              <boxGeometry args={[item.width - 0.04, 0.14, 0.03]} />
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.7}
              />
            </mesh>
          </group>
        );
      case "bed-01":
        return (
          <group>
            {/* Wooden headboard */}
            <RoundedBox
              args={[item.width + 0.08, 0.75, 0.08]}
              radius={0.02}
              smoothness={3}
              position={[0, item.height - 0.3, -item.depth / 2 + 0.04]}
              castShadow={castShadow}
            >
              <meshStandardMaterial color={item.accentColor} roughness={0.6} />
            </RoundedBox>
            {/* Frame */}
            <mesh position={[0, 0.16, 0]} castShadow={castShadow}>
              <boxGeometry args={[item.width + 0.06, 0.2, item.depth]} />
              <meshStandardMaterial color={item.accentColor} roughness={0.65} />
            </mesh>
            {/* Mattress */}
            <RoundedBox
              args={[item.width, 0.22, item.depth - 0.1]}
              radius={0.04}
              smoothness={3}
              position={[0, 0.37, 0.02]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial color="#f4f1ea" roughness={0.9} />
            </RoundedBox>
            {/* Duvet */}
            <RoundedBox
              args={[item.width + 0.04, 0.12, item.depth * 0.68]}
              radius={0.05}
              smoothness={4}
              position={[0, 0.48, item.depth * 0.14]}
              castShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.92}
              />
            </RoundedBox>
            {/* Pillows */}
            {[-0.36, 0.36].map((px, i) => (
              <RoundedBox
                key={i}
                args={[0.62, 0.12, 0.36]}
                radius={0.05}
                smoothness={4}
                position={[
                  px * (item.width / 1.6),
                  0.52,
                  -item.depth / 2 + 0.32,
                ]}
                rotation={[-0.16, 0, 0]}
                castShadow={castShadow}
              >
                <meshStandardMaterial color="#faf9f6" roughness={0.95} />
              </RoundedBox>
            ))}
          </group>
        );
      case "nightstand-01":
        return (
          <group>
            <RoundedBox
              args={[item.width, item.height - 0.12, item.depth]}
              radius={0.01}
              smoothness={2}
              position={[0, (item.height - 0.12) / 2 + 0.1, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.55}
              />
            </RoundedBox>
            {/* Two drawers */}
            {[0.24, 0.42].map((y, i) => (
              <group key={i}>
                <mesh position={[0, y, item.depth / 2 + 0.002]}>
                  <boxGeometry args={[item.width - 0.08, 0.14, 0.012]} />
                  <meshStandardMaterial
                    color={item.accentColor}
                    roughness={0.5}
                  />
                </mesh>
                <mesh position={[0, y, item.depth / 2 + 0.02]}>
                  <boxGeometry args={[0.12, 0.02, 0.02]} />
                  <meshStandardMaterial
                    color="#d4af37"
                    metalness={0.85}
                    roughness={0.25}
                  />
                </mesh>
              </group>
            ))}
            {/* Legs */}
            {[
              [-item.width / 2 + 0.05, -item.depth / 2 + 0.05],
              [item.width / 2 - 0.05, -item.depth / 2 + 0.05],
              [-item.width / 2 + 0.05, item.depth / 2 - 0.05],
              [item.width / 2 - 0.05, item.depth / 2 - 0.05],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.05, lz]} castShadow={castShadow}>
                <cylinderGeometry args={[0.015, 0.011, 0.1, 8]} />
                <meshStandardMaterial color="#3f3f46" roughness={0.5} />
              </mesh>
            ))}
          </group>
        );
      case "wardrobe-01":
        return (
          <group>
            {/* Carcass */}
            <RoundedBox
              args={[item.width, item.height, item.depth]}
              radius={0.012}
              smoothness={2}
              position={[0, item.height / 2, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.6}
              />
            </RoundedBox>
            {/* Two doors */}
            {[-item.width / 4, item.width / 4].map((dx, i) => (
              <mesh
                key={i}
                position={[dx, item.height / 2, item.depth / 2 + 0.006]}
              >
                <boxGeometry
                  args={[item.width / 2 - 0.02, item.height - 0.06, 0.012]}
                />
                <meshStandardMaterial
                  color={item.accentColor}
                  roughness={0.55}
                />
              </mesh>
            ))}
            {/* Brass handles */}
            {[-0.05, 0.05].map((hx, i) => (
              <mesh
                key={i}
                position={[hx, item.height / 2, item.depth / 2 + 0.03]}
              >
                <boxGeometry args={[0.02, 0.18, 0.02]} />
                <meshStandardMaterial
                  color="#d4af37"
                  metalness={0.85}
                  roughness={0.25}
                />
              </mesh>
            ))}
          </group>
        );
      case "bookshelf-01":
        return (
          <group>
            {/* Side panels */}
            {[-1, 1].map((s, i) => (
              <mesh
                key={i}
                position={[(s * (item.width - 0.03)) / 2, item.height / 2, 0]}
                castShadow={castShadow}
              >
                <boxGeometry args={[0.03, item.height, item.depth]} />
                <meshStandardMaterial
                  color={highlight ?? primary}
                  roughness={0.6}
                />
              </mesh>
            ))}
            {/* Back panel */}
            <mesh position={[0, item.height / 2, -item.depth / 2 + 0.01]}>
              <boxGeometry args={[item.width, item.height, 0.02]} />
              <meshStandardMaterial color={item.accentColor} roughness={0.7} />
            </mesh>
            {/* Shelves */}
            {[0.02, 0.48, 0.94, 1.4, 1.88].map((y, i) => (
              <mesh
                key={i}
                position={[0, Math.min(y, item.height - 0.02), 0]}
                castShadow={castShadow}
              >
                <boxGeometry
                  args={[item.width - 0.06, 0.025, item.depth - 0.02]}
                />
                <meshStandardMaterial
                  color={highlight ?? primary}
                  roughness={0.6}
                />
              </mesh>
            ))}
            {/* Books */}
            {(
              [
                [-0.28, 0.62, "#b91c1c", 0.05],
                [-0.2, 0.66, "#1d4ed8", 0.04],
                [-0.12, 0.6, "#15803d", 0.055],
                [0.16, 1.08, "#a16207", 0.05],
                [0.24, 1.12, "#7c3aed", 0.04],
                [-0.05, 1.54, "#0e7490", 0.045],
              ] as const
            ).map(([bx, by, col, bw], i) => (
              <mesh
                key={i}
                position={[bx, by + 0.11, 0]}
                castShadow={castShadow}
              >
                <boxGeometry args={[bw, 0.2, item.depth - 0.08]} />
                <meshStandardMaterial color={col} roughness={0.75} />
              </mesh>
            ))}
          </group>
        );
      case "desk-01":
        return (
          <group>
            {/* Top */}
            <RoundedBox
              args={[item.width, 0.04, item.depth]}
              radius={0.01}
              smoothness={2}
              position={[0, item.height - 0.02, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.5}
                metalness={0.03}
              />
            </RoundedBox>
            {/* Left panel leg */}
            <mesh
              position={[-item.width / 2 + 0.05, (item.height - 0.04) / 2, 0]}
              castShadow={castShadow}
            >
              <boxGeometry
                args={[0.04, item.height - 0.04, item.depth - 0.1]}
              />
              <meshStandardMaterial color={item.accentColor} roughness={0.55} />
            </mesh>
            {/* Right drawer unit */}
            <mesh
              position={[
                item.width / 2 - 0.22,
                (item.height - 0.04) / 2 - 0.08,
                0,
              ]}
              castShadow={castShadow}
            >
              <boxGeometry args={[0.4, 0.48, item.depth - 0.08]} />
              <meshStandardMaterial color={item.accentColor} roughness={0.55} />
            </mesh>
            {[0.16, 0.32].map((y, i) => (
              <mesh
                key={i}
                position={[item.width / 2 - 0.22, y, item.depth / 2 - 0.03]}
              >
                <boxGeometry args={[0.34, 0.02, 0.02]} />
                <meshStandardMaterial
                  color="#d4d4d8"
                  metalness={0.6}
                  roughness={0.35}
                />
              </mesh>
            ))}
            {/* Monitor */}
            <mesh
              position={[-0.12, item.height + 0.2, -item.depth / 2 + 0.14]}
              castShadow={castShadow}
            >
              <boxGeometry args={[0.56, 0.34, 0.03]} />
              <meshStandardMaterial color="#18181b" roughness={0.4} />
            </mesh>
            <mesh
              position={[-0.12, item.height + 0.2, -item.depth / 2 + 0.157]}
            >
              <boxGeometry args={[0.52, 0.3, 0.005]} />
              <meshStandardMaterial
                color="#0f172a"
                emissive="#1e3a5f"
                emissiveIntensity={0.5}
                roughness={0.2}
              />
            </mesh>
            <mesh
              position={[-0.12, item.height + 0.02, -item.depth / 2 + 0.14]}
            >
              <boxGeometry args={[0.16, 0.02, 0.12]} />
              <meshStandardMaterial color="#27272a" roughness={0.5} />
            </mesh>
          </group>
        );
      case "sideboard-01":
        return (
          <group>
            <RoundedBox
              args={[item.width, item.height - 0.14, item.depth]}
              radius={0.012}
              smoothness={2}
              position={[0, (item.height - 0.14) / 2 + 0.12, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.55}
              />
            </RoundedBox>
            {/* Sliding doors */}
            {[-item.width / 4, item.width / 4].map((dx, i) => (
              <mesh
                key={i}
                position={[
                  dx,
                  (item.height - 0.14) / 2 + 0.12,
                  item.depth / 2 + 0.006,
                ]}
              >
                <boxGeometry
                  args={[item.width / 2 - 0.05, item.height - 0.24, 0.012]}
                />
                <meshStandardMaterial
                  color={item.accentColor}
                  roughness={0.5}
                />
              </mesh>
            ))}
            {/* Tapered legs */}
            {[
              [-item.width / 2 + 0.1, -item.depth / 2 + 0.08],
              [item.width / 2 - 0.1, -item.depth / 2 + 0.08],
              [-item.width / 2 + 0.1, item.depth / 2 - 0.08],
              [item.width / 2 - 0.1, item.depth / 2 - 0.08],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.06, lz]} castShadow={castShadow}>
                <cylinderGeometry args={[0.018, 0.012, 0.14, 10]} />
                <meshStandardMaterial color="#3f3f46" roughness={0.5} />
              </mesh>
            ))}
          </group>
        );
      case "kitchen-counter-01":
        return (
          <group>
            {/* Stone countertop */}
            <RoundedBox
              args={[item.width + 0.04, 0.04, item.depth + 0.02]}
              radius={0.008}
              smoothness={2}
              position={[0, item.height - 0.02, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color="#e5e7eb"
                roughness={0.25}
                metalness={0.05}
              />
            </RoundedBox>
            {/* Cabinet body */}
            <mesh
              position={[0, (item.height - 0.04) / 2, 0]}
              castShadow={castShadow}
            >
              <boxGeometry
                args={[item.width, item.height - 0.04, item.depth]}
              />
              <meshStandardMaterial
                color={highlight ?? primary}
                roughness={0.6}
              />
            </mesh>
            {/* Cabinet doors */}
            {[-0.6, -0.2, 0.2, 0.6].map((fx, i) => (
              <mesh
                key={i}
                position={[
                  (fx * item.width) / 1.8,
                  (item.height - 0.04) / 2,
                  item.depth / 2 + 0.006,
                ]}
              >
                <boxGeometry
                  args={[item.width / 4 - 0.04, item.height - 0.18, 0.012]}
                />
                <meshStandardMaterial
                  color={item.accentColor}
                  roughness={0.55}
                />
              </mesh>
            ))}
            {/* Kick plinth */}
            <mesh position={[0, 0.04, 0]}>
              <boxGeometry
                args={[item.width - 0.08, 0.08, item.depth - 0.06]}
              />
              <meshStandardMaterial color="#3f3f46" roughness={0.6} />
            </mesh>
            {/* Sink basin */}
            <mesh position={[-item.width / 4, item.height + 0.001, 0]}>
              <boxGeometry args={[0.44, 0.005, 0.34]} />
              <meshStandardMaterial
                color="#a1a1aa"
                metalness={0.7}
                roughness={0.3}
              />
            </mesh>
            {/* Faucet */}
            <mesh
              position={[
                -item.width / 4,
                item.height + 0.11,
                -item.depth / 2 + 0.1,
              ]}
            >
              <cylinderGeometry args={[0.014, 0.014, 0.22, 10]} />
              <meshStandardMaterial
                color="#a1a1aa"
                metalness={0.85}
                roughness={0.2}
              />
            </mesh>
            <mesh
              position={[
                -item.width / 4,
                item.height + 0.22,
                -item.depth / 2 + 0.16,
              ]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry args={[0.012, 0.012, 0.14, 10]} />
              <meshStandardMaterial
                color="#a1a1aa"
                metalness={0.85}
                roughness={0.2}
              />
            </mesh>
          </group>
        );
      case "pendant-lamp-01":
        return (
          <group>
            {/* Ceiling canopy */}
            <mesh position={[0, -0.015, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 0.03, 16]} />
              <meshStandardMaterial
                color={item.accentColor}
                metalness={0.75}
                roughness={0.3}
              />
            </mesh>
            {/* Drop cord */}
            <mesh position={[0, -(item.height - 0.3) / 2 - 0.02, 0]}>
              <cylinderGeometry args={[0.006, 0.006, item.height - 0.3, 6]} />
              <meshStandardMaterial color="#27272a" roughness={0.7} />
            </mesh>
            {/* Brass dome shade, opening downward */}
            <mesh
              position={[0, -(item.height - 0.12), 0]}
              castShadow={castShadow}
            >
              <sphereGeometry
                args={[item.width / 2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]}
              />
              <meshStandardMaterial
                color={highlight ?? primary}
                metalness={0.7}
                roughness={0.32}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Glowing bulb */}
            <mesh position={[0, -(item.height - 0.16), 0]}>
              <sphereGeometry args={[0.04, 12, 12]} />
              <meshStandardMaterial
                color="#fef3c7"
                emissive="#fde68a"
                emissiveIntensity={eveningGlow ? 2.6 : 1.0}
              />
            </mesh>
            {eveningGlow && (
              <pointLight
                position={[0, -(item.height - 0.2), 0]}
                color="#fde68a"
                intensity={5.2}
                distance={7.5}
                decay={2}
              />
            )}
          </group>
        );
      case "chandelier-01":
        return (
          <group>
            {/* Canopy + chain */}
            <mesh position={[0, -0.015, 0]}>
              <cylinderGeometry args={[0.045, 0.045, 0.03, 16]} />
              <meshStandardMaterial
                color={item.color}
                metalness={0.8}
                roughness={0.28}
              />
            </mesh>
            <mesh position={[0, -0.12, 0]}>
              <cylinderGeometry args={[0.007, 0.007, 0.21, 6]} />
              <meshStandardMaterial
                color={item.color}
                metalness={0.8}
                roughness={0.28}
              />
            </mesh>
            {/* Brass ring */}
            <mesh
              position={[0, -(item.height - 0.24), 0]}
              castShadow={castShadow}
            >
              <torusGeometry args={[item.width / 2 - 0.06, 0.016, 10, 36]} />
              <meshStandardMaterial
                color={highlight ?? primary}
                metalness={0.85}
                roughness={0.25}
              />
            </mesh>
            {/* Ring spokes + candle bulbs */}
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * Math.PI * 2;
              const r = item.width / 2 - 0.06;
              return (
                <group key={i}>
                  <mesh
                    position={[
                      (Math.cos(a) * r) / 2,
                      -0.13,
                      (Math.sin(a) * r) / 2,
                    ]}
                    rotation={[0, -a, Math.PI / 2]}
                  >
                    <cylinderGeometry args={[0.005, 0.005, r, 6]} />
                    <meshStandardMaterial
                      color={item.color}
                      metalness={0.8}
                      roughness={0.28}
                    />
                  </mesh>
                  <mesh
                    position={[
                      Math.cos(a) * r,
                      -(item.height - 0.24) + 0.05,
                      Math.sin(a) * r,
                    ]}
                  >
                    <sphereGeometry args={[0.032, 10, 10]} />
                    <meshStandardMaterial
                      color={item.accentColor}
                      emissive="#fde68a"
                      emissiveIntensity={eveningGlow ? 2.4 : 0.9}
                    />
                  </mesh>
                </group>
              );
            })}
            {eveningGlow && (
              <pointLight
                position={[0, -(item.height - 0.28), 0]}
                color="#fde68a"
                intensity={4.2}
                distance={8}
                decay={2}
              />
            )}
          </group>
        );
      case "flush-mount-01":
        return (
          <group>
            {/* Mounting plate flush to the ceiling */}
            <mesh position={[0, -0.012, 0]}>
              <cylinderGeometry
                args={[item.width / 2, item.width / 2, 0.024, 24]}
              />
              <meshStandardMaterial color={item.accentColor} roughness={0.5} />
            </mesh>
            {/* Frosted glass dome */}
            <mesh
              position={[0, -item.height / 2 - 0.01, 0]}
              castShadow={castShadow}
            >
              <sphereGeometry
                args={[
                  item.width / 2 - 0.02,
                  24,
                  16,
                  0,
                  Math.PI * 2,
                  Math.PI / 2,
                  Math.PI / 2,
                ]}
              />
              <meshStandardMaterial
                color={highlight ?? primary}
                emissive="#fef9c3"
                emissiveIntensity={eveningGlow ? 1.2 : 0.35}
                roughness={0.35}
                side={THREE.DoubleSide}
                transparent
                opacity={0.92}
              />
            </mesh>
            {eveningGlow && (
              <pointLight
                position={[0, -item.height - 0.05, 0]}
                color="#fef9c3"
                intensity={3.6}
                distance={6.5}
                decay={2}
              />
            )}
          </group>
        );
      case "armchair-01":
      default:
        return (
          <group>
            {/* Tapered walnut legs */}
            {[
              [-0.3, -0.3],
              [0.3, -0.3],
              [-0.3, 0.3],
              [0.3, 0.3],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.11, lz]} castShadow={castShadow}>
                <cylinderGeometry args={[0.024, 0.016, 0.22, 10]} />
                <meshStandardMaterial color="#5c4028" roughness={0.55} />
              </mesh>
            ))}
            {/* Rounded seat cushion */}
            <RoundedBox
              args={[item.width - 0.1, 0.16, item.depth - 0.12]}
              radius={0.05}
              smoothness={4}
              position={[0, 0.28, 0.04]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                map={fabricTex?.map}
                bumpMap={fabricTex?.bumpMap}
                bumpScale={0.01}
                roughness={0.92}
              />
            </RoundedBox>
            {/* Angled backrest */}
            <RoundedBox
              args={[item.width - 0.1, 0.48, 0.16]}
              radius={0.055}
              smoothness={4}
              position={[0, 0.54, -item.depth / 2 + 0.16]}
              rotation={[-0.2, 0, 0]}
              castShadow={castShadow}
            >
              <meshStandardMaterial
                color={highlight ?? primary}
                map={fabricTex?.map}
                bumpMap={fabricTex?.bumpMap}
                bumpScale={0.01}
                roughness={0.92}
              />
            </RoundedBox>
            {/* Wooden armrests */}
            <RoundedBox
              args={[0.07, 0.045, item.depth - 0.18]}
              radius={0.015}
              smoothness={2}
              position={[-item.width / 2 + 0.04, 0.48, 0.02]}
              castShadow={castShadow}
            >
              <meshStandardMaterial color="#6b4c33" roughness={0.5} />
            </RoundedBox>
            <RoundedBox
              args={[0.07, 0.045, item.depth - 0.18]}
              radius={0.015}
              smoothness={2}
              position={[item.width / 2 - 0.04, 0.48, 0.02]}
              castShadow={castShadow}
            >
              <meshStandardMaterial color="#6b4c33" roughness={0.5} />
            </RoundedBox>
          </group>
        );
    }
  };

  return (
    <>
      <group
        ref={setGroupEl}
        position={[obj.position[0], anchoredY, obj.position[2]]}
        rotation={[0, obj.rotationY, 0]}
        scale={obj.scale}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      >
        {customAsset ? (
          <GltfModel
            url={customAsset.url}
            castShadow={castShadow}
            fallback={renderShape()}
          />
        ) : (
          renderShape()
        )}
      </group>

      {isSelected && enableGizmo && groupEl && (
        <TransformControls
          object={groupEl}
          mode="translate"
          showY={false}
          onMouseDown={() => onDraggingChange(true)}
          onMouseUp={() => {
            onDraggingChange(false);
            const pos = groupEl.position;
            onTransformChange([
              Math.round(pos.x * 20) / 20,
              obj.position[1],
              Math.round(pos.z * 20) / 20,
            ]);
          }}
        />
      )}
    </>
  );
}

const WALK_SPEED = 2.4; // m/s walking
const WALK_SPRINT = 4.6; // m/s with Shift
const EYE_HEIGHT = 1.62; // m, average eye level
const PITCH_LIMIT = (85 * Math.PI) / 180; // max up/down look angle
const FOV_MIN = 25;
const FOV_MAX = 75;

/** True if (x, z) sits inside any room polygon (point-in-polygon, meters). */
function insideAnyRoom(
  rooms: Floor["rooms"],
  nodes: Floor["nodes"],
  x: number,
  z: number,
): boolean {
  return rooms.some((room) => {
    const pts = room.nodeIds
      .map((id) => nodes[id])
      .filter((p): p is { x: number; y: number } => Boolean(p));
    if (pts.length < 3) return false;
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x;
      const zi = pts[i].y;
      const xj = pts[j].x;
      const zj = pts[j].y;
      const intersects =
        zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi;
      if (intersects) inside = !inside;
    }
    return inside;
  });
}

type WalkTelemetry = {
  x: number;
  z: number;
  /** Compass heading in radians (atan2 of view direction), for the radar. */
  heading: number;
  /** Look pitch in radians, negative = looking up. */
  pitch: number;
};

type WalkRigHandle = {
  setPitchDeg: (deg: number) => void;
};

/**
 * First-person walk rig: WASD/arrow movement with per-axis wall sliding and
 * room-bounds clamping, explicit pitch (up/down look) control, and wheel FOV
 * zoom. Mounted only in "walk" mode.
 */
const WalkRig = forwardRef<
  WalkRigHandle,
  {
    floor: Floor;
    onTelemetry?: (t: WalkTelemetry) => void;
  }
>(function WalkRig({ floor, onTelemetry }, ref) {
  const { camera } = useThree();
  const keys = useRef<Record<string, boolean>>({});
  const pitch = useRef(0); // radians, negative = up
  const forward = useMemo(() => new THREE.Vector3(), []);
  const right = useMemo(() => new THREE.Vector3(), []);

  // Spawn at the centroid of the first room at eye height, looking in.
  useEffect(() => {
    const room = floor.rooms[0];
    const pts = room
      ? room.nodeIds
          .map((id) => floor.nodes[id])
          .filter((p): p is { x: number; y: number } => Boolean(p))
      : [];
    let sx = 3;
    let sz = 2.25;
    if (pts.length >= 3) {
      sx = pts.reduce((acc, p) => acc + p.x, 0) / pts.length;
      sz = pts.reduce((acc, p) => acc + p.y, 0) / pts.length;
    }
    camera.position.set(sx, EYE_HEIGHT, sz);
    camera.rotation.set(0, 0, 0);
    camera.lookAt(sx + 1, EYE_HEIGHT, sz);
    pitch.current = 0;
  }, [camera, floor]);

  // Mouse-wheel FOV zoom while walking.
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cam = camera as THREE.PerspectiveCamera;
      cam.fov = THREE.MathUtils.clamp(
        cam.fov + Math.sign(e.deltaY) * 4,
        FOV_MIN,
        FOV_MAX,
      );
      cam.updateProjectionMatrix();
    };
    const dom = document.querySelector("canvas");
    dom?.addEventListener("wheel", onWheel, { passive: false });
    return () => dom?.removeEventListener("wheel", onWheel);
  }, [camera]);

  useImperativeHandle(ref, () => ({
    setPitchDeg: (deg: number) => {
      pitch.current = THREE.MathUtils.clamp(
        (-deg * Math.PI) / 180,
        -PITCH_LIMIT,
        PITCH_LIMIT,
      );
    },
  }));

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
    };
    const up = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // The camera is owned imperatively by this rig during walkthrough; the
  // React Compiler lint pass misreads useFrame mutation as render-time writes.
  /* eslint-disable react-hooks/immutability */
  useFrame((_, delta) => {
    const k = keys.current;

    // Keyboard pitch: R/F (or PageUp/PageDown) tilt the view up/down.
    const pitchDir =
      (k.KeyR || k.PageUp ? 1 : 0) - (k.KeyF || k.PageDown ? 1 : 0);
    if (pitchDir !== 0) {
      pitch.current = THREE.MathUtils.clamp(
        pitch.current + pitchDir * delta * 1.4,
        -PITCH_LIMIT,
        PITCH_LIMIT,
      );
    }

    // Apply look: yaw comes from PointerLockControls, pitch is owned here.
    camera.rotation.order = "YXZ";
    camera.rotation.x = pitch.current;

    camera.getWorldDirection(forward);
    onTelemetry?.({
      x: camera.position.x,
      z: camera.position.z,
      heading: Math.atan2(forward.x, forward.z),
      pitch: pitch.current,
    });

    const fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const strafe =
      (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    if (fwd === 0 && strafe === 0) return;

    forward.y = 0;
    if (forward.lengthSq() < 1e-6) return;
    forward.normalize();
    right.set(forward.z, 0, -forward.x); // camera right vector on the floor plane

    const speed = k.ShiftLeft || k.ShiftRight ? WALK_SPRINT : WALK_SPEED;
    const step = Math.min(delta, 0.05) * speed;
    const dx = (forward.x * fwd + right.x * strafe) * step;
    const dz = (forward.z * fwd + right.z * strafe) * step;

    // Per-axis collision: try X then Z so we slide along walls.
    const nx = camera.position.x + dx;
    const nz = camera.position.z + dz;
    if (insideAnyRoom(floor.rooms, floor.nodes, nx, camera.position.z)) {
      camera.position.x = nx;
    }
    if (insideAnyRoom(floor.rooms, floor.nodes, camera.position.x, nz)) {
      camera.position.z = nz;
    }
    camera.position.y = EYE_HEIGHT;
  });
  /* eslint-enable react-hooks/immutability */

  return null;
});

type OrbitControlsLike = {
  target: THREE.Vector3;
  update: () => void;
  enabled: boolean;
};

/** Camera presets for the 3D orbit viewport. Target is the room centroid. */
const CAMERA_VIEWS: {
  id: CameraViewId;
  label: string;
  dir: [number, number, number];
  distance: number;
}[] = [
  { id: "iso", label: "Iso", dir: [0.72, 0.52, 0.72], distance: 12.5 },
  { id: "top", label: "Top", dir: [0, 1, 0.001], distance: 13 },
  { id: "front", label: "Front", dir: [0, 0.14, 1], distance: 11 },
  { id: "side", label: "Side", dir: [1, 0.14, 0], distance: 11 },
  { id: "corner", label: "Corner", dir: [1, 0.35, 1], distance: 11 },
];

/** Smoothly flies the orbit camera to a preset; unmounts when done. */
function CameraViewRig({
  controlsRef,
  roomCenter,
}: {
  controlsRef: React.RefObject<OrbitControlsLike | null>;
  roomCenter: [number, number, number];
}) {
  const cameraView = useEditorStore((s) => s.cameraView);
  const { camera } = useThree();
  const progress = useRef(1);
  const fromPos = useRef(new THREE.Vector3());
  const fromTarget = useRef(new THREE.Vector3());

  useEffect(() => {
    const controls = controlsRef.current;
    progress.current = 0;
    if (controls) {
      fromPos.current.copy(camera.position);
      fromTarget.current.copy(controls.target);
    }
  }, [cameraView, camera, controlsRef]);

  useFrame((_, delta) => {
    const view = CAMERA_VIEWS.find((v) => v.id === cameraView);
    const controls = controlsRef.current;
    if (!view || !controls || progress.current >= 1) return;
    progress.current = Math.min(1, progress.current + delta * 2.2);
    const t =
      progress.current < 0.5
        ? 2 * progress.current * progress.current
        : 1 - Math.pow(-2 * progress.current + 2, 2) / 2; // easeInOutQuad

    const dir = new THREE.Vector3(...view.dir).normalize();
    const target = new THREE.Vector3(...roomCenter);
    const toPos = target.clone().add(dir.multiplyScalar(view.distance));

    camera.position.lerpVectors(fromPos.current, toPos, t);
    controls.target.lerpVectors(fromTarget.current, target, t);
    controls.update();
  });

  return null;
}

/**
 * Tracks which walls face away from the camera (camera outside the room on
 * that wall's side) so they fade out dollhouse-style. Runs inside the Canvas.
 */
function WallOcclusionTracker({
  walls,
  nodes,
  registerWall,
}: {
  walls: Wall[];
  nodes: Floor["nodes"];
  registerWall: (id: string, faded: boolean) => void;
}) {
  const { camera } = useThree();
  useEffect(() => {
    for (const wall of walls) {
      const a = nodes[wall.start];
      const b = nodes[wall.end];
      if (!a || !b) continue;
      const wx = b.x - a.x;
      const wy = b.y - a.y;
      const len = Math.hypot(wx, wy);
      if (len < 1e-3) continue;
      // Left-hand normal of the wall segment, pointing to the room side.
      const nx = -wy / len;
      const ny = wx / len;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      // Camera relative to the wall plane along the room-facing normal.
      const side =
        (camera.position.x - mx) * nx + (camera.position.z - my) * ny;
      // Positive: camera is on the room side (keep wall). Negative: camera
      // is beyond the wall looking in (fade it). Tiny epsilon avoids flicker
      // exactly on the plane.
      registerWall(wall.id, side < -0.05);
    }
  });
  return null;
}

/** Vertical pitch control for walk mode: drag or click to tilt the view. */
function PitchSlider({ onChange }: { onChange: (deg: number) => void }) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [deg, setDeg] = useState(0);

  const apply = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const t = THREE.MathUtils.clamp(
      1 - (clientY - rect.top) / rect.height,
      0,
      1,
    );
    // Top = +60deg (look up), bottom = -60deg (look down).
    const next = Math.round((t * 2 - 1) * 60);
    setDeg(next);
    onChange(next);
  };

  return (
    <div className="pointer-events-auto flex w-9 flex-col items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900/90 p-1.5 backdrop-blur">
      <span className="text-[9px] tracking-wide text-zinc-500 uppercase">
        View
      </span>
      <div
        ref={trackRef}
        className="relative h-24 w-2 cursor-pointer rounded-full bg-zinc-800"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          apply(e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.buttons === 1) apply(e.clientY);
        }}
      >
        <div
          className="absolute left-1/2 h-3.5 w-3.5 -translate-x-1/2 translate-y-1/2 rounded-full border border-sky-400 bg-sky-500/80"
          style={{ bottom: `${((deg / 60 + 1) / 2) * 100}%` }}
        />
      </div>
      <span className="tabular-nums text-[9px] text-zinc-400">
        {deg > 0 ? `+${deg}` : deg}°
      </span>
    </div>
  );
}

const RADAR_SIZE = 116;
const RADAR_RANGE = 5.5; // meters shown from center to edge

/**
 * Mini radar: floor-plan outline centered on the player with a view cone.
 * Polls the walk telemetry ref on an interval so it never re-renders the scene.
 */
function WalkRadar({
  floor,
  telemetry,
}: {
  floor: Floor;
  telemetry: React.RefObject<WalkTelemetry>;
}) {
  const [pose, setPose] = useState<WalkTelemetry>(() => ({
    x: 3,
    z: 2.25,
    heading: 0,
    pitch: 0,
  }));

  useEffect(() => {
    const id = window.setInterval(() => {
      const t = telemetry.current;
      setPose((prev) =>
        Math.abs(prev.x - t.x) > 0.005 ||
        Math.abs(prev.z - t.z) > 0.005 ||
        Math.abs(prev.heading - t.heading) > 0.005 ||
        Math.abs(prev.pitch - t.pitch) > 0.005
          ? { ...t }
          : prev,
      );
    }, 80);
    return () => window.clearInterval(id);
  }, [telemetry]);

  const scale = RADAR_SIZE / 2 / RADAR_RANGE; // px per meter
  const cx = RADAR_SIZE / 2;
  const cy = RADAR_SIZE / 2;
  const px = cx + (pose.x - pose.x) * scale; // player always centered
  const pz = cy + (pose.z - pose.z) * scale;

  // Plan coords (x, z) -> radar px, translated so the player sits at center.
  const toPx = (x: number, z: number): [number, number] => [
    cx + (x - pose.x) * scale,
    cy + (z - pose.z) * scale,
  ];

  // View cone: heading 0 = +Z; screen +Y is +Z, so heading maps directly.
  const coneHalf = (30 * Math.PI) / 180;
  const coneR = 26;
  const a1 = pose.heading - coneHalf;
  const a2 = pose.heading + coneHalf;
  const cone = `M ${px} ${pz} L ${px + Math.sin(a1) * coneR} ${
    pz + Math.cos(a1) * coneR
  } A ${coneR} ${coneR} 0 0 1 ${px + Math.sin(a2) * coneR} ${
    pz + Math.cos(a2) * coneR
  } Z`;

  return (
    <div className="pointer-events-none rounded-lg border border-zinc-800 bg-zinc-900/90 p-1.5 backdrop-blur">
      <svg
        width={RADAR_SIZE}
        height={RADAR_SIZE}
        viewBox={`0 0 ${RADAR_SIZE} ${RADAR_SIZE}`}
        aria-hidden
      >
        <circle
          cx={cx}
          cy={cy}
          r={RADAR_SIZE / 2 - 1}
          fill="#09090b"
          stroke="#3f3f46"
          strokeWidth="1"
        />
        {/* Room outlines */}
        {floor.rooms.map((room) => {
          const pts = room.nodeIds
            .map((id) => floor.nodes[id])
            .filter((p): p is { x: number; y: number } => Boolean(p));
          if (pts.length < 3) return null;
          const d = pts
            .map((p, i) => {
              const [sx, sy] = toPx(p.x, p.y);
              return `${i === 0 ? "M" : "L"} ${sx} ${sy}`;
            })
            .join(" ");
          return (
            <path
              key={room.id}
              d={`${d} Z`}
              fill="#27272a"
              fillOpacity="0.5"
              stroke="#71717a"
              strokeWidth="1.2"
            />
          );
        })}
        {/* Wall segments */}
        {floor.walls.map((wall) => {
          const a = floor.nodes[wall.start];
          const b = floor.nodes[wall.end];
          if (!a || !b) return null;
          const [ax, ay] = toPx(a.x, a.y);
          const [bx, by] = toPx(b.x, b.y);
          return (
            <line
              key={wall.id}
              x1={ax}
              y1={ay}
              x2={bx}
              y2={by}
              stroke="#a1a1aa"
              strokeWidth="2"
              strokeLinecap="round"
            />
          );
        })}
        {/* View cone */}
        <path d={cone} fill="#38bdf8" fillOpacity="0.3" />
        {/* Player dot */}
        <circle cx={px} cy={pz} r="3.4" fill="#38bdf8" stroke="#0c4a6e" />
        {/* Pitch indicator ring: arc grows as you look up/down */}
        <circle
          cx={px}
          cy={pz}
          r={5 + Math.abs(pose.pitch) * 6}
          fill="none"
          stroke={pose.pitch < 0 ? "#fbbf24" : "#4ade80"}
          strokeOpacity="0.8"
          strokeWidth="1.2"
        />
        {/* N marker */}
        <text
          x={cx}
          y={10}
          textAnchor="middle"
          fontSize="8"
          fill="#71717a"
          fontWeight="700"
        >
          N
        </text>
      </svg>
    </div>
  );
}

export function Viewport3D({ readOnly = false }: { readOnly?: boolean }) {
  const floor = useSceneStore((s) => s.scene.floors[0]);
  const updateObject = useSceneStore((s) => s.updateObject);
  const selectedId = useEditorStore((s) => s.selectedId);
  const selectedKind = useEditorStore((s) => s.selectedKind);
  const showCeiling = useEditorStore((s) => s.showCeiling);
  const lowPerfMode = useEditorStore((s) => s.lowPerfMode);
  const lightingPreset = useEditorStore((s) => s.lightingPreset);
  const mode = useEditorStore((s) => s.mode);
  const setMode = useEditorStore((s) => s.setMode);
  const cameraView = useEditorStore((s) => s.cameraView);
  const setCameraView = useEditorStore((s) => s.setCameraView);
  const select = useEditorStore((s) => s.select);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const [contextLost, setContextLost] = useState(false);
  const [isDraggingGizmo, setIsDraggingGizmo] = useState(false);
  const [walkLocked, setWalkLocked] = useState(false);
  const [fadedWalls, setFadedWalls] = useState<Record<string, boolean>>({});
  const orbitControls = useRef<OrbitControlsLike | null>(null);
  const walkRigRef = useRef<WalkRigHandle>(null);
  // Radar/pitch widgets need fresh player state without re-rendering the scene.
  const walkTelemetry = useRef<WalkTelemetry>({
    x: 3,
    z: 2.25,
    heading: 0,
    pitch: 0,
  });

  const handleWalkTelemetry = useCallback((t: WalkTelemetry) => {
    walkTelemetry.current = t;
  }, []);

  const handlePitchSlider = useCallback((deg: number) => {
    walkRigRef.current?.setPitchDeg(deg);
  }, []);

  const handleRegisterWall = useCallback((id: string, faded: boolean) => {
    setFadedWalls((prev) =>
      prev[id] === faded ? prev : { ...prev, [id]: faded },
    );
  }, []);

  const walking = mode === "walk";

  if (!floor) return null;

  const rig = LIGHTING_RIG[lightingPreset];

  // Room centroid used as the orbit/preset target.
  let roomCenter: [number, number, number] = [3, 0.8, 2.25];
  const firstRoom = floor.rooms[0];
  if (firstRoom) {
    const pts = firstRoom.nodeIds
      .map((id) => floor.nodes[id])
      .filter((p): p is { x: number; y: number } => Boolean(p));
    if (pts.length >= 3) {
      roomCenter = [
        pts.reduce((acc, p) => acc + p.x, 0) / pts.length,
        0.8,
        pts.reduce((acc, p) => acc + p.y, 0) / pts.length,
      ];
    }
  }

  return (
    <div className="relative h-full w-full bg-zinc-900">
      {!readOnly && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-[11px] font-medium tracking-wide text-zinc-300 uppercase backdrop-blur">
          <span>{walking ? "Walkthrough" : "3D Viewport"}</span>
          <span className="text-[10px] text-sky-400">{rig.label}</span>
          {lowPerfMode && (
            <span className="text-[10px] text-amber-400">Low Perf</span>
          )}
        </div>
      )}

      {walking && (
        <div className="pointer-events-none absolute right-3 bottom-3 z-10 flex items-end gap-3">
          {/* Pitch slider: tilt view up/down without the mouse */}
          <PitchSlider onChange={handlePitchSlider} />
          {/* Mini radar showing the floor plan and view heading */}
          <WalkRadar floor={floor} telemetry={walkTelemetry} />
        </div>
      )}

      {walking && (
        <div className="absolute inset-x-0 bottom-6 z-10 flex flex-col items-center gap-2">
          {!walkLocked ? (
            <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-zinc-700 bg-zinc-900/95 px-4 py-2.5 text-xs text-zinc-200 shadow-xl backdrop-blur">
              <span className="font-medium text-sky-400">Walkthrough</span>
              <span className="text-zinc-400">
                WASD move · mouse look · R/F pitch · wheel zoom · Shift run ·
                Esc exit
              </span>
              <button
                type="button"
                onClick={() => setMode("3d")}
                className="rounded-md border border-zinc-700 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:bg-zinc-800"
              >
                Exit
              </button>
            </div>
          ) : (
            <div className="pointer-events-none rounded-md border border-zinc-800 bg-zinc-900/80 px-2.5 py-1 text-[10px] tracking-wide text-zinc-400 uppercase backdrop-blur">
              WASD move · R/F pitch · wheel zoom · Esc exit
            </div>
          )}
        </div>
      )}

      {!walking && (
        <div className="absolute top-3 right-3 z-10 flex items-center gap-0.5 rounded-md border border-zinc-800 bg-zinc-900/90 p-0.5 backdrop-blur">
          {CAMERA_VIEWS.map((view) => (
            <button
              key={view.id}
              type="button"
              onClick={() => setCameraView(view.id)}
              className={`rounded px-2 py-1 text-[11px] font-medium transition ${
                cameraView === view.id
                  ? "bg-zinc-100 text-zinc-950"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
              title={`${view.label} view`}
            >
              {view.label}
            </button>
          ))}
        </div>
      )}

      {contextLost ? (
        <div className="flex h-full items-center justify-center p-6 text-center text-sm text-zinc-300">
          WebGL context was lost. Please reload the page to restore the 3D
          viewport.
        </div>
      ) : (
        <Canvas
          shadows={!lowPerfMode}
          dpr={lowPerfMode ? 1 : [1, 2]}
          gl={{
            preserveDrawingBuffer: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          camera={{ position: [9.5, 6.2, 9.5], fov: 40, near: 0.1, far: 120 }}
          onPointerMissed={() => {
            if (!readOnly) clearSelection();
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              setContextLost(true);
            });
          }}
        >
          <color attach="background" args={[rig.bg]} />
          <ambientLight
            intensity={lowPerfMode ? rig.ambient + 0.25 : rig.ambient}
          />
          <hemisphereLight
            args={[rig.hemiSky, rig.hemiGround, rig.hemiIntensity]}
          />
          {!lowPerfMode && (
            <Environment
              preset={rig.envPreset}
              environmentIntensity={rig.envIntensity}
            />
          )}
          <directionalLight
            position={rig.dirPos}
            color={rig.dirColor}
            intensity={rig.dirIntensity}
            castShadow={!lowPerfMode}
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
            shadow-bias={-0.0004}
            shadow-camera-left={-10}
            shadow-camera-right={10}
            shadow-camera-top={10}
            shadow-camera-bottom={-10}
          />

          <Grid
            args={[30, 30]}
            position={[3, -0.01, 2.25]}
            cellSize={0.5}
            cellThickness={0.5}
            cellColor={rig.gridCell}
            sectionSize={2}
            sectionThickness={1}
            sectionColor={rig.gridSection}
            fadeDistance={28}
          />

          {floor.rooms.map((room) => (
            <RoomFloorMesh
              key={room.id}
              nodeIds={room.nodeIds}
              nodes={floor.nodes}
              materialId={room.floorMaterialId}
              showCeiling={showCeiling}
              ceilingHeight={floor.ceilingHeight}
              receiveShadow={!lowPerfMode}
              isSelected={
                !readOnly && selectedKind === "room" && selectedId === room.id
              }
              onSelect={() => {
                if (!readOnly) select("room", room.id);
              }}
            />
          ))}

          {floor.walls.map((wall) => (
            <ExtrudedWall
              key={wall.id}
              wall={wall}
              nodes={floor.nodes}
              castShadow={!lowPerfMode}
              transparent={!walking && Boolean(fadedWalls[wall.id])}
              isSelected={
                !readOnly && selectedKind === "wall" && selectedId === wall.id
              }
              onSelect={() => {
                if (!readOnly) select("wall", wall.id);
              }}
            />
          ))}
          {!walking && (
            <WallOcclusionTracker
              walls={floor.walls}
              nodes={floor.nodes}
              registerWall={handleRegisterWall}
            />
          )}

          {floor.objects.map((obj) => (
            <FurnitureMesh
              key={obj.id}
              obj={obj}
              castShadow={!lowPerfMode}
              eveningGlow={lightingPreset === "evening"}
              ceilingHeight={floor.ceilingHeight}
              enableGizmo={!readOnly}
              isSelected={
                !readOnly && selectedKind === "object" && selectedId === obj.id
              }
              onSelect={() => {
                if (!readOnly) select("object", obj.id);
              }}
              onTransformChange={(pos) => {
                const mounted = getCatalogItem(obj.assetId).ceilingMounted;
                updateObject(obj.id, {
                  position: mounted ? [pos[0], obj.position[1], pos[2]] : pos,
                });
              }}
              onDraggingChange={setIsDraggingGizmo}
            />
          ))}

          {!lowPerfMode && (
            <ContactShadows
              position={[3, 0.006, 2.25]}
              opacity={0.42}
              scale={16}
              blur={2.0}
              far={5}
            />
          )}

          {walking ? (
            <>
              <WalkRig
                ref={walkRigRef}
                floor={floor}
                onTelemetry={handleWalkTelemetry}
              />
              <PointerLockControls
                makeDefault
                onLock={() => setWalkLocked(true)}
                onUnlock={() => {
                  setWalkLocked(false);
                  setMode("3d");
                }}
              />
            </>
          ) : (
            <>
              <OrbitControls
                ref={orbitControls as never}
                makeDefault
                enabled={!isDraggingGizmo}
                target={roomCenter}
                maxPolarAngle={Math.PI / 2 - 0.05}
                minDistance={2.5}
                maxDistance={26}
              />
              <CameraViewRig
                controlsRef={orbitControls}
                roomCenter={roomCenter}
              />
            </>
          )}
        </Canvas>
      )}
    </div>
  );
}
