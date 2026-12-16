import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { AppFeedback, FeedbackIcon, FeedbackTone } from '../errors';
import { COLORS } from '../theme';

function StatusMedallion({ icon, tone }: { icon: FeedbackIcon; tone: FeedbackTone }) {
  const palette =
    tone === 'success'
      ? { ring: 'rgba(52,211,153,0.35)', bg: 'rgba(52,211,153,0.14)', fg: '#34D399' }
      : tone === 'warning'
      ? { ring: 'rgba(251,191,36,0.38)', bg: 'rgba(251,191,36,0.14)', fg: '#FBBF24' }
      : tone === 'info'
      ? { ring: 'rgba(147,197,253,0.35)', bg: 'rgba(147,197,253,0.14)', fg: '#93C5FD' }
      : { ring: 'rgba(248,113,113,0.40)', bg: 'rgba(248,113,113,0.14)', fg: '#F87171' };

  return (
    <View style={[styles.medallionOuter, { borderColor: palette.ring, backgroundColor: palette.bg }]}>
      <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
        {icon === 'wallet' && (
          <>
            <Rect x="2.5" y="6" width="19" height="13" rx="3" stroke={palette.fg} strokeWidth={1.8} />
            <Path d="M16 12.5h5.5" stroke={palette.fg} strokeWidth={1.8} strokeLinecap="round" />
            <Path d="M6 6V5a2 2 0 0 1 2-2h8" stroke={palette.fg} strokeWidth={1.8} strokeLinecap="round" />
          </>
        )}
        {icon === 'user_missing' && (
          <>
            <Circle cx="10" cy="8" r="4" stroke={palette.fg} strokeWidth={1.8} />
            <Path d="M3 20a7 7 0 0 1 14 0" stroke={palette.fg} strokeWidth={1.8} strokeLinecap="round" />
            <Path d="M17 8l4 4M21 8l-4 4" stroke={palette.fg} strokeWidth={1.8} strokeLinecap="round" />
          </>
        )}
        {icon === 'card_declined' && (
          <>
            <Rect x="2.5" y="5" width="19" height="14" rx="2.5" stroke={palette.fg} strokeWidth={1.8} />
            <Path d="M2.5 10h19M9.5 15l5-5M14.5 15l-5-5" stroke={palette.fg} strokeWidth={1.8} strokeLinecap="round" />
          </>
        )}
        {icon === 'wifi_off' && (
          <>
            <Path d="M2 8.8a15.3 15.3 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16.2a4.5 4.5 0 0 1 6 0" stroke={palette.fg} strokeWidth={1.8} strokeLinecap="round" />
            <Path d="M3 3l18 18" stroke={palette.fg} strokeWidth={1.8} strokeLinecap="round" />
          </>
        )}
        {icon === 'clock' && (
          <>
            <Circle cx="12" cy="12" r="9" stroke={palette.fg} strokeWidth={1.8} />
            <Path d="M12 7v5l3.5 2" stroke={palette.fg} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {icon === 'shield' && (
          <>
            <Path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" stroke={palette.fg} strokeWidth={1.8} strokeLinejoin="round" />
            <Path d="M12 9v4M12 16.5h.01" stroke={palette.fg} strokeWidth={2} strokeLinecap="round" />
          </>
        )}
        {icon === 'alert' && (
          <>
            <Circle cx="12" cy="12" r="9" stroke={palette.fg} strokeWidth={1.8} />
            <Path d="M12 8v5M12 16.5h.01" stroke={palette.fg} strokeWidth={2} strokeLinecap="round" />
          </>
        )}
        {icon === 'check' && (
          <Path d="M5 13l4 4L19 7" stroke={palette.fg} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        )}
        {icon === 'send' && (
          <>
            <Path d="M21 3L10 14" stroke={palette.fg} strokeWidth={1.9} strokeLinecap="round" />
            <Path d="M21 3l-6.5 18-3.8-7.7L3 9.5 21 3z" stroke={palette.fg} strokeWidth={1.8} strokeLinejoin="round" />
          </>
        )}
      </Svg>
    </View>
  );
}

/**
 * Sleek dark-glass bottom sheet for structured error messages and edge cases.
 */
export function FeedbackSheet(props: {
  feedback: AppFeedback | null;
  dismissLabel: string;
  onDismiss: () => void;
  onAction?: (actionType: NonNullable<AppFeedback['actionType']>) => void;
}) {
  const { feedback } = props;
  return (
    <Modal visible={Boolean(feedback)} transparent animationType="fade" onRequestClose={props.onDismiss}>
      <Pressable style={styles.overlay} onPress={props.onDismiss}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          {feedback && (
            <>
              <StatusMedallion icon={feedback.icon} tone={feedback.tone} />
              <Text style={styles.title}>{feedback.title}</Text>
              <Text style={styles.message}>{feedback.message}</Text>
              {feedback.detail ? (
                <View style={styles.detailPill}>
                  <Text style={styles.detailText}>{feedback.detail}</Text>
                </View>
              ) : null}

              <View style={styles.actions}>
                {feedback.actionLabel && feedback.actionType && props.onAction ? (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        const action = feedback.actionType!;
                        props.onDismiss();
                        props.onAction!(action);
                      }}
                      style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
                    >
                      <Text style={styles.primaryBtnText}>{feedback.actionLabel}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" onPress={props.onDismiss} style={styles.ghostBtn}>
                      <Text style={styles.ghostBtnText}>{props.dismissLabel}</Text>
                    </Pressable>
                  </>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={props.onDismiss}
                    style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
                  >
                    <Text style={styles.primaryBtnText}>{props.dismissLabel}</Text>
                  </Pressable>
                )}
              </View>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export interface ConfirmPrompt {
  icon?: FeedbackIcon;
  tone?: FeedbackTone;
  title: string;
  subtitle?: string;
  rows?: Array<{ label: string; value: string; highlight?: boolean }>;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

/**
 * Sleek dark-glass confirmation sheet replacing raw OS Alert.alert popups.
 */
export function ConfirmSheet(props: {
  prompt: ConfirmPrompt | null;
  busy?: boolean;
  onClose: () => void;
}) {
  const { prompt, busy } = props;
  return (
    <Modal visible={Boolean(prompt)} transparent animationType="fade" onRequestClose={props.onClose}>
      <Pressable style={styles.overlay} onPress={busy ? undefined : props.onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <View style={styles.handle} />
          {prompt && (
            <>
              <StatusMedallion icon={prompt.icon ?? 'send'} tone={prompt.destructive ? 'danger' : (prompt.tone ?? 'info')} />
              <Text style={styles.title}>{prompt.title}</Text>
              {prompt.subtitle ? <Text style={styles.message}>{prompt.subtitle}</Text> : null}

              {prompt.rows && prompt.rows.length > 0 && (
                <View style={styles.summaryBox}>
                  {prompt.rows.map((r) => (
                    <View key={r.label} style={styles.summaryRow}>
                      <Text style={styles.summaryLabel}>{r.label}</Text>
                      <Text style={[styles.summaryVal, r.highlight && { color: COLORS.positive }]}>{r.value}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  disabled={busy}
                  onPress={async () => {
                    const fn = prompt.onConfirm;
                    props.onClose();
                    await fn();
                  }}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    prompt.destructive && styles.destructiveBtn,
                    (pressed || busy) && { opacity: 0.85 },
                  ]}
                >
                  {busy ? (
                    <ActivityIndicator color={prompt.destructive ? COLORS.white : COLORS.bg} />
                  ) : (
                    <Text style={[styles.primaryBtnText, prompt.destructive && { color: COLORS.white }]}>
                      {prompt.confirmLabel}
                    </Text>
                  )}
                </Pressable>
                <Pressable accessibilityRole="button" disabled={busy} onPress={props.onClose} style={styles.ghostBtn}>
                  <Text style={styles.ghostBtnText}>{prompt.cancelLabel}</Text>
                </Pressable>
              </View>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * Floating top frosted glass toast for non-blocking success / info feedback.
 */
export function ToastBanner({ toast }: { toast: { text: string; tone?: 'success' | 'info' | 'warning' } | null }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(anim, {
      toValue: toast ? 1 : 0,
      useNativeDriver: true,
      tension: 80,
      friction: 11,
    }).start();
  }, [toast, anim]);

  if (!toast) return null;
  const accent = toast.tone === 'warning' ? COLORS.amber : toast.tone === 'info' ? '#93C5FD' : COLORS.positive;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.toastWrap,
        {
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) }],
        },
      ]}
    >
      <View style={styles.toastPill}>
        <View style={[styles.toastDot, { backgroundColor: accent }]} />
        <Text style={styles.toastText} numberOfLines={2}>{toast.text}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(3, 4, 8, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#14161F',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 34,
    alignItems: 'center',
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginBottom: 20,
  },
  medallionOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  message: {
    color: COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 6,
  },
  detailPill: {
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.055)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  detailText: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  summaryBox: {
    width: '100%',
    marginTop: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.045)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  summaryLabel: {
    color: COLORS.textMuted,
    fontSize: 13,
  },
  summaryVal: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  actions: {
    width: '100%',
    marginTop: 22,
    gap: 10,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destructiveBtn: {
    backgroundColor: '#DC2626',
  },
  primaryBtnText: {
    color: COLORS.bg,
    fontSize: 15.5,
    fontWeight: '700',
  },
  ghostBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: '600',
  },
  toastWrap: {
    position: 'absolute',
    top: 48,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 999,
  },
  toastPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(22, 24, 34, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
  },
  toastDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  toastText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '600',
  },
});
