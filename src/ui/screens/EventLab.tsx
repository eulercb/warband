import { AFFIXES, triggersVolatile } from '../../engine/content/affixes';
import { MONSTERS } from '../../engine/content/monsters';
import { encounterBrood } from '../../engine/content/encounterBrood';
import { useEffect, useRef, useState } from 'react';
import {
  AFFIX_BARBED_INTERVAL,
  AFFIX_MOLTEN_INTERVAL,
  AFFIX_SPLIT_INTERVAL,
  AFFIX_WARD_INTERVAL,
  SIM_DT,
  TERRAIN_SURGE_INTERVAL,
} from '../../engine/core/constants';
import { angleOf } from '../../engine/core/math';
import { sub } from '../../engine/core/torus';
import type { CorruptionKind, MonsterId, TerrainSurgeMaterial } from '../../engine/core/types';
import { triggerCorruption } from '../../engine/world/corruption';
import { makeSurgeLabPatch } from '../../engine/world/terrain';
import { World } from '../../engine/world/world';
import { InputManager } from '../../input/input';
import { Renderer } from '../../render/pipeline/renderer';
import TouchControls from '../game/TouchControls';
import { hudSet } from '../state/hudStore';
import { useStore } from '../state/store';

const PEER = 'event-lab:hero';
const LAB_AFFIXES = [
  'splitting',
  'molten',
  'volatile',
  'warding',
  'vampiric',
  'frenzied',
  'accelerating',
  'teleporting',
  'overcharged',
  'barbed',
] as const;
type LabAffix = (typeof LAB_AFFIXES)[number];
type LabCorruption = Extract<
  CorruptionKind,
  'collapsingArena' | 'telegraphRain' | 'ventEruption' | 'addSwarm' | 'enrageSurge' | 'healingRift'
>;
type LabScenario = LabCorruption | LabAffix | 'hoardBreaks';
type LabSelection = { scenario?: LabScenario; terrain?: TerrainSurgeMaterial };
const TERRAIN_LABELS: Record<TerrainSurgeMaterial, string> = {
  tide: 'Tide · Kraken',
  bloodmire: 'Bloodmire · Vampire Lord',
  brimstone: 'Brimstone · Demon Lord',
  abyss: 'Abyss · Archlich',
  cinderwash: 'Cinderwash · Ancient Dragon',
};
const LAB_TERRAIN = Object.keys(TERRAIN_LABELS) as TerrainSurgeMaterial[];
const BOSSES = Object.values(MONSTERS)
  .filter(({ id }) => id !== 'dummy')
  .sort((a, b) => a.name.localeCompare(b.name));
const INITIAL_SEED = 34;
const CORRUPTION_LABELS: Record<LabCorruption, string> = {
  collapsingArena: 'Collapsing Arena',
  telegraphRain: 'Riftshard Rain',
  ventEruption: 'Vent Eruption',
  addSwarm: encounterBrood('dragon').name,
  enrageSurge: 'Enrage Surge',
  healingRift: 'Healing Rift',
};

const PRESETS = new Map<string, LabScenario>([
  ['collapse', 'collapsingArena'],
  ['rain', 'telegraphRain'],
  ['vents', 'ventEruption'],
  ['swarm', 'addSwarm'],
  ['surge', 'enrageSurge'],
  ['heal', 'healingRift'],
  ['hoard', 'hoardBreaks'],
  ...LAB_AFFIXES.map((affix): [string, LabAffix] => [affix, affix]),
]);

function isLabTerrain(event: string): event is TerrainSurgeMaterial {
  return Object.hasOwn(TERRAIN_LABELS, event);
}

function isLabAffix(event: LabScenario): event is LabAffix {
  return (LAB_AFFIXES as readonly LabScenario[]).includes(event);
}

function runAffixAttack(world: World, affix: 'volatile' | 'vampiric' | 'overcharged'): string {
  const boss = world.boss!;
  const hero = world.players[0];
  const moves = world.monsterDef.abilities;
  const impact =
    moves.find(({ shape }) => shape === 'circleAtTarget') ?? moves.find(triggersVolatile);
  const move =
    impact ??
    (affix === 'vampiric'
      ? moves.find(({ shape }) => shape === 'projectile' || shape === 'beam')
      : affix === 'overcharged'
        ? moves.find(({ shape }) => shape === 'beam')
        : undefined);
  if (!move) return `This boss has no qualifying attack for ${AFFIXES[affix].name}.`;
  if (affix === 'vampiric') boss.hp = boss.maxHp * 0.7;
  const aimAngle = angleOf(sub(hero.pos, boss.pos));
  const windup = Math.max(0.55, move.windup);
  boss.facing = aimAngle;
  boss.action = {
    kind: 'windup',
    abilityId: move.id,
    total: windup,
    remaining: windup,
    aimAngle,
    targetId: hero.id,
    targetPos: { ...hero.pos },
    channelAccum: 0,
  };
  return `${AFFIXES[affix].name} · ${move.name}`;
}

export default function EventLab() {
  const params = new URLSearchParams(location.search);
  const mount = useRef<HTMLDivElement>(null);
  const requested = params.get('eventLab') ?? '';
  const initialTerrain = isLabTerrain(requested) ? requested : undefined;
  const preset = PRESETS.get(requested);
  const initialBoss = BOSSES.find(({ id }) => id === params.get('boss'))?.id ?? 'dragon';
  const initialScenario = preset === 'hoardBreaks' && initialBoss !== 'dragon' ? undefined : preset;
  const action = useRef<LabSelection | 'reset' | 'reseed' | null>(
    initialTerrain || initialScenario
      ? { terrain: initialTerrain, scenario: initialScenario }
      : null,
  );
  const seed = useRef(INITIAL_SEED);
  const [bossId, setBossId] = useState<MonsterId>(initialBoss);
  const [selectedEvent, setSelectedEvent] = useState<LabScenario | ''>(initialScenario ?? '');
  const [selectedTerrain, setSelectedTerrain] = useState<TerrainSurgeMaterial | ''>(
    initialTerrain ?? '',
  );
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('Loading arena…');
  const [hp, setHp] = useState(100);

  useEffect(() => {
    const container = mount.current;
    if (!container) return;
    let stopped = false;
    let renderer: Renderer | undefined;
    let input: InputManager | undefined;
    let raf = 0;
    let seq = 0;
    let acc = 0;
    let last = 0;
    const { localClass, localName } = useStore.getState();
    const makeWorld = (affix?: LabAffix) => {
      const world = new World({
        seed: seed.current,
        monsterId: bossId,
        bossAffixes: affix ? [[affix]] : undefined,
        players: [{ peerId: PEER, classId: localClass, name: localName || 'Hero' }],
      });
      const boss = world.boss!;
      boss.decisionTimer = affix === 'frenzied' || affix === 'warding' ? 1.5 : 10_000;
      if (
        affix !== 'molten' &&
        affix !== 'accelerating' &&
        affix !== 'frenzied' &&
        affix !== 'warding'
      )
        boss.moveSpeed = 0;
      if (affix === 'frenzied') boss.hp = boss.maxHp * 0.28;
      if (affix === 'accelerating') world.elapsed = 25;
      if (affix === 'teleporting') boss.blinkTimer = 0;
      if (affix === 'barbed') boss.recentDamageTaken = 120;
      return world;
    };
    let world = makeWorld();
    let terrainPulse = 0;
    hudSet({ classId: localClass });
    void Renderer.create(container, world.arena)
      .then((view) => {
        if (stopped) {
          view.dispose();
          return;
        }
        renderer = view;
        const controls = new InputManager(view.app.canvas);
        input = controls;
        setReady(true);
        setStatus(`Arena seed ${seed.current}. Ready.`);
        const frame = (time: number) => {
          acc += last ? Math.min((time - last) / 1000, 0.15) : SIM_DT;
          last = time;
          const queued = action.current;
          action.current = null;
          if (queued === 'reset' || queued === 'reseed') {
            if (queued === 'reseed') seed.current++;
            world = makeWorld();
            terrainPulse = 0;
            setStatus(`Arena seed ${seed.current}. Ready.`);
          } else if (queued) {
            const scenario = queued.scenario;
            const affix = scenario && isLabAffix(scenario) ? scenario : undefined;
            world = makeWorld(affix);
            const hero = world.players[0];
            const boss = world.boss!;
            const labels: string[] = [];
            if (queued.terrain) {
              const pos = { x: hero.pos.x + 134, y: hero.pos.y - 82 };
              const patch = makeSurgeLabPatch(queued.terrain, world.allocId(), pos);
              world.cinderwashReadyAt = queued.terrain === 'cinderwash' ? 0.46 : Infinity;
              patch.surgeAccum = TERRAIN_SURGE_INTERVAL - 0.46;
              patch.surgeCount = terrainPulse++;
              if (queued.terrain === 'cinderwash') patch.dragonBank = 'hot';
              world.terrain =
                scenario === 'hoardBreaks' || queued.terrain === 'cinderwash'
                  ? [...world.terrain, patch]
                  : [patch];
              labels.push(TERRAIN_LABELS[queued.terrain]);
            }
            if (affix) {
              boss.affixTimers = {
                splitting: AFFIX_SPLIT_INTERVAL,
                molten: AFFIX_MOLTEN_INTERVAL,
                warding: AFFIX_WARD_INTERVAL,
                barbed: AFFIX_BARBED_INTERVAL - 1.15,
              };
              labels.push(
                affix === 'volatile' || affix === 'vampiric' || affix === 'overcharged'
                  ? runAffixAttack(world, affix)
                  : affix === 'accelerating'
                    ? 'Accelerating · 25 seconds into the ramp'
                    : affix === 'teleporting'
                      ? 'Teleporting · approach the boss'
                      : AFFIXES[affix].name,
              );
            } else if (scenario === 'hoardBreaks') {
              world.elapsed = 12;
              boss.hp = boss.maxHp * 0.55;
              Object.assign(boss.action, { kind: 'recover', remaining: 30 });
              labels.push('The Hoard Breaks');
            } else if (scenario && !isLabAffix(scenario)) {
              if (scenario === 'healingRift') hero.hp = Math.min(hero.hp, hero.maxHp * 0.55);
              triggerCorruption(world, scenario);
              labels.push(
                scenario === 'addSwarm' ? encounterBrood(bossId).name : CORRUPTION_LABELS[scenario],
              );
            }
            setStatus(labels.join(' + ') || `Arena seed ${seed.current}. Ready.`);
            view.render(world.toRenderState(world.players[0].id));
          }
          const hero = world.players[0];
          const sampled = controls.sample(view.worldToScreen(hero.pos));
          const events = [];
          while (acc >= SIM_DT) {
            world.step(SIM_DT, new Map([[PEER, { ...sampled, seq: ++seq }]]));
            events.push(...world.events);
            acc -= SIM_DT;
          }
          const state = world.toRenderState(hero.id);
          state.events = events;
          view.render(state);
          setHp(Math.round((100 * hero.hp) / hero.maxHp));
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      })
      .catch(() => {
        if (!stopped) setStatus('The arena could not load. Reload to try again.');
      });
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      input?.dispose();
      renderer?.dispose();
    };
  }, [bossId]);

  return (
    <div className="wb-playground-root">
      <div ref={mount} className="wb-playground-canvas" />
      <details
        className="wb-panel wb-event-lab"
        open
        onKeyDown={(event) => {
          if (
            (event.key === ' ' || event.key === 'Enter') &&
            event.target instanceof HTMLElement &&
            event.target.closest('button, summary, a')
          ) {
            event.stopPropagation();
          }
        }}
      >
        <summary>Event Lab</summary>
        <label htmlFor="lab-encounter">Encounter</label>
        <select
          id="lab-encounter"
          value={bossId}
          onChange={(event) => {
            action.current = null;
            setReady(false);
            setStatus('Loading arena…');
            setHp(100);
            const nextBoss = event.target.value as MonsterId;
            if (nextBoss !== 'dragon' && selectedEvent === 'hoardBreaks') setSelectedEvent('');
            setBossId(nextBoss);
          }}
        >
          {BOSSES.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <label htmlFor="lab-terrain">Terrain surge</label>
        <select
          id="lab-terrain"
          value={selectedTerrain}
          onChange={(event) => setSelectedTerrain(event.target.value as TerrainSurgeMaterial | '')}
        >
          <option value="">Arena terrain</option>
          {LAB_TERRAIN.map((kind) => (
            <option key={kind} value={kind}>
              {TERRAIN_LABELS[kind]}
            </option>
          ))}
        </select>
        <label htmlFor="lab-event">Scenario</label>
        <div className="wb-event-lab-run">
          <select
            id="lab-event"
            value={selectedEvent}
            onChange={(event) => setSelectedEvent(event.target.value as LabScenario | '')}
          >
            <option value="">None</option>
            {bossId === 'dragon' && <option value="hoardBreaks">The Hoard Breaks</option>}
            <optgroup label="Shared events">
              {(Object.keys(CORRUPTION_LABELS) as LabCorruption[]).map((event) => (
                <option key={event} value={event}>
                  {event === 'addSwarm' ? encounterBrood(bossId).name : CORRUPTION_LABELS[event]}
                </option>
              ))}
            </optgroup>
            <optgroup label="Boss affixes">
              {LAB_AFFIXES.map((affix) => (
                <option key={affix} value={affix}>
                  {AFFIXES[affix].name}
                </option>
              ))}
            </optgroup>
          </select>
          <button
            className="wb-btn wb-btn-primary"
            disabled={!ready}
            onClick={() => {
              action.current = {
                scenario: selectedEvent || undefined,
                terrain: selectedTerrain || undefined,
              };
            }}
          >
            Run
          </button>
        </div>
        <div className="wb-menu-secondary">
          <button
            className="wb-btn wb-btn-ghost"
            disabled={!ready}
            onClick={() => {
              action.current = 'reset';
            }}
          >
            Reset
          </button>
          <button
            className="wb-btn wb-btn-ghost"
            disabled={!ready}
            onClick={() => {
              action.current = 'reseed';
            }}
          >
            New layout
          </button>
          <a className="wb-btn wb-btn-ghost" href={import.meta.env.BASE_URL}>
            Back to camp
          </a>
        </div>
        <output role="status">{status}</output>
        <div>{hp}% health</div>
      </details>
      <TouchControls />
    </div>
  );
}
