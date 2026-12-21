'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import {
  ContactShadows,
  Environment,
  Grid,
  OrbitControls,
  RoundedBox,
  TransformControls
} from '@react-three/drei'
import * as THREE from 'three'
import type { Floor, SceneObject, Wall } from '@studio/scene-schema'
import type { RenderLightingPreset } from '@/lib/api/schema'
import {
  getCatalogItem,
  getMaterialById,
  wallLength
} from '@/lib/geometry/floorplan'
import {
  getFabricTextures,
  getPlasterBumpTexture,
  getStoneTileTextures,
  getWoodPlankTextures
} from '@/lib/geometry/textures'
import { GltfModel } from '@/components/viewport3d/GltfModel'
import { useAssetStore } from '@/stores/useAssetStore'
import { useEditorStore } from '@/stores/useEditorStore'
import { useSceneStore } from '@/stores/useSceneStore'

const LIGHTING_RIG: Record<
  RenderLightingPreset,
  {
    label: string
    bg: string
    ambient: number
    hemiSky: string
    hemiGround: string
    hemiIntensity: number
    dirColor: string
    dirIntensity: number
    dirPos: [number, number, number]
    gridCell: string
    gridSection: string
    envPreset: 'apartment' | 'sunset' | 'night'
    envIntensity: number
  }
> = {
  daylight: {
    label: 'Daylight',
    bg: '#1f2228',
    ambient: 0.42,
    hemiSky: '#f8fafc',
    hemiGround: '#475569',
    hemiIntensity: 0.55,
    dirColor: '#fffaf0',
    dirIntensity: 1.45,
    dirPos: [9, 14, 7],
    gridCell: '#27272a',
    gridSection: '#3f3f46',
    envPreset: 'apartment',
    envIntensity: 0.65
  },
  golden_hour: {
    label: 'Golden Hour',
    bg: '#231b17',
    ambient: 0.32,
    hemiSky: '#fed7aa',
    hemiGround: '#451a03',
    hemiIntensity: 0.5,
    dirColor: '#fdba74',
    dirIntensity: 1.8,
    dirPos: [14, 5.5, 9],
    gridCell: '#2f241f',
    gridSection: '#574033',
    envPreset: 'sunset',
    envIntensity: 0.6
  },
  evening: {
    label: 'Evening',
    bg: '#0b101b',
    ambient: 0.2,
    hemiSky: '#93c5fd',
    hemiGround: '#0f172a',
    hemiIntensity: 0.38,
    dirColor: '#bfdbfe',
    dirIntensity: 0.8,
    dirPos: [-8, 10, -6],
    gridCell: '#172033',
    gridSection: '#2a3855',
    envPreset: 'night',
    envIntensity: 0.45
  }
}

function ExtrudedWall({
  wall,
  nodes,
  isSelected,
  castShadow,
  onSelect
}: {
  wall: Wall
  nodes: Floor['nodes']
  isSelected: boolean
  castShadow: boolean
  onSelect: () => void
}) {
  const start = nodes[wall.start]
  const end = nodes[wall.end]
  const len = wallLength(wall, nodes)

  const plasterBump = useMemo(
    () => (typeof document !== 'undefined' ? getPlasterBumpTexture() : null),
    []
  )

  const geometry = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0)
    shape.lineTo(len, 0)
    shape.lineTo(len, wall.height)
    shape.lineTo(0, wall.height)
    shape.closePath()

    // ADR-004: Cut doors/windows via THREE.Path holes prior to extrusion (no runtime CSG).
    for (const op of wall.openings) {
      if (op.offset + op.width > len) continue
      const hole = new THREE.Path()
      hole.moveTo(op.offset, op.sillHeight)
      hole.lineTo(op.offset + op.width, op.sillHeight)
      hole.lineTo(
        op.offset + op.width,
        Math.min(wall.height - 0.05, op.sillHeight + op.height)
      )
      hole.lineTo(
        op.offset,
        Math.min(wall.height - 0.05, op.sillHeight + op.height)
      )
      hole.closePath()
      shape.holes.push(hole)
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: wall.thickness,
      bevelEnabled: false
    })
    geo.translate(0, 0, -wall.thickness / 2)
    return geo
  }, [len, wall.height, wall.thickness, wall.openings])

  useEffect(() => {
    return () => {
      geometry.dispose()
    }
  }, [geometry])

  if (!start || !end || len < 0.05) return null

  const angleY = -Math.atan2(end.y - start.y, end.x - start.x)
  const mat = getMaterialById(wall.materialLeft)

  // Split baseboard segments around doors (sillHeight === 0)
  const doorRanges = wall.openings
    .filter((op) => op.sillHeight < 0.05)
    .map((op) => [op.offset, op.offset + op.width] as const)
    .sort((a, b) => a[0] - b[0])
  const baseboardSegs: [number, number][] = []
  let cursor = 0
  for (const [d0, d1] of doorRanges) {
    if (d0 - cursor > 0.05) baseboardSegs.push([cursor, d0])
    cursor = Math.max(cursor, d1)
  }
  if (len - cursor > 0.05) baseboardSegs.push([cursor, len])

  return (
    <group position={[start.x, 0, start.y]} rotation={[0, angleY, 0]}>
      <mesh
        geometry={geometry}
        castShadow={castShadow}
        receiveShadow={castShadow}
        onClick={(e) => {
          e.stopPropagation()
          onSelect()
        }}
      >
        <meshStandardMaterial
          color={isSelected ? '#38bdf8' : mat.color}
          roughness={mat.roughness}
          metalness={mat.metalness}
          bumpMap={plasterBump ?? undefined}
          bumpScale={0.008}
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
          <meshStandardMaterial color='#e7e5e4' roughness={0.62} />
        </mesh>
      ))}

      {wall.openings.map((op) => {
        if (op.type === 'window') {
          return (
            <group key={op.id} position={[op.offset, 0, 0]}>
              {/* Outer window frame */}
              <mesh
                position={[op.width / 2, op.sillHeight + op.height - 0.025, 0]}
              >
                <boxGeometry args={[op.width, 0.05, wall.thickness + 0.03]} />
                <meshStandardMaterial
                  color='#27272a'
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
                <meshStandardMaterial color='#f5f5f4' roughness={0.5} />
              </mesh>
              <mesh position={[0.025, op.sillHeight + op.height / 2, 0]}>
                <boxGeometry args={[0.05, op.height, wall.thickness + 0.03]} />
                <meshStandardMaterial
                  color='#27272a'
                  roughness={0.35}
                  metalness={0.4}
                />
              </mesh>
              <mesh
                position={[op.width - 0.025, op.sillHeight + op.height / 2, 0]}
              >
                <boxGeometry args={[0.05, op.height, wall.thickness + 0.03]} />
                <meshStandardMaterial
                  color='#27272a'
                  roughness={0.35}
                  metalness={0.4}
                />
              </mesh>
              {/* Center vertical mullion */}
              <mesh position={[op.width / 2, op.sillHeight + op.height / 2, 0]}>
                <boxGeometry args={[0.035, op.height - 0.04, 0.05]} />
                <meshStandardMaterial
                  color='#27272a'
                  roughness={0.35}
                  metalness={0.4}
                />
              </mesh>
              {/* Glass pane */}
              <mesh position={[op.width / 2, op.sillHeight + op.height / 2, 0]}>
                <boxGeometry args={[op.width - 0.06, op.height - 0.06, 0.02]} />
                <meshPhysicalMaterial
                  color='#bae6fd'
                  transparent
                  opacity={0.28}
                  roughness={0.05}
                  metalness={0.15}
                  reflectivity={0.9}
                />
              </mesh>
            </group>
          )
        }
        return (
          <group key={op.id} position={[op.offset, 0, 0]}>
            {/* Door casing */}
            <mesh position={[0.04, op.height / 2, 0]} castShadow={castShadow}>
              <boxGeometry args={[0.07, op.height, wall.thickness + 0.035]} />
              <meshStandardMaterial color='#6b4c33' roughness={0.62} />
            </mesh>
            <mesh
              position={[op.width - 0.04, op.height / 2, 0]}
              castShadow={castShadow}
            >
              <boxGeometry args={[0.07, op.height, wall.thickness + 0.035]} />
              <meshStandardMaterial color='#6b4c33' roughness={0.62} />
            </mesh>
            <mesh
              position={[op.width / 2, op.height - 0.035, 0]}
              castShadow={castShadow}
            >
              <boxGeometry
                args={[op.width + 0.02, 0.07, wall.thickness + 0.035]}
              />
              <meshStandardMaterial color='#6b4c33' roughness={0.62} />
            </mesh>
            {/* Slightly ajar wooden door leaf */}
            <group position={[0.07, 0, -0.02]} rotation={[0, -0.22, 0]}>
              <mesh
                position={[(op.width - 0.14) / 2, (op.height - 0.08) / 2, 0]}
                castShadow={castShadow}
              >
                <boxGeometry args={[op.width - 0.14, op.height - 0.08, 0.04]} />
                <meshStandardMaterial color='#8c6849' roughness={0.58} />
              </mesh>
              {/* Brass door handle */}
              <mesh position={[op.width - 0.25, 0.98, 0.04]}>
                <sphereGeometry args={[0.028, 12, 12]} />
                <meshStandardMaterial
                  color='#d4af37'
                  metalness={0.85}
                  roughness={0.22}
                />
              </mesh>
            </group>
          </group>
        )
      })}
    </group>
  )
}

function RoomFloorMesh({
  nodeIds,
  nodes,
  materialId,
  showCeiling,
  ceilingHeight,
  isSelected,
  receiveShadow,
  onSelect
}: {
  nodeIds: string[]
  nodes: Floor['nodes']
  materialId?: string
  showCeiling: boolean
  ceilingHeight: number
  isSelected: boolean
  receiveShadow: boolean
  onSelect: () => void
}) {
  const geometry = useMemo(() => {
    const pts = nodeIds.map((id) => nodes[id]).filter(Boolean)
    if (pts.length < 3) return null
    const shape = new THREE.Shape()
    shape.moveTo(pts[0].x, -pts[0].y)
    for (let i = 1; i < pts.length; i += 1) {
      shape.lineTo(pts[i].x, -pts[i].y)
    }
    shape.closePath()
    const geo = new THREE.ShapeGeometry(shape)
    // Normalize UVs into meters so plank/tile textures have consistent real-world scale
    const pos = geo.attributes.position
    const uv = new Float32Array(pos.count * 2)
    for (let i = 0; i < pos.count; i += 1) {
      uv[i * 2] = pos.getX(i) / 3.2
      uv[i * 2 + 1] = pos.getY(i) / 3.2
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    return geo
  }, [nodeIds, nodes])

  const floorTex = useMemo(() => {
    if (typeof document === 'undefined') return null
    if (materialId === 'mat-walnut-floor')
      return getWoodPlankTextures('#6f4e37', '#5c3f2c', 'walnut')
    if (materialId === 'mat-terrazzo')
      return getStoneTileTextures('terrazzo', '#d1d5db')
    if (materialId === 'mat-marble')
      return getStoneTileTextures('marble', '#e5e7eb')
    return getWoodPlankTextures('#c8a982', '#bd9d76', 'oak')
  }, [materialId])

  useEffect(() => {
    return () => {
      geometry?.dispose()
    }
  }, [geometry])

  if (!geometry) return null
  const mat = getMaterialById(materialId)

  return (
    <group>
      <mesh
        geometry={geometry}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.002, 0]}
        receiveShadow={receiveShadow}
        onClick={(e) => {
          e.stopPropagation()
          onSelect()
        }}
      >
        <meshStandardMaterial
          color={isSelected ? '#7dd3fc' : floorTex ? '#ffffff' : mat.color}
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
            color='#f4f4f5'
            roughness={0.95}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  )
}

function FurnitureMesh({
  obj,
  isSelected,
  enableGizmo,
  castShadow,
  eveningGlow,
  onSelect,
  onTransformChange,
  onDraggingChange
}: {
  obj: SceneObject
  isSelected: boolean
  enableGizmo: boolean
  castShadow: boolean
  eveningGlow: boolean
  onSelect: () => void
  onTransformChange: (pos: [number, number, number]) => void
  onDraggingChange: (dragging: boolean) => void
}) {
  const [groupEl, setGroupEl] = useState<THREE.Group | null>(null)
  const customAsset = useAssetStore((s) => s.getCustomAsset(obj.assetId))
  const item = getCatalogItem(obj.assetId)
  const primary = obj.materialOverrides.primary ?? item.color
  const highlight = isSelected ? '#38bdf8' : undefined
  const fabricTex = useMemo(
    () => (typeof document !== 'undefined' ? getFabricTextures() : null),
    []
  )

  const arcLampGeo = useMemo(() => {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.22, 0.05, 0),
      new THREE.Vector3(-0.25, 1.75, 0),
      new THREE.Vector3(0.28, 1.62, 0)
    )
    return new THREE.TubeGeometry(curve, 24, 0.016, 10, false)
  }, [])

  useEffect(() => {
    return () => {
      arcLampGeo.dispose()
    }
  }, [arcLampGeo])

  const renderShape = () => {
    switch (obj.assetId) {
      case 'sofa-l-01':
        return (
          <group>
            {/* Tapered oak legs */}
            {[
              [-item.width / 2 + 0.14, -item.depth / 2 + 0.14],
              [item.width / 2 - 0.14, -item.depth / 2 + 0.14],
              [-item.width / 2 + 0.14, item.depth / 2 - 0.14],
              [item.width / 2 - 0.14, item.depth / 2 - 0.14]
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.06, lz]} castShadow={castShadow}>
                <cylinderGeometry args={[0.028, 0.018, 0.12, 12]} />
                <meshStandardMaterial color='#5c4028' roughness={0.55} />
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
                color='#8c9a86'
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
                color='#c48a69'
                map={fabricTex?.map}
                bumpMap={fabricTex?.bumpMap}
                bumpScale={0.012}
                roughness={0.95}
              />
            </RoundedBox>
          </group>
        )
      case 'coffee-table-01':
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
              [0.5, 0.24]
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
                  color='#27272a'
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
              <meshStandardMaterial color='#e7e5e4' roughness={0.7} />
            </mesh>
            <mesh
              position={[-0.24, item.height + 0.046, 0.04]}
              rotation={[0, -0.05, 0]}
              castShadow={castShadow}
            >
              <boxGeometry args={[0.22, 0.022, 0.17]} />
              <meshStandardMaterial color='#57534e' roughness={0.65} />
            </mesh>
            {/* Minimalist ceramic vase */}
            <mesh
              position={[0.28, item.height + 0.09, -0.04]}
              castShadow={castShadow}
            >
              <cylinderGeometry args={[0.045, 0.068, 0.18, 18]} />
              <meshStandardMaterial color='#d6d3d1' roughness={0.55} />
            </mesh>
          </group>
        )
      case 'tv-console-01':
        return (
          <group>
            {/* Slim walnut legs */}
            {[
              [-item.width / 2 + 0.12, -0.14],
              [item.width / 2 - 0.12, -0.14],
              [-item.width / 2 + 0.12, 0.14],
              [item.width / 2 - 0.12, 0.14]
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.08, lz]} castShadow={castShadow}>
                <cylinderGeometry args={[0.02, 0.014, 0.16, 10]} />
                <meshStandardMaterial
                  color='#d4af37'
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
                  item.depth / 2 + 0.01
                ]}
              >
                <boxGeometry args={[0.14, 0.015, 0.018]} />
                <meshStandardMaterial
                  color='#d4af37'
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
                color='#18181b'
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
                color='#27272a'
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
                color='#09090b'
                roughness={0.08}
                metalness={0.35}
                reflectivity={0.95}
                clearcoat={1}
              />
            </RoundedBox>
          </group>
        )
      case 'rug-01':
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
        )
      case 'floor-lamp-01':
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
                color='#e5e7eb'
                roughness={0.3}
                metalness={0.05}
              />
            </mesh>
            {/* Graceful arched brass tube */}
            <mesh geometry={arcLampGeo} castShadow={castShadow}>
              <meshStandardMaterial
                color='#b08d57'
                metalness={0.85}
                roughness={0.26}
              />
            </mesh>
            {/* Open linen drum shade */}
            <mesh position={[0.28, 1.54, 0]}>
              <cylinderGeometry args={[0.15, 0.22, 0.24, 24, 1, true]} />
              <meshStandardMaterial
                color={highlight ?? '#faf3e0'}
                emissive='#fde68a'
                emissiveIntensity={eveningGlow ? 1.5 : 0.4}
                roughness={0.75}
                side={THREE.DoubleSide}
              />
            </mesh>
            {/* Glowing bulb */}
            <mesh position={[0.28, 1.55, 0]}>
              <sphereGeometry args={[0.045, 14, 14]} />
              <meshStandardMaterial
                color='#fef3c7'
                emissive='#fde68a'
                emissiveIntensity={eveningGlow ? 2.5 : 1.0}
              />
            </mesh>
            {eveningGlow && (
              <pointLight
                position={[0.28, 1.46, 0]}
                color='#fde68a'
                intensity={4.8}
                distance={7}
                decay={2}
              />
            )}
          </group>
        )
      case 'plant-01':
        return (
          <group>
            {/* Ceramic planter */}
            <mesh
              position={[0, 0.21, 0]}
              castShadow={castShadow}
              receiveShadow={castShadow}
            >
              <cylinderGeometry args={[0.21, 0.16, 0.42, 22]} />
              <meshStandardMaterial color='#e7e5e4' roughness={0.72} />
            </mesh>
            {/* Potting soil */}
            <mesh position={[0, 0.415, 0]}>
              <cylinderGeometry args={[0.195, 0.195, 0.02, 18]} />
              <meshStandardMaterial color='#3b2f2f' roughness={0.98} />
            </mesh>
            {/* Trunk & subtle branches */}
            <mesh
              position={[0, 0.68, 0]}
              rotation={[0.04, 0, -0.05]}
              castShadow={castShadow}
            >
              <cylinderGeometry args={[0.018, 0.032, 0.56, 10]} />
              <meshStandardMaterial color='#6b4f3a' roughness={0.9} />
            </mesh>
            {/* Multi-layered fiddle leaf foliage */}
            {[
              [0.0, 1.04, 0.0, 0.22, 0.1, 0.2],
              [-0.14, 0.92, 0.1, 0.19, -0.3, 0.4],
              [0.16, 0.88, -0.08, 0.2, 0.35, -0.35],
              [-0.08, 1.12, -0.14, 0.18, -0.2, -0.3],
              [0.12, 1.06, 0.14, 0.17, 0.25, 0.35],
              [0.0, 1.24, 0.03, 0.16, 0.1, -0.1],
              [-0.18, 0.82, -0.06, 0.16, -0.45, -0.15]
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
                  color={highlight ?? (i % 2 === 0 ? '#3f6a42' : '#4d7c52')}
                  roughness={0.62}
                />
              </mesh>
            ))}
          </group>
        )
      case 'armchair-01':
      default:
        return (
          <group>
            {/* Tapered walnut legs */}
            {[
              [-0.3, -0.3],
              [0.3, -0.3],
              [-0.3, 0.3],
              [0.3, 0.3]
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, 0.11, lz]} castShadow={castShadow}>
                <cylinderGeometry args={[0.024, 0.016, 0.22, 10]} />
                <meshStandardMaterial color='#5c4028' roughness={0.55} />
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
              <meshStandardMaterial color='#6b4c33' roughness={0.5} />
            </RoundedBox>
            <RoundedBox
              args={[0.07, 0.045, item.depth - 0.18]}
              radius={0.015}
              smoothness={2}
              position={[item.width / 2 - 0.04, 0.48, 0.02]}
              castShadow={castShadow}
            >
              <meshStandardMaterial color='#6b4c33' roughness={0.5} />
            </RoundedBox>
          </group>
        )
    }
  }

  return (
    <>
      <group
        ref={setGroupEl}
        position={obj.position}
        rotation={[0, obj.rotationY, 0]}
        scale={obj.scale}
        onClick={(e) => {
          e.stopPropagation()
          onSelect()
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
          mode='translate'
          showY={false}
          onMouseDown={() => onDraggingChange(true)}
          onMouseUp={() => {
            onDraggingChange(false)
            const pos = groupEl.position
            onTransformChange([
              Math.round(pos.x * 20) / 20,
              obj.position[1],
              Math.round(pos.z * 20) / 20
            ])
          }}
        />
      )}
    </>
  )
}

export function Viewport3D({ readOnly = false }: { readOnly?: boolean }) {
  const floor = useSceneStore((s) => s.scene.floors[0])
  const updateObject = useSceneStore((s) => s.updateObject)
  const selectedId = useEditorStore((s) => s.selectedId)
  const selectedKind = useEditorStore((s) => s.selectedKind)
  const showCeiling = useEditorStore((s) => s.showCeiling)
  const lowPerfMode = useEditorStore((s) => s.lowPerfMode)
  const lightingPreset = useEditorStore((s) => s.lightingPreset)
  const select = useEditorStore((s) => s.select)
  const clearSelection = useEditorStore((s) => s.clearSelection)
  const [contextLost, setContextLost] = useState(false)
  const [isDraggingGizmo, setIsDraggingGizmo] = useState(false)

  if (!floor) return null

  const rig = LIGHTING_RIG[lightingPreset]

  return (
    <div className='relative h-full w-full bg-zinc-900'>
      {!readOnly && (
        <div className='pointer-events-none absolute top-3 left-3 z-10 flex items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/90 px-2.5 py-1 text-[11px] font-medium tracking-wide text-zinc-300 uppercase backdrop-blur'>
          <span>3D Viewport</span>
          <span className='text-[10px] text-sky-400'>{rig.label}</span>
          {lowPerfMode && (
            <span className='text-[10px] text-amber-400'>Low Perf</span>
          )}
        </div>
      )}

      {contextLost ? (
        <div className='flex h-full items-center justify-center p-6 text-center text-sm text-zinc-300'>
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
            toneMappingExposure: 1.05
          }}
          camera={{ position: [9.5, 6.2, 9.5], fov: 40, near: 0.1, far: 120 }}
          onPointerMissed={() => {
            if (!readOnly) clearSelection()
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault()
              setContextLost(true)
            })
          }}
        >
          <color attach='background' args={[rig.bg]} />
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
                !readOnly && selectedKind === 'room' && selectedId === room.id
              }
              onSelect={() => {
                if (!readOnly) select('room', room.id)
              }}
            />
          ))}

          {floor.walls.map((wall) => (
            <ExtrudedWall
              key={wall.id}
              wall={wall}
              nodes={floor.nodes}
              castShadow={!lowPerfMode}
              isSelected={
                !readOnly && selectedKind === 'wall' && selectedId === wall.id
              }
              onSelect={() => {
                if (!readOnly) select('wall', wall.id)
              }}
            />
          ))}

          {floor.objects.map((obj) => (
            <FurnitureMesh
              key={obj.id}
              obj={obj}
              castShadow={!lowPerfMode}
              eveningGlow={lightingPreset === 'evening'}
              enableGizmo={!readOnly}
              isSelected={
                !readOnly && selectedKind === 'object' && selectedId === obj.id
              }
              onSelect={() => {
                if (!readOnly) select('object', obj.id)
              }}
              onTransformChange={(pos) =>
                updateObject(obj.id, { position: pos })
              }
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
  )
}
