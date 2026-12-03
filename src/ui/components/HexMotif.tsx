import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme, type ColorToken } from '../theme';

export interface HexMotifProps {
  /** Hexagon circumradius in points. */
  cell?: number;
  color?: ColorToken;
  /** Peak stroke opacity; the pattern fades out quickly from right to left, keeping text on the left clear. */
  opacity?: number;
  style?: StyleProp<ViewStyle>;
}

function hexPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let k = 0; k < 6; k += 1) {
    const angle = (Math.PI / 180) * (60 * k - 30);
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)} ${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

/**
 * Purely decorative hexagon lattice for headers; absolutely fills its parent and draws at the
 * parent's measured size, so the cells keep their size on any height or width. Hidden from accessibility.
 */
export function HexMotif({ cell = 24, color = 'primary', opacity = 0.35, style }: HexMotifProps) {
  const { colors } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const w = Math.sqrt(3) * cell;
  const rowStep = cell * 1.5;
  const hexes: { d: string; o: number; key: string }[] = [];
  for (let j = 0; size.width > 0 && j * rowStep < size.height + cell; j += 1) {
    for (let i = 0; i * w < size.width + w; i += 1) {
      const cx = i * w + (j % 2) * (w / 2);
      const fade = Math.max(0, Math.min(1, cx / size.width));
      const o = opacity * fade ** 3;
      if (o >= 0.02) hexes.push({ d: hexPath(cx, j * rowStep, cell - 1.5), o, key: `${i}:${j}` });
    }
  }
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
      }}
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]}
    >
      <Svg width={size.width} height={size.height}>
        {hexes.map((h) => (
          <Path
            key={h.key}
            d={h.d}
            fill="none"
            stroke={colors[color]}
            strokeWidth={1.5}
            strokeOpacity={h.o}
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    </View>
  );
}
