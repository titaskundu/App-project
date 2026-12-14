import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Avatar } from '@/features/account/components/Avatar';
import { outfitImage } from '@/features/panda/art';
import { colors, radius } from '@/theme/tokens';

import type { BannerLook, FrameLook, OutfitItem, OutfitSlot, ShopItem, ThemeLook } from '../catalog';

/**
 * Shop items drawn in code (Phase 5b). Banners are drawn in a 300 × 100 box that's cropped to fit
 * ("slice"), so any width works.
 */

const W = 300;
const H = 100;

// Fixed "random" star positions, so Night Sky looks the same everywhere.
const STARS = [
  [18, 20, 2.2], [52, 64, 1.6], [80, 30, 2.8], [110, 78, 1.8], [138, 16, 2], [160, 52, 3.2], [190, 86, 1.6],
  [214, 28, 2.4], [240, 62, 1.8], [268, 18, 2.6], [286, 74, 2], [34, 88, 1.6], [124, 46, 1.4], [228, 92, 1.4],
] as const;

function bannerShapes(look: Exclude<BannerLook, { pattern: 'gradient' }>) {
  const { pattern, fg, fg2 } = look;
  const out: ReactNode[] = [];
  if (pattern === 'dots') {
    for (let row = 0; row * 22 < H + 22; row++)
      for (let x = (row % 2) * 12; x < W + 24; x += 24) out.push(<Circle key={`${row}-${x}`} cx={x} cy={row * 22 + 6} r={5} fill={fg} opacity={0.55} />);
  } else if (pattern === 'waves') {
    [28, 58, 88].forEach((y, i) => {
      let d = `M -20 ${y}`;
      for (let x = -20; x < W + 40; x += 40) d += ` q 10 -12 20 0 t 20 0`;
      out.push(<Path key={y} d={d} stroke={fg} strokeWidth={5} fill="none" opacity={0.35 + i * 0.2} strokeLinecap="round" />);
    });
  } else if (pattern === 'stripes') {
    for (let x = -120; x < W; x += 36)
      out.push(<Path key={x} d={`M ${x} ${H} L ${x + 16} ${H} L ${x + 116} 0 L ${x + 100} 0 Z`} fill={fg} opacity={0.45} />);
  } else if (pattern === 'grid') {
    for (let x = 0; x <= W; x += 20) out.push(<Rect key={`v${x}`} x={x} y={0} width={2} height={H} fill={fg} opacity={0.25} />);
    for (let y = 0; y <= H; y += 20) out.push(<Rect key={`h${y}`} x={0} y={y} width={W} height={2} fill={fg} opacity={0.25} />);
  } else if (pattern === 'grove') {
    [20, 62, 98, 150, 196, 236, 278].forEach((x, i) => {
      out.push(<Rect key={`s${x}`} x={x} y={0} width={i % 2 ? 9 : 12} height={H} rx={4} fill={fg} opacity={0.75} />);
      for (let y = 18 + (i % 3) * 7; y < H; y += 30)
        out.push(<Rect key={`n${x}-${y}`} x={x - 1} y={y} width={i % 2 ? 11 : 14} height={3} rx={1.5} fill={fg2 ?? fg} />);
    });
  } else if (pattern === 'stars') {
    STARS.forEach(([x, y, r], i) => out.push(<Circle key={i} cx={x} cy={y} r={r} fill={i % 4 === 0 ? (fg2 ?? fg) : fg} />));
  }
  return out;
}

/** A profile banner filling its box (pass a height via style). Without a look: the plain default. */
export function BannerArt({ look, style }: { look?: BannerLook; style?: StyleProp<ViewStyle> }) {
  const gid = `b${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={[styles.banner, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
        {!look ? (
          <Rect x={0} y={0} width={W} height={H} fill={colors.primarySoft} />
        ) : look.pattern === 'gradient' ? (
          <>
            <Defs>
              <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
                {look.stops.map((c, i) => (
                  <Stop key={i} offset={look.stops.length === 1 ? 0 : i / (look.stops.length - 1)} stopColor={c} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={W} height={H} fill={`url(#${gid})`} />
          </>
        ) : (
          <>
            <Rect x={0} y={0} width={W} height={H} fill={look.bg} />
            {bannerShapes(look)}
          </>
        )}
      </Svg>
    </View>
  );
}

/**
 * The initials avatar inside an optional frame ring. The box is always `size` wide, so a frame
 * never shifts the layout: with a frame the avatar inside gets a little smaller.
 */
export function FramedAvatar({ name, size, frame }: { name: string; size: number; frame?: FrameLook }) {
  const gid = `f${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  if (!frame) return <Avatar name={name} size={size} />;
  const ring = Math.max(3, Math.round(size * 0.075));
  const gap = Math.max(2, Math.round(size * 0.03));
  const inner = size - 2 * (ring + gap);
  const r = (size - ring) / 2;
  const c = size / 2;
  const [c1, c2] = [frame.colors[0], frame.colors[1] ?? frame.colors[0]];
  const circumference = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        {frame.style === 'gradient' && (
          <Defs>
            <LinearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              {frame.colors.map((col, i) => (
                <Stop key={i} offset={i / Math.max(1, frame.colors.length - 1)} stopColor={col} />
              ))}
            </LinearGradient>
          </Defs>
        )}
        {frame.style === 'double' ? (
          <>
            <Circle cx={c} cy={c} r={r} stroke={c1} strokeWidth={ring * 0.6} fill="none" />
            <Circle cx={c} cy={c} r={r - ring * 0.75} stroke={c2} strokeWidth={ring * 0.35} fill="none" />
          </>
        ) : (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={frame.style === 'gradient' ? `url(#${gid})` : c1}
            strokeWidth={ring}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={frame.style === 'dashed' ? [circumference / 24, circumference / 48] : undefined}
          />
        )}
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Avatar name={name} size={inner} />
      </View>
    </View>
  );
}

/** A tiny Toll screen in the theme's colors (shop tiles and previews). */
export function ThemeSwatch({ look, size }: { look: ThemeLook; size: number }) {
  const h = Math.round(size * 1.3);
  return (
    <View
      style={[styles.swatch, { width: size, height: h, backgroundColor: look.bg, borderColor: look.edge }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={{ width: size * 0.56, height: size * 0.56, borderRadius: size, backgroundColor: look.spot, borderWidth: 2, borderColor: look.edge }} />
      <View style={[styles.bar, { backgroundColor: colors.brain, width: size * 0.7 }]} />
      <View style={[styles.bar, { backgroundColor: colors.muscle, width: size * 0.7 }]} />
    </View>
  );
}

const SLOT_ICON: Record<OutfitSlot, keyof typeof Ionicons.glyphMap> = { head: 'happy', face: 'glasses', neck: 'ribbon' };

/** A panda outfit on its own: its image, or a tinted placeholder until the art is in. */
export function OutfitArt({ item, size }: { item: OutfitItem; size: number }) {
  const img = outfitImage(item.id);
  if (img) return <Image source={img.src} style={{ width: size, height: size }} contentFit="contain" accessibilityIgnoresInvertColors />;
  return (
    <View style={[styles.center, { width: size, height: size, borderRadius: size / 2, backgroundColor: item.tint + '22' }]}>
      <Ionicons name={SLOT_ICON[item.kind]} size={size * 0.5} color={item.tint} />
    </View>
  );
}

/** Any shop item's art: a tile-sized or big preview. */
export function ItemArt({ item, name, size }: { item: ShopItem; name: string; size: 'tile' | 'big' }) {
  const big = size === 'big';
  if (item.kind === 'banner') return <BannerArt look={item.look} style={{ height: big ? 120 : 64, width: '100%' }} />;
  if (item.kind === 'frame') return <FramedAvatar name={name || 'You'} size={big ? 112 : 64} frame={item.look} />;
  if (item.kind === 'theme') return <ThemeSwatch look={item.look} size={big ? 96 : 50} />;
  return <OutfitArt item={item} size={big ? 112 : 68} />;
}

const styles = StyleSheet.create({
  banner: { overflow: 'hidden', borderRadius: radius.md, backgroundColor: colors.primarySoft },
  center: { alignItems: 'center', justifyContent: 'center' },
  swatch: { borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 4 },
  bar: { height: 6, borderRadius: radius.full },
});
