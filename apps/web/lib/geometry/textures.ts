"use client";

import * as THREE from "three";

interface TextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

const cache = new Map<string, TextureSet>();

function configureTexture(
  tex: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
  isColor = true,
) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getWoodPlankTextures(
  baseHex: string,
  plankTintHex: string,
  key: string,
): TextureSet {
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext("2d")!;

  const rand = seededRand(key === "walnut" ? 42 : 7);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#b0b0b0";
  bctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;

  for (let r = 0; r < rows; r += 1) {
    const y = r * rowH;
    const offset = (r % 2) * 128 + Math.floor(rand() * 90);
    for (let x = -256; x < size + 256; x += 256) {
      const shade = (rand() - 0.5) * 0.14;
      ctx.fillStyle = r % 2 === 0 ? baseHex : plankTintHex;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(x + offset, y, 256, rowH);
      ctx.globalAlpha = Math.abs(shade);
      ctx.fillStyle = shade > 0 ? "#ffffff" : "#1c1917";
      ctx.fillRect(x + offset, y, 256, rowH);
      ctx.globalAlpha = 1;

      // Fine wood grain lines
      for (let g = 0; g < 16; g += 1) {
        const gy = y + rand() * rowH;
        ctx.strokeStyle =
          rand() > 0.5 ? "rgba(40,25,10,0.08)" : "rgba(255,245,230,0.06)";
        ctx.lineWidth = 1 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x + offset, gy);
        ctx.bezierCurveTo(
          x + offset + 85,
          gy + (rand() - 0.5) * 5,
          x + offset + 170,
          gy + (rand() - 0.5) * 5,
          x + offset + 256,
          gy,
        );
        ctx.stroke();

        bctx.strokeStyle = "rgba(70,70,70,0.22)";
        bctx.lineWidth = 1;
        bctx.beginPath();
        bctx.moveTo(x + offset, gy);
        bctx.lineTo(x + offset + 256, gy);
        bctx.stroke();
      }

      // Vertical seam
      ctx.strokeStyle = "rgba(24,18,12,0.32)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + offset, y);
      ctx.lineTo(x + offset, y + rowH);
      ctx.stroke();

      bctx.strokeStyle = "#202020";
      bctx.lineWidth = 3;
      bctx.beginPath();
      bctx.moveTo(x + offset, y);
      bctx.lineTo(x + offset, y + rowH);
      bctx.stroke();
    }

    // Horizontal seam
    ctx.strokeStyle = "rgba(24,18,12,0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    bctx.strokeStyle = "#1a1a1a";
    bctx.lineWidth = 3;
    bctx.beginPath();
    bctx.moveTo(0, y);
    bctx.lineTo(size, y);
    bctx.stroke();
  }

  const set: TextureSet = {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), 2.5, 2.5, true),
    bumpMap: configureTexture(
      new THREE.CanvasTexture(bumpCanvas),
      2.5,
      2.5,
      false,
    ),
  };
  cache.set(key, set);
  return set;
}

export function getFabricTextures(key = "fabric-weave"): TextureSet {
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 256;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext("2d")!;

  const rand = seededRand(101);
  ctx.fillStyle = "#f5f5f4";
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < size; i += 4) {
    ctx.fillStyle =
      i % 8 === 0 ? "rgba(0,0,0,0.045)" : "rgba(255,255,255,0.04)";
    ctx.fillRect(0, i, size, 2);
    ctx.fillRect(i, 0, 2, size);

    bctx.fillStyle = i % 8 === 0 ? "#a5a5a5" : "#626262";
    bctx.fillRect(0, i, size, 2);
    bctx.fillStyle = i % 8 === 0 ? "#959595" : "#585858";
    bctx.fillRect(i, 0, 2, size);
  }

  for (let n = 0; n < 1800; n += 1) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle =
      rand() > 0.5 ? "rgba(0,0,0,0.03)" : "rgba(255,255,255,0.04)";
    ctx.fillRect(x, y, 2, 2);
  }

  const set: TextureSet = {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), 4, 4, true),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), 4, 4, false),
  };
  cache.set(key, set);
  return set;
}

export function getStoneTileTextures(
  key: "terrazzo" | "marble",
  baseHex: string,
): TextureSet {
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext("2d")!;

  const rand = seededRand(key === "marble" ? 202 : 303);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = "#b5b5b5";
  bctx.fillRect(0, 0, size, size);

  if (key === "terrazzo") {
    const chips = ["#9ca3af", "#78716c", "#e7e5e4", "#a8a29e", "#64748b"];
    for (let i = 0; i < 650; i += 1) {
      ctx.fillStyle = chips[Math.floor(rand() * chips.length)];
      ctx.globalAlpha = 0.25 + rand() * 0.35;
      const w = 2 + rand() * 7;
      const h = 2 + rand() * 6;
      ctx.fillRect(rand() * size, rand() * size, w, h);
    }
    ctx.globalAlpha = 1;
  } else {
    // Soft Carrara veins
    for (let v = 0; v < 14; v += 1) {
      ctx.strokeStyle = "rgba(100,116,139,0.16)";
      ctx.lineWidth = 1 + rand() * 2.5;
      ctx.beginPath();
      const startY = rand() * size;
      ctx.moveTo(0, startY);
      ctx.bezierCurveTo(
        size * 0.35,
        startY + (rand() - 0.5) * 140,
        size * 0.65,
        startY + (rand() - 0.5) * 140,
        size,
        startY + (rand() - 0.5) * 100,
      );
      ctx.stroke();
    }
  }

  // Tile grout lines (2x2 grid)
  ctx.strokeStyle = "rgba(71,85,105,0.2)";
  ctx.lineWidth = 2;
  bctx.strokeStyle = "#303030";
  bctx.lineWidth = 3;
  for (const pos of [0, 256]) {
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(pos, 0);
    bctx.lineTo(pos, size);
    bctx.moveTo(0, pos);
    bctx.lineTo(size, pos);
    bctx.stroke();
  }

  const set: TextureSet = {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), 3, 3, true),
    bumpMap: configureTexture(new THREE.CanvasTexture(bumpCanvas), 3, 3, false),
  };
  cache.set(key, set);
  return set;
}

export function getPlasterBumpTexture(): THREE.CanvasTexture {
  const existing = cache.get("plaster");
  if (existing) return existing.bumpMap;

  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = seededRand(505);

  ctx.fillStyle = "#888888";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 4500; i += 1) {
    const shade = 115 + Math.floor(rand() * 30);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  const tex = configureTexture(new THREE.CanvasTexture(c), 3, 3, false);
  cache.set("plaster", { map: tex, bumpMap: tex });
  return tex;
}
