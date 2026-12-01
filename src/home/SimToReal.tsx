import {useEffect, useMemo, useRef, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {CircuitScene} from '../components/TaskAnimation';
import {LoadState} from '../components/ResearchUI';
import {SectionHead, card, rise, useMedia, useReducedMotion, useReveal} from './shared';
import {type Focus, type WaterTrace, simAt, useWaterTrace, waterCell} from '../teaser/water';

// The real bench (breadboard, glass with the probe, and the pour), cut at native resolution from
// the paper's side-by-side clip by scripts/export-crop.swift.
const BENCH = {src: 'media/teaser_water_bench.mp4', poster: 'media/teaser_water_bench.jpg', w: 1080, h: 1150};
// Where each part sits in the clip (pixels), ringed while its signal is changing.
const SPOT: Partial<Record<Focus, [number, number, number, number]>> = {
  read: [85, 545, 185, 165],
  button: [516, 194, 60, 62],
  show: [620, 36, 228, 230],
};
const HOLD = 0.7; // seconds a changed signal stays lit
const ROW = '1.9rem';
const KEYWORDS = /^(int|bool|for|void|const|if|true|false)$/;

type Pass = WaterTrace['iterations'][number] & {on: number};
/** A signal drawn on the row of the line that reads or writes it. */
type Track = {line: number; wires: Focus; max: number; value: (p: Pass) => number; label: (v: number) => string; digital?: boolean};

/** Home teaser: one water-level sketch, emulated and on a real Uno, on the real board's clock. */
export function SimToReal() {
  const trace = useWaterTrace();
  return <VStack gap={8}>
    <SectionHead kicker="Sim to real" title="Simulating real code line by line"
      caption="EmbedGym and the physical Arduino Uno run the exact same compiled instructions in sync." />
    {trace.data ? <Teaser trace={trace.data} /> : <LoadState error={trace.error} retry={trace.retry} />}
  </VStack>;
}

function CodeText({text, bold, muted = false}: {text: string; bold: boolean; muted?: boolean}) {
  const grey = 'var(--embedgym-slate-2)';
  return <Text type="code" size="sm" weight={bold ? 'bold' : 'normal'} style={{whiteSpace: 'pre', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', color: muted ? grey : undefined}}>
    {text.split(/(\s+|[(),;!&=])/).map((tok, i) => <Text key={i} as="span" type="code" size="sm" weight={bold ? 'bold' : 'normal'} style={{color: muted ? grey : KEYWORDS.test(tok) ? 'var(--color-accent)' : /^\d+$/.test(tok) ? 'var(--embedgym-verified)' : undefined}}>{tok}</Text>)}
  </Text>;
}

function Teaser({trace}: {trace: WaterTrace}) {
  const narrow = useMedia('(max-width: 56rem)');
  const video = useRef<HTMLVideoElement>(null);
  const [videoT, setVideoT] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const reduced = useReducedMotion();
  const [cardRef, cardSeen] = useReveal<HTMLDivElement>();
  // Start from 0 s once the figure's top reaches 60% of the way up the viewport; stop once it has
  // left the screen, so the next visit starts over.
  const frame = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = frame.current!;
    const arrive = new IntersectionObserver(([e]) => {if (e.isIntersecting) setVisible(true);}, {rootMargin: '0px 0px -40% 0px'});
    const leave = new IntersectionObserver(([e]) => {if (!e.isIntersecting) setVisible(false);});
    arrive.observe(el); leave.observe(el);
    return () => {arrive.disconnect(); leave.disconnect();};
  }, []);
  useEffect(() => {
    const v = video.current;
    if (v && visible) {v.currentTime = 0; setVideoT(0);}
  }, [visible]);
  const focusRef = useRef<Focus[]>([]);
  const cell = useMemo(() => waterCell(trace, focusRef), [trace]);
  const L = trace.lines;
  const vt = (t: number) => (t - trace.videoOffsetMs) / 1000;

  // The recorded passes, plus the on/off state the toggle leaves behind (from the presses read).
  const passes: Pass[] = useMemo(() => {
    let on = 1, was = 0;
    return trace.iterations.map(it => {if (it.pressed && !was) on = 1 - on; was = it.pressed; return {...it, on};});
  }, [trace]);
  const tracks: Track[] = useMemo(() => [
    {line: L.read, wires: 'read', max: 1023, value: p => p.level, label: v => `level = ${v}`},
    {line: L.button, wires: 'button', max: 1, value: p => p.pressed, label: v => `pressed = ${v ? 'true' : 'false'}`, digital: true},
    {line: L.button + 2, wires: 'none', max: 1, value: p => p.on, label: v => `on = ${v ? 'true' : 'false'}`, digital: true},
    {line: L.show, wires: 'show', max: 8, value: p => p.rows, label: v => `${v} of 8 rows lit`},
  ], [L]);
  const entered = useMemo(() => passes.slice(1).map((p, i) => {
    const before = new Set(passes[i].path.map(q => q[0]));
    return {at: vt(p.t), lines: [...new Set(p.path.map(q => q[0]))].filter(n => !before.has(n))};
  }).filter(e => e.lines.length), [passes]); // eslint-disable-line react-hooks/exhaustive-deps
  const edges = useMemo(() => tracks.map(tr => passes.filter((p, i) => i > 0 && tr.value(p) !== tr.value(passes[i - 1])).map(p => vt(p.t))), [passes, tracks]); // eslint-disable-line react-hooks/exhaustive-deps

  const paths = useMemo(() => {
    const out = new Map<string, string>();
    const xs = (v: number) => 1000 * v / trace.videoSeconds;
    for (const tr of tracks) for (const height of [24]) {
      const pts = passes.filter(p => vt(p.t) >= -0.3).map(p => [Math.max(0, xs(vt(p.t))), 3 + (height - 6) * (1 - Math.min(1, tr.value(p) / tr.max))] as const);
      out.set(`${tr.line}/${height}`, pts.map(([px, py], i) => (i ? `H${px}V${py}` : `M0,${py}`)).join('') + 'H1000');
    }
    return out;
  }, [passes, tracks]); // eslint-disable-line react-hooks/exhaustive-deps
  const tickSvg = useMemo(() => <svg viewBox="0 0 1000 20" preserveAspectRatio="none" width="100%" height={20} aria-hidden="true" style={{display: 'block'}}>
    {passes.filter(p => vt(p.t) >= 0).map(p => <line key={p.t} x1={1000 * vt(p.t) / trace.videoSeconds} x2={1000 * vt(p.t) / trace.videoSeconds} y1={5} y2={15} vectorEffect="non-scaling-stroke" style={{stroke: 'var(--embedgym-slate-2)'}} />)}
  </svg>, [passes]); // eslint-disable-line react-hooks/exhaustive-deps

  // One clock: the real-board video, always at 1×. Hovering the signals scrubs it.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.loop = true;
    if (scrubbing || !visible || reduced) v.pause(); else void v.play().catch(() => {});
    if (!visible) return;
    let raf = 0;
    const tick = () => {setVideoT(v.currentTime); raf = requestAnimationFrame(tick);};
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scrubbing, visible, reduced]);

  const simT = simAt(trace, videoT);
  let pass = passes[0];
  for (const p of passes) {if (p.t > simT) break; pass = p;}
  const litTracks = tracks.filter((_, k) => edges[k].some(e => videoT >= e && videoT < e + HOLD));
  // Also light the lines a pass ran that the pass before it skipped: a branch just taken.
  const lit = new Set([...litTracks.map(tr => tr.line), ...entered.filter(e => videoT >= e.at && videoT < e.at + HOLD).flatMap(e => e.lines)]);
  focusRef.current = litTracks.map(tr => tr.wires);
  const byLine = new Map(tracks.map(tr => [tr.line, tr]));
  // The lines the current pass actually ran (from the recorded path).
  const ran = new Set(pass.path.map(p => p[0]));
  const scrub = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const v = Math.max(0, Math.min(trace.videoSeconds - 0.01, (e.clientX - r.left) / r.width * trace.videoSeconds));
    setScrubbing(true);
    if (video.current) video.current.currentTime = v;
    setVideoT(v);
  };
  const lines = trace.source.slice(L.loopFrom - 1, L.loopTo).map((text, k) => ({n: L.loopFrom + k, text}));

  const wave = (tr: Track, height: number) => {
    const d = paths.get(`${tr.line}/${height}`)!;
    return <svg viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" width="100%" height={height} role="img" aria-label={`${tr.label(tr.value(pass))} over time`} style={{display: 'block', overflow: 'visible'}}>
      {!tr.digital && <path d={`${d}V${height}H0Z`} style={{fill: 'color-mix(in srgb, var(--color-accent) 12%, transparent)'}} />}
      <path d={d} fill="none" vectorEffect="non-scaling-stroke" style={{stroke: 'var(--color-accent)', strokeWidth: lit.has(tr.line) ? 2.6 : 1.7}} />
    </svg>;
  };
  const ticks = tickSvg;
  const playhead = <>
    <VStack aria-hidden="true" style={{position: 'absolute', top: 0, bottom: 0, left: `${100 * videoT / trace.videoSeconds}%`, width: 2, marginLeft: -1, background: 'var(--color-text-primary)', pointerEvents: 'none'}} />
    <Text type="code" size="sm" weight="semibold" hasTabularNumbers style={{position: 'absolute', bottom: -20, left: `${100 * videoT / trace.videoSeconds}%`, transform: `translateX(-${100 * videoT / trace.videoSeconds}%)`, pointerEvents: 'none'}}>{videoT.toFixed(2)} s</Text>
  </>;

  const frac = videoT / trace.videoSeconds;

  return <VStack ref={frame} gap={6}>
    <HStack ref={cardRef} gap={5} vAlign="stretch" padding={narrow ? 3 : 5} wrap={narrow ? 'wrap' : 'nowrap'} style={{...card, ...rise(cardSeen)}}>
      {/* Left: the emulated board above the real one, on one clock. */}
      <VStack gap={3} style={{flex: narrow ? '1 1 100%' : '0 0 clamp(15rem, 21vw, 19rem)', minWidth: 0}}>
        <VStack gap={1.5}>
          <Text type="code" size="sm" weight="semibold" color="secondary">EMBEDGYM · {trace.emulator}</Text>
          <VStack padding={1.5} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
            <CircuitScene task="teaser_water_matrix" target="atmega328p_arduino" cell={cell} paused time={simT} />
          </VStack>
        </VStack>
        <VStack gap={1.5} style={{flex: 1, minHeight: 0}}>
          <HStack hAlign="between"><Text type="code" size="sm" weight="semibold" color="secondary">REAL · ARDUINO UNO</Text><Text type="code" size="sm" color="secondary" hasTabularNumbers>{videoT.toFixed(2)} s</Text></HStack>
          <BenchVideo videoRef={video} lit={litTracks.map(tr => tr.wires)} fill={!narrow} />
        </VStack>
      </VStack>

      {/* Right: the real loop(); every line that reads or drives a pin carries its signal over the clip. */}
      <VStack gap={1.5} style={{flex: '1 1 0', minWidth: 0}}>
      <Text type="code" size="sm" weight="semibold" color="secondary">CODE · loop()</Text>
      <HStack gap={0} vAlign="center" style={{flex: 1, minWidth: 0, background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)', padding: 'var(--spacing-3)', paddingBlockEnd: narrow ? undefined : 'var(--spacing-6)', fontVariantLigatures: 'none'}}>
        <VStack gap={0} style={{flex: narrow ? '1 1 100%' : '0 0 auto', minWidth: 0}}>
          {lines.map(({n, text}) => {
            const tr = byLine.get(n), on = lit.has(n);
            const skipped = !ran.has(n) && /[^\s{}]/.test(text) && !/^void /.test(text.trim());
            return <HStack key={n} gap={2} vAlign="center" style={{height: ROW, paddingInline: 'var(--spacing-2)', borderRadius: 'var(--radius-element)',
              background: on ? 'color-mix(in srgb, var(--color-accent) 14%, transparent)' : undefined}}>
              <Text type="code" size="sm" weight={on ? 'bold' : 'normal'} hasTabularNumbers style={{width: '1.5rem', textAlign: 'right', flexShrink: 0, color: on ? 'var(--color-text-primary)' : 'var(--color-text-secondary)', opacity: on ? 1 : 0.6}}>{n}</Text>
              <CodeText text={text} bold={on} muted={skipped} />
              {narrow && tr && <Text type="code" size="sm" weight="semibold" hasTabularNumbers style={{flexShrink: 0, whiteSpace: 'nowrap', color: on ? 'var(--color-text-primary)' : 'var(--color-text-secondary)'}}>{tr.label(tr.value(pass))}</Text>}
            </HStack>;
          })}
        </VStack>
        {!narrow && <VStack gap={0} onPointerMove={scrub} onPointerDown={scrub} onPointerLeave={() => setScrubbing(false)} role="slider" aria-label="Video time" aria-valuemin={0} aria-valuemax={trace.videoSeconds} aria-valuenow={+videoT.toFixed(2)} tabIndex={0}
          style={{position: 'relative', flex: '1 1 0', minWidth: '12rem', marginInlineStart: 'var(--spacing-4)', cursor: 'ew-resize', touchAction: 'none', userSelect: 'none'}}>
          {lines.map(({n}) => {
            const tr = byLine.get(n);
            return <VStack key={n} vAlign="center" style={{position: 'relative', height: ROW}}>
              {tr ? wave(tr, 24) : n === L.wait ? ticks : null}
              {/* The value at the playhead rides beside it, on the side with room. */}
              {tr && <Text type="code" size="sm" weight="semibold" hasTabularNumbers style={{position: 'absolute', top: -2, whiteSpace: 'nowrap', pointerEvents: 'none',
                ...(frac < 0.6 ? {left: `calc(${frac * 100}% + 6px)`} : {right: `calc(${(1 - frac) * 100}% + 6px)`}),
                paddingInline: 4, borderRadius: 'var(--radius-element)', background: lit.has(n) ? 'var(--color-accent)' : 'var(--embedgym-highlight)', color: lit.has(n) ? 'white' : 'var(--color-text-secondary)'}}>{tr.label(tr.value(pass))}</Text>}
            </VStack>;
          })}
          {playhead}
        </VStack>}
      </HStack>
      {narrow && <VStack gap={1} onPointerMove={scrub} onPointerDown={scrub} onPointerLeave={() => setScrubbing(false)} role="slider" aria-label="Video time" aria-valuemin={0} aria-valuemax={trace.videoSeconds} aria-valuenow={+videoT.toFixed(2)} tabIndex={0}
        style={{position: 'relative', touchAction: 'none', userSelect: 'none', paddingBlock: 'var(--spacing-2) var(--spacing-5)'}}>
        {tracks.map(tr => <VStack key={tr.line} gap={0.5}>
          <Text type="code" size="sm" color={lit.has(tr.line) ? undefined : 'secondary'} style={{color: lit.has(tr.line) ? 'var(--color-accent)' : undefined}}>line {tr.line} · {tr.label(tr.value(pass))}</Text>
          {wave(tr, 24)}
        </VStack>)}
        {ticks}
        {playhead}
      </VStack>}
      </VStack>
    </HStack>
  </VStack>;
}

/**
 * The real bench, filling whatever height the column leaves (cropped from the bottom when short),
 * with a ring on each part whose signal is changing.
 */
function BenchVideo({videoRef, lit, fill}: {videoRef: React.RefObject<HTMLVideoElement | null>; lit: Focus[]; fill: boolean}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({w: 0, h: 0});
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({w: e.contentRect.width, h: e.contentRect.height}));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);
  // object-fit: cover, anchored at the top: the same transform places the rings.
  const scale = Math.max(size.w / BENCH.w, size.h / BENCH.h) || 0;
  const dx = (size.w - BENCH.w * scale) / 2;
  const base = import.meta.env.BASE_URL;
  return <VStack ref={box} style={{position: 'relative', overflow: 'hidden', borderRadius: 'var(--radius-container)', background: 'var(--embedgym-slate-4)',
    ...(fill ? {flex: 1, minHeight: '14rem'} : {aspectRatio: `${BENCH.w} / ${Math.round(BENCH.h * 0.8)}`})}}>
    <video ref={videoRef} src={`${base}${BENCH.src}`} poster={`${base}${BENCH.poster}`} muted playsInline preload="auto" aria-label="The same firmware on a real Arduino Uno"
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top'}} />
    {lit.map(f => {
      const r = SPOT[f];
      return r && <VStack key={f} aria-hidden="true" style={{position: 'absolute', left: dx + r[0] * scale, top: r[1] * scale, width: r[2] * scale, height: r[3] * scale,
        borderRadius: 'var(--radius-element)', boxShadow: '0 0 0 3px var(--color-accent), 0 0 18px 4px color-mix(in srgb, var(--color-accent) 60%, transparent)', pointerEvents: 'none'}} />;
    })}
  </VStack>;
}
