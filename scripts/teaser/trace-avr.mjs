#!/usr/bin/env node
// Runs an Arduino Mega ELF/HEX in avr8js, instruction by instruction, with a 4x4 keypad and an
// HD44780 LCD wired as in the config, and writes the recorded trace for the website teaser.
//
//   node scripts/teaser/trace-avr.mjs --config scripts/teaser/safebox_demo/trace.json
//
// Every number in the output comes from executing the binary: program counters, cycles, the LCD
// text the firmware wrote and the relay pin. The source line of an instruction comes from the
// ELF's DWARF line table (avr-objdump -l).
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname, resolve, basename} from 'node:path';
import {homedir} from 'node:os';
import {readdirSync} from 'node:fs';
import {createRequire} from 'node:module';

const arg = name => {const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined;};
const configPath = resolve(arg('config') ?? 'scripts/teaser/safebox_demo/trace.json');
const config = JSON.parse(readFileSync(configPath, 'utf8'));
const here = dirname(configPath);
const avr8jsPath = resolve(arg('avr8js') ?? config.avr8js ?? `${homedir()}/dev/velxio-automation/frontend/node_modules/avr8js`);
const avr = createRequire(import.meta.url)(`${avr8jsPath}/dist/cjs/index.js`);
const {CPU, AVRTimer, AVRIOPort, avrInstruction, timer0Config, portAConfig, portBConfig, portCConfig, portDConfig, portEConfig, portFConfig, portGConfig, portHConfig, portJConfig, portKConfig, portLConfig} = avr;

// ---- Toolchain: disassembly with DWARF lines -------------------------------------------------
const gccRoot = `${homedir()}/Library/Arduino15/packages/arduino/tools/avr-gcc`;
const objdump = config.objdump ?? `${gccRoot}/${readdirSync(gccRoot)[0]}/bin/avr-objdump`;
const elf = resolve(here, config.elf);
const hex = resolve(here, config.hex);
const sourceFile = resolve(here, config.source);
const dis = execFileSync(objdump, ['-d', '-l', '-C', elf], {encoding: 'utf8', maxBuffer: 1 << 28});
const asm = new Map(); // byte address -> {text, file, line, fn}
{
  let file = '', line = 0, fn = '', ctx = '';
  for (const raw of dis.split('\n')) {
    let m;
    if ((m = /^[0-9a-f]+ <(.+)>:$/.exec(raw))) {fn = m[1]; ctx = ''; file = ''; line = 0; continue;}
    // objdump -l names the (possibly inlined) function each run of lines belongs to.
    if ((m = /^([A-Za-z_~][\w:~<>, ]*)\(\):$/.exec(raw))) {ctx = m[1]; continue;}
    if ((m = /^(\/.+|[^\s].*\.\w+):(\d+)(?: \(discriminator \d+\))?$/.exec(raw))) {file = m[1]; line = +m[2]; continue;}
    if ((m = /^\s+([0-9a-f]+):\t(?:[0-9a-f]{2} )+\s*\t(.*)$/.exec(raw))) {
      const text = m[2].replace(/\s*;.*$/, '').replace(/\s+/g, ' ').trim();
      asm.set(parseInt(m[1], 16), {text, file, line, fn, ctx: ctx || fn});
    }
  }
}
// -Og builds name inlined contexts by their mangled symbols; demangle them in one batch.
{
  const mangled = [...new Set([...asm.values()].flatMap(a => [a.fn, a.ctx]).filter(n => n.startsWith('_Z')))];
  if (mangled.length) {
    const out = execFileSync(objdump.replace(/objdump$/, 'c++filt'), {input: mangled.join('\n'), encoding: 'utf8'}).trim().split('\n');
    const names = new Map(mangled.map((m, i) => [m, out[i]]));
    for (const a of asm.values()) {a.fn = names.get(a.fn) ?? a.fn; a.ctx = names.get(a.ctx) ?? a.ctx;}
  }
}
const isSketch = f => basename(f) === basename(sourceFile);
const fnName = f => f.replace(/\(.*$/, '').replace(/ \[clone.*$/, '').replace(/\.constprop\.\d+$/, '').replace(/^.*::/, '');

// ---- CPU and Mega peripherals ----------------------------------------------------------------
function loadHex(text) {
  const bytes = new Uint8Array(256 * 1024);
  for (const line of text.split('\n')) {
    if (line[0] !== ':' || line.slice(7, 9) !== '00') continue;
    const n = parseInt(line.slice(1, 3), 16), at = parseInt(line.slice(3, 7), 16);
    for (let i = 0; i < n; i++) bytes[at + i] = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16);
  }
  return new Uint16Array(bytes.buffer);
}
const program = loadHex(readFileSync(hex, 'utf8'));
const cpu = new CPU(program, 8448);
const HZ = 16e6;
new AVRTimer(cpu, {...timer0Config, compAInterrupt: 0x2a, compBInterrupt: 0x2c, ovfInterrupt: 0x2e});
const PORTS = {A: portAConfig, B: portBConfig, C: portCConfig, D: portDConfig, E: portEConfig, F: portFConfig, G: portGConfig, H: portHConfig, J: portJConfig, K: portKConfig, L: portLConfig};
const ports = Object.fromEntries(Object.entries(PORTS).map(([k, c]) => [k, new AVRIOPort(cpu, c)]));
// Arduino Mega pin -> [port, bit] (ATmega2560 variant table).
const BITS = {A: [22, 23, 24, 25, 26, 27, 28, 29], B: [53, 52, 51, 50, 10, 11, 12, 13], C: [37, 36, 35, 34, 33, 32, 31, 30], D: [21, 20, 19, 18, -1, -1, -1, 38],
  E: [0, 1, -1, 5, 2, 3, -1, -1], G: [41, 40, 39, -1, -1, 4, -1, -1], H: [17, 16, -1, 6, 7, 8, 9, -1], J: [15, 14], L: [49, 48, 47, 46, 45, 44, 43, 42]};
const PIN = {};
for (const [p, bits] of Object.entries(BITS)) bits.forEach((pin, bit) => {if (pin >= 0) PIN[pin] = [p, bit];});
const pinOut = pin => {const [p, bit] = PIN[pin]; return (cpu.data[PORTS[p].PORT] >> bit) & 1;};
const pinIsOutput = pin => {const [p, bit] = PIN[pin]; return (cpu.data[PORTS[p].DDR] >> bit) & 1;};
const setInput = (pin, high) => {const [p, bit] = PIN[pin]; ports[p].setPin(bit, high);};
const ms = () => cpu.cycles / HZ * 1000;

// ---- Keypad: a pressed key connects its row line to its column line ---------------------------
const {rows, cols, keys} = config.keypad;
let pressed = null; // [r, c]
function updateKeypad() {
  // Either side of the matrix may be the driven one (hand-rolled scans drive rows, the Keypad
  // library drives columns): an input line reads LOW only through a pressed key to a line driven LOW.
  const drivenLow = pin => pinIsOutput(pin) && !pinOut(pin);
  rows.forEach((row, r) => {if (!pinIsOutput(row)) setInput(row, !(pressed && pressed[0] === r && drivenLow(cols[pressed[1]])));});
  cols.forEach((col, c) => {if (!pinIsOutput(col)) setInput(col, !(pressed && pressed[1] === c && drivenLow(rows[pressed[0]])));});
  if (typeof logPins === 'function') logPins();
}

// ---- HD44780 in 4-bit mode, decoded on the falling edge of E ---------------------------------
const L = config.lcd;
const ddram = new Array(0x68).fill(32);
let lcdAddr = 0, fourBit = false, half = null, lastE = 0;
const lcdText = () => [0, 0x40].map(a => String.fromCharCode(...ddram.slice(a, a + 16)));
function lcdByte(rs, b) {
  if (rs) {ddram[lcdAddr] = b; lcdAddr = (lcdAddr + 1) % 0x68; return;}
  if (b === 0x01) {ddram.fill(32); lcdAddr = 0;}
  else if ((b & 0xfe) === 0x02) lcdAddr = 0;
  else if (b & 0x80) lcdAddr = b & 0x7f;
}
function lcdEdge() {
  const e = pinOut(L.E);
  if (lastE && !e) {
    const nib = (pinOut(L.D4)) | (pinOut(L.D5) << 1) | (pinOut(L.D6) << 2) | (pinOut(L.D7) << 3);
    const rs = pinOut(L.RS);
    if (!fourBit) {if (!rs && nib === 0x2) fourBit = true;}
    else if (half === null) half = nib;
    else {lcdByte(rs, (half << 4) | nib); half = null;}
  }
  lastE = e;
}

// ---- Run, recording ---------------------------------------------------------------------------
// Busy-waits (delay, micros, delayMicroseconds) and the millis() timer interrupt are where the CPU
// spends almost all of its time. They are recorded, but collapsed: a run of them is one row.
const BUSY = new Set(config.busyFunctions ?? ['delay', 'micros', 'delayMicroseconds']);
const busyOf = info => !info ? null : /^__vector/.test(info.fn) ? 'timer interrupt' : BUSY.has(fnName(info.ctx)) || BUSY.has(fnName(info.fn)) ? fnName(BUSY.has(fnName(info.ctx)) ? info.ctx : info.fn) : null;
const libName = info => {
  const name = (info.ctx || info.fn).replace(/\(.*$/, '').replace(/ \[clone.*$/, '').replace(/\.constprop\.\d+$/, '');
  return name.replace(/^LiquidCrystal::/, 'lcd.').replace(/^Print::/, 'lcd.');
};

const events = [];
const HEAT_MS = config.heatMs ?? 10;
const heat = [];      // per HEAT_MS: [line, instructions, ...] for sketch lines doing real work
const busyShare = []; // per HEAT_MS: share of instructions spent busy-waiting, 0..1
const instrBins = []; // cumulative instructions executed at the end of each HEAT_MS
const segments = [];
const usedPcs = new Set();
let lastText = lcdText().join('\n'), lastRelay = 0, sketchLine = 0;
const relayPin = config.relay;
// Every change of the named pins while a waveform window is open.
const pinNames = Object.keys(config.pins ?? {});
const pinLevel = pin => {const [p, bit] = PIN[pin]; return (cpu.data[PORTS[p].PIN] >> bit) & 1;};
const pinMask = () => pinNames.reduce((m, n, i) => m | (pinLevel(config.pins[n]) << i), 0);
let wave = null;
const waves = [];
const logPins = () => {
  if (!wave) return;
  if (cpu.cycles > wave.until) {waves.push(wave); wave = null; return;}
  const m = pinMask();
  if (m !== wave.last) {wave.log.push([cpu.cycles - wave.cycle, m]); wave.last = m;}
};
for (const p of Object.values(ports)) p.addListener(() => {updateKeypad(); lcdEdge(); logPins();});

const script = config.script; // [{key, at, hold}] in ms
const end = config.durationMs;
const triggerLine = config.segmentStartLine; // the sketch line that acts on a newly read key
// The handling is over when the loop goes back to its own wait (delay → micros), not the LCD's
// short delayMicroseconds.
const END_WAITS = new Set(config.segmentEndWaits ?? ['delay', 'micros']);
let armed = false, seg = null, nextBin = HEAT_MS, instructions = 0;
// The rows of the current loop iteration so far, so a segment can start where that iteration began.
let iter = {t: 0, cycle: 0, rows: [], run: null, pcs: new Set()}, waiting = false;
let binHits = new Map(), binBusy = 0, binAll = 0;

// A segment row is either one instruction [pc, cycle, line] or a collapsed run
// [kind, cycle, line, instructions, cycles, label] with kind -1 = busy-wait, -2 = library call.
const flushRun = (into = seg) => {
  if (!into?.run) return;
  const r = into.run;
  into.rows.push([r.kind, r.cycle, r.line, r.n, cpu.cycles - into.cycle - r.cycle, r.label]);
  into.run = null;
};
// Appends this instruction to a recording (a segment or the current iteration).
function record(into, pc, info, sketch, busy) {
  const kind = busy ? -1 : sketch ? 0 : -2;
  const label = busy ?? (sketch ? '' : libName(info ?? {fn: '?', ctx: ''}));
  if (kind === 0) {flushRun(into); into.rows.push([pc, cpu.cycles - into.cycle, sketchLine]); into.pcs.add(pc); return;}
  // Consecutive instructions of one wait, or of one library call from one sketch line, share a row;
  // a library call keeps the name of the function the sketch entered.
  if (into.run && into.run.kind === kind && into.run.line === sketchLine && (kind === -2 || into.run.label === label)) into.run.n++;
  else {flushRun(into); into.run = {kind, cycle: cpu.cycles - into.cycle, line: sketchLine, n: 1, label};}
}
while (cpu.cycles / HZ * 1000 < end) {
  const t = cpu.cycles / HZ * 1000;
  for (const s of script) {
    if (!s.down && t >= s.at) {
      s.down = true; const k = keys.flat().indexOf(s.key); pressed = [Math.floor(k / 4), k % 4]; updateKeypad();
      events.push({t, kind: 'key', key: s.key, down: true}); armed = true;
      if (!wave && pinNames.length) {const m = pinMask(); wave = {t, cycle: cpu.cycles, until: cpu.cycles + (config.windowPinsMs ?? 25) * HZ / 1000, last: m, log: [[0, m]]};}
    }
    if (s.down && !s.up && t >= s.at + s.hold) {s.up = true; pressed = null; updateKeypad(); events.push({t, kind: 'key', key: s.key, down: false});}
  }
  const pc = cpu.pc * 2;
  const info = asm.get(pc);
  const sketch = info && isSketch(info.file);
  if (sketch) sketchLine = info.line;
  const busy = busyOf(info);
  if (busy) binBusy++; else binHits.set(sketchLine, (binHits.get(sketchLine) ?? 0) + 1);
  binAll++;

  // A new loop iteration starts when the loop's own wait ends.
  const loopWait = busy && END_WAITS.has(busy);
  if (waiting && !loopWait && !seg) iter = {t, cycle: cpu.cycles, rows: [], run: null, pcs: new Set()};
  waiting = loopWait;
  if (seg) {
    if (loopWait && seg.rows.length) {
      flushRun();
      // Start at the top of loop(), not in the tail of the previous iteration's return.
      const top = seg.rows.findIndex(r => r[2] === config.loopLine);
      if (top > 0) {const base = seg.rows[top][1]; seg.rows = seg.rows.slice(top).map(r => {const c = [...r]; c[1] -= base; return c;}); seg.cycle += base; seg.t += base / HZ * 1000;}
      for (const r of seg.rows) if (r[0] >= 0) usedPcs.add(r[0]);
      segments.push(seg); seg = null;
    }
    else record(seg, pc, info, sketch, busy);
  } else if (!loopWait) {
    record(iter, pc, info, sketch, busy);
    if (armed && sketch && info.line === triggerLine) {
      // This iteration read the new key: the segment is the whole iteration, from its start.
      armed = false; seg = iter; seg.key = events.filter(e => e.kind === 'key' && e.down).length - 1;
    }
  }
  avrInstruction(cpu);
  cpu.tick();
  instructions++;
  if (cpu.cycles / HZ * 1000 >= nextBin) {
    heat.push([...binHits].filter(([line]) => line > 0).flat());
    busyShare.push(+(binBusy / Math.max(1, binAll)).toFixed(4));
    instrBins.push(instructions);
    binHits = new Map(); binBusy = 0; binAll = 0;
    nextBin += HEAT_MS;
    const text = lcdText().join('\n');
    if (text !== lastText) {events.push({t: cpu.cycles / HZ * 1000, kind: 'lcd', text}); lastText = text;}
    const relay = pinOut(relayPin);
    if (relay !== lastRelay) {events.push({t: cpu.cycles / HZ * 1000, kind: 'relay', on: !!relay}); lastRelay = relay;}
  }
}

const source = readFileSync(sourceFile, 'utf8').replace(/\r/g, '').split('\n');
const out = {
  board: 'Arduino Mega 2560 (ATmega2560 @ 16 MHz)',
  emulator: `avr8js ${JSON.parse(readFileSync(`${avr8jsPath}/package.json`, 'utf8')).version}`,
  durationMs: end, instructions, cycles: cpu.cycles,
  source: source.filter((l, i) => i < source.length - 1 || l.trim()),
  asm: Object.fromEntries([...usedPcs].sort((a, b) => a - b).map(pc => {const a = asm.get(pc); return [pc, [a.text, isSketch(a.file) ? a.line : 0, libName(a)]];})),
  heatMs: HEAT_MS, heat, busyShare, instrBins, pins: pinNames,
  videoOffsetMs: config.videoOffsetMs ?? 0,
  waves: waves.map(w => ({t: +w.t.toFixed(3), cycles: w.until - w.cycle, log: w.log})),
  events: events.map(e => ({...e, t: +e.t.toFixed(3)})),
  segments: segments.map(s => ({t: +s.t.toFixed(3), cycle: s.cycle, key: s.key, rows: s.rows})),
};
const outPath = resolve(config.out);
mkdirSync(dirname(outPath), {recursive: true});
writeFileSync(outPath, JSON.stringify(out));
const busyTotal = busyShare.reduce((a, b) => a + b, 0) / busyShare.length;
console.log(`${instructions.toLocaleString()} instructions, ${(100 * busyTotal).toFixed(2)}% busy-waiting, ${segments.length} key segments (${segments.map(s => s.rows.length).join(' ')} rows) -> ${outPath}`);
for (const e of events) if (e.kind !== 'lcd') console.log(e.t.toFixed(1).padStart(8), e.kind, e.key ?? e.on, e.down ?? '');
