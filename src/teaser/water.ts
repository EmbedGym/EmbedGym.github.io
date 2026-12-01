import type {Cell} from '../../vendor/velxio/demo/cells/cell';
import {setWater, waterGlass} from '../../vendor/velxio/demo/cells/decor/water';
import {GLASS} from '../../vendor/velxio/demo/cells/tasks/mega/sensor_water_level_display';
import {useData} from '../data';

/** What scripts/teaser/trace-water.mjs recorded by running the Uno sketch in avr8js. */
export type WaterTrace = {
  board: string; emulator: string; source: string[];
  lines: {loopFrom: number; loopTo: number; read: number; button: number; show: number; wait: number};
  videoOffsetMs: number; videoSeconds: number; instructions: number; busyShare: number;
  /** Inputs read off the real-board video: [video s, ADC counts] keyframes and [down, up] presses. */
  water: [number, number][]; button: [number, number][];
  /** Every pass through loop(): start (ms), the lines it ran in order [line, ms after start, pc], and what it read and drew. */
  iterations: {t: number; path: [number, number, number][]; level: number; pressed: number; rows: number; instr: Record<string, number>}[];
  /** What the firmware wrote to the MAX7219: [ms, row1 … row8] each time it changed. */
  matrix: number[][];
};

export const WATER_VIDEO = {src: 'media/sbs_max7219_water_level.mp4', poster: 'media/sbs_max7219_water_level.webp', width: 1280, height: 1138};
export const useWaterTrace = () => useData<WaterTrace>('teaser/water.json');

export const simAt = (trace: WaterTrace, videoSeconds: number) => trace.videoOffsetMs + videoSeconds * 1000;
export const levelAt = (trace: WaterTrace, v: number) => {
  const k = trace.water;
  if (v <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (v <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (v - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
  return k[k.length - 1][1];
};
export const pressedAt = (trace: WaterTrace, v: number) => trace.button.some(([a, b]) => v >= a && v < b);
export function iterationAt(trace: WaterTrace, t: number) {
  let found = trace.iterations[0];
  for (const it of trace.iterations) {if (it.t > t) break; found = it;}
  return found;
}
export function matrixAt(trace: WaterTrace, t: number) {
  let rows = [0, 0, 0, 0, 0, 0, 0, 0];
  for (const m of trace.matrix) {if (m[0] > t) break; rows = m.slice(1);}
  return rows;
}

export type Focus = 'read' | 'button' | 'show' | 'none';
export const WIRES: Record<Focus, string[]> = {
  read: ['w-A2-signal'],
  button: ['w-2-BTN'],
  show: ['x-11-DIN', 'x-10-CS', 'x-13-CLK'],
  none: [],
};

// A MAX7219 8×8 module, drawn left of the Uno: the matrix on its PCB, header pins on the right
// edge, ordered so the wires from the Uno's top header run in lanes without crossing.
const MX = {x: -214, y: -34, w: 154, h: 168};
const PINS = ['CS', 'DIN', 'CLK', 'GND', 'VCC'];
const pinY = (i: number) => 36 + i * 24;
function matrixHtml() {
  const dots = Array.from({length: 64}, (_, i) => `<circle class="mx-dot" data-i="${i}" cx="${17 + (i % 8) * 15}" cy="${17 + Math.floor(i / 8) * 15}" r="5.6"/>`).join('');
  const pins = PINS.map((p, i) => `<rect x="${MX.w - 10}" y="${pinY(i) - 3}" width="10" height="6" rx="1" fill="#c9a227"/><text x="${MX.w - 14}" y="${pinY(i) + 3}" text-anchor="end" font-size="8" font-family="monospace" fill="#e5e7eb">${p}</text>`).join('');
  return `<svg width="${MX.w}" height="${MX.h}" viewBox="0 0 ${MX.w} ${MX.h}" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="${MX.w - 6}" height="${MX.h}" rx="6" fill="#1d4ed8"/>
    <rect x="6" y="14" width="124" height="124" rx="4" fill="#111827"/>
    <g transform="translate(-2 12)">${dots}</g>
    <text x="10" y="156" font-size="9" font-family="monospace" font-weight="bold" fill="#e5e7eb">MAX7219</text>
    ${pins}
    <style>.mx-dot{fill:#3f1d1d}.mx-dot.on{fill:#ff3b30;filter:drop-shadow(0 0 3px #ff6a5c)}</style>
  </svg>`;
}
const pinAt = (name: string) => MX.y + pinY(PINS.indexOf(name));

type Button = HTMLElement & {pressed: boolean};

/** The teaser circuit, driven by the recorded trace; `focus` names the signals whose wires are lit. */
export function waterCell(trace: WaterTrace, focus: {current: Focus[]}): Cell {
  const GLASS_AT = {x: 314, y: 107};
  const GLASS_H = 70 * GLASS.scale;
  const waterTop = (level: number) => 186 - (level / 1023) * (186 - 122);
  return {
    duration: trace.videoOffsetMs + trace.videoSeconds * 1000,
    extras: {
      parts: [{id: 'MX', x: MX.x, y: MX.y, html: matrixHtml(), pins: Object.fromEntries(PINS.map((p, i) => [p, {x: MX.w, y: pinY(i)}]))}],
      wires: [
        // Up from the top header into a lane, left past the board, down to the module's pin.
        {id: 'x-GND-MX', from: ['arduino-uno', 'GND.1'], to: ['MX', 'GND'], color: '#111111', via: [{x: 115.5, y: -8}, {x: -20, y: -8}, {x: -20, y: pinAt('GND')}]},
        {id: 'x-13-CLK', from: ['arduino-uno', '13'], to: ['MX', 'CLK'], color: '#f97316', via: [{x: 125, y: -16}, {x: -28, y: -16}, {x: -28, y: pinAt('CLK')}]},
        {id: 'x-11-DIN', from: ['arduino-uno', '11'], to: ['MX', 'DIN'], color: '#16a34a', via: [{x: 144, y: -24}, {x: -36, y: -24}, {x: -36, y: pinAt('DIN')}]},
        {id: 'x-10-CS', from: ['arduino-uno', '10'], to: ['MX', 'CS'], color: '#eab308', via: [{x: 153.5, y: -32}, {x: -44, y: -32}, {x: -44, y: pinAt('CS')}]},
        {id: 'x-5V-MX', from: ['MX', 'VCC'], to: ['arduino-uno', '5V'], color: '#dc2626', via: [{x: -12, y: pinAt('VCC')}, {x: -12, y: 222}, {x: 160, y: 222}]},
        {id: 'x-BTN-GND', from: ['BTN1', '1.r'], to: ['WL1', 'GND'], color: '#111111', via: [{x: 359, y: -42}]},
      ],
    },
    decor: {html: `
      <style>
        /* While a line's wires are lit, the rest of the wiring steps back. */
        .cell-root .cell-wire { transition: opacity 150ms; }
        .cell-root:has(.cell-wire-halo[style*="--busy"]) .cell-wire-halo:not([style*="--busy"]) + .cell-wire { opacity: 0.22; }
        .cell-root:has(.cell-wire-halo[style*="--busy"]) .cell-wire-halo:not([style*="--busy"]) { opacity: 0.3; }
        .cell-root .cell-wire-halo[style*="--busy"] { stroke: color-mix(in srgb, var(--accent) 60%, transparent); stroke-width: 13px; }
      </style>
      ${waterGlass('g', GLASS_AT.x, GLASS_AT.y, {kind: 'tall', scale: GLASS.scale})}`},
    run(t, view) {
      const v = (t - trace.videoOffsetMs) / 1000;
      setWater(view, 'g', (GLASS_AT.y + GLASS_H - waterTop(levelAt(trace, v))) / GLASS_H);
      view.part<Button>('BTN1').pressed = pressedAt(trace, v);
      const rows = matrixAt(trace, t);
      view.qa<SVGCircleElement>('.mx-dot').forEach(dot => {
        const i = Number(dot.dataset.i);
        dot.classList.toggle('on', ((rows[Math.floor(i / 8)] >> (7 - (i % 8))) & 1) === 1);
      });
      for (const f of focus.current) for (const id of WIRES[f]) view.glowWire(id, 1);
    },
  };
}
