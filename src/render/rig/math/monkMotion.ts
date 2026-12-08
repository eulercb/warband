import type { PalmSweepView, PlayerView } from '../../../engine/core/types';
import { clamp } from '../../../engine/core/math';

export type MonkReleaseKind = 'strike' | 'burst' | 'land';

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
    lean: 0.32 * force,
    crouch: 0.16 * force,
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

export function monkPose(
  heading: number,
  wind: PlayerView['monkWind'],
  preparation: number | undefined,
  sweep: PalmSweepView | undefined,
  release: MonkRelease | undefined,
): MonkPose | undefined {
  if (wind) {
    const stride = Math.sin(Math.PI * clamp(wind.progress, 0, 1));
    return {
      heading: wind.angle,
      lean: 0.43 + 0.21 * stride,
      crouch: 0.19 + 0.24 * stride,
      stride,
      charge: 0,
      lead: { forward: 1.12, spread: 0.78, height: 0.74 },
      off: { forward: -0.89, spread: 0.82, height: 0.56 },
    };
  }
  if (preparation !== undefined) return burst(heading, eased(preparation), 0);
  if (sweep?.active && sweep.monkDelivery) {
    const angle = sweep.angle ?? heading;
    return sweep.shape === 'meleeCone' ? strike(angle, 0.9) : burst(angle, 0, 0.81);
  }
  if (!release || release.age >= 0.33) return;
  const force = 1 - eased((release.age - 0.046) / 0.24);
  if (release.kind === 'strike') return strike(release.angle, force);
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
