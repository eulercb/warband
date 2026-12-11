export type RogueStrike =
  'rogueBackstab' | 'rogueAssassinate' | 'rogueDeathStrike' | 'rogueMirrorCut' | 'rogueEchoingCut';

export function rogueStrikePose(kind: RogueStrike, age: number) {
  const echo = kind === 'rogueEchoingCut';
  const mirror = kind === 'rogueMirrorCut' || echo;
  const heavy = kind === 'rogueAssassinate';
  const precise = kind === 'rogueDeathStrike';
  const hold = heavy ? 0.09 : 0.055;
  const t = Math.max(0, Math.min(1, (age - hold) / (heavy || echo ? 0.36 : 0.27)));
  const drive = 1 - t * t * (3 - 2 * t);
  const withdraw = Math.sin(Math.PI * t);
  return {
    drive,
    lean: drive * (heavy ? 0.91 : precise ? 0.71 : 0.8),
    crouch: drive * (heavy ? 0.63 : 0.46),
    stride: drive * (heavy ? 1.19 : 1.04),
    bladeAngle: mirror
      ? -0.59 + t * (echo ? 1.95 : 1.35)
      : -0.11 + withdraw * (precise ? 0.46 : 0.67),
    reach: (mirror ? 2.15 : 2.75) * drive - withdraw * 0.39,
    wristSide: mirror ? (0.86 - t * 1.64) * drive : drive * 0.19,
    braceX: drive * (mirror ? -0.64 : 0.12),
    braceY: -0.85 - drive * 0.39,
    braceHeight: 0.47 + drive * 0.42,
    withdraw,
  };
}
