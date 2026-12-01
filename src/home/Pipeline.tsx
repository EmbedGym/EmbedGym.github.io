import {useState, type KeyboardEvent, type ReactNode} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text} from '@astryxdesign/core/Text';
import {useData} from '../data';
import {FigureFrame, MEDIA, Meter, SectionHead, Stat, card} from './shared';
import type {Findings} from './findingsData';

// Stage boxes in workflow.svg's own 1564 × 406 coordinate space (title band included).
const STAGES = [
  {n: 1, name: 'Spec', line: 'Agents collect datasheets and drivers for human approval.', box: [14, 6, 472, 174]},
  {n: 2, name: 'Component model', line: 'Agents implement each peripheral model and test it with real drivers.', box: [554, 6, 536, 174]},
  {n: 3, name: 'Benchmark tasks', line: 'Agents write prompts, circuits, tests, and reference firmware.', box: [1162, 6, 388, 174]},
  {n: 4, name: 'Trial runs', line: 'Agents solve each task to uncover and fix spec or model bugs.', box: [554, 206, 996, 174]},
  {n: 5, name: 'Cross-board porting', line: 'Agents port tasks to the remaining targets and check them on hardware.', box: [14, 206, 472, 174]},
] as const;

export function Pipeline() {
  const findings = useData<Findings>('findings.json');
  const [stage, setStage] = useState<number | null>(null);
  const w = findings.data?.workflow;
  const sel = stage ? STAGES[stage - 1] : null;
  const key = (n: number) => (e: KeyboardEvent) => {if (e.key === 'Enter' || e.key === ' ') {e.preventDefault(); setStage(n);}};
  const converge = ([a, b]: number[], [c, d]: number[], label: string) => <VStack gap={1} style={{minWidth: '14rem', flex: '0 1 18rem'}}>
    <Text size="sm" color="secondary">{label}</Text>
    <HStack gap={2} vAlign="center"><VStack style={{flex: 1}}><Meter value={c} max={d} color="var(--embedgym-verified)" marker={100 * a / b} /></VStack><Text size="sm" weight="semibold" hasTabularNumbers>{a}/{b} → {c}/{d}</Text></HStack>
  </VStack>;
  let metric: ReactNode = null;
  if (w && stage === 1) metric = <Stat value={`${w.paper.stage1.datasheets[1]} of ${w.paper.stage1.datasheets[0]}`} label="datasheets approved" />;
  if (w && stage === 2) metric = <Stat value={String(w.componentReviewFindings)} label="model bugs fixed" />;
  if (w && stage === 3) metric = <Stat value={String(w.taskReviewFindings)} label="task issues fixed" />;
  if (w && stage === 4) metric = converge(w.blind[0], w.blind[1], 'trial runs passing (before → after)');
  if (w && stage === 5) metric = converge(w.port[0], w.port[1], 'ported tasks passing (before → after)');
  return <VStack gap={8}>
    <SectionHead kicker="Scalability" title="Extending EmbedGym with an agentic workflow"
      caption="Add new hardware components to EmbedGym and new tasks to EmbedGym-Bench with minimal human effort." />
    <FigureFrame>
      {w && <Grid columns={{minWidth: 160, max: 3}} gap={4}>
        <Stat value={`${w.paper.firstTargetMin} min · $${w.paper.firstTargetUsd}`} label="per task, first target" color="var(--color-accent)" />
        <Stat value={`${w.paper.extraTargetMin} min · $${w.paper.extraTargetUsd}`} label="per task, each additional target" color="var(--color-accent)" />
        <Stat value={`${w.paper.humanMinPerTask} min`} label="human review per task" color="var(--color-accent)" />
      </Grid>}
      <VStack style={{position: 'relative', width: '100%', aspectRatio: '1564 / 406'}} onMouseLeave={() => setStage(null)}>
        <img src={`${MEDIA}workflow.svg`} alt="Five-stage workflow: spec, part model, tasks, trial solve, porting" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
        <svg viewBox="0 0 1564 406" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} role="group" aria-label="Workflow stages">
          {sel && <path d={`M0 0H1564V406H0Z M${sel.box[0]} ${sel.box[1]}h${sel.box[2]}v${sel.box[3]}h${-sel.box[2]}Z`} fillRule="evenodd" fill="white" fillOpacity="0.55" pointerEvents="none" />}
          {STAGES.map(s => <rect key={s.n} x={s.box[0]} y={s.box[1]} width={s.box[2]} height={s.box[3]} rx="14" fill="transparent" tabIndex={0} role="button" aria-label={`Stage ${s.n}: ${s.name}`} aria-pressed={stage === s.n}
            stroke={stage === s.n ? 'var(--color-accent)' : 'transparent'} strokeWidth="3" style={{cursor: 'pointer', outline: 'none'}}
            onMouseEnter={() => setStage(s.n)} onFocus={() => setStage(s.n)} onKeyDown={key(s.n)} />)}
        </svg>
        {sel && <HStack gap={5} wrap="wrap" vAlign="center" padding={4} role="status"
          style={{position: 'absolute', insetInline: '4%', [sel.box[1] < 100 ? 'bottom' : 'top']: '4%', pointerEvents: 'none', zIndex: 2, ...card, boxShadow: 'var(--shadow-high)'}}>
          <VStack gap={1} style={{flex: '1 1 16rem'}}>
            <Text type="code" size="sm" color="accent" weight="semibold" style={{textTransform: 'uppercase', letterSpacing: '0.06em'}}>Stage {sel.n} · {sel.name}</Text>
            <Text type="large" textWrap="pretty">{sel.line}</Text>
          </VStack>
          {metric}
        </HStack>}
      </VStack>
    </FigureFrame>
  </VStack>;
}
