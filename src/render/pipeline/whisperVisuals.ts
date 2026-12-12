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
): void {
  const image = whisperAfterimage(b);
  if (!image) return;
  const { x, y } = screen;
  // The rig and mist live below the players. Only the unspent score floats above them.
  const fade = Math.min(1, image.remaining * 3) * (local ? 1 : 0.75);
  const glyphScale = Math.max(scale, 0.85);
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
