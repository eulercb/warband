import { meleeMomentumTime, MOMENTUM_HOLD } from '../../engine/content/martialRules';
import { silenceStatus } from '../../engine/core/silenceStatus';
import { previewGrandStats } from '../../engine/content/grandStats';
import { useSelectedCharUpgrades } from '../state/useSelectedCharUpgrades';
import { effectiveRecharge } from '../../engine/content/abilityLimits';
import { absorptionAmount, ABSORPTION_CAP } from '../../engine/combat/absorption';
/**
 * Warband — HUD overlay (React). Reads the throttled hudStore updated by the
 * game loop; never re-renders from the hot per-frame path directly.
 */
import { useEffect, useMemo, useState } from 'react';
import { useHudStore } from '../state/hudStore';
import type { HudBoss } from '../state/hudStore';
import { useStore } from '../state/store';
import { isTouchCapable } from '../../input/touch';
import { requestPause, playUiSound } from '../state/session';
import VolumeControl from './VolumeControl';
import {
  previewAbilityTable,
  previewSubAbility,
  previewPlayerStats,
} from '../../engine/content/charUpgrades';
import {
  getSubSkill,
  subclassOfSkill,
  activeSubclassPassive,
} from '../../engine/content/subclasses';
import { AFFIXES } from '../../engine/content/affixes';
import {
  useBindings,
  keyLabelFor,
  padLabelFor,
  padIndexToLabel,
  SLOT_ACTION,
} from '../../input/bindings';
import { buffBadgeCounter, buffBadges } from '../../render/overlays/buffGlyphs';
import { CLASSES, describeAbility } from '../../engine/content/classes';
import type { PlayerAbilityDef } from '../../engine/content/classes';
import type { AbilitySlot, BuffView, AffixId } from '../../engine/core/types';
import type { InputSource } from '../../input/input';
import '../hud.css';

const SLOT_ORDER: AbilitySlot[] = ['basic', 'a1', 'a2', 'a3'];

function FaithStatus({
  wound,
  protectedByFaith,
  hp,
}: {
  wound?: { amount: number; remaining: number };
  protectedByFaith?: boolean;
  hp: number;
}) {
  if (wound)
    return (
      <div className={`hud-faith-warning${wound.amount >= hp ? ' lethal' : ''}`} role="status">
        <strong>
          {Math.ceil(wound.amount)} damage due in {wound.remaining.toFixed(1)}s
        </strong>
        {wound.amount >= hp && <span>Heal now</span>}
      </div>
    );
  return protectedByFaith ? <div className="hud-faith-ready">Faith ready</div> : null;
}

function pct(v: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, (v / max) * 100));
}

/** Absorption is a separate cyan strip, never a larger health maximum. */
function AbsorptionBar({ buffs, maxHp }: { buffs: BuffView[]; maxHp: number }) {
  const amount = absorptionAmount(buffs);
  if (amount <= 0) return null;
  return (
    <div
      className="hud-absorption"
      role="meter"
      aria-label="Absorption"
      aria-valuenow={Math.ceil(amount)}
      aria-valuemin={0}
      aria-valuemax={Math.ceil(maxHp * ABSORPTION_CAP)}
      title={`${Math.ceil(amount)} absorption HP`}
      style={{ width: `${pct(amount, maxHp)}%` }}
    />
  );
}

function MomentumStatus({ buffs }: { buffs: BuffView[] }) {
  const stacks = buffs.find((b) => b.kind === 'momentum' && b.remaining > 0);
  const melee = meleeMomentumTime(buffs);
  const hunt = buffs.find((b) => b.kind === 'wolfHunt' && b.remaining > 0)?.remaining ?? 0;
  if (!stacks && !melee && !hunt) return null;
  return (
    <div className="hud-momentum" aria-label="Momentum">
      <strong>Momentum</strong>
      <span className="hud-momentum-pips" aria-label={`${stacks?.mult ?? 0} of 3 stacks`}>
        {[1, 2, 3].map((pip) => (
          <i key={pip} className={pip <= (stacks?.mult ?? 0) ? 'filled' : undefined} />
        ))}
      </span>
      {stacks && (
        <span
          className="hud-momentum-expiry"
          title={`Stacks hold for ${MOMENTUM_HOLD}s after the last gain`}
        >
          {Math.ceil(stacks.remaining * 10) / 10}s
        </span>
      )}
      <span className="hud-momentum-generation">
        {melee > 0 && <span>Hit {Math.ceil(melee)}s</span>}
        {hunt > 0 && <span>Run {Math.ceil(hunt)}s</span>}
        {melee <= 0 && hunt <= 0 && <span>Ready to spend</span>}
      </span>
    </div>
  );
}

/** A compact row of buff/debuff chips (glyph + seconds), colour-coded. `flying`
 * (item 1) surfaces a constant flyer's permanent 🕊️ chip, shown with no countdown. */
function BuffChips({ buffs, flying = false }: { buffs: BuffView[]; flying?: boolean }) {
  const badges = buffBadges(buffs, 4, flying);
  if (badges.length === 0) return null;
  return (
    <span className="hud-buffs">
      {badges.map((b, i) => (
        <span
          key={`${b.glyph}-${i}`}
          className={`hud-buff${b.good ? ' good' : ' bad'}`}
          title={b.permanent ? b.label : `${b.label} · ${b.secs}s`}
          style={{ borderColor: `#${b.color.toString(16).padStart(6, '0')}` }}
        >
          <span className="hud-buff-glyph" aria-hidden="true">
            {b.glyph}
          </span>
          {!b.permanent && <span className="hud-buff-secs">{buffBadgeCounter(b)}</span>}
        </span>
      ))}
    </span>
  );
}

/** Boss affix name chips (Vampiric, Frenzied…), each tinted by its affix colour. */
function AffixChips({ affixes }: { affixes: AffixId[] }) {
  if (!affixes || affixes.length === 0) return null;
  return (
    <span className="hud-affixes">
      {affixes.map((id) => {
        const def = AFFIXES[id];
        const hex = `#${def.color.toString(16).padStart(6, '0')}`;
        return (
          <span
            key={id}
            className="hud-affix"
            title={def.blurb}
            style={{ borderColor: hex, color: hex }}
          >
            {def.name}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Transient center-screen banner for a mid-fight corruption beat. Visibility is
 * DERIVED from the store's latest beat versus the last seq we've faded out, so
 * the effect only ever sets state inside its timeout callback (never synchronously
 * in the effect body). A fresh `seq` re-shows the banner even for a repeat beat.
 */
function CorruptionBanner() {
  const banner = useHudStore((s) => s.banner);
  const [dismissedSeq, setDismissedSeq] = useState<number | null>(null);
  const seq = banner?.seq ?? null;
  useEffect(() => {
    if (seq == null) return;
    const id = setTimeout(() => setDismissedSeq(seq), 2400);
    return () => clearTimeout(id);
  }, [seq]);
  if (!banner || banner.seq === dismissedSeq) return null;
  return (
    <div className={`hud-corruption${banner.good ? ' good' : ''}`} key={banner.seq}>
      <span className="hud-corruption-tag">{banner.good ? 'Rift' : 'Corruption'}</span>
      <span className="hud-corruption-name">{banner.text}</span>
    </div>
  );
}

/** Button label for a slot, keyboard or controller per the active device. */
function slotLabel(slot: keyof typeof SLOT_ACTION, source: InputSource): string {
  const action = SLOT_ACTION[slot];
  return source === 'gamepad' ? padLabelFor(action) : keyLabelFor(action);
}

function AbilityIcon({
  slot,
  def,
  displayName,
  source,
  mods,
}: {
  slot: keyof typeof SLOT_ACTION;
  /** The (upgrade-resolved) ability this button casts; drives the effect tooltip. */
  def: Omit<PlayerAbilityDef, 'slot'>;
  /** Overrides the shown label (subclass skills prefix an icon); defaults to def.name. */
  displayName?: string;
  source: InputSource;
  mods: { cooldownMult: number; castMult: number; damageMult: number };
}) {
  const remaining = useHudStore((s) => s.cooldowns[slot] ?? 0);
  const silenceBreak = useHudStore(
    (s) => s.state === 'alive' && !!s.wardingSlots?.includes(slot) && !!silenceStatus(s.buffs),
  );
  const silence = useHudStore((s) =>
    slot !== 'basic' && s.state === 'alive' && !s.wardingSlots?.includes(slot)
      ? silenceStatus(s.buffs)
      : undefined,
  );
  const aperture = useHudStore((s) =>
    s.infernalAperture?.slot === slot ? s.infernalAperture : undefined,
  );
  const ember = !!aperture?.emberReady;
  const apertureStatus = aperture
    ? `${aperture.conduitReady === false ? 'No clear portal lane' : 'Conduit'} ${aperture.remaining.toFixed(1)}s${aperture.blocked ? ` · ${aperture.blocked}` : ''}`
    : null;
  const reprise = useHudStore((s) =>
    s.shadowReprise?.slot === slot ? s.shadowReprise : undefined,
  );
  const repriseStatus = reprise
    ? reprise.armed
      ? `Return ${reprise.returnRemaining.toFixed(1)}s${reprise.blocked ? ` · ${reprise.blocked}` : ''}`
      : `Need ${reprise.prepared ? 'prepared ' : ''}hit`
    : null;
  const guidedBurst = useHudStore((s) => s.guidedBursts?.find((b) => b.slot === slot));
  const spellOrigin = useHudStore((s) =>
    s.guidanceOrigin?.slot === slot ? s.guidanceOrigin : undefined,
  );
  const transplant = useHudStore((s) => s.fieldTransplants?.find((t) => t.slot === slot));
  const transplantStatus = transplant
    ? (transplant.blocked ?? `Transplant ${Math.round(transplant.reach)}u ahead`)
    : null;
  const relay = useHudStore((s) => s.ancestralRelay);
  const relayStatus =
    relay && relay.slot === slot
      ? relay.remote
        ? 'At ancestor'
        : relay.station
          ? 'At you · ancestor out of reach'
          : 'At you · establish ancestor'
      : relay && relay.seedSlot === slot
        ? 'Place ancestor ahead'
        : null;
  const sweep = useHudStore((s) => (s.palmSweep?.slot === slot ? s.palmSweep : undefined));
  const queued = useHudStore(
    (s) => s.flowingQueuedSlot !== undefined && s.flowingQueuedSlot === slot,
  );
  const flowReady = useHudStore(
    (s) => s.flowingReadySlots?.some((readySlot) => readySlot === slot) ?? false,
  );
  const sweepStatus = queued
    ? 'Queued'
    : sweep
      ? (sweep.blocked ?? (sweep.active ? 'Flowing' : 'Flowing movement'))
      : flowReady
        ? 'Flowing movement'
        : null;
  const breakPrepared = useHudStore(
    (s) =>
      s.state === 'alive' &&
      !!def?.surgeRider?.interrupt &&
      !!def?.consumesSurge &&
      s.buffs.some((b) => b.kind === 'spellSurge' && b.remaining > 0),
  );
  const actionStatus = reprise?.armed
    ? repriseStatus
    : ((ember ? apertureStatus : null) ??
      (guidedBurst
        ? (guidedBurst.blocked ?? (guidedBurst.queued ? 'Detonation queued' : 'Burst ready'))
        : null) ??
      (spellOrigin ? `Origin ${spellOrigin.remaining.toFixed(1)}s` : null) ??
      transplantStatus ??
      apertureStatus ??
      repriseStatus ??
      relayStatus ??
      sweepStatus ??
      (breakPrepared ? 'Thought Break prepared' : null));
  const claimTarget = useHudStore((s) => s.infernalClaimTargets[slot]);
  const alive = useHudStore((s) => s.state === 'alive');
  // Subscribe to bindings so the label updates live when the player rebinds.
  useBindings((s) => s.bindings);
  const total = effectiveRecharge(def, mods.cooldownMult, mods.castMult, slot);
  const frac = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 0;
  const cooling = frac > 0.001;
  const claimStatus =
    !alive || claimTarget === undefined
      ? null
      : claimTarget === null
        ? 'Need target'
        : 'Target ready';
  const ready =
    !silence &&
    ((reprise?.armed
      ? !reprise.blocked
      : ember
        ? !aperture?.blocked
        : spellOrigin
          ? true
          : guidedBurst
            ? !guidedBurst.blocked
            : transplant
              ? !transplant.blocked
              : false) ||
      (!cooling && (claimTarget === undefined || (alive && claimTarget !== null))));
  const label = slotLabel(slot, source);
  const name = silenceBreak
    ? 'Break silence'
    : reprise?.armed
      ? 'Return'
      : ember
        ? 'Ember'
        : guidedBurst
          ? guidedBurst.queued
            ? 'Queued'
            : 'Detonate'
          : spellOrigin && cooling
            ? 'Cast here'
            : transplant
              ? 'Transplant'
              : (displayName ?? def.name);
  // Concrete effect numbers on hover/focus (item 19), reflecting the hero's
  // current upgraded values since `def` comes from the resolved ability table.
  const tip = `${name} — ${describeAbility({ ...def, slot }, mods)}${claimStatus ? ` · ${claimStatus}` : ''}`;
  return (
    <div
      className={`hud-ability${ready ? ' ready' : ''}${silence ? ' silenced' : ''}${!silence && claimStatus === 'Target ready' && !cooling ? ' claim-ready' : ''}`}
      title={tip}
      aria-label={silence ? `${tip} · ${silence}` : tip}
      aria-disabled={!!silence}
    >
      <div
        className={`hud-ability-key${source === 'gamepad' ? ' pad' : ''}${
          label.length > 5 ? ' long' : ''
        }`}
      >
        {label}
      </div>
      <div className="hud-ability-name">{name}</div>
      {silence && <div className="hud-silence-label">Silenced</div>}
      {!silence && actionStatus && (!guidedBurst || guidedBurst.blocked) && (
        <div className="hud-claim-status">{actionStatus}</div>
      )}
      {!silence && !cooling && claimStatus && (
        <div className={`hud-claim-status${claimTarget === null ? ' blocked' : ''}`}>
          {claimStatus}
        </div>
      )}
      <div className="hud-cd" style={{ height: `${frac * 100}%` }} />
      {cooling && <div className="hud-cd-num">{remaining.toFixed(1)}</div>}
    </div>
  );
}

/** One boss health bar; twin encounters stack one of these per boss. */
function BossBar({
  boss,
  run,
  cycle,
  first,
}: {
  boss: HudBoss;
  run: { index: number; total: number } | null;
  cycle: number;
  first: boolean;
}) {
  const label = boss.modName ? `${boss.modName} ${boss.name}` : boss.name;
  const hpPct = pct(boss.hp, boss.maxHp);
  return (
    <div className="hud-bossbar">
      <div className="hud-bossbar-label">
        {first && run && run.total > 1 && (
          <span className="hud-run-tag">
            Boss {run.index + 1}/{run.total}
          </span>
        )}
        {first && cycle > 0 && <span className="hud-cycle-tag">Cycle {cycle + 1}</span>}
        {label}
        {boss.phase === 'enraged' && <span className="hud-enrage-tag">ENRAGED</span>}
        <AffixChips affixes={boss.affixes} />
        <BuffChips buffs={boss.buffs} flying={boss.flying} />
      </div>
      {boss.forethought && (
        <div className="hud-forethought" role="status">
          <strong>◉ {boss.forethought}</strong>
          <span>{boss.foresightHint}</span>
        </div>
      )}
      {!boss.forethought && (boss.forethoughtRecovery ?? 0) > 0 && (
        <div className="hud-mind-closed">
          ◌ Mind closed · {Math.ceil(boss.forethoughtRecovery!)}s
        </div>
      )}
      <div className="hud-bossbar-track">
        <div
          className={`hud-bossbar-fill${boss.phase === 'enraged' ? ' enraged' : ''}`}
          style={{ width: `${hpPct}%` }}
        />
      </div>
      <div className="hud-bossbar-num">
        {Math.round(boss.hp)} / {Math.round(boss.maxHp)}
      </div>
    </div>
  );
}

/** HUD props. `onPause` overrides the default fight-pause (the reward room, which
 * has no shared sim, passes a handler that opens its own local pause overlay). */
export default function HUD({ onPause }: { onPause?: () => void } = {}) {
  const hud = useHudStore();
  const run = useStore((s) => s.run);
  const cycle = useStore((s) => s.cycle);
  const myCharUpgrades = useSelectedCharUpgrades(hud.classId);
  const myUpgrades = useStore((s) => s.myUpgrades);
  const grandState = useStore((s) => s.myGrandLoadout);
  const ownedSubSkills = useStore((s) => s.mySubSkills);
  const identity = useStore((s) => s.activeDraftedClass ?? s.localClass);
  const mods = useMemo(
    () =>
      grandState && hud.classId
        ? previewGrandStats(
            identity,
            hud.classId,
            myUpgrades,
            myCharUpgrades,
            grandState,
            ownedSubSkills,
          )
        : previewPlayerStats(identity, myUpgrades, myCharUpgrades),
    [identity, hud.classId, ownedSubSkills, grandState, myUpgrades, myCharUpgrades],
  );
  const source = hud.inputSource;
  // Touch has no Esc / Options button, so the overlay needs its own pause control
  // (item: mobile overlay can't pause). The HUD stays mounted while paused, so a
  // button here survives the pause state (TouchControls unmounts).
  const touchCapable = useMemo(() => isTouchCapable(), []);
  // Re-render on binding / pad-scheme changes so glyph hints stay in sync.
  useBindings((s) => s.bindings);

  const hpPct = pct(hud.hp, hud.maxHp);
  const passive = activeSubclassPassive(hud.classId, hud.subSkills, myCharUpgrades);

  // Resolve the local hero's live ability table (hybrid grafts rename slots and
  // change cooldowns; the buttons should follow what the hero actually has).
  const abilityTable = useMemo(
    () => (hud.classId ? previewAbilityTable(hud.classId, myCharUpgrades) : null),
    [hud.classId, myCharUpgrades],
  );

  const usingPad = source === 'gamepad';
  const abilityGlyphs = `${padLabelFor('a1')} ${padLabelFor('a2')} ${padLabelFor('a3')}`;
  const hint = usingPad
    ? `L-stick move · R-stick aim · ${padLabelFor('basic')} basic · ${abilityGlyphs} abilities · ${padLabelFor('revive')} revive · ${padIndexToLabel(9)} menu`
    : 'WASD move · Mouse aim · LMB basic · Q/E/R abilities · F revive · Esc menu';

  const claimSlots = Object.entries(hud.infernalClaimTargets).filter(
    ([slot]) => (hud.cooldowns[slot as keyof typeof hud.cooldowns] ?? 0) <= 0,
  );
  const claimReady = claimSlots.some(([, target]) => target != null);

  return (
    <div className="hud-root">
      {/* Touch pause button — the mobile overlay's only way into the pause menu. */}
      {touchCapable && (
        <button
          type="button"
          className="hud-pause-btn"
          aria-label="Pause"
          onClick={() => {
            playUiSound('uiClick');
            if (onPause) onPause();
            else requestPause(true);
          }}
        >
          <span className="hud-pause-glyph" aria-hidden="true" />
        </button>
      )}
      {/* Boss bars (one per boss — twin encounters stack two). The hardcore
          kill-deadline has no bar or clock of its own — it warns via transient
          banners at 30/15/5s (see world.stepDeadline + CorruptionBanner). */}
      <div className="hud-top">
        {hud.bosses.length > 0 && (
          <div className="hud-bossbars">
            {hud.bosses.map((b, i) => (
              <BossBar key={b.id} boss={b} run={run} cycle={cycle} first={i === 0} />
            ))}
          </div>
        )}

        {/* Teammate frames */}
        <div className="hud-teammates">
          {hud.teammates.map((t) => (
            <div
              key={t.id}
              className={`hud-teammate cls-${t.classId}${
                t.state === 'downed' ? ' downed' : t.state === 'dead' ? ' dead' : ''
              }${t.isLocal ? ' local' : ''}`}
            >
              <div className="hud-teammate-top">
                <span className="hud-teammate-name" title={t.name || 'Hero'}>
                  {t.name || 'Hero'}
                  {t.isLocal && <span className="hud-teammate-you"> (you)</span>}
                </span>
                <span className="hud-teammate-class">{CLASSES[t.classId].name}</span>
              </div>
              <div className="hud-teammate-effects">
                <BuffChips buffs={t.buffs} />
              </div>
              {!t.isLocal && (
                <FaithStatus wound={t.faithWound} protectedByFaith={t.faithProtected} hp={t.hp} />
              )}
              <div className="hud-healthbar hud-teammate-hp">
                <AbsorptionBar buffs={t.buffs} maxHp={t.maxHp} />
                <div
                  className="hud-healthbar-fill"
                  style={{ width: `${t.state === 'dead' ? 0 : pct(t.hp, t.maxHp)}%` }}
                />
                <span className="hud-healthbar-num">
                  {t.state === 'downed'
                    ? 'DOWNED'
                    : t.state === 'dead'
                      ? 'DEAD'
                      : `${Math.round(t.hp)} / ${Math.round(t.maxHp)}`}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Transient mid-fight corruption announcement */}
      <CorruptionBanner />

      {/* Downed note */}
      {hud.state === 'downed' && (
        <div className="hud-downed-note">
          <div className="hud-downed-title">You are down!</div>
          {hud.reviveProgress > 0 ? (
            <div className="hud-downed-sub">
              Being revived… {Math.round(hud.reviveProgress * 100)}%
            </div>
          ) : (
            <div className="hud-downed-sub">
              Hold on — bleed-out in {Math.ceil(hud.downedTimer)}s
            </div>
          )}
        </div>
      )}
      {hud.state === 'dead' && (
        <div className="hud-downed-note">
          <div className="hud-downed-title">You have fallen</div>
          <div className="hud-downed-sub">Spectating — cheer your band on.</div>
        </div>
      )}

      {/* Local health + abilities */}
      <div className="hud-bottom">
        {hud.state === 'alive' && hud.maneuver && (
          <div className={`hud-maneuver ${hud.maneuver.phase}`}>
            <strong>
              {hud.maneuver.phase === 'queued'
                ? 'Repositioning foes'
                : hud.maneuver.phase === 'travel'
                  ? 'Repositioning foes'
                  : hud.maneuver.phase === 'recovery'
                    ? `Maneuver resting · ${hud.maneuver.remaining.toFixed(1)}s`
                    : hud.maneuver.mode === 'push'
                      ? 'Special-hit steering'
                      : 'Defensive footwork'}
            </strong>
            {hud.maneuver.phase === 'queued' && <span>Moves during current attacks</span>}
            {hud.maneuver.phase === 'ready' && (
              <span>
                {silenceStatus(hud.buffs)
                  ? 'Silenced: specials unavailable'
                  : hud.buffs.some((b) => b.kind === 'stun' && b.remaining > 0)
                    ? 'Stunned: specials unavailable'
                    : hud.maneuver.mode === 'step' &&
                        hud.buffs.some((b) => b.kind === 'root' && b.remaining > 0)
                      ? 'Rooted: defensive cast available; step blocked'
                      : hud.maneuver.mode === 'push'
                        ? 'Special hits steer every foe · Direction at press; still pushes away'
                        : 'New defensive press while moving steps · Still holds position'}
              </span>
            )}
          </div>
        )}
        {hud.state === 'alive' && silenceStatus(hud.buffs) && (
          <div className="hud-silence" role="status">
            <strong>{silenceStatus(hud.buffs)}</strong>
            <span>
              {hud.wardingSlots?.length
                ? 'Dispelling Blink can break silence · +2s recharge; other specials locked'
                : 'Specials locked · Basic attack available'}
            </span>
          </div>
        )}
        {hud.state === 'alive' && claimSlots.length > 0 && (
          <div className={`hud-claim-prompt${claimReady ? ' ready' : ''}`}>
            <strong>{claimReady ? 'Infernal Claim READY' : 'Infernal Claim: no target'}</strong>
            <span>{claimReady ? 'Cast at the marked foe' : 'Check aim, range & curse'}</span>
          </div>
        )}
        <div className={`hud-selfhp cls-${hud.classId ?? 'knight'}`}>
          {hud.state === 'alive' && <MomentumStatus buffs={hud.buffs} />}
          <FaithStatus wound={hud.faithWound} protectedByFaith={hud.faithProtected} hp={hud.hp} />
          <div className="hud-self-row">
            <BuffChips buffs={hud.buffs.filter((buff) => buff.kind !== 'momentum')} />
            {passive && (
              <span
                className="hud-buff-glyph"
                title={`${passive.name}: ${passive.desc}`}
                aria-label={`Subclass passive: ${passive.name}`}
              >
                {passive.icon}
              </span>
            )}
            <span className="hud-score" title="Your run score">
              ★ {hud.score}
            </span>
          </div>
          <div className="hud-healthbar">
            <AbsorptionBar buffs={hud.buffs} maxHp={hud.maxHp} />
            <div className="hud-healthbar-fill" style={{ width: `${hpPct}%` }} />
            <span className="hud-healthbar-num">
              {Math.round(hud.hp)} / {Math.round(hud.maxHp)}
              {absorptionAmount(hud.buffs) > 0 && (
                <span className="hud-absorption-num">
                  {' '}
                  +{Math.ceil(absorptionAmount(hud.buffs))} 🫧
                </span>
              )}
            </span>
          </div>
        </div>
        {hud.classId && abilityTable && (
          <div className="hud-abilities">
            {SLOT_ORDER.map((slot) => (
              <AbilityIcon
                key={slot}
                slot={slot}
                def={abilityTable[slot]}
                source={source}
                mods={mods}
              />
            ))}
            {/* Subclass skills (item 13) — bound to sub1/sub2. Only shown while the
                hero wields the class the skill belongs to (item 14): a multiclass
                hero's sub buttons vanish when they swap to a class without them. */}
            {hud.subSkills.map((id, i) => {
              const sk = getSubSkill(id);
              if (!sk) return null;
              const owner = subclassOfSkill(id)?.classId;
              if (owner != null && owner !== hud.classId) return null;
              // item 5: resolve the sub-ability through the hero's owned Honed boons +
              // subclass grands, so the tooltip numbers (and the cooldown ring) match
              // the sim and the offer cards — not the raw, un-upgraded ability.
              const def = previewSubAbility(id, myCharUpgrades) ?? sk.ability;
              return (
                <AbilityIcon
                  key={id}
                  slot={i === 0 ? 'sub1' : 'sub2'}
                  def={def}
                  displayName={`${sk.icon} ${sk.name}`}
                  source={source}
                  mods={mods}
                />
              );
            })}
          </div>
        )}
        {/* Ephemeral healing vials (item 21) — item button quaffs one. */}
        {hud.potions > 0 && (
          <div className="hud-item" role="status" title="Healing vial — heal 40% max HP">
            <span className="hud-item-key">
              {source === 'gamepad' ? padLabelFor('item') : keyLabelFor('item')}
            </span>
            <span className="hud-item-icon" aria-hidden="true">
              🧪
            </span>
            <span className="hud-item-count">×{hud.potions}</span>
          </div>
        )}
        {/* Multiclass indicator (item 14) — current class + swap key. */}
        {hud.classes.length > 1 && (
          <div className="hud-multiclass" role="status">
            <span className="hud-multiclass-key">
              {source === 'gamepad' ? padLabelFor('swap') : keyLabelFor('swap')}
            </span>
            <span className="hud-multiclass-classes">
              {hud.classes.map((c) => (
                <span
                  key={c}
                  className={`hud-multiclass-chip${c === hud.classId ? ' active' : ''}`}
                >
                  {CLASSES[c].name}
                </span>
              ))}
            </span>
          </div>
        )}
      </div>

      {/* Controls hint + volume */}
      <div className="hud-hint">{hint}</div>
      <div className="hud-volume">
        <VolumeControl compact />
      </div>
    </div>
  );
}
