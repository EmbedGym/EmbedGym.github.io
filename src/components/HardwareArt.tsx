import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {useEffect, useRef, useState} from 'react';
import {loadPartElements} from './TaskAnimation';

type Art = Record<string, {url?: string; source?: string; tag?: string}>;
let artRequest: Promise<Art> | undefined;
/** Part id -> artwork manifest, fetched once and shared. */
export function usePartArt() {
  const [art, setArt] = useState<Art>({});
  useEffect(() => {
    let active = true;
    artRequest ??= fetch(`${import.meta.env.BASE_URL}hardware/manifest.json`).then(r => {if (!r.ok) throw new Error('Artwork unavailable'); return r.json();}).catch(() => {artRequest = undefined; return {};});
    artRequest.then(value => {if (active) setArt(value);});
    return () => {active = false;};
  }, []);
  return art;
}
export const artUrl = (art: Art, part: string) => art[part]?.url ? `${import.meta.env.BASE_URL}${art[part].url}` : null;

/**
 * A part drawn by the same custom element the circuits use, scaled to fit the box.
 * Falls back to the exported SVG for parts without an element (the boards).
 */
export function PartArt({id, height, maxWidth = '100%', label}: {id: string; height: string; maxWidth?: string; label?: string}) {
  const art = usePartArt();
  const tag = art[id]?.tag;
  const box = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    if (!tag) return;
    let dead = false;
    const root = host.current!, frame = box.current!;
    let el: HTMLElement | null = null;
    const fit = () => {
      if (!el) return;
      const w = el.offsetWidth, h = el.offsetHeight;
      if (w && h) setScale(Math.min(frame.clientWidth / w, frame.clientHeight / h, 3));
    };
    const resize = new ResizeObserver(fit);
    loadPartElements().then(async () => {
      if (dead) return;
      await customElements.whenDefined(tag);
      el = document.createElement(tag);
      el.style.display = 'block';
      root.replaceChildren(el);
      await (el as HTMLElement & {updateComplete?: Promise<unknown>}).updateComplete;
      if (dead) return;
      requestAnimationFrame(fit);
      resize.observe(frame); resize.observe(el);
    });
    return () => {dead = true; resize.disconnect(); root.replaceChildren(); setScale(0);};
  }, [tag]);
  const url = artUrl(art, id);
  if (!tag) return url ? <img src={url} alt={label ?? ''} loading="lazy" style={{height, maxWidth, objectFit: 'contain'}} /> : null;
  return <VStack ref={box} role="img" aria-label={label} hAlign="center" vAlign="center" style={{height, width: maxWidth, maxWidth: '100%', overflow: 'hidden', pointerEvents: 'none'}}>
    <VStack ref={host} style={{transform: `scale(${scale})`, opacity: scale ? 1 : 0, transition: 'opacity 200ms', flexShrink: 0}} />
  </VStack>;
}
export function PartStrip({parts}: {parts: string[]}) {
  const art = usePartArt();
  return <HStack gap={4} wrap="wrap" vAlign="center">{parts.map(part => <VStack gap={1} hAlign="center" key={part}>
    {art[part] && <img src={`${import.meta.env.BASE_URL}${art[part].url}`} alt={`${part} component`} loading="lazy" style={{height: 'var(--embedgym-part-height)', maxWidth: 'var(--embedgym-part-width)', objectFit: 'contain'}} />}
    <Text type="supporting">{part}</Text>
  </VStack>)}</HStack>;
}
