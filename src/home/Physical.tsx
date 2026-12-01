import {VStack, HStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {MEDIA, SectionHead, card, rise, useReducedMotion, useReveal} from './shared';

// Each clip keeps its own aspect ratio; widths are proportional to it so a row shares one height.
// The ESP32 clip's last two rows are encoder padding (black), so its box stops above them.
const VIDEOS = [
  {file: 'sbs_esp32_dashboard', aspect: 1280 / 852, label: 'ESP32-S3 · Web dashboard'},
  {file: 'sbs_safebox', aspect: 1280 / 1138, label: 'Arduino Mega · Keypad safe'},
  {file: 'sbs_nrf_door', aspect: 1280 / 1138, label: 'nRF52840 · BLE lock'},
  {file: 'sbs_max7219_water_level', aspect: 1280 / 1138, label: 'Arduino Uno · Water level'},
];

export function Physical() {
  const reduced = useReducedMotion();
  const [row, seen] = useReveal<HTMLDivElement>();
  return <VStack gap={8}>
    <SectionHead kicker="Hardware validation" title="Tested on physical boards" />
    <HStack ref={row} gap={4} wrap="wrap">
      {VIDEOS.map((v, i) => <VStack key={v.file} style={{...card, overflow: 'hidden', flex: `${v.aspect} 1 ${v.aspect * 14}rem`, minWidth: 0, ...rise(seen, i, 'translateX(-2rem)')}}>
        <video src={`${MEDIA}${v.file}.mp4`} poster={`${MEDIA}${v.file}.webp`} muted loop playsInline autoPlay={!reduced} preload="metadata"
          aria-label={v.label} style={{width: '100%', display: 'block', aspectRatio: String(v.aspect), objectFit: 'cover', objectPosition: 'center top'}} />
        <VStack padding={3}><Text size="sm" weight="medium">{v.label}</Text></VStack>
      </VStack>)}
    </HStack>
  </VStack>;
}
