import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import type {CircuitLike} from '../../vendor/velxio/frontend/src/utils/wireTidy/geometry';
import type {Cell} from '../../vendor/velxio/demo/cells/cell';
import BOARDS from '../../vendor/velxio/demo/cells/boards.json';

export type DemoBoard = keyof typeof BOARDS;
export function demoBoard(target: string): DemoBoard {
  const found = Object.entries(BOARDS).find(([, board]) => board.target === target || ('twin' in board && board.twin === target));
  if (!found) throw new Error(`No demo board for ${target}`);
  return found[0] as DemoBoard;
}
let elements: Promise<unknown> | undefined;
/** Registers every wokwi-* and velxio-* custom element the circuits draw with. */
export function loadPartElements() {
  return elements ??= Promise.all([
    import('@wokwi/elements'),
    import('../../vendor/velxio/frontend/src/components/velxio-components/registerAll'),
    import('../../vendor/velxio/frontend/src/components/velxio-components/Esp32Element'),
    import('../../vendor/velxio/frontend/src/components/velxio-components/Nrf52840DkElement'),
  ]);
}
let runtime: Promise<typeof import('../../vendor/velxio/demo/cells/mount')> | undefined;
function loadRuntime() {
  return runtime ??= loadPartElements().then(() => import('../../vendor/velxio/demo/cells/mount'));
}
const artTheme = {
  '--ink': 'var(--color-text-primary)', '--muted': 'var(--color-text-secondary)',
  '--accent': 'var(--color-accent)', '--warn': 'var(--embedgym-signal)',
  '--sans': 'var(--font-family-body)', '--mono': 'var(--font-family-code)',
  '--font-sans': 'var(--font-family-body)',
} as CSSProperties;

export type TraceNote = {id: string; text: string; tone: 'set' | 'read'};
const NOTES_HTML = `<div class="trace-notes" style="position:absolute;left:0;top:0;width:0;height:0;z-index:5"></div>
<style>
  .trace-note { position: absolute; white-space: nowrap; font-family: var(--mono); font-weight: 600;
    color: white; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25); }
  .trace-note.set { background: var(--warn); }
  .trace-note.read { background: var(--accent); }
</style>`;

type Box = {left: number; top: number; right: number; bottom: number};
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
/**
 * Puts each label next to its part where it covers the fewest other parts and labels and stays
 * inside the cell: above, below, right or left of the part (and corner-aligned above / below).
 */
function placeNotes(root: HTMLElement, layer: HTMLElement, ids: string[]) {
  const frame = root.getBoundingClientRect(), origin = layer.getBoundingClientRect();
  const parts = new Map([...root.querySelectorAll<HTMLElement>('.cell-part')].map(p => [p.dataset.id ?? '', p.getBoundingClientRect()]));
  const taken: Box[] = [];
  [...layer.children as HTMLCollectionOf<HTMLElement>].forEach((el, i) => {
    const own = parts.get(ids[i]);
    if (!own) return;
    const size = el.getBoundingClientRect(), w = size.width, h = size.height, unit = el.offsetWidth / (w || 1), gap = 4;
    const cx = (own.left + own.right) / 2, cy = (own.top + own.bottom) / 2;
    const spots: [number, number][] = [
      [cx - w / 2, own.top - gap - h], [cx - w / 2, own.bottom + gap], [own.right + gap, cy - h / 2], [own.left - gap - w, cy - h / 2],
      [own.left, own.top - gap - h], [own.right - w, own.top - gap - h], [own.left, own.bottom + gap], [own.right - w, own.bottom + gap],
    ];
    let best = spots[0], cost = Infinity;
    for (const [x, y] of spots) {
      const box = {left: x, top: y, right: x + w, bottom: y + h};
      let c = 0;
      for (const [id, r] of parts) if (id !== ids[i]) c += overlap(box, r);
      for (const t of taken) c += 4 * overlap(box, t);
      // Out of the cell is cut off: worse than covering a part.
      c += 8 * (w * h - overlap(box, {left: frame.left + 2, top: frame.top + 2, right: frame.right - 2, bottom: frame.bottom - 2}));
      if (c < cost - 0.5) {cost = c; best = [x, y];}
    }
    Object.assign(el.style, {left: `${(best[0] - origin.left) * unit}px`, top: `${(best[1] - origin.top) * unit}px`, transform: 'none'});
    taken.push({left: best[0], top: best[1], right: best[0] + w, bottom: best[1] + h});
  });
}

// The original demo cells are illustrations, never evidence of an agent run.
// TraceCanvas uses only the shared circuit renderer, with no illustrative cell.
export function CircuitScene({task, target, paused = false, time, traceComponent, traceValues, traceKeys, traceNotes, cell: customCell, onDuration, onTime, onError}: {
  task: string; target: string; paused?: boolean; time?: number; traceComponent?: string | null;
  /** Recorded state per part (set / do / read): applied to any property the element has, of the same type. */
  traceValues?: Record<string, Record<string, unknown>>;
  /** Keypad keys held down at this moment, per part. */
  traceKeys?: Record<string, string[]>;
  /** Labels pinned above parts for what was just set, done or read. */
  traceNotes?: TraceNote[];
  /** Drives the task's circuit with this cell instead of its scripted demo (e.g. a recorded emulator trace). */
  cell?: Cell;
  onDuration?: (duration: number) => void; onTime?: (time: number) => void; onError?: (message: string) => void;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const seek = useRef<((t: number) => void) | null>(null);
  const clock = useRef(0);
  const resume = useRef<(() => void) | null>(null);
  const controls = useRef({paused, time, onTime}); controls.current = {paused, time, onTime};
  const callbacks = useRef({onDuration, onError}); callbacks.current = {onDuration, onError};
  const [error, setError] = useState('');
  const board = demoBoard(target);
  const isTrace = traceComponent !== undefined;
  const selected = useRef(traceComponent); selected.current = traceComponent;
  const observations = useRef(traceValues); observations.current = traceValues;
  const heldKeys = useRef(traceKeys); heldKeys.current = traceKeys;
  const notes = useRef(traceNotes); notes.current = traceNotes;
  useEffect(() => {
    const box = outer.current!, root = host.current!;
    let dead = false, raf = 0, visible = false, mounted = false, last = 0, reported = 0, duration = 1;
    const abort = new AbortController();
    setError(''); clock.current = 0;
    const resize = new ResizeObserver(() => {root.style.transform = `scale(${box.clientWidth / 590})`;});
    resize.observe(box);
    const tick = (now: number) => {
      raf = 0;
      if (dead || !visible || !mounted) {last = 0; return;}
      if ((controls.current.paused || isTrace) && mounted) {seek.current?.(controls.current.time ?? clock.current); last = 0; return;}
      if (last) clock.current = (clock.current + Math.min(100, now - last)) % duration;
      last = now;
      seek.current?.(controls.current.time ?? clock.current);
      if (now - reported > 120) {controls.current.onTime?.(controls.current.time ?? clock.current); reported = now;}
      raf = requestAnimationFrame(tick);
    };
    resume.current = () => {if (visible && mounted && !raf && !controls.current.paused && !isTrace) raf = requestAnimationFrame(tick);};
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && mounted && !raf) raf = requestAnimationFrame(tick);
    }); seen.observe(box);
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      void (async () => {
        const [{mountCell}, registry, response] = await Promise.all([loadRuntime(), import('../../vendor/velxio/demo/cells/registry'), fetch(`${import.meta.env.BASE_URL}demo/circuits/${board}/${task}.json`, {signal: abort.signal})]);
        if (!response.ok) throw new Error('Circuit unavailable.');
        const circuit = await response.json() as CircuitLike;
        if (dead) return;
        // A trace highlights only the component named in the recorded event.
        const baseline = new Map<string, {el: Record<string, unknown>; property: string; value: unknown}>();
        const keysDown = new Set<Element>();
        const cell: Cell = isTrace ? {duration: 1, decor: {html: NOTES_HTML}, run(_t, view) {
          // Only replay what the record says the agent did or read, on properties
          // the visual element has. No inferred sensor/firmware behavior.
          for (const [id, fields] of Object.entries(observations.current ?? {})) {
            if (!circuit.components.some(c => c.id === id)) continue;
            const el = view.part<Record<string, unknown>>(id);
            for (const [property, value] of Object.entries(fields)) {
              if (!(property in el) || typeof el[property] !== typeof value) continue;
              const key = `${id}.${property}`;
              if (!baseline.has(key)) baseline.set(key, {el, property, value: el[property]});

            }
          }
          for (const [key, saved] of baseline) {
            const id = key.slice(0, key.indexOf('.'));
            const fields = observations.current?.[id];
            const value = fields && saved.property in fields ? fields[saved.property] : saved.value;
            if (saved.el[saved.property] !== value) saved.el[saved.property] = value;
          }
          // Keypad keys pressed and released as the agent did.
          const down = new Set<Element>();
          for (const [id, keys] of Object.entries(heldKeys.current ?? {})) {
            if (!circuit.components.some(c => c.id === id)) continue;
            const root = view.part<HTMLElement>(id).shadowRoot;
            for (const k of keys) {const key = root?.querySelector(`[data-key-name="${CSS.escape(k)}"]`); if (key) down.add(key);}
          }
          for (const key of keysDown) if (!down.has(key)) key.classList.remove('pressed');
          for (const key of down) key.classList.add('pressed');
          keysDown.clear(); down.forEach(k => keysDown.add(k));
          for (const wire of circuit.wires) if (selected.current && [wire.start.componentId, wire.end.componentId].includes(selected.current)) view.glowWire(wire.id, 1);
          // Labels beside the parts, sized to read the same at any cell scale.
          const layer = view.q<HTMLElement>('.trace-notes');
          const root = layer.closest<HTMLElement>('.cell-root');
          const scale = Number(root?.dataset.scale) || 1;
          const shown = (notes.current ?? []).filter(n => circuit.components.some(c => c.id === n.id));
          layer.replaceChildren(...shown.map(n => {
            const el = document.createElement('div');
            el.className = `trace-note ${n.tone}`;
            el.textContent = n.text;
            Object.assign(el.style, {fontSize: `${12 / scale}px`, padding: `${2 / scale}px ${6 / scale}px`, borderRadius: `${5 / scale}px`});
            return el;
          }));
          if (root && shown.length) placeNotes(root, layer, shown.map(n => n.id));
        }} : customCell ?? await registry.loadCell(board, task);
        if (dead) return;
        // mountCell draws the parts at 1:1 before it fits them to the cell; keep it hidden until then, then fade in.
        root.style.opacity = '0';
        const result = await mountCell(root, circuit, cell);
        if (dead) {root.replaceChildren(); return;}
        seek.current = result.seek; duration = cell.duration; mounted = true;
        result.seek(0); root.dataset.ready = 'true';
        root.style.transition = 'opacity 200ms ease-out'; requestAnimationFrame(() => {if (!dead) root.style.opacity = '';});
        callbacks.current.onDuration?.(duration);
        if (visible && !raf) raf = requestAnimationFrame(tick);
      })().catch(e => {if (!dead) {setError(e.message); callbacks.current.onError?.(e.message);}});
    }, {rootMargin: '100% 0px'}); near.observe(box);
    return () => {dead = true; abort.abort(); cancelAnimationFrame(raf); seen.disconnect(); near.disconnect(); resize.disconnect(); seek.current = null; resume.current = null; root.replaceChildren();};
  }, [task, board, isTrace, customCell]);
  useEffect(() => {
    if (time !== undefined) clock.current = time;
    seek.current?.(time ?? clock.current);
    resume.current?.();
  }, [time, paused, traceComponent, traceValues, traceKeys, traceNotes]);
  return <VStack ref={outer} role="img" aria-label={`${BOARDS[board].label}: ${task.replaceAll('_', ' ')} ${isTrace ? 'recorded interaction' : 'illustrative animation'}`} style={{position: 'relative', aspectRatio: '590 / 288', overflow: 'hidden', width: '100%'}}>
    <VStack ref={host} className="cell-root" style={artTheme} />
    {error && <Text role="alert">Animation unavailable: {error}</Text>}
  </VStack>;
}
export function TaskAnimation({task, target, compact = false, bare = false}: {task: string; target: string; compact?: boolean; bare?: boolean}) {
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(1);
  const [seekTime, setSeekTime] = useState<number>();
  useEffect(() => {setSeekTime(undefined); setTime(0); setDuration(1);}, [task, target]);
  return <VStack gap={2}>
    <CircuitScene key={`${task}/${target}`} task={task} target={target} paused={paused} time={seekTime} onDuration={setDuration} onTime={setTime} />
    {!bare && <HStack gap={2} hAlign="between" wrap="wrap"><Text type="supporting" color="secondary">{BOARDS[demoBoard(target)].label} · Illustration</Text><Button label={paused ? 'Play' : 'Pause'} variant="ghost" onClick={() => {setSeekTime(undefined); setPaused(v => !v);}} /></HStack>}
    {!compact && <input aria-label="Animation time" type="range" min={0} max={Math.max(0, duration - 1)} step={1} value={time} onChange={e => {const value = Number(e.target.value); setPaused(true); setSeekTime(value); setTime(value);}} style={{width: '100%', accentColor: 'var(--color-accent)'}} />}
  </VStack>;
}
