import {VStack, HStack} from '@astryxdesign/core/Layout';
import {MEDIA, SectionHead, card, useReducedMotion} from './shared';

// Each clip keeps its own aspect ratio; widths are proportional to it so a row shares one height.
const VIDEOS = [
  {file: 'sbs_esp32_dashboard', aspect: 1280 / 854},
  {file: 'sbs_safebox', aspect: 1280 / 1138},
  {file: 'sbs_nrf_door', aspect: 1280 / 1138},
  {file: 'sbs_max7219_water_level', aspect: 1280 / 1138},
];

export function Physical() {
  const reduced = useReducedMotion();
  return <VStack gap={8}>
    <SectionHead kicker="06 · Real hardware" title="Verified on real boards" />
    <HStack gap={4} wrap="wrap">
      {VIDEOS.map(v => <VStack key={v.file} style={{...card, overflow: 'hidden', flex: `${v.aspect} 1 ${v.aspect * 14}rem`, minWidth: 0}}>
        <video src={`${MEDIA}${v.file}.mp4`} poster={`${MEDIA}${v.file}.webp`} muted loop playsInline autoPlay={!reduced} preload="metadata"
          aria-label="EmbedGym beside the same firmware on a real board" style={{width: '100%', display: 'block', aspectRatio: String(v.aspect), objectFit: 'cover', transform: 'scale(1.02)'}} />
      </VStack>)}
    </HStack>
  </VStack>;
}
