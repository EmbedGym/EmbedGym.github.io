import {Fragment, useMemo, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {type Catalog, type Mode, type Run, mean, useData} from '../data';
import {Choice, LEVELS, Meter, SectionHead, card, fmtPct, passRate, shortModel, useMedia} from '../home/shared';
import {TARGET_SHORT} from '../home/Results';
import {Baselines, CostChart} from '../home/Findings';
import type {Findings} from '../home/findingsData';

type SortKey = 'sim' | 'gain' | 'cost';

export default function Leaderboard({catalog, runs}: {catalog: Catalog; runs: Run[]}) {
  const [target, setTarget] = useState('');
  const [framework, setFramework] = useState('');
  const [sort, setSort] = useState<SortKey>('sim');
  const findings = useData<Findings>('findings.json');
  const narrow = useMedia('(max-width: 48rem)');
  const rows = useMemo(() => {
    const fw = (id: string) => catalog.targets.find(t => t.id === id)?.framework;
    const scoped = runs.filter(r => (!target || r.target === target) && (!framework || fw(r.target) === framework));
    return Object.entries(catalog.models).map(([id, name]) => {
      const mine = scoped.filter(r => r.model === id);
      const rate = Object.fromEntries(LEVELS.map(l => [l.mode, passRate(mine.filter(r => r.mode === l.mode)) ?? 0])) as Record<Mode, number>;
      const full = mine.filter(r => r.mode === 'sim');
      return {id, name: shortModel(name), rate, gain: rate.sim - rate.nosim, cost: mean(full.map(r => r.cost)), steps: mean(full.map(r => r.rounds))};
    }).sort((a, b) => sort === 'cost' ? (a.cost ?? 1) - (b.cost ?? 1) : sort === 'gain' ? b.gain - a.gain : b.rate.sim - a.rate.sim);
  }, [runs, catalog, target, framework, sort]);
  const cols = narrow ? 'minmax(7rem, 1.2fr) repeat(3, minmax(0, 1fr))' : 'minmax(10rem, 1.4fr) repeat(3, minmax(0, 1.2fr)) repeat(3, minmax(0, 0.6fr))';
  const head = (label: string, align: 'start' | 'end' = 'start') => <Text type="code" size="xsm" color="secondary" justify={align} style={{textTransform: 'uppercase', letterSpacing: '0.06em'}}>{label}</Text>;
  return <VStack gap={8}>
    <SectionHead kicker="Leaderboard" title="8 models × 598 tasks × 3 levels" />
    <VStack gap={2}>
      <Choice label="Board" value={target} onChange={setTarget} options={[{value: '', label: 'All boards'}, ...catalog.targets.map(t => ({value: t.id, label: TARGET_SHORT[t.id] ?? t.mcu}))]} />
      <HStack gap={2} wrap="wrap">
        <Choice label="Framework" value={framework} onChange={setFramework} options={[{value: '', label: 'All frameworks'}, ...['Arduino', 'ESP-IDF', 'Zephyr'].map(v => ({value: v, label: v}))]} />
        <Choice label="Sort" value={sort} onChange={v => setSort(v as SortKey)} options={[{value: 'sim', label: 'Best with Full EmbedGym'}, {value: 'gain', label: 'Biggest gain'}, {value: 'cost', label: 'Cheapest'}]} />
      </HStack>
    </VStack>
    <VStack padding={5} style={{...card, display: 'grid', gridTemplateColumns: cols, columnGap: 'var(--spacing-4)', rowGap: 'var(--spacing-3)', alignItems: 'center'}}>
      {head('Model')}
      {LEVELS.map(l => <HStack key={l.mode} gap={1.5} vAlign="center"><svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="3" fill={l.color} /></svg>{head(narrow ? l.name.replace(' EmbedGym', '') : l.name)}</HStack>)}
      {!narrow && <>{head('Gain', 'end')}{head('$ / task', 'end')}{head('Steps', 'end')}</>}
      {rows.map((r, i) => <Fragment key={r.id}>
        <HStack gap={2} vAlign="center"><Text type="code" size="xsm" color="secondary" style={{width: '1.2rem'}}>{i + 1}</Text><Text weight="medium">{r.name}</Text></HStack>
        {LEVELS.map(l => <HStack key={l.mode} gap={2} vAlign="center">
          <VStack style={{flex: 1}}><Meter value={r.rate[l.mode]} color={l.color} /></VStack>
          <Text size="sm" weight={l.mode === 'sim' ? 'semibold' : 'normal'} hasTabularNumbers style={{width: '3rem', textAlign: 'end'}}>{fmtPct(r.rate[l.mode])}</Text>
        </HStack>)}
        {!narrow && <>
          <Text size="sm" hasTabularNumbers justify="end" style={{color: 'var(--color-accent)', fontFamily: 'var(--font-family-code)'}}>+{r.gain.toFixed(1)}</Text>
          <Text size="sm" hasTabularNumbers justify="end">{r.cost == null ? '—' : `$${r.cost.toFixed(4)}`}</Text>
          <Text size="sm" hasTabularNumbers justify="end">{r.steps?.toFixed(1) ?? '—'}</Text>
        </>}
      </Fragment>)}
    </VStack>
    {findings.data && <CostChart catalog={catalog} f={findings.data} />}
    <Baselines catalog={catalog} findings={findings.data} />
  </VStack>;
}
