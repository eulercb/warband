import { expect, it } from 'vitest';
import { World } from '../src/engine/world/world';
import { resolvePlayerAbility, stepPlayerGlide } from '../src/engine/combat/abilities';

const cases = [
  ['kn_champion_slam', 'championEarth', 'turningEarth'],
  ['kn_champion_charge', 'championRush', 'championRush'],
  ['kn_champion_rally', 'championWind', 'championWind'],
  ['kn_champion_riposte', 'championRiposte', 'championRiposte'],
  ['kn_battle_trip', 'battleTrip', 'exploitFooting'],
  ['kn_battle_menacing', 'battleRoar', 'battleRoar'],
  ['kn_battle_precision', 'battleBlade', 'pinningBlade'],
  ['kn_battle_rally', 'battleRally', 'battleRally'],
] as const;

it.each(cases)('%s delivers its authored visuals on both base and grand', (skill, base, grand) => {
  for (const upgraded of [false, true]) {
    const w = new World({
      seed: 31,
      monsterId: 'troll',
      players: [
        {
          peerId: 'a',
          name: 'Knight',
          classId: 'knight',
          subSkills: [skill],
          charUpgrades: upgraded ? [skill + '_g'] : [],
        },
        { peerId: 'b', name: 'Ally', classId: 'mage' },
      ],
    });
    w.scene = null;
    w.obstacles = [];
    w.terrain = [];
    const [p, ally] = w.players;
    p.pos = { x: 600, y: 400 };
    p.aim = { x: 1, y: 0 };
    p.hp *= 0.39;
    ally.pos = { x: 655, y: 419 };
    ally.hp *= 0.25;
    w.boss!.pos = { x: 650, y: 400 };
    resolvePlayerAbility(w, p, 'sub1', p.aim);
    if (skill === 'kn_champion_charge') stepPlayerGlide(w, p, 1);
    const expected = upgraded ? grand : base;
    if (skill === 'kn_battle_precision') {
      expect(w.projectiles).toHaveLength(3);
      expect(w.projectiles.every((projectile) => projectile.presentation === expected)).toBe(true);
    } else {
      const art = w.events
        .filter((event) => event.t === 'skillArea')
        .find((event) => event.area.style === expected);
      expect(art).toBeDefined();
      if (skill === 'kn_battle_rally') {
        expect(art?.area.origin).toEqual(ally.pos);
        expect(w.events.some((event) => event.t === 'skillArea' && event.area.reach)).toBe(false);
      }
    }
  }
});
