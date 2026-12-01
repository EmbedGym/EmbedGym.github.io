import {forwardRef, useState, type CSSProperties} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {type AvrTrace, type PathStep, type Row, VIDEO, fmt, fmtTime, hexAddr, isRun} from './trace';

const BASE = import.meta.env.BASE_URL;

/** A region of the real-board half of the side-by-side video, in video pixels. */
export type Crop = {x: number; y: number; w: number; h: number};
export const REAL_HALF: Crop = {x: 640, y: 0, w: 640, h: 1138};
export const REAL_BENCH: Crop = {x: 650, y: 230, w: 630, h: 560};

export const RealVideo = forwardRef<HTMLVideoElement, {crop?: Crop; style?: CSSProperties; loop?: boolean; autoPlay?: boolean; source?: {src: string; poster: string; width: number}}>(function RealVideo({crop = REAL_BENCH, style, loop = false, autoPlay = false, source = VIDEO}, ref) {
  return <VStack style={{position: 'relative', overflow: 'hidden', aspectRatio: `${crop.w} / ${crop.h}`, width: '100%', borderRadius: 'var(--radius-container)', background: 'var(--embedgym-slate-4)', ...style}}>
    <video ref={ref} src={`${BASE}${source.src}`} poster={`${BASE}${source.poster}`} muted playsInline preload="auto" loop={loop} autoPlay={autoPlay}
      aria-label="The same firmware on a real Arduino Mega"
      style={{position: 'absolute', width: `${100 * source.width / crop.w}%`, left: `${-100 * crop.x / crop.w}%`, top: `${-100 * crop.y / crop.h}%`, maxWidth: 'none'}} />
  </VStack>;
});

const KEYWORDS = /\b(void|char|int|const|bool|for|if|return|while|true|false)\b/g;
function CodeLine({text, small = false}: {text: string; small?: boolean}) {
  // Light syntax colouring: keywords, strings and numbers only.
  const parts: {t: string; c?: string}[] = [];
  let rest = text;
  const re = /("[^"]*"|'[^']*'|\b\d+\b|\b(?:void|char|int|const|bool|for|if|return|while|true|false)\b)/;
  while (rest) {
    const m = re.exec(rest);
    if (!m) {parts.push({t: rest}); break;}
    if (m.index) parts.push({t: rest.slice(0, m.index)});
    const tok = m[0];
    parts.push({t: tok, c: tok[0] === '"' || tok[0] === "'" ? 'var(--embedgym-signal)' : /\d/.test(tok[0]) ? 'var(--embedgym-verified)' : KEYWORDS.test(tok) ? 'var(--color-accent)' : undefined});
    KEYWORDS.lastIndex = 0;
    rest = rest.slice(m.index + tok.length);
  }
  return <>{parts.map((p, i) => <Text key={i} as="span" type="code" size="sm" style={{color: p.c}}>{p.t}</Text>)}</>;
}

/**
 * The sketch, scrolled so the active line sits in view. `heat` shades every line that did work
 * recently (instructions per line); `line` is the one executing now; `note` labels a line.
 */
export function SourcePanel({trace, line, heat, note, rows = 15}: {trace: AvrTrace; line: number; heat?: Map<number, number>; note?: {line: number; text: string}; rows?: number}) {
  const lh = 1.6; // rem per line
  const first = Math.max(0, Math.min(trace.source.length - rows, line - Math.ceil(rows / 2)));
  const peak = Math.max(1, ...(heat?.values() ?? []));
  return <VStack style={{position: 'relative', height: `${rows * lh}rem`, overflow: 'hidden', fontVariantLigatures: 'none'}}>
    <VStack style={{transform: `translateY(${-first * lh}rem)`, transition: 'transform 240ms ease'}}>
      {trace.source.map((text, i) => {
        const n = i + 1, on = n === line, warm = heat?.get(n) ?? 0;
        const shade = on ? 14 : warm ? Math.round(4 + 8 * Math.log1p(warm) / Math.log1p(peak)) : 0;
        return <HStack key={i} gap={3} vAlign="center" style={{height: `${lh}rem`, flexShrink: 0, paddingInline: 'var(--spacing-2)', borderRadius: 'var(--radius-element)',
          background: shade ? `color-mix(in srgb, var(--color-accent) ${shade}%, transparent)` : undefined, boxShadow: on ? 'inset 3px 0 0 var(--color-accent)' : undefined, transition: 'background 160ms'}}>
          <Text type="code" size="sm" color="secondary" hasTabularNumbers style={{width: '1.6rem', textAlign: 'right', flexShrink: 0, opacity: 0.6}}>{n}</Text>
          <Text type="code" size="sm" style={{whiteSpace: 'pre', flex: 1, minWidth: 0, overflow: 'hidden'}}><CodeLine text={text} /></Text>
          {note?.line === n && <Text type="code" size="sm" color="secondary" style={{flexShrink: 0, whiteSpace: 'nowrap'}}>{note.text}</Text>}
        </HStack>;
      })}
    </VStack>
  </VStack>;
}

const RUN_STYLE = {
  [-1]: {mark: '⏸', color: 'var(--embedgym-slate-3)'},
  [-2]: {mark: '↳', color: 'var(--color-accent)'},
} as Record<number, {mark: string; color: string}>;

/**
 * What the CPU executed, one row per instruction; a busy-wait or a library call is one row with
 * its instruction count. The row at `index` is executing now.
 */
export function SegmentTape({trace, rows, index, visible = 9, live, plain = false}: {trace: AvrTrace; rows: Row[]; index: number; visible?: number; live?: Row; plain?: boolean}) {
  const all = live ? [live] : rows;
  const at = live ? 0 : index;
  const lo = Math.max(0, Math.min(all.length - visible, at - Math.floor(visible / 2)));
  const shown = all.slice(lo, lo + visible);
  return <VStack gap={0} style={{minHeight: `${visible * 1.5}rem`}} vAlign={live ? 'center' : 'start'}>
    {shown.map((r, k) => {
      const i = lo + k, on = !plain && i === at, past = plain || i < at;
      const fg = on ? 'white' : undefined;
      const muted = on ? 'white' : 'var(--color-text-secondary)';
      const run = isRun(r) ? RUN_STYLE[r[0]] : null;
      return <HStack key={i} gap={3} vAlign="center" style={{height: '1.5rem', paddingInline: 'var(--spacing-2)', borderRadius: 'var(--radius-element)',
        background: on ? (run && r[0] === -1 ? 'var(--embedgym-slate-3)' : 'var(--color-accent)') : undefined, opacity: on || live || plain ? 1 : past ? 0.7 : 0.35}}>
        {isRun(r)
          ? <>
              <Text type="code" size="sm" weight="semibold" style={{width: '3.6rem', flexShrink: 0, textAlign: 'center', color: on ? 'white' : run!.color}}>{run!.mark}</Text>
              <Text type="code" size="sm" weight="semibold" style={{flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: on ? 'white' : r[0] === -1 ? 'var(--color-text-secondary)' : 'var(--color-text-primary)'}}>{r[0] === -1 ? r[5] : `${r[5]}()`}</Text>
              <Text type="code" size="sm" hasTabularNumbers style={{flexShrink: 0, color: muted}}>{fmt(r[3])} instr</Text>
              <Text type="code" size="sm" hasTabularNumbers style={{width: '4.2rem', textAlign: 'right', flexShrink: 0, color: muted}}>{(r[4] / 16).toFixed(1)} µs</Text>
            </>
          : (() => {
              const [text, , fn] = trace.asm[r[0]] ?? ['?', 0, ''];
              const [op, ...args] = text.split(' ');
              return <>
                <Text type="code" size="sm" hasTabularNumbers style={{width: '3.6rem', flexShrink: 0, color: muted}}>{hexAddr(r[0])}</Text>
                <Text type="code" size="sm" weight="semibold" style={{width: '3rem', flexShrink: 0, color: on ? 'white' : 'var(--color-accent)'}}>{op}</Text>
                <Text type="code" size="sm" style={{flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: fg}}>{args.join(' ')}</Text>
                <Text type="code" size="sm" hasTabularNumbers style={{flexShrink: 0, color: muted}}>{fn.length > 12 ? fn.slice(0, 11) + '…' : fn}</Text>
                {!plain && <Text type="code" size="sm" hasTabularNumbers style={{width: '4.2rem', textAlign: 'right', flexShrink: 0, color: muted}}>{(r[1] / 16).toFixed(1)} µs</Text>}
              </>;
            })()}
      </HStack>;
    })}
  </VStack>;
}

/** Logic-analyser view of the recorded pin changes, cursor at `cycle`. */
export function Waveform({trace, wave, cycle, span = wave.cycles, groups, width = 640}: {trace: AvrTrace; wave: AvrTrace['waves'][number]; cycle: number; span?: number; groups: {label: string; pins: string[]; color: string}[]; width?: number}) {
  const rowH = 22, labelW = 64, plotW = width - labelW - 8;
  const pins = groups.flatMap(g => g.pins.map(p => ({p, color: g.color, idx: trace.pins.indexOf(p)})));
  const x = (c: number) => labelW + plotW * Math.min(1, c / span);
  const height = pins.length * rowH + 10;
  return <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Pin levels recorded from the emulator" style={{display: 'block', overflow: 'visible'}}>
    {pins.map(({p, color, idx}, r) => {
      const y0 = r * rowH + 6, hi = y0 + 3, lo = y0 + rowH - 7;
      let d = '', prev: number | null = null;
      for (const [c, mask] of wave.log) {
        if (c > cycle) break;
        const v = (mask >> idx) & 1, yy = v ? hi : lo;
        d += prev === null ? `M${x(c)},${yy}` : prev !== v ? `H${x(c)}V${yy}` : '';
        prev = v;
      }
      d += `H${x(Math.min(cycle, span))}`;
      return <g key={p}>
        <text x={labelW - 10} y={y0 + rowH / 2} textAnchor="end" dominantBaseline="middle" style={{fill: 'var(--color-text-secondary)', fontSize: 11, fontFamily: 'var(--font-family-code)'}}>{p}</text>
        <line x1={labelW} x2={labelW + plotW} y1={lo} y2={lo} style={{stroke: 'var(--embedgym-grid)'}} />
        <path d={d} fill="none" style={{stroke: color, strokeWidth: 1.6}} />
      </g>;
    })}
    <line x1={x(cycle)} x2={x(cycle)} y1={0} y2={height} style={{stroke: 'var(--color-text-primary)', strokeOpacity: 0.35, strokeDasharray: '3 3'}} />
  </svg>;
}

/** Shared timeline: hover scrubs. Marks are drawn above the track. */
export function Scrubber({value, max, onScrub, onLeave, marks, label}: {value: number; max: number; onScrub: (v: number) => void; onLeave?: () => void; marks?: {at: number; label: string; color?: string}[]; label: string}) {
  const pick = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onScrub(Math.max(0, Math.min(max, (e.clientX - r.left) / r.width * max)));
  };
  return <VStack gap={1} onPointerMove={pick} onPointerDown={pick} onPointerLeave={onLeave} role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)} tabIndex={0}
    style={{cursor: 'ew-resize', paddingBlock: 'var(--spacing-1)', touchAction: 'none', userSelect: 'none'}}>
    <VStack style={{position: 'relative', height: 16}}>
      {marks?.map((m, i) => <Text key={i} type="code" size="sm" weight="semibold" style={{position: 'absolute', left: `${100 * m.at / max}%`, transform: 'translateX(-50%)', color: m.color ?? 'var(--color-text-secondary)'}}>{m.label}</Text>)}
    </VStack>
    <VStack style={{position: 'relative', height: 6, borderRadius: 6, background: 'var(--embedgym-track)'}}>
      <VStack style={{position: 'absolute', insetBlock: 0, left: 0, width: `${100 * value / max}%`, borderRadius: 6, background: 'var(--color-accent)'}} />
      <VStack style={{position: 'absolute', top: -4, left: `calc(${100 * value / max}% - 7px)`, width: 14, height: 14, borderRadius: 14, background: 'white', boxShadow: '0 0 0 2px var(--color-accent)'}} />
    </VStack>
  </VStack>;
}

/**
 * The sketch with the lines one key press ran: numbered in execution order, each with its
 * instruction count and time. Lines it did not run are dimmed. Hovering a run line opens the
 * instructions it executed. `upTo` reveals the path one line at a time (the current line is marked).
 */
export function CodePath({trace, path, ranges, upTo, waitLine, waitNote, columns = 2, dense = false}: {
  trace: AvrTrace; path: PathStep[]; ranges: [number, number][]; upTo?: number; waitLine?: number; waitNote?: string; columns?: 1 | 2; dense?: boolean;
}) {
  const lh = dense ? '1.22rem' : '1.55rem';
  const [hover, setHover] = useState<number | null>(null);
  const shown = upTo == null ? path : path.slice(0, upTo + 1);
  const byLine = new Map(shown.map(s => [s.line, s]));
  const current = upTo == null ? null : path[upTo]?.line;
  return <HStack gap={4} vAlign="start" style={{fontVariantLigatures: 'none', flexDirection: columns === 2 ? 'row' : 'column'}}>
    {ranges.map(([a, b]) => <VStack key={a} gap={0} style={{flex: columns === 2 ? '1 1 0' : '0 0 auto', width: columns === 2 ? undefined : '100%', minWidth: 0}}>
      {trace.source.slice(a - 1, b).map((text, k) => {
        const n = a + k, step = byLine.get(n), on = n === current, wait = n === waitLine;
        return <HStack key={n} gap={2} vAlign="center" onMouseEnter={() => setHover(step ? n : null)} onMouseLeave={() => setHover(null)}
          style={{position: 'relative', height: lh, paddingInline: 'var(--spacing-1)', borderRadius: 'var(--radius-element)',
            background: on ? 'color-mix(in srgb, var(--color-accent) 16%, transparent)' : step ? 'color-mix(in srgb, var(--color-accent) 6%, transparent)' : undefined,
            boxShadow: on ? 'inset 3px 0 0 var(--color-accent)' : undefined, opacity: step || wait ? 1 : 0.42, cursor: step ? 'default' : undefined, transition: 'background 150ms, opacity 150ms'}}>
          <Text type="code" size="sm" weight="semibold" hasTabularNumbers style={{width: '1.3rem', height: '1.3rem', flexShrink: 0, borderRadius: '1.3rem', display: 'grid', placeItems: 'center',
            background: step ? 'var(--color-accent)' : undefined, color: 'white', fontSize: 10}}>{step ? step.order : ''}</Text>
          <Text type="code" size="sm" color="secondary" hasTabularNumbers style={{width: '1.4rem', textAlign: 'right', flexShrink: 0, opacity: 0.6}}>{n}</Text>
          <Text type="code" size="sm" style={{whiteSpace: 'pre', flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis'}}><CodeLine text={text} small={dense} /></Text>
          {step && !(wait && waitNote) && <Text type="code" size="sm" color="secondary" hasTabularNumbers style={{flexShrink: 0, whiteSpace: 'nowrap'}}>{fmt(step.instructions)} · {fmtTime(step.cycles)}</Text>}
          {wait && waitNote && <Text type="code" size="sm" color="secondary" style={{flexShrink: 0, whiteSpace: 'nowrap'}}>{waitNote}</Text>}
          {hover === n && step && <VStack gap={1} padding={2} style={{position: 'absolute', top: '100%', left: '2.6rem', right: 0, zIndex: 5, background: 'var(--color-background-body)',
            border: '1px solid var(--embedgym-card-border)', borderRadius: 'var(--radius-container)', boxShadow: 'var(--shadow-high)', pointerEvents: 'none'}}>
            <SegmentTape trace={trace} rows={step.rows} index={-1} visible={Math.min(8, step.rows.length)} plain />
            {step.rows.length > 8 && <Text type="code" size="sm" color="secondary">+ {step.rows.length - 8} more rows</Text>}
          </VStack>}
        </HStack>;
      })}
    </VStack>)}
  </HStack>;
}
