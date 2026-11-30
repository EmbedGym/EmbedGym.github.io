import {useMemo} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading} from '@astryxdesign/core/Text';
import {type Run, useData} from '../data';
import {MEDIA, SectionHead, card, passRate} from './shared';

const LOOPS = [
  {file: 'loop-manual.svg', title: 'Manual development', line: 'A person flashes the board and tests every fault by hand.', tone: 'var(--embedgym-slate-2)'},
  {file: 'loop-agents.svg', title: 'Coding agents today', line: 'The agent writes and compiles, then stops at the board.', tone: 'var(--embedgym-slate-3)'},
  {file: 'loop-embedgym.svg', title: 'Agents with EmbedGym', line: 'The agent runs, presses and reads the board itself.', tone: 'var(--color-accent)'},
];

export function Gap() {
  const runs = useData<Run[]>('runs.json.gz');
  const fail = useMemo(() => runs.data ? 100 - (passRate(runs.data.filter(r => r.mode === 'nosim')) ?? 0) : null, [runs.data]);
  return <VStack gap={8}>
    <SectionHead kicker="01 · The problem" title="Compiling is not working" />
    <Grid columns={{minWidth: 240, max: 3}} gap={4}>
      {LOOPS.map((l, i) => <VStack key={l.file} gap={4} padding={5} style={i === 2 ? {...card, borderColor: 'color-mix(in srgb, var(--color-accent) 35%, white)'} : card}>
        <HStack gap={2} vAlign="center">
          <Text type="code" size="xsm" weight="semibold" style={{color: l.tone}}>{i + 1}</Text>
          <Heading level={3}>{l.title}</Heading>
        </HStack>
        <VStack hAlign="center" paddingBlock={3} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
          <img src={`${MEDIA}${l.file}`} alt={`${l.title} loop`} style={{width: '78%', maxWidth: '13rem', height: 'auto', mixBlendMode: 'multiply'}} />
        </VStack>
      </VStack>)}
    </Grid>
    <HStack gap={8} wrap="wrap" vAlign="end">
      <VStack gap={1}><Text type="display-2" hasTabularNumbers>99.7%</Text><Text color="secondary">of agent firmware compiles</Text></VStack>
      <VStack gap={1}><Text type="display-2" hasTabularNumbers style={{color: 'var(--color-accent)'}}>{fail == null ? '—' : `${fail.toFixed(0)}%`}</Text><Text color="secondary">still fails on the board without EmbedGym</Text></VStack>
    </HStack>
  </VStack>;
}
