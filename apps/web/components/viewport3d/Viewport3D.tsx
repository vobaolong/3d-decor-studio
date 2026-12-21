"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Grid, OrbitControls, TransformControls } from "@react-three/drei";
import * as THREE from "three";
import type { Floor, SceneObject, Wall } from "@studio/scene-schema";
import { getCatalogItem, getMaterialById, wallLength } from "@/lib/geometry/floorplan";
import { useEditorStore } from "@/stores/useEditorStore";
import { useSceneStore } from "@/stores/useSceneStore";

function ExtrudedWall({
	wall,
	nodes,
	isSelected,
	castShadow,
	onSelect,
}: {
	wall: Wall;
	nodes: Floor["nodes"];
	isSelected: boolean;
	castShadow: boolean;
	onSelect: () => void;
}) {
	const start = nodes[wall.start];
	const end = nodes[wall.end];
	const len = wallLength(wall, nodes);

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
			hole.lineTo(op.offset + op.width, Math.min(wall.height - 0.05, op.sillHeight + op.height));
			hole.lineTo(op.offset, Math.min(wall.height - 0.05, op.sillHeight + op.height));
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

	return (
		<group position={[start.x, 0, start.y]} rotation={[0, angleY, 0]}>
			<mesh
				geometry={geometry}
				castShadow={castShadow}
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
				/>
			</mesh>

			{wall.openings.map((op) => {
				if (op.type === "window") {
					return (
						<mesh
							key={op.id}
							position={[op.offset + op.width / 2, op.sillHeight + op.height / 2, 0]}
						>
							<boxGeometry args={[op.width - 0.04, op.height - 0.04, 0.03]} />
							<meshPhysicalMaterial color="#bae6fd" transparent opacity={0.35} roughness={0.1} metalness={0.1} />
						</mesh>
					);
				}
				return (
					<group key={op.id} position={[op.offset, 0, 0]}>
						<mesh position={[0.04, op.height / 2, 0]}>
							<boxGeometry args={[0.06, op.height, wall.thickness + 0.02]} />
							<meshStandardMaterial color="#785a3d" roughness={0.7} />
						</mesh>
						<mesh position={[op.width - 0.04, op.height / 2, 0]}>
							<boxGeometry args={[0.06, op.height, wall.thickness + 0.02]} />
							<meshStandardMaterial color="#785a3d" roughness={0.7} />
						</mesh>
						<mesh position={[op.width / 2, op.height - 0.03, 0]}>
							<boxGeometry args={[op.width, 0.06, wall.thickness + 0.02]} />
							<meshStandardMaterial color="#785a3d" roughness={0.7} />
						</mesh>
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
		return new THREE.ShapeGeometry(shape);
	}, [nodeIds, nodes]);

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
					color={isSelected ? "#7dd3fc" : mat.color}
					roughness={mat.roughness}
					metalness={mat.metalness}
				/>
			</mesh>
			{showCeiling && (
				<mesh geometry={geometry} rotation={[Math.PI / 2, 0, 0]} position={[0, ceilingHeight, 0]}>
					<meshStandardMaterial color="#f4f4f5" roughness={0.95} side={THREE.DoubleSide} />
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
	onSelect,
	onTransformChange,
	onDraggingChange,
}: {
	obj: SceneObject;
	isSelected: boolean;
	enableGizmo: boolean;
	castShadow: boolean;
	onSelect: () => void;
	onTransformChange: (pos: [number, number, number]) => void;
	onDraggingChange: (dragging: boolean) => void;
}) {
	const [groupEl, setGroupEl] = useState<THREE.Group | null>(null);
	const item = getCatalogItem(obj.assetId);
	const primary = obj.materialOverrides.primary ?? item.color;
	const highlight = isSelected ? "#38bdf8" : undefined;

	const renderShape = () => {
		switch (obj.assetId) {
			case "sofa-l-01":
				return (
					<group>
						<mesh position={[0, 0.24, 0]} castShadow={castShadow} receiveShadow={castShadow}>
							<boxGeometry args={[item.width, 0.36, item.depth]} />
							<meshStandardMaterial color={highlight ?? primary} roughness={0.85} />
						</mesh>
						<mesh position={[0, 0.6, -item.depth / 2 + 0.14]} castShadow={castShadow} receiveShadow={castShadow}>
							<boxGeometry args={[item.width, 0.44, 0.26]} />
							<meshStandardMaterial color={highlight ?? primary} roughness={0.88} />
						</mesh>
						<mesh position={[-item.width / 2 + 0.12, 0.46, 0.06]} castShadow={castShadow} receiveShadow={castShadow}>
							<boxGeometry args={[0.24, 0.34, item.depth - 0.12]} />
							<meshStandardMaterial color={highlight ?? item.accentColor} roughness={0.85} />
						</mesh>
						<mesh position={[item.width / 2 - 0.12, 0.46, 0.06]} castShadow={castShadow} receiveShadow={castShadow}>
							<boxGeometry args={[0.24, 0.34, item.depth - 0.12]} />
							<meshStandardMaterial color={highlight ?? item.accentColor} roughness={0.85} />
						</mesh>
					</group>
				);
			case "coffee-table-01":
				return (
					<group>
						<mesh position={[0, item.height - 0.03, 0]} castShadow={castShadow} receiveShadow={castShadow}>
							<boxGeometry args={[item.width, 0.06, item.depth]} />
							<meshStandardMaterial color={highlight ?? primary} roughness={0.6} />
						</mesh>
						{[[-0.5, -0.24], [0.5, -0.24], [-0.5, 0.24], [0.5, 0.24]].map(([lx, lz], i) => (
							<mesh key={i} position={[lx, (item.height - 0.06) / 2, lz]} castShadow={castShadow}>
								<cylinderGeometry args={[0.025, 0.02, item.height - 0.06, 10]} />
								<meshStandardMaterial color={item.accentColor} metalness={0.5} roughness={0.4} />
							</mesh>
						))}
					</group>
				);
			case "tv-console-01":
				return (
					<group>
						<mesh position={[0, item.height / 2, 0]} castShadow={castShadow} receiveShadow={castShadow}>
							<boxGeometry args={[item.width, item.height, item.depth]} />
							<meshStandardMaterial color={highlight ?? primary} roughness={0.7} />
						</mesh>
						<mesh position={[0, item.height + 0.44, 0]} castShadow={castShadow}>
							<boxGeometry args={[1.45, 0.82, 0.04]} />
							<meshStandardMaterial color="#09090b" roughness={0.18} metalness={0.4} />
						</mesh>
					</group>
				);
			case "rug-01":
				return (
					<mesh position={[0, 0.012, 0]} receiveShadow={castShadow}>
						<boxGeometry args={[item.width, 0.02, item.depth]} />
						<meshStandardMaterial color={highlight ?? primary} roughness={0.96} />
					</mesh>
				);
			case "floor-lamp-01":
				return (
					<group>
						<mesh position={[0, 0.02, 0]} castShadow={castShadow}>
							<cylinderGeometry args={[0.18, 0.2, 0.04, 20]} />
							<meshStandardMaterial color={item.accentColor} metalness={0.6} roughness={0.35} />
						</mesh>
						<mesh position={[0, 0.78, 0]} castShadow={castShadow}>
							<cylinderGeometry args={[0.018, 0.022, 1.52, 12]} />
							<meshStandardMaterial color={item.accentColor} metalness={0.6} roughness={0.35} />
						</mesh>
						<mesh position={[0, 1.52, 0]}>
							<cylinderGeometry args={[0.16, 0.22, 0.28, 20]} />
							<meshStandardMaterial color={highlight ?? primary} emissive="#fde68a" emissiveIntensity={0.45} roughness={0.6} />
						</mesh>
					</group>
				);
			case "plant-01":
				return (
					<group>
						<mesh position={[0, 0.22, 0]} castShadow={castShadow} receiveShadow={castShadow}>
							<cylinderGeometry args={[0.2, 0.16, 0.44, 18]} />
							<meshStandardMaterial color={item.accentColor} roughness={0.85} />
						</mesh>
						<mesh position={[0, 0.85, 0]} castShadow={castShadow}>
							<dodecahedronGeometry args={[0.38, 1]} />
							<meshStandardMaterial color={highlight ?? primary} roughness={0.8} />
						</mesh>
					</group>
				);
			case "armchair-01":
			default:
				return (
					<group>
						<mesh position={[0, 0.24, 0]} castShadow={castShadow} receiveShadow={castShadow}>
							<boxGeometry args={[item.width, 0.34, item.depth]} />
							<meshStandardMaterial color={highlight ?? primary} roughness={0.86} />
						</mesh>
						<mesh position={[0, 0.56, -item.depth / 2 + 0.12]} castShadow={castShadow} receiveShadow={castShadow}>
							<boxGeometry args={[item.width, 0.42, 0.22]} />
							<meshStandardMaterial color={highlight ?? primary} roughness={0.86} />
						</mesh>
					</group>
				);
		}
	};

	return (
		<>
			<group
				ref={setGroupEl}
				position={obj.position}
				rotation={[0, obj.rotationY, 0]}
				scale={obj.scale}
				onClick={(e) => {
					e.stopPropagation();
					onSelect();
				}}
			>
				{renderShape()}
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

export function Viewport3D({ readOnly = false }: { readOnly?: boolean }) {
	const floor = useSceneStore((s) => s.scene.floors[0]);
	const updateObject = useSceneStore((s) => s.updateObject);
	const selectedId = useEditorStore((s) => s.selectedId);
	const selectedKind = useEditorStore((s) => s.selectedKind);
	const showCeiling = useEditorStore((s) => s.showCeiling);
	const lowPerfMode = useEditorStore((s) => s.lowPerfMode);
	const select = useEditorStore((s) => s.select);
	const clearSelection = useEditorStore((s) => s.clearSelection);
	const [contextLost, setContextLost] = useState(false);
	const [isDraggingGizmo, setIsDraggingGizmo] = useState(false);

	if (!floor) return null;

	return (
		<div className="relative h-full w-full bg-zinc-900">
			{!readOnly && (
				<div className="pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-[11px] font-medium tracking-wide text-zinc-300 uppercase backdrop-blur">
					<span>3D Viewport</span>
					{lowPerfMode && <span className="text-[10px] text-amber-400">Low Perf</span>}
				</div>
			)}

			{contextLost ? (
				<div className="flex h-full items-center justify-center p-6 text-center text-sm text-zinc-300">
					WebGL context was lost. Please reload the page to restore the 3D viewport.
				</div>
			) : (
				<Canvas
					shadows={!lowPerfMode}
					dpr={lowPerfMode ? 1 : [1, 2]}
					camera={{ position: [9.5, 6.5, 9.5], fov: 42, near: 0.1, far: 120 }}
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
					<color attach="background" args={["#18181b"]} />
					<ambientLight intensity={lowPerfMode ? 0.7 : 0.45} />
					<hemisphereLight args={["#f8fafc", "#3f3f46", 0.6]} />
					<directionalLight
						position={[9, 14, 7]}
						intensity={1.35}
						castShadow={!lowPerfMode}
						shadow-mapSize-width={1024}
						shadow-mapSize-height={1024}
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
						cellColor="#27272a"
						sectionSize={2}
						sectionThickness={1}
						sectionColor="#3f3f46"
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
							isSelected={!readOnly && selectedKind === "room" && selectedId === room.id}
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
							isSelected={!readOnly && selectedKind === "wall" && selectedId === wall.id}
							onSelect={() => {
								if (!readOnly) select("wall", wall.id);
							}}
						/>
					))}

					{floor.objects.map((obj) => (
						<FurnitureMesh
							key={obj.id}
							obj={obj}
							castShadow={!lowPerfMode}
							enableGizmo={!readOnly}
							isSelected={!readOnly && selectedKind === "object" && selectedId === obj.id}
							onSelect={() => {
								if (!readOnly) select("object", obj.id);
							}}
							onTransformChange={(pos) => updateObject(obj.id, { position: pos })}
							onDraggingChange={setIsDraggingGizmo}
						/>
					))}

					{!lowPerfMode && (
						<ContactShadows position={[3, 0.005, 2.25]} opacity={0.35} scale={16} blur={2.4} far={5} />
					)}

					<OrbitControls
						makeDefault
						enabled={!isDraggingGizmo}
						target={[3, 0.8, 2.25]}
						maxPolarAngle={Math.PI / 2 - 0.05}
						minDistance={2.5}
						maxDistance={26}
					/>
				</Canvas>
			)}
		</div>
	);
}
