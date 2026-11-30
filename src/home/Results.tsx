import {useMemo, useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {type Catalog, type Mode, type Run, useData} from '../data';
import {Choice, FigureFrame, LEVELS, Legend, Plot, SectionHead, TipBody, fmtPct, passRate, shortModel, svgText, useChartWidth} from './shared';

const ROW = 52;
const EASE = '650ms cubic-bezier(.2,.7,.2,1)';
export const TARGET_SHORT: Record<string, string> = {
  atmega328p_arduino: 'Uno', atmega2560_arduino: 'Mega', esp32s3_arduino: 'ESP32 Arduino', esp32s3_espidf: 'ESP32 IDF', nrf52840_arduino: 'nRF Arduino', nrf52840_zephyr: 'nRF Zephyr',
};

export function Results({catalog}: {catalog: Catalog}) {
  const runs = useData<Run[]>('runs.json.gz');
  const [level, setLevel] = useState<Mode>('sim');
  const [target, setTarget] = useState('');
  const W = useChartWidth(), narrow = W < 600, LABEL = narrow ? 120 : 190;
  const rows = useMemo(() => {
    if (!runs.data) return [];
    const scoped = runs.data.filter(r => !target || r.target === target);
    return Object.entries(catalog.models).map(([id, name]) => {
      const mine = scoped.filter(r => r.model === id);
      const rate = Object.fromEntries(LEVELS.map(l => [l.mode, passRate(mine.filter(r => r.mode === l.mode)) ?? 0])) as Record<Mode, number>;
      return {id, name: shortModel(name), rate};
    }).sort((a, b) => b.rate[level] - a.rate[level]);
  }, [runs.data, catalog, target, level]);
  const x = (v: number) => LABEL + (W - LABEL - (narrow ? 50 : 100)) * v / 100;
  const order = Object.keys(catalog.models).sort();
  const lvl = LEVELS.find(l => l.mode === level)!;
  return <VStack gap={8}>
    <SectionHead kicker="04 · Results" title="Full EmbedGym helps every model" />
    <FigureFrame controls={<>
      <Choice label="Level" size="md" value={level} onChange={v => setLevel(v as Mode)} options={LEVELS.map(l => ({value: l.mode, label: l.name, color: l.color}))} />
      <Choice label="Board" value={target} onChange={setTarget} options={[{value: '', label: 'All boards'}, ...catalog.targets.map(t => ({value: t.id, label: TARGET_SHORT[t.id] ?? t.mcu}))]} />
    </>}>
      {level !== 'nosim' && <HStack gap={4} wrap="wrap"><Legend color="var(--embedgym-l1)" label={LEVELS[0].name} /><Legend color={lvl.color} label={`Gained with ${lvl.name}`} /></HStack>}
      {!runs.data ? <Text type="supporting" role="status">{runs.error ?? 'Loading…'}</Text> :
      <Plot>{tip => <svg viewBox={`0 0 ${W} ${rows.length * ROW + 26}`} width="100%" role="img" aria-label={`Tasks solved by model with ${lvl.name}`}>
        {[0, 25, 50, 75, 100].map(t => <g key={t}><path d={`M${x(t)} 0V${rows.length * ROW}`} stroke="var(--embedgym-grid)" strokeDasharray="3 4" /><text x={x(t)} y={rows.length * ROW + 18} textAnchor="middle" style={svgText.axis}>{t}%</text></g>)}
        {order.map(id => {
          const i = rows.findIndex(r => r.id === id);
          if (i < 0) return null;
          const r = rows[i], cur = r.rate[level], base = r.rate.nosim, gain = cur - base;
          const lower = level === 'nosim' ? cur : Math.min(base, cur);
          const cy = ROW / 2 + 6, h = 14;
          return <g key={id} style={{transform: `translateY(${i * ROW}px)`, transition: `transform ${EASE}`}}
            onMouseMove={e => tip.show(e, <TipBody title={r.name} rows={LEVELS.map(l => [l.name, fmtPct(r.rate[l.mode]), l.color] as [string, string, string])} />)}>
            <rect x="0" y="3" width={W} height={ROW - 6} rx="10" fill="transparent" />
            <text x="0" y={cy + 4.5} style={svgText.label}>{r.name}</text>
            <rect x={x(0)} y={cy - h / 2} height={h} rx="4" width={x(100) - x(0)} fill="var(--embedgym-track)" />
            <rect x={x(0)} y={cy - h / 2} height={h} rx="4" width={x(lower) - x(0)} fill={level === 'nosim' ? lvl.color : 'var(--embedgym-l1)'} style={{transition: `width ${EASE}`}} />
            {level !== 'nosim' && <rect x={x(lower) - 4} y={cy - h / 2} height={h} rx="4" width={Math.max(0, x(cur) - x(lower) + 4)} fill={lvl.color} style={{transition: `width ${EASE}, x ${EASE}`}} />}
            <text x={x(cur) + 10} y={cy + 4.5} style={{...svgText.strong, transition: `x ${EASE}`}}>{cur.toFixed(1)}</text>
            {/* The gain sits on the dark segment it measures. */}
            {/* The gain sits in the space just above the dark segment it measures. */}
            {level !== 'nosim' && gain > 0 && <text x={(x(lower) + x(cur)) / 2} y={cy - h / 2 - 5} textAnchor="middle" style={{fill: 'var(--color-accent)', fontSize: 11, fontWeight: 600, fontFamily: 'var(--font-family-code)', fontVariantNumeric: 'tabular-nums', transition: `x ${EASE}`}}>+{gain.toFixed(1)}</text>}
          </g>;
        })}
      </svg>}</Plot>}
      <HStack><Button label="Full leaderboard →" variant="ghost" href="#/leaderboard" /></HStack>
    </FigureFrame>
  </VStack>;
}
