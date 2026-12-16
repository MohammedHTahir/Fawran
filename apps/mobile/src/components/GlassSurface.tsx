import React, { useState } from 'react';
import { LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export type GlassVariant = 'tileTL' | 'tileTR' | 'tileBL' | 'tileBR' | 'pill' | 'appleBtn' | 'keypadKey' | 'dockActive' | 'card';

const PRESETS: Record<
  GlassVariant,
  {
    fillStart: string;
    fillStartOpacity: number;
    fillEnd: string;
    fillEndOpacity: number;
    rimTop: string;
    rimTopOpacity: number;
    rimBottom: string;
    rimBottomOpacity: number;
    horizontal?: boolean;
  }
> = {
  // Top-left Send tile: smoky dark plum-charcoal melting down
  tileTL: {
    fillStart: '#2C2434',
    fillStartOpacity: 0.44,
    fillEnd: '#101119',
    fillEndOpacity: 0.34,
    rimTop: '#FFFFFF',
    rimTopOpacity: 0.13,
    rimBottom: '#FFFFFF',
    rimBottomOpacity: 0.015,
  },
  // Top-right Received tile: catches the cool slate-blue aurora sheen
  tileTR: {
    fillStart: '#3B4D6B',
    fillStartOpacity: 0.42,
    fillEnd: '#141926',
    fillEndOpacity: 0.36,
    rimTop: '#DCE8FF',
    rimTopOpacity: 0.15,
    rimBottom: '#FFFFFF',
    rimBottomOpacity: 0.02,
  },
  // Bottom-left Swap / Add tile: deep obsidian smoke fading gently
  tileBL: {
    fillStart: '#232533',
    fillStartOpacity: 0.40,
    fillEnd: '#0D0E14',
    fillEndOpacity: 0.28,
    rimTop: '#FFFFFF',
    rimTopOpacity: 0.10,
    rimBottom: '#FFFFFF',
    rimBottomOpacity: 0.01,
  },
  // Bottom-right More tile: subtle cool steel-blue top sheen fading down
  tileBR: {
    fillStart: '#2D3A52',
    fillStartOpacity: 0.42,
    fillEnd: '#0F111A',
    fillEndOpacity: 0.30,
    rimTop: '#D2E2FF',
    rimTopOpacity: 0.13,
    rimBottom: '#FFFFFF',
    rimBottomOpacity: 0.015,
  },
  // Ruby-lit frosted top-bar pill / icon button
  pill: {
    fillStart: '#FFFFFF',
    fillStartOpacity: 0.14,
    fillEnd: '#FFFFFF',
    fillEndOpacity: 0.06,
    rimTop: '#FFFFFF',
    rimTopOpacity: 0.22,
    rimBottom: '#FFFFFF',
    rimBottomOpacity: 0.04,
  },
  // Secondary "Continue with Apple" crimson-left -> indigo-right glass pill
  appleBtn: {
    fillStart: '#631D2D',
    fillStartOpacity: 0.46,
    fillEnd: '#1F2C52',
    fillEndOpacity: 0.56,
    rimTop: '#FFFFFF',
    rimTopOpacity: 0.18,
    rimBottom: '#FFFFFF',
    rimBottomOpacity: 0.05,
    horizontal: true,
  },
  // Razor-thin faded oval key on Send Money keypad
  keypadKey: {
    fillStart: '#FFFFFF',
    fillStartOpacity: 0.032,
    fillEnd: '#FFFFFF',
    fillEndOpacity: 0.008,
    rimTop: '#FFFFFF',
    rimTopOpacity: 0.12,
    rimBottom: '#FFFFFF',
    rimBottomOpacity: 0.025,
  },
  // Active tab dome inside floating dock (glowing rim along bottom arc)
  dockActive: {
    fillStart: '#FFFFFF',
    fillStartOpacity: 0.04,
    fillEnd: '#FFFFFF',
    fillEndOpacity: 0.13,
    rimTop: '#FFFFFF',
    rimTopOpacity: 0.05,
    rimBottom: '#FFFFFF',
    rimBottomOpacity: 0.28,
  },
  // General subtle glass card
  card: {
    fillStart: '#262837',
    fillStartOpacity: 0.44,
    fillEnd: '#101118',
    fillEndOpacity: 0.38,
    rimTop: '#FFFFFF',
    rimTopOpacity: 0.12,
    rimBottom: '#FFFFFF',
    rimBottomOpacity: 0.02,
  },
};

interface GlassSurfaceProps {
  variant: GlassVariant;
  radius: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Renders a smooth gradient translucent glass surface with a true fading hairline rim stroke
 * (no flat 1px CSS borders). Matches the silky luxury glass surfaces in the reference design.
 */
export function GlassSurface({ variant, radius, style, children }: GlassSurfaceProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const p = PRESETS[variant];

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.abs(width - size.w) > 1 || Math.abs(height - size.h) > 1) {
      setSize({ w: width, h: height });
    }
  };

  return (
    <View onLayout={onLayout} style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
      {size.w > 0 && size.h > 0 && (
        <Svg
          pointerEvents="none"
          width={size.w}
          height={size.h}
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient
              id={`f_${variant}`}
              x1="0"
              y1="0"
              x2={p.horizontal ? '1' : '0.15'}
              y2={p.horizontal ? '0' : '1'}
            >
              <Stop offset="0%" stopColor={p.fillStart} stopOpacity={p.fillStartOpacity} />
              <Stop offset="100%" stopColor={p.fillEnd} stopOpacity={p.fillEndOpacity} />
            </LinearGradient>
            <LinearGradient id={`r_${variant}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={p.rimTop} stopOpacity={p.rimTopOpacity} />
              <Stop offset="55%" stopColor={p.rimTop} stopOpacity={(p.rimTopOpacity + p.rimBottomOpacity) * 0.35} />
              <Stop offset="100%" stopColor={p.rimBottom} stopOpacity={p.rimBottomOpacity} />
            </LinearGradient>
          </Defs>
          <Rect
            x={0.5}
            y={0.5}
            width={Math.max(0, size.w - 1)}
            height={Math.max(0, size.h - 1)}
            rx={radius}
            ry={radius}
            fill={`url(#f_${variant})`}
            stroke={`url(#r_${variant})`}
            strokeWidth={1}
          />
        </Svg>
      )}
      {children}
    </View>
  );
}
