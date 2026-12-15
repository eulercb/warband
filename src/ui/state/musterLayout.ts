import type { ClassId, Vec2 } from '../../engine/core/types';

export const MUSTER_SIGN = { x: 700, y: 265 };

type Facility = 'sparring' | 'remedies' | 'scouting' | 'observatory';

export const MUSTER_FACILITIES: readonly {
  kind: Facility;
  pos: Vec2;
  classes: readonly ClassId[];
}[] = [
  { kind: 'sparring', pos: { x: 470, y: 340 }, classes: ['knight', 'barbarian', 'monk'] },
  { kind: 'observatory', pos: { x: 910, y: 340 }, classes: ['mage', 'sorcerer', 'warlock'] },
  { kind: 'scouting', pos: { x: 455, y: 518 }, classes: ['ranger', 'rogue', 'bard'] },
  { kind: 'remedies', pos: { x: 880, y: 518 }, classes: ['paladin', 'cleric', 'druid'] },
];

const around = [
  { x: -126, y: 20 },
  { x: 0, y: -25 },
  { x: 126, y: 34 },
];

export const MUSTER_RECRUITS = MUSTER_FACILITIES.flatMap(({ classes, pos, kind }) =>
  classes.map((classId, i) => ({
    classId,
    pos: { x: pos.x + around[i].x, y: pos.y + around[i].y },
    activity: kind,
    facing: Math.atan2(-around[i].y, -around[i].x),
  })),
);
