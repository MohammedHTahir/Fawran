import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MarketCode } from '../api';
import { MiniCardBadge } from '../components/AuroraBackground';
import { GlassSurface } from '../components/GlassSurface';
import { IconBack, IconChevronDown, IconMore } from '../components/Icons';
import { NumericKeypad } from '../components/Keypad';
import { Copy, MARKETS, money, parseMoney, validPhone } from '../i18n';
import { COLORS } from '../theme';

const MAX_TRANSFER_MINOR = 5_000_000;

interface SendScreenProps {
  w: Copy;
  rtl: boolean;
  unifiedUsd?: boolean;
  contacts?: Array<{ handle: string | null; label: string; identifier: string; walletAddress: string }>;
  balance: number;
  currency: string;
  to: string;
  amount: string;
  note: string;
  recipientCountryCode: MarketCode;
  busy: boolean;
  recipientModalSignal?: number;
  onChangeTo: (v: string) => void;
  onChangeAmount: (v: string) => void;
  onChangeNote: (v: string) => void;
  onChangeCountry: (c: MarketCode) => void;
  onBack: () => void;
  onSubmit: () => void;
}

export function SendScreen(props: SendScreenProps) {
  const { w, rtl, balance, currency, to, amount, note, recipientCountryCode, busy } = props;
  const [recipientSheet, setRecipientSheet] = useState(!to.trim());
  const [recipientErr, setRecipientErr] = useState<string | null>(null);
  const [noteSheet, setNoteSheet] = useState(false);

  useEffect(() => {
    if (props.recipientModalSignal) {
      setRecipientErr(null);
      setRecipientSheet(true);
    }
  }, [props.recipientModalSignal]);

  const parsed = parseMoney(amount);
  const exceedsBalance = parsed !== null && parsed > balance;
  const exceedsLimit = parsed !== null && parsed > MAX_TRANSFER_MINOR;
  const displayAmount = amount || '0.00';
  const hasNote = Boolean(note.trim());

  const confirmRecipient = () => {
    const val = to.trim();
    if (props.unifiedUsd) {
      if (!val || val.length < 3) {
        setRecipientErr(
          rtl
            ? 'أدخل @handle أو بريد إلكتروني أو رقم موبايل أو عنوان 0x'
            : 'Enter a @handle, email, mobile number, or 0x address',
        );
        return;
      }
      setRecipientErr(null);
      setRecipientSheet(false);
      return;
    }
    if (!val || !validPhone(val, recipientCountryCode)) {
      setRecipientErr(
        rtl
          ? `أدخل رقم موبايل صحيح لدولة ${recipientCountryCode}`
          : `Enter a valid ${recipientCountryCode} mobile number (e.g. ${recipientCountryCode === 'EG' ? '010 2222 3333' : '050 123 4567'})`,
      );
      return;
    }
    setRecipientErr(null);
    setRecipientSheet(false);
  };

  return (
    <View style={styles.root}>
      {/* Centered Clustered Top Bar matching right mockup */}
      <View style={[styles.topCluster, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={w.back} onPress={props.onBack}>
          <GlassSurface variant="pill" radius={20} style={styles.topCircle}>
            <IconBack size={17} color="rgba(255,255,255,0.9)" rtl={rtl} />
          </GlassSurface>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => setRecipientSheet(true)}>
          <GlassSurface variant="pill" radius={21} style={styles.recipientPill}>
            <View style={styles.recipientAvatar}>
              <Text style={styles.recipientAvatarText}>{to.trim() ? to.trim().slice(-2) : '?'}</Text>
            </View>
            <Text style={styles.recipientText} numberOfLines={1}>
              {to.trim() ? `${w.sendTo} ${to.trim()}` : w.selectRecipient}
            </Text>
            <IconChevronDown size={12} color="rgba(255,255,255,0.7)" />
          </GlassSurface>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => setNoteSheet(true)}>
          <GlassSurface variant="pill" radius={20} style={styles.topCircle}>
            <IconMore size={17} color="rgba(255,255,255,0.9)" />
          </GlassSurface>
        </Pressable>
      </View>

      {/* Hero Centered Amount Entry (thin light typography + inline currency) */}
      <View style={styles.amountArea}>
        <View style={styles.amountRow}>
          <Text
            style={[
              styles.amountText,
              !amount && { color: 'rgba(255,255,255,0.42)' },
              (exceedsBalance || exceedsLimit) && { color: '#FCA5A5' },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {displayAmount}
          </Text>
          <View style={[styles.cursor, (exceedsBalance || exceedsLimit) && { backgroundColor: '#F87171' }]} />
          <View style={styles.curInline}>
            <Text style={styles.curInlineText}>{currency}</Text>
            <IconChevronDown size={12} color="rgba(255,255,255,0.65)" />
          </View>
        </View>

        {exceedsLimit ? (
          <View style={styles.warnBadge}>
            <Text style={styles.warnBadgeText}>
              {rtl ? 'الحد الأقصى للتحويل 50,000.00' : 'Max single transfer: 50,000.00'} {currency}
            </Text>
          </View>
        ) : exceedsBalance ? (
          <View style={styles.warnRow}>
            <View style={styles.warnBadge}>
              <Text style={styles.warnBadgeText}>
                {rtl
                  ? `يتجاوز الرصيد بـ ${money(parsed! - balance)} ${currency}`
                  : `Exceeds balance by ${money(parsed! - balance)} ${currency}`}
              </Text>
            </View>
            {balance > 0 && (
              <Pressable
                onPress={() => props.onChangeAmount((balance / 100).toFixed(2).replace(/\.00$/, ''))}
                style={styles.maxChip}
              >
                <Text style={styles.maxChipText}>{rtl ? 'الكل' : 'Use Max'}</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.availRow}>
            <Text style={styles.availText}>
              {w.balance} {money(balance)} {currency}
            </Text>
            <MiniCardBadge />
            <IconChevronDown size={11} color="rgba(255,255,255,0.5)" />
          </View>
        )}
      </View>

      {/* Borderless Note Toggle Row + Pure White Send Money Pill (exact right mockup) */}
      <View style={styles.actionStack}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setNoteSheet(true)}
          style={[styles.toggleRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
        >
          <GlassSurface variant="card" radius={17} style={styles.toggleIconCircle}>
            <Text style={styles.toggleGlyph}>✦</Text>
          </GlassSurface>
          <Text style={[styles.toggleLabel, { textAlign: rtl ? 'right' : 'left' }]} numberOfLines={1}>
            {hasNote ? note.trim() : rtl ? 'إضافة ملاحظة للتحويل' : 'Add a payment note'}
          </Text>
          <View style={[styles.switchTrack, hasNote && styles.switchTrackOn]}>
            <View style={[styles.switchThumb, hasNote && styles.switchThumbOn]} />
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => {
            if (!to.trim()) {
              setRecipientSheet(true);
              return;
            }
            props.onSubmit();
          }}
          style={({ pressed }) => [styles.sendPill, (pressed || busy) && { opacity: 0.88 }]}
        >
          {busy ? <ActivityIndicator color={COLORS.bg} /> : <Text style={styles.sendPillText}>{w.sendMoney}</Text>}
        </Pressable>
      </View>

      {/* Razor-Thin Faded-Rim Oval Numeric Keypad */}
      <NumericKeypad value={amount} onChange={props.onChangeAmount} />

      {/* Recipient Picker Modal */}
      <Modal visible={recipientSheet} transparent animationType="fade" onRequestClose={() => setRecipientSheet(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setRecipientSheet(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>{w.recipient}</Text>
            {!props.unifiedUsd && (
              <View style={styles.marketRow}>
                {MARKETS.map((m) => {
                  const active = recipientCountryCode === m.code;
                  return (
                    <Pressable
                      key={m.code}
                      onPress={() => props.onChangeCountry(m.code)}
                      style={[styles.marketChip, active && styles.marketChipActive]}
                    >
                      <Text style={[styles.marketText, active && styles.marketTextActive]}>{m.code}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <TextInput
              value={to}
              onChangeText={(v) => { setRecipientErr(null); props.onChangeTo(v); }}
              placeholder={props.unifiedUsd ? '@handle, email, phone, or 0x...' : '010 2222 3333'}
              placeholderTextColor="rgba(255,255,255,0.34)"
              keyboardType={props.unifiedUsd ? 'email-address' : 'phone-pad'}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              style={[styles.modalInput, recipientErr && { borderColor: COLORS.danger }]}
            />
            {props.unifiedUsd && props.contacts && props.contacts.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                {props.contacts.slice(0, 6).map((c) => (
                  <Pressable
                    key={c.walletAddress}
                    onPress={() => { props.onChangeTo(c.identifier); setRecipientErr(null); setRecipientSheet(false); }}
                    style={[styles.marketChip, { paddingHorizontal: 12 }]}
                  >
                    <Text style={styles.marketText}>{c.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {recipientErr ? <Text style={styles.inlineErr}>{recipientErr}</Text> : null}
            <Pressable style={styles.modalDoneBtn} onPress={confirmRecipient}>
              <Text style={styles.modalDoneText}>{rtl ? 'تم' : 'Done'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Note Modal */}
      <Modal visible={noteSheet} transparent animationType="fade" onRequestClose={() => setNoteSheet(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setNoteSheet(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <View style={styles.sheetHandle} />
            <Text style={styles.modalTitle}>{w.note}</Text>
            <TextInput
              value={note}
              onChangeText={props.onChangeNote}
              placeholder={rtl ? 'قهوة، إيجار، غداء...' : 'Coffee, dinner, rent...'}
              placeholderTextColor="rgba(255,255,255,0.34)"
              autoFocus
              style={styles.modalInput}
            />
            <Pressable style={styles.modalDoneBtn} onPress={() => setNoteSheet(false)}>
              <Text style={styles.modalDoneText}>{rtl ? 'حفظ' : 'Save'}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topCluster: {
    paddingTop: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  topCircle: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientPill: {
    height: 40,
    maxWidth: 230,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 5,
    paddingRight: 13,
  },
  recipientAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#365848',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientAvatarText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },
  recipientText: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 13,
    fontWeight: '400',
    flexShrink: 1,
  },
  amountArea: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    flex: 1,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountText: {
    color: COLORS.white,
    fontSize: 46,
    fontWeight: '300',
    letterSpacing: -1,
  },
  cursor: {
    width: 1.5,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.88)',
    marginLeft: 3,
    marginRight: 10,
  },
  curInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  curInlineText: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 16,
    fontWeight: '400',
  },
  availRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 14,
  },
  availText: {
    color: 'rgba(255,255,255,0.52)',
    fontSize: 12.5,
    fontWeight: '400',
  },
  warnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  warnBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(248, 113, 113, 0.16)',
  },
  warnBadgeText: {
    color: '#FCA5A5',
    fontSize: 12,
    fontWeight: '500',
  },
  maxChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  maxChipText: {
    color: COLORS.white,
    fontSize: 11.5,
    fontWeight: '600',
  },
  actionStack: {
    paddingHorizontal: 18,
    gap: 14,
    marginBottom: 16,
  },
  toggleRow: {
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 4,
  },
  toggleIconCircle: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleGlyph: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 13,
  },
  toggleLabel: {
    flex: 1,
    color: 'rgba(255,255,255,0.72)',
    fontSize: 13.5,
    fontWeight: '400',
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    padding: 3,
    justifyContent: 'center',
  },
  switchTrackOn: {
    backgroundColor: 'rgba(52,211,153,0.45)',
  },
  switchThumb: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  switchThumbOn: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.white,
  },
  sendPill: {
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendPillText: {
    color: '#08090D',
    fontSize: 15,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(3,4,8,0.76)',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  modalCard: {
    backgroundColor: '#14161F',
    borderRadius: 26,
    padding: 20,
    gap: 14,
  },
  sheetHandle: {
    width: 34,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignSelf: 'center',
  },
  modalTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  marketRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  marketChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  marketChipActive: {
    backgroundColor: COLORS.white,
  },
  marketText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11.5,
    fontWeight: '600',
  },
  marketTextActive: {
    color: '#08090D',
  },
  modalInput: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '500',
  },
  inlineErr: {
    color: COLORS.danger,
    fontSize: 12.5,
    marginTop: -6,
  },
  modalDoneBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDoneText: {
    color: '#08090D',
    fontSize: 15,
    fontWeight: '600',
  },
});
