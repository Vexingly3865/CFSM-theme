import atlasA from '../assets/p5/print/persona5-atlas-01.webp';
import atlasB from '../assets/p5/print/persona5-atlas-02.webp';
import atlasC from '../assets/p5/print/persona5-atlas-03.webp';
import noir from '../assets/p5/print/noir.webp';
import skyline from '../assets/p5/print/hero-tech.webp';
import mask from '../assets/p5/mask.svg';

export const PHANTOM_EMBLEM_URL = mask;

// Atlas dimensions in source pixels. The card and wallpaper use separate frames.
const dimensions = new Map([
  [skyline, [1823, 863]],
  [atlasA, [1672, 941]],
  [atlasB, [1536, 1024]],
  [atlasC, [1536, 1024]],
  [noir, [3000, 1680]],
]);

// Anchor the eyes in the open space beside the data, regardless of screen shape.
function portrait(id, sheet, crop, frame, eyeX, eyeY) {
  const [width, height] = dimensions.get(sheet);
  const src = id === 'joker' ? skyline : sheet;
  const [sourceWidth, sourceHeight] = dimensions.get(src);
  const [x, y, w, h] = frame;
  return {
    id, codename: id.toUpperCase(), sheet, width, height, crop,
    wall: {
      src, sourceWidth, sourceHeight, frame, flip: src === noir,
      focusX: (eyeX - x) / w, focusY: (eyeY - y) / h,
    },
  };
}

export const P5_CHARACTER_LIST = [
  portrait('joker', atlasA, '12 22 672 320', [0, 0, 1823, 863], 446, 267),
  portrait('panther', atlasA, '848 480 548 298', [847, 480, 810, 450], 1080, 624),
  portrait('fox', atlasB, '24 20 716 300', [14, 14, 743, 489], 378, 146),
  portrait('queen', atlasB, '784 22 728 316', [780, 14, 742, 489], 1080, 189),
  portrait('oracle', atlasB, '26 534 714 326', [14, 521, 743, 489], 377, 692),
  portrait('skull', atlasA, '850 16 638 353', [850, 12, 810, 450], 1133, 184),
  portrait('mona', atlasA, '16 490 752 370', [14, 480, 810, 450], 337, 655),
  portrait('crow', atlasB, '782 530 728 308', [780, 521, 742, 489], 1095, 683),
  portrait('noir', noir, '1480 385 1510 750', [1430, 0, 1570, 1662], 2340, 725),
  portrait('violet', atlasC, '20 30 716 340', [16, 16, 741, 486], 325, 210),
];

export const P5_CHARACTERS = Object.fromEntries(P5_CHARACTER_LIST.map(char => [char.id, char]));

export function getCharacterById(id) {
  return typeof id === 'string' && Object.hasOwn(P5_CHARACTERS, id)
    ? P5_CHARACTERS[id] : P5_CHARACTERS.joker;
}
