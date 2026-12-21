import atlasA from '../assets/p5/print/persona5-atlas-01.webp';
import atlasB from '../assets/p5/print/persona5-atlas-02.webp';
import atlasC from '../assets/p5/print/persona5-atlas-03.webp';
import noir from '../assets/p5/print/noir.webp';
import wallJoker from '../assets/p5/print/wall-joker.webp';
import wallPanther from '../assets/p5/print/wall-panther.webp';
import wallFox from '../assets/p5/print/wall-fox.webp';
import wallQueen from '../assets/p5/print/wall-queen.webp';
import wallOracle from '../assets/p5/print/wall-oracle.webp';
import wallSkull from '../assets/p5/print/wall-skull.webp';
import wallMona from '../assets/p5/print/wall-mona.webp';
import wallCrow from '../assets/p5/print/wall-crow.webp';
import wallViolet from '../assets/p5/print/wall-violet.webp';
import mask from '../assets/p5/mask.svg';

export const PHANTOM_EMBLEM_URL = mask;

// Card portraits stay on the compact atlases; full-screen wallpapers use standalone HD assets.
const dimensions = new Map([
  [atlasA, [1672, 941]],
  [atlasB, [1536, 1024]],
  [atlasC, [1536, 1024]],
  [noir, [3000, 1680]],
  [wallJoker, [2016, 1134]],
  [wallPanther, [2016, 1134]],
  [wallSkull, [2016, 1134]],
  [wallMona, [2016, 1134]],
  [wallFox, [1872, 1248]],
  [wallQueen, [1872, 1248]],
  [wallOracle, [1872, 1248]],
  [wallCrow, [1872, 1248]],
  [wallViolet, [1872, 1248]],
]);

// Anchor the eyes in the open space beside the data, regardless of screen shape.
function portrait(id, sheet, crop, wallSrc, frame, focusX, focusY) {
  const [width, height] = dimensions.get(sheet);
  const [sourceWidth, sourceHeight] = dimensions.get(wallSrc);
  const resolvedFrame = frame || [0, 0, sourceWidth, sourceHeight];
  return {
    id, codename: id.toUpperCase(), sheet, width, height, crop,
    wall: {
      src: wallSrc, sourceWidth, sourceHeight, frame: resolvedFrame, flip: wallSrc === noir,
      focusX, focusY,
    },
  };
}

export const P5_CHARACTER_LIST = [
  portrait('joker', atlasA, '12 22 672 320', wallJoker, null, 0.26, 0.30),
  portrait('panther', atlasA, '848 480 548 298', wallPanther, null, 0.28, 0.38),
  portrait('fox', atlasB, '24 20 716 300', wallFox, null, 0.51, 0.31),
  portrait('queen', atlasB, '784 22 728 316', wallQueen, null, 0.42, 0.37),
  portrait('oracle', atlasB, '26 534 714 326', wallOracle, null, 0.50, 0.34),
  portrait('skull', atlasA, '850 16 638 353', wallSkull, null, 0.35, 0.43),
  portrait('mona', atlasA, '16 490 752 370', wallMona, null, 0.41, 0.42),
  portrait('crow', atlasB, '782 530 728 308', wallCrow, null, 0.45, 0.32),
  portrait('noir', noir, '1480 385 1510 750', noir, [1430, 0, 1570, 1662], (2340 - 1430) / 1570, 725 / 1662),
  portrait('violet', atlasC, '20 30 716 340', wallViolet, null, 0.42, 0.37),
];

export const P5_CHARACTERS = Object.fromEntries(P5_CHARACTER_LIST.map(char => [char.id, char]));

export function getCharacterById(id) {
  return typeof id === 'string' && Object.hasOwn(P5_CHARACTERS, id)
    ? P5_CHARACTERS[id] : P5_CHARACTERS.joker;
}
