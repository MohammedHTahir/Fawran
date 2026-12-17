import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MarketCode } from '../api';
import { HeroCardsGraphic } from '../components/AuroraBackground';
import { GlassSurface } from '../components/GlassSurface';
import { FawranMark, IconChevronDown } from '../components/Icons';
import { Copy, Lang, MARKETS } from '../i18n';
import { COLORS } from '../theme';

interface LoginScreenProps {
  lang: Lang;
  w: Copy;
  rtl: boolean;
  authMode: 'email' | 'phone';
  privyAvailable: boolean;
  email: string;
  countryCode: MarketCode;
  phone: string;
  otp: string;
  otpSent: boolean;
  busy: boolean;
  onSetAuthMode: (mode: 'email' | 'phone') => void;
  onChangeEmail: (v: string) => void;
  onSetLang: (lang: Lang) => void;
  onSelectMarket: (code: MarketCode) => void;
  onChangePhone: (v: string) => void;
  onChangeOtp: (v: string) => void;
  onSubmit: () => void;
  onResendOtp: () => void;
  onResetOtp: () => void;
}

export function LoginScreen(props: LoginScreenProps) {
  const { w, rtl, authMode, privyAvailable, email, countryCode, phone, otp, otpSent, busy } = props;
  const [cooldown, setCooldown] = useState(0);
  const [marketPicker, setMarketPicker] = useState(false);

  useEffect(() => {
    if (!otpSent) {
      setCooldown(0);
      return;
    }
    setCooldown(60);
    const id = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [otpSent]);

  const placeholder =
    countryCode === 'EG' ? '010 1111 2222'
    : countryCode === 'AE' || countryCode === 'SA' ? '050 000 0000'
    : countryCode === 'GB' ? '07123 456789'
    : '202 555 0123';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Minimal top brand mark + floating language switcher */}
        <View style={[styles.topRow, { flexDirection: rtl ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
          <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 7 }}>
            <FawranMark size={24} />
            <Text style={{ color: '#FFFFFF', fontSize: 17, fontWeight: '600', letterSpacing: -0.3 }}>Fawran</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => props.onSetLang(rtl ? 'en' : 'ar')}>
            <GlassSurface variant="pill" radius={18} style={styles.langPill}>
              <Text style={styles.langText}>{rtl ? 'EN' : 'العربية'}</Text>
            </GlassSurface>
          </Pressable>
        </View>

        {/* Hero 3D Matte Black Cards */}
        <HeroCardsGraphic />

        {/* Centered clean typography matching left mockup */}
        <View style={styles.copyBlock}>
          <Text style={styles.heroTitle}>{w.heroTitle}</Text>
          <Text style={styles.heroSub}>{w.heroSub}</Text>
        </View>

        {/* Bottom Glass Input + Dual Signature Pill Buttons */}
        <View style={styles.bottomStack}>
          {!otpSent ? (
            authMode === 'email' && privyAvailable ? (
              <GlassSurface variant="card" radius={27} style={styles.phoneBar}>
                <TextInput
                  value={email}
                  onChangeText={props.onChangeEmail}
                  placeholder={rtl ? 'البريد الإلكتروني (you@example.com)' : 'Enter your email (you@example.com)'}
                  placeholderTextColor="rgba(255,255,255,0.38)"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.phoneInput}
                />
              </GlassSurface>
            ) : (
              <GlassSurface variant="card" radius={27} style={styles.phoneBar}>
                <Pressable onPress={() => setMarketPicker(true)} style={styles.countryBtn}>
                  <Text style={styles.countryCode}>{countryCode}</Text>
                  <IconChevronDown size={12} color="rgba(255,255,255,0.65)" />
                </Pressable>
                <View style={styles.vDivider} />
                <TextInput
                  value={phone}
                  onChangeText={props.onChangePhone}
                  placeholder={placeholder}
                  placeholderTextColor="rgba(255,255,255,0.34)"
                  keyboardType="phone-pad"
                  autoCapitalize="none"
                  style={styles.phoneInput}
                />
              </GlassSurface>
            )
          ) : (
            <GlassSurface variant="card" radius={27} style={styles.otpBar}>
              <TextInput
                value={otp}
                onChangeText={props.onChangeOtp}
                placeholder="000000"
                placeholderTextColor="rgba(255,255,255,0.28)"
                keyboardType="numeric"
                maxLength={6}
                autoFocus
                style={styles.otpInput}
              />
            </GlassSurface>
          )}

          {/* Primary Pure-White Pill CTA */}
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={props.onSubmit}
            style={({ pressed }) => [styles.primaryPill, (pressed || busy) && { opacity: 0.88 }]}
          >
            {busy ? (
              <ActivityIndicator color={COLORS.bg} />
            ) : (
              <Text style={styles.primaryPillText}>
                {otpSent
                  ? w.verify
                  : authMode === 'email' && privyAvailable
                    ? rtl ? 'المتابعة بالبريد الإلكتروني' : 'Continue with Email'
                    : w.sendCode}
              </Text>
            )}
          </Pressable>

          {/* Secondary Crimson-to-Indigo Translucent Glass Pill */}
          {!otpSent ? (
            privyAvailable ? (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => props.onSetAuthMode(authMode === 'email' ? 'phone' : 'email')}
                style={({ pressed }) => [pressed && { opacity: 0.82 }]}
              >
                <GlassSurface variant="appleBtn" radius={27} style={styles.secondaryPill}>
                  <Text style={styles.secondaryPillText}>
                    {authMode === 'email'
                      ? rtl ? 'أو استخدم رقم الموبايل' : 'Use Phone Number Instead'
                      : rtl ? 'الدخول بالبريد الإلكتروني (محفظة عالمية)' : 'Continue with Email (Global USD)'}
                  </Text>
                </GlassSurface>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => {
                  props.onSelectMarket('EG');
                  props.onChangePhone('01011112222');
                }}
                style={({ pressed }) => [pressed && { opacity: 0.82 }]}
              >
                <GlassSurface variant="appleBtn" radius={27} style={styles.secondaryPill}>
                  <Text style={styles.secondaryPillText}>
                    {rtl ? 'تعبئة حساب التجربة السريع' : 'Quick Fill Demo Account'}
                  </Text>
                </GlassSurface>
              </Pressable>
            )
          ) : (
            <Pressable
              accessibilityRole="button"
              disabled={busy || cooldown > 0}
              onPress={() => {
                setCooldown(60);
                props.onResendOtp();
              }}
              style={({ pressed }) => [(pressed || cooldown > 0) && { opacity: 0.65 }]}
            >
              <GlassSurface variant="appleBtn" radius={27} style={styles.secondaryPill}>
                <Text style={styles.secondaryPillText}>
                  {cooldown > 0
                    ? rtl ? `إعادة إرسال الكود (${cooldown}ث)` : `Resend code in ${cooldown}s`
                    : rtl ? 'إعادة إرسال الكود' : 'Resend verification code'}
                </Text>
              </GlassSurface>
            </Pressable>
          )}

          {/* Subtle bottom footer link matching "Already have an account? Log in" */}
          {otpSent ? (
            <Pressable onPress={props.onResetOtp} style={styles.footerTouch}>
              <Text style={styles.footerMuted}>
                {rtl ? 'أدخلت رقمًا خاطئًا؟ ' : 'Wrong number? '}
                <Text style={styles.footerLink}>{rtl ? 'تغيير الرقم' : 'Change phone'}</Text>
              </Text>
            </Pressable>
          ) : (
            <Text style={styles.footerMuted}>
              {__DEV__ ? `${w.dev}  •  ` : ''}
              <Text style={styles.footerLink}>{w.app}</Text>
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Market Selector Modal */}
      <Modal visible={marketPicker} transparent animationType="fade" onRequestClose={() => setMarketPicker(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setMarketPicker(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>{rtl ? 'اختر الدولة' : 'Select Country'}</Text>
            {MARKETS.map((m) => {
              const active = countryCode === m.code;
              return (
                <Pressable
                  key={m.code}
                  onPress={() => {
                    props.onSelectMarket(m.code);
                    setMarketPicker(false);
                  }}
                  style={[styles.marketRow, active && styles.marketRowActive]}
                >
                  <Text style={styles.marketName}>{m.label} ({m.code})</Text>
                  <Text style={styles.marketCur}>{m.currency}</Text>
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 28,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  langPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  langText: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    fontWeight: '500',
  },
  copyBlock: {
    alignItems: 'center',
    paddingHorizontal: 8,
    marginBottom: 22,
  },
  heroTitle: {
    color: COLORS.white,
    fontSize: 26,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 33,
    letterSpacing: -0.4,
  },
  heroSub: {
    color: 'rgba(255,255,255,0.46)',
    fontSize: 12.5,
    fontWeight: '400',
    textAlign: 'center',
    lineHeight: 18.5,
    marginTop: 10,
    paddingHorizontal: 12,
  },
  bottomStack: {
    gap: 11,
  },
  phoneBar: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  countryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingRight: 10,
  },
  countryCode: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  vDivider: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    marginRight: 12,
  },
  phoneInput: {
    flex: 1,
    color: COLORS.white,
    fontSize: 15.5,
    fontWeight: '400',
    padding: 0,
  },
  otpBar: {
    height: 54,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  otpInput: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: '500',
    letterSpacing: 10,
    textAlign: 'center',
    padding: 0,
  },
  primaryPill: {
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: {
    color: '#08090D',
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryPill: {
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryPillText: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 14.5,
    fontWeight: '500',
  },
  footerTouch: {
    paddingVertical: 8,
  },
  footerMuted: {
    color: 'rgba(255,255,255,0.42)',
    fontSize: 12.5,
    textAlign: 'center',
    marginTop: 6,
  },
  footerLink: {
    color: COLORS.white,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(3,4,8,0.75)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#14161F',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 8,
  },
  sheetHandle: {
    width: 34,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignSelf: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  marketRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  marketRowActive: {
    backgroundColor: 'rgba(184,41,61,0.22)',
  },
  marketName: {
    color: COLORS.white,
    fontSize: 14.5,
    fontWeight: '500',
  },
  marketCur: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13,
    fontWeight: '600',
  },
});
