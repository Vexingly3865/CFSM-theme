import bgMetaverse from '../assets/p5/bg-metaverse.svg';
import bgVelvet from '../assets/p5/bg-velvet.svg';
import bgCalling from '../assets/p5/bg-calling.svg';
import atlasA from '../assets/p5/print/persona5-atlas-01.webp';
import atlasB from '../assets/p5/print/persona5-atlas-02.webp';
import atlasC from '../assets/p5/print/persona5-atlas-03.webp';
import noir from '../assets/p5/print/noir.webp';
import cover from '../assets/p5/print/hero-tech.webp';
import mask from '../assets/p5/mask.svg';

export const PHANTOM_EMBLEM_URL = mask;
export const JOKER_BANNER = cover;

export const P5_BACKGROUNDS = {
  metaverse: { id: 'metaverse', url: bgMetaverse, labelKey: 'drawer.bgMetaverse' },
  velvet: { id: 'velvet', url: bgVelvet, labelKey: 'drawer.bgVelvet' },
  calling: { id: 'calling', url: bgCalling, labelKey: 'drawer.bgCalling' },
  none: { id: 'none', url: '', labelKey: 'drawer.bgNone' },
};

// Source rectangles keep eyes in frame on both narrow card strips and wide covers.
const dimensions = new Map([
  [atlasA, [1672, 941]],
  [atlasB, [1536, 1024]],
  [atlasC, [1536, 1024]],
  [noir, [3000, 1680]],
]);

function portrait(id, sheet, crop) {
  const [width, height] = dimensions.get(sheet);
  return { id, codename: id.toUpperCase(), sheet, width, height, crop, mirror: sheet !== noir };
}

export const P5_CHARACTER_LIST = [
  portrait('joker', atlasA, '12 22 672 320'),
  portrait('panther', atlasA, '848 480 548 298'),
  portrait('fox', atlasB, '24 20 716 300'),
  portrait('queen', atlasB, '784 22 728 316'),
  portrait('oracle', atlasB, '26 534 714 326'),
  portrait('skull', atlasA, '850 16 638 353'),
  portrait('mona', atlasA, '16 490 752 370'),
  portrait('crow', atlasB, '782 530 728 308'),
  portrait('noir', noir, '1480 385 1510 750'),
  portrait('violet', atlasC, '20 30 716 340'),
];

export const P5_CHARACTERS = Object.fromEntries(P5_CHARACTER_LIST.map(char => [char.id, char]));

export function getCharacterById(id) {
  return typeof id === 'string' && Object.hasOwn(P5_CHARACTERS, id)
    ? P5_CHARACTERS[id] : P5_CHARACTERS.joker;
}

export function sanitizeImageUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return /^(https?:\/\/|\/|\.\/|data:image\/)/i.test(trimmed) ? trimmed : '';
}
