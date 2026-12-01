import {useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';
import {type Catalog, type Mode, type Run} from '../data';

export const LINKS = {
  paper: 'https://arxiv.org/abs/2611.21845',
  code: 'https://github.com/functions-lab/EmbedGym',
};
export const MEDIA = `${import.meta.env.BASE_URL}media/`;
// The paper's L1-C/L2-R/L3-I, named by how much EmbedGym the agent gets.
export const LEVELS: {mode: Mode; short: string; name: string; what: string; color: string}[] = [
  {mode: 'nosim', short: 'L1-C', name: 'No EmbedGym', what: 'Compile only', color: 'var(--embedgym-l1)'},
  {mode: 'sim_s', short: 'L2-R', name: 'Partial EmbedGym', what: 'Run + serial logs', color: 'var(--embedgym-l2)'},
  {mode: 'sim', short: 'L3-I', name: 'Full EmbedGym', what: 'Run + interact', color: 'var(--embedgym-l3)'},
];
export const shortModel = (name: string) => name.replace(' Super VL', '');
export const BLUES = [1, 2, 3, 4, 5].map(i => `var(--embedgym-blue-${i})`);
export const SLATES = [1, 2, 3, 4].map(i => `var(--embedgym-slate-${i})`);

/** Flips true once the element first comes near the viewport (a callback ref, so it also works for elements that mount late). */
export function useInView<T extends Element>(rootMargin = '0px'): [(el: T | null) => void, boolean] {
  const [el, setEl] = useState<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!el || seen) return;
    const io = new IntersectionObserver(([entry]) => {if (entry.isIntersecting) {setSeen(true); io.disconnect();}}, {rootMargin});
    io.observe(el);
    return () => io.disconnect();
  }, [el, rootMargin, seen]);
  return [setEl, seen];
}
export function useMedia(query: string) {
  const [match, setMatch] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setMatch(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);
  return match;
}
export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');
/** Scroll-in, once: true when the element's top has risen past 85% of the viewport (always under reduced motion). */
export function useReveal<T extends Element>(): [(el: T | null) => void, boolean] {
  const [ref, seen] = useInView<T>('0px 0px -15% 0px');
  const reduced = useReducedMotion();
  return [ref, seen || reduced];
}
/** Fade and slide in (`from` is the starting offset), the i-th item of a group a beat after the one before. */
export const rise = (seen: boolean, i = 0, from = 'translateY(1.25rem)'): CSSProperties => ({
  opacity: seen ? 1 : 0, transform: seen ? 'none' : from,
  transition: `opacity 500ms ease-out ${i * 160}ms, transform 650ms cubic-bezier(0.2, 0.7, 0.2, 1) ${i * 160}ms`,
});
/** SVG coordinate width: keeps chart text legible when the figure is phone-width. */
export const useChartWidth = () => useMedia('(max-width: 40rem)') ? 460 : 900;

export const passRate = (runs: Run[]) => runs.length ? 100 * runs.filter(r => r.verdict === 'pass').length / runs.length : null;
export const fmtPct = (v: number | null | undefined, digits = 1) => v == null ? '—' : `${v.toFixed(digits)}%`;
export const modelName = (catalog: Catalog, id: string) => catalog.models[id] ?? id;
export const runHref = (r: {target: string; mode: string; model: string; task: string}) => `#/run/${encodeURIComponent(`${r.target}/${r.mode}/${r.model}/${r.task}`)}`;

export const linear = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + (r1 - r0) * (v - d0) / ((d1 - d0) || 1);
export const logScale = (d0: number, d1: number, r0: number, r1: number) => {
  const f = linear(Math.log10(d0), Math.log10(d1), r0, r1);
  return (v: number) => f(Math.log10(v));
};

/** Section opening: numbered mono kicker, large title, at most one caption line. */
export function SectionHead({kicker, title, caption, id}: {kicker: string; title: string; caption?: ReactNode; id?: string}) {
  const [num, ...rest] = kicker.split(' · ');
  return <VStack gap={3}>
    <HStack gap={2} vAlign="center">
      {rest.length > 0 && <Text type="code" size="sm" weight="semibold" color="accent">{num}</Text>}
      {rest.length > 0 && <svg width="18" height="2" aria-hidden="true"><rect width="18" height="2" rx="1" fill="var(--color-accent)" opacity="0.35" /></svg>}
      <Text type="code" size="sm" color="secondary" style={{textTransform: 'uppercase', letterSpacing: '0.08em'}}>{rest.length ? rest.join(' · ') : num}</Text>
    </HStack>
    <Heading level={2} type="display-2" id={id} textWrap="balance" style={{maxWidth: '44rem'}}>{title}</Heading>
    {caption && <Text type="large" color="secondary" textWrap="pretty" style={{maxWidth: '44rem'}}>{caption}</Text>}
  </VStack>;
}

/** Card surface shared by every figure and panel. */
export const card: CSSProperties = {
  background: 'var(--color-background-card)', border: '1px solid var(--embedgym-card-border)',
  borderRadius: 'calc(var(--radius-container) * 1.5)', boxShadow: 'var(--embedgym-card-shadow)',
};
/** Every figure: a card with a title, an optional short line, and hover controls. Nothing else. */
export function FigureFrame({title, caption, controls, children}: {title?: string; caption?: ReactNode; controls?: ReactNode; children: ReactNode}) {
  const [ref, seen] = useReveal<HTMLDivElement>();
  return <VStack ref={ref} gap={5} padding={6} style={{...card, minWidth: 0, ...rise(seen)}}>
    {(title || controls) && <HStack gap={3} hAlign="between" vAlign="center" wrap="wrap">
      {title && <VStack gap={1} style={{minWidth: 0, flex: '1 1 16rem'}}>
        <Heading level={3} textWrap="balance">{title}</Heading>
        {caption && <Text type="supporting" textWrap="pretty">{caption}</Text>}
      </VStack>}
      {controls && <HStack gap={2} wrap="wrap" vAlign="center">{controls}</HStack>}
    </HStack>}
    {children}
  </VStack>;
}

/** Shared SVG text styles: recessive axes, tabular numbers. */
export const svgText = {
  axis: {fill: 'var(--color-text-secondary)', fontSize: 11.5, fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums', opacity: 0.8} as const,
  label: {fill: 'var(--color-text-primary)', fontSize: 13, fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'} as const,
  strong: {fill: 'var(--color-text-primary)', fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-family-body)', fontVariantNumeric: 'tabular-nums'} as const,
};
/** Horizontal gridline: recessive, dashed. */
export function GridLine({x1, x2, y}: {x1: number; x2: number; y: number}) {
  return <path d={`M${x1} ${y}H${x2}`} stroke="var(--embedgym-grid)" strokeDasharray="3 4" />;
}

/** A horizontal track with a filled bar, rounded data end. */
export function Meter({value, max = 100, color = 'var(--color-accent)', height = 8, marker}: {value: number; max?: number; color?: string; height?: number; marker?: number}) {
  const pct = Math.max(0, Math.min(100, 100 * value / max));
  return <VStack style={{position: 'relative', height, borderRadius: height, background: 'var(--embedgym-track)', overflow: 'hidden'}} aria-hidden="true">
    <VStack style={{position: 'absolute', insetBlock: 0, insetInlineStart: 0, width: `${pct}%`, background: color, borderRadius: height, transition: 'width 600ms cubic-bezier(.2,.7,.2,1)'}} />
    {marker != null && <VStack style={{position: 'absolute', insetBlock: 0, insetInlineStart: `${Math.min(99.5, 100 * marker / max)}%`, width: 2, background: 'var(--color-text-primary)', opacity: 0.6}} />}
  </VStack>;
}

/** Hover layer: a positioned tooltip card inside a relative container. */
export type Tip = {show: (e: ReactMouseEvent<Element>, content: ReactNode) => void; hide: () => void};
export function Plot({children, style}: {children: (tip: Tip) => ReactNode; style?: CSSProperties}) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{x: number; y: number; content: ReactNode; flip: boolean} | null>(null);
  // The last pointer event a mark answered; a move no mark answered (empty plot area) hides the tip.
  const answered = useRef<Event | null>(null);
  const show = useCallback((e: ReactMouseEvent<Element>, content: ReactNode) => {
    answered.current = e.nativeEvent;
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const x = e.clientX - r.left, y = e.clientY - r.top;
    setTip({x, y, content, flip: x > r.width * 0.6});
  }, []);
  const hide = useCallback(() => setTip(null), []);
  return <VStack ref={box} style={{position: 'relative', ...style}} onMouseLeave={hide}
    onMouseMove={e => {if (answered.current !== e.nativeEvent) setTip(null);}}>
    {children({show, hide})}
    {tip && <VStack gap={0.5} padding={2} role="tooltip" style={{
      position: 'absolute', left: tip.x, top: tip.y, transform: `translate(${tip.flip ? 'calc(-100% - 14px)' : '14px'}, -50%)`,
      pointerEvents: 'none', zIndex: 5, minWidth: '9rem', maxWidth: '18rem', ...card, boxShadow: 'var(--shadow-med)', borderRadius: 'var(--radius-element)',
    }}>{tip.content}</VStack>}
  </VStack>;
}
/** Standard tooltip body: a title line and label/value rows. */
export function TipBody({title, rows}: {title: ReactNode; rows: [ReactNode, ReactNode, string?][]}) {
  return <>
    <Text weight="semibold" size="sm">{title}</Text>
    {rows.map(([k, v, color], i) => <HStack key={i} gap={3} hAlign="between" vAlign="center">
      <HStack gap={1.5} vAlign="center">{color && <Swatch color={color} />}<Text type="supporting" size="sm">{k}</Text></HStack>
      <Text size="sm" weight="medium" hasTabularNumbers>{v}</Text>
    </HStack>)}
  </>;
}
export function Swatch({color, round}: {color: string; round?: boolean}) {
  return <svg width="10" height="10" aria-hidden="true" style={{flexShrink: 0}}>{round ? <circle cx="5" cy="5" r="5" fill={color} /> : <rect width="10" height="10" rx="3" fill={color} />}</svg>;
}
export function Legend({color, label, round}: {color: string; label: string; round?: boolean}) {
  return <HStack gap={1.5} vAlign="center"><Swatch color={color} round={round} /><Text type="supporting" size="sm">{label}</Text></HStack>;
}

/** Pill choices: hovering highlights a pill so it reads as clickable; a click, tap or Enter selects it. */
export function Choice({label, value, onChange, options, size = 'sm', dense = false}: {label: string; value: string; onChange: (value: string) => void; options: {value: string; label: string; color?: string}[]; size?: 'sm' | 'md'; dense?: boolean}) {
  const [hover, setHover] = useState<string | null>(null);
  return <HStack role="radiogroup" aria-label={label} gap={0.5} wrap="wrap" padding={0.5}
    style={{background: 'var(--embedgym-track)', borderRadius: 'calc(var(--radius-element) + 3px)'}}>
    {options.map(o => {
      const on = o.value === value, lit = !on && hover === o.value;
      return <HStack key={o.value} as="button" role="radio" aria-checked={on} gap={1.5} vAlign="center"
        onMouseEnter={() => setHover(o.value)} onMouseLeave={() => setHover(h => h === o.value ? null : h)} onClick={() => onChange(o.value)}
        paddingInline={size === 'md' ? 3 : dense ? 1.5 : 2} paddingBlock={size === 'md' ? 1.5 : 1}
        style={{border: 0, cursor: 'pointer', font: 'inherit', borderRadius: 'var(--radius-element)', whiteSpace: 'nowrap',
          background: on ? 'var(--color-background-card)' : lit ? 'color-mix(in srgb, var(--color-background-card) 55%, transparent)' : 'transparent', boxShadow: on ? 'var(--shadow-low)' : 'none',
          color: on || lit ? 'var(--color-text-primary)' : 'var(--color-text-secondary)', transition: 'background 150ms, color 150ms'}}>
        {o.color && <Swatch color={o.color} round />}
        <Text size={size === 'md' ? 'base' : 'sm'} weight={on ? 'semibold' : 'medium'} color="inherit">{o.label}</Text>
      </HStack>;
    })}
  </HStack>;
}
/** Model options for a hover pill row. */
export const modelChoices = (catalog: Catalog, all?: string) => [...(all ? [{value: '', label: all}] : []), ...Object.entries(catalog.models).map(([value, label]) => ({value, label: shortModel(label)}))];

/** Big tabular number with a small label underneath. */
export function Stat({value, label, color = 'var(--color-text-primary)'}: {value: ReactNode; label: ReactNode; color?: string}) {
  return <VStack gap={1}>
    <Text type="display-3" hasTabularNumbers style={{color, letterSpacing: '-0.02em'}}>{value}</Text>
    <Text color="secondary">{label}</Text>
  </VStack>;
}
