import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { OnchainTransfer, OnchainWalletResponse, ResolvedRecipient } from '../api';
import { IconArrowIn, IconArrowOut, IconBack, IconLink, IconSparkle } from '../components/Icons';
import { Copy, Lang, money, parseMoney } from '../i18n';
import { useFawranPrivy } from '../privy/PrivyBridge';
import { playCoinReceivedSound, playCoinSentSound } from '../sound';
import { COLORS } from '../theme';

export interface PreparedUsdcTx {
  chain: string;
  chainId: number;
  to: string;
  data: string;
  recipientAddress: string;
  recipientHandle: string | null;
  amountMinor: number;
}

interface GlobalWalletScreenProps {
  lang: Lang;
  w: Copy;
  rtl: boolean;
  busy: boolean;
  data: OnchainWalletResponse | null;
  transfers: OnchainTransfer[];
  onBack: () => void;
  onRefresh: () => void;
  onBindWallet: (walletAddress: string, handle: string) => Promise<void>;
  onSyncPrivy: (privyAccessToken: string, handle: string) => Promise<void>;
  onResolveRecipient: (query: string) => Promise<ResolvedRecipient | null>;
  onPrepareUsdcSend: (recipient: string, amountMinor: number) => Promise<PreparedUsdcTx | null>;
  onRecordTx: (txHash: string, memo: string) => Promise<void>;
  onToast: (msg: string) => void;
  onErrorMsg: (msg: string) => void;
}

export function GlobalWalletScreen(props: GlobalWalletScreenProps) {
  const { rtl, busy, data, transfers } = props;
  const privy = useFawranPrivy();
  const cfg = data?.config;
  const wallet = data?.wallet;

  const [addrInput, setAddrInput] = useState(wallet?.walletAddress ?? '');
  const [handleInput, setHandleInput] = useState(wallet?.handle?.replace(/^@/, '') ?? '');
  const [sendToInput, setSendToInput] = useState('');
  const [sendAmtInput, setSendAmtInput] = useState('');
  const [sendMemoInput, setSendMemoInput] = useState('');
  const [sendingUsdc, setSendingUsdc] = useState(false);

  const [lookupInput, setLookupInput] = useState('');
  const [resolved, setResolved] = useState<ResolvedRecipient | null>(null);
  const [txHashInput, setTxHashInput] = useState('');
  const [txMemoInput, setTxMemoInput] = useState('');
  const [showManualBind, setShowManualBind] = useState(false);
  const [autoSyncedAddr, setAutoSyncedAddr] = useState<string | null>(null);

  const shortAddr = (a: string) => (a.length > 14 ? `${a.slice(0, 8)}...${a.slice(-6)}` : a);

  // Automatically sync verified Privy embedded wallet to backend once connected
  useEffect(() => {
    if (!privy.available || !privy.authenticated || !privy.embeddedAddress) return;
    if (wallet?.walletAddress?.toLowerCase() === privy.embeddedAddress.toLowerCase()) return;
    if (autoSyncedAddr === privy.embeddedAddress) return;
    setAutoSyncedAddr(privy.embeddedAddress);
    void (async () => {
      try {
        const jwt = await privy.getPrivyAccessToken();
        if (jwt) await props.onSyncPrivy(jwt, handleInput.trim());
      } catch {
        // User can retry via the Sync button
      }
    })();
  }, [privy.available, privy.authenticated, privy.embeddedAddress, wallet?.walletAddress]);

  const rampUrl =
    wallet && cfg?.rampProvider && cfg?.rampBaseUrl
      ? `${cfg.rampBaseUrl}?cryptoCurrencyCode=USDC&network=base&walletAddress=${encodeURIComponent(wallet.walletAddress)}&fiatCurrency=USD&fiatAmount=100`
      : null;

  const handleSendUsdc = async () => {
    const cents = parseMoney(sendAmtInput);
    if (!cents || cents <= 0) {
      props.onErrorMsg(rtl ? 'أدخل مبلغاً صحيحاً بالدولار' : 'Enter a valid USD amount (e.g. 5.00)');
      return;
    }
    if (!sendToInput.trim()) {
      props.onErrorMsg(rtl ? 'أدخل @handle أو رقم الهاتف أو عنوان 0x' : 'Enter a recipient @handle, phone, or 0x address');
      return;
    }
    if (!privy.available || !privy.authenticated) {
      props.onErrorMsg(rtl ? 'اربط محفظة Privy أولاً للتوقيع' : 'Connect your Privy embedded wallet first to sign and send USDC');
      return;
    }
    setSendingUsdc(true);
    try {
      const prepared = await props.onPrepareUsdcSend(sendToInput.trim(), cents);
      if (!prepared) return;
      const txHash = await privy.sendPreparedUsdcTx({
        to: prepared.to,
        data: prepared.data,
        chainId: prepared.chainId,
      });
      playCoinSentSound();
      props.onToast(rtl ? 'تم الإرسال على Base! جاري تأكيد الإيصال...' : 'Sent on Base! Recording verified receipt...');
      // Wait for Base Sepolia 2s block finality, verify receipt, and refresh live balance
      await new Promise((r) => setTimeout(r, 3200));
      await props.onRecordTx(txHash, sendMemoInput.trim());
      props.onRefresh();
      setSendAmtInput('');
      setSendMemoInput('');
    } catch (e) {
      props.onErrorMsg(e instanceof Error ? e.message : 'Unable to send Base USDC transfer');
    } finally {
      setSendingUsdc(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={[styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Pressable accessibilityRole="button" onPress={props.onBack} style={styles.backBtn}>
          <IconBack size={18} color={COLORS.white} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { textAlign: rtl ? 'right' : 'left' }]}>
            {rtl ? 'محفظة الدولار العالمية' : 'Global USD Wallet'}
          </Text>
          <Text style={[styles.subtitle, { textAlign: rtl ? 'right' : 'left' }]}>
            {cfg ? `${cfg.label} · Non-Custodial USDC` : 'Base USDC · Non-Custodial'}
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={props.onRefresh} style={styles.pillBtn}>
          <Text style={styles.pillBtnText}>{rtl ? 'مباشر ↻' : 'Live ↻'}</Text>
        </Pressable>
      </View>

      {/* Balance / Status Hero Card */}
      <View style={[styles.glassCard, styles.heroCard]}>
        <View style={styles.badgeRow}>
          <View style={styles.emeraldBadge}>
            <IconSparkle size={12} color={COLORS.positive} />
            <Text style={styles.emeraldBadgeText}>
              {cfg?.isTestnet ? 'BASE SEPOLIA TESTNET' : 'BASE MAINNET'}
            </Text>
          </View>
          <Text style={styles.custodyTag}>
            {privy.authenticated ? 'PRIVY CONNECTED' : rtl ? 'غير احتجازية' : 'SELF-CUSTODY'}
          </Text>
        </View>

        {wallet ? (
          <>
            <Text style={styles.heroAmount}>
              ${money(wallet.balanceMinor)} <Text style={styles.heroUnit}>USD</Text>
            </Text>
            <Text style={styles.heroMeta}>
              {wallet.handle ? `${wallet.handle}  ·  ` : ''}
              {shortAddr(wallet.walletAddress)}
              {!wallet.rpcAvailable ? '  (RPC offline)' : ''}
            </Text>

            <View style={styles.btnPair}>
              <Pressable
                onPress={() => void Clipboard.setStringAsync(wallet.walletAddress).then(() => props.onToast(rtl ? 'تم نسخ العنوان' : 'Base address copied'))}
                style={[styles.ghostBtn, { flex: 1 }]}
              >
                <Text style={styles.ghostBtnText}>{rtl ? 'نسخ العنوان' : 'Copy Address'}</Text>
              </Pressable>
              <Pressable
                onPress={() => void Linking.openURL(wallet.explorerUrl)}
                style={[styles.ghostBtn, { flex: 1 }]}
              >
                <Text style={styles.ghostBtnText}>Basescan ↗</Text>
              </Pressable>
            </View>

            <View style={[styles.btnPair, { marginTop: 6 }]}>
              {cfg?.isTestnet ? (
                <Pressable
                  onPress={() => void Linking.openURL('https://faucet.circle.com/')}
                  style={[styles.whiteBtn, { flex: 1 }]}
                >
                  <Text style={styles.whiteBtnText}>{rtl ? 'احصل على USDC تجريبي' : 'Get Free Testnet USDC'}</Text>
                </Pressable>
              ) : null}
              {rampUrl ? (
                <Pressable
                  onPress={() => void Linking.openURL(rampUrl)}
                  style={[styles.rubyBtn, { flex: 1 }]}
                >
                  <Text style={styles.rubyBtnText}>{rtl ? 'شحن بالبطاقة / Apple Pay' : 'Card / Apple Pay'}</Text>
                </Pressable>
              ) : null}
            </View>
          </>
        ) : (
          <Text style={styles.mutedBody}>
            {rtl
              ? 'فعّل محفظتك غير الاحتجازية عبر Privy بنقرة واحدة لاستقبال وإرسال الدولار (USDC) على شبكة Base فوراً.'
              : 'Activate your non-custodial Privy embedded wallet in 1 tap to send & receive global USD (Circle USDC on Base) with zero seed phrases.'}
          </Text>
        )}

        {/* 1-Tap Privy Embedded Wallet Connect / Sync */}
        {privy.available && (
          <View style={{ gap: 8, marginTop: 6 }}>
            {!privy.authenticated ? (
              <Pressable
                disabled={!privy.ready || busy}
                onPress={() => void privy.loginAndSync().catch((e) => props.onErrorMsg(e instanceof Error ? e.message : 'Privy login error'))}
                style={styles.whiteBtn}
              >
                <Text style={styles.whiteBtnText}>
                  {!privy.ready ? 'Initializing Privy...' : rtl ? 'تفعيل محفظة Privy بنقرة واحدة' : 'Connect Privy Embedded Wallet'}
                </Text>
              </Pressable>
            ) : (
              <View style={styles.btnPair}>
                <Pressable
                  disabled={busy}
                  onPress={async () => {
                    const jwt = await privy.getPrivyAccessToken();
                    if (jwt) await props.onSyncPrivy(jwt, handleInput.trim());
                  }}
                  style={[styles.ghostBtn, { flex: 1, borderColor: 'rgba(52,211,153,0.4)' }]}
                >
                  <Text style={[styles.ghostBtnText, { color: COLORS.positive }]}>
                    {rtl ? 'مزامنة محفظة Privy' : 'Sync Privy Wallet'}
                  </Text>
                </Pressable>
                <Pressable onPress={() => void privy.logoutPrivy()} style={styles.pillBtn}>
                  <Text style={styles.pillBtnText}>{rtl ? 'فصل' : 'Disconnect'}</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        <Pressable onPress={() => { setAddrInput(wallet?.walletAddress ?? privy.embeddedAddress ?? ''); setHandleInput(wallet?.handle?.replace(/^@/, '') ?? ''); setShowManualBind((v) => !v); }} style={{ marginTop: 6, alignSelf: 'center' }}>
          <Text style={styles.linkText}>
            {showManualBind ? (rtl ? 'إخفاء الإعدادات' : 'Hide @handle / manual settings') : (rtl ? 'تعيين @handle أو عنوان يدوي' : 'Set @handle or link external address')}
          </Text>
        </Pressable>
      </View>

      {/* 1-Tap Send Global USD (Base USDC) */}
      {wallet && (
        <View style={styles.glassCard}>
          <Text style={styles.cardHeading}>{rtl ? 'إرسال دولار عالمي (USDC)' : 'Send Global USD (Base USDC)'}</Text>
          <Text style={styles.mutedSmall}>
            {rtl ? 'أرسل إلى أي @handle أو رقم هاتف أو عنوان Base 0x بتوقيع محفظتك مباشرة.' : 'Send to any Fawran @handle, phone number, or Base 0x address — signed directly on your device.'}
          </Text>
          <TextInput
            value={sendToInput}
            onChangeText={setSendToInput}
            placeholder="@handle, 010..., or 0x..."
            placeholderTextColor={COLORS.textSubtle}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <View style={styles.btnPair}>
            <TextInput
              value={sendAmtInput}
              onChangeText={setSendAmtInput}
              placeholder="Amount USD (e.g. 5.00)"
              placeholderTextColor={COLORS.textSubtle}
              keyboardType="decimal-pad"
              style={[styles.input, { flex: 1 }]}
            />
          </View>
          <TextInput
            value={sendMemoInput}
            onChangeText={setSendMemoInput}
            placeholder={rtl ? 'ملاحظة اختيارية' : 'Optional note (e.g. Coffee in Cairo)'}
            placeholderTextColor={COLORS.textSubtle}
            style={styles.input}
          />
          <Pressable
            disabled={busy || sendingUsdc}
            onPress={() => void handleSendUsdc()}
            style={styles.whiteBtn}
          >
            {sendingUsdc ? (
              <ActivityIndicator color={COLORS.bg} />
            ) : (
              <Text style={styles.whiteBtnText}>
                {rtl ? 'إرسال USDC عبر Privy' : 'Sign & Send USD on Base'}
              </Text>
            )}
          </Pressable>
        </View>
      )}

      {/* Set @handle / Manual Address Bind */}
      {showManualBind && (
        <View style={styles.glassCard}>
          <Text style={styles.cardHeading}>{rtl ? 'تحديث @handle أو العنوان' : 'Set @handle / Link External Address'}</Text>
          <TextInput
            value={handleInput}
            onChangeText={setHandleInput}
            placeholder={rtl ? 'اسم المستخدم مثل ahmed_cairo' : 'Choose your @handle (e.g. ahmed_cairo)'}
            placeholderTextColor={COLORS.textSubtle}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <TextInput
            value={addrInput}
            onChangeText={setAddrInput}
            placeholder="0x... (Base EVM wallet address)"
            placeholderTextColor={COLORS.textSubtle}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <Pressable
            disabled={busy}
            onPress={() => void props.onBindWallet(addrInput.trim(), handleInput.trim()).then(() => setShowManualBind(false))}
            style={styles.ghostBtn}
          >
            {busy ? <ActivityIndicator color={COLORS.white} /> : <Text style={styles.ghostBtnText}>{rtl ? 'حفظ' : 'Save Wallet & @handle'}</Text>}
          </Pressable>
        </View>
      )}

      {/* Global Directory Lookup */}
      <View style={styles.glassCard}>
        <Text style={styles.cardHeading}>{rtl ? 'البحث عن مستلم عالمي' : 'Resolve Global Recipient'}</Text>
        <View style={styles.btnPair}>
          <TextInput
            value={lookupInput}
            onChangeText={setLookupInput}
            placeholder="@handle or 010..."
            placeholderTextColor={COLORS.textSubtle}
            autoCapitalize="none"
            style={[styles.input, { flex: 1, marginBottom: 0 }]}
          />
          <Pressable
            disabled={busy || !lookupInput.trim()}
            onPress={async () => {
              const r = await props.onResolveRecipient(lookupInput.trim());
              setResolved(r);
            }}
            style={styles.lookupBtn}
          >
            <Text style={styles.lookupBtnText}>{rtl ? 'بحث' : 'Lookup'}</Text>
          </Pressable>
        </View>
        {resolved && (
          <View style={styles.resolvedBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.resolvedTitle}>{resolved.handle || resolved.phoneMasked || 'External Base Wallet'}</Text>
              <Text style={styles.resolvedAddr} selectable>{resolved.walletAddress}</Text>
            </View>
            <Pressable
              onPress={() => { setSendToInput(resolved.handle || resolved.walletAddress); props.onToast(rtl ? 'تم التحديد للإرسال' : 'Filled recipient for Send'); }}
              style={styles.pillBtn}
            >
              <Text style={styles.pillBtnText}>{rtl ? 'إرسال' : 'Use'}</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Manual Receipt Verification */}
      {wallet && (
        <View style={styles.glassCard}>
          <Text style={styles.cardHeading}>{rtl ? 'توثيق إيصال تحويل يدوي' : 'Verify External Base Receipt'}</Text>
          <TextInput
            value={txHashInput}
            onChangeText={setTxHashInput}
            placeholder="0x... (64-char Base tx hash)"
            placeholderTextColor={COLORS.textSubtle}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <TextInput
            value={txMemoInput}
            onChangeText={setTxMemoInput}
            placeholder={rtl ? 'ملاحظة اختيارية' : 'Optional note'}
            placeholderTextColor={COLORS.textSubtle}
            style={styles.input}
          />
          <Pressable
            disabled={busy || !txHashInput.trim()}
            onPress={() => void props.onRecordTx(txHashInput.trim(), txMemoInput.trim()).then(() => { setTxHashInput(''); setTxMemoInput(''); })}
            style={styles.ghostBtn}
          >
            <Text style={styles.ghostBtnText}>{rtl ? 'تحقق وحفظ الإيصال' : 'Verify & Record Receipt'}</Text>
          </Pressable>
        </View>
      )}

      {/* Verified On-Chain Transfer History */}
      <View style={styles.glassCard}>
        <Text style={styles.cardHeading}>{rtl ? 'تحويلات الدولار الموثّقة' : 'Verified USD Transfers'}</Text>
        {transfers.length === 0 ? (
          <Text style={styles.mutedSmall}>{rtl ? 'لا توجد تحويلات مسجلة بعد' : 'No verified Base USDC transfers recorded yet.'}</Text>
        ) : (
          transfers.map((tx) => {
            const incoming = tx.direction === 'incoming';
            return (
              <Pressable key={tx.id} onPress={() => void Linking.openURL(tx.explorerUrl)} style={styles.txRow}>
                <View style={[styles.txIcon, incoming ? styles.txIconIn : styles.txIconOut]}>
                  {incoming ? <IconArrowIn size={15} color={COLORS.positive} /> : <IconArrowOut size={15} color={COLORS.white} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.txTitle} numberOfLines={1}>
                    {tx.memo || (incoming ? `From ${shortAddr(tx.fromAddress)}` : `To ${shortAddr(tx.toAddress)}`)}
                  </Text>
                  <Text style={styles.txSub} numberOfLines={1}>
                    {tx.chain} · {shortAddr(tx.txHash)} ↗
                  </Text>
                </View>
                <Text style={[styles.txAmt, incoming && { color: COLORS.positive }]}>
                  {incoming ? '+' : '-'}${money(tx.amountMinor)}
                </Text>
              </Pressable>
            );
          })
        )}
      </View>

      <View style={styles.footerNote}>
        <IconLink size={13} color={COLORS.textSubtle} />
        <Text style={styles.footerText}>
          {rtl
            ? 'فوراً لا تحتفظ بمفاتيحك الخاصة — كل التحويلات تتم مباشرة على شبكة Base.'
            : 'Fawran is strictly non-custodial for Global USD — you control your keys, Base settles directly.'}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 110, gap: 14 },
  header: { alignItems: 'center', gap: 12, marginBottom: 2 },
  backBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.glass,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center',
  },
  title: { color: COLORS.white, fontSize: 22, fontWeight: '700', letterSpacing: -0.4 },
  subtitle: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  pillBtn: {
    paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: COLORS.border,
  },
  pillBtnText: { color: COLORS.white, fontSize: 12, fontWeight: '600' },
  glassCard: {
    backgroundColor: COLORS.glass, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 24, padding: 18, gap: 10,
  },
  heroCard: {
    borderColor: 'rgba(52,211,153,0.28)',
    backgroundColor: 'rgba(14, 22, 20, 0.72)',
  },
  badgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  emeraldBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
    backgroundColor: 'rgba(52,211,153,0.14)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.35)',
  },
  emeraldBadgeText: { color: COLORS.positive, fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  custodyTag: { color: COLORS.textSubtle, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  heroAmount: { color: COLORS.white, fontSize: 38, fontWeight: '300', letterSpacing: -1, textAlign: 'center', marginTop: 6 },
  heroUnit: { color: COLORS.textMuted, fontSize: 16, fontWeight: '500' },
  heroMeta: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', marginBottom: 6 },
  cardHeading: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
  mutedSmall: { color: COLORS.textMuted, fontSize: 12.5, lineHeight: 18 },
  mutedBody: { color: COLORS.textMuted, fontSize: 13.5, lineHeight: 20, textAlign: 'center', paddingVertical: 8 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, color: COLORS.white, fontSize: 14,
  },
  btnPair: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  whiteBtn: {
    backgroundColor: COLORS.white, borderRadius: 999, paddingVertical: 13, paddingHorizontal: 16,
    alignItems: 'center', justifyContent: 'center',
  },
  whiteBtnText: { color: COLORS.bg, fontSize: 14, fontWeight: '700' },
  rubyBtn: {
    backgroundColor: 'rgba(225,50,75,0.24)', borderWidth: 1, borderColor: 'rgba(255,95,118,0.48)',
    borderRadius: 999, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center',
  },
  rubyBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  ghostBtn: {
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 999, paddingVertical: 12, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center',
  },
  ghostBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '600' },
  lookupBtn: {
    backgroundColor: COLORS.white, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 12,
  },
  lookupBtnText: { color: COLORS.bg, fontSize: 14, fontWeight: '700' },
  resolvedBox: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16,
    backgroundColor: 'rgba(52,211,153,0.08)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.26)',
  },
  resolvedTitle: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  resolvedAddr: { color: COLORS.positive, fontSize: 11.5, marginTop: 2 },
  linkText: { color: 'rgba(255,255,255,0.68)', fontSize: 12.5, textDecorationLine: 'underline' },
  txRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border,
  },
  txIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  txIconIn: { backgroundColor: 'rgba(52,211,153,0.14)' },
  txIconOut: { backgroundColor: 'rgba(255,255,255,0.08)' },
  txTitle: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  txSub: { color: COLORS.textMuted, fontSize: 11.5, marginTop: 2 },
  txAmt: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  footerNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  footerText: { color: COLORS.textSubtle, fontSize: 11.5, textAlign: 'center', flex: 1 },
});
