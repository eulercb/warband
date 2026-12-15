import type { Graphics } from 'pixi.js';
import type { StationView, TotemView, Vec2 } from '../../engine/core/types';

const ink = 0x251c21;
const timber = 0x70402c;
const cut = 0xbb7950;
const brass = 0xe7ad56;
const linen = 0xffe6ae;
const slate = 0x596471;

function post(g: Graphics, x: number, top: number, bottom: number) {
  const h = bottom - top;
  g.rect(x - 6, top, 12, h).fill(ink);
  g.rect(x - 4, top + 1, 8, h - 3).fill(timber);
  g.poly([x - 4, top + 1, x, top + 1, x - 3, bottom - 5]).fill(cut);
  for (const y of [top + 6, bottom - 10]) {
    g.rect(x - 6, y, 12, 6).fill(ink);
    g.rect(x - 6, y, 10, 3).fill(slate);
    g.circle(x - 2, y + 2, 1.4).fill(brass);
  }
}

function gate(g: Graphics, color: number, breeze: number) {
  g.poly([-32, 21, -32, -22, 0, -41, 32, -22, 32, 21]).fill(ink);
  // Portcullis and receding stone steps inside the stockade.
  for (let x = -16; x <= 16; x += 8) {
    g.poly([x - 2, -23, x + 2, -23, x + 2, -11, x, -5, x - 2, -11]).fill(slate);
  }
  for (let i = 0; i < 4; i++) {
    const w = 11 + i * 4;
    g.rect(-w, 7 + i * 5, w * 2, 4).fill(i % 2 ? 0x75625b : 0x544849);
    g.rect(-w, 7 + i * 5, w * 2, 1).fill(0xb89773);
  }
  for (const d of [-1, 1]) {
    post(g, d * 28, -29, 24);
    const x = d * 38;
    g.poly([x - 6, -21, x + 6, -21, x + 6 + breeze, 12, x + breeze, 7, x - 6 + breeze, 12]).fill(
      0x9e3928,
    );
    g.poly([x - 6, -18, x + 5, -18, x, -3]).fill(color);
    g.poly([0, -44, d * 48, -25, d * 46, -16, 0, -32]).fill(ink);
    g.poly([0, -42, d * 47, -24, d * 45, -19, 0, -35]).fill(timber);
    g.poly([0, -42, d * 47, -24, d * 46, -22, 0, -39]).fill(cut);
    g.circle(d * 28, -27, 2).fill(brass);
  }
  g.poly([-10, -38, 0, -42, 10, -38, 8, -26, 0, -20, -8, -26]).fill(color);
  g.poly([-7, -36, 0, -39, 7, -36, 5, -28, 0, -24, -5, -28]).fill(0x923829);
  g.poly([0, -37, 3, -32, 0, -27, -3, -32]).fill(linen);
}

function beacon(g: Graphics, color: number, breeze: number, t: number) {
  for (const d of [-1, 1]) {
    g.poly([0, -23, 36 * d, 23, 31 * d, 23]).fill(cut);
    post(g, d * 32, 7, 26);
    g.poly([d * 5, -25, d * 25, -19, d * 27 + breeze, 0, d * 15, -7, d * 6, -7]).fill(color);
    g.poly([d * 5, -25, d * 25, -19, d * 25, -15, d * 6, -21]).fill(linen);
    g.poly([d * 2, -7, d * 22, 24, d * 10, 24, 0, 3]).fill(timber);
  }
  post(g, 0, -18, 27);
  g.poly([-23, -14, 23, -14, 13, 0, -13, 0]).fill(ink);
  g.rect(-22, -13, 44, 4).fill(brass);
  g.rect(-13, -5, 26, 3).fill(slate);
  g.ellipse(0, -17, 31, 26).fill({ color, alpha: 0.17 });
  for (let i = -1; i <= 1; i++) {
    const x = i * 9;
    const peak = -41 + Math.abs(i) * 10 + Math.sin(t * 5 + i) * 3;
    g.poly([x - 8, -14, x - 8, -21, x + breeze, peak, x + 7, -24, x + 8, -14]).fill(color);
    g.poly([x - 5, -14, x, -25 + breeze, x + 5, -14]).fill(0xb9f6ff);
    g.circle(x + breeze * 2, peak - 5, 1.7).fill(linen);
  }
  g.ellipse(0, -15, 11, 3).fill(0xffffff);
}

function pavilion(g: Graphics, color: number, breeze: number) {
  g.poly([-48, 22, -28, -19, 0, -34, 28, -19, 48, 22, 28, 27, -27, 27]).fill(ink);
  g.poly([-15, 26, 15, 26, 20, 35, -20, 35]).fill(0x874833);
  g.rect(-17, 30, 34, 2).fill(brass);
  g.rect(-2, -44, 4, 20).fill(cut);
  g.poly([0, -44, 22, -41 + breeze, 14, -37 + breeze, 0, -35]).fill(color);
  for (const d of [-1, 1]) {
    g.poly([0, -32, d * 28, -17, d * 45, 21, d * 27, 25, d * 12, 17]).fill(
      d < 0 ? linen : 0xbf956a,
    );
    g.poly([0, -30, d * 18, -12, d * 31, 24, d * 23, 22, d * 12, 17]).fill(color);
    g.poly([0, -27, d * 18, 6, d * 11, 23]).fill(0x553864);
    g.poly([d * 12, 4, d * 23, 7, d * 22, 11, d * 12, 8]).fill(brass);
    g.poly([0, -35, d * 36, -13, d * 26, -8, 0, -14]).fill(color);
    g.poly([0, -35, d * 36, -13, d * 32, -12, 0, -31]).fill(linen);
    g.poly([0, -14, d * 28, -10, d * 27, -6, 0, -11]).fill(brass);
  }
}

function board(g: Graphics, color: number) {
  for (const d of [-1, 1]) post(g, d * 27, -32, 27);
  g.rect(-39, -26, 78, 40).fill(ink);
  for (let i = 0; i < 3; i++) {
    g.rect(-37, -24 + i * 12, 74, 11).fill(timber);
    g.rect(-37, -24 + i * 12, 74, 2).fill(cut);
  }
  g.poly([-43, -24, -37, -34, 38, -34, 44, -24]).fill(color);
  g.rect(-38, -34, 76, 3).fill(linen);
  g.poly([-26, -22, 2, -19, -1, 11, -12, 7, -28, 8]).fill(linen);
  g.circle(-12, -20, 2.5).fill(0x9f3828);
  // Chalked movement keys and a practice route pinned beside them.
  for (const [x, y] of [
    [-15, -14],
    [-22, -6],
    [-15, -6],
    [-8, -6],
  ])
    g.rect(x, y, 6, 6).fill(timber);
  g.poly([7, -14, 27, -16, 29, 6, 9, 7]).fill(0xb69264);
  g.circle(16, -14, 2.5).fill(brass);
  g.circle(13, 2, 2).fill(ink);
  g.poly([14, 2, 17, -5, 23, -5, 17, -2]).fill(ink);
  g.circle(23, -8, 3.5).fill(0x983725);
}

export function drawCampMenu(
  g: Graphics,
  menu: TotemView,
  screen: Vec2,
  scale: number,
  time: number,
  color: number,
) {
  const breeze = 2 * Math.sin(time * 2.5 + menu.id);
  g.context
    .save()
    .scale((scale * menu.radius) / 34)
    .translate(screen.x, screen.y);
  g.ellipse(3, 22, 49, 12).fill({ color: ink, alpha: 0.5 });
  if (menu.active) {
    g.ellipse(0, 5, 58, 43).fill({ color, alpha: 0.22 });
    g.poly([-13, 37, 0, 30, 13, 37, 0, 35]).fill(linen);
  }
  switch (menu.kind) {
    case 'host':
      gate(g, color, breeze);
      break;
    case 'join':
      beacon(g, color, breeze, time);
      break;
    case 'class':
      pavilion(g, color, breeze);
      break;
    case 'controls':
      board(g, color);
      break;
  }
  g.context.restore();
}

export function drawStrawDummy(g: Graphics, screen: Vec2, radius: number, flash: number) {
  const hit = Math.min(1, Math.max(0, flash));
  g.context
    .save()
    .scale(radius / 40)
    .translate(screen.x, screen.y);
  g.ellipse(0, 29, 32, 10).fill({ color: ink, alpha: 0.45 });
  g.poly([-24, 33, 0, 16, 24, 33, 13, 34, 0, 27, -14, 34]).fill(timber);
  post(g, 0, -18, 36);
  // A stuffed shirt lashed to a timber crossbar. Only the upper body kicks on contact.
  g.context.translate(0, (-3 * hit * radius) / 40);
  g.rect(-40, -12, 80, 10).fill(ink);
  g.rect(-39, -11, 78, 5).fill(cut);
  for (const d of [-1, 1]) {
    g.poly([
      12 * d,
      -13,
      39 * d,
      -16,
      31 * d,
      -10,
      40 * d,
      -4,
      32 * d,
      -4,
      37 * d,
      3,
      12 * d,
      0,
    ]).fill(brass);
    g.poly([12 * d, -16, 28 * d, -14, 28 * d, 2, 12 * d, 4]).fill(0x95442d);
    g.rect(23 * d - 2, -15, 4, 18).fill(linen);
    g.poly([d * 3, 15, d * 16, 12, d * 21, 23, d * 13, 20, d * 10, 26, d * 8, 21, d * 2, 24]).fill(
      brass,
    );
  }
  g.poly([-18, -16, 17, -16, 20, -3, 15, 17, -14, 17, -20, -4]).fill(ink);
  g.poly([-16, -14, 15, -14, 18, -3, 13, 15, -13, 15, -18, -4]).fill(cut);
  g.poly([-11, -16, -14, -27, -9, -37, 6, -39, 13, -30, 11, -16]).fill(ink);
  g.poly([-9, -15, -12, -27, -8, -35, 6, -37, 11, -29, 9, -15]).fill(0xdba45d);
  g.poly([-11, -26, -8, -35, 4, -36, -4, -31, -4, -20]).fill(0xf3c779);
  for (const x of [-5, 5]) g.circle(x, -27, 2.2).fill(ink);
  g.rect(-12, -19, 24, 5).fill(0xa63926);
  for (const [r, c] of [
    [14, 0x743825],
    [12, linen],
    [9, 0xb03522],
    [6, linen],
    [3, 0xb03522],
  ])
    g.circle(0, 1, r).fill(c);
  if (hit > 0) g.circle(0, 1, 14).fill({ color: 0xffffff, alpha: 0.85 * hit });
  g.context.restore();
}

// Leave the centre of each workspace open for its independently animated rig.
export function drawClassCamp(g: Graphics, st: StationView, screen: Vec2, scale: number) {
  const accent = st.disabled ? slate : (st.color ?? brass);
  g.context.save().scale(scale).translate(screen.x, screen.y);
  g.ellipse(0, 11, 38, 12).fill({ color: ink, alpha: 0.48 });
  switch (st.refId) {
    case 'knight':
    case 'paladin':
    case 'barbarian':
    case 'monk':
      for (let i = 0; i < 3; i++) {
        const w = 27 + 3 * i;
        g.rect(-w, 6 * i, w * 2, 6).fill(ink);
        g.rect(-w, 6 * i, w * 2 - 2, 4).fill(timber);
        g.rect(-w, 6 * i, 20 - i * 3, 1).fill(cut);
      }
      break;
    case 'ranger':
    case 'rogue':
    case 'druid':
    case 'bard':
      g.poly([
        -31, -2, -14, 2, 5, 0, 28, -3, 23, 6, 34, 13, 13, 19, 4, 16, -9, 20, -34, 14, -26, 8,
      ]).fill(0x99613e);
      g.poly([-26, 2, -12, 6, 24, 1, 20, 8, 29, 13, 12, 16, -28, 13, -22, 9]).fill(0x654330);
      break;
    default:
      g.poly([-26, -2, 26, -2, 35, 18, -35, 18]).fill(0x502c44);
      for (const d of [-1, 1]) {
        g.poly([d * 21, -2, d * 24, -2, d * 33, 18, d * 29, 18]).fill(brass);
      }
  }
  const trim = st.selected ? 0xffd671 : st.active ? linen : accent;
  g.poly([-23, 14, 23, 14, 24, 18, 0, 21, -24, 18]).fill(trim);
  if (st.selected && !st.disabled) g.poly([-8, 17, 0, 21, 8, 17, 0, 26]).fill(linen);
  if (st.kind === 'class') drawCraft(g, st.refId, accent);
  g.context.restore();
}

function drawCraft(g: Graphics, id: string | undefined, accent: number) {
  switch (id) {
    case 'knight': // anvil on a stump
      g.rect(23, -1, 14, 13).fill(timber);
      g.poly([16, -11, 39, -11, 38, -6, 33, -4, 37, 2, 22, 2, 26, -4]).fill(slate);
      g.rect(16, -11, 23, 3).fill(0xc6d3dc);
      break;
    case 'paladin': // gilt shield
      g.poly([20, -11, 29, -15, 39, -11, 37, 4, 29, 11, 21, 4]).fill(brass);
      g.poly([23, -9, 29, -12, 36, -9, 34, 3, 29, 7, 24, 3]).fill(0x354667);
      g.rect(28, -9, 3, 13).fill(linen);
      g.rect(25, -6, 9, 3).fill(linen);
      break;
    case 'barbarian': // split logs
      for (const [x, y] of [
        [23, 6],
        [34, 6],
        [28, -3],
      ]) {
        g.circle(x, y, 6).fill(timber);
        g.circle(x - 1, y - 1, 4).fill(0xd7965a);
        g.circle(x - 1, y - 1, 2).fill(cut);
      }
      break;
    case 'monk': // balance stones
      for (let i = 0; i < 4; i++) {
        g.ellipse(29 + (i % 2), 8 - i * 5, 10 - i * 2, 3.6).fill(i % 2 ? 0xa19a83 : slate);
      }
      break;
    case 'ranger': // bound quiver
      for (let x = 23; x <= 35; x += 6) {
        g.rect(x, -16, 2, 18).fill(brass);
        g.poly([x - 2, -20, x + 3, -17, x + 3, -10, x - 2, -13]).fill(linen);
      }
      g.poly([20, -5, 39, -5, 35, 11, 24, 11]).fill(timber);
      g.rect(20, -5, 19, 4).fill(accent);
      break;
    case 'rogue': // lockbox
      g.roundRect(18, -7, 21, 17, 4).fill(timber);
      g.rect(18, -3, 21, 3).fill(cut);
      g.rect(25, -3, 7, 8).fill(brass);
      g.circle(28.5, 0, 1.5).fill(ink);
      break;
    case 'druid': // terracotta seedling pot
      for (const d of [-1, 1])
        g.poly([29, 2, 29 + d * 10, -8, 29 + d * 11, -15, 29 + d * 3, -11]).fill(
          d < 0 ? 0x82b750 : 0xbacf63,
        );
      g.poly([20, -1, 38, -1, 35, 11, 23, 11]).fill(0xa64f38);
      g.rect(19, -2, 20, 4).fill(0xe09256);
      break;
    case 'bard': // skin drum
      g.rect(20, -4, 18, 14).fill(0x983b2d);
      for (const x of [20, 26, 32]) g.poly([x, -4, x + 3, 10, x + 6, -4]).fill(brass);
      g.ellipse(29, -4, 10, 5).fill(linen);
      g.rect(20, 8, 18, 3).fill(cut);
      break;
    case 'mage': // stacked books
      for (let i = 0; i < 3; i++) {
        const x = 18 + 3 * (i % 2);
        g.rect(x, 5 - i * 6, 19, 6).fill(i % 2 ? 0x903331 : 0x354667);
        g.rect(x + 4, 6 - i * 6, 14, 3).fill(linen);
      }
      break;
    case 'sorcerer': // crystal cluster
      for (const [x, y] of [
        [28, -18],
        [35, -9],
        [22, -6],
      ]) {
        g.poly([x - 5, y + 7, x, y, x + 5, y + 7, x + 3, 9, x - 3, 9]).fill(accent);
        g.poly([x - 5, y + 7, x, y, x - 2, 8]).fill(linen);
      }
      break;
    case 'cleric': // votives
      for (const [x, y] of [
        [24, -10],
        [34, -3],
      ]) {
        g.rect(x - 3, y, 7, 10 - y).fill(linen);
        g.poly([x - 3, y - 2, x, y - 11, x + 3, y - 2, x, y]).fill(0xff972e);
      }
      g.rect(19, 8, 21, 3).fill(brass);
      break;
    case 'warlock': // bubbling cauldron
      g.ellipse(29, 2, 11, 10).fill(ink);
      g.ellipse(29, -4, 11, 4).fill(slate);
      g.ellipse(29, -5, 9, 3).fill(accent);
      g.circle(32, -13, 3).fill(accent);
      g.circle(24, -10, 2).fill(linen);
      break;
  }
}

/** Furniture for the four conversations in Muster Hall. All props leave the walking lane open. */
export function drawMusterFacility(
  g: Graphics,
  kind: (typeof import('../../ui/state/musterLayout').MUSTER_FACILITIES)[number]['kind'],
  screen: Vec2,
  scale: number,
  time: number,
): void {
  g.context.save().scale(scale).translate(screen.x, screen.y);
  g.ellipse(0, 35, 86, 17).fill({ color: ink, alpha: 0.45 });
  switch (kind) {
    case 'sparring':
      g.roundRect(-82, 6, 164, 40, 4).fill(0x594235).stroke({ color: timber, width: 2 });
      for (const x of [-66, 66]) {
        post(g, x, -19, 36);
        g.ellipse(x, -7, 13, 14).fill(cut).stroke({ color: linen, width: 2 });
        g.circle(x, -7, 5).fill(0x9e3928);
      }
      g.moveTo(-40, 26).lineTo(40, 26).stroke({ color: 0xc09860, width: 2, alpha: 0.65 });
      break;
    case 'scouting':
      g.roundRect(-76, -2, 152, 43, 4).fill(timber).stroke({ color: cut, width: 2 });
      g.poly([-30, 5, 34, 1, 48, 30, -42, 31]).fill(linen);
      g.moveTo(-24, 23)
        .lineTo(-3, 11)
        .lineTo(13, 21)
        .lineTo(29, 10)
        .stroke({ color: 0x996344, width: 2 });
      g.ellipse(-56, 20, 9, 6).fill(slate);
      g.circle(33, 12, 3).fill(0xa24f45);
      g.roundRect(53, 10, 15, 14, 3).fill(0x695244);
      break;
    case 'remedies':
      g.roundRect(-78, 1, 156, 42, 4).fill(slate).stroke({ color: 0x9c9b93, width: 2 });
      g.rect(-20, 3, 40, 38).fill(0x778365);
      for (const x of [-53, 53]) {
        g.ellipse(x, 23, 15, 8).fill(ink);
        g.ellipse(x, 19, 13, 7).fill(0x649062);
        g.moveTo(x - 6, 21)
          .lineTo(x + 6, 12)
          .stroke({ color: 0xb3c795, width: 2 });
      }
      g.poly([-12, 12, 0, 8, 12, 12, 12, 27, 0, 23, -12, 27]).fill(linen);
      g.moveTo(0, 9).lineTo(0, 23).stroke({ color: timber, width: 2 });
      break;
    case 'observatory': {
      g.ellipse(0, 23, 71, 30).fill(0x393854).stroke({ color: 0x796d9f, width: 2 });
      g.ellipse(0, 19, 47, 19).stroke({ color: brass, width: 2 });
      for (const x of [-34, -16, 18, 36]) {
        const y = 17 + Math.sin(time * 1.8 + x) * 8;
        g.poly([x, y - 4, x + 3, y, x, y + 4, x - 3, y]).fill(linen);
      }
      g.moveTo(-13, 33).lineTo(0, -5).lineTo(13, 33).stroke({ color: brass, width: 3 });
      g.circle(0, -6, 9).fill(0x87a6c4).stroke({ color: linen, width: 1.5 });
      break;
    }
  }
  g.context.restore();
}

/** Timber sign over the north approach to the company yard. */
export function drawMusterSign(g: Graphics, screen: Vec2, scale: number): void {
  g.context.save().scale(scale).translate(screen.x, screen.y);
  post(g, -112, -24, 30);
  post(g, 112, -24, 30);
  g.poly([-144, -7, -130, -32, 130, -32, 144, -7, 134, 14, -134, 14])
    .fill(ink)
    .stroke({ color: brass, width: 2 });
  g.rect(-130, -27, 260, 34).fill(timber);
  g.rect(-130, -26, 260, 3).fill(cut);
  for (const x of [-121, 121]) g.circle(x, -10, 3).fill(brass);
  g.context.restore();
}
