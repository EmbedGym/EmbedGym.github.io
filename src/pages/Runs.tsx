// Adapted from Astryx's table-filter template: filter header, flat table,
// paged records and an inspector. Shared shell owns the horizontal frame.
import {useMemo, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Table, proportional} from '@astryxdesign/core/Table';
import {type Catalog, type Run, type RunDetail, taskLabel, useData} from '../data';
import {Empty, LoadState, Pager} from '../components/ResearchUI';
import {Choice, LEVELS, SectionHead, card, modelChoices, shortModel} from '../home/shared';
import {TARGET_SHORT} from '../home/Results';
import {TracePlayer} from '../components/TracePlayer';

export default function Runs({catalog, runs, params}: {catalog: Catalog; runs: Run[]; params: URLSearchParams}) {
  const [query, setQuery] = useState(params.get('task') ?? '');
  const [target, setTarget] = useState(params.get('target') ?? '');
  const [model, setModel] = useState(params.get('model') ?? '');
  const [mode, setMode] = useState(params.get('mode') ?? '');
  const [outcome, setOutcome] = useState(params.get('outcome') ?? '');
  const [sort, setSort] = useState('task');
  const [page, setPage] = useState(0);
  const change = (setter: (v: string) => void) => (value: string) => {setter(value); setPage(0);};
  const reset = () => {setQuery(''); setTarget(''); setModel(''); setMode(''); setOutcome(''); setPage(0);};
  const filtered = useMemo(() => runs.filter(r =>
    `${r.task} ${taskLabel(catalog, r.task)}`.toLowerCase().includes(query.toLowerCase().trim()) &&
    (!target || r.target === target) && (!model || r.model === model) && (!mode || r.mode === mode) &&
    (!outcome || (outcome === 'recovered' ? r.recovered : r.verdict === outcome)))
    .sort((a, b) => sort === 'cost' ? (b.cost ?? -1) - (a.cost ?? -1) : sort === 'steps' ? (b.rounds ?? -1) - (a.rounds ?? -1) : a.task.localeCompare(b.task) || a.id.localeCompare(b.id)), [runs, catalog, query, target, model, mode, outcome, sort]);
  const tableRows = filtered.slice(page * 25, (page + 1) * 25).map(r => ({...r, name: taskLabel(catalog, r.task)}));
  const levelName = (m: string) => LEVELS.find(l => l.mode === m)?.name ?? m;
  return <VStack gap={8}>
    <SectionHead kicker="Runs" title={`${runs.length.toLocaleString()} agent runs`} />
    <VStack gap={2}>
      <TextInput label="Search" isLabelHidden placeholder="Search tasks" type="search" value={query} onChange={change(setQuery)} hasClear width="100%" />
      <Choice label="Level" value={mode} onChange={change(setMode)} options={[{value: '', label: 'All levels'}, ...LEVELS.map(l => ({value: l.mode, label: l.name, color: l.color}))]} />
      <Choice label="Model" value={model} onChange={change(setModel)} options={modelChoices(catalog, 'All models')} />
      <Choice label="Board" value={target} onChange={change(setTarget)} options={[{value: '', label: 'All boards'}, ...catalog.targets.map(t => ({value: t.id, label: TARGET_SHORT[t.id] ?? t.mcu}))]} />
      <HStack gap={2} wrap="wrap" hAlign="between" vAlign="center">
        <Choice label="Outcome" value={outcome} onChange={change(setOutcome)} options={[{value: '', label: 'Any outcome'}, {value: 'pass', label: 'Solved'}, {value: 'fail', label: 'Failed'}, {value: 'recovered', label: 'Fixed by Full EmbedGym'}]} />
        <Choice label="Sort" value={sort} onChange={change(setSort)} options={[{value: 'task', label: 'A-Z'}, {value: 'cost', label: 'Cost'}, {value: 'steps', label: 'Steps'}]} />
      </HStack>
    </VStack>
    <Text type="code" size="xsm" color="secondary" role="status">{filtered.length.toLocaleString()} runs</Text>
    {!filtered.length ? <Empty reset={reset} /> : <VStack padding={2} style={card}><Table data={tableRows} idKey="id" density="compact" hasHover columns={[
      {key: 'name', header: 'Task', width: proportional(2), renderCell: r => <Button label={r.name} variant="ghost" href={`#/run/${encodeURIComponent(r.id)}`} />},
      {key: 'model', header: 'Model', renderCell: r => shortModel(catalog.models[r.model])},
      {key: 'target', header: 'Board', renderCell: r => TARGET_SHORT[r.target] ?? r.target},
      {key: 'mode', header: 'Level', renderCell: r => levelName(r.mode)},
      {key: 'verdict', header: 'Result', renderCell: r => <Text weight="semibold" style={{color: r.verdict === 'pass' ? 'var(--embedgym-verified)' : 'var(--color-text-secondary)'}}>{r.verdict === 'pass' ? 'Solved' : 'Failed'}</Text>},
      {key: 'cost', header: 'Cost', renderCell: r => r.cost == null ? '-' : `$${r.cost.toFixed(4)}`},
      {key: 'rounds', header: 'Steps'},
    ]} /></VStack>}
    <Pager page={page} total={filtered.length} size={25} onChange={setPage} />
  </VStack>;
}

export function RunPage({id, catalog}: {id: string; catalog: Catalog}) {
  const result = useData<RunDetail>(`runs/${id}.json.gz`);
  const detail = result.data;
  if (!detail) return <LoadState error={result.error} retry={result.retry} />;
  return <VStack gap={6}>
    <HStack><Button label="← All runs" href={`#/runs?task=${detail.task}&target=${detail.target}`} variant="ghost" /></HStack>
    <SectionHead kicker={`${shortModel(catalog.models[detail.model])} · ${TARGET_SHORT[detail.target] ?? detail.target} · ${LEVELS.find(l => l.mode === detail.mode)?.name}`} title={taskLabel(catalog, detail.task)} />
    <HStack gap={6} wrap="wrap" vAlign="center">
      <Text weight="semibold" style={{color: detail.verdict === 'pass' ? 'var(--embedgym-verified)' : 'var(--color-text-secondary)'}}>{detail.verdict === 'pass' ? 'Solved' : 'Failed'}</Text>
      <Text color="secondary">{detail.rounds ?? '-'} steps</Text>
      {detail.cost != null && <Text color="secondary">${detail.cost.toFixed(4)}</Text>}
    </HStack>
    <VStack padding={5} style={card}><TracePlayer detail={detail} /></VStack>
  </VStack>;
}
