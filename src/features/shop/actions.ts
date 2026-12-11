import { spendBamboo } from '@/features/economy/actions';
import { useEconomy } from '@/features/economy/store';
import { useGems } from '@/features/gems/store';

import { DEFAULT_THEME, itemById, ownedIds, wornOf, type Equipped, type ItemKind } from './catalog';

/**
 * Buying and wearing shop items. Bamboo items are bought here, on the phone (offline is fine);
 * Gem items are bought through features/gems/api.ts (`buyGemItem`), which the server records.
 */

export function isOwned(id: string): boolean {
  return ownedIds(useEconomy.getState().owned, useGems.getState().owned).has(id);
}

/** Buys a Bamboo item. Returns false if it isn't a Bamboo item, is owned, or costs too much. */
export function buyWithBamboo(id: string): boolean {
  const item = itemById(id);
  if (!item || item.currency !== 'bamboo' || item.price <= 0 || isOwned(id)) return false;
  if (!spendBamboo(item.price, 'shop', { item: id })) return false;
  useEconomy.setState((s) => ({ owned: [...s.owned, id] }));
  return true;
}

/** Wears an owned item (replacing the one of the same kind). The default theme means "none". */
export function equip(id: string): boolean {
  const item = itemById(id);
  if (!item || !isOwned(id)) return false;
  const value = id === DEFAULT_THEME.id ? null : id;
  useEconomy.setState((s) => ({ equipped: { ...s.equipped, [item.kind]: value } }));
  return true;
}

export function unequip(kind: ItemKind): void {
  useEconomy.setState((s) => ({ equipped: { ...s.equipped, [kind]: null } }));
}

/** Hook: what's worn right now (re-renders when it changes). */
export function useWorn(): Equipped {
  const equipped = useEconomy((s) => s.equipped);
  const bambooOwned = useEconomy((s) => s.owned);
  const gemOwned = useGems((s) => s.owned);
  return wornOf(equipped, bambooOwned, gemOwned);
}

/** Hook: the set of owned item ids. */
export function useOwnedIds(): Set<string> {
  const bambooOwned = useEconomy((s) => s.owned);
  const gemOwned = useGems((s) => s.owned);
  return ownedIds(bambooOwned, gemOwned);
}
