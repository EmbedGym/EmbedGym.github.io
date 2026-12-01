import {clamp} from '../../vendor/velxio/demo/cells/anim';
import type {Cell} from '../../vendor/velxio/demo/cells/cell';
import {batteryPart} from '../../vendor/velxio/demo/cells/decor/battery';
import {finger, KEYPAD, tapFinger} from '../../vendor/velxio/demo/cells/decor/finger';
import {lockPart, setLock} from '../../vendor/velxio/demo/cells/decor/lock';
import {keypadKey} from '../../vendor/velxio/demo/cells/kit';
import {useData} from '../data';

/** What scripts/teaser/trace-avr.mjs recorded by executing the firmware in avr8js. */
export type AvrTrace = {
  board: string; emulator: string; durationMs: number; instructions: number; cycles: number;
  source: string[];
  /** byte address -> [disassembly, sketch line (0 = library), function] */
  asm: Record<string, [string, number, string]>;
  /** Per heatMs: [line, instructions, ...] of sketch lines doing real work, the share spent busy-waiting, instructions so far. */
  heatMs: number; heat: number[][]; busyShare: number[]; instrBins: number[];
  pins: string[];
  videoOffsetMs: number;
  waves: {t: number; cycles: number; log: [number, number][]}[];
  events: ({t: number; kind: 'key'; key: string; down: boolean} | {t: number; kind: 'lcd'; text: string} | {t: number; kind: 'relay'; on: boolean})[];
  /**
   * Everything the CPU did to handle one key press, from reading it until the loop waits again.
   * A row is one instruction [pc, cycle, line], or a collapsed run [kind, cycle, line, instructions,
   * cycles, label] with kind -1 for a busy-wait or timer interrupt and -2 for a library call.
   */
  segments: {t: number; cycle: number; key: number; rows: Row[]}[];
};
export type Row = [number, number, number] | [number, number, number, number, number, string];
export const isRun = (r: Row): r is [number, number, number, number, number, string] => r[0] < 0;
/** Instructions a row stands for. */
export const rowCount = (r: Row) => (isRun(r) ? r[3] : 1);

/** Instructions executed by emulator time t (ms). */
export function instructionsAt(trace: AvrTrace, t: number) {
  const i = Math.floor(t / trace.heatMs);
  const a = trace.instrBins[i - 1] ?? 0, b = trace.instrBins[i] ?? a;
  return a + (b - a) * (t / trace.heatMs - i);
}

/** Instructions per sketch line over the last `span` ms before t; busy-waiting excluded. */
export function heatAt(trace: AvrTrace, t: number, span: number) {
  const hits = new Map<number, number>();
  const hi = Math.floor(t / trace.heatMs), lo = Math.max(0, hi - Math.ceil(span / trace.heatMs));
  for (let i = lo; i <= hi && i < trace.heat.length; i++) {
    const bin = trace.heat[i];
    for (let k = 0; k < bin.length; k += 2) hits.set(bin[k], (hits.get(bin[k]) ?? 0) + bin[k + 1]);
  }
  return hits;
}
export const busyAt = (trace: AvrTrace, t: number) => trace.busyShare[Math.min(trace.busyShare.length - 1, Math.floor(t / trace.heatMs))] ?? 1;

export const VIDEO = {src: 'media/sbs_safebox.mp4', poster: 'media/sbs_safebox.webp', seconds: 12.26, width: 1280, height: 1138};
export const HZ = 16e6;

export function useSafeboxTrace() {
  return useData<AvrTrace>('teaser/safebox.json');
}

/** Emulator time (ms since power-on) for a moment of the real-board video. */
export const simAt = (trace: AvrTrace, videoSeconds: number) => trace.videoOffsetMs + videoSeconds * 1000;

export function presses(trace: AvrTrace) {
  const out: {key: string; down: number; up: number}[] = [];
  for (const e of trace.events) {
    if (e.kind !== 'key') continue;
    if (e.down) out.push({key: e.key, down: e.t, up: e.t});
    else out[out.length - 1].up = e.t;
  }
  return out;
}

export function lcdAt(trace: AvrTrace, t: number) {
  let text = ' '.repeat(16) + '\n' + ' '.repeat(16);
  for (const e of trace.events) {if (e.t > t) break; if (e.kind === 'lcd') text = e.text;}
  return text.split('\n');
}

export function relayAt(trace: AvrTrace, t: number) {
  let on = false;
  for (const e of trace.events) {if (e.t > t) break; if (e.kind === 'relay') on = e.on;}
  return on;
}

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const hexAddr = (pc: number) => `0x${pc.toString(16).padStart(4, '0')}`;

const KEY_POS: Record<string, [number, number]> = {};
['123A', '456B', '789C', '*0#D'].forEach((row, r) => [...row].forEach((k, c) => {KEY_POS[k] = [r, c];}));
const ROW_WIRES = ['w-22-R1', 'w-24-R2', 'w-26-R3', 'w-28-R4'];
const COL_WIRES = ['w-30-C1', 'w-32-C2', 'w-34-C3', 'w-36-C4'];
const LCD_WIRES = ['w-12-RS', 'w-11-E', 'w-4-D4', 'w-5-D5', 'w-6-D6', 'w-7-D7'];

type Keypad = HTMLElement & {connector: boolean};
type Relay = HTMLElement & {energized: boolean};
type Lcd = HTMLElement & {text: string};

/**
 * The Mega safebox circuit, driven only by the recorded trace: the key held, the LCD text the
 * firmware wrote and the relay pin, at emulator time t.
 */
export function traceCell(trace: AvrTrace): Cell {
  const taps = presses(trace);
  const relayEdges = trace.events.filter(e => e.kind === 'relay') as {t: number; on: boolean}[];
  return {
    duration: trace.durationMs,
    extras: {
      parts: [batteryPart('BAT', -368, -221, {plus: 'down', leads: 'plus-end', scale: 2}), lockPart('LOCK', -290, -225, 2)],
      wires: [
        {id: 'load-com', from: ['RLY1', 'COM'], to: ['BAT', 'pos'], color: '#ff8800', via: [{x: -354, y: -33}]},
        {id: 'load-ret', from: ['BAT', 'neg'], to: ['LOCK', 'A'], color: '#8b4513', via: [{x: -326, y: -50}, {x: -170, y: -50}]},
        {id: 'load-no', from: ['RLY1', 'NO'], to: ['LOCK', 'B'], color: '#00aaaa', via: [{x: -106, y: -43}]},
      ],
    },
    decor: {html: finger('f', {length: 84, rotate: KEYPAD.rotate})},
    setup(view) {
      view.part<Keypad>('KP1').connector = true;
      // The real board's LCD1602 is the blue-backlight variant.
      Object.assign(view.part<Lcd & {color: string; background: string}>('LCD1'), {background: 'blue', color: 'white'});
    },
    run(t, view) {
      const held = taps.find(p => t >= p.down && t < p.up);
      const pad = view.part<Keypad>('KP1').shadowRoot!;
      pad.querySelectorAll('[data-key-name]').forEach(k => k.classList.toggle('pressed', held?.key === k.getAttribute('data-key-name')));
      tapFinger(view, 'f', t, taps.map(p => {const c = keypadKey(view, 'KP1', p.key); return {at: {x: c.x + KEYPAD.aim.x, y: c.y + KEYPAD.aim.y}, down: p.down, up: p.up};}), trace.durationMs);
      if (held) {const [r, c] = KEY_POS[held.key]; view.glowWire(ROW_WIRES[r], 1); view.glowWire(COL_WIRES[c], 1);}
      const [r0, r1] = lcdAt(trace, t);
      view.part<Lcd>('LCD1').text = r0 + r1;
      const on = relayAt(trace, t);
      view.part<Relay>('RLY1').energized = on;
      if (on) {view.glowWire('w-13-IN', 1); for (const id of ['load-com', 'load-ret', 'load-no']) view.glowWire(id, 0.6);}
      const edge = [...relayEdges].reverse().find(e => e.t <= t);
      setLock(view, 'LOCK', !edge ? 0 : edge.on ? clamp((t - edge.t) / 120) : 1 - clamp((t - edge.t) / 120));
    },
    activity: [{wires: LCD_WIRES, at: trace.events.filter(e => e.kind === 'lcd').map(e => e.t)}],
  };
}

/** One sketch line of a key press: the rows it ran, in order of first execution. */
export type PathStep = {line: number; order: number; rows: Row[]; instructions: number; cycles: number; first: number};

/** The sketch lines a segment ran, in execution order, with instructions and cycles per line. */
export function linePath(seg: AvrTrace['segments'][number]): PathStep[] {
  const byLine = new Map<number, PathStep>();
  const rows = seg.rows;
  rows.forEach((r, i) => {
    const next = rows[i + 1];
    const cycles = isRun(r) ? r[4] : next ? next[1] - r[1] : 2;
    let step = byLine.get(r[2]);
    if (!step) {step = {line: r[2], order: byLine.size + 1, rows: [], instructions: 0, cycles: 0, first: r[1]}; byLine.set(r[2], step);}
    step.rows.push(r); step.instructions += rowCount(r); step.cycles += cycles;
  });
  return [...byLine.values()];
}

export const fmtTime = (cycles: number) => {
  const us = cycles / 16;
  return us >= 1000 ? `${(us / 1000).toFixed(2)} ms` : us >= 10 ? `${us.toFixed(0)} µs` : `${us.toFixed(1)} µs`;
};
