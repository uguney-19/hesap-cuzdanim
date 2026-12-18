import { useId, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, {
  FadeIn,
  useReducedMotion,
  ZoomIn,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { AppText } from "@/components/ui";
import { alpha, Colors, Fonts } from "@/constants/theme";

/** Web'de SVG kimlikleri sayfa geneli; aynı ekrandaki iki grafik birbirinin degradesini almasın. */
const useSvgId = () => "g" + useId().replace(/[^a-zA-Z0-9]/g, "");

/** Yumuşak eğri: noktalar arası kübik Bezier, uçlar taşmasın diye dikey kontrol noktaları aynı yükseklikte. */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const mx = (a.x + b.x) / 2;
    d += ` C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`;
  }
  return d;
}

/**
 * Alanı altın degradeyle dolan çizgi grafik (net durumun aylara göre seyri). Son noktada parlayan bir nokta.
 * Genişlik kapsayıcıdan ölçülür.
 */
export function AreaLine({
  values,
  labels,
  height = 86,
  color = Colors.accent,
}: {
  values: number[];
  labels?: string[];
  height?: number;
  color?: string;
}) {
  const [w, setW] = useState(0);
  const reduced = useReducedMotion();
  const uid = useSvgId();
  const onLayout = (e: LayoutChangeEvent) =>
    setW(Math.round(e.nativeEvent.layout.width));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pad = 8;
  const pts = values.map((v, i) => ({
    x:
      values.length === 1
        ? w / 2
        : pad + (i * (w - pad * 2)) / (values.length - 1),
    y: pad + (1 - (v - min) / span) * (height - pad * 2),
  }));
  const line = smoothPath(pts);
  const last = pts[pts.length - 1];
  return (
    <View
      onLayout={onLayout}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {w > 0 && (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(900)}>
          <Svg width={w} height={height}>
            <Defs>
              <LinearGradient id={`${uid}a`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.35} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path
              d={`${line} L${last.x},${height} L${pts[0].x},${height} Z`}
              fill={`url(#${uid}a)`}
            />
            <Path
              d={line}
              stroke={color}
              strokeWidth={2.2}
              fill="none"
              strokeLinecap="round"
            />
            <Circle cx={last.x} cy={last.y} r={9} fill={color} opacity={0.18} />
            <Circle
              cx={last.x}
              cy={last.y}
              r={4}
              fill={color}
              stroke={Colors.background}
              strokeWidth={2}
            />
          </Svg>
        </Animated.View>
      )}
      {labels && (
        <View style={styles.labels}>
          {labels.map((l, i) => (
            <AppText
              key={i}
              style={[
                styles.label,
                i === labels.length - 1 && { color: Colors.text },
              ]}
            >
              {l}
            </AppText>
          ))}
        </View>
      )}
    </View>
  );
}

export type Slice = { key: string; value: number; color: string };

/** Halka grafik; dilimler arasında ince boşluk. Ortası `children` ile doldurulur. */
export function Donut({
  slices,
  size = 132,
  thickness = 14,
  children,
}: {
  slices: Slice[];
  size?: number;
  thickness?: number;
  children?: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const gap = slices.length > 1 ? 3 : 0;
  // Her dilimin başladığı nokta: öncekilerin toplam uzunluğu.
  const starts = slices.map((_, i) =>
    slices.slice(0, i).reduce((a, x) => a + (x.value / total) * c, 0),
  );
  return (
    <Animated.View
      entering={
        reduced ? undefined : ZoomIn.duration(600).springify().damping(16)
      }
      style={{ width: size, height: size }}
    >
      {/* Saat 12'den başlasın: SVG'yi değil kapsayıcıyı döndür (web'de `origin` desteklenmiyor). */}
      <View style={{ transform: [{ rotate: "-90deg" }] }}>
        <Svg width={size} height={size}>
          <G>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={Colors.surface2}
              strokeWidth={thickness}
              fill="none"
            />
            {slices.map((s, i) => {
              const len = (s.value / total) * c;
              const dash = Math.max(0.01, len - gap);
              return (
                <Circle
                  key={s.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={thickness}
                  fill="none"
                  strokeDasharray={`${dash} ${c - dash}`}
                  strokeDashoffset={-starts[i]}
                  strokeLinecap="butt"
                />
              );
            })}
          </G>
        </Svg>
      </View>
      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </Animated.View>
  );
}

/**
 * Sütun grafik: her sütun yukarıdan aşağı degrade; vurgulanan sütun tam renk, ötekiler soluk.
 * `labels` altta tek harf/kısa ad.
 */
export function Bars({
  values,
  labels,
  highlight,
  height = 120,
  color = Colors.accent,
}: {
  values: number[];
  labels: string[];
  highlight?: number;
  height?: number;
  color?: string;
}) {
  const reduced = useReducedMotion();
  const uid = useSvgId();
  const max = Math.max(1, ...values);
  return (
    <View
      style={styles.bars}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      {values.map((v, i) => {
        const h = Math.max(3, (v / max) * height);
        const on = highlight === undefined || highlight === i;
        return (
          <View key={i} style={styles.barCol}>
            <View style={{ height, justifyContent: "flex-end" }}>
              <Animated.View
                entering={
                  reduced ? undefined : FadeIn.delay(i * 40).duration(500)
                }
                style={{ height: h, borderRadius: 6, overflow: "hidden" }}
              >
                <Svg width="100%" height={h}>
                  <Defs>
                    <LinearGradient
                      id={`${uid}b${i}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <Stop
                        offset="0"
                        stopColor={color}
                        stopOpacity={on ? 1 : 0.35}
                      />
                      <Stop
                        offset="1"
                        stopColor={color}
                        stopOpacity={on ? 0.45 : 0.12}
                      />
                    </LinearGradient>
                  </Defs>
                  <Rect
                    x="0"
                    y="0"
                    width="100%"
                    height={h}
                    fill={`url(#${uid}b${i})`}
                  />
                </Svg>
              </Animated.View>
            </View>
            <AppText
              style={[
                styles.barLabel,
                on &&
                  highlight !== undefined && {
                    color: Colors.text,
                    fontFamily: Fonts.bold,
                  },
              ]}
            >
              {labels[i]}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

/** Kartın arkasında yumuşak ışık lekesi (radyal degrade). Kapsayıcının `overflow: 'hidden'` olması gerekir. */
export function Glow({
  color = Colors.accent,
  x = "85%",
  y = "0%",
  r = "70%",
  opacity = 0.22,
}: {
  color?: string;
  x?: string;
  y?: string;
  r?: string;
  opacity?: number;
}) {
  const uid = useSvgId();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient
            id={uid}
            cx={x}
            cy={y}
            r={r}
            fx={x}
            fy={y}
            gradientUnits="objectBoundingBox"
          >
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${uid})`} />
      </Svg>
    </View>
  );
}

/** Tam yüzey doğrusal degrade (yıl özeti sayfaları, banka kartları). */
export function Gradient({
  from,
  to,
  angle = "diag",
}: {
  from: string;
  to: string;
  angle?: "diag" | "down";
}) {
  const id = useSvgId();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient
            id={id}
            x1="0"
            y1="0"
            x2={angle === "diag" ? "1" : "0"}
            y2="1"
          >
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** İnce yatay oran çubuğu (gelir/gider, kart limiti). */
export function SplitBar({
  parts,
  height = 6,
}: {
  parts: { value: number; color: string }[];
  height?: number;
}) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <View style={[styles.split, { height, borderRadius: height / 2 }]}>
      {parts.map((p, i) => (
        <View
          key={i}
          style={{
            flex: p.value / total,
            backgroundColor: p.color,
            marginLeft: i > 0 ? 2 : 0,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  labels: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 2,
    marginTop: 6,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
    color: Colors.textSecondary,
    fontFamily: Fonts.semibold,
  },
  center: { alignItems: "center", justifyContent: "center" },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  barCol: { flex: 1, alignItems: "stretch", gap: 6 },
  barLabel: {
    fontSize: 10,
    lineHeight: 13,
    textAlign: "center",
    color: Colors.textSecondary,
  },
  split: {
    flexDirection: "row",
    overflow: "hidden",
    backgroundColor: alpha(Colors.line, 0.6),
  },
});
