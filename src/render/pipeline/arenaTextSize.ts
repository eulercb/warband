export const arenaTextScales = { standard: 1, large: 1.25, extraLarge: 1.5 };
export type ArenaTextSize = keyof typeof arenaTextScales;
let size: ArenaTextSize = 'standard';
export function setArenaTextSize(value: ArenaTextSize): void {
  size = value;
}
export function arenaTextScale(): number {
  return arenaTextScales[size];
}
