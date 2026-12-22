"use client";

import React, { Component, Suspense, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

interface ErrorBoundaryProps {
  fallback: React.ReactNode;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ModelErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function LoadedGltf({
  url,
  castShadow,
  targetMaxSize = 1.6,
}: {
  url: string;
  castShadow: boolean;
  targetMaxSize?: number;
}) {
  const { scene } = useGLTF(url);

  const normalized = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = castShadow;
      }
    });

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z);
    // Normalize overly huge (cm/mm authored) or tiny models into readable interior scale
    const scaleFactor =
      maxDim > 0 && (maxDim > 4.2 || maxDim < 0.25)
        ? targetMaxSize / maxDim
        : 1;

    clone.scale.multiplyScalar(scaleFactor);
    clone.position.set(
      -center.x * scaleFactor,
      -box.min.y * scaleFactor,
      -center.z * scaleFactor,
    );
    return clone;
  }, [scene, castShadow, targetMaxSize]);

  return <primitive object={normalized} />;
}

export function GltfModel({
  url,
  castShadow,
  fallback,
  targetMaxSize,
}: {
  url: string;
  castShadow: boolean;
  fallback: React.ReactNode;
  targetMaxSize?: number;
}) {
  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <LoadedGltf
          url={url}
          castShadow={castShadow}
          targetMaxSize={targetMaxSize}
        />
      </Suspense>
    </ModelErrorBoundary>
  );
}
