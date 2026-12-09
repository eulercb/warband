import type { TotemSpirit } from '../../../engine/core/types';

const TURN = Math.PI * 2;

export type BarbarianReleaseKind =
  'rage' | 'land' | 'whirlwind' | 'chain' | 'totemEarth' | TotemSpirit;

const TOTEM_POSES: Partial<
  Record<
    BarbarianReleaseKind,
    readonly [rotation: number, height: number, crouch: number, brace: number, gesture: number]
  >
> = {
  totemBear: [-2.11, 0.58, 0.47, 0.86, 0.26],
  totemWolf: [-0.91, 1.01, 0.29, 0.35, 0.72],
  totemEarth: [-1.27, -0.48, 0.4, 0.76, 0.28],
  totemMend: [0.37, 0.14, 0.15, 0.07, 0.73],
};

function smooth(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export function whirlwindRotation(age: number): number {
  const turn = Math.min(1, Math.max(0, age / 0.34));
  return -1.62 + TURN * (1 - (1 - turn) ** 1.35);
}

export interface BarbarianPose {
  heading: number;
  weaponAngle: number;
  reach: number;
  weaponHeight: number;
  brace: number;
  crouch: number;
  lift: number;
  tuck: number;
  shout: number;
}

export function barbarianPose(
  heading: number,
  leap: { angle: number; progress: number } | undefined,
  windup: number | undefined,
  release: { kind: BarbarianReleaseKind; age: number; angle: number } | undefined,
): BarbarianPose | undefined {
  if (leap) {
    const t = Math.max(0, Math.min(1, leap.progress));
    const arc = Math.sin(Math.PI * t);
    const drop = smooth((t - 0.61) / 0.39);
    const overhead = -1.45 + Math.sin(leap.angle) * 0.4;
    const swing = leap.angle - overhead;
    return {
      heading: leap.angle,
      weaponAngle: overhead + Math.atan2(Math.sin(swing), Math.cos(swing)) * drop,
      reach: 0.35 + drop * 0.98,
      weaponHeight: 1.55 + arc * 0.48 - drop * 1.45,
      brace: 0.91,
      crouch: 0.35 * (1 - smooth(t * 6)),
      lift: arc * 2.55,
      tuck: arc,
      shout: 0,
    };
  }
  if (windup !== undefined) {
    const coil = smooth(windup * 1.48);
    const angle = heading + 1.36 + 3.3 * coil;
    return {
      heading: heading - coil * 0.84,
      weaponAngle: angle,
      reach: 1.05 + coil * 0.49,
      weaponHeight: 0.72 + coil * 0.33,
      brace: coil,
      crouch: 0.46 * coil,
      lift: 0,
      tuck: 0,
      shout: 0,
    };
  }
  if (!release) return;
  const { kind, age, angle } = release;
  const totem = TOTEM_POSES[kind];
  if (totem && age < 0.52) {
    const [rotation, height, crouch, brace, gesture] = totem;
    const beat = (0.62 + 0.38 * smooth(age / 0.105)) * (1 - smooth((age - 0.16) / 0.36));
    return {
      heading,
      weaponAngle: heading + 1.36 + rotation * beat,
      reach: 1.05 - 0.35 * beat,
      weaponHeight: 0.72 + height * beat,
      brace: brace * beat,
      crouch: crouch * beat,
      lift: 0,
      tuck: 0,
      shout: gesture * beat,
    };
  }
  if (kind === 'whirlwind' && age < 0.52) {
    const sweep = angle + whirlwindRotation(age);
    const unwind = smooth((age - 0.31) / 0.21);
    const rest = heading + 1.36;
    return {
      heading: sweep + Math.atan2(Math.sin(heading - sweep), Math.cos(heading - sweep)) * unwind,
      weaponAngle: sweep + Math.atan2(Math.sin(rest - sweep), Math.cos(rest - sweep)) * unwind,
      reach: 1.05 + 0.72 * (1 - unwind),
      weaponHeight: 0.54 + unwind * 0.18,
      brace: 1 - unwind,
      crouch: 0.27 * (1 - unwind),
      lift: 0,
      tuck: 0,
      shout: 0,
    };
  }
  if (kind === 'land' && age < 0.32) {
    const impact = 1 - smooth(age / 0.32);
    const rest = heading + 1.36;
    return {
      heading: angle,
      weaponAngle: rest + Math.atan2(Math.sin(angle - rest), Math.cos(angle - rest)) * impact,
      reach: 1.05 + 0.63 * impact,
      weaponHeight: 0.72 * (1 - impact),
      brace: impact,
      crouch: impact * 0.58,
      lift: 0,
      tuck: 0,
      shout: 0,
    };
  }
  if (kind === 'chain' && age < 0.78) {
    const pull = 1 - smooth((age - 0.21) / 0.55);
    return {
      heading: angle,
      weaponAngle: heading + 1.36 + pull * 0.53,
      reach: 1.05 - pull * 0.44,
      weaponHeight: 0.72 + pull * 0.29,
      brace: 0,
      crouch: 0.52 * pull,
      lift: 0,
      tuck: 0,
      shout: -pull,
    };
  }
  if (kind === 'rage' && age < 0.52) {
    const cry = smooth(age / 0.11) * (1 - smooth((age - 0.22) / 0.3));
    return {
      heading,
      weaponAngle: heading + 1.36 - cry * 2.53,
      reach: 1.05 - cry * 0.42,
      weaponHeight: 0.72 + cry * 1.58,
      brace: 0,
      crouch: 0,
      lift: 0,
      tuck: 0,
      shout: cry,
    };
  }
  return undefined;
}
