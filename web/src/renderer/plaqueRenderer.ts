import {
  BEAD_COLORS,
  BeidouStarInfo,
  CORD_COLORS,
  getJadeMaterial,
  HEADPIECES,
  HeadpieceId,
  JadeMaterialId,
  JiaziRecord,
  RAW_ASTRONOMICAL_DIPPER,
  WoodGrooveStyle,
} from '../core/daozang';

export type PlaqueMedium = 'jade' | 'lightning_wood';
export type PlaqueSide = 'front' | 'back';

export interface RenderOptions {
  medium: PlaqueMedium;
  side: PlaqueSide;
  headpieceId: HeadpieceId;
  jadeMaterialId: JadeMaterialId;
  woodGrooveStyle: WoodGrooveStyle;
  cordId: string;
  beadId: string;
  jiazi: JiaziRecord;
  beidou: BeidouStarInfo;
}

// Canonical plaque geometry (matching data-pipeline/build_5_headpieces.py)
const CW = 720;
const CH = 1260;
const INNER_L = 156;
const INNER_R = 564;
const INNER_B = 1144;

// Image asset cache so switching materials/headpieces/dates is instantaneous
const imageCache = new Map<string, Promise<HTMLImageElement>>();
const woodTexCache = new Map<number, Float32Array>();

function loadImage(src: string): Promise<HTMLImageElement> {
  const existing = imageCache.get(src);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error(`Failed to load ${src}: ${e}`));
    img.src = src;
  });
  imageCache.set(src, p);
  return p;
}

// Fast deterministic PRNG (Mulberry32) for photorealistic wood grain & jade cloudiness
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast separable box blur approximation of Gaussian blur (2 passes = silky smooth in <10ms)
function boxBlur1D(src: Float32Array, dst: Float32Array, w: number, h: number, rx: number, ry: number) {
  // Horizontal pass
  const tmp = new Float32Array(w * h);
  if (rx > 0) {
    const inv = 1 / (2 * rx + 1);
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let k = -rx; k <= rx; k++) {
        sum += src[row + Math.max(0, Math.min(w - 1, k))];
      }
      tmp[row] = sum * inv;
      for (let x = 1; x < w; x++) {
        const addIdx = Math.min(w - 1, x + rx);
        const remIdx = Math.max(0, x - rx - 1);
        sum += src[row + addIdx] - src[row + remIdx];
        tmp[row + x] = sum * inv;
      }
    }
  } else {
    tmp.set(src);
  }
  // Vertical pass
  if (ry > 0) {
    const inv = 1 / (2 * ry + 1);
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -ry; k <= ry; k++) {
        sum += tmp[Math.max(0, Math.min(h - 1, k)) * w + x];
      }
      dst[x] = sum * inv;
      for (let y = 1; y < h; y++) {
        const addY = Math.min(h - 1, y + ry);
        const remY = Math.max(0, y - ry - 1);
        sum += tmp[addY * w + x] - tmp[remY * w + x];
        dst[y * w + x] = sum * inv;
      }
    }
  } else {
    dst.set(tmp);
  }
}

function fastBlur(arr: Float32Array, w: number, h: number, rx: number, ry: number): Float32Array {
  const a = new Float32Array(w * h);
  const b = new Float32Array(w * h);
  boxBlur1D(arr, a, w, h, rx, ry);
  boxBlur1D(a, b, w, h, rx, ry);
  return b;
}

// Generate authentic aged lightning-struck jujube wood grain (cached per seed)
function getLightningWoodGrain(seed: number): Float32Array {
  const cached = woodTexCache.get(seed);
  if (cached) return cached;

  const n = CW * CH;
  const rng = mulberry32(seed);
  const raw1 = new Float32Array(n);
  const raw2 = new Float32Array(n);
  const raw3 = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    raw1[i] = rng() - 0.5;
    raw2[i] = rng() - 0.5;
    raw3[i] = rng() - 0.5;
  }

  // Vertical stretched fibers & lightning vein field
  const warp = fastBlur(raw1, CW, CH, 18, 42);
  const fibers = fastBlur(raw2, CW, CH, 2, 22);
  const fine = fastBlur(raw3, CW, CH, 1, 8);
  const veinField = fastBlur(raw1, CW, CH, 9, 55);

  const grain = new Float32Array(n);
  for (let y = 0; y < CH; y++) {
    for (let x = 0; x < CW; x++) {
      const idx = y * CW + x;
      const wx = x + warp[idx] * 145;
      const ringPhase = wx * 0.095 + Math.sin(y * 0.0085 + warp[idx] * 6) * 1.45;
      const rings = Math.pow(0.5 + 0.5 * Math.sin(ringPhase * Math.PI), 1.35);

      // Irregular dark carbonized lightning streak along vertical fibers
      const vVal = veinField[idx] * 26;
      const charVein = Math.exp(-Math.pow((vVal - 0.95) / 0.28, 2));

      // Tiny dark wood pores
      const pore = Math.max(0, -fine[idx] * 9.5 - 0.85) * 0.35;

      const val =
        0.53 +
        0.18 * (rings - 0.5) +
        fibers[idx] * 2.1 +
        fine[idx] * 1.2 -
        pore -
        0.30 * charVein;
      grain[idx] = Math.max(0.06, Math.min(0.98, val));
    }
  }
  woodTexCache.set(seed, grain);
  return grain;
}

function lightningWoodLUT(tIn: number): [number, number, number] {
  const t = Math.max(0, Math.min(1.35, tIn));
  const stops = [0.0, 0.35, 0.65, 0.95, 1.35];
  const cr = [18, 56, 98, 144, 192];
  const cg = [9, 23, 44, 74, 122];
  const cb = [6, 14, 25, 44, 82];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t <= stops[i + 1]) {
      const f = (t - stops[i]) / (stops[i + 1] - stops[i]);
      return [
        cr[i] + f * (cr[i + 1] - cr[i]),
        cg[i] + f * (cg[i + 1] - cg[i]),
        cb[i] + f * (cb[i + 1] - cb[i]),
      ];
    }
  }
  return [192, 122, 82];
}

// ==============================================================================
// Exact V5 Back Artwork Builder (High-Res 1200x2160 Canvas + SVG Export)
// ==============================================================================
function sampleTightRoundedRectTrack(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  nSamples: number
): [number, number, number][] {
  const R = radius;
  const W_s = x1 - x0 - 2 * R;
  const H_s = y1 - y0 - 2 * R;
  const arc = 0.5 * Math.PI * R;
  const segs = [W_s, arc, H_s, arc, W_s, arc, H_s, arc];
  const total = segs.reduce((a, b) => a + b, 0);
  const sOffset = 0.015 * W_s;

  const pts: [number, number, number][] = [];
  for (let i = 0; i < nSamples; i++) {
    const s = ((sOffset + (i / nSamples) * total) % total + total) % total;
    let acc = 0;
    for (let si = 0; si < 8; si++) {
      const sl = segs[si];
      if (s <= acc + sl + 1e-6) {
        const u = s - acc;
        let x = 0, y = 0, ang = 0;
        if (si === 0) {
          x = x0 + R + u; y = y0; ang = 0;
        } else if (si === 1) {
          const t = u / R;
          const th = -0.5 * Math.PI + t;
          x = x1 - R + R * Math.cos(th); y = y0 + R + R * Math.sin(th); ang = (t * 180) / Math.PI;
        } else if (si === 2) {
          x = x1; y = y0 + R + u; ang = 90;
        } else if (si === 3) {
          const t = u / R;
          x = x1 - R + R * Math.cos(t); y = y1 - R + R * Math.sin(t); ang = 90 + (t * 180) / Math.PI;
        } else if (si === 4) {
          x = x1 - R - u; y = y1; ang = 180;
        } else if (si === 5) {
          const t = u / R;
          const th = 0.5 * Math.PI + t;
          x = x0 + R + R * Math.cos(th); y = y1 - R + R * Math.sin(th); ang = 180 + (t * 180) / Math.PI;
        } else if (si === 6) {
          x = x0; y = y1 - R - u; ang = 270;
        } else {
          const t = u / R;
          const th = Math.PI + t;
          x = x0 + R + R * Math.cos(th); y = y0 + R + R * Math.sin(th); ang = 270 + (t * 180) / Math.PI;
        }
        pts.push([x, y, ang]);
        break;
      }
      acc += sl;
    }
  }
  return pts;
}

export function computeExactRigidDipper(
  cxAxis = 600,
  yTianshu = 285,
  yYaoguang = 1620
): [number, number][] {
  const [x0, y0] = RAW_ASTRONOMICAL_DIPPER[0];
  const [x6, y6] = RAW_ASTRONOMICAL_DIPPER[6];
  const vx = x6 - x0;
  const vy = y6 - y0;
  const rawLen = Math.hypot(vx, vy);
  const dTheta = 0.5 * Math.PI - Math.atan2(vy, vx);
  const c = Math.cos(dTheta);
  const s = Math.sin(dTheta);
  const scale = (yYaoguang - yTianshu) / rawLen;

  return RAW_ASTRONOMICAL_DIPPER.map(([px, py]) => {
    const rx = px - x0;
    const ry = py - y0;
    const nx = cxAxis + (c * rx - s * ry) * scale;
    const ny = yTianshu + (s * rx + c * ry) * scale;
    return [nx, ny];
  });
}

export async function buildBackEngravingCanvas(
  jiazi: JiaziRecord,
  beidou: BeidouStarInfo,
  invertForPrint = false
): Promise<{ canvas: HTMLCanvasElement; svgText: string }> {
  await document.fonts.ready;
  const PW = 1200;
  const PH = 2160;
  const canvas = document.createElement('canvas');
  canvas.width = PW;
  canvas.height = PH;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = invertForPrint ? '#FFFFFF' : '#000000';
  ctx.fillRect(0, 0, PW, PH);

  const ink = invertForPrint ? '#000000' : '#FFFFFF';
  const mx = 68;
  const my = 68;
  const cornerR = 62;
  const fontSize = 72;
  const chars = Array.from(beidou.mantra56);
  const pts = sampleTightRoundedRectTrack(mx, my, PW - mx, PH - my, cornerR, chars.length);

  // 1. 56 Traditional Kaiti characters along tight rounded rectangle track
  ctx.fillStyle = ink;
  ctx.font = `${fontSize}px "LXGW WenKai TC", "STKaiti", "KaiTi", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < chars.length; i++) {
    const [cx, cy, ang] = pts[i];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((ang * Math.PI) / 180);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }

  // 2. Exact Rigid Astronomical Big Dipper (6 unbroken lines straight into centers)
  const yTianshu = beidou.starIndex === 0 ? 295 : 275;
  const yYaoguang = 1620;
  const stars = computeExactRigidDipper(600, yTianshu, yYaoguang);
  const lineW = 18;
  const starR = 26;
  const hiCoreR = 28;
  const hiRingR = 76;
  const hiRingW = 15;

  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(stars[0][0], stars[0][1]);
  for (let i = 1; i < 7; i++) {
    ctx.lineTo(stars[i][0], stars[i][1]);
  }
  ctx.stroke();

  for (let i = 0; i < 7; i++) {
    const [sx, sy] = stars[i];
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(sx, sy, i === beidou.starIndex ? hiCoreR : starR, 0, Math.PI * 2);
    ctx.fill();
    if (i === beidou.starIndex) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = hiRingW;
      ctx.beginPath();
      ctx.arc(sx, sy, hiRingR, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 3. Antique Xiaozhuan seal chop strictly centered between 摇光 & bottom text
  const yTopClear = yYaoguang + starR;
  const yBotClear = PH - my - fontSize * 0.5;
  const yMid = 0.5 * (yTopClear + yBotClear);
  const sealW = 188;
  const sealH = 201;
  const sx0 = Math.round(600 - sealW / 2);
  const sy0 = Math.round(yMid - sealH / 2);

  try {
    const sealImg = await loadImage(jiazi.sealPath);
    // Seal PNG has black ink with alpha; recolor cleanly to `ink`
    const sCan = document.createElement('canvas');
    sCan.width = sealW;
    sCan.height = sealH;
    const sCtx = sCan.getContext('2d')!;
    sCtx.drawImage(sealImg, 0, 0, sealW, sealH);
    sCtx.globalCompositeOperation = 'source-in';
    sCtx.fillStyle = ink;
    sCtx.fillRect(0, 0, sealW, sealH);
    ctx.drawImage(sCan, sx0, sy0);
  } catch {
    // Fallback text seal if asset fails
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.strokeRect(sx0, sy0, sealW, sealH);
  }

  // Build matching vector SVG for factory CNC reference
  const svgLines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="30mm" height="54mm" viewBox="0 0 ${PW} ${PH}">`,
    '  <rect width="100%" height="100%" fill="white"/>',
    `  <g fill="black" font-family="LXGW WenKai TC, STKaiti, KaiTi, serif" font-size="${fontSize}" text-anchor="middle" dominant-baseline="central">`,
    ...chars.map((ch, i) => {
      const [cx, cy, ang] = pts[i];
      return `    <text x="${cx.toFixed(2)}" y="${cy.toFixed(2)}" transform="rotate(${ang.toFixed(2)} ${cx.toFixed(2)} ${cy.toFixed(2)})">${ch}</text>`;
    }),
    '  </g>',
    `  <g stroke="black" stroke-width="${lineW}" stroke-linecap="round" fill="none">`,
    ...Array.from({ length: 6 }, (_, i) => {
      return `    <line x1="${stars[i][0].toFixed(2)}" y1="${stars[i][1].toFixed(2)}" x2="${stars[i + 1][0].toFixed(2)}" y2="${stars[i + 1][1].toFixed(2)}"/>`;
    }),
    '  </g>',
    '  <g fill="black">',
    ...stars.map(([sx, sy], i) =>
      i === beidou.starIndex
        ? `    <circle cx="${sx.toFixed(2)}" cy="${sy.toFixed(2)}" r="${hiCoreR}"/>\n    <circle cx="${sx.toFixed(2)}" cy="${sy.toFixed(2)}" r="${hiRingR}" fill="none" stroke="black" stroke-width="${hiRingW}"/>`
        : `    <circle cx="${sx.toFixed(2)}" cy="${sy.toFixed(2)}" r="${starR}"/>`
    ),
    '  </g>',
    `  <!-- Seal Chop ${jiazi.ganzhi}: x=${sx0}, y=${sy0}, w=${sealW}, h=${sealH} -->`,
    '</svg>',
  ];

  return { canvas, svgText: svgLines.join('\n') };
}

// ==============================================================================
// Build Front Factory Engraving Assets (300DPI Lineart + 3D Heightmap PNG)
// ==============================================================================
export async function buildFrontFactoryCanvases(jiazi: JiaziRecord): Promise<{
  lineartCanvas: HTMLCanvasElement;
  heightmapCanvas: HTMLCanvasElement;
  transparentCanvas: HTMLCanvasElement;
}> {
  const tImg = await loadImage(jiazi.talismanPath);
  const w = tImg.naturalWidth;
  const h = tImg.naturalHeight;

  const transparentCanvas = document.createElement('canvas');
  transparentCanvas.width = w;
  transparentCanvas.height = h;
  const tCtx = transparentCanvas.getContext('2d')!;
  tCtx.drawImage(tImg, 0, 0);

  const lineartCanvas = document.createElement('canvas');
  lineartCanvas.width = w;
  lineartCanvas.height = h;
  const lCtx = lineartCanvas.getContext('2d')!;
  lCtx.fillStyle = '#FFFFFF';
  lCtx.fillRect(0, 0, w, h);
  lCtx.drawImage(tImg, 0, 0);

  // Smooth rounded bevel 3D heightmap from alpha channel (white raised strokes on black ground)
  const srcData = tCtx.getImageData(0, 0, w, h).data;
  const rawAlpha = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    rawAlpha[i] = srcData[i * 4 + 3] / 255.0;
  }
  const soft = fastBlur(rawAlpha, w, h, 4, 4);
  const heightmapCanvas = document.createElement('canvas');
  heightmapCanvas.width = w;
  heightmapCanvas.height = h;
  const hCtx = heightmapCanvas.getContext('2d')!;
  const hImg = hCtx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = Math.round(Math.max(0, Math.min(1, Math.pow(soft[i], 0.72))) * 255);
    hImg.data[i * 4] = v;
    hImg.data[i * 4 + 1] = v;
    hImg.data[i * 4 + 2] = v;
    hImg.data[i * 4 + 3] = 255;
  }
  hCtx.putImageData(hImg, 0, 0);

  return { lineartCanvas, heightmapCanvas, transparentCanvas };
}

// ==============================================================================
// Exact 3x3 Homography Solver (Gaussian Elimination) for Photorealistic Blanks
// ==============================================================================
function solveHomography3x3(
  srcPts: [number, number][],
  dstPts: [number, number][]
): Float64Array {
  // Maps output photo (x, y) -> canonical panel (u, v)
  const A: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = srcPts[i];
    const [x, y] = dstPts[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
    }
    [A[col], A[pivot]] = [A[pivot], A[col]];
    const diag = A[col][col];
    for (let c = col; c <= n; c++) A[col][c] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let c = col; c <= n; c++) A[r][c] -= factor * A[col][c];
    }
  }
  const h = new Float64Array(9);
  for (let i = 0; i < 8; i++) h[i] = A[i][8];
  h[8] = 1.0;
  return h;
}

function sampleBilinear(arr: Float32Array, w: number, h: number, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return 0;
  const x0 = x | 0;
  const y0 = y | 0;
  const fx = x - x0;
  const fy = y - y0;
  const i00 = y0 * w + x0;
  const v00 = arr[i00];
  const v10 = arr[i00 + 1];
  const v01 = arr[i00 + w];
  const v11 = arr[i00 + w + 1];
  return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy;
}

const STUDIO_QUADS: Record<'black_family' | 'duck_family', Record<PlaqueSide, [number, number][]>> = {
  black_family: {
    front: [[270, 384], [592, 384], [592, 956], [270, 956]],
    back: [[262, 355], [596, 355], [596, 945], [262, 945]],
  },
  duck_family: {
    front: [[296, 336], [636, 366], [552, 980], [205, 944]],
    back: [[298, 338], [636, 368], [550, 976], [206, 940]],
  },
};

async function renderPhotorealisticStudioPlaque(
  targetCanvas: HTMLCanvasElement,
  opts: RenderOptions
): Promise<void> {
  const SW = 864;
  const SH = 1152;
  targetCanvas.width = SW;
  targetCanvas.height = SH;
  const ctx = targetCanvas.getContext('2d')!;

  const matKey = opts.medium === 'lightning_wood' ? 'lightning_wood' : opts.jadeMaterialId;
  const family = matKey === 'black_jade' || matKey === 'lightning_wood' ? 'black_family' : 'duck_family';
  const blankImg = await loadImage(`assets/blanks/${matKey}_${opts.side}.jpg`);
  ctx.drawImage(blankImg, 0, 0, SW, SH);

  const imgData = ctx.getImageData(0, 0, SW, SH);
  const px = imgData.data;

  const quadDst = STUDIO_QUADS[family][opts.side];
  // Compute tight bounding box of inner panel in output image to skip outer background pixels (3x faster!)
  const minX = Math.max(2, Math.floor(Math.min(...quadDst.map((p) => p[0]))) - 4);
  const maxX = Math.min(SW - 3, Math.ceil(Math.max(...quadDst.map((p) => p[0]))) + 4);
  const minY = Math.max(2, Math.floor(Math.min(...quadDst.map((p) => p[1]))) - 4);
  const maxY = Math.min(SH - 3, Math.ceil(Math.max(...quadDst.map((p) => p[1]))) + 4);

  if (opts.side === 'front') {
    const PW = 640;
    const PH = 1152;
    const Hinv = solveHomography3x3([[0, 0], [PW - 1, 0], [PW - 1, PH - 1], [0, PH - 1]], quadDst);

    // Prepare smooth 3D bas-relief heightmap of exact 1:1 talisman (~3mm tight even margin)
    const tImg = await loadImage(opts.jiazi.talismanPath);
    const tCan = document.createElement('canvas');
    tCan.width = PW;
    tCan.height = PH;
    const tCtx = tCan.getContext('2d')!;
    const padX = Math.round(PW * 0.062);
    const padY = Math.round(PH * 0.038);
    tCtx.drawImage(tImg, padX, padY, PW - 2 * padX, PH - 2 * padY);
    const td = tCtx.getImageData(0, 0, PW, PH).data;
    const rawA = new Float32Array(PW * PH);
    for (let i = 0; i < PW * PH; i++) rawA[i] = td[i * 4 + 3] / 255.0;
    const smoothH = fastBlur(rawA, PW, PH, 3, 3);
    for (let i = 0; i < PW * PH; i++) {
      smoothH[i] = Math.min(1.0, Math.pow(smoothH[i], 0.72));
    }

    // Warp heightmap into output photo space (only inside bounding box)
    const hmWarped = new Float32Array(SW * SH);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const denom = Hinv[6] * x + Hinv[7] * y + Hinv[8];
        const u = (Hinv[0] * x + Hinv[1] * y + Hinv[2]) / denom;
        const v = (Hinv[3] * x + Hinv[4] * y + Hinv[5]) / denom;
        if (u >= 0 && u <= PW - 1 && v >= 0 && v <= PH - 1) {
          const ed = Math.min(Math.min(u, PW - 1 - u), Math.min(v, PH - 1 - v));
          const pa = Math.max(0, Math.min(1, (ed - 4) / 14));
          hmWarped[y * SW + x] = sampleBilinear(smoothH, PW, PH, u, v) * pa;
        }
      }
    }

    // Studio-matched directional raking light & physical bas-relief shading
    const isBlack = matKey === 'black_jade';
    const isWood = matKey === 'lightning_wood';
    const rStr = isWood ? 5.6 : isBlack ? 5.2 : 4.8;
    const Lx = family === 'black_family' ? -0.68 : -0.62;
    const Ly = family === 'black_family' ? -0.45 : -0.58;
    const Lz = family === 'black_family' ? 0.58 : 0.53;
    const hLen = Math.hypot(Lx, Ly, Lz + 1);
    const Hx = Lx / hLen, Hy = Ly / hLen, Hz = (Lz + 1) / hLen;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const idx = y * SW + x;
        const hVal = hmWarped[idx];
        const hSh = hmWarped[Math.max(0, y - 3) * SW + Math.max(0, x - 3)];
        const castShadow = Math.max(0, hSh - hVal);
        if (hVal < 0.005 && castShadow < 0.005) continue;

        const gx = (hmWarped[idx + 1] - hmWarped[idx - 1]) * 0.5;
        const gy = (hmWarped[idx + SW] - hmWarped[idx - SW]) * 0.5;
        let nx = -gx * rStr;
        let ny = -gy * rStr;
        let nz = 1.0;
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= inv; ny *= inv; nz *= inv;

        const diffDelta = Math.max(0, nx * Lx + ny * Ly + nz * Lz) - Lz;
        const ndoth = Math.max(0, nx * Hx + ny * Hy + nz * Hz);
        const pIdx = idx * 4;
        let r = px[pIdx], g = px[pIdx + 1], b = px[pIdx + 2];

        if (isWood) {
          const spec = Math.max(0, Math.pow(ndoth, 18) * (hVal > 0.08 ? 1 : 0) - Math.pow(Hz, 18) * 0.45);
          const topP = Math.max(0, (hVal - 0.35) / 0.65);
          r += topP * 24 + diffDelta * 90 + spec * 72;
          g += topP * 14 + diffDelta * 55 + spec * 48;
          b += topP * 8 + diffDelta * 33 + spec * 30;
          const sf = 1 - castShadow * 0.56;
          r *= sf; g *= sf; b *= sf;
        } else if (isBlack) {
          const spec = Math.max(0, Math.pow(ndoth, 24) * (hVal > 0.08 ? 1 : 0) - Math.pow(Hz, 24) * 0.4);
          const topP = Math.max(0, (hVal - 0.5) / 0.5);
          const tf = 1 - 0.14 * topP;
          r = r * tf + diffDelta * 86 + spec * 98;
          g = g * tf + diffDelta * 92 + spec * 104;
          b = b * tf + diffDelta * 90 + spec * 101;
          const sf = 1 - castShadow * 0.54;
          r *= sf; g *= sf; b *= sf;
        } else {
          // Duck-egg, White Jade, Yellow Jade, Warm-Red Jade
          const spec = Math.max(0, Math.pow(ndoth, 18) * (hVal > 0.08 ? 1 : 0) - Math.pow(Hz, 18) * 0.5);
          const topP = Math.max(0, (hVal - 0.42) / 0.58);
          r += topP * 11 + diffDelta * 66 + spec * 54 - castShadow * 48;
          g += topP * 12 + diffDelta * 68 + spec * 56 - castShadow * 48;
          b += topP * 10 + diffDelta * 62 + spec * 50 - castShadow * 44;
        }

        px[pIdx] = Math.max(0, Math.min(255, r));
        px[pIdx + 1] = Math.max(0, Math.min(255, g));
        px[pIdx + 2] = Math.max(0, Math.min(255, b));
      }
    }
  } else {
    // BACK SIDE: Exact 1200x2160 engraving artwork warped with Homography + crisp studio intaglio shading
    const { canvas: backCan } = await buildBackEngravingCanvas(opts.jiazi, opts.beidou, false);
    const PW = backCan.width;
    const PH = backCan.height;
    const bd = backCan.getContext('2d')!.getImageData(0, 0, PW, PH).data;
    const backArt = new Float32Array(PW * PH);
    for (let i = 0; i < PW * PH; i++) backArt[i] = bd[i * 4] / 255.0;

    const Hinv = solveHomography3x3([[0, 0], [PW - 1, 0], [PW - 1, PH - 1], [0, PH - 1]], quadDst);
    const grooveMap = new Float32Array(SW * SH);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const denom = Hinv[6] * x + Hinv[7] * y + Hinv[8];
        const u = (Hinv[0] * x + Hinv[1] * y + Hinv[2]) / denom;
        const v = (Hinv[3] * x + Hinv[4] * y + Hinv[5]) / denom;
        if (u >= 0 && u <= PW - 1 && v >= 0 && v <= PH - 1) {
          const ed = Math.min(Math.min(u, PW - 1 - u), Math.min(v, PH - 1 - v));
          const pa = Math.max(0, Math.min(1, (ed - 6) / 18));
          grooveMap[y * SW + x] = sampleBilinear(backArt, PW, PH, u, v) * pa;
        }
      }
    }

    const isBlack = matKey === 'black_jade';
    const isWood = matKey === 'lightning_wood';
    const Lx = family === 'black_family' ? -0.65 : -0.62;
    const Ly = family === 'black_family' ? -0.50 : -0.58;
    const Lz = family === 'black_family' ? 0.57 : 0.53;

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const idx = y * SW + x;
        const gVal = grooveMap[idx];
        const gx = -(grooveMap[idx + 1] - grooveMap[idx - 1]) * 0.5;
        const gy = -(grooveMap[idx + SW] - grooveMap[idx - SW]) * 0.5;
        if (gVal < 0.005 && Math.abs(gx) < 0.005 && Math.abs(gy) < 0.005) continue;

        let nx = -gx * 4.0, ny = -gy * 4.0, nz = 1.0;
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= inv; ny *= inv; nz *= inv;
        const diffDelta = Math.max(0, nx * Lx + ny * Ly + nz * Lz) - Lz;

        const pIdx = idx * 4;
        let r = px[pIdx], g = px[pIdx + 1], b = px[pIdx + 2];

        if (isWood) {
          const gmix = Math.min(0.80, gVal * 0.74);
          let tr = 188, tg = 138, tb = 86;
          if (opts.woodGrooveStyle === 'cinnabar') {
            tr = 186; tg = 72; tb = 54;
          } else if (opts.woodGrooveStyle === 'raw_wood') {
            tr = 132; tg = 82; tb = 52;
          }
          r = r * (1 - gmix) + tr * gmix + diffDelta * 62;
          g = g * (1 - gmix) + tg * gmix + diffDelta * 44;
          b = b * (1 - gmix) + tb * gmix + diffDelta * 28;
        } else if (isBlack) {
          const gmix = Math.min(0.80, gVal * 0.74);
          r = r * (1 - gmix) + 164 * gmix + diffDelta * 64;
          g = g * (1 - gmix) + 174 * gmix + diffDelta * 68;
          b = b * (1 - gmix) + 171 * gmix + diffDelta * 66;
        } else {
          const darkAmt = matKey === 'white_jade' ? 44 : 38;
          r = r - gVal * darkAmt + diffDelta * 68;
          g = g - gVal * darkAmt + diffDelta * 70;
          b = b - gVal * (darkAmt - 3) + diffDelta * 64;
        }

        px[pIdx] = Math.max(0, Math.min(255, r));
        px[pIdx + 1] = Math.max(0, Math.min(255, g));
        px[pIdx + 2] = Math.max(0, Math.min(255, b));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

// ==============================================================================
// Real-Time 3D PBR Plaque Renderer (Photorealistic Studio Mode + 4 Custom Headpieces)
// ==============================================================================
export async function renderPlaqueToCanvas(
  targetCanvas: HTMLCanvasElement,
  opts: RenderOptions
): Promise<void> {
  if (opts.headpieceId === 'T01_cloud') {
    await renderPhotorealisticStudioPlaque(targetCanvas, opts);
    return;
  }

  targetCanvas.width = CW;
  targetCanvas.height = CH;
  const ctx = targetCanvas.getContext('2d')!;

  const headSpec = HEADPIECES.find((h) => h.id === opts.headpieceId) ?? HEADPIECES[0];
  const cordSpec = CORD_COLORS.find((c) => c.id === opts.cordId) ?? CORD_COLORS[0];
  const beadSpec = BEAD_COLORS.find((b) => b.id === opts.beadId) ?? BEAD_COLORS[0];

  // Load headpiece encoded RGBA map (R=3D height, G=inner mask, B=headpiece zone, A=silhouette alpha)
  const headImg = await loadImage(headSpec.assetPath);
  const tmpHead = document.createElement('canvas');
  tmpHead.width = CW;
  tmpHead.height = CH;
  const thCtx = tmpHead.getContext('2d')!;
  thCtx.drawImage(headImg, 0, 0, CW, CH);
  const headPixels = thCtx.getImageData(0, 0, CW, CH).data;

  const n = CW * CH;
  const baseHeight = new Float32Array(n);
  const innerMask = new Float32Array(n);
  const silAlpha = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    baseHeight[i] = headPixels[i * 4] / 255.0;
    innerMask[i] = headPixels[i * 4 + 1] / 255.0;
    silAlpha[i] = headPixels[i * 4 + 3] / 255.0;
  }

  // Prepare carving height overlay (Front = positive raised relief; Back = fine negative intaglio groove)
  const innerTop = headSpec.innerTop;
  const innerW = INNER_R - INNER_L;
  const innerH = INNER_B - innerTop;
  const reliefLayer = new Float32Array(n);

  if (opts.side === 'front') {
    const tImg = await loadImage(opts.jiazi.talismanPath);
    const tCan = document.createElement('canvas');
    tCan.width = CW;
    tCan.height = CH;
    const tCtx = tCan.getContext('2d')!;
    // Strict ~3mm tight even margins (~6.5% horizontal, ~3.8% vertical of inner panel)
    const padX = Math.round(innerW * 0.065);
    const padY = Math.round(innerH * 0.038);
    tCtx.drawImage(tImg, INNER_L + padX, innerTop + padY, innerW - 2 * padX, innerH - 2 * padY);
    const td = tCtx.getImageData(0, 0, CW, CH).data;
    const rawT = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      rawT[i] = (td[i * 4 + 3] / 255.0) * innerMask[i];
    }
    const smoothT = fastBlur(rawT, CW, CH, 2, 2);
    for (let i = 0; i < n; i++) {
      reliefLayer[i] = Math.min(1.0, Math.pow(smoothT[i], 0.78));
    }
  } else {
    const { canvas: backCan } = await buildBackEngravingCanvas(opts.jiazi, opts.beidou, false);
    const bCan = document.createElement('canvas');
    bCan.width = CW;
    bCan.height = CH;
    const bCtx = bCan.getContext('2d')!;
    bCtx.drawImage(backCan, INNER_L + 4, innerTop + 4, innerW - 8, innerH - 8);
    const bd = bCtx.getImageData(0, 0, CW, CH).data;
    for (let i = 0; i < n; i++) {
      reliefLayer[i] = (bd[i * 4] / 255.0) * innerMask[i];
    }
  }

  // Combine plaque 3D height + carving height
  // For BACK side, smooth the inner panel to gently convex polished face (remove recessed step)
  const totalHeight = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let hVal = baseHeight[i];
    if (opts.side === 'back') {
      // Gently convex smooth back panel (no deep front recess)
      hVal = hVal + innerMask[i] * 0.30 - reliefLayer[i] * 0.14;
    } else {
      // Front: raised talisman bas-relief rising cleanly from recessed matte inner panel
      hVal = hVal + reliefLayer[i] * 0.28;
    }
    totalHeight[i] = hVal;
  }

  // Soft studio surface background (warm museum linen/stone backdrop)
  const isDarkPlaque = opts.medium === 'lightning_wood' || opts.jadeMaterialId === 'black_jade';
  const bgTop = isDarkPlaque ? [232, 227, 217] : [48, 45, 42];
  const bgBot = isDarkPlaque ? [210, 203, 191] : [30, 28, 26];

  // Drop shadow of the entire plaque on studio surface (shifted down-right)
  const shadowMask = fastBlur(silAlpha, CW, CH, 14, 14);

  // Material texture fields
  const woodGrain =
    opts.medium === 'lightning_wood'
      ? getLightningWoodGrain(opts.side === 'front' ? 1979 + opts.jiazi.index : 2027 + opts.jiazi.index)
      : null;
  const jadeSpec = getJadeMaterial(opts.jadeMaterialId);

  // Directional studio raking light from upper-left
  const Lx = -0.60, Ly = -0.52, Lz = 0.61;
  const Hx = -0.35, Hy = -0.30, Hz = 0.89; // Half-vector with V=(0,0,1)

  const outImg = ctx.createImageData(CW, CH);
  const out = outImg.data;
  const normalScale = opts.medium === 'lightning_wood' ? 10.5 : 9.6;

  for (let y = 0; y < CH; y++) {
    const tBg = y / CH;
    const bgR0 = bgTop[0] + tBg * (bgBot[0] - bgTop[0]);
    const bgG0 = bgTop[1] + tBg * (bgBot[1] - bgTop[1]);
    const bgB0 = bgTop[2] + tBg * (bgBot[2] - bgTop[2]);

    const yPrev = Math.max(0, y - 1);
    const yNext = Math.min(CH - 1, y + 1);

    for (let x = 0; x < CW; x++) {
      const idx = y * CW + x;
      const alpha = silAlpha[idx];

      // Subtle woven linen grain on background + plaque drop shadow
      const weave = ((x ^ y) & 3) === 0 ? 2.5 : -1.2;
      const shIdx = Math.max(0, y - 16) * CW + Math.max(0, x - 14);
      const sh = shadowMask[shIdx] * (isDarkPlaque ? 0.34 : 0.52);
      const bgR = (bgR0 + weave) * (1 - sh);
      const bgG = (bgG0 + weave) * (1 - sh);
      const bgB = (bgB0 + weave) * (1 - sh);

      if (alpha < 0.004) {
        out[idx * 4] = Math.max(0, Math.min(255, bgR));
        out[idx * 4 + 1] = Math.max(0, Math.min(255, bgG));
        out[idx * 4 + 2] = Math.max(0, Math.min(255, bgB));
        out[idx * 4 + 3] = 255;
        continue;
      }

      const xPrev = Math.max(0, x - 1);
      const xNext = Math.min(CW - 1, x + 1);
      const gx = (totalHeight[y * CW + xNext] - totalHeight[y * CW + xPrev]) * 0.5;
      const gy = (totalHeight[yNext * CW + x] - totalHeight[yPrev * CW + x]) * 0.5;

      let nx = -gx * normalScale;
      let ny = -gy * normalScale;
      let nz = 1.0;
      const invLen = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen; ny *= invLen; nz *= invLen;

      const ndotl = Math.max(0.0, nx * Lx + ny * Ly + nz * Lz);
      const ndoth = Math.max(0.0, nx * Hx + ny * Hy + nz * Hz);

      // Gentle directional cast shadow for raised front talisman strokes
      let strokeShadow = 0;
      if (opts.side === 'front' && innerMask[idx] > 0.1) {
        const sOff = Math.max(0, y - 3) * CW + Math.max(0, x - 4);
        strokeShadow = Math.max(0, reliefLayer[sOff] - reliefLayer[idx]);
      }

      let pr = 0, pg = 0, pb = 0;

      if (opts.medium === 'lightning_wood' && woodGrain) {
        // Subtle natural lighting gradient across plaque (upper-left brighter)
        const envLight = 0.66 + 0.56 * ndotl - 0.14 * (x / CW) - 0.10 * (y / CH);
        const matteFloor = opts.side === 'front' ? innerMask[idx] * (1 - reliefLayer[idx]) * 0.12 : 0;
        const [wr, wg, wb] = lightningWoodLUT((envLight - matteFloor) * (0.64 + 0.58 * woodGrain[idx]));
        pr = wr; pg = wg; pb = wb;

        // Hand-rubbed warm amber patina on raised front strokes & carved headpiece
        const spec = Math.pow(ndoth, 18) * (0.38 + 0.45 * reliefLayer[idx]);
        pr += spec * 88 + (opts.side === 'front' ? reliefLayer[idx] * 22 : 0);
        pg += spec * 58 + (opts.side === 'front' ? reliefLayer[idx] * 13 : 0);
        pb += spec * 36 + (opts.side === 'front' ? reliefLayer[idx] * 8 : 0);

        if (opts.side === 'front' && strokeShadow > 0.01) {
          const f = 1 - strokeShadow * 0.54;
          pr *= f; pg *= f; pb *= f;
        }
        if (opts.side === 'back' && reliefLayer[idx] > 0.02) {
          const g = Math.min(0.82, reliefLayer[idx] * 0.78);
          let gr = 192, gg = 142, gb = 86; // antique_gold
          if (opts.woodGrooveStyle === 'cinnabar') {
            gr = 186; gg = 72; gb = 54;
          } else if (opts.woodGrooveStyle === 'raw_wood') {
            gr = 136; gg = 84; gb = 52;
          }
          pr = pr * (1 - g) + gr * g;
          pg = pg * (1 - g) + gg * g;
          pb = pb * (1 - g) + gb * g;
        }
      } else {
        // Authentic Hetian Jade shading with soft waxy subsurface glow + bright-stroke matte-ground contrast
        const envFactor = 0.42 + 0.72 * ndotl - 0.10 * (x / CW) - 0.08 * (y / CH);
        const tShade = Math.max(0, Math.min(1.25, envFactor));
        if (tShade < 0.75) {
          const f = tShade / 0.75;
          pr = jadeSpec.darkRgb[0] + f * (jadeSpec.baseRgb[0] - jadeSpec.darkRgb[0]);
          pg = jadeSpec.darkRgb[1] + f * (jadeSpec.baseRgb[1] - jadeSpec.darkRgb[1]);
          pb = jadeSpec.darkRgb[2] + f * (jadeSpec.baseRgb[2] - jadeSpec.darkRgb[2]);
        } else {
          const f = (tShade - 0.75) / 0.50;
          pr = jadeSpec.baseRgb[0] + f * (jadeSpec.highlightRgb[0] - jadeSpec.baseRgb[0]);
          pg = jadeSpec.baseRgb[1] + f * (jadeSpec.highlightRgb[1] - jadeSpec.baseRgb[1]);
          pb = jadeSpec.baseRgb[2] + f * (jadeSpec.highlightRgb[2] - jadeSpec.baseRgb[2]);
        }

        // Subtle natural jade cottony cloud variation
        const cloud = Math.sin(x * 0.021 + y * 0.013) * Math.cos(x * 0.011 - y * 0.019) * 4.5;
        pr += cloud; pg += cloud; pb += cloud;

        // "亮字哑地" contrast on front
        if (opts.side === 'front') {
          const isMatteFloor = innerMask[idx] * (1 - reliefLayer[idx]);
          pr -= isMatteFloor * 7;
          pg -= isMatteFloor * 7;
          pb -= isMatteFloor * 7;
          const spec = Math.pow(ndoth, jadeSpec.specPower) * jadeSpec.specIntensity * (0.45 + 0.65 * reliefLayer[idx]);
          pr += spec * 82;
          pg += spec * 84;
          pb += spec * 80;
          if (strokeShadow > 0.01) {
            const sAmt = opts.jadeMaterialId === 'black_jade' ? 0.52 : 0.28;
            pr *= 1 - strokeShadow * sAmt;
            pg *= 1 - strokeShadow * sAmt;
            pb *= 1 - strokeShadow * sAmt;
          }
        } else {
          const spec = Math.pow(ndoth, jadeSpec.specPower) * jadeSpec.specIntensity * 0.45;
          pr += spec * 72;
          pg += spec * 74;
          pb += spec * 70;
          if (reliefLayer[idx] > 0.02) {
            const g = Math.min(0.80, reliefLayer[idx] * (jadeSpec.grooveMode === 'light' ? 0.76 : 0.64));
            pr = pr * (1 - g) + jadeSpec.grooveRgb[0] * g;
            pg = pg * (1 - g) + jadeSpec.grooveRgb[1] * g;
            pb = pb * (1 - g) + jadeSpec.grooveRgb[2] * g;
          }
        }
      }

      // Blend plaque smoothly over studio background
      out[idx * 4] = Math.max(0, Math.min(255, bgR * (1 - alpha) + pr * alpha));
      out[idx * 4 + 1] = Math.max(0, Math.min(255, bgG * (1 - alpha) + pg * alpha));
      out[idx * 4 + 2] = Math.max(0, Math.min(255, bgB * (1 - alpha) + pb * alpha));
      out[idx * 4 + 3] = 255;
    }
  }

  ctx.putImageData(outImg, 0, 0);

  // Draw realistic braided silk cord + jade barrel bead at the top!
  drawCordAndBead(ctx, headSpec.cordY, headSpec.beadY, cordSpec.rgb, beadSpec.rgb);
}

function drawCordAndBead(
  ctx: CanvasRenderingContext2D,
  cordY: number,
  beadY: number,
  cordRgb: [number, number, number],
  beadRgb: [number, number, number]
) {
  const cx = CW / 2;
  const [cr, cg, cb] = cordRgb;
  const darkCord = `rgb(${Math.round(cr * 0.55)}, ${Math.round(cg * 0.55)}, ${Math.round(cb * 0.55)})`;
  const mainCord = `rgb(${cr}, ${cg}, ${cb})`;
  const hiCord = `rgb(${Math.min(255, cr + 38)}, ${Math.min(255, cg + 32)}, ${Math.min(255, cb + 28)})`;

  // Upper sweeping braided necklace loops exiting top edge
  ctx.save();
  ctx.lineCap = 'round';
  for (const offsetX of [-10, 10]) {
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(cx + offsetX + 4, beadY - 24);
    ctx.quadraticCurveTo(cx + offsetX * 6, 30, cx + offsetX * 14, -20);
    ctx.stroke();

    ctx.strokeStyle = darkCord;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(cx + offsetX, beadY - 24);
    ctx.quadraticCurveTo(cx + offsetX * 6, 30, cx + offsetX * 14, -20);
    ctx.stroke();

    ctx.strokeStyle = mainCord;
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.strokeStyle = hiCord;
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Vertical cord loop passing through headpiece eyelet
  for (const dx of [-7, 7]) {
    ctx.strokeStyle = darkCord;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx + dx, beadY + 28);
    ctx.lineTo(cx + dx * 0.85, cordY + 12);
    ctx.stroke();

    ctx.strokeStyle = mainCord;
    ctx.lineWidth = 6.5;
    ctx.stroke();
  }

  // Small wrapped knot just beneath the barrel bead
  const knotY = beadY + 34;
  ctx.fillStyle = darkCord;
  ctx.beginPath();
  ctx.roundRect(cx - 17, knotY - 8, 34, 18, 8);
  ctx.fill();
  ctx.fillStyle = mainCord;
  ctx.beginPath();
  ctx.roundRect(cx - 15, knotY - 6, 30, 12, 6);
  ctx.fill();

  // Translucent 3D polished barrel bead (玉勒子 / 南红珠)
  const bw = 54;
  const bh = 58;
  const bx = cx - bw / 2;
  const by = beadY - bh / 2;

  // Bead drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.roundRect(bx + 6, by + 8, bw, bh, 22);
  ctx.fill();

  const grad = ctx.createRadialGradient(cx - 12, beadY - 12, 4, cx, beadY, 44);
  grad.addColorStop(0, `rgb(${Math.min(255, beadRgb[0] + 55)}, ${Math.min(255, beadRgb[1] + 55)}, ${Math.min(255, beadRgb[2] + 50)})`);
  grad.addColorStop(0.55, `rgb(${beadRgb[0]}, ${beadRgb[1]}, ${beadRgb[2]})`);
  grad.addColorStop(1, `rgb(${Math.round(beadRgb[0] * 0.55)}, ${Math.round(beadRgb[1] * 0.55)}, ${Math.round(beadRgb[2] * 0.55)})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 22);
  ctx.fill();

  // Subtle specular highlight dot on bead
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx - 11, beadY - 13, 8, 12, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
