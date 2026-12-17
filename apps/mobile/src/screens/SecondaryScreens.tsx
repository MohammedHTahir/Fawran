import React from 'react';
import { ActivityIndicator, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { MarketCode, ReceiveCode, Tx, WalletPaymentRequest } from '../api';
import { IconBack, IconCheck } from '../components/Icons';
import { Copy, Lang, MARKETS, money, parseMoney } from '../i18n';
import { COLORS } from '../theme';

function PageHeader({ title, rtl, onBack }: { title: string; rtl: boolean; onBack: () => void }) {
  return (
    <View style={[styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      <Pressable accessibilityRole="button" onPress={onBack} style={styles.circleBtn}>
        <IconBack size={18} color={COLORS.white} rtl={rtl} />
      </Pressable>
      <Text style={[styles.headerTitle, { textAlign: rtl ? 'right' : 'left' }]}>{title}</Text>
      <View style={{ width: 42 }} />
    </View>
  );
}

/* ─────────────────────────── Receive & Request Screen ─────────────────────────── */
export function ReceiveRequestScreen(props: {
  w: Copy; rtl: boolean; currency: string; busy: boolean;
  receiveCode: ReceiveCode | null;
  paymentRequests: WalletPaymentRequest[];
  recipientCountryCode: MarketCode;
  requestToPhone: string; requestAmount: string; requestNote: string;
  onChangeCountry: (c: MarketCode) => void;
  onChangePhone: (v: string) => void;
  onChangeAmount: (v: string) => void;
  onChangeNote: (v: string) => void;
  onLoadReceiveCode: () => void;
  onCreateRequest: () => void;
  onAcceptRequest: (req: WalletPaymentRequest) => void;
  onDeclineRequest: (req: WalletPaymentRequest) => void;
  onCancelRequest: (req: WalletPaymentRequest) => void;
  onToast: (text: string) => void;
  onBack: () => void;
}) {
  const { w, rtl, receiveCode, paymentRequests, busy } = props;
  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <PageHeader title={`${w.receive} & ${w.request}`} rtl={rtl} onBack={props.onBack} />

      {/* QR Code Receive Card */}
      <View style={styles.glassCard}>
        <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left', marginBottom: 6 }]}>
          {rtl ? 'رمز الاستلام السريع (QR)' : 'Receive via QR code'}
        </Text>
        <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left', marginBottom: 14 }]}>
          {rtl ? 'شارك رمز محفظتك ليستطيع الآخرون الإرسال لك فورًا.' : 'Share your receive QR so friends can pay you instantly.'}
        </Text>
        {receiveCode ? (
          <View style={{ alignItems: 'center', gap: 14 }}>
            <View style={styles.qrFrame}>
              <QRCode value={receiveCode.deepLink} size={200} backgroundColor="#FFFFFF" color="#08090D" />
            </View>
            <View style={styles.btnPair}>
              <Pressable
                onPress={() => void Clipboard.setStringAsync(receiveCode.deepLink).then(() => props.onToast(w.copied))}
                style={[styles.whiteBtn, { flex: 1 }]}
              >
                <Text style={styles.whiteBtnText}>{rtl ? 'نسخ الرابط' : 'Copy link'}</Text>
              </Pressable>
              <Pressable
                onPress={() => void Share.share({ message: receiveCode.deepLink })}
                style={[styles.ghostBtn, { flex: 1 }]}
              >
                <Text style={styles.ghostBtnText}>{w.share}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable disabled={busy} onPress={props.onLoadReceiveCode} style={styles.whiteBtn}>
            {busy ? <ActivityIndicator color={COLORS.bg} /> : <Text style={styles.whiteBtnText}>{rtl ? 'إظهار رمز QR' : 'Show my QR code'}</Text>}
          </Pressable>
        )}
      </View>

      {/* Request Money Form */}
      <View style={styles.glassCard}>
        <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left', marginBottom: 12 }]}>
          {rtl ? 'طلب مبلغ من شخص' : 'Request money'}
        </Text>
        <View style={styles.marketRow}>
          {MARKETS.map((m) => {
            const active = props.recipientCountryCode === m.code;
            return (
              <Pressable key={m.code} onPress={() => props.onChangeCountry(m.code)} style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{m.code}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          value={props.requestToPhone}
          onChangeText={props.onChangePhone}
          placeholder="010 2222 3333"
          placeholderTextColor={COLORS.textSubtle}
          keyboardType="phone-pad"
          style={styles.input}
        />
        <TextInput
          value={props.requestAmount}
          onChangeText={props.onChangeAmount}
          placeholder={`0.00 ${props.currency}`}
          placeholderTextColor={COLORS.textSubtle}
          keyboardType="decimal-pad"
          style={styles.input}
        />
        <TextInput
          value={props.requestNote}
          onChangeText={props.onChangeNote}
          placeholder={w.note}
          placeholderTextColor={COLORS.textSubtle}
          style={[styles.input, { textAlign: rtl ? 'right' : 'left' }]}
        />
        <Pressable disabled={busy} onPress={props.onCreateRequest} style={[styles.whiteBtn, { marginTop: 4 }]}>
          {busy ? <ActivityIndicator color={COLORS.bg} /> : <Text style={styles.whiteBtnText}>{rtl ? 'إرسال الطلب' : 'Send request'}</Text>}
        </Pressable>
      </View>

      {/* Payment Requests List */}
      <View style={styles.glassCard}>
        <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left', marginBottom: 10 }]}>
          {rtl ? 'طلبات الدفع' : 'Payment requests'}
        </Text>
        {paymentRequests.length === 0 ? (
          <Text style={styles.emptyText}>{rtl ? 'لا توجد طلبات بعد' : 'No payment requests yet'}</Text>
        ) : (
          paymentRequests.map((req) => (
            <View key={req.id} style={[styles.reqRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.reqTitle, { textAlign: rtl ? 'right' : 'left' }]}>
                  {(req.direction === 'incoming' ? (rtl ? 'من ' : 'From ') : (rtl ? 'إلى ' : 'To ')) + req.counterparty_phone}
                </Text>
                <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left', marginTop: 2 }]}>
                  {money(req.amount)} {req.currency} · {req.status}
                </Text>
                {req.note ? <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left' }]}>{req.note}</Text> : null}
              </View>
              {req.direction === 'incoming' && req.status === 'pending' ? (
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Pressable disabled={busy} onPress={() => props.onAcceptRequest(req)} style={styles.payChip}>
                    <Text style={styles.payChipText}>{rtl ? 'دفع' : 'Pay'}</Text>
                  </Pressable>
                  <Pressable disabled={busy} onPress={() => props.onDeclineRequest(req)} style={styles.dangerChip}>
                    <Text style={styles.dangerChipText}>{rtl ? 'رفض' : 'Decline'}</Text>
                  </Pressable>
                </View>
              ) : req.direction === 'outgoing' && req.status === 'pending' ? (
                <Pressable disabled={busy} onPress={() => props.onCancelRequest(req)} style={styles.dangerChip}>
                  <Text style={styles.dangerChipText}>{rtl ? 'إلغاء' : 'Cancel'}</Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

/* ─────────────────────────── Payment Link Screen ─────────────────────────── */
export function PaymentLinkScreen(props: {
  w: Copy; rtl: boolean; currency: string; busy: boolean;
  linkAmount: string; description: string; linkUrl: string;
  onChangeAmount: (v: string) => void;
  onChangeDesc: (v: string) => void;
  onCreate: () => void;
  onReset: () => void;
  onToast: (text: string) => void;
  onBack: () => void;
}) {
  const { w, rtl, currency, busy, linkAmount, description, linkUrl } = props;
  const parsed = parseMoney(linkAmount);
  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <PageHeader title={w.link} rtl={rtl} onBack={props.onBack} />
      {!linkUrl ? (
        <View style={styles.glassCard}>
          <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left', marginBottom: 12 }]}>{w.create}</Text>
          <TextInput
            value={linkAmount}
            onChangeText={props.onChangeAmount}
            placeholder={`0.00 ${currency}`}
            placeholderTextColor={COLORS.textSubtle}
            keyboardType="decimal-pad"
            style={[styles.input, { fontSize: 22, textAlign: 'center' }]}
          />
          {parsed ? (
            <Text style={styles.previewText}>
              {money(parsed)} {currency}
            </Text>
          ) : null}
          <TextInput
            value={description}
            onChangeText={props.onChangeDesc}
            placeholder={w.desc}
            placeholderTextColor={COLORS.textSubtle}
            style={[styles.input, { textAlign: rtl ? 'right' : 'left' }]}
          />
          <Pressable disabled={busy} onPress={props.onCreate} style={[styles.whiteBtn, { marginTop: 6 }]}>
            {busy ? <ActivityIndicator color={COLORS.bg} /> : <Text style={styles.whiteBtnText}>{w.create}</Text>}
          </Pressable>
          <Text style={styles.noteText}>{w.linkNote}</Text>
        </View>
      ) : (
        <View style={styles.glassCard}>
          <Text style={[styles.cardHeading, { textAlign: 'center', marginBottom: 4 }]}>{w.ready}</Text>
          {parsed ? (
            <Text style={styles.previewText}>
              {money(parsed)} {currency}
            </Text>
          ) : null}
          <View style={{ alignItems: 'center', marginVertical: 8 }}>
            <View style={styles.qrFrame}>
              <QRCode value={linkUrl} size={184} backgroundColor="#FFFFFF" color="#08090D" />
            </View>
          </View>
          <View style={styles.urlBox}>
            <Text selectable style={styles.urlText} numberOfLines={2}>{linkUrl}</Text>
          </View>
          <Pressable
            onPress={() => void Linking.openURL(linkUrl)}
            style={styles.whiteBtn}
          >
            <Text style={styles.whiteBtnText}>{rtl ? 'فتح صفحة الدفع' : 'Open Checkout Page'}</Text>
          </Pressable>
          <View style={styles.btnPair}>
            <Pressable
              onPress={() => void Clipboard.setStringAsync(linkUrl).then(() => props.onToast(w.copied))}
              style={[styles.ghostBtn, { flex: 1 }]}
            >
              <Text style={styles.ghostBtnText}>{w.copy}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                const text = `${rtl ? 'ادفع عبر فوران' : 'Pay with Fawran'}${parsed ? ` (${money(parsed)} ${currency})` : ''}: ${linkUrl}`;
                if (Platform.OS === 'web') {
                  const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
                  if (nav?.share) {
                    void nav.share({ title: 'Fawran', text, url: linkUrl }).catch(() => undefined);
                  } else {
                    void Clipboard.setStringAsync(linkUrl).then(() => props.onToast(w.copied));
                  }
                } else {
                  void Share.share({ message: text, url: linkUrl });
                }
              }}
              style={[styles.ghostBtn, { flex: 1 }]}
            >
              <Text style={styles.ghostBtnText}>{w.share}</Text>
            </Pressable>
          </View>
          <Pressable onPress={props.onReset} style={styles.resetLinkBtn}>
            <Text style={styles.resetLinkText}>{rtl ? 'إنشاء رابط دفع جديد' : 'Create another link'}</Text>
          </Pressable>
          <Text style={styles.noteText}>{w.linkNote}</Text>
        </View>
      )}
    </ScrollView>
  );
}

/* ─────────────────────────── Top-up Modal ─────────────────────────── */
export function TopupModal(props: {
  visible: boolean; w: Copy; rtl: boolean; busy: boolean;
  amount: string; method: string;
  unifiedUsd?: boolean;
  walletAddress?: string | null;
  isTestnet?: boolean;
  rampUrl?: string | null;
  explorerUrl?: string | null;
  onToast?: (msg: string) => void;
  onChangeAmount: (v: string) => void;
  onChangeMethod: (m: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { visible, w, rtl, busy, amount, method, unifiedUsd, walletAddress, isTestnet, rampUrl, explorerUrl } = props;
  const presets = ['50', '100', '250', '500'];
  const methods = [
    { key: 'instapay', label: w.instapay },
    { key: 'card', label: w.card },
    { key: 'wallet', label: w.wallet },
  ];
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={props.onClose}>
      <Pressable style={styles.modalOverlay} onPress={props.onClose}>
        <Pressable style={styles.modalCard} onPress={() => undefined}>
          <View style={styles.sheetHandle} />
          <Text style={styles.modalTitle}>{unifiedUsd ? (rtl ? 'إضافة رصيد USD' : 'Add Money (USD)') : w.topup}</Text>
          {unifiedUsd ? (
            <View style={{ gap: 12 }}>
              <Text style={[styles.noteText, { marginTop: 0 }]}>
                {rtl
                  ? 'أضف رصيداً فورياً إلى محفظة فوران العالمية الخاصة بك عبر البطاقة أو Apple Pay أو التحويل المباشر.'
                  : 'Fund your unified Fawran USD balance via Apple Pay / Card, or receive directly to your personal wallet.'}
              </Text>
              {rampUrl ? (
                <Pressable onPress={() => void Linking.openURL(rampUrl)} style={styles.whiteBtn}>
                  <Text style={styles.whiteBtnText}>{rtl ? 'إضافة عبر Apple Pay / البطاقة' : 'Add Money via Card / Apple Pay'}</Text>
                </Pressable>
              ) : null}
              {isTestnet ? (
                <Pressable onPress={() => void Linking.openURL('https://faucet.circle.com/')} style={rampUrl ? styles.ghostBtn : styles.whiteBtn}>
                  <Text style={rampUrl ? styles.ghostBtnText : styles.whiteBtnText}>
                    {rtl ? 'احصل على رصيد USD تجريبي مجاناً' : 'Claim Free Testnet USD (Circle Faucet)'}
                  </Text>
                </Pressable>
              ) : null}
              {walletAddress ? (
                <View style={styles.urlBox}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 11, marginBottom: 4 }}>
                    {rtl ? 'عنوان الاستلام الشخصي (Base USDC)' : 'Your Receive Address (Base USDC)'}
                  </Text>
                  <Text selectable style={styles.urlText} numberOfLines={2}>{walletAddress}</Text>
                </View>
              ) : null}
              <View style={styles.btnPair}>
                {walletAddress ? (
                  <Pressable
                    onPress={() => void Clipboard.setStringAsync(walletAddress).then(() => props.onToast?.(rtl ? 'تم نسخ العنوان' : 'Address copied'))}
                    style={[styles.ghostBtn, { flex: 1 }]}
                  >
                    <Text style={styles.ghostBtnText}>{rtl ? 'نسخ العنوان' : 'Copy Address'}</Text>
                  </Pressable>
                ) : null}
                {explorerUrl ? (
                  <Pressable onPress={() => void Linking.openURL(explorerUrl)} style={[styles.ghostBtn, { flex: 1 }]}>
                    <Text style={styles.ghostBtnText}>Basescan ↗</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : (
            <>
              <TextInput
                value={amount}
                onChangeText={props.onChangeAmount}
                placeholder="0.00 EGP"
                placeholderTextColor={COLORS.textSubtle}
                keyboardType="decimal-pad"
                style={[styles.input, { fontSize: 26, textAlign: 'center' }]}
              />
              <View style={styles.presetRow}>
                {presets.map((p) => (
                  <Pressable key={p} onPress={() => props.onChangeAmount(p)} style={[styles.chip, amount === p && styles.chipActive]}>
                    <Text style={[styles.chipText, amount === p && styles.chipTextActive]}>{p} EGP</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ gap: 8 }}>
                {methods.map((m) => (
                  <Pressable
                    key={m.key}
                    onPress={() => props.onChangeMethod(m.key)}
                    style={[styles.methodRow, method === m.key && styles.methodRowActive]}
                  >
                    <Text style={styles.methodLabel}>{m.label}</Text>
                    <View style={[styles.radio, method === m.key && styles.radioActive]} />
                  </Pressable>
                ))}
              </View>
              <Pressable disabled={busy} onPress={props.onConfirm} style={[styles.whiteBtn, { marginTop: 6 }]}>
                {busy ? <ActivityIndicator color={COLORS.bg} /> : <Text style={styles.whiteBtnText}>{w.add}</Text>}
              </Pressable>
              <Text style={styles.noteText}>{w.mock}</Text>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/* ─────────────────────────── Transaction Detail Screen ─────────────────────────── */
export function TransactionDetailScreen(props: {
  lang: Lang; w: Copy; rtl: boolean; currency: string; tx: Tx; onToast: (text: string) => void; onBack: () => void;
}) {
  const { w, rtl, currency, tx } = props;
  const incoming = tx.amount >= 0;
  const kindLabel = tx.kind === 'topup' ? w.kTopup : tx.kind === 'link_payment' ? w.kLink : incoming ? w.kReceive : w.kSend;
  const summaryText = [w.transactionDetails, tx.id, `${w.recordedAmount}: ${money(tx.amount)} ${tx.currency || currency}`, new Date(tx.createdAt).toISOString(), tx.memo || ''].join('\n');

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <PageHeader title={w.transactionDetails} rtl={rtl} onBack={props.onBack} />
      <View style={styles.heroCenter}>
        <Text style={[styles.heroAmount, incoming && { color: COLORS.positive }]}>
          {incoming ? '+' : ''}{money(tx.amount)} <Text style={styles.heroCur}>{tx.currency || currency}</Text>
        </Text>
        <Text style={styles.mutedSmall}>{kindLabel}</Text>
      </View>
      <View style={styles.glassCard}>
        {[
          [w.transactionType, tx.kind],
          [w.transactionDate, new Date(tx.createdAt).toLocaleString(props.lang === 'ar' ? 'ar-EG' : 'en-GB')],
          [w.transactionId, tx.id],
          [w.transactionNote, tx.memo || w.noNote],
        ].map(([k, v]) => (
          <View key={k} style={[styles.detailRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={styles.mutedSmall}>{k}</Text>
            <Text selectable style={[styles.detailVal, { textAlign: rtl ? 'left' : 'right' }]}>{v}</Text>
          </View>
        ))}
      </View>
      <View style={styles.btnPair}>
        <Pressable onPress={() => void Clipboard.setStringAsync(summaryText).then(() => props.onToast(w.copied))} style={[styles.whiteBtn, { flex: 1 }]}>
          <Text style={styles.whiteBtnText}>{w.copyReceipt}</Text>
        </Pressable>
        <Pressable onPress={() => void Share.share({ message: summaryText })} style={[styles.ghostBtn, { flex: 1 }]}>
          <Text style={styles.ghostBtnText}>{w.share}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

/* ─────────────────────────── Transfer Receipt Screen ─────────────────────────── */
export function ReceiptScreen(props: {
  lang: Lang; w: Copy; rtl: boolean;
  receipt: { amount: number; currency: string; to: string; at: string };
  onToast: (text: string) => void;
  onDone: () => void;
}) {
  const { w, rtl, receipt } = props;
  const text = [w.sent, `${money(receipt.amount)} ${receipt.currency}`, `${w.to}: ${receipt.to}`, new Date(receipt.at).toISOString()].join('\n');

  return (
    <View style={[styles.scroll, { flex: 1, justifyContent: 'space-between' }]}>
      <View style={{ gap: 18, paddingTop: 28 }}>
        <View style={styles.heroCenter}>
          <View style={styles.successCircle}>
            <IconCheck size={30} color={COLORS.bg} />
          </View>
          <Text style={styles.sentTitle}>{w.sent}</Text>
          <Text style={styles.heroAmount}>
            {money(receipt.amount)} <Text style={styles.heroCur}>{receipt.currency}</Text>
          </Text>
        </View>

        <View style={styles.glassCard}>
          {[
            [w.to, receipt.to],
            [w.fee, w.free],
            [w.transactionDate, new Date(receipt.at).toLocaleString(props.lang === 'ar' ? 'ar-EG' : 'en-GB')],
          ].map(([k, v]) => (
            <View key={k} style={[styles.detailRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <Text style={styles.mutedSmall}>{k}</Text>
              <Text style={styles.detailVal}>{v}</Text>
            </View>
          ))}
        </View>

        <View style={styles.btnPair}>
          <Pressable onPress={() => void Clipboard.setStringAsync(text).then(() => props.onToast(w.copied))} style={[styles.ghostBtn, { flex: 1 }]}>
            <Text style={styles.ghostBtnText}>{w.receiptCopy}</Text>
          </Pressable>
          <Pressable onPress={() => void Share.share({ message: text })} style={[styles.ghostBtn, { flex: 1 }]}>
            <Text style={styles.ghostBtnText}>{w.share}</Text>
          </Pressable>
        </View>
      </View>

      <Pressable onPress={props.onDone} style={styles.whiteBtn}>
        <Text style={styles.whiteBtnText}>{w.back}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 42, gap: 14 },
  header: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flex: 1, color: COLORS.white, fontSize: 18, fontWeight: '700', paddingHorizontal: 12 },
  glassCard: {
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  cardHeading: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
  mutedSmall: { color: COLORS.textMuted, fontSize: 12.5 },
  qrFrame: { padding: 16, backgroundColor: '#FFFFFF', borderRadius: 22 },
  marketRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 2 },
  presetRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.white, borderColor: COLORS.white },
  chipText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: COLORS.bg },
  input: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    color: COLORS.white,
    fontSize: 15.5,
    fontWeight: '600',
  },
  previewText: { color: COLORS.positive, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  urlBox: {
    backgroundColor: 'rgba(0,0,0,0.38)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  urlText: {
    color: '#93C5FD',
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  resetLinkBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  resetLinkText: {
    color: COLORS.textMuted,
    fontSize: 13.5,
    fontWeight: '600',
  },
  btnPair: { flexDirection: 'row', gap: 10, width: '100%' },
  whiteBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whiteBtnText: { color: COLORS.bg, fontSize: 15, fontWeight: '700' },
  ghostBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: { color: COLORS.white, fontSize: 14.5, fontWeight: '600' },
  noteText: { color: COLORS.textSubtle, fontSize: 11.5, textAlign: 'center', marginTop: 4 },
  emptyText: { color: COLORS.textMuted, fontSize: 13.5, textAlign: 'center', paddingVertical: 14 },
  reqRow: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  reqTitle: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  payChip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 14, backgroundColor: COLORS.white },
  payChipText: { color: COLORS.bg, fontSize: 12, fontWeight: '700' },
  dangerChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: COLORS.dangerBg },
  dangerChipText: { color: COLORS.danger, fontSize: 12, fontWeight: '700' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: COLORS.sheetElevated,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    gap: 14,
  },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.2)', alignSelf: 'center' },
  modalTitle: { color: COLORS.white, fontSize: 17, fontWeight: '700', textAlign: 'center' },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  methodRowActive: { borderColor: COLORS.white, backgroundColor: COLORS.glassStrong },
  methodLabel: { color: COLORS.white, fontSize: 15, fontWeight: '600' },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: COLORS.textMuted },
  radioActive: { borderColor: COLORS.white, backgroundColor: COLORS.white },
  heroCenter: { alignItems: 'center', paddingVertical: 16, gap: 8 },
  heroAmount: { color: COLORS.white, fontSize: 38, fontWeight: '700', letterSpacing: -1 },
  heroCur: { color: COLORS.textSubtle, fontSize: 18, fontWeight: '500' },
  successCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  sentTitle: { color: COLORS.white, fontSize: 22, fontWeight: '700' },
  detailRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  detailVal: { color: COLORS.white, fontSize: 13.5, fontWeight: '600', flex: 1 },
});
