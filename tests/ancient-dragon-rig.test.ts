import { Graphics } from 'pixi.js';
import { expect, it } from 'vitest';
import { DragonMotion, drawDragonCrown, drawTalons } from '../src/render/rig/ancientDragon';
import { buildDragonSpec } from '../src/render/rig/specs/dragon';
import type { RigDriveCtx } from '../src/render/rig/types';

it('draws grounded, airborne, landing, and fallen Dragon poses with touchdown follow-through', () => {
  const g = new Graphics();
  const dragon = new DragonMotion();
  const spec = buildDragonSpec();
  const context: RigDriveCtx = { color: 0x9a3428, flash: 0.2, enraged: false };
  const project = (forward: number, across: number, lift = 0) => ({
    x: forward * 32,
    y: (across - lift) * 32,
  });
  const poses: RigDriveCtx[] = [
    context,
    { ...context, dragonPose: { elevation: 0, spreading: true, landing: false } },
    { ...context, telegraphT: 0.8, dragonPose: { elevation: 0, spreading: true, landing: false } },
    { ...context, enraged: true, dragonPose: { elevation: 1, spreading: false, landing: false } },
    { ...context, dragonPose: { elevation: 0.5, spreading: false, landing: true } },
    { ...context, dragonPose: { elevation: 0, spreading: false, landing: true } },
  ];
  for (const [index, pose] of poses.entries()) {
    dragon.update(pose, index * 0.5, 0.1);
    dragon.drawBack(g, project, 32, index * 0.1, pose, spec);
  }
  expect(dragon.compression).toBeLessThan(1e-5);
  dragon.update(context, 0.3, 0.06);
  expect(dragon.compression).toBeGreaterThan(0.4);
  dragon.update({ ...context, state: 'downed' }, 0.3, 0.4);
  expect(dragon.compression).toBeLessThan(1e-5);
  dragon.drawBack(g, project, 32, 0.4, { ...context, state: 'downed' }, spec);
  drawDragonCrown(g, project, 32, context, 0.8);
  dragon.update({ ...context, dragonGreeting: 0.38 }, 0.3, 0.1);
  expect(dragon.bodyLift).toBeGreaterThan(0);
  const greeting = dragon.headPoint(2, 0);
  const collapsed = { ...context, state: 'downed', dragonCollapse: 1 } as const;
  dragon.update(collapsed, 0.3, 0.1);
  expect(dragon.bodyLift).toBeLessThan(0);
  expect(dragon.headPoint(2, 0).lift).toBeLessThan(greeting.lift);
  drawDragonCrown(g, project, 32, collapsed, 0);
  drawTalons(g, project, 32, 1, context.color, { x: 3, y: 4 });
  expect(g.context.instructions.length).toBeGreaterThan(100);
  g.destroy();
});

it('gives each Dragon move distinct wind-up and contact poses without carrying them into defeat', () => {
  const g = new Graphics();
  const spec = buildDragonSpec();
  const context: RigDriveCtx = { color: 0x9a3428, flash: 0, enraged: false };
  const project = (x: number, y: number, lift = 0) => ({ x: x * 32, y: (y - lift) * 32 });
  const idle = new DragonMotion();
  idle.update(context, 0, 0.1);
  const neutral = idle.headPoint(2.2, 0);

  for (const id of ['takeFlight', 'wingGust', 'tailSweep', 'fireBreath', 'fireball']) {
    const dragon = new DragonMotion();
    const windup: RigDriveCtx = {
      ...context,
      dragonBreathCharge: id === 'fireball' ? 0.9 : 0,
      dragonCast: { id, progress: 0.65, releasing: false },
    };
    const release: RigDriveCtx = {
      ...windup,
      dragonCast: { id, progress: 0.12, releasing: true },
      dragonBreathYaw: id === 'fireBreath' ? 0.18 : undefined,
    };
    dragon.update(windup, 0, 0.1);
    const anticipating = { ...dragon.headPoint(2.2, 0), chest: dragon.bodyLift };
    dragon.drawBack(g, project, 32, 0.1, windup, spec);
    drawDragonCrown(g, project, 32, windup, 0.65);
    dragon.update(release, 0, 0.1);
    const striking = dragon.headPoint(2.2, 0);
    dragon.drawBack(g, project, 32, 0.2, release, spec);
    expect({ ...striking, chest: dragon.bodyLift }).not.toEqual(anticipating);
    if (id === 'fireBreath' || id === 'fireball') {
      expect(striking.x).toBeLessThan(neutral.x);
      expect(striking.lift).toBeGreaterThan(neutral.lift);
      if (id === 'fireBreath') expect(striking.y).toBeGreaterThan(0);
    }
    const afterDefeat = { ...release, dragonCollapse: 1 };
    dragon.update(afterDefeat, 0, 0.1);
    idle.update({ ...context, dragonCollapse: 1 }, 0, 0.1);
    expect(dragon.headPoint(2.2, 0)).toEqual(idle.headPoint(2.2, 0));
  }
  expect(g.context.instructions.length).toBeGreaterThan(100);
  g.destroy();
});
