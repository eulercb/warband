import type { PalmSweepView, PlayerView } from '../../../engine/core/types';
import { clamp } from '../../../engine/core/math';

export type MonkReleaseKind =
  'strike' | 'burst' | 'land' | 'wave' | 'tide' | 'center' | 'shadow' | 'dart';

export interface MonkRelease {
  kind: MonkReleaseKind;
  angle: number;
  age: number;
}

interface Palm {
  forward: number;
  spread: number;
  height: number;
}

export interface MonkPose {
  heading: number;
  lean: number;
  crouch: number;
  stride: number;
  charge: number;
  lead: Palm;
  off: Palm;
}

const eased = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

function strike(heading: number, force: number): MonkPose {
  return {
    heading,
    lean: 0.72 * force,
    crouch: 0.26 * force,
    stride: 0,
    charge: 0,
    lead: { forward: 0.83 + 1.22 * force, spread: 0.6 - 0.38 * force, height: 0.75 + 0.38 * force },
    off: { forward: 0.38 - 0.45 * force, spread: 0.6 + 0.24 * force, height: 1.18 - 0.31 * force },
  };
}

function burst(heading: number, load: number, open: number): MonkPose {
  return {
    heading,
    lean: 0.14 * (open - load),
    crouch: 0.44 * load + 0.17 * open,
    stride: 0,
    charge: load,
    lead: {
      forward: 0.83 + 0.13 * load + 0.27 * open,
      spread: 0.6 - 0.4 * load + 1.13 * open,
      height: 0.75 + 0.31 * load + 0.17 * open,
    },
    off: {
      forward: 0.38 + 0.61 * load + 0.68 * open,
      spread: 0.6 - 0.4 * load + 1.13 * open,
      height: 1.18 - 0.1 * load - 0.17 * open,
    },
  };
}

function wave(heading: number, force: number, returning: boolean): MonkPose {
  const travel = returning ? -0.46 : 1.44;
  return {
    heading,
    lean: force * (returning ? -0.42 : 0.73),
    crouch: 0.25 * force,
    stride: 0,
    charge: 0,
    lead: {
      forward: 0.83 + travel * force,
      spread: 0.6 - 0.22 * force,
      height: 0.75 + force * 0.46,
    },
    off: {
      forward: 0.38 + (travel + 0.22) * force,
      spread: 0.6 - 0.21 * force,
      height: 1.18 + force * 0.02,
    },
  };
}

function shadow(heading: number, force: number, dart: boolean): MonkPose {
  return {
    heading,
    lean: force * (dart ? 0.28 : 0.69),
    crouch: force * (dart ? 0.17 : 0.76),
    stride: 0,
    charge: 0,
    lead: {
      forward: 0.83 + force * 1.15,
      spread: 0.6 + force * 0.61,
      height: 0.75 + force * (dart ? 0.48 : -0.11),
    },
    off: { forward: 0.38 - force * 0.98, spread: 0.6 + force * 0.27, height: 1.18 - force * 0.38 },
  };
}

export function monkPose(
  heading: number,
  wind: PlayerView['monkWind'],
  preparation: number | undefined,
  sweep: PalmSweepView | undefined,
  release: MonkRelease | undefined,
  strikePreparation?: number,
): MonkPose | undefined {
  if (wind) {
    const stride = Math.sin(Math.PI * clamp(wind.progress, 0, 1));
    return {
      heading: wind.angle,
      lean: 0.43 + 0.21 * stride,
      crouch: 0.19 + 0.24 * stride,
      stride,
      charge: 0,
      lead: { forward: wind.crossing ? 1.55 : 1.12, spread: 0.78, height: 0.74 },
      off: { forward: -0.89, spread: wind.crossing ? 1.34 : 0.82, height: 0.56 },
    };
  }
  if (strikePreparation !== undefined) {
    const load = eased(strikePreparation);
    return {
      heading,
      lean: -0.65 * load,
      crouch: 0.49 * load,
      stride: 0,
      charge: load,
      lead: { forward: 0.75 - 1.13 * load, spread: 0.6 + 0.24 * load, height: 0.76 + 0.46 * load },
      off: { forward: 0.38 + 0.62 * load, spread: 0.6 - 0.28 * load, height: 1.18 + 0.18 * load },
    };
  }
  if (preparation !== undefined) return burst(heading, eased(preparation), 0);
  if (sweep?.active && sweep.monkDelivery) {
    const angle = sweep.angle ?? heading;
    if (sweep.monkDelivery === 'wavePalm' || sweep.monkDelivery === 'returningTide')
      return wave(angle, 0.92, sweep.monkDelivery === 'returningTide');
    if (sweep.monkDelivery === 'barrage' || sweep.monkDelivery === 'partingBarrage') {
      const pose = strike(angle, 1 - 0.57 * eased(sweep.progress ?? 0));
      return sweep.hand === 1 ? { ...pose, lead: pose.off, off: pose.lead } : pose;
    }
    return sweep.shape === 'meleeCone' ? strike(angle, 0.9) : burst(angle, 0, 0.81);
  }
  if (!release || release.age >= 0.33) return;
  const force = 1 - eased((release.age - 0.046) / 0.24);
  if (release.kind === 'strike') return strike(release.angle, force);
  if (release.kind === 'wave' || release.kind === 'tide')
    return wave(release.angle, force, release.kind === 'tide');
  if (release.kind === 'shadow' || release.kind === 'dart')
    return shadow(release.angle, force, release.kind === 'dart');
  if (release.kind === 'center') return burst(release.angle, force, 0);
  if (release.kind === 'burst') return burst(release.angle, 0, force);
  return {
    heading: release.angle,
    lean: 0.18 * force,
    crouch: 0.55 * force,
    stride: 0,
    charge: 0,
    lead: { forward: 0.83 + 0.24 * force, spread: 0.6, height: 0.75 - 0.26 * force },
    off: { forward: 0.38 - 0.52 * force, spread: 0.6 + 0.12 * force, height: 1.18 - 0.43 * force },
  };
}
