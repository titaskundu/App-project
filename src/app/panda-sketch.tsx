import { ScrollView, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { AppText } from '@/components/ui/AppText';
import { colors, space } from '@/theme/tokens';

/**
 * TEMPORARY sketch (Phase 6c planning): the code-drawn 2D panda, to agree on the look on the phone.
 * Generated from the computer-side sketch; not wired into the app. Delete once the real component exists.
 */
const BODY = "<defs><clipPath id=\"tail-k\"><path d=\"M232,452 C150,474 66,430 64,346 C62,296 84,258 118,248 C146,240 166,262 152,288 C136,318 134,360 152,388 C172,414 206,420 232,404 Z\"/></clipPath></defs> <ellipse cx=\"256\" cy=\"486\" rx=\"112\" ry=\"14\" fill=\"#1F2340\" opacity=\"0.08\"/> <path d=\"M232,452 C150,474 66,430 64,346 C62,296 84,258 118,248 C146,240 166,262 152,288 C136,318 134,360 152,388 C172,414 206,420 232,404 Z\" fill=\"#E0773A\"/> <g clip-path=\"url(#tail-k)\"><path d=\"M188.6,367.7 L170.8,365.1 L150.3,503.6 L168.1,506.2 Z\" fill=\"#FFF1E0\"/><path d=\"M174.8,368 L161.7,355.6 L65.2,456.9 L78.2,469.4 Z\" fill=\"#FFF1E0\"/><path d=\"M165.9,361.9 L163,344.1 L24.8,366.4 L27.6,384.1 Z\" fill=\"#FFF1E0\"/><path d=\"M163.1,333.5 L169.6,316.7 L39.2,265.8 L32.7,282.6 Z\" fill=\"#FFF1E0\"/></g> <path d=\"M232,452 C150,474 66,430 64,346 C62,296 84,258 118,248 C146,240 166,262 152,288 C136,318 134,360 152,388 C172,414 206,420 232,404 Z\" fill=\"none\" stroke=\"#4A2214\" stroke-width=\"6\" stroke-linejoin=\"round\"/> <path d=\"M204,410 L248,410 L248,462 Q248,476 234,476 L218,476 Q204,476 204,462 Z\" fill=\"#6B3622\" stroke=\"#4A2214\" stroke-width=\"6\" stroke-linejoin=\"round\"/> <path d=\"M308,410 L264,410 L264,462 Q264,476 278,476 L294,476 Q308,476 308,462 Z\" fill=\"#6B3622\" stroke=\"#4A2214\" stroke-width=\"6\" stroke-linejoin=\"round\"/> <ellipse cx=\"256\" cy=\"372\" rx=\"84\" ry=\"84\" fill=\"#E0773A\" stroke=\"#4A2214\" stroke-width=\"6\" stroke-linejoin=\"round\"/> <ellipse cx=\"256\" cy=\"388\" rx=\"54\" ry=\"64\" fill=\"#6B3622\"/> <path d=\"M196,318 Q172,346 178,378\" stroke=\"#4A2214\" stroke-width=\"46\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M196,318 Q172,346 178,378\" stroke=\"#6B3622\" stroke-width=\"34\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M316,318 Q340,346 334,378\" stroke=\"#4A2214\" stroke-width=\"46\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M316,318 Q340,346 334,378\" stroke=\"#6B3622\" stroke-width=\"34\" stroke-linecap=\"round\" fill=\"none\"/> <g transform=\"rotate(-14 200 140)\"><path d=\"M150,166 Q150,86 164,70 Q175,60 188,72 Q222,100 242,116 Z\" fill=\"#FFF1E0\" stroke=\"#4A2214\" stroke-width=\"6\" stroke-linejoin=\"round\"/><path d=\"M168,148 Q168,102 175,90 Q181,84 188,92 Q210,110 224,122 Z\" fill=\"#6B3622\"/></g> <g transform=\"rotate(14 312 140)\"><path d=\"M362,166 Q362,86 348,70 Q337,60 324,72 Q290,100 270,116 Z\" fill=\"#FFF1E0\" stroke=\"#4A2214\" stroke-width=\"6\" stroke-linejoin=\"round\"/><path d=\"M344,148 Q344,102 337,90 Q331,84 324,92 Q302,110 288,122 Z\" fill=\"#6B3622\"/></g> <path d=\"M256,106 C326,106 372,148 374,200 C375,222 372,236 380,248 L394,256 L378,262 L390,272 L372,277 C358,291 330,301 300,305 C276,308 236,308 212,305 C182,301 154,291 140,277 L122,272 L134,262 L118,256 L132,248 C140,236 137,222 138,200 C140,148 186,106 256,106 Z\" fill=\"#E0773A\"/> <path d=\"M152,232 C174,222 206,230 216,254 C224,276 212,296 198,304 C178,300 154,291 140,277 L122,272 L134,262 L118,256 L132,248 C138,240 144,235 152,232 Z\" fill=\"#FFF1E0\"/><path d=\"M360,232 C338,222 306,230 296,254 C288,276 300,296 314,304 C334,300 358,291 372,277 L390,272 L378,262 L394,256 L380,248 C374,240 368,235 360,232 Z\" fill=\"#FFF1E0\"/> <ellipse cx=\"256\" cy=\"258\" rx=\"41\" ry=\"36\" fill=\"#FFF1E0\"/> <ellipse cx=\"208\" cy=\"160\" rx=\"20\" ry=\"10\" fill=\"#FFF1E0\" transform=\"rotate(-14 208 160)\"/> <ellipse cx=\"304\" cy=\"160\" rx=\"20\" ry=\"10\" fill=\"#FFF1E0\" transform=\"rotate(14 304 160)\"/> <path d=\"M256,106 C326,106 372,148 374,200 C375,222 372,236 380,248 L394,256 L378,262 L390,272 L372,277 C358,291 330,301 300,305 C276,308 236,308 212,305 C182,301 154,291 140,277 L122,272 L134,262 L118,256 L132,248 C140,236 137,222 138,200 C140,148 186,106 256,106 Z\" fill=\"none\" stroke=\"#4A2214\" stroke-width=\"6\" stroke-linejoin=\"round\"/> <circle cx=\"210\" cy=\"210\" r=\"27\" fill=\"#2E1A12\"/> <circle cx=\"210\" cy=\"212\" r=\"21\" fill=\"#7A4528\"/> <circle cx=\"210\" cy=\"213\" r=\"13\" fill=\"#2E1A12\"/> <circle cx=\"201\" cy=\"200\" r=\"8.5\" fill=\"#fff\"/> <circle cx=\"219\" cy=\"221\" r=\"4\" fill=\"#fff\"/> <circle cx=\"302\" cy=\"210\" r=\"27\" fill=\"#2E1A12\"/> <circle cx=\"302\" cy=\"212\" r=\"21\" fill=\"#7A4528\"/> <circle cx=\"302\" cy=\"213\" r=\"13\" fill=\"#2E1A12\"/> <circle cx=\"293\" cy=\"200\" r=\"8.5\" fill=\"#fff\"/> <circle cx=\"311\" cy=\"221\" r=\"4\" fill=\"#fff\"/> <path d=\"M241,237 Q256,228 271,237 Q267,250 256,252 Q245,250 241,237 Z\" fill=\"#2E1A12\"/> <ellipse cx=\"250\" cy=\"237\" rx=\"4\" ry=\"2.5\" fill=\"#fff\" opacity=\"0.55\"/> <path d=\"M238,266 Q256,296 274,266 Z\" fill=\"#8E3324\"/> <ellipse cx=\"256\" cy=\"283\" rx=\"10\" ry=\"6\" fill=\"#F08A7E\"/> <path d=\"M256,252 L256,262 M236,262 Q246,272 256,262 Q266,272 276,262\" stroke=\"#2E1A12\" stroke-width=\"3.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/>";

function Panda({ size, viewBox = '0 0 512 512' }: { size: number; viewBox?: string }) {
  return <SvgXml xml={`<svg viewBox="${viewBox}">${BODY}</svg>`} width={size} height={size} />;
}

const FACE = '128 66 256 256';

export default function PandaSketchScreen() {
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <AppText variant="title">Panda sketch</AppText>
      <Panda size={320} />
      <View style={styles.row}>
        <View style={[styles.tile, { backgroundColor: colors.primarySoft }]}>
          <Panda size={168} />
        </View>
        <View style={styles.faces}>
          <View style={styles.badge}>
            <Panda size={56} viewBox={FACE} />
          </View>
          <View style={[styles.badge, { backgroundColor: colors.brainSoft }]}>
            <Panda size={56} viewBox={FACE} />
          </View>
        </View>
      </View>
      <View style={styles.bigFace}>
        <Panda size={220} viewBox={FACE} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, gap: space.lg, alignItems: 'center', paddingTop: 60 },
  row: { flexDirection: 'row', gap: space.lg, alignItems: 'center' },
  tile: { borderRadius: 24, padding: space.sm },
  faces: { gap: space.md },
  badge: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden', backgroundColor: colors.surface },
  bigFace: { width: 220, height: 220, borderRadius: 110, overflow: 'hidden', backgroundColor: colors.surface },
});
