import {useMemo, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text} from '@astryxdesign/core/Text';
import {type Baseline, type Catalog, type Mode, type Run, useData} from '../data';
import {Choice, FigureFrame, GridLine, LEVELS, Legend, Meter, Plot, Stat, TipBody, fmtPct, linear, logScale, modelChoices, shortModel, svgText, useChartWidth} from './shared';
import type {Findings as FindingsData} from './findingsData';

const TABS = [
  {id: 'flow', label: 'Outcome shifts'},
  {id: 'modality', label: 'By input type'},
  {id: 'cost', label: 'Cost vs. accuracy'},
  {id: 'baselines', label: 'Baselines'},
];

export function Findings({catalog}: {catalog: Catalog}) {
  const [tab, setTab] = useState('flow');
  const findings = useData<FindingsData>('findings.json');
  return <VStack gap={4}>
    <Choice label="Finding" size="md" value={tab} onChange={setTab} options={TABS.map(t => ({value: t.id, label: t.label}))} />
    {tab === 'flow' && <OutcomeFlow catalog={catalog} />}
    {tab === 'baselines' && <Baselines catalog={catalog} findings={findings.data} />}
    {(tab === 'modality' || tab === 'cost') && (!findings.data ? <Text type="supporting" role="status">{findings.error ?? 'Loading…'}</Text>
      : tab === 'cost' ? <CostChart catalog={catalog} f={findings.data} /> : <Modality catalog={catalog} f={findings.data} />)}
  </VStack>;
}

/* ---------- Sankey of outcomes across levels ---------- */
type Path = {pass: Record<Mode, boolean>};
const PASS = 'var(--embedgym-verified)', FAIL = 'var(--embedgym-slate-3)';
function OutcomeFlow({catalog}: {catalog: Catalog}) {
  const runs = useData<Run[]>('runs.json.gz');
  const [model, setModel] = useState('');
  const [hover, setHover] = useState<string | null>(null);
  const paths = useMemo<Path[]>(() => {
    const by = new Map<string, Path>();
    for (const r of runs.data ?? []) {
      if (model && r.model !== model) continue;
      const key = `${r.model}/${r.target}/${r.task}`;
      const p = by.get(key) ?? {pass: {nosim: false, sim_s: false, sim: false}};
      p.pass[r.mode] = r.verdict === 'pass';
      by.set(key, p);
    }
    return [...by.values()];
  }, [runs.data, model]);
  const W = useChartWidth();
  const N = paths.length || 1, H = 300, GAP = 30, NODE = 10, TOP = 40;
  const cols: Mode[] = ['nosim', 'sim_s', 'sim'];
  const cx = [W * 0.16, W * 0.5 - NODE / 2, W * 0.84 - NODE];
  const scale = (n: number) => (H - GAP) * n / N;
  const count = (m: Mode, v: boolean) => paths.filter(p => p.pass[m] === v).length;
  const nodeY = (m: Mode, v: boolean) => v ? TOP : TOP + scale(count(m, true)) + GAP;
  const links = cols.slice(0, 2).flatMap((from, ci) => {
    const to = cols[ci + 1];
    const out: {id: string; from: Mode; to: Mode; a: boolean; b: boolean; n: number; y0: number; y1: number; x0: number; x1: number}[] = [];
    const srcOff: Record<string, number> = {true: 0, false: 0}, dstOff: Record<string, number> = {true: 0, false: 0};
    for (const a of [true, false]) for (const b of [true, false]) {
      const n = paths.filter(p => p.pass[from] === a && p.pass[to] === b).length;
      out.push({id: `${from}-${a}-${b}`, from, to, a, b, n, x0: cx[ci] + NODE, x1: cx[ci + 1], y0: nodeY(from, a) + srcOff[String(a)], y1: 0});
      srcOff[String(a)] += scale(n);
    }
    for (const b of [true, false]) for (const link of out.filter(l => l.b === b).sort((l, m) => Number(m.a) - Number(l.a))) {link.y1 = nodeY(to, b) + dstOff[String(b)]; dstOff[String(b)] += scale(link.n);}
    return out;
  });
  const lvl = (m: Mode) => LEVELS.find(l => l.mode === m)!;
  const word = (v: boolean) => v ? 'passed' : 'failed';
  return <FigureFrame title="Task outcomes from L1-C to L3-I"
    controls={<Choice label="Model" value={model} onChange={setModel} options={modelChoices(catalog, 'All models')} />}>
    <HStack gap={4} wrap="wrap"><Legend color={PASS} label="Passed" /><Legend color={FAIL} label="Failed" /></HStack>
    {!runs.data ? <Text type="supporting" role="status">{runs.error ?? 'Loading…'}</Text> :
    <Plot>{tip => <svg viewBox={`0 0 ${W} ${H + TOP + 30}`} width="100%" role="img" aria-label="Sankey diagram of solved and failed tasks across levels" onMouseLeave={() => setHover(null)}>
      <defs>{links.map(l => <linearGradient key={l.id} id={`flow-${l.id}`} gradientUnits="userSpaceOnUse" x1={l.x0} x2={l.x1} y1="0" y2="0">
        <stop offset="0" stopColor={l.a ? PASS : FAIL} /><stop offset="1" stopColor={l.b ? PASS : FAIL} /></linearGradient>)}</defs>
      {cols.map((m, i) => <text key={m} x={cx[i] + NODE / 2} y="16" textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} style={svgText.strong}>{lvl(m).name}</text>)}
      {links.filter(l => l.n).map(l => {
        const h = scale(l.n), xm = (l.x0 + l.x1) / 2, change = l.a !== l.b, on = hover === l.id;
        return <path key={l.id} d={`M${l.x0} ${l.y0}C${xm} ${l.y0} ${xm} ${l.y1} ${l.x1} ${l.y1}L${l.x1} ${l.y1 + h}C${xm} ${l.y1 + h} ${xm} ${l.y0 + h} ${l.x0} ${l.y0 + h}Z`}
          fill={`url(#flow-${l.id})`} fillOpacity={on ? 0.8 : hover ? 0.12 : change ? 0.45 : 0.18} style={{transition: 'fill-opacity 150ms'}}
          onMouseEnter={() => setHover(l.id)}
          onMouseMove={e => tip.show(e, <TipBody title={`${word(l.a)} → ${word(l.b)}`} rows={[['Tasks', l.n.toLocaleString()], ['Share', fmtPct(100 * l.n / N)]]} />)} />;
      })}
      {cols.flatMap((m, i) => [true, false].map(v => {
        const n = count(m, v), y = nodeY(m, v), h = Math.max(2, scale(n));
        const right = i === 2, tx = right ? cx[i] + NODE + 10 : i === 0 ? cx[i] - 10 : cx[i] + NODE + 8;
        return <g key={`${m}${v}`}>
          <rect x={cx[i]} y={y} width={NODE} height={h} rx="3" fill={v ? PASS : FAIL} />
          <text x={tx} y={v ? y + 18 : y + h / 2 + 5} textAnchor={i === 0 ? 'end' : 'start'} style={{...svgText.strong, fontSize: i === 1 ? 12 : 15, paintOrder: 'stroke', stroke: 'white', strokeWidth: 4, strokeLinejoin: 'round'}}>{(100 * n / N).toFixed(0)}%</text>
        </g>;
      }))}
    </svg>}</Plot>}
  </FigureFrame>;
}

/* ---------- rescue by input type ---------- */
function Modality({catalog, f}: {catalog: Catalog; f: FindingsData}) {
  const [model, setModel] = useState('');
  const rows = f.modality.pooled.map(p => {
    const m = model ? f.modality.perModel[model]?.[p.group] : null;
    return {group: p.group, run: model ? m?.run ?? null : p.run, interact: model ? m?.interact ?? null : p.interact};
  }).sort((a, b) => ((b.interact ?? 0) - (b.run ?? 0)) - ((a.interact ?? 0) - (a.run ?? 0)));
  const partial = LEVELS[1], full = LEVELS[2];
  return <FigureFrame title="Rescue rate by input type"
    controls={<Choice label="Model" value={model} onChange={setModel} options={modelChoices(catalog, 'All models')} />}>
    <HStack gap={4} wrap="wrap"><Legend color={partial.color} label={partial.name} /><Legend color={full.color} label={full.name} /></HStack>
    <VStack gap={2}>{rows.map(r => <Grid key={r.group} columns={{minWidth: 180, max: 2}} gap={3} align="center">
      <Text weight="medium">{r.group}</Text>
      <VStack gap={1.5}>
        <HStack gap={2} vAlign="center"><VStack style={{flex: 1}}><Meter value={r.run ?? 0} color={partial.color} height={6} /></VStack><Text size="sm" color="secondary" hasTabularNumbers style={{width: '2.6rem', textAlign: 'end'}}>{fmtPct(r.run, 0)}</Text></HStack>
        <HStack gap={2} vAlign="center"><VStack style={{flex: 1}}><Meter value={r.interact ?? 0} color={full.color} height={10} /></VStack><Text size="sm" weight="semibold" hasTabularNumbers style={{width: '2.6rem', textAlign: 'end'}}>{fmtPct(r.interact, 0)}</Text></HStack>
      </VStack>
    </Grid>)}</VStack>
  </FigureFrame>;
}

/* ---------- accuracy vs cost ---------- */
export function CostChart({catalog, f}: {catalog: Catalog; f: FindingsData}) {
  // Unfocused: every model, its three levels in level colours. Hovering a model focuses it.
  const [model, setModel] = useState('');
  const W = useChartWidth(), narrow = W < 600, H = narrow ? 340 : 400, L = 46, B = 40, T = 16;
  const x = logScale(0.0015, 0.3, L, W - (narrow ? 60 : 130)), y = linear(55, 100, H - B, T);
  const models = Object.keys(f.cost);
  const avg = (mode: Mode, k: 'pass' | 'cost') => models.reduce((a, m) => a + f.cost[m][mode][k], 0) / models.length;
  const stat = (mode: Mode) => model ? f.cost[model][mode] : {pass: avg(mode, 'pass'), cost: avg(mode, 'cost')};
  const order = model ? [...models.filter(m => m !== model), model] : models;
  return <FigureFrame title="Pass rate vs. cost per task"
    controls={<Choice label="Model" value={model} onChange={setModel} options={modelChoices(catalog, 'All models').filter(o => !o.value || models.includes(o.value))} />}>
    <HStack gap={4} wrap="wrap">{LEVELS.map(l => <Legend key={l.mode} color={l.color} label={l.name} round />)}</HStack>
    <Plot>{tip => <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Tasks solved against cost per task" onMouseLeave={() => setModel('')}>
      <defs><marker id="cost-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 1L9 5L0 9Z" fill="var(--color-accent)" /></marker></defs>
      {[60, 70, 80, 90, 100].map(t => <g key={t}><GridLine x1={L} x2={W - 10} y={y(t)} /><text x={L - 8} y={y(t) + 4} textAnchor="end" style={svgText.axis}>{t}%</text></g>)}
      {(narrow ? [0.002, 0.01, 0.05, 0.2] : [0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2]).map(t => <text key={t} x={x(t)} y={H - B + 20} textAnchor="middle" style={svgText.axis}>${t}</text>)}
      <text x={(W + L) / 2} y={H - 4} textAnchor="middle" style={svgText.axis}>cost per task</text>
      {order.map(m => {
        const c = f.cost[m], on = m === model, all = !model;
        const pts = LEVELS.map(l => [x(c[l.mode].cost), y(c[l.mode].pass)]);
        return <g key={m} onMouseEnter={() => setModel(m)} style={{cursor: 'default'}}>
          <path d={`M${pts[0][0]} ${pts[0][1]}L${pts[1][0]} ${pts[1][1]}L${pts[2][0]} ${pts[2][1]}`} fill="none" stroke={on || all ? 'var(--color-accent)' : 'var(--embedgym-slate-1)'} strokeOpacity={all ? 0.45 : 1} strokeWidth={on ? 2 : 1.25} markerEnd={on || all ? 'url(#cost-arrow)' : undefined} strokeDasharray={on || all ? undefined : '2 3'} />
          {pts.map(([px, py], i) => <circle key={i} cx={px} cy={py} r={on ? 7 : 5} fill={on || all ? LEVELS[i].color : 'var(--embedgym-slate-1)'} stroke="white" strokeWidth="2"
            onMouseMove={e => tip.show(e, <TipBody title={`${shortModel(catalog.models[m])} · ${LEVELS[i].name}`} rows={[['Pass rate', fmtPct(c[LEVELS[i].mode].pass), LEVELS[i].color], ['Cost / task', `$${c[LEVELS[i].mode].cost.toFixed(4)}`]]} />)} />)}
          {(on || !narrow) && <text x={pts[2][0] + 11} y={pts[2][1] + 4} style={on ? svgText.strong : {...svgText.axis, fontSize: 11}}>{shortModel(catalog.models[m])}</text>}
        </g>;
      })}
    </svg>}</Plot>
    <Grid columns={{minWidth: 150, max: 3}} gap={4}>
      {LEVELS.map(l => <Stat key={l.mode} value={fmtPct(stat(l.mode).pass)} label={`${l.name} · $${stat(l.mode).cost.toFixed(4)} per task${model ? '' : ', average'}`} color={l.mode === 'sim' ? 'var(--embedgym-l3)' : undefined} />)}
    </Grid>
  </FigureFrame>;
}

/* ---------- baselines & false accepts ---------- */
const METHODS = [
  {id: 'EmbedAgent/single', label: 'EmbedAgent 1-Shot', color: 'var(--embedgym-slate-1)'},
  {id: 'EmbedAgent/compile_fix', label: 'EmbedAgent Build-Fix', color: 'var(--embedgym-slate-2)'},
  {id: 'AutoEmbed/run1', label: 'AutoEmbed', color: 'var(--embedgym-slate-4)'},
  {id: 'Ours/Compile', label: LEVELS[0].name, color: LEVELS[0].color},
  {id: 'Ours/Run', label: LEVELS[1].name, color: LEVELS[1].color},
  {id: 'Ours/Interact', label: LEVELS[2].name, color: LEVELS[2].color},
];
export function Baselines({catalog, findings}: {catalog: Catalog; findings?: FindingsData}) {
  const data = useData<Baseline[]>('baselines.json');
  const [view, setView] = useState('pass');
  const models = [...new Set(data.data?.map(b => b.model) ?? [])];
  // Mean of per-target pass rates, as in the paper's figure.
  const rate = (method: string, model: string) => {
    const rows = data.data?.filter(b => `${b.method}/${b.setting}` === method && b.model === model) ?? [];
    return rows.length ? rows.reduce((a, b) => a + 100 * b.passed / b.total, 0) / rows.length : 0;
  };
  const W = useChartWidth(), H = 320, L = 42, B = 40, T = 18;
  const y = linear(0, 100, H - B, T);
  const gw = (W - L - 10) / Math.max(1, models.length), bw = Math.min(30, (gw - 24) / METHODS.length);
  const boards = [...new Set(findings?.oracle.map(o => o.board) ?? [])];
  const oracles = [...new Set(findings?.oracle.map(o => o.oracle) ?? [])];
  const fx = linear(0, 50, 0, 100);
  return <FigureFrame title={view === 'pass' ? 'Comparison with prior agents' : 'Broken code accepted by prior evaluators'}
    controls={<Choice label="View" value={view} onChange={setView} options={[{value: 'pass', label: 'Pass rate'}, {value: 'fdr', label: 'False passes'}]} />}>
    {view === 'pass' ? !data.data ? <Text type="supporting" role="status">{data.error ?? 'Loading…'}</Text> : <>
      <HStack gap={4} wrap="wrap">{METHODS.map(m => <Legend key={m.id} color={m.color} label={m.label} />)}</HStack>
      <Plot>{tip => <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Tasks solved by model and method">
        {[0, 25, 50, 75, 100].map(t => <g key={t}><GridLine x1={L} x2={W - 10} y={y(t)} /><text x={L - 8} y={y(t) + 4} textAnchor="end" style={svgText.axis}>{t}%</text></g>)}
        {models.map((model, gi) => {
          const x0 = L + gi * gw + (gw - bw * METHODS.length) / 2;
          const id = Object.keys(catalog.models).find(k => k.endsWith(`__${model}`)) ?? model;
          return <g key={model}>
            {METHODS.map((m, i) => {const v = rate(m.id, model); const bx = x0 + i * bw + 2, top = y(v), bottom = H - B; return <path key={m.id}
              d={`M${bx} ${bottom}V${top + 4}Q${bx} ${top} ${bx + 4} ${top}H${bx + bw - 8}Q${bx + bw - 4} ${top} ${bx + bw - 4} ${top + 4}V${bottom}Z`} fill={m.color}
              onMouseMove={e => tip.show(e, <TipBody title={m.label} rows={[[catalog.models[id] ?? model, fmtPct(v), m.color]]} />)} />;})}
            <text x={L + gi * gw + gw / 2} y={H - B + 22} textAnchor="middle" style={svgText.strong}>{catalog.models[id] ?? model}</text>
          </g>;
        })}
      </svg>}</Plot>
    </> : !findings ? <Text type="supporting" role="status">Loading…</Text> : <VStack gap={2}>
      <HStack gap={4} wrap="wrap">{oracles.map((o, i) => <Legend key={o} color={i ? 'var(--embedgym-slate-4)' : 'var(--embedgym-slate-2)'} label={o} round />)}</HStack>
      <Plot>{tip => <VStack gap={0}>{boards.map(board => <Grid key={board} columns={{minWidth: 160, max: 2}} gap={3} align="center">
        <Text weight="medium">{board}</Text>
        <VStack style={{position: 'relative', height: 40}}>
          {oracles.map((o, i) => {const row = findings.oracle.find(r => r.board === board && r.oracle === o)!; const color = i ? 'var(--embedgym-slate-4)' : 'var(--embedgym-slate-2)'; return <VStack key={o}
            onMouseMove={e => tip.show(e, <TipBody title={`${board} · ${o}`} rows={[['False pass rate', fmtPct(row.fdr), color]]} />)}
            style={{position: 'absolute', insetInline: 0, top: 10 + i * 14, height: 8, background: 'var(--embedgym-track)', borderRadius: 8}}>
            <VStack style={{width: `${fx(row.fdr)}%`, height: '100%', background: color, borderRadius: 8}} />
          </VStack>;})}
        </VStack>
      </Grid>)}
      <Grid columns={{minWidth: 160, max: 2}} gap={3}><VStack /><HStack hAlign="between">{[0, 10, 20, 30, 40, 50].map(t => <Text key={t} type="supporting" size="sm" hasTabularNumbers>{t}%</Text>)}</HStack></Grid>
      </VStack>}</Plot>
    </VStack>}
  </FigureFrame>;
}
