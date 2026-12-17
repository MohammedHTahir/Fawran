import React, { useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Tx, WalletPaymentRequest, WalletSummary } from '../api';
import { MiniCardBadge } from '../components/AuroraBackground';
import { GlassSurface } from '../components/GlassSurface';
import {
  IconArrowIn, IconArrowOut, IconBell, IconChevronDown, IconEye, IconGrid,
  IconLink, IconMore, IconPlus, IconQr, IconReceive, IconSearch, IconSend, IconSliders, IconSwap,
} from '../components/Icons';
import { Copy, formatTxSubtitle, Lang, money, moneyParts } from '../i18n';
import { COLORS, CURRENCY_SYMBOLS } from '../theme';

interface HomeScreenProps {
  lang: Lang;
  w: Copy;
  rtl: boolean;
  phone: string;
  handle?: string | null;
  unifiedUsd?: boolean;
  displayCurrency?: string;
  usdRates?: Record<string, number>;
  contacts?: Array<{ handle: string | null; label: string; identifier: string; walletAddress: string }>;
  balance: number;
  balanceVisible: boolean;
  currency: string;
  wallets: WalletSummary[];
  tx: Tx[];
  paymentRequests: WalletPaymentRequest[];
  refreshing: boolean;
  onRefresh: () => void;
  onToggleBalanceVisible: () => void;
  onSelectCurrency: (code: string) => void;
  onOpenSend: (prefillPhone?: string) => void;
  onOpenReceive: () => void;
  onOpenTopup: () => void;
  onOpenLink: () => void;
  onOpenBusiness: () => void;
  onOpenActivity: () => void;
  onSelectTx: (item: Tx) => void;
}

const CURRENCIES = ['EGP', 'AED', 'SAR', 'GBP', 'USD'];
const AVATAR_TONES = ['#6D343F', '#324869', '#2E564B', '#553D6E'];

export function HomeScreen(props: HomeScreenProps) {
  const { w, rtl, balance, balanceVisible, currency, wallets, tx, paymentRequests, refreshing } = props;
  const [currencyModal, setCurrencyModal] = useState(false);
  const [moreModal, setMoreModal] = useState(false);

  const parts = moneyParts(balance);
  const sym = CURRENCY_SYMBOLS[currency];
  const prefixSymbol = sym === '$' || sym === '£' ? sym : '';
  const suffixCode = prefixSymbol ? '' : ` ${currency}`;
  const pendingIncoming = paymentRequests.filter((r) => r.direction === 'incoming' && r.status === 'pending').length;

  const quickPeople = Array.from(
    new Set([
      ...paymentRequests.map((r) => r.counterparty_phone),
      props.phone.includes('11112222') ? '01022223333' : '01011112222',
      '01012345678',
    ]),
  ).slice(0, 4);

  const txLabel = (x: Tx) =>
    x.kind === 'topup' ? w.kTopup : x.kind === 'link_payment' ? w.kLink : x.amount >= 0 ? w.kReceive : w.kSend;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={props.onRefresh} tintColor={COLORS.white} />}
      >
        {/* Centered Clustered Ruby-Frosted Top Bar (exact match to center mockup) */}
        <View style={[styles.topCluster, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={w.business} onPress={props.onOpenBusiness}>
            <GlassSurface variant="pill" radius={20} style={styles.topIconCircle}>
              <IconGrid size={17} color="rgba(255,255,255,0.9)" strokeWidth={1.55} />
            </GlassSurface>
          </Pressable>

          <Pressable accessibilityRole="button" onPress={props.onOpenBusiness}>
            <GlassSurface variant="pill" radius={21} style={styles.personalPill}>
              <View style={styles.avatarRing}>
                <Text style={styles.avatarRingText}>{((props.handle?.replace(/^@/, '') || props.phone).slice(0, 2) || 'F').toUpperCase()}</Text>
              </View>
              <Text style={styles.personalText} numberOfLines={1}>{props.handle || w.personal}</Text>
              <View style={styles.tinyDot} />
            </GlassSurface>
          </Pressable>

          <Pressable accessibilityRole="button" accessibilityLabel={w.request} onPress={props.onOpenReceive}>
            <GlassSurface variant="pill" radius={20} style={styles.topIconCircle}>
              <IconBell size={17} color="rgba(255,255,255,0.9)" strokeWidth={1.55} />
              {pendingIncoming > 0 && <View style={styles.notifDot} />}
            </GlassSurface>
          </Pressable>
        </View>

        {/* Hero Balance Block (light/regular typography + mini card thumbnail) */}
        <View style={styles.balanceHero}>
          <Pressable accessibilityRole="button" onPress={() => setCurrencyModal(true)} style={styles.balanceSubRow}>
            <Text style={styles.balanceLabel}>{w.balance}</Text>
            <MiniCardBadge />
            <IconChevronDown size={12} color="rgba(255,255,255,0.55)" />
          </Pressable>

          <View style={styles.balanceNumRow}>
            {balanceVisible ? (
              <Text style={styles.balanceWhole} numberOfLines={1} adjustsFontSizeToFit>
                {parts.sign}{prefixSymbol}{parts.whole}
                <Text style={styles.balanceDec}>.{parts.dec}</Text>
                {suffixCode ? <Text style={styles.balanceCur}>{suffixCode}</Text> : null}
              </Text>
            ) : (
              <Text style={styles.balanceWhole}>••••••</Text>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={balanceVisible ? 'Hide balance' : 'Show balance'}
              onPress={props.onToggleBalanceVisible}
              style={styles.eyeTouch}
            >
              <IconEye size={17} color="rgba(255,255,255,0.48)" strokeWidth={1.5} off={!balanceVisible} />
            </Pressable>
          </View>
          {props.unifiedUsd && balanceVisible && props.displayCurrency && props.displayCurrency !== 'USD' && props.usdRates?.[props.displayCurrency] ? (
            <Pressable onPress={() => setCurrencyModal(true)} style={{ marginTop: 6, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' }}>
              <Text style={{ color: 'rgba(255,255,255,0.68)', fontSize: 12.5, fontWeight: '500' }}>
                ≈ {money(Math.round(balance * props.usdRates[props.displayCurrency]))} {props.displayCurrency}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Tight 2x2 Faded-Rim Glass Action Grid (exact shade & lighting of center mockup) */}
        <View style={styles.gridWrap}>
          <View style={styles.gridRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => props.onOpenSend()}
              style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.78 }]}
            >
              <GlassSurface variant="tileTL" radius={22} style={styles.tile}>
                <IconSend size={19} color="rgba(255,255,255,0.88)" strokeWidth={1.45} />
                <Text style={styles.tileLabel}>{w.send}</Text>
              </GlassSurface>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={props.onOpenReceive}
              style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.78 }]}
            >
              <GlassSurface variant="tileTR" radius={22} style={styles.tile}>
                <IconReceive size={19} color="rgba(255,255,255,0.88)" strokeWidth={1.45} />
                <Text style={styles.tileLabel}>{w.receive}</Text>
              </GlassSurface>
            </Pressable>
          </View>

          <View style={styles.gridRow}>
            <Pressable
              accessibilityRole="button"
              onPress={props.unifiedUsd || currency === 'EGP' ? props.onOpenTopup : props.onOpenLink}
              style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.78 }]}
            >
              <GlassSurface variant="tileBL" radius={22} style={styles.tile}>
                {props.unifiedUsd || currency === 'EGP' ? (
                  <IconSwap size={19} color="rgba(255,255,255,0.86)" strokeWidth={1.45} />
                ) : (
                  <IconLink size={19} color="rgba(255,255,255,0.86)" strokeWidth={1.45} />
                )}
                <Text style={styles.tileLabel}>{props.unifiedUsd || currency === 'EGP' ? w.add : w.link}</Text>
              </GlassSurface>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setMoreModal(true)}
              style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.78 }]}
            >
              <GlassSurface variant="tileBR" radius={22} style={styles.tile}>
                <IconMore size={19} color="rgba(255,255,255,0.86)" />
                <Text style={styles.tileLabel}>{w.more}</Text>
              </GlassSurface>
            </Pressable>
          </View>
        </View>

        {/* Quick Actions Horizontal Rail */}
        <View style={styles.quickBlock}>
          <Text style={[styles.quickHeading, { textAlign: rtl ? 'right' : 'left' }]}>{w.quickActions}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRail}>
            <Pressable accessibilityRole="button" onPress={props.onOpenLink} style={styles.quickItem}>
              <GlassSurface variant="card" radius={29} style={styles.quickCircle}>
                <IconPlus size={20} color="rgba(255,255,255,0.88)" strokeWidth={1.6} />
              </GlassSurface>
              <Text style={styles.quickCaption} numberOfLines={1}>{w.link}</Text>
            </Pressable>

            <Pressable accessibilityRole="button" onPress={props.onOpenReceive} style={styles.quickItem}>
              <View style={[styles.quickAvatar, { backgroundColor: '#241722' }]}>
                <IconQr size={19} color="rgba(255,255,255,0.9)" strokeWidth={1.55} />
              </View>
              <Text style={styles.quickCaption} numberOfLines={1}>{rtl ? 'رمزي' : 'My QR'}</Text>
            </Pressable>

            {props.unifiedUsd && props.contacts && props.contacts.length > 0
              ? props.contacts.map((c, idx) => (
                  <Pressable key={c.walletAddress} accessibilityRole="button" onPress={() => props.onOpenSend(c.identifier)} style={styles.quickItem}>
                    <View style={[styles.quickAvatar, { backgroundColor: AVATAR_TONES[idx % AVATAR_TONES.length] }]}>
                      <Text style={styles.quickInitials}>{(c.label.replace(/^@/, '').slice(0, 2) || 'F').toUpperCase()}</Text>
                    </View>
                    <Text style={styles.quickCaption} numberOfLines={1}>{c.label}</Text>
                  </Pressable>
                ))
              : quickPeople.map((p, idx) => {
                  const short = p.replace(/^\+20/, '0');
                  return (
                    <Pressable key={p} accessibilityRole="button" onPress={() => props.onOpenSend(short)} style={styles.quickItem}>
                      <View style={[styles.quickAvatar, { backgroundColor: AVATAR_TONES[idx % AVATAR_TONES.length] }]}>
                        <Text style={styles.quickInitials}>{short.slice(-2)}</Text>
                      </View>
                      <Text style={styles.quickCaption} numberOfLines={1}>••{short.slice(-4)}</Text>
                    </Pressable>
                  );
                })}
          </ScrollView>
        </View>

        {/* Full-Width Matte Dark Bottom Transactions Sheet (matches bottom half of center mockup) */}
        <View style={styles.txSheet}>
          <View style={styles.grabber} />
          <View style={[styles.txTopRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Text style={styles.txTitle}>{w.transactions}</Text>
            <View style={styles.txActionIcons}>
              <Pressable accessibilityRole="button" onPress={props.onOpenActivity}>
                <GlassSurface variant="card" radius={17} style={styles.txCircleIcon}>
                  <IconSearch size={14} color="rgba(255,255,255,0.78)" strokeWidth={1.6} />
                </GlassSurface>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={props.onOpenActivity}>
                <GlassSurface variant="card" radius={17} style={styles.txCircleIcon}>
                  <IconSliders size={14} color="rgba(255,255,255,0.78)" strokeWidth={1.6} />
                </GlassSurface>
              </Pressable>
            </View>
          </View>

          {tx.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyLabel}>{w.none}</Text>
            </View>
          ) : (
            <>
              <Text style={[styles.dateGroup, { textAlign: rtl ? 'right' : 'left' }]}>{w.recent}</Text>
              {tx.slice(0, 6).map((item) => {
                const incoming = item.amount >= 0;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={() => props.onSelectTx(item)}
                    style={({ pressed }) => [
                      styles.txRow,
                      { flexDirection: rtl ? 'row-reverse' : 'row' },
                      pressed && { opacity: 0.65 },
                    ]}
                  >
                    <View style={[styles.txIcon, incoming ? styles.txIconIn : styles.txIconOut]}>
                      {incoming ? <IconArrowIn size={15} color={COLORS.positive} /> : <IconArrowOut size={15} color="rgba(255,255,255,0.85)" />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.txName, { textAlign: rtl ? 'right' : 'left' }]} numberOfLines={1}>
                        {txLabel(item)}
                      </Text>
                      <Text style={[styles.txDate, { textAlign: rtl ? 'right' : 'left' }]} numberOfLines={1}>
                        {formatTxSubtitle(item.memo, item.createdAt, props.lang)}
                      </Text>
                    </View>
                    <Text style={[styles.txAmt, incoming && { color: COLORS.positive }]}>
                      {incoming ? '+' : ''}{money(item.amount)} <Text style={styles.txCur}>{item.currency || currency}</Text>
                    </Text>
                  </Pressable>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>

      {/* Currency Wallet Picker Modal */}
      <Modal visible={currencyModal} transparent animationType="fade" onRequestClose={() => setCurrencyModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setCurrencyModal(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <View style={styles.grabber} />
            <Text style={styles.modalTitle}>{rtl ? 'محافظ العملات' : 'Select wallet currency'}</Text>
            {CURRENCIES.map((code) => {
              const owned = wallets.find((x) => x.currency === code);
              const active = currency === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => {
                    setCurrencyModal(false);
                    props.onSelectCurrency(code);
                  }}
                  style={[styles.modalRow, active && styles.modalRowActive]}
                >
                  <View>
                    <Text style={styles.modalRowTitle}>{code}</Text>
                    <Text style={styles.modalRowSub}>
                      {owned ? `${money(owned.balance)} ${code}` : rtl ? 'اضغط لإنشاء محفظة' : 'Tap to create wallet'}
                    </Text>
                  </View>
                  <Text style={[styles.modalBadge, active && { color: COLORS.white }]}>
                    {active ? (rtl ? 'الحالية' : 'Active') : owned ? '›' : '+'}
                  </Text>
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* More Actions Sheet */}
      <Modal visible={moreModal} transparent animationType="fade" onRequestClose={() => setMoreModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setMoreModal(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <View style={styles.grabber} />
            <Text style={styles.modalTitle}>{w.more}</Text>
            {[
              { label: w.link, sub: rtl ? 'إنشاء رابط دفع بصفحة ويب فورية' : 'Create a real hosted web payment link', onPress: props.onOpenLink },
              { label: w.request, sub: rtl ? 'طلب مبلغ من شخص آخر' : 'Request money from another Fawran user', onPress: props.onOpenReceive },
              { label: w.business, sub: rtl ? 'إدارة الحساب التجاري والفروع' : 'Merchant hub, KYB, stores & analytics', onPress: props.onOpenBusiness },
            ].map((action) => (
              <Pressable
                key={action.label}
                onPress={() => {
                  setMoreModal(false);
                  action.onPress();
                }}
                style={styles.modalRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalRowTitle}>{action.label}</Text>
                  <Text style={styles.modalRowSub}>{action.sub}</Text>
                </View>
                <Text style={styles.modalBadge}>›</Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
  },
  topCluster: {
    paddingTop: 10,
    paddingBottom: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  topIconCircle: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#F43F5E',
  },
  personalPill: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 5,
    paddingRight: 14,
  },
  avatarRing: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#5B2531',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRingText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },
  personalText: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 13,
    fontWeight: '400',
  },
  tinyDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  balanceHero: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 22,
  },
  balanceSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 8,
  },
  balanceLabel: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 13,
    fontWeight: '400',
  },
  balanceNumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  balanceWhole: {
    color: COLORS.white,
    fontSize: 38,
    fontWeight: '400',
    letterSpacing: -0.9,
  },
  balanceDec: {
    color: 'rgba(255,255,255,0.36)',
    fontSize: 36,
    fontWeight: '300',
  },
  balanceCur: {
    color: 'rgba(255,255,255,0.52)',
    fontSize: 18,
    fontWeight: '400',
  },
  eyeTouch: {
    padding: 4,
  },
  gridWrap: {
    paddingHorizontal: 16,
    gap: 7,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 7,
  },
  tile: {
    height: 102,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  tileLabel: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 13,
    fontWeight: '400',
  },
  quickBlock: {
    marginTop: 24,
    marginBottom: 18,
  },
  quickHeading: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 15,
    fontWeight: '500',
    paddingHorizontal: 18,
    marginBottom: 13,
  },
  quickRail: {
    paddingHorizontal: 18,
    gap: 15,
  },
  quickItem: {
    alignItems: 'center',
    width: 60,
    gap: 7,
  },
  quickCircle: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAvatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickInitials: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '600',
  },
  quickCaption: {
    color: 'rgba(255,255,255,0.52)',
    fontSize: 11,
    fontWeight: '400',
  },
  txSheet: {
    flex: 1,
    backgroundColor: '#15161C',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 116,
    minHeight: 240,
  },
  grabber: {
    width: 30,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  txTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  txTitle: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '500',
  },
  txActionIcons: {
    flexDirection: 'row',
    gap: 8,
  },
  txCircleIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateGroup: {
    color: 'rgba(255,255,255,0.34)',
    fontSize: 11.5,
    fontWeight: '400',
    marginBottom: 6,
  },
  txRow: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  txIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txIconIn: {
    backgroundColor: 'rgba(52,211,153,0.12)',
  },
  txIconOut: {
    backgroundColor: 'rgba(255,255,255,0.055)',
  },
  txName: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    fontWeight: '500',
  },
  txDate: {
    color: 'rgba(255,255,255,0.42)',
    fontSize: 11.5,
    marginTop: 2,
  },
  txAmt: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 14,
    fontWeight: '500',
  },
  txCur: {
    color: 'rgba(255,255,255,0.42)',
    fontSize: 11,
  },
  emptyWrap: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 13.5,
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
  modalTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 15,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  modalRowActive: {
    backgroundColor: 'rgba(184,41,61,0.20)',
  },
  modalRowTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '600',
  },
  modalRowSub: {
    color: 'rgba(255,255,255,0.48)',
    fontSize: 12,
    marginTop: 2,
  },
  modalBadge: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 13.5,
    fontWeight: '600',
  },
});
