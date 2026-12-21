import { curseOwner } from './curses';
import type { Buff, BuffView } from './types';
/** Expose curse ownership without copying private source labels or proc payloads. */
export function buffView(b: Buff): BuffView {
  const view: BuffView = { kind: b.kind, remaining: b.remaining, mult: b.mult };
  if (b.projectedGuard)
    view.projectedGuard = { reach: b.projectedGuard.reach, halfWidth: b.projectedGuard.halfWidth };
  if (b.kind === 'secretMark') view.ownerId = b.mult;
  if (b.kind === 'whisperRefrain' && b.whisperRefrainState)
    view.whisperRefrain = {
      anchor: { ...b.whisperRefrainState.anchor },
      radius: b.whisperRefrainState.radius,
      charges: b.mult,
    };
  if (b.kind === 'invuln' && b.source === 'divineGuard') view.visual = 'divineShield';
  if (b.kind === 'rebuke' && b.retaliation?.sculpted) view.visual = 'sculptedRetort';
  if (b.kind === 'rebuke' && b.retaliation?.bard) view.visual = 'bardShatteringRetort';
  if (b.kind === 'rebuke' && b.retaliation?.molten) view.visual = 'moltenRetort';
  if (b.kind === 'rebuke' && b.retaliation?.infernal) view.visual = b.retaliation.infernal;
  if (b.frontGuardArt) view.visual = b.frontGuardArt;
  if (b.source === 'affixWard') view.visual = 'bossWarding';
  if (b.source === 'affixAccel') view.visual = 'bossAccelerating';
  if (b.source === 'mindBlastWindup') view.visual = 'mindWindup';
  if (b.blessingVisual) view.visual = b.blessingVisual;
  if (b.rageVisual) view.visual = b.rageVisual;
  if (b.galeVisual) view.visual = b.galeVisual;
  if (b.monkVisual) view.visual = b.monkVisual;
  if (b.totemSpirit) view.visual = b.totemSpirit;
  if (b.kind === 'invuln' && b.source === 'infernalCataclysm') view.visual = 'infernalPhase';
  if (b.kind === 'stun' && b.source === 'freeze') view.visual = 'ice';
  if (b.kind === 'invuln' && b.source === 'phaseShift') view.visual = 'phaseShift';
  if (
    b.kind === 'flight' &&
    (b.draconicFlight || b.source === 'dragonWings' || b.source === 'shelteringWings')
  )
    view.visual = 'dragonWings';
  if (b.kind === 'flight' && b.source === 'celestialWings') view.visual = 'celestialWings';
  if (b.kind === 'flight' && b.source === 'rallyFlight') view.visual = 'rallyFlight';
  if (b.kind === 'absorption' && b.absorptionVisual) view.visual = b.absorptionVisual;
  if (b.kind === 'damageTaken' && b.natureWard) view.visual = 'natureWard';
  if (b.kind === 'root' && b.source === 'zoneRoot') view.visual = 'natureRoot';
  if (b.rogueVisual) view.visual = b.rogueVisual;
  if (b.kind === 'invuln' && b.source === 'mirrorCut') view.visual = 'rogueMirrorPhase';
  if (b.kind === 'brambleReady' && b.closeBurst?.nature) view.visual = 'natureBramble';
  if (b.kind === 'damageTaken' && b.source === 'zoneAllyDef' && b.mult < 1)
    view.visual = 'fieldProtection';
  if (b.kind === 'brambleReady' && b.closeBurst?.valor) view.visual = 'valorCourage';
  const owner = b.kind === 'curse' ? curseOwner(b.source) : undefined;
  if (b.kind === 'venom' && b.venom) view.ownerId = b.venom.ownerId;
  if (b.kind === 'luckExposure') {
    const luckOwner = /^fortune:[^:]+:(\d+)$/.exec(b.source);
    if (luckOwner) view.ownerId = Number(luckOwner[1]);
  }
  if (owner !== undefined) view.ownerId = owner;
  return view;
}
