import { CNFNotation } from "./cnf";
import { PSS, PSSNotation } from "./pss";
import { OrdinalMap, TreeCursor } from "./computation-tree";
import { Real } from "./real";
import { Ordinal, OrdinalNotation } from "./ordinal";

// ─── DOM ─────────────────────────────────────────────────────

const $ = (id: string) => document.getElementById(id)!;
const canvas = $("c") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
const tooltip = $("tooltip") as HTMLDivElement;
const info = $("info") as HTMLDivElement;
const searchInput = $("search") as HTMLInputElement;
const inLeft = $("in-left") as HTMLInputElement;
const inRight = $("in-right") as HTMLInputElement;
const lblLeft = $("lbl-left") as HTMLSpanElement;
const lblRight = $("lbl-right") as HTMLSpanElement;

// ─── State ───────────────────────────────────────────────────

let viewLeft  = Real.fromHex("0", 8);
let viewRight = Real.fromHex("3", 8);
let notation: OrdinalNotation = new PSSNotation();
let ordMap = new OrdinalMap<Ordinal>(notation);
let cursor = new TreeCursor<Ordinal>(ordMap);

let dpr = window.devicePixelRatio || 1;
let W: number, H: number;

function resize() {
  dpr = window.devicePixelRatio || 1;
  W = canvas.clientWidth;
  H = canvas.clientHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render();
}
window.addEventListener("resize", resize);

// ─── Coordinate transforms (Real ↔ pixel) ───────────────────

function realToX(r: Real): number {
  return Real.decimate(viewLeft, viewRight, r) * W;
}
function xToReal(x: number): Real {
  return Real.interpolate(viewLeft, viewRight, x / W);
}

// ─── log2(span) via computeDiff — stable reference ──────────

function getLog2span(): number {
  const [m, k] = Real.computeDiff(viewLeft, viewRight);
  if (m <= 0) return -100;
  return k - Math.log2(m);
}

// ─── Target depth from zoom level ───────────────────────────

function targetK(): number {
  const [m, k] = Real.computeDiff(viewLeft, viewRight);
  if (m <= 0) return 4;
  const tK = k - Math.log2(3 * m / W);
  const clamped = Math.min(Math.max(Math.ceil(tK), 4), 256);
  return (clamped + 3) & ~3;
}

// ─── Height: h = clamp(c * exp(κ * (log2span - depth))) ────

const KAPPA = Math.LN2 * 0.45;
const MAX_H_FRAC = 0.62;
const MIN_H_FRAC = 0.015;

function tickHeight(l2s: number, depth: number): number {
  const maxH = H * MAX_H_FRAC;
  const minH = H * MIN_H_FRAC;
  const h = maxH * Math.exp(KAPPA * (l2s - depth));
  return Math.max(minH, Math.min(maxH, h));
}

// ─── Color: interpolated from normalized height ─────────────

const STOPS: [number, number, number][] = [
  [0x1e, 0x1e, 0x2a], // 0.0  near-invisible
  [0x3d, 0x3d, 0x56], // 0.1  muted slate
  [0x5b, 0x6a, 0x8a], // 0.25 steel blue
  [0x6e, 0x9e, 0xc5], // 0.5  sky
  [0xe8, 0xb4, 0x6e], // 0.75 warm gold
  [0xf0, 0x82, 0x50], // 1.0  amber
];

function lerpColor(t: number): string {
  t = Math.max(0, Math.min(1, t));
  const n = STOPS.length - 1;
  const i = Math.min(Math.floor(t * n), n - 1);
  const f = t * n - i;
  const a = STOPS[i], b = STOPS[i + 1];
  const r = Math.round(a[0] + (b[0] - a[0]) * f);
  const g = Math.round(a[1] + (b[1] - a[1]) * f);
  const bl = Math.round(a[2] + (b[2] - a[2]) * f);
  return `rgb(${r},${g},${bl})`;
}

// ─── Tick data ───────────────────────────────────────────────

interface Tick {
  x: number;
  label: string | null;       // null = not yet computed (lazy)
  ordinal: Ordinal | null;    // reference for lazy toString via cursor cache
  depth: number;
  h: number;
  color: string;
}

/** Resolve a tick's label on demand, using the cursor's toString cache. */
function getLabel(t: Tick): string {
  if (t.label !== null) return t.label;
  if (!t.ordinal) return "";
  t.label = cursor.cachedToString(t.ordinal);
  return t.label;
}

let lastTicks: Tick[] = [];
let lastAxisY = 0;

function gatherTicks(): Tick[] {
  const tK = targetK();
  const l2s = getLog2span();
  const maxH = H * MAX_H_FRAC;
  const minH = H * MIN_H_FRAC;
  const ticks: Tick[] = [];
  const loF = viewLeft.toFloat();
  const hiF = viewRight.toFloat();
  const lo = Math.max(0, Math.floor(loF));
  const hi = Math.ceil(hiF) + 1;

  function push(x: number, ordinal: Ordinal | null, depth: number, fixedLabel?: string) {
    const h = tickHeight(l2s, depth);
    const t = (h - minH) / (maxH - minH);
    ticks.push({ x, label: fixedLabel ?? null, ordinal, depth, h, color: lerpColor(t) });
  }

  // Integer boundary ticks (depth 0, not part of any tree's entries)
  for (let i = lo; i <= hi; i++) {
    const tree = ordMap.getTree(i);
    if (!tree) break;
    if (i >= 0) {
      const r = Real.integer(i, 8);
      const x = realToX(r);
      if (x >= -80 && x <= W + 80) {
        if (i === 0) push(x, null, 0, "0");
        else push(x, tree.ordinals[0], 0);
      }
    }
  }

  // Incremental tree query via cursor: returns all nodes from leaves to roots
  const nodes = cursor.update(viewLeft, viewRight, tK);
  for (const node of nodes) {
    for (const e of node.entries()) {
      const x = realToX(e.real);
      if (x >= -80 && x <= W + 80)
        push(x, e.ordinal, e.real.bitDepth());
    }
  }

  return ticks;
}

// ─── Render ──────────────────────────────────────────────────

const BG    = "#0a0b10";
const AXIS  = "#252535";
const GRID  = "#12121c";
const LABEL = "#d8d0c0";
const LDIM  = "#7a7a8a";
const HI    = "#f0c860";

let highlightReal: Real | null = null;
let hoveredTick: { x: number; depth: number } | null = null;

function isHovered(t: Tick): boolean {
  return hoveredTick !== null && Math.abs(t.x - hoveredTick.x) < 0.5 && t.depth === hoveredTick.depth;
}

function render() {
  const t0 = performance.now();
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  const axisY = H * 0.78;
  lastAxisY = axisY;
  const maxH = H * MAX_H_FRAC;

  // Grid
  const loF = viewLeft.toFloat();
  const hiF = viewRight.toFloat();
  ctx.strokeStyle = GRID;
  ctx.lineWidth = 1;
  for (let i = Math.max(0, Math.floor(loF)); i <= Math.ceil(hiF); i++) {
    const x = realToX(Real.integer(i, 8));
    if (x < 0 || x > W) continue;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
  }

  // Axis
  ctx.strokeStyle = AXIS;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, axisY); ctx.lineTo(W, axisY); ctx.stroke();

  // Ticks
  const ticks = gatherTicks();
  lastTicks = ticks;

  for (const t of ticks) {
    const lit = isHovered(t);
    ctx.strokeStyle = lit ? "#ffffff" : t.color;
    ctx.lineWidth = lit ? 3.5 : t.h >= maxH * 0.5 ? 1.8 : 1;
    ctx.globalAlpha = lit ? 1 : Math.max(0.12, Math.min(1, t.h / (maxH * 0.25)));
    ctx.beginPath(); ctx.moveTo(t.x, axisY); ctx.lineTo(t.x, axisY - t.h); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Search highlight
  if (highlightReal !== null) {
    const hx = realToX(highlightReal);
    ctx.save();
    ctx.strokeStyle = HI; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(hx, 0); ctx.lineTo(hx, H); ctx.stroke();
    ctx.restore();
  }

  // Labels: h >= maxH/2 only
  const half = maxH * 0.5;
  const labelSlots: number[] = [];
  const cands = ticks.filter(t => t.h >= half);
  cands.sort((a, b) => b.h - a.h);

  ctx.textBaseline = "bottom";
  ctx.textAlign = "center";

  for (const t of cands) {
    const lbl = getLabel(t);
    const fs = t.h >= maxH * 0.85 ? 13 : t.h >= maxH * 0.65 ? 11 : 10;
    const estW = lbl.length * fs * 0.52 + 12;
    if (labelSlots.some(sx => Math.abs(sx - t.x) < estW * 0.55)) continue;
    labelSlots.push(t.x);
    ctx.font = `${t.h >= maxH * 0.85 ? "600" : "400"} ${fs}px 'JetBrains Mono','Fira Code',monospace`;
    ctx.fillStyle = t.h >= maxH * 0.65 ? LABEL : LDIM;
    ctx.fillText(lbl, t.x, axisY - t.h - 3);
  }

  // Axis numbers
  ctx.font = "10px 'JetBrains Mono',monospace";
  ctx.fillStyle = "#3a4050"; ctx.textBaseline = "top";
  for (let i = Math.max(0, Math.floor(loF)); i <= Math.ceil(hiF); i++) {
    const x = realToX(Real.integer(i, 8));
    if (x > 10 && x < W - 10) ctx.fillText(String(i), x, axisY + 6);
  }

  const dt = performance.now() - t0;
  info.textContent = `${ticks.length} ticks · log₂Δ=${getLog2span().toFixed(1)} · ${dt.toFixed(1)}ms`;

  // Range display
  if (document.activeElement !== inLeft) inLeft.value = viewLeft.toHex();
  if (document.activeElement !== inRight) inRight.value = viewRight.toHex();
  const tK2 = Math.min(targetK() + 8, 256);
  const oL = ordMap.lookup(viewLeft, tK2);
  const oR = ordMap.lookup(viewRight, tK2);
  lblLeft.textContent = oL.exact ? oL.exact.toString()
    : oL.lower && oL.upper ? `(${oL.lower}, ${oL.upper})` : "";
  lblRight.textContent = oR.exact ? oR.exact.toString()
    : oR.lower && oR.upper ? `(${oR.lower}, ${oR.upper})` : "";
}

// ─── Hover: snap to nearest tick with h >= maxH/8 ────────────

function updateHover(cx: number, cy: number) {
  const rect = canvas.getBoundingClientRect();
  const mx = cx - rect.left;
  const my = cy - rect.top;

  if (mx < 0 || mx > W || my < 0 || my > H || lastTicks.length === 0) {
    if (hoveredTick) { hoveredTick = null; render(); }
    tooltip.style.display = "none";
    return;
  }

  const thresh = H * MAX_H_FRAC / 8;

  let best: Tick | null = null;
  let bestD = Infinity;
  for (const t of lastTicks) {
    if (t.h < thresh) continue;
    const d = Math.abs(t.x - mx);
    if (d < bestD) { bestD = d; best = t; }
  }

  if (best && bestD < 60) {
    const changed = !hoveredTick || Math.abs(best.x - hoveredTick.x) > 0.5 || best.depth !== hoveredTick.depth;
    if (changed) {
      hoveredTick = { x: best.x, depth: best.depth };
      render();
    }
    tooltip.innerHTML = `<b>${getLabel(best)}</b>`;
    tooltip.style.display = "block";
    tooltip.style.left = `${cx + 14}px`;
    tooltip.style.top = `${cy - 30}px`;
  } else {
    if (hoveredTick) { hoveredTick = null; render(); }
    tooltip.style.display = "none";
  }
}

// ─── Pan ─────────────────────────────────────────────────────

let dragging = false;
let dragX0 = 0;
let dragVL: Real, dragVR: Real;

canvas.addEventListener("mousedown", (e) => {
  dragging = true; dragX0 = e.clientX;
  dragVL = viewLeft; dragVR = viewRight;
  canvas.style.cursor = "grabbing";
});

window.addEventListener("mousemove", (e) => {
  if (dragging) {
    const f = -(e.clientX - dragX0) / W;
    viewLeft  = Real.interpolate(dragVL, dragVR, f);
    viewRight = Real.interpolate(dragVL, dragVR, 1 + f);
    if (viewLeft.integral < 0) {
      const span = viewRight.toFloat() - viewLeft.toFloat();
      viewLeft = Real.integer(0, 8); viewRight = Real.fromFloat(span, 8);
    }
    render();
  }
  updateHover(e.clientX, e.clientY);
});

window.addEventListener("mouseup", () => { dragging = false; canvas.style.cursor = "crosshair"; });

// ─── Zoom ────────────────────────────────────────────────────

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const pivot = xToReal(e.clientX - rect.left);
  const f = e.deltaY > 0 ? 1.18 : 1 / 1.18;
  const nL = Real.interpolate(pivot, viewLeft, f);
  const nR = Real.interpolate(pivot, viewRight, f);
  if (nR.compare(nL) <= 0) return;
  viewLeft = nL; viewRight = nR;
  if (viewLeft.integral < 0) {
    const span = viewRight.toFloat() - viewLeft.toFloat();
    viewLeft = Real.integer(0, 8); viewRight = Real.fromFloat(span, 8);
  }
  render();
}, { passive: false });

// ─── Keyboard ────────────────────────────────────────────────

window.addEventListener("keydown", (e) => {
  if (document.activeElement?.tagName === "INPUT") return;
  const oL = viewLeft, oR = viewRight;
  if (e.key === "ArrowLeft") {
    viewLeft = Real.interpolate(oL, oR, -0.1); viewRight = Real.interpolate(oL, oR, 0.9);
  } else if (e.key === "ArrowRight") {
    viewLeft = Real.interpolate(oL, oR, 0.1); viewRight = Real.interpolate(oL, oR, 1.1);
  } else if (e.key === "ArrowUp" || e.key === "=") {
    const m = xToReal(W/2); viewLeft = Real.interpolate(m, oL, 0.8); viewRight = Real.interpolate(m, oR, 0.8);
  } else if (e.key === "ArrowDown" || e.key === "-") {
    const m = xToReal(W/2); viewLeft = Real.interpolate(m, oL, 1.25); viewRight = Real.interpolate(m, oR, 1.25);
  } else if (e.key === "Home") {
    viewLeft = Real.fromHex("0", 8); viewRight = Real.fromHex("3", 8);
  } else return;
  render();
});

// ─── Notation toggle ─────────────────────────────────────────

function setNotation(name: string) {
  document.querySelectorAll(".tab").forEach(el => el.classList.remove("active"));
  $("btn-" + name).classList.add("active");
  notation = name === "cnf" ? new CNFNotation() : new PSSNotation();
  ordMap = new OrdinalMap<Ordinal>(notation);
  cursor = new TreeCursor<Ordinal>(ordMap);
  highlightReal = null; hoveredTick = null; render();
}
$("btn-cnf").addEventListener("click", () => setNotation("cnf"));
$("btn-pss").addEventListener("click", () => setNotation("pss"));

// ─── Search ──────────────────────────────────────────────────

$("search-go").addEventListener("click", doSearch);
searchInput.addEventListener("keydown", (e) => { if (e.key === "Enter") doSearch(); });

function doSearch() {
  const s = searchInput.value.trim();
  if (!s) return;
  try {
    const ord = notation.parse(s);
    const res = ordMap.reverseLookup(ord as any, 64);
    if (res && res.exact) {
      highlightReal = res.exact;
      const r = res.exact.toFloat();
      const span = viewRight.toFloat() - viewLeft.toFloat();
      const ns = Math.min(span, 1);
      viewLeft = Real.fromFloat(r - ns * 0.4, 8); viewRight = Real.fromFloat(r + ns * 0.6, 8);
    } else if (res) {
      const lo = res.lower.toFloat(), hi = res.upper.toFloat();
      highlightReal = Real.fromFloat((lo + hi) / 2, 8);
      viewLeft = Real.fromFloat(lo - 0.1, 8); viewRight = Real.fromFloat(hi + 0.1, 8);
    }
    render();
  } catch (e) { console.error("Parse error:", e); }
}

// ─── Touch (mobile pan / pinch-zoom / tap-tooltip) ──────────

let touchDragId: number | null = null;
let touchDragX0 = 0;
let touchDragVL: Real = viewLeft;
let touchDragVR: Real = viewRight;
let pinchDist0 = 0;
let pinchMidX0 = 0;
let pinchPivot: Real = viewLeft;
let pinchVL: Real = viewLeft;
let pinchVR: Real = viewRight;
let touchMoved = false;
let touchStartTime = 0;

canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  tooltip.style.display = "none";
  if (hoveredTick) { hoveredTick = null; }

  if (e.touches.length === 1) {
    // Single finger → pan
    touchDragId = e.touches[0].identifier;
    touchDragX0 = e.touches[0].clientX;
    touchDragVL = viewLeft;
    touchDragVR = viewRight;
    touchMoved = false;
    touchStartTime = performance.now();
  } else if (e.touches.length >= 2) {
    // Two fingers → pinch zoom
    touchDragId = null;
    const a = e.touches[0], b = e.touches[1];
    pinchDist0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const rect = canvas.getBoundingClientRect();
    pinchMidX0 = (a.clientX + b.clientX) / 2 - rect.left;
    pinchPivot = xToReal(pinchMidX0);
    pinchVL = viewLeft;
    pinchVR = viewRight;
    touchMoved = true;
  }
}, { passive: false });

canvas.addEventListener("touchmove", (e) => {
  e.preventDefault();

  if (e.touches.length >= 2) {
    // Pinch zoom + pan
    const a = e.touches[0], b = e.touches[1];
    const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (dist < 1) return;
    const scale = pinchDist0 / dist;

    // Scale view around pivot
    const sL = Real.interpolate(pinchPivot, pinchVL, scale);
    const sR = Real.interpolate(pinchPivot, pinchVR, scale);
    if (sR.compare(sL) <= 0) return;

    // Pan: compensate for midpoint shift
    const rect = canvas.getBoundingClientRect();
    const midX = (a.clientX + b.clientX) / 2 - rect.left;
    const panF = -(midX - pinchMidX0) / W;
    viewLeft = Real.interpolate(sL, sR, panF);
    viewRight = Real.interpolate(sL, sR, 1 + panF);
    if (viewLeft.integral < 0) {
      const span = viewRight.toFloat() - viewLeft.toFloat();
      viewLeft = Real.integer(0, 8); viewRight = Real.fromFloat(span, 8);
    }
    render();
  } else if (e.touches.length === 1 && touchDragId !== null) {
    // Single finger pan
    const dx = e.touches[0].clientX - touchDragX0;
    if (Math.abs(dx) > 3) touchMoved = true;
    const f = -dx / W;
    viewLeft = Real.interpolate(touchDragVL, touchDragVR, f);
    viewRight = Real.interpolate(touchDragVL, touchDragVR, 1 + f);
    if (viewLeft.integral < 0) {
      const span = viewRight.toFloat() - viewLeft.toFloat();
      viewLeft = Real.integer(0, 8); viewRight = Real.fromFloat(span, 8);
    }
    render();
  }
}, { passive: false });

canvas.addEventListener("touchend", (e) => {
  e.preventDefault();

  if (e.touches.length === 0) {
    // All fingers lifted — check for tap
    if (!touchMoved && performance.now() - touchStartTime < 300) {
      const t = e.changedTouches[0];
      updateHover(t.clientX, t.clientY);
    }
    touchDragId = null;
  } else if (e.touches.length === 1) {
    // Went from 2→1: restart as pan from current position
    touchDragId = e.touches[0].identifier;
    touchDragX0 = e.touches[0].clientX;
    touchDragVL = viewLeft;
    touchDragVR = viewRight;
    touchMoved = true;
  }
}, { passive: false });

canvas.addEventListener("touchcancel", () => {
  touchDragId = null;
  tooltip.style.display = "none";
});

// ─── Range input editing ─────────────────────────────────────

inLeft.addEventListener("change", () => {
  try { viewLeft = Real.fromHex(inLeft.value.trim(), 8); render(); } catch {}
});
inRight.addEventListener("change", () => {
  try { viewRight = Real.fromHex(inRight.value.trim(), 8); render(); } catch {}
});

// ─── Init ────────────────────────────────────────────────────

resize();
