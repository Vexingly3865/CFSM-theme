import bgMetaverse from '../assets/p5/bg-metaverse.svg';
import bgVelvet from '../assets/p5/bg-velvet.svg';
import bgCalling from '../assets/p5/bg-calling.svg';
import phantomEmblem from '../assets/p5/phantom-emblem.svg';

import charJoker from '../assets/p5/char-joker.svg';
import charOracle from '../assets/p5/char-oracle.svg';
import charPanther from '../assets/p5/char-panther.svg';
import charQueen from '../assets/p5/char-queen.svg';
import charFox from '../assets/p5/char-fox.svg';
import charMona from '../assets/p5/char-mona.svg';

export const PHANTOM_EMBLEM_URL = phantomEmblem;

export const P5_BACKGROUNDS = {
  metaverse: {
    id: 'metaverse',
    url: bgMetaverse,
    labelKey: 'drawer.bgMetaverse',
  },
  velvet: {
    id: 'velvet',
    url: bgVelvet,
    labelKey: 'drawer.bgVelvet',
  },
  calling: {
    id: 'calling',
    url: bgCalling,
    labelKey: 'drawer.bgCalling',
  },
  none: {
    id: 'none',
    url: '',
    labelKey: 'drawer.bgNone',
  },
};

export const P5_CHARACTERS = {
  joker: {
    id: 'joker',
    codename: 'JOKER',
    roleZh: '怪盗团团长',
    roleEn: 'PHANTOM LEADER',
    quoteZh: '「全节点锁定，准备夺取监控心脏。」',
    quoteEn: '"Show me your true form. All telemetry locked."',
    color: '#E60012',
    image: charJoker,
    cutinPosition: '50% 34%',
  },
  oracle: {
    id: 'oracle',
    codename: 'ORACLE',
    roleZh: '黑客领航员',
    roleEn: 'NAVIGATOR',
    quoteZh: '「全频段扫描完成！实时链路畅通无阻。」',
    quoteEn: '"Full-spectrum scan complete! Live link is green."',
    color: '#39FF14',
    image: charOracle,
    cutinPosition: '50% 35%',
  },
  panther: {
    id: 'panther',
    codename: 'PANTHER',
    roleZh: '猩红先锋',
    roleEn: 'CRIMSON VANGUARD',
    quoteZh: '「异常波动？交给怪盗团一口气扫清！」',
    quoteEn: '"Spikes detected? Let us clear the stage!"',
    color: '#EC4899',
    image: charPanther,
    cutinPosition: '50% 34%',
  },
  queen: {
    id: 'queen',
    codename: 'QUEEN',
    roleZh: '战术参谋',
    roleEn: 'TACTICIAN',
    quoteZh: '「各节点状态井然有序，持续保持压制。」',
    quoteEn: '"Formation holds steady. Maintaining tactical oversight."',
    color: '#38BDF8',
    image: charQueen,
    cutinPosition: '50% 34%',
  },
  fox: {
    id: 'fox',
    codename: 'FOX',
    roleZh: '绘师斥候',
    roleEn: 'ARTIST SCOUT',
    quoteZh: '「如此优雅的曲线，正是系统的美学。」',
    quoteEn: '"Observe the symmetry of these telemetry curves."',
    color: '#3B82F6',
    image: charFox,
    cutinPosition: '50% 34%',
  },
  mona: {
    id: 'mona',
    codename: 'MONA',
    roleZh: '向导黑猫',
    roleEn: 'PHANTOM GUIDE',
    quoteZh: '「干得漂亮！别忘了及时巡检每一台节点！」',
    quoteEn: '"Looking cool! Keep an eye on every node!"',
    color: '#FACC15',
    image: charMona,
    cutinPosition: '50% 44%',
  },
};

export const P5_CHARACTER_LIST = Object.values(P5_CHARACTERS);

export function getCharacterById(id) {
  return P5_CHARACTERS[id] || P5_CHARACTERS.joker;
}

/**
 * Deterministic Phantom Thief party member assignment for each server card.
 */
export function pickCardCharacter(serverId) {
  const str = String(serverId ?? '0');
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return P5_CHARACTER_LIST[hash % P5_CHARACTER_LIST.length];
}

export function sanitizeImageUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|\/|\.\/|data:image\/)/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}
