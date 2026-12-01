#!/usr/bin/env node
// Runs the Uno water-level sketch in avr8js with the water level and button presses read off the
// real-board video, decodes what the firmware sends to the MAX7219, and records, for every pass
// through loop(), when each line ran and the values it produced.
//
//   node scripts/teaser/trace-water.mjs --config scripts/teaser/water/trace.json
import {readFileSync, writeFileSync, mkdirSync, readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {dirname, resolve, basename} from 'node:path';
import {homedir} from 'node:os';
import {createRequire} from 'node:module';

const arg = name => {const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined;};
const configPath = resolve(arg('config') ?? 'scripts/teaser/water/trace.json');
const config = JSON.parse(readFileSync(configPath, 'utf8'));
const here = dirname(configPath);
const avr8jsPath = resolve(arg('avr8js') ?? config.avr8js ?? `${homedir()}/dev/velxio-automation/frontend/node_modules/avr8js`);
const {CPU, AVRTimer, AVRIOPort, AVRADC, adcConfig, avrInstruction, timer0Config, portBConfig, portCConfig, portDConfig} = createRequire(import.meta.url)(`${avr8jsPath}/dist/cjs/index.js`);

// ---- Disassembly with DWARF lines --------------------------------------------------------------
const gccRoot = `${homedir()}/Library/Arduino15/packages/arduino/tools/avr-gcc`;
const objdump = `${gccRoot}/${readdirSync(gccRoot)[0]}/bin/avr-objdump`;
const sourceFile = resolve(here, config.source);
const lineOf = new Map(); // byte address -> sketch line (0 outside the sketch)
const busyAt = new Set(); // byte addresses inside delay()/micros()
{
  let file = '', line = 0, fn = '', ctx = '';
  for (const raw of execFileSync(objdump, ['-d', '-l', '-C', resolve(here, config.elf)], {encoding: 'utf8', maxBuffer: 1 << 28}).split('\n')) {
    let m;
    if ((m = /^[0-9a-f]+ <(.+)>:$/.exec(raw))) {fn = m[1]; ctx = ''; file = ''; line = 0; continue;}
    if ((m = /^([A-Za-z_~][\w:~<>, ]*)\(\):$/.exec(raw))) {ctx = m[1]; continue;}
    if ((m = /^(\/.+|[^\s].*\.\w+):(\d+)(?: \(discriminator \d+\))?$/.exec(raw))) {file = m[1]; line = +m[2]; continue;}
    if ((m = /^\s+([0-9a-f]+):\t/.exec(raw))) {
      const at = parseInt(m[1], 16);
      lineOf.set(at, basename(file) === basename(sourceFile) ? line : 0);
      if (/^(delay|micros)$/.test(ctx || fn) || /^__vector/.test(fn)) busyAt.add(at);
    }
  }
}

// ---- CPU and Uno peripherals -----------------------------------------------------------------------
const bytes = new Uint8Array(32 * 1024);
for (const l of readFileSync(resolve(here, config.hex), 'utf8').split('\n')) {
  if (l[0] !== ':' || l.slice(7, 9) !== '00') continue;
  const n = parseInt(l.slice(1, 3), 16), at = parseInt(l.slice(3, 7), 16);
  for (let i = 0; i < n; i++) bytes[at + i] = parseInt(l.slice(9 + i * 2, 11 + i * 2), 16);
}
const cpu = new CPU(new Uint16Array(bytes.buffer), 2048);
const HZ = 16e6;
new AVRTimer(cpu, timer0Config);
const portB = new AVRIOPort(cpu, portBConfig);
new AVRIOPort(cpu, portCConfig);
const portD = new AVRIOPort(cpu, portDConfig);
const adc = new AVRADC(cpu, adcConfig);
const ms = () => cpu.cycles / HZ * 1000;
const videoAt = t => (t - config.videoOffsetMs) / 1000;

// Water level (ADC counts) and button presses, both as read off the video, in video seconds.
const levelAt = v => {
  const k = config.water;
  if (v <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (v <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (v - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
  return k[k.length - 1][1];
};
const pressedAt = v => config.button.some(([a, b]) => v >= a && v < b);

// ---- MAX7219 on D10 (CS = PB2), D11 (DIN = PB3), D13 (CLK = PB5) -------------------------------
const digits = new Array(8).fill(0);
let shift = 0, lastB = 0;
portB.addListener(value => {
  const rise = bit => (value >> bit & 1) && !(lastB >> bit & 1);
  if (rise(5)) shift = ((shift << 1) | (value >> 3 & 1)) & 0xffff;
  if (rise(2)) {const reg = shift >> 8 & 0x0f, data = shift & 0xff; if (reg >= 1 && reg <= 8) digits[reg - 1] = data;}
  lastB = value;
});

// ---- Run ----------------------------------------------------------------------------------------
const L = config.lines; // {loopFrom, loopTo, read, button, show, wait}
const iterations = [];
const matrix = [];
let it = null, line = 0, instructions = 0, busy = 0, lastMatrix = '';
const counts = new Map();
const end = config.videoOffsetMs + config.videoSeconds * 1000;
let nextMs = 0;
while (ms() < end) {
  if (ms() >= nextMs) {
    const v = videoAt(ms());
    adc.channelValues[config.adcChannel] = levelAt(v) / 1024 * 5;
    portD.setPin(2, !pressedAt(v));
    nextMs += 1;
  }
  const at = cpu.pc * 2;
  const was = line;
  if (lineOf.get(at)) line = lineOf.get(at);
  if (line !== was) {
    if (line === L.read && (!it || it.done)) {
      if (it) iterations.push(it);
      it = {t: ms(), path: [], level: 0, pressed: 0, rows: 0, done: false, instr: {}};
    }
    // The order loop() lines ran in this pass, with when (ms after the pass began) and the PC.
    if (it && !it.done && line >= L.loopFrom && line <= L.loopTo) it.path.push([line, +(ms() - it.t).toFixed(4), at]);
    if (it && was === L.read) it.level = cpu.data[0x78] | (cpu.data[0x79] << 8);
    if (it && was === L.button) it.pressed = (cpu.data[portDConfig.PIN] >> 2 & 1) ? 0 : 1;
    if (it && line === L.wait && !it.done) {it.rows = digits.filter(d => d).length; it.done = true;}
  }
  if (busyAt.has(at)) busy++;
  else if (it && !it.done) it.instr[line] = (it.instr[line] ?? 0) + 1;
  avrInstruction(cpu);
  cpu.tick();
  instructions++;
  const m = digits.join(',');
  if (m !== lastMatrix) {matrix.push([+ms().toFixed(3), ...digits]); lastMatrix = m;}
}
if (it?.done) iterations.push(it);

const source = readFileSync(sourceFile, 'utf8').replace(/\r/g, '').split('\n');
const out = {
  board: 'Arduino Uno (ATmega328P @ 16 MHz)',
  emulator: `avr8js ${JSON.parse(readFileSync(`${avr8jsPath}/package.json`, 'utf8')).version}`,
  source: source.filter((l, i) => i < source.length - 1 || l.trim()),
  lines: L, videoOffsetMs: config.videoOffsetMs, videoSeconds: config.videoSeconds,
  instructions, busyShare: +(busy / instructions).toFixed(4),
  water: config.water, button: config.button,
  iterations: iterations.map(i => ({t: +i.t.toFixed(3), path: i.path, level: i.level, pressed: i.pressed, rows: i.rows, instr: i.instr})),
  matrix,
};
mkdirSync(dirname(resolve(config.out)), {recursive: true});
writeFileSync(resolve(config.out), JSON.stringify(out));
console.log(`${instructions.toLocaleString()} instructions, ${(100 * out.busyShare).toFixed(2)}% waiting, ${iterations.length} loop passes -> ${config.out}`);
let prev = '';
for (const i of out.iterations) {
  const s = `level ${i.level} pressed ${i.pressed} rows ${i.rows}  path ${i.path.map(p => p[0]).join(' ')}`;
  if (s !== prev) console.log(`${videoAt(i.t).toFixed(2).padStart(6)}s  ${s}`);
  prev = s;
}
