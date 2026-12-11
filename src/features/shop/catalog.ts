/**
 * The shop's items (Phase 5b). Everything is drawn in code from the `look` below: no images.
 *
 * Bamboo items are bought on the phone (works offline). Gem items are bought through the server,
 * whose price list (`shop_gem_items` in supabase/migrations/20261210000000_phase5b.sql) must match
 * this file: a unit test compares them.
 */

export type ItemKind = 'banner' | 'frame' | 'theme';
export type Currency = 'bamboo' | 'gems';

/** A profile banner: a pattern or gradient behind the profile header. */
export type BannerLook =
  | { pattern: 'dots' | 'waves' | 'stripes' | 'grid' | 'grove' | 'stars'; bg: string; fg: string; fg2?: string }
  | { pattern: 'gradient'; stops: string[] };

/** An avatar frame: a ring around the initials circle. */
export type FrameLook = { style: 'solid' | 'double' | 'dashed' | 'gradient'; colors: string[] };

/** A Toll-screen theme: the page background and a soft disc behind the app's ring. */
export type ThemeLook = { bg: string; spot: string; edge: string };

type Base = { id: string; name: string; currency: Currency; price: number };
export type BannerItem = Base & { kind: 'banner'; look: BannerLook };
export type FrameItem = Base & { kind: 'frame'; look: FrameLook };
export type ThemeItem = Base & { kind: 'theme'; look: ThemeLook };
export type ShopItem = BannerItem | FrameItem | ThemeItem;

export const BANNERS: BannerItem[] = [
  { id: 'banner_dots', kind: 'banner', name: 'Polka Cream', currency: 'bamboo', price: 50, look: { pattern: 'dots', bg: '#FFF4CC', fg: '#F5B700' } },
  { id: 'banner_waves', kind: 'banner', name: 'Teal Waves', currency: 'bamboo', price: 60, look: { pattern: 'waves', bg: '#CCFBF1', fg: '#14B8A6' } },
  { id: 'banner_stripes', kind: 'banner', name: 'Coral Stripes', currency: 'bamboo', price: 80, look: { pattern: 'stripes', bg: '#FFE4DF', fg: '#FF6B57' } },
  { id: 'banner_grid', kind: 'banner', name: 'Indigo Grid', currency: 'bamboo', price: 100, look: { pattern: 'grid', bg: '#E0E7FF', fg: '#4F46E5' } },
  { id: 'banner_grove', kind: 'banner', name: 'Bamboo Grove', currency: 'bamboo', price: 150, look: { pattern: 'grove', bg: '#E6F4E1', fg: '#6BBF59', fg2: '#3F8A33' } },
  { id: 'banner_sunrise', kind: 'banner', name: 'Sunrise', currency: 'gems', price: 20, look: { pattern: 'gradient', stops: ['#F5B700', '#FF6B57'] } },
  { id: 'banner_ocean', kind: 'banner', name: 'Deep Ocean', currency: 'gems', price: 25, look: { pattern: 'gradient', stops: ['#14B8A6', '#4F46E5'] } },
  { id: 'banner_night', kind: 'banner', name: 'Night Sky', currency: 'gems', price: 40, look: { pattern: 'stars', bg: '#1F2340', fg: '#FFF4CC', fg2: '#8B5CF6' } },
  { id: 'banner_aurora', kind: 'banner', name: 'Aurora', currency: 'gems', price: 60, look: { pattern: 'gradient', stops: ['#6BBF59', '#14B8A6', '#8B5CF6'] } },
];

export const FRAMES: FrameItem[] = [
  { id: 'frame_teal', kind: 'frame', name: 'Teal Ring', currency: 'bamboo', price: 50, look: { style: 'solid', colors: ['#14B8A6'] } },
  { id: 'frame_coral', kind: 'frame', name: 'Coral Ring', currency: 'bamboo', price: 50, look: { style: 'solid', colors: ['#FF6B57'] } },
  { id: 'frame_gold', kind: 'frame', name: 'Gold Ring', currency: 'bamboo', price: 80, look: { style: 'solid', colors: ['#F5B700'] } },
  { id: 'frame_bamboo', kind: 'frame', name: 'Bamboo Ring', currency: 'bamboo', price: 100, look: { style: 'dashed', colors: ['#6BBF59'] } },
  { id: 'frame_dashed', kind: 'frame', name: 'Dotted Indigo', currency: 'bamboo', price: 120, look: { style: 'dashed', colors: ['#4F46E5'] } },
  { id: 'frame_violet', kind: 'frame', name: 'Violet Ring', currency: 'gems', price: 20, look: { style: 'solid', colors: ['#8B5CF6'] } },
  { id: 'frame_double', kind: 'frame', name: 'Double Gold', currency: 'gems', price: 30, look: { style: 'double', colors: ['#F5B700', '#C99400'] } },
  { id: 'frame_rainbow', kind: 'frame', name: 'Rainbow', currency: 'gems', price: 40, look: { style: 'gradient', colors: ['#FF6B57', '#F5B700', '#6BBF59', '#14B8A6', '#4F46E5'] } },
  { id: 'frame_aurora', kind: 'frame', name: 'Aurora', currency: 'gems', price: 60, look: { style: 'gradient', colors: ['#6BBF59', '#14B8A6', '#8B5CF6'] } },
];

/** The free default Toll theme (today's cream look); everyone has it. */
export const DEFAULT_THEME: ThemeItem = {
  id: 'theme_cream',
  kind: 'theme',
  name: 'Cream',
  currency: 'bamboo',
  price: 0,
  look: { bg: '#FAF7F2', spot: '#F2EEE7', edge: '#E7E1D7' },
};

export const THEMES: ThemeItem[] = [
  { id: 'theme_mint', kind: 'theme', name: 'Mint', currency: 'bamboo', price: 100, look: { bg: '#EEFBF7', spot: '#CCFBF1', edge: '#99E9DA' } },
  { id: 'theme_peach', kind: 'theme', name: 'Peach', currency: 'bamboo', price: 100, look: { bg: '#FFF4F1', spot: '#FFE4DF', edge: '#FFC4B9' } },
  { id: 'theme_sky', kind: 'theme', name: 'Sky', currency: 'bamboo', price: 150, look: { bg: '#F1F4FF', spot: '#E0E7FF', edge: '#C3CDFB' } },
  { id: 'theme_lavender', kind: 'theme', name: 'Lavender', currency: 'gems', price: 30, look: { bg: '#F6F1FF', spot: '#EDE4FF', edge: '#D5C2FD' } },
  { id: 'theme_sunny', kind: 'theme', name: 'Sunny', currency: 'gems', price: 40, look: { bg: '#FFFBEB', spot: '#FFF4CC', edge: '#FBE28A' } },
  { id: 'theme_forest', kind: 'theme', name: 'Forest', currency: 'gems', price: 50, look: { bg: '#F1F8EE', spot: '#E6F4E1', edge: '#BFE2B4' } },
];

/** Everything for sale (the free default theme isn't). */
export const ITEMS: ShopItem[] = [...BANNERS, ...FRAMES, ...THEMES];

const BY_ID: Record<string, ShopItem> = Object.fromEntries([...ITEMS, DEFAULT_THEME].map((i) => [i.id, i]));

export function itemById(id: string | null | undefined): ShopItem | undefined {
  return id ? BY_ID[id] : undefined;
}

export function itemsOf(kind: ItemKind): ShopItem[] {
  return ITEMS.filter((i) => i.kind === kind);
}

export function bannerById(id: string | null | undefined): BannerItem | undefined {
  const i = itemById(id);
  return i?.kind === 'banner' ? i : undefined;
}

export function frameById(id: string | null | undefined): FrameItem | undefined {
  const i = itemById(id);
  return i?.kind === 'frame' ? i : undefined;
}

/** The theme to use: the equipped one, or the free default. */
export function themeById(id: string | null | undefined): ThemeItem {
  const i = itemById(id);
  return i?.kind === 'theme' ? i : DEFAULT_THEME;
}

/** What's worn on the profile / Toll screen. Ids of owned items, or null. */
export type Equipped = { banner: string | null; frame: string | null; theme: string | null };
export const NOTHING_EQUIPPED: Equipped = { banner: null, frame: null, theme: null };

/** Owned ids from both lists (the free default theme is always owned). */
export function ownedIds(bambooOwned: string[], gemOwned: string[]): Set<string> {
  return new Set([DEFAULT_THEME.id, ...bambooOwned, ...gemOwned]);
}

/**
 * What's actually worn: equipped ids that are still owned. (A restored backup may name a Gem
 * item the server doesn't list yet, e.g. before the first sync; it shows again once it does.)
 */
export function wornOf(equipped: Equipped, bambooOwned: string[], gemOwned: string[]): Equipped {
  const owned = ownedIds(bambooOwned, gemOwned);
  const keep = (id: string | null) => (id && owned.has(id) ? id : null);
  return { banner: keep(equipped.banner), frame: keep(equipped.frame), theme: keep(equipped.theme) };
}
