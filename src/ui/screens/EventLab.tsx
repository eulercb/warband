import { MONSTERS } from '../../engine/content/monsters';
import { encounterBrood } from '../../engine/content/encounterBrood';
import { useEffect, useRef, useState } from 'react';
import { AFFIX_SPLIT_INTERVAL, SIM_DT } from '../../engine/core/constants';
import type { CorruptionKind, MonsterId } from '../../engine/core/types';
import { triggerCorruption } from '../../engine/world/corruption';
import { World } from '../../engine/world/world';
import { InputManager } from '../../input/input';
import { Renderer } from '../../render/pipeline/renderer';
import TouchControls from '../game/TouchControls';
import { hudSet } from '../state/hudStore';
import { useStore } from '../state/store';

const PEER = 'event-lab:hero';
type LabEvent =
  | 'splitting'
  | Extract<
      CorruptionKind,
      | 'collapsingArena'
      | 'telegraphRain'
      | 'ventEruption'
      | 'addSwarm'
      | 'enrageSurge'
      | 'healingRift'
    >;
const LABELS: Record<LabEvent, string> = {
  collapsingArena: 'Collapsing Arena',
  telegraphRain: 'Riftshard Rain',
  ventEruption: 'Vent Eruption',
  addSwarm: encounterBrood('dragon').name,
  enrageSurge: 'Enrage Surge',
  healingRift: 'Healing Rift',
  splitting: 'Splitting',
};

export default function EventLab() {
  const mount = useRef<HTMLDivElement>(null);
  const action = useRef<LabEvent | 'reset' | 'reseed' | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('Loading arena…');
  const [hp, setHp] = useState(100);

  const params = new URLSearchParams(location.search);
  const chosenBoss = params.get('boss');
  const bossId =
    chosenBoss && chosenBoss !== 'dummy' && Object.hasOwn(MONSTERS, chosenBoss)
      ? (chosenBoss as MonsterId)
      : 'dragon';
  const preset = params.get('eventLab');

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
    let seed = 34;
    const { localClass, localName } = useStore.getState();
    const makeWorld = () => {
      const world = new World({
        seed,
        monsterId: bossId,
        players: [{ peerId: PEER, classId: localClass, name: localName || 'Hero' }],
      });
      const boss = world.boss!;
      boss.decisionTimer = 10_000;
      boss.moveSpeed = 0;
      return world;
    };
    let world = makeWorld();
    hudSet({ classId: localClass });
    const presets: Record<string, LabEvent> = {
      collapse: 'collapsingArena',
      rain: 'telegraphRain',
      vents: 'ventEruption',
      swarm: 'addSwarm',
      surge: 'enrageSurge',
      heal: 'healingRift',
      splitting: 'splitting',
    };
    if (preset && Object.hasOwn(presets, preset)) action.current = presets[preset];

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
        setStatus('Choose an event to start its warning.');
        const frame = (time: number) => {
          acc += last ? Math.min((time - last) / 1000, 0.15) : SIM_DT;
          last = time;
          const queued = action.current;
          action.current = null;
          if (queued === 'reset' || queued === 'reseed') {
            if (queued === 'reseed') seed++;
            world = makeWorld();
            setStatus(`Arena seed ${seed}. Choose an event.`);
          } else if (queued) {
            if (world.finished || world.pendingStrikes.some((strike) => strike.arenaMark))
              world = makeWorld();
            if (queued === 'healingRift') {
              const hero = world.players[0];
              hero.hp = Math.min(hero.hp, hero.maxHp * 0.55);
            }
            if (queued === 'splitting') {
              const boss = world.boss!;
              boss.affixes = ['splitting'];
              boss.affixTimers = { splitting: AFFIX_SPLIT_INTERVAL };
            } else triggerCorruption(world, queued);
            setStatus(queued === 'addSwarm' ? encounterBrood(bossId).name : LABELS[queued]);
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
  }, [bossId, preset]);

  return (
    <div className="wb-playground-root">
      <div ref={mount} className="wb-playground-canvas" />
      <div
        className="wb-panel"
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          maxWidth: 'min(510px, calc(100% - 24px))',
          zIndex: 2,
        }}
      >
        <h1 className="wb-title">Event Lab</h1>
        <div className="wb-menu-actions">
          {(Object.keys(LABELS) as LabEvent[]).map((event) => (
            <button
              key={event}
              className="wb-btn wb-btn-primary"
              disabled={!ready}
              onClick={() => {
                action.current = event;
              }}
            >
              {event === 'addSwarm' ? encounterBrood(bossId).name : LABELS[event]}
            </button>
          ))}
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
        <div role="status">
          {status} · {hp}% health
        </div>
      </div>
      <TouchControls />
    </div>
  );
}
