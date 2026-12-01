import {Fragment, useMemo, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {type Mode, type Run, useData} from '../data';
import {LEVELS, SectionHead, card, fmtPct, passRate, rise, useMedia, useReveal} from './shared';

// What the agent may do at each level: the whole difference between them.
const CAPS: {label: string; on: Mode[]}[] = [
  {label: 'Compile code', on: ['nosim', 'sim_s', 'sim']},
  {label: 'Run on virtual board', on: ['sim_s', 'sim']},
  {label: 'Read serial logs', on: ['sim_s', 'sim']},
  {label: 'Control inputs (sensors, buttons)', on: ['sim']},
  {label: 'Inspect outputs (LEDs, screens)', on: ['sim']},
];

export function Levels() {
  const runs = useData<Run[]>('runs.json.gz');
  const [hover, setHover] = useState<Mode | null>(null);
  const rates = useMemo(() => runs.data ? Object.fromEntries(LEVELS.map(l => [l.mode, passRate(runs.data!.filter(r => r.mode === l.mode))])) as Record<Mode, number | null> : null, [runs.data]);
  const narrow = useMedia('(max-width: 40rem)');
  const cols = narrow ? 'minmax(6.5rem, 1.2fr) repeat(3, minmax(0, 1fr))' : 'minmax(9rem, 1.5fr) repeat(3, minmax(0, 1fr))';
  // The three level columns unfold left to right the first time the table scrolls in.
  const [table, seen] = useReveal<HTMLDivElement>();
  const cell = (mode: Mode) => {
    const r = rise(seen, LEVELS.findIndex(l => l.mode === mode), 'translateX(-1.5rem)');
    return {...r, background: hover === mode ? 'var(--embedgym-highlight)' : undefined, transition: `${r.transition}, background 150ms`};
  };
  return <VStack gap={8}>
    <SectionHead kicker="EmbedGym-Bench" title="Evaluating agents on EmbedGym-Bench"
      caption="Each task is tested at three cumulative levels of EmbedGym feedback." />
    <VStack ref={table} style={{...card, overflow: 'hidden', display: 'grid', gridTemplateColumns: cols}} onMouseLeave={() => setHover(null)}>
      <VStack />
      {LEVELS.map(l => <VStack key={l.mode} gap={1} padding={narrow ? 2 : 4} hAlign="center" onMouseEnter={() => setHover(l.mode)} style={cell(l.mode)}>
        <svg width="36" height="5" aria-hidden="true"><rect width="36" height="5" rx="2.5" fill={l.color} /></svg>
        <Text weight="semibold" justify="center">{narrow ? l.name.replace(' EmbedGym', '') : l.name}</Text>
        <Text type="code" size="sm" color="secondary" justify="center">{l.short} · {l.what}</Text>
      </VStack>)}
      {CAPS.map(c => <Fragment key={c.label}>
        <HStack paddingInline={narrow ? 3 : 5} paddingBlock={3} vAlign="center" style={{borderTop: '1px solid var(--embedgym-grid)'}}><Text size="sm">{c.label}</Text></HStack>
        {LEVELS.map(l => {
          const on = c.on.includes(l.mode);
          return <HStack key={l.mode} hAlign="center" vAlign="center" onMouseEnter={() => setHover(l.mode)} style={{...cell(l.mode), borderTop: '1px solid var(--embedgym-grid)'}}>
            {on ? <svg width="22" height="22" aria-label="yes"><circle cx="11" cy="11" r="11" fill={l.color} /><path d="M6.5 11.5l3 3 6-6.5" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
              : <svg width="22" height="22" aria-label="no"><path d="M7 11h8" stroke="var(--embedgym-slate-1)" strokeWidth="2" strokeLinecap="round" /></svg>}
          </HStack>;
        })}
      </Fragment>)}
      <HStack paddingInline={narrow ? 3 : 5} paddingBlock={4} vAlign="center" style={{borderTop: '1px solid var(--embedgym-card-border)'}}>
        <Text size="sm" weight="semibold">EmbedGym-Bench pass rate (8 models)</Text>
      </HStack>
      {LEVELS.map(l => <VStack key={l.mode} gap={1} hAlign="center" vAlign="center" paddingBlock={4} onMouseEnter={() => setHover(l.mode)} style={{...cell(l.mode), borderTop: '1px solid var(--embedgym-card-border)'}}>
        <Text type={narrow ? 'large' : 'display-3'} weight={narrow ? 'semibold' : undefined} hasTabularNumbers style={{color: l.mode === 'sim' ? 'var(--embedgym-l3)' : undefined}}>{rates ? fmtPct(rates[l.mode]) : '—'}</Text>
      </VStack>)}
    </VStack>
    <HStack><Button label="Browse runs fixed in L3-I →" variant="ghost" href="#/runs?outcome=recovered" /></HStack>
  </VStack>;
}
