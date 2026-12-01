import { ARENA_HALF_W, BrickData, LevelConfig, PlayerCount } from '../types/game';

/**
 * Modern Architectural Material Palette:
 * '.' = empty
 * 'R' = Crimson Coral (1 hit, 100 pts)
 * 'O' = Amber Gold (1 hit, 110 pts)
 * 'Y' = Solar Yellow (1 hit, 120 pts)
 * 'G' = Emerald Jade (1 hit, 100 pts)
 * 'C' = Electric Cyan (1 hit, 110 pts)
 * 'B' = Sapphire Blue (1 hit, 120 pts)
 * 'P' = Ultraviolet (1 hit, 130 pts)
 * 'S' = Brushed Titanium (2 hits, 220 pts)
 */
const BRICK_PALETTE: Record<string, { color: string; hp: 1 | 2; points: number }> = {
  R: { color: '#FF2A6D', hp: 1, points: 100 },
  O: { color: '#FF7A00', hp: 1, points: 110 },
  Y: { color: '#FFE600', hp: 1, points: 120 },
  G: { color: '#00E676', hp: 1, points: 100 },
  C: { color: '#00E5FF', hp: 1, points: 110 },
  B: { color: '#2979FF', hp: 1, points: 120 },
  P: { color: '#D500F9', hp: 1, points: 130 },
  S: { color: '#CBD5E1', hp: 2, points: 220 },
};

interface LevelBlueprint {
  name: string;
  baseBallSpeed: number;
  paddleWidth: number;
  dropChance: number;
  pattern: string[];
}

const CAMPAIGN_BLUEPRINTS: LevelBlueprint[] = [
  // Level 1: 3 rows
  {
    name: 'Başlangıç Hattı',
    baseBallSpeed: 15.0,
    paddleWidth: 4.0,
    dropChance: 0.28,
    pattern: [
      'CCCCCCCCCCCC',
      'BBBBBBBBBBBB',
      'GGGGGGGGGGGG',
    ],
  },
  // Level 2: 4 rows
  {
    name: 'İkiz Piramit',
    baseBallSpeed: 16.0,
    paddleWidth: 3.85,
    dropChance: 0.26,
    pattern: [
      '...SS..SS...',
      '..YYYYYYYY..',
      '.CC.SSSS.CC.',
      'BBBBBBBBBBBB',
    ],
  },
  // Level 3: 5 rows
  {
    name: 'Kinetik Dama',
    baseBallSpeed: 17.0,
    paddleWidth: 3.7,
    dropChance: 0.25,
    pattern: [
      'C.S.C.C.S.C.',
      '.P.S.P.P.S.P',
      'B.B.S.S.B.B.',
      '.G.G.G.G.G.G',
      'O.S.O.O.S.O.',
    ],
  },
  // Level 4: 6 rows
  {
    name: 'Yörünge Kalkanı',
    baseBallSpeed: 18.0,
    paddleWidth: 3.55,
    dropChance: 0.23,
    pattern: [
      '..S......S..',
      '...C....C...',
      '..CCSSSSCC..',
      '.GG.SSSS.GG.',
      'GGSSGGGGSSGG',
      'G.S......S.G',
    ],
  },
  // Level 5: 6 rows
  {
    name: 'İkiz Kuleler',
    baseBallSpeed: 19.0,
    paddleWidth: 3.45,
    dropChance: 0.22,
    pattern: [
      'SSSS....SSSS',
      'SRRS....SRRS',
      'OOSS.YY.SSOO',
      'YYYY.CC.YYYY',
      'GGSS.BB.SSGG',
      'SSSS....SSSS',
    ],
  },
  // Level 6: 7 rows
  {
    name: 'Elmas Matrisi',
    baseBallSpeed: 20.0,
    paddleWidth: 3.3,
    dropChance: 0.21,
    pattern: [
      '.....SS.....',
      '....SPPS....',
      '...CCSSCC...',
      '..GGSSSSGG..',
      '...BBSSBB...',
      '....SOOS....',
      '.....SS.....',
    ],
  },
  // Level 7: 7 rows
  {
    name: 'Prizma Dalgası',
    baseBallSpeed: 21.0,
    paddleWidth: 3.2,
    dropChance: 0.2,
    pattern: [
      'SS.RRRRRR.SS',
      'ROOSSSSSSOOR',
      'OOYYYYYYYYOO',
      'YYGGSSSSGGYY',
      'GGCCCCCCCCGG',
      'CCBBSSSSBBCC',
      'SS.PPPPPP.SS',
    ],
  },
  // Level 8: 8 rows
  {
    name: 'Titanyum Labirent',
    baseBallSpeed: 22.0,
    paddleWidth: 3.05,
    dropChance: 0.19,
    pattern: [
      'SSSSSSSSSSSS',
      'S.RRRRRRRR.S',
      'S.S.SSSS.S.S',
      'S.Y.CCCC.Y.S',
      'S.G.SSSS.G.S',
      'S.P.BBBB.P.S',
      'S.SOOOOOOS.S',
      'SSSS....SSSS',
    ],
  },
  // Level 9: 8 rows
  {
    name: 'Anka Kanatları',
    baseBallSpeed: 23.2,
    paddleWidth: 2.9,
    dropChance: 0.18,
    pattern: [
      'SS...SS...SS',
      'SSR.OOOO.RSS',
      'OOR.SSSS.ROO',
      'YYO.SSSS.OYY',
      '.SS.CCCC.SS.',
      '..G.SSSS.G..',
      '...GSSSSG...',
      '....SSSS....',
    ],
  },
  // Level 10: 9 rows
  {
    name: 'Final Çekirdeği',
    baseBallSpeed: 24.5,
    paddleWidth: 2.75,
    dropChance: 0.17,
    pattern: [
      'SSSSSSSSSSSS',
      'SS.YYYYYY.SS',
      'SS.SSSSSS.SS',
      'OO.PPPPPP.OO',
      'SS.CCCCCC.SS',
      'GG.SSSSSS.GG',
      'CC.BBBBBB.CC',
      'SSRR....RRSS',
      'SSSSSSSSSSSS',
    ],
  },
];

function buildBricks3D(pattern: string[], playerCount: PlayerCount): { bricks: BrickData[]; cols: number } {
  const rows = pattern.length;
  const cols = pattern[0]?.length ?? 12;

  const sideMargin = 1.0;
  const gapX = 0.18;
  const gapZ = 0.22;

  const usableWidth = (ARENA_HALF_W - sideMargin) * 2;
  const brickW = (usableWidth - gapX * (cols - 1)) / cols;
  const brickD = rows >= 8 ? 0.92 : 1.05;

  const totalGridW = brickW * cols + gapX * (cols - 1);
  const startX = -totalGridW / 2 + brickW / 2;

  const totalGridD = brickD * rows + gapZ * (rows - 1);
  // In 2-player mode, center bricks around z = 0 so both players attack equally.
  // In 1-player mode, place bricks in the upper-center zone (shifted toward -Z).
  const centerZ = playerCount === 2 ? 0 : -4.2;
  const startZ = centerZ - totalGridD / 2 + brickD / 2;

  const bricks: BrickData[] = [];
  let nextId = 1;

  for (let r = 0; r < rows; r++) {
    const rowStr = pattern[r];
    for (let c = 0; c < cols; c++) {
      const ch = rowStr[c];
      const spec = BRICK_PALETTE[ch];
      if (!spec) continue;

      bricks.push({
        id: nextId++,
        x: startX + c * (brickW + gapX),
        z: startZ + r * (brickD + gapZ),
        w: brickW,
        d: brickD,
        hp: spec.hp,
        maxHp: spec.hp,
        color: spec.color,
        points: spec.points,
      });
    }
  }

  return { bricks, cols };
}

export function getCampaignLevel(levelNumber: number, playerCount: PlayerCount): LevelConfig {
  const clampedIdx = Math.max(0, Math.min(CAMPAIGN_BLUEPRINTS.length - 1, levelNumber - 1));
  const blueprint = CAMPAIGN_BLUEPRINTS[clampedIdx];
  const { bricks, cols } = buildBricks3D(blueprint.pattern, playerCount);

  return {
    levelNumber,
    name: blueprint.name,
    rows: blueprint.pattern.length,
    cols,
    baseBallSpeed: blueprint.baseBallSpeed,
    paddleWidth: blueprint.paddleWidth,
    dropChance: blueprint.dropChance,
    bricks,
  };
}

const ENDLESS_COLORS = ['C', 'B', 'G', 'O', 'P', 'R', 'Y'];

export function generateEndlessLevel(wave: number, playerCount: PlayerCount): LevelConfig {
  const rows = Math.min(9, 4 + Math.floor((wave - 1) / 2));
  const cols = 12;
  const armorProbability = Math.min(0.58, 0.16 + (wave - 1) * 0.045);
  const gapProbability = wave % 2 === 0 ? 0.14 : 0.08;

  const pattern: string[] = [];
  for (let r = 0; r < rows; r++) {
    const halfCols = Math.ceil(cols / 2);
    const leftHalf: string[] = [];
    const rowColor = ENDLESS_COLORS[(wave + r) % ENDLESS_COLORS.length];

    for (let c = 0; c < halfCols; c++) {
      const roll = Math.random();
      if (roll < gapProbability && !(r === 0 && c < 2)) {
        leftHalf.push('.');
      } else if (roll < gapProbability + armorProbability) {
        leftHalf.push('S');
      } else {
        leftHalf.push(rowColor);
      }
    }

    const rightHalf = [...leftHalf].reverse();
    pattern.push([...leftHalf, ...rightHalf].join(''));
  }

  const { bricks } = buildBricks3D(pattern, playerCount);
  if (bricks.length < 16) {
    return getCampaignLevel(((wave - 1) % 10) + 1, playerCount);
  }

  return {
    levelNumber: wave,
    name: `Dalga ${wave}`,
    rows,
    cols,
    baseBallSpeed: Math.min(28.0, 15.8 + (wave - 1) * 0.95),
    paddleWidth: Math.max(2.6, 3.9 - (wave - 1) * 0.12),
    dropChance: Math.max(0.15, 0.25 - (wave - 1) * 0.01),
    bricks,
  };
}
