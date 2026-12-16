import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop, G, Path, Text as SvgText } from 'react-native-svg';
import { COLORS } from '../theme';

/**
 * Exact ambient silk-mesh backdrop matching the reference mockup:
 * - Warm scarlet-crimson glow radiating from top-center/top-left
 * - Deep velvety plum mid-tone transition
 * - Cool slate-blue diagonal reflection along the upper-right / mid-right behind the right tiles
 * - Smooth fade into pure matte obsidian at the bottom
 */
export function AuroraBackground({ intensity = 1 }: { intensity?: number }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="xMidYMin slice" viewBox="0 0 400 860">
        <Defs>
          {/* Bright scarlet-coral crown at very top-center/left */}
          <RadialGradient id="scarletCrown" cx="38%" cy="2%" rx="68%" ry="28%" fx="42%" fy="0%">
            <Stop offset="0%" stopColor="#CC3B42" stopOpacity={0.94 * intensity} />
            <Stop offset="32%" stopColor="#942031" stopOpacity={0.78 * intensity} />
            <Stop offset="62%" stopColor="#461020" stopOpacity={0.44 * intensity} />
            <Stop offset="100%" stopColor="#07080D" stopOpacity="0" />
          </RadialGradient>

          {/* Warm burgundy wash extending top-left */}
          <RadialGradient id="burgundyLeft" cx="10%" cy="14%" rx="58%" ry="26%">
            <Stop offset="0%" stopColor="#9E2B37" stopOpacity={0.65 * intensity} />
            <Stop offset="50%" stopColor="#3B0F1E" stopOpacity={0.32 * intensity} />
            <Stop offset="100%" stopColor="#07080D" stopOpacity="0" />
          </RadialGradient>

          {/* Subtle cool slate-blue specular sweep on mid-right (lights up Received/More & USD) */}
          <RadialGradient id="steelSweep" cx="92%" cy="38%" rx="62%" ry="28%" fx="96%" fy="34%">
            <Stop offset="0%" stopColor="#33486B" stopOpacity={0.62 * intensity} />
            <Stop offset="45%" stopColor="#1D2940" stopOpacity={0.38 * intensity} />
            <Stop offset="80%" stopColor="#0E1320" stopOpacity={0.14 * intensity} />
            <Stop offset="100%" stopColor="#07080D" stopOpacity="0" />
          </RadialGradient>

          {/* Deep crimson right-top kiss */}
          <RadialGradient id="crimsonRightTop" cx="92%" cy="6%" rx="44%" ry="20%">
            <Stop offset="0%" stopColor="#8A1E32" stopOpacity={0.62 * intensity} />
            <Stop offset="65%" stopColor="#260C1A" stopOpacity={0.22 * intensity} />
            <Stop offset="100%" stopColor="#07080D" stopOpacity="0" />
          </RadialGradient>

          {/* Deep bottom vignette into pure matte obsidian */}
          <LinearGradient id="obsidianBase" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#06070B" stopOpacity="0" />
            <Stop offset="58%" stopColor="#06070B" stopOpacity="0.15" />
            <Stop offset="76%" stopColor="#06070B" stopOpacity="0.88" />
            <Stop offset="100%" stopColor="#050609" stopOpacity="1" />
          </LinearGradient>
        </Defs>

        <Rect x="0" y="0" width="400" height="860" fill={COLORS.bg} />
        <Rect x="0" y="0" width="400" height="520" fill="url(#burgundyLeft)" />
        <Rect x="0" y="0" width="400" height="480" fill="url(#scarletCrown)" />
        <Rect x="0" y="0" width="400" height="360" fill="url(#crimsonRightTop)" />
        <Rect x="0" y="120" width="400" height="520" fill="url(#steelSweep)" />
        <Rect x="0" y="340" width="400" height="520" fill="url(#obsidianBase)" />
      </Svg>
    </View>
  );
}

/**
 * Tiny sleek card thumbnail icon displayed next to "Available balance" (matching the reference mockup).
 */
export function MiniCardBadge() {
  return (
    <Svg width={22} height={15} viewBox="0 0 22 15">
      <Defs>
        <LinearGradient id="miniCardGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#C88B6E" />
          <Stop offset="55%" stopColor="#6E3B3E" />
          <Stop offset="100%" stopColor="#262030" />
        </LinearGradient>
      </Defs>
      <Rect x="0.5" y="0.5" width="21" height="14" rx="3" fill="url(#miniCardGrad)" stroke="rgba(255,255,255,0.28)" strokeWidth="0.7" />
      <Rect x="3.5" y="4" width="4.5" height="3" rx="0.8" fill="rgba(255,255,255,0.75)" />
      <Rect x="14" y="9.5" width="5" height="2" rx="1" fill="rgba(255,255,255,0.45)" />
    </Svg>
  );
}

/**
 * Glossy 3D fanned matte-black payment cards hero matching the left onboarding mockup.
 */
export function HeroCardsGraphic() {
  return (
    <View style={styles.cardsWrap}>
      <Svg width={310} height={275} viewBox="0 0 310 275">
        <Defs>
          <LinearGradient id="c1Fill" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#2B2C3B" />
            <Stop offset="45%" stopColor="#141520" />
            <Stop offset="100%" stopColor="#090A0F" />
          </LinearGradient>
          <LinearGradient id="c2Fill" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#4A3548" />
            <Stop offset="28%" stopColor="#212232" />
            <Stop offset="70%" stopColor="#12131D" />
            <Stop offset="100%" stopColor="#090A10" />
          </LinearGradient>
          <LinearGradient id="c3Fill" x1="0.1" y1="0" x2="0.9" y2="1">
            <Stop offset="0%" stopColor="#523E4F" />
            <Stop offset="25%" stopColor="#242536" />
            <Stop offset="65%" stopColor="#141621" />
            <Stop offset="100%" stopColor="#0D0F18" />
          </LinearGradient>
          <LinearGradient id="cardEdge" x1="0" y1="0" x2="0.8" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
            <Stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.14" />
            <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
          </LinearGradient>
          <LinearGradient id="emvChip" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#F1F3F9" />
            <Stop offset="50%" stopColor="#B8C0D2" />
            <Stop offset="100%" stopColor="#7C8396" />
          </LinearGradient>
        </Defs>

        {/* Bottom-left tilted card */}
        <G transform="translate(26, 108) rotate(-29)">
          <Rect x="0" y="0" width="114" height="156" rx="14" fill="url(#c1Fill)" stroke="url(#cardEdge)" strokeWidth="1" />
          <Path d="M48 118 L59 134 L73 98" stroke="#D9323F" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </G>

        {/* Center card */}
        <G transform="translate(76, 62) rotate(-13)">
          <Rect x="0" y="0" width="122" height="168" rx="15" fill="url(#c2Fill)" stroke="url(#cardEdge)" strokeWidth="1.1" />
          <SvgText x="46" y="34" fill="#FFFFFF" fontSize="14" fontWeight="800" letterSpacing="1.2">FAWRAN</SvgText>
          <SvgText x="18" y="68" fill="rgba(255,255,255,0.68)" fontSize="7.5" fontWeight="600" letterSpacing="0.8">EGYPT PAY</SvgText>
          <SvgText x="18" y="84" fill="rgba(255,255,255,0.45)" fontSize="8" letterSpacing="1.1">4600 1234 5678</SvgText>
          <SvgText x="18" y="108" fill="rgba(255,255,255,0.38)" fontSize="7">000</SvgText>
          <SvgText x="18" y="128" fill="rgba(255,255,255,0.38)" fontSize="7">12/29</SvgText>
        </G>

        {/* Front right floating metallic chip card */}
        <G transform="translate(166, 22) rotate(16)">
          <Rect x="0" y="0" width="122" height="168" rx="15" fill="url(#c3Fill)" stroke="url(#cardEdge)" strokeWidth="1.2" />
          <Rect x="72" y="20" width="26" height="20" rx="4.5" fill="url(#emvChip)" />
          <Path d="M72 27 H98 M72 33 H98 M85 20 V40" stroke="rgba(12,14,20,0.45)" strokeWidth="0.9" />
          <Path d="M22 126 L35 142 L52 106" stroke="#E03846" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  cardsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
});
