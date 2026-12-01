import {useEffect, useRef, type ReactNode} from 'react';
import {VStack} from '@astryxdesign/core/Layout';
import {Section} from '@astryxdesign/core/Section';
import {type Catalog} from '../data';
import {Hero} from '../home/Hero';
import {Gap} from '../home/Gap';
import {SimToReal} from '../home/SimToReal';
import {HowItWorks} from '../home/HowItWorks';
import {BenchmarkAtlas} from '../home/BenchmarkAtlas';
import {Pipeline} from '../home/Pipeline';
import {Results} from '../home/Results';
import {Findings} from '../home/Findings';
import {Levels} from '../home/Levels';
import {Physical} from '../home/Physical';
import {Cite} from '../home/GetStarted';

export default function Home({catalog, section}: {catalog: Catalog; section: string | null}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!section) return;
    const el = root.current?.querySelector(`[data-anchor="${section}"]`);
    if (el) requestAnimationFrame(() => el.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start'}));
  }, [section]);
  return <VStack ref={root} gap={0}>
    <Hero catalog={catalog} />
    <Block anchor="sim-to-real"><SimToReal /></Block>
    <Block anchor="system"><Gap /></Block>
    <Block><HowItWorks catalog={catalog} /></Block>
    <Block anchor="benchmark"><BenchmarkAtlas catalog={catalog} /></Block>
    <Block anchor="levels"><Levels /></Block>
    <Block anchor="results"><VStack gap={6}><Results catalog={catalog} /><Findings catalog={catalog} /></VStack></Block>
    <Block anchor="scaling"><Pipeline /></Block>
    <Block anchor="validation"><Physical /></Block>
    <Block anchor="cite"><Cite /></Block>
  </VStack>;
}

function Block({anchor, children}: {anchor?: string; children: ReactNode}) {
  return <Section padding={0} paddingBlock={10} variant="transparent">
    <VStack data-anchor={anchor} style={{scrollMarginTop: '5rem'}}>{children}</VStack>
  </Section>;
}
