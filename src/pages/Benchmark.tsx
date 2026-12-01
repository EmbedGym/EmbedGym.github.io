import {Fragment, useMemo, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {type Catalog, type Run, type TaskDetail, useData} from '../data';
import {Empty, LoadState, Pager} from '../components/ResearchUI';
import {TaskAnimation} from '../components/TaskAnimation';
import {Choice, LEVELS, Meter, SectionHead, card, fmtPct, passRate, shortModel} from '../home/shared';
import {TARGET_SHORT} from '../home/Results';
import {GradingPlayer} from '../home/HowItWorks';

const PAGE = 12;

export default function Benchmark({catalog, runs}: {catalog: Catalog; runs: Run[]}) {
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState('');
  const [application, setApplication] = useState('');
  const [page, setPage] = useState(0);
  const change = (setter: (value: string) => void) => (value: string) => {setter(value); setPage(0);};
  const reset = () => {setQuery(''); setTarget(''); setApplication(''); setPage(0);};
  const filtered = useMemo(() => catalog.tasks.filter(t =>
    `${t.name} ${t.description} ${t.parts.join(' ')}`.toLowerCase().includes(query.toLowerCase().trim()) &&
    (!target || t.targets.includes(target)) && (!application || t.application === application)), [catalog, query, target, application]);
  const byTask = useMemo(() => {
    const result = new Map<string, Run[]>();
    for (const run of runs) if (!target || run.target === target) result.set(run.task, [...(result.get(run.task) ?? []), run]);
    return result;
  }, [runs, target]);
  const domains = [...new Set(catalog.tasks.map(t => t.application))].sort();
  return <VStack gap={8}>
    <SectionHead kicker="Tasks" title={`${catalog.targets.reduce((a, t) => a + t.taskCount, 0)} tasks across ${new Set(catalog.targets.map(t => t.mcu)).size} boards`} />
    <VStack gap={2}>
      <TextInput label="Search" isLabelHidden placeholder="Search tasks or parts" type="search" value={query} onChange={change(setQuery)} hasClear width="100%" />
      <Choice label="Target" value={target} onChange={change(setTarget)} options={[{value: '', label: 'All targets'}, ...catalog.targets.map(t => ({value: t.id, label: TARGET_SHORT[t.id] ?? t.mcu}))]} />
      <Choice label="Domain" value={application} onChange={change(setApplication)} options={[{value: '', label: 'All domains'}, ...domains.map(d => ({value: d, label: d}))]} />
    </VStack>
    {!filtered.length ? <Empty reset={reset} /> : <Grid columns={{minWidth: 280, max: 3}} gap={4}>
      {filtered.slice(page * PAGE, (page + 1) * PAGE).map(task => {
        const list = byTask.get(task.id) ?? [];
        return <ClickableCard key={task.id} label={task.name} href={`#/task/${task.id}${target ? `?target=${target}` : ''}`} padding={4} variant="transparent">
          <VStack gap={3} style={{minWidth: 0}}>
            <VStack padding={1} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
              <TaskAnimation task={task.id} target={target || task.targets[0]} compact bare />
            </VStack>
            <VStack gap={0.5}><Heading level={3}>{task.name}</Heading><Text type="supporting" size="sm">{task.application}</Text></VStack>
            <VStack gap={1.5}>{LEVELS.map(l => {
              const v = passRate(list.filter(r => r.mode === l.mode));
              return <HStack key={l.mode} gap={2} vAlign="center">
                <VStack style={{flex: 1}}><Meter value={v ?? 0} color={l.color} height={6} /></VStack>
                <Text size="sm" hasTabularNumbers color="secondary" style={{width: '2.6rem', textAlign: 'end'}}>{fmtPct(v, 0)}</Text>
              </HStack>;
            })}</VStack>
          </VStack>
        </ClickableCard>;
      })}
    </Grid>}
    <Pager page={page} total={filtered.length} size={PAGE} onChange={setPage} />
  </VStack>;
}

export function TaskPage({id, initialTarget, catalog, runs}: {id: string; initialTarget?: string; catalog: Catalog; runs: Run[]}) {
  const result = useData<TaskDetail>(`tasks/${encodeURIComponent(id)}.json`);
  const [selectedTarget, setTarget] = useState(initialTarget ?? '');
  if (!result.data) return <LoadState error={result.error} retry={result.retry} />;
  const task = result.data;
  const target = task.targets.includes(selectedTarget) ? selectedTarget : task.targets[0];
  const variant = task.variants[target];
  const records = runs.filter(r => r.task === id && r.target === target);
  return <VStack gap={8}>
    <HStack><Button label="← All tasks" href="#/benchmark" variant="ghost" /></HStack>
    <SectionHead kicker={task.application} title={task.name} />
    <Choice label="Board" size="md" value={target} onChange={setTarget} options={task.targets.map(t => ({value: t, label: TARGET_SHORT[t] ?? t}))} />
    <Grid columns={{minWidth: 340, max: 2}} gap={6}>
      <VStack gap={4} padding={5} style={card}>
        <VStack padding={2} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
          <TaskAnimation key={target} task={task.id} target={target} compact bare />
        </VStack>
        <Text color="secondary" textWrap="pretty">{task.description}</Text>
      </VStack>
      <VStack padding={5} style={{...card, display: 'grid', gridTemplateColumns: 'minmax(7rem, 1fr) repeat(3, minmax(0, 1fr))', columnGap: 'var(--spacing-3)', rowGap: 'var(--spacing-2)', alignItems: 'center', alignContent: 'start'}}>
        <VStack />
        {LEVELS.map(l => <HStack key={l.mode} gap={1.5} vAlign="center"><svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="3" fill={l.color} /></svg><Text size="sm" color="secondary">{l.name.replace(' EmbedGym', '')}</Text></HStack>)}
        {Object.entries(catalog.models).map(([model, name]) => <Fragment key={model}>
          <Text size="sm">{shortModel(name)}</Text>
          {LEVELS.map(l => {
            const run = records.find(r => r.model === model && r.mode === l.mode);
            const pass = run?.verdict === 'pass';
            return <HStack key={l.mode}><Button size="sm" variant="ghost" href={run ? `#/run/${encodeURIComponent(run.id)}` : undefined} isDisabled={!run}
              label={run ? (pass ? '✓' : '✕') : '—'} style={{color: pass ? 'var(--embedgym-verified)' : 'var(--color-text-secondary)', minWidth: '2.5rem'}} /></HStack>;
          })}
        </Fragment>)}
        <Text size="sm" weight="semibold">Pass rate</Text>
        {LEVELS.map(l => <Text key={l.mode} size="sm" weight="semibold" hasTabularNumbers>{fmtPct(passRate(records.filter(r => r.mode === l.mode)), 0)}</Text>)}
      </VStack>
    </Grid>
    <GradingPlayer fixedTask={task.id} target={target} />
    {variant.source && <CodeBlock code={variant.source} title="Reference firmware" language="cpp" width="100%" isCollapsible collapsibleThreshold={12} maxHeight="var(--embedgym-code-height)" />}
  </VStack>;
}
