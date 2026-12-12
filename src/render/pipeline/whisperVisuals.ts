/** The departure footprint is public; cast identities and damage tuning stay host-only. */
import type { Graphics } from 'pixi.js';
import type { BuffView, Vec2 } from '../../engine/core/types';

export function whisperAfterimage(b: BuffView) {
  if (
    b.kind !== 'whisperRefrain' ||
    b.remaining <= 0 ||
    !b.whisperRefrain ||
    b.whisperRefrain.charges <= 0
  )
    return null;
  return { ...b.whisperRefrain, remaining: b.remaining };
}

export function drawWhisperAfterimage(
  g: Graphics,
  b: BuffView,
  screen: Vec2,
  scale: number,
  local: boolean,
  time: number,
): void {
  const image = whisperAfterimage(b);
  if (!image) return;
  const { x, y } = screen;
  const color = 0xc6a8ff;
  const fade = Math.min(1, image.remaining);
  const alpha = (local ? 0.45 : 0.28) * fade;
  const glyphScale = Math.max(scale, 0.85);
  const r = image.radius * scale;
  // A broken score traces the real departure radius. The performer stays put as the notes rise.
  g.circle(x, y, r).fill({ color: 0x7951ad, alpha: alpha * 0.17 });
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const tx = x + r * Math.cos(angle),
      ty = y + r * Math.sin(angle);
    g.moveTo(tx, ty)
      .arc(x, y, r, angle, angle + 0.21)
      .stroke({ color, width: 1.6, alpha });
    const phase = (time * 0.43 + i * 0.47) % 1;
    const lift = 14 * phase * glyphScale;
    const glow = Math.sin(phase * Math.PI) * alpha * 1.7;
    g.ellipse(tx, ty - lift, 3 * glyphScale, 2 * glyphScale).fill({ color, alpha: glow });
    g.moveTo(tx + 2 * glyphScale, ty - lift)
      .lineTo(tx + 2 * glyphScale, ty - lift - 7 * glyphScale)
      .stroke({ color, width: 1.4, alpha: glow });
  }
  for (const side of [-1, 1]) {
    const end = x + side * glyphScale * (17 + 3 * Math.sin(4 * time + side));
    g.moveTo(x, y - 8 * glyphScale)
      .quadraticCurveTo(end, y - 2 * glyphScale, end, y + 14 * glyphScale)
      .lineTo(x, y + 5 * glyphScale)
      .fill({ color: 0x734ba1, alpha: fade * 0.76 });
  }
  g.ellipse(x, y - 5 * glyphScale, 10 * glyphScale, 15 * glyphScale)
    .fill({ color: 0x30204a, alpha: 0.8 * fade })
    .stroke({ color, width: 2, alpha: fade * (0.85 + 0.05 * Math.sin(time * 2)) });
  for (const sign of [-1, 1])
    g.moveTo(x + sign * 3 * glyphScale, y - 9 * glyphScale)
      .lineTo(x + sign * 6 * glyphScale, y - 8 * glyphScale)
      .stroke({ color, width: 2, alpha: 0.95 * fade });
  for (let i = 0; i < Math.min(4, image.charges); i++) {
    const dx = (i - (image.charges - 1) / 2) * 10 * glyphScale;
    g.ellipse(
      x + dx - 2 * glyphScale,
      y + 21 * glyphScale,
      3.4 * glyphScale,
      2.6 * glyphScale,
    ).fill({ color: 0xffefb2, alpha: fade });
    g.moveTo(x + dx, y + 13 * glyphScale)
      .lineTo(x + dx, y + 21 * glyphScale)
      .stroke({ color: 0xffefb2, width: 3, alpha: 0.9 * fade });
  }
}
