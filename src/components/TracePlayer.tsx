import {useEffect, useMemo, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {CodeBlock} from '@astryxdesign/core/CodeBlock';
import {type RunDetail} from '../data';
import {buildTrace, lineDiff, type TraceEvent} from '../trace';
import type {SimLine} from '../../vendor/velxio/demo/lab/extract';
import {CircuitScene, type TraceNote} from './TaskAnimation';
import {Choice, card, useMedia, useReducedMotion} from '../home/shared';

// Step kinds: what the agent did, drawn as a coloured mark. Hardware runs are warm (stimulus).
const KIND: Record<string, {mark: string; color: string}> = {
  write: {mark: '✎', color: 'var(--embedgym-l3)'},
  compile: {mark: '⚙', color: 'var(--embedgym-slate-3)'},
  simulate: {mark: '▶', color: 'var(--embedgym-signal)'},
  submit: {mark: '✓', color: 'var(--embedgym-verified)'},
};
const isSubmit = (e: TraceEvent) => e.kind === 'submit' || /COMPLETE_TASK_AND_SUBMIT/.test(e.call?.command ?? '');
const kindOf = (e: TraceEvent) => KIND[isSubmit(e) ? 'submit' : e.kind] ?? {mark: '·', color: 'var(--embedgym-slate-1)'};
const labelOf = (e: TraceEvent) => isSubmit(e) ? 'Submit' : e.label;
const firstSentence = (text: string) => text.replace(/^#+\s*THOUGHT\s*/i, '').split(/(?<=[.!?])\s/)[0] ?? '';
/** A command as one line: heredoc bodies folded, the rest joined (python3 -c "…" shows its code). */
const commandLine = (command: string) => foldCommand(command).replace(/\s+/g, ' ').trim();
/** A command for display: heredoc bodies folded to their first lines. */
function foldCommand(command: string) {
  const lines = command.split('\n'), out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    const doc = /<<-?\s*(['"]?)(\w+)\1/.exec(lines[i]);
    if (!doc) continue;
    const end = lines.findIndex((l, j) => j > i && l.trim() === doc[2]);
    if (end < 0) continue;
    const body = lines.slice(i + 1, end);
    out.push(...body.slice(0, 3), ...(body.length > 3 ? [`  … ${body.length - 3} more lines`] : []), lines[end]);
    i = end;
  }
  return out.join('\n');
}
/** Steps whose command says what they did: plain shell and library lookups. */
const shows = (e: TraceEvent) => !!e.call && (e.kind === 'shell' || e.kind === 'lib') && !isSubmit(e);

/** Recorded replay: a sticky stage (board, serial or code) beside a hover-to-select step rail. */
export function TracePlayer({detail}: {detail: RunDetail}) {
  const trace = useMemo(() => buildTrace(detail), [detail]);
  const narrow = useMedia('(max-width: 56rem)');
  const [selected, setSelected] = useState(() => Math.max(0, trace.events.findIndex(e => e.kind === 'simulate')));
  const [playing, setPlaying] = useState(false);
  const [hovered, setHovered] = useState<number | null>(null);
  const event = trace.events[selected];
  const [view, setView] = useState<'output' | 'code'>('output');
  useEffect(() => {setView(event?.kind === 'write' ? 'code' : 'output');}, [selected]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!playing) return;
    if (selected >= trace.events.length - 1) {setPlaying(false); return;}
    const timer = setTimeout(() => setSelected(n => n + 1), 2600);
    return () => clearTimeout(timer);
  }, [playing, selected, trace.events.length]);
  if (!event) return <Text>No saved trajectory.</Text>;
  const pick = (i: number) => {setSelected(i); setPlaying(false);};
  return <VStack gap={5}>
    {/* Whole-run strip: one segment per step, hover to jump. */}
    <HStack gap={0.5} vAlign="center" role="group" aria-label="Steps">
      {trace.events.map((e, i) => <VStack key={e.id} role="button" tabIndex={0} aria-label={`Step ${i + 1}: ${labelOf(e)}`} aria-pressed={i === selected}
        onMouseEnter={() => pick(i)} onFocus={() => pick(i)}
        style={{flex: 1, height: i === selected ? 14 : 8, borderRadius: 4, background: kindOf(e).color, opacity: i === selected ? 1 : 0.45, cursor: 'pointer', transition: 'height 150ms, opacity 150ms'}} />)}
      <Button size="sm" variant="secondary" label={playing ? 'Pause' : 'Play'} onClick={() => {if (selected >= trace.events.length - 1) setSelected(0); setPlaying(p => !p);}} />
    </HStack>
    <HStack gap={6} vAlign="start" wrap={narrow ? 'wrap' : 'nowrap'}>
      <VStack gap={3} style={{flex: '1.3 1 26rem', minWidth: 0, position: narrow ? 'static' : 'sticky', top: '5rem'}}>
        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          <HStack gap={2} vAlign="center">
            <Text type="code" size="sm" weight="semibold" style={{color: kindOf(event).color}}>{kindOf(event).mark} {labelOf(event)}</Text>
            {event.version != null && <Text type="code" size="sm" color="secondary">v{event.version}</Text>}
          </HStack>
          <Choice label="View" value={view} onChange={v => setView(v as 'output' | 'code')} options={[{value: 'output', label: 'Output'}, {value: 'code', label: 'Code'}]} />
        </HStack>
        {view === 'output' ? <Stage key={event.id} event={event} detail={detail} /> : <CodeView event={event} trace={trace} />}
      </VStack>
      <VStack gap={0} style={{flex: '1 1 18rem', minWidth: 0}} role="list" aria-label="Agent steps">
        {trace.events.map((e, i) => {
          const k = kindOf(e), on = i === selected, last = i === trace.events.length - 1;
          return <HStack key={e.id} gap={3} vAlign="start" role="listitem" tabIndex={0} aria-current={on ? 'step' : undefined}
            onClick={() => pick(i)} onKeyDown={k => {if (k.key === 'Enter' || k.key === ' ') {k.preventDefault(); pick(i);}}}
            onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(h => h === i ? null : h)} style={{cursor: 'pointer', outline: 'none'}}>
            <VStack hAlign="center" style={{alignSelf: 'stretch', width: 26, flexShrink: 0}}>
              <VStack hAlign="center" vAlign="center" style={{width: 26, height: 26, borderRadius: 26, flexShrink: 0, background: on ? k.color : 'var(--embedgym-track)', transition: 'background 150ms'}}>
                <Text size="sm" weight="semibold" style={{color: on ? 'white' : k.color}}>{k.mark}</Text>
              </VStack>
              {!last && <VStack style={{flex: 1, width: 2, background: 'var(--embedgym-grid)', marginBlock: 3}} />}
            </VStack>
            <VStack gap={0.5} paddingBlockEnd={3} padding={1} style={{flex: 1, minWidth: 0, borderRadius: 'var(--radius-element)', background: on ? 'var(--embedgym-highlight)' : hovered === i ? 'var(--embedgym-track)' : undefined, transition: 'background 150ms'}}>
              <HStack gap={2} vAlign="center">
                <Text size="sm" weight="semibold">{labelOf(e)}</Text>
                {e.step?.kind === 'compile' && <Text size="sm" style={{color: e.step.ok ? 'var(--embedgym-verified)' : 'var(--embedgym-signal)'}}>{e.step.ok ? 'ok' : 'error'}</Text>}
              </HStack>
              {shows(e) && <Text type="code" size="sm" color="secondary" style={{whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{commandLine(e.call!.command)}</Text>}
              {on && firstSentence(e.thought) && <Text size="sm" color="secondary" textWrap="pretty">{firstSentence(e.thought)}</Text>}
            </VStack>
          </HStack>;
        })}
        <HStack gap={3} vAlign="start" paddingBlockStart={1}>
          <VStack hAlign="center" vAlign="center" style={{width: 26, height: 26, borderRadius: 26, flexShrink: 0, background: detail.verdict === 'pass' ? 'var(--embedgym-verified)' : 'var(--embedgym-slate-3)'}}>
            <Text size="sm" weight="semibold" style={{color: 'white'}}>{detail.verdict === 'pass' ? '✓' : '✕'}</Text>
          </VStack>
          <VStack gap={1} style={{minWidth: 0}}>
            <Text size="sm" weight="semibold">{detail.verdict === 'pass' ? 'Passed test' : 'Failed test'}</Text>
            {detail.failing.slice(0, 3).map(f => <Text key={f} type="code" size="sm" color="secondary" style={{overflowWrap: 'anywhere'}}>{f.replace(/^\[FAIL\]\s*/, '')}</Text>)}
          </VStack>
        </HStack>
      </VStack>
    </HStack>
  </VStack>;
}

/** Board view: the circuit with only what the run observed, plus a replay of its serial/read log. */
function Stage({event, detail}: {event: TraceEvent; detail: RunDetail}) {
  const reduced = useReducedMotion();
  const duration = event.step?.kind === 'simulate' ? Math.max(event.step.runMs, ...event.lines.map(l => l.t)) : 0;
  const [time, setTime] = useState(reduced ? duration : 0);
  useEffect(() => {
    if (reduced || !duration || time >= duration) return;
    const timer = setTimeout(() => setTime(t => Math.min(duration, t + Math.max(50, duration / 60))), 50);
    return () => clearTimeout(timer);
  }, [time, duration, reduced]);
  const lines = event.lines.filter(l => l.t <= time && l.kind !== 'end');
  const action = [...lines].reverse().find(l => l.kind === 'action');
  const component = /^(?:set|do|read) ([\w-]+)\./.exec(action?.text ?? '')?.[1] ?? null;
  const {values, keys, notes} = partState(event.lines, time, duration / 15);
  const compile = event.step?.kind === 'compile' ? event.step : null;
  const simulated = event.step?.kind === 'simulate';
  // The board only changes while the firmware runs, so it is drawn for simulator runs only,
  // with the serial output and set / press / read lines that run produced.
  return <VStack gap={3} padding={4} style={card}>
    {simulated && <VStack padding={2} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
      <CircuitScene task={detail.task} target={detail.target} traceComponent={component} traceValues={values} traceKeys={keys} traceNotes={notes} paused />
    </VStack>}
    {simulated && <>
      <VStack style={{height: 4, borderRadius: 4, background: 'var(--embedgym-track)', overflow: 'hidden'}}><VStack style={{width: `${duration ? 100 * time / duration : 100}%`, height: '100%', background: 'var(--embedgym-signal)'}} /></VStack>
      <VStack gap={0.5} padding={3} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-element)', minHeight: '9rem'}}>
        <Text type="code" size="sm" weight="semibold" color="secondary">SERIAL · I/O</Text>
        {/* Nothing printed: show what the simulator said instead (no output in N ms, a bad action, no firmware). */}
        {!event.lines.some(l => l.kind !== 'end') && <Text type="code" size="sm" color="secondary" style={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>
          {(event.call?.output ?? '').split('=== vlx-run: simulator output ===').pop()!.trim().split('\n').slice(0, 8).join('\n') || 'No serial output'}
        </Text>}
        {lines.slice(-10).map((l, i) => <HStack key={i} gap={3}>
          <Text type="code" size="sm" color="secondary" hasTabularNumbers style={{width: '4.5rem', flexShrink: 0}}>{(l.t / 1000).toFixed(2)}s</Text>
          <Text type="code" size="sm" style={{color: l.kind === 'action' ? (l.text.startsWith('read') ? 'var(--embedgym-l3)' : 'var(--embedgym-signal)') : undefined, overflowWrap: 'anywhere'}}>{l.text}</Text>
        </HStack>)}
      </VStack>
    </>}
    {!simulated && event.call && <Terminal command={event.call.command} output={compile || isSubmit(event) ? undefined : event.call.output} code={event.call.returncode} />}
    {compile && <Text type="code" size="sm" style={{whiteSpace: 'pre-wrap', color: compile.ok ? 'var(--embedgym-verified)' : 'var(--embedgym-signal)'}}>{compile.ok ? `Compiled · ${compile.excerpt}` : compile.excerpt.split('\n').slice(0, 6).join('\n')}</Text>}
  </VStack>;
}

/** Code view: the version this step produced, as a diff against the previous one when known. */
function CodeView({event, trace}: {event: TraceEvent; trace: ReturnType<typeof buildTrace>}) {
  const version = trace.versions.find(v => v.n === event.version);
  const previous = trace.versions.find(v => v.n === (event.version ?? 0) - 1);
  const diff = previous?.source != null && version?.source != null ? lineDiff(previous.source, version.source) : null;
  if (version?.source == null) return <VStack padding={4} style={card}><Text color="secondary">{version ? 'Code not available at this step.' : 'No code yet at this step.'}</Text></VStack>;
  return <CodeBlock code={diff ?? version.source} language="cpp" isDiff={diff != null} title={diff ? `v${previous!.n} → v${version.n}` : `v${version.n}`} width="100%" maxHeight="var(--embedgym-code-height)" hasLineNumbers={diff == null} isWrapped />;
}

/** What a shell step ran and printed: the command (heredocs folded) and the tail of its output. */
function Terminal({command, output, code}: {command: string; output?: string | null; code: number | null}) {
  const lines = (output ?? '').replace(/\n$/, '').split('\n');
  const tail = lines.slice(-12);
  return <VStack gap={2} padding={3} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-element)', minWidth: 0}}>
    <Text type="code" size="sm" weight="semibold" style={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{foldCommand(command).split('\n').map((l, i) => (i ? '  ' : '$ ') + l).join('\n')}</Text>
    {output === undefined ? null : output === null ? <Text type="code" size="sm" color="secondary">output not saved</Text>
      : !output.trim() ? <Text type="code" size="sm" color="secondary">(no output{code ? `, exit ${code}` : ''})</Text>
      : <Text type="code" size="sm" color="secondary" style={{whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>{lines.length > tail.length ? `… ${lines.length - tail.length} earlier lines\n` : ''}{tail.join('\n')}</Text>}
  </VStack>;
}

const parse = (raw: string): unknown => {try {return JSON.parse(raw);} catch {return raw;}};

/**
 * Each part as the record leaves it at `time`: buttons held (`do X.down` … `up`), keypad keys held
 * (`do KP1.5.down`), encoder turns, values set (`set X.p = v`) and values read back. A press stays
 * drawn for at least `minHold` ms, so a 100 ms tap is still visible in a compressed replay.
 */
function partState(lines: SimLine[], time: number, minHold: number) {
  const values: Record<string, Record<string, unknown>> = {};
  const held: Record<string, Set<string>> = {};
  const downAt: Record<string, number> = {};
  const turns: Record<string, number> = {};
  // The latest action on each part, labelled on the board for a while (4 × minHold).
  const recent = new Map<string, {t: number; note: TraceNote}>();
  const note = (id: string, t: number, text: string, tone: TraceNote['tone']) => recent.set(id, {t, note: {id, text, tone}});
  const press = (id: string, key: string | undefined, on: boolean) => {
    if (key) {const set = held[id] ??= new Set(); if (on) set.add(key); else set.delete(key);}
    else (values[id] ??= {}).pressed = on;
  };
  for (const line of lines) {
    if (line.kind !== 'action' || line.t > time) continue;
    let m;
    if ((m = /^read ([\w-]+)\.(\w+) = /.exec(line.text)) && line.value !== undefined) {
      (values[m[1]] ??= {})[m[2]] = parse(line.value);
      note(m[1], line.t, `${m[2]} = ${line.value}`, 'read');
    } else if ((m = /^set ([\w-]+)\.(\w+)\s*=\s*(.*)$/.exec(line.text))) {
      (values[m[1]] ??= {})[m[2]] = parse(m[3].trim());
      note(m[1], line.t, `${m[2]} = ${m[3].trim()}`, 'set');
    } else if ((m = /^do ([\w-]+)\.(?:(.+)\.)?(down|up|press|click|tap)$/.exec(line.text))) {
      const [, id, key, act] = m, slot = `${id}/${key ?? ''}`;
      note(id, line.t, `${key ? `${key} ` : ''}${act === 'down' ? '↓' : act === 'up' ? '↑' : act}`, 'set');
      if (act === 'down') {downAt[slot] = line.t; press(id, key, true);}
      // A release shows once the press has been visible for minHold.
      else if (act === 'up') press(id, key, time < Math.max(line.t, (downAt[slot] ?? line.t) + minHold));
      else press(id, key, time < line.t + minHold);
    } else if ((m = /^do ([\w-]+)\.(\w+)$/.exec(line.text)) && !/Step$/.test(m[2])) {
      note(m[1], line.t, m[2], 'set'); // remoteOn, connect, subscribe …
    } else if ((m = /^do ([\w-]+)\.(counterClockwiseStep|clockwiseStep)$/.exec(line.text))) {
      turns[m[1]] = (turns[m[1]] ?? 0) + (m[2] === 'clockwiseStep' ? 15 : -15);
      note(m[1], line.t, m[2] === 'clockwiseStep' ? '↻ step' : '↺ step', 'set');
      (values[m[1]] ??= {}).angle = ((turns[m[1]] % 360) + 360) % 360;
    }
  }
  const notes = [...recent.values()].filter(r => time - r.t < 4 * minHold).map(r => r.note);
  return {values, notes, keys: Object.fromEntries(Object.entries(held).map(([id, k]) => [id, [...k]]))};
}
