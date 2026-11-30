// Hardware catalog uses the search/filter/grid pattern of Astryx's library scaffold.
import {useState} from 'react';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Grid} from '@astryxdesign/core/Grid';
import {Text, Heading} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Section} from '@astryxdesign/core/Section';
import {Table} from '@astryxdesign/core/Table';
import {type Catalog, targetLabel, useData} from '../data';
import {Detail, Empty, Filter, Intro, LoadState, SourceCode} from '../components/ResearchUI';
import {PartStrip, artUrl, usePartArt} from '../components/HardwareArt';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Choice, SectionHead, card} from '../home/shared';

const BOARD_ART: Record<string, {img: string; isa: string; emulator: string}> = {
  ATmega328P: {img: 'arduino-uno', isa: '8-bit AVR', emulator: 'avr8js'},
  ATmega2560: {img: 'arduino-mega', isa: '8-bit AVR', emulator: 'avr8js'},
  'ESP32-S3': {img: 'esp32-s3', isa: 'Xtensa LX7', emulator: 'QEMU'},
  nRF52840: {img: 'nrf52840-dk', isa: 'Arm Cortex-M4F', emulator: 'Renode'},
};

export default function Hardware({catalog}: {catalog: Catalog}) {
  const [query, setQuery] = useState('');
  const [section, setSection] = useState('');
  const art = usePartArt();
  const peripherals = catalog.components.filter(p => p.kind === 'peripheral');
  const parts = peripherals.filter(p => (!section || p.section === section) && `${p.id} ${p.name}`.toLowerCase().includes(query.toLowerCase()));
  const mcus = [...new Set(catalog.targets.map(t => t.mcu))];
  return <VStack gap={8}>
    <SectionHead kicker="Hardware" title={`${mcus.length} MCUs, ${catalog.targets.length} boards, ${peripherals.length} peripherals`} />
    <Grid columns={{minWidth: 220, max: 4}} gap={4}>{mcus.map(mcu => {
      const info = BOARD_ART[mcu];
      const targets = catalog.targets.filter(t => t.mcu === mcu);
      return <VStack key={mcu} gap={3} padding={5} style={card}>
        <VStack hAlign="center" padding={3} style={{background: 'var(--embedgym-highlight)', borderRadius: 'var(--radius-container)'}}>
          {info && <img src={`${import.meta.env.BASE_URL}hardware/${info.img}.svg`} alt={`${mcu} board`} style={{width: '100%', height: '6rem', objectFit: 'contain'}} />}
        </VStack>
        <VStack gap={0.5}><Heading level={3}>{mcu}</Heading><Text type="code" size="xsm" color="secondary">{info?.isa} · {info?.emulator}</Text></VStack>
        <HStack gap={1} wrap="wrap">{targets.map(t => <Text key={t.id} size="xsm" weight="medium" style={{padding: '2px 10px', borderRadius: 'var(--radius-full)', background: 'var(--embedgym-track)'}}>{t.framework} · {t.taskCount}</Text>)}</HStack>
      </VStack>;
    })}</Grid>
    <VStack gap={2}>
      <TextInput label="Search" isLabelHidden placeholder="Search peripherals" value={query} onChange={setQuery} hasClear width="100%" />
      <Choice label="Category" value={section} onChange={setSection} options={[{value: '', label: 'All'}, ...[...new Set(peripherals.map(p => p.section))].map(v => ({value: v, label: `${v} · ${peripherals.filter(p => p.section === v).length}`}))]} />
    </VStack>
    {!parts.length ? <Empty reset={() => {setQuery(''); setSection('');}} /> : <Grid columns={{minWidth: 150, max: 6}} gap={3}>{parts.map(part => <ClickableCard key={part.id} label={part.name} href={`#/component/${part.id}`} padding={3} variant="transparent">
      <VStack gap={2} hAlign="center">
        <VStack hAlign="center" vAlign="center" style={{height: '4.5rem', width: '100%'}}>{artUrl(art, part.id) && <img src={artUrl(art, part.id)!} alt="" loading="lazy" style={{maxHeight: '100%', maxWidth: '100%', objectFit: 'contain'}} />}</VStack>
        <Text size="xsm" weight="medium" justify="center" maxLines={2}>{part.name}</Text>
      </VStack>
    </ClickableCard>)}</Grid>}
  </VStack>;
}

type ModelFiles = {id: string; artifacts: {path: string; sha256: string; code: string; kind: string}[]};
export function ComponentPage({id, catalog}: {id: string; catalog: Catalog}) {
  const part = catalog.components.find(p => p.id === id);
  const source = useData<ModelFiles>(part ? `models/${id}.json` : null);
  if (!part) return <Intro title="Component not found" />;
  return <VStack gap={6}>
    <Button label="← Hardware library" href="#/hardware" variant="ghost" />
    <Intro eyebrow={part.section.toUpperCase()} title={part.name} />
    <PartStrip parts={[part.id]} />
    <Detail label="CLI controls & pins">{part.usage.map((line, i) => <SourceCode key={i} title={`Interface ${i + 1}`} code={line} />)}<Text>{part.pins}</Text></Detail>
    <Detail label="Target verification"><Table data={catalog.targets.map(t => ({id: t.id, target: targetLabel(catalog, t.id), verified: part.verified.includes(t.id) ? 'Verified' : 'Not recorded', implemented: part.implemented.includes(t.id) ? 'Recorded' : 'Not recorded'}))} idKey="id" columns={[{key: 'target', header: 'Target'}, {key: 'verified', header: 'Verification'}, {key: 'implemented', header: 'Selftest'}]} /><SourceCode title="Unit tests" code={part.unitTest ?? 'Not recorded'} /></Detail>
    <Section padding={0} paddingBlock={4} dividers={['top']}><VStack gap={4}>
      <Heading level={2}>Model & tests</Heading>
      {!source.data ? <LoadState error={source.error} retry={source.retry} /> : source.data.artifacts.length ? source.data.artifacts.map(file => <Detail key={file.path} label={`${file.kind === 'test' ? 'Test' : 'Model'} · ${file.path.split('/').pop()}`}><SourceCode title={file.path} code={file.code} language={file.path.endsWith('.py') ? 'python' : 'ts'} /></Detail>) : <Text>Source not linked.</Text>}
    </VStack></Section>
    <VStack gap={3}><Heading level={2}>Tasks</Heading>{catalog.tasks.filter(t => t.parts.includes(id)).map(t => <Button key={t.id} label={t.name} href={`#/task/${t.id}`} variant="ghost" />)}</VStack>
  </VStack>;
}
