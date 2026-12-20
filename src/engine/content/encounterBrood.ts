import type { Add, MonsterId } from '../core/types';

export function encounterBrood(monsterId: MonsterId): {
  name: string;
  appearance?: Add['appearance'];
} {
  switch (monsterId) {
    case 'dragon':
      return { name: 'Brood Awakens', appearance: 'hatchling' };
    case 'lich':
      return { name: 'Crypt Uprising', appearance: 'skeleton' };
    default:
      return { name: 'Reinforcements' };
  }
}
