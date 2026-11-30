import {useEffect, useRef, type ReactNode} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {Section} from '@astryxdesign/core/Section';
import {type Catalog} from '../data';
import {Hero} from '../home/Hero';
import {Gap} from '../home/Gap';
import {HowItWorks} from '../home/HowItWorks';
import {BenchmarkAtlas} from '../home/BenchmarkAtlas';
import {Pipeline} from '../home/Pipeline';
import {Results} from '../home/Results';
import {Findings} from '../home/Findings';
import {Levels} from '../home/Levels';
import {Physical} from '../home/Physical';
import {Cite} from '../home/GetStarted';

// Each block names the header chapter it belongs to; the header highlights the
// chapter whose block sits under the sticky header.
export default function Home({catalog, section, onChapter}: {catalog: Catalog; section: string | null; onChapter: (id: string) => void}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!section) return;
    const el = root.current?.querySelector(`[data-anchor="${section}"]`);
    if (el) requestAnimationFrame(() => el.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'}));
  }, [section]);
  useEffect(() => {
    const blocks = [...(root.current?.querySelectorAll<HTMLElement>('[data-chapter]') ?? [])];
    const visible = new Map<Element, boolean>();
    const io = new IntersectionObserver(entries => {
      for (const e of entries) visible.set(e.target, e.isIntersecting);
      const first = blocks.find(b => visible.get(b));
      const id = first?.dataset.chapter ?? ''; onChapter(id === 'none' ? '' : id);
    }, {rootMargin: '-80px 0px -55% 0px'});
    blocks.forEach(b => io.observe(b));
    return () => {io.disconnect(); onChapter('');};
  }, [onChapter]);
  return <VStack ref={root} gap={0}>
    <Hero catalog={catalog} />
    <Block chapter="system" anchor="system"><Gap /></Block>
    <Block chapter="system"><HowItWorks catalog={catalog} /></Block>
    <Block chapter="levels" anchor="levels"><Levels catalog={catalog} /></Block>
    <Block chapter="results" anchor="results"><VStack gap={6}><Results catalog={catalog} /><Findings catalog={catalog} /></VStack></Block>
    <Block chapter="benchmark" anchor="benchmark"><VStack gap={6}><BenchmarkAtlas catalog={catalog} /><Pipeline /></VStack></Block>
    <Block chapter="validation" anchor="validation"><Physical /></Block>
    <Block chapter="" anchor="cite"><Cite /></Block>
  </VStack>;
}

function Block({chapter, anchor, children}: {chapter: string; anchor?: string; children: ReactNode}) {
  return <Section padding={0} paddingBlock={10} variant="transparent">
    <VStack data-chapter={chapter || 'none'} data-anchor={anchor} style={{scrollMarginTop: '5rem'}}>{children}</VStack>
  </Section>;
}
