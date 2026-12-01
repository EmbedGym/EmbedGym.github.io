import {useMemo, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {type Catalog, type Run, type Task, useData} from '../data';
import {TaskAnimation} from '../components/TaskAnimation';
import {BLUES, Choice, FigureFrame, LEVELS, Meter, Plot, SectionHead, TipBody, card, fmtPct, passRate, rise, useReveal} from './shared';

type GroupBy = 'application' | 'interface';
type ColorBy = 'l3' | 'gain';
const PREFERRED_TARGET = ['atmega328p_arduino', 'atmega2560_arduino', 'esp32s3_arduino', 'nrf52840_arduino', 'esp32s3_espidf', 'nrf52840_zephyr'];
// One blue, light → dark: darker means harder, or a bigger gain from Full EmbedGym.
const RAMP = ['var(--embedgym-seq-0)', 'var(--embedgym-seq-1)', ...BLUES];
const shade = (t: number) => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor(t * RAMP.length)))];

export function BenchmarkAtlas({catalog}: {catalog: Catalog}) {
  const runs = useData<Run[]>('runs.json.gz');
  const [groupBy, setGroupBy] = useState<GroupBy>('application');
  const [colorBy, setColorBy] = useState<ColorBy>('l3');
  const [selected, setSelected] = useState('safebox_display');
  const stats = useMemo(() => {
    const out = new Map<string, {l1: number; l3: number}>();
    if (!runs.data) return out;
    const groups = new Map<string, Run[]>();
    for (const r of runs.data) groups.set(r.task, [...(groups.get(r.task) ?? []), r]);
    for (const [task, list] of groups) out.set(task, {l1: passRate(list.filter(r => r.mode === 'nosim')) ?? 0, l3: passRate(list.filter(r => r.mode === 'sim')) ?? 0});
    return out;
  }, [runs.data]);
  const value = (t: Task) => {
    const s = stats.get(t.id);
    if (!s) return null;
    return colorBy === 'l3' ? Math.max(0, Math.min(1, (100 - s.l3) / 60)) : Math.max(0, Math.min(1, (s.l3 - s.l1) / 50));
  };
  const groups = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of catalog.tasks) map.set(t[groupBy], [...(map.get(t[groupBy]) ?? []), t]);
    return [...map].sort((a, b) => b[1].length - a[1].length).map(([name, tasks]) => [name, [...tasks].sort((a, b) => (value(b) ?? 0) - (value(a) ?? 0))] as const);
  }, [catalog, groupBy, stats, colorBy]);
  const boards = new Set(catalog.targets.map(t => t.mcu)).size;
  const instances = catalog.targets.reduce((a, t) => a + t.taskCount, 0);
  const task = catalog.tasks.find(t => t.id === selected)!;
  const target = PREFERRED_TARGET.find(id => task.targets.includes(id)) ?? task.targets[0];
  const taskRuns = runs.data?.filter(r => r.task === task.id) ?? [];
  const [hoverTile, setHoverTile] = useState<string | null>(null);
  const [sideRef, sideSeen] = useReveal<HTMLDivElement>();
  return <VStack gap={8}>
    <SectionHead kicker="EmbedGym-Bench" title={`${instances} tasks across ${boards} boards`}
      caption="Cross-platform embedded tasks across 6 board–framework targets, graded automatically on hardware behavior." />
    <Grid columns={{minWidth: 340, max: 2}} gap={6}>
      <FigureFrame controls={<>
        <Choice label="Group by" value={groupBy} onChange={v => setGroupBy(v as GroupBy)} options={[{value: 'application', label: 'Domain'}, {value: 'interface', label: 'Interface'}]} />
        <Choice label="Color by" value={colorBy} onChange={v => setColorBy(v as ColorBy)} options={[{value: 'l3', label: 'Difficulty'}, {value: 'gain', label: 'L3-I gain'}]} />
      </>}>
        <HStack gap={2} vAlign="center">
          <Text type="supporting" size="sm">{colorBy === 'l3' ? 'harder' : 'larger gain'}</Text>
          <HStack gap={0.5}>{[...RAMP].reverse().map(c => <svg key={c} width="16" height="8" aria-hidden="true"><rect width="16" height="8" rx="2" fill={c} /></svg>)}</HStack>
          <Text type="supporting" size="sm">{colorBy === 'l3' ? 'easier' : 'smaller gain'}</Text>
        </HStack>
        <Plot>{tip => <VStack gap={4}>{groups.map(([name, tasks]) => <VStack key={name} gap={2}>
          <HStack gap={2} vAlign="center"><Text size="sm" weight="semibold">{name}</Text><Text type="code" size="sm" color="secondary">{tasks.length}</Text></HStack>
          <HStack gap={0.5} wrap="wrap">{tasks.map(t => {
            const v = value(t), sel = t.id === selected;
            return <VStack key={t.id} role="button" tabIndex={0} aria-label={t.name} aria-pressed={sel}
              onMouseMove={e => tip.show(e, <TipBody title={t.name} rows={[]} />)} onClick={() => setSelected(t.id)} onKeyDown={k => {if (k.key === 'Enter' || k.key === ' ') {k.preventDefault(); setSelected(t.id);}}}
              onMouseEnter={() => setHoverTile(t.id)} onMouseLeave={() => setHoverTile(h => h === t.id ? null : h)}
              style={{width: 22, height: 22, borderRadius: 6, background: v == null ? 'var(--embedgym-track)' : shade(v), cursor: 'pointer',
                boxShadow: sel ? '0 0 0 2px white, 0 0 0 4px var(--color-text-primary)' : hoverTile === t.id ? '0 0 0 2px white, 0 0 0 3px var(--embedgym-slate-2)' : 'inset 0 0 0 1px var(--embedgym-tile-ring)', transition: 'background 400ms, transform 150ms',
                transform: sel || hoverTile === t.id ? 'scale(1.08)' : 'none'}} />;
          })}</HStack>
        </VStack>)}</VStack>}</Plot>
      </FigureFrame>
      <VStack ref={sideRef} gap={4} padding={6} style={{...card, minWidth: 0, ...rise(sideSeen, 1)}}>
        <Heading level={3}>{task.name}</Heading>
        <VStack padding={2} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
          <TaskAnimation key={`${task.id}/${target}`} task={task.id} target={target} compact bare />
        </VStack>
        <VStack gap={2}>{LEVELS.map(l => {
          const v = passRate(taskRuns.filter(r => r.mode === l.mode));
          return <HStack key={l.mode} gap={3} vAlign="center">
            <Text size="sm" color="secondary" style={{width: '8rem'}}>{l.name}</Text>
            <VStack style={{flex: 1}}><Meter value={v ?? 0} color={l.color} /></VStack>
            <Text size="sm" weight="semibold" hasTabularNumbers style={{width: '2.6rem', textAlign: 'end'}}>{fmtPct(v, 0)}</Text>
          </HStack>;
        })}</VStack>
        <HStack><Button label="Open task →" variant="secondary" href={`#/task/${task.id}`} /></HStack>
      </VStack>
    </Grid>
  </VStack>;
}
