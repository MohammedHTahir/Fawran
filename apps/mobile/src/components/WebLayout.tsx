import React, { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { DirectoryContact, RewardSummary, Tx, WalletPaymentRequest, WalletSummary } from '../api';
import { MiniCardBadge } from './AuroraBackground';
import {
  FawranMark, IconArrowIn, IconArrowOut, IconBell, IconBriefcase, IconChart,
  IconChevronDown, IconEye, IconHome, IconLink, IconPlus, IconQr, IconReceive,
  IconSearch, IconSend, IconSettings, IconSparkle, IconSwap,
} from './Icons';
import { Copy, formatTxSubtitle, Lang, money, moneyParts } from '../i18n';
import { COLORS, CURRENCY_SYMBOLS } from '../theme';

const CURRENCIES = ['USD', 'EGP', 'AED', 'SAR', 'GBP'] as const;
const AVATAR_TONES = ['#6E3B42', '#3B4D6B', '#4B3E66', '#2F5B50', '#6B4E3B'];

export function useIsDesktopWeb(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= 920;
}

export type WebNavKey = 'home' | 'send' | 'link' | 'request' | 'activity' | 'rewards' | 'business' | 'account';

interface WebAppShellProps {
  activeNav: WebNavKey;
  title: string;
  subtitle: string;
  lang: Lang;
  w: Copy;
  rtl: boolean;
  identity: string;
  subIdentity: string;
  walletAddress?: string | null;
  pendingRequests: number;
  unifiedUsd: boolean;
  onNavigate: (nav: WebNavKey) => void;
  onOpenTopup: () => void;
  onRefresh: () => void;
  onSetLang: (l: Lang) => void;
  onLogout: () => void;
  onToast: (t: string) => void;
  children: React.ReactNode;
}

export function WebAppShell(props: WebAppShellProps) {
  const { activeNav, title, subtitle, w, rtl, identity, subIdentity, walletAddress, pendingRequests, unifiedUsd } = props;

  const navItems: Array<{ id: WebNavKey; label: string; icon: (active: boolean) => React.ReactNode; badge?: number }> = [
    { id: 'home', label: rtl ? 'نظرة عامة' : 'Overview', icon: (a) => <IconHome size={18} color={a ? '#fff' : 'rgba(255,255,255,0.52)'} filled={a} /> },
    { id: 'send', label: w.send, icon: (a) => <IconSend size={17} color={a ? '#fff' : 'rgba(255,255,255,0.52)'} strokeWidth={1.6} /> },
    { id: 'link', label: w.link, icon: (a) => <IconLink size={17} color={a ? '#fff' : 'rgba(255,255,255,0.52)'} strokeWidth={1.6} /> },
    { id: 'request', label: rtl ? 'استلام و QR' : 'Receive & QR', icon: (a) => <IconQr size={17} color={a ? '#fff' : 'rgba(255,255,255,0.52)'} strokeWidth={1.6} />, badge: pendingRequests },
    { id: 'activity', label: w.activity, icon: (a) => <IconChart size={17} color={a ? '#fff' : 'rgba(255,255,255,0.52)'} strokeWidth={1.6} /> },
    { id: 'rewards', label: w.rewards, icon: (a) => <IconSparkle size={17} color={a ? '#fff' : 'rgba(255,255,255,0.52)'} strokeWidth={1.6} /> },
    { id: 'business', label: w.business, icon: (a) => <IconBriefcase size={17} color={a ? '#fff' : 'rgba(255,255,255,0.52)'} strokeWidth={1.6} /> },
    { id: 'account', label: w.account, icon: (a) => <IconSettings size={17} color={a ? '#fff' : 'rgba(255,255,255,0.52)'} strokeWidth={1.6} /> },
  ];

  return (
    <View style={[styles.shellRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
      {/* Fixed Left Desktop Navigation Sidebar */}
      <View style={[styles.sidebar, rtl ? { borderLeftWidth: 1, borderRightWidth: 0 } : null]}>
        <Pressable onPress={() => props.onNavigate('home')} style={[styles.brandRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={styles.brandIconWrap}>
            <FawranMark size={24} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.brandTitle}>Fawran</Text>
            <Text style={styles.brandBadge}>{unifiedUsd ? 'GLOBAL USD' : 'EGYPT PAY'}</Text>
          </View>
        </Pressable>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.navList} showsVerticalScrollIndicator={false}>
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => props.onNavigate(item.id)}
                style={({ hovered, pressed }: any) => [
                  styles.navItem,
                  { flexDirection: rtl ? 'row-reverse' : 'row' },
                  active && styles.navItemActive,
                  !active && hovered && styles.navItemHover,
                  pressed && { opacity: 0.78 },
                ]}
              >
                {active && <View style={[styles.navAccentBar, rtl ? { left: undefined, right: 0 } : null]} />}
                {item.icon(active)}
                <Text style={[styles.navLabel, active && styles.navLabelActive]} numberOfLines={1}>
                  {item.label}
                </Text>
                {item.badge ? (
                  <View style={styles.navBadge}>
                    <Text style={styles.navBadgeText}>{item.badge}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Bottom Sidebar Profile & Controls */}
        <View style={styles.sidebarFooter}>
          <View style={[styles.userCard, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <View style={styles.userAvatar}>
              <Text style={styles.userAvatarText}>{(identity.replace(/^@/, '').slice(0, 2) || 'F').toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.userName} numberOfLines={1}>{identity}</Text>
              <Text style={styles.userSub} numberOfLines={1}>{subIdentity}</Text>
            </View>
          </View>

          {walletAddress ? (
            <Pressable
              onPress={() => void Clipboard.setStringAsync(walletAddress).then(() => props.onToast(rtl ? 'تم نسخ العنوان' : 'Wallet address copied'))}
              style={styles.addrChip}
            >
              <View style={styles.greenDot} />
              <Text style={styles.addrChipText} numberOfLines={1}>
                {walletAddress.slice(0, 8)}...{walletAddress.slice(-6)}
              </Text>
              <Text style={styles.addrCopyLabel}>{rtl ? 'نسخ' : 'Copy'}</Text>
            </Pressable>
          ) : null}

          <View style={styles.footerBtns}>
            <Pressable onPress={() => props.onSetLang(rtl ? 'en' : 'ar')} style={styles.footerMiniBtn}>
              <Text style={styles.footerMiniText}>{rtl ? 'English' : 'العربية'}</Text>
            </Pressable>
            <Pressable onPress={props.onLogout} style={[styles.footerMiniBtn, { borderColor: 'rgba(248,113,113,0.28)' }]}>
              <Text style={[styles.footerMiniText, { color: '#FCA5A5' }]}>{w.logout}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Main Desktop Content Column */}
      <View style={styles.mainCol}>
        {/* Top Desktop Header Bar */}
        <View style={[styles.topBar, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.pageTitle, { textAlign: rtl ? 'right' : 'left' }]}>{title}</Text>
            <Text style={[styles.pageSub, { textAlign: rtl ? 'right' : 'left' }]}>{subtitle}</Text>
          </View>

          <View style={[styles.topActions, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <Pressable onPress={props.onRefresh} style={({ hovered }: any) => [styles.topGhostBtn, hovered && styles.topGhostBtnHover]}>
              <Text style={styles.topGhostText}>{rtl ? 'تحديث ↻' : 'Refresh ↻'}</Text>
            </Pressable>
            <Pressable onPress={props.onOpenTopup} style={({ hovered }: any) => [styles.topGhostBtn, hovered && styles.topGhostBtnHover]}>
              <IconPlus size={14} color="#FFFFFF" strokeWidth={2} />
              <Text style={styles.topGhostText}>{w.add}</Text>
            </Pressable>
            <Pressable onPress={() => props.onNavigate('link')} style={({ hovered }: any) => [styles.topGhostBtn, hovered && styles.topGhostBtnHover]}>
              <IconLink size={14} color="#FFFFFF" strokeWidth={1.8} />
              <Text style={styles.topGhostText}>{w.link}</Text>
            </Pressable>
            <Pressable onPress={() => props.onNavigate('send')} style={({ hovered }: any) => [styles.topPrimaryBtn, hovered && { opacity: 0.9 }]}>
              <IconSend size={14} color="#070709" strokeWidth={2} />
              <Text style={styles.topPrimaryText}>{w.sendMoney}</Text>
            </Pressable>
          </View>
        </View>

        {/* Scrollable Workspace Content */}
        <View style={styles.contentFrame}>{props.children}</View>
      </View>
    </View>
  );
}

/* ─────────────────────────── Desktop Bento Home Dashboard ─────────────────────────── */
export function WebHomeDashboard(props: {
  lang: Lang;
  w: Copy;
  rtl: boolean;
  phone: string;
  handle?: string | null;
  walletAddress?: string | null;
  unifiedUsd: boolean;
  displayCurrency: string;
  usdRates?: Record<string, number>;
  contacts: DirectoryContact[];
  balance: number;
  balanceVisible: boolean;
  currency: string;
  wallets: WalletSummary[];
  tx: Tx[];
  rewards: RewardSummary | null;
  paymentRequests: WalletPaymentRequest[];
  onToggleBalanceVisible: () => void;
  onSelectCurrency: (code: string) => void;
  onOpenSend: (prefill?: string) => void;
  onOpenReceive: () => void;
  onOpenTopup: () => void;
  onOpenLink: () => void;
  onOpenActivity: () => void;
  onOpenRewards: () => void;
  onSelectTx: (t: Tx) => void;
  onToast: (t: string) => void;
}) {
  const { w, rtl, balance, balanceVisible, currency, tx, paymentRequests, contacts, unifiedUsd, displayCurrency, usdRates, rewards, walletAddress } = props;
  const [currencyModal, setCurrencyModal] = useState(false);

  const parts = moneyParts(balance);
  const symbol = CURRENCY_SYMBOLS[currency] ?? '';
  const prefixSymbol = symbol === '$' || symbol === '£' ? symbol : '';
  const suffixCode = prefixSymbol ? ` ${currency}` : ` ${currency}`;
  const pendingIncoming = paymentRequests.filter((r) => r.direction === 'incoming' && r.status === 'pending').length;

  const incomingTotal = tx.filter((x) => x.amount > 0).reduce((s, x) => s + x.amount, 0);
  const outgoingTotal = tx.filter((x) => x.amount < 0).reduce((s, x) => s + Math.abs(x.amount), 0);

  const txLabel = (x: Tx) =>
    x.kind === 'topup' ? w.kTopup : x.kind === 'link_payment' ? w.kLink : x.amount >= 0 ? w.kReceive : w.kSend;

  return (
    <ScrollView contentContainerStyle={styles.dashScroll} showsVerticalScrollIndicator={false}>
      <View style={styles.dashContainer}>
        {/* TOP BENTO ROW: Hero Balance (Left 7/12) + Quick Send & Stats (Right 5/12) */}
        <View style={[styles.bentoRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          {/* Hero Balance Card */}
          <View style={[styles.bentoCard, styles.heroBalanceCard, { flex: 7 }]}>
            <View style={[styles.cardHeaderRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <Pressable onPress={() => setCurrencyModal(true)} style={styles.curSelectorPill}>
                <MiniCardBadge />
                <Text style={styles.curSelectorText}>
                  {unifiedUsd ? `${currency} · ${rtl ? 'عرض' : 'Display'}: ${displayCurrency}` : `${w.balance} · ${currency}`}
                </Text>
                <IconChevronDown size={12} color="rgba(255,255,255,0.65)" />
              </Pressable>

              <Pressable onPress={props.onToggleBalanceVisible} style={styles.iconPill}>
                <IconEye size={16} color="rgba(255,255,255,0.7)" off={!balanceVisible} />
              </Pressable>
            </View>

            <View style={styles.heroAmountBlock}>
              {balanceVisible ? (
                <Text style={styles.heroAmountText}>
                  {parts.sign}{prefixSymbol}{parts.whole}
                  <Text style={styles.heroDec}>.{parts.dec}</Text>
                  <Text style={styles.heroCur}>{suffixCode}</Text>
                </Text>
              ) : (
                <Text style={styles.heroAmountText}>••••••••</Text>
              )}

              {unifiedUsd && balanceVisible && displayCurrency !== 'USD' && usdRates?.[displayCurrency] ? (
                <Text style={styles.heroFxSub}>
                  ≈ {money(Math.round(balance * usdRates[displayCurrency]))} {displayCurrency} {rtl ? '(سعر الصرف المباشر)' : 'live equivalent'}
                </Text>
              ) : (
                <Text style={styles.heroFxSub}>
                  {unifiedUsd
                    ? rtl ? 'رصيد دولار عالمي غير احتجازي · تحديث تلقائي كل 5 ثوانٍ' : 'Self-custody Global USD · Live auto-sync active'
                    : rtl ? 'رصيد متاح فوري للتحويل والروابط' : 'Instant available balance for transfers & links'}
                </Text>
              )}
            </View>

            {/* Desktop Inline Action Strip */}
            <View style={styles.heroActionStrip}>
              <Pressable onPress={() => props.onOpenSend()} style={({ hovered }: any) => [styles.heroWhiteAction, hovered && { opacity: 0.9 }]}>
                <IconSend size={16} color="#070709" strokeWidth={2} />
                <Text style={styles.heroWhiteActionText}>{w.send}</Text>
              </Pressable>
              <Pressable onPress={props.onOpenTopup} style={({ hovered }: any) => [styles.heroGlassAction, hovered && styles.heroGlassActionHover]}>
                <IconSwap size={16} color="#FFFFFF" strokeWidth={1.6} />
                <Text style={styles.heroGlassActionText}>{w.add}</Text>
              </Pressable>
              <Pressable onPress={props.onOpenLink} style={({ hovered }: any) => [styles.heroGlassAction, hovered && styles.heroGlassActionHover]}>
                <IconLink size={16} color="#FFFFFF" strokeWidth={1.6} />
                <Text style={styles.heroGlassActionText}>{w.link}</Text>
              </Pressable>
              <Pressable onPress={props.onOpenReceive} style={({ hovered }: any) => [styles.heroGlassAction, hovered && styles.heroGlassActionHover]}>
                <IconReceive size={16} color="#FFFFFF" strokeWidth={1.6} />
                <Text style={styles.heroGlassActionText}>{w.receive}</Text>
              </Pressable>
            </View>
          </View>

          {/* Right Column: Quick Stats + Quick Send Contacts */}
          <View style={{ flex: 5, gap: 16 }}>
            <View style={styles.miniStatsRow}>
              <View style={[styles.bentoCard, styles.miniStatCard]}>
                <Text style={styles.miniStatLabel}>{w.moneyIn}</Text>
                <Text style={[styles.miniStatVal, { color: COLORS.positive }]}>
                  +{prefixSymbol}{money(incomingTotal)} <Text style={styles.miniStatCur}>{currency}</Text>
                </Text>
              </View>
              <View style={[styles.bentoCard, styles.miniStatCard]}>
                <Text style={styles.miniStatLabel}>{w.moneyOut}</Text>
                <Text style={styles.miniStatVal}>
                  -{prefixSymbol}{money(outgoingTotal)} <Text style={styles.miniStatCur}>{currency}</Text>
                </Text>
              </View>
            </View>

            <View style={[styles.bentoCard, { flex: 1, justifyContent: 'space-between' }]}>
              <View style={[styles.cardHeaderRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Text style={styles.sectionTitle}>{w.quickActions}</Text>
                {pendingIncoming > 0 && (
                  <Pressable onPress={props.onOpenReceive} style={styles.pendingPill}>
                    <IconBell size={12} color="#FCA5A5" />
                    <Text style={styles.pendingPillText}>
                      {pendingIncoming} {rtl ? 'طلب معلق' : 'pending'}
                    </Text>
                  </Pressable>
                )}
              </View>

              <View style={styles.contactGrid}>
                {contacts.length > 0 ? (
                  contacts.slice(0, 5).map((c, idx) => (
                    <Pressable key={c.walletAddress} onPress={() => props.onOpenSend(c.identifier)} style={({ hovered }: any) => [styles.contactChip, hovered && styles.contactChipHover]}>
                      <View style={[styles.contactAvatar, { backgroundColor: AVATAR_TONES[idx % AVATAR_TONES.length] }]}>
                        <Text style={styles.contactInitials}>{(c.label.replace(/^@/, '').slice(0, 2) || 'F').toUpperCase()}</Text>
                      </View>
                      <Text style={styles.contactName} numberOfLines={1}>{c.label}</Text>
                    </Pressable>
                  ))
                ) : (
                  <Pressable onPress={() => props.onOpenSend()} style={({ hovered }: any) => [styles.contactChip, hovered && styles.contactChipHover]}>
                    <View style={[styles.contactAvatar, { backgroundColor: '#4A2530' }]}>
                      <IconSend size={14} color="#fff" />
                    </View>
                    <Text style={styles.contactName}>{rtl ? 'إرسال جديد' : 'New Transfer'}</Text>
                  </Pressable>
                )}
                <Pressable onPress={props.onOpenLink} style={({ hovered }: any) => [styles.contactChip, hovered && styles.contactChipHover]}>
                  <View style={[styles.contactAvatar, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                    <IconPlus size={15} color="#fff" />
                  </View>
                  <Text style={styles.contactName}>{w.link}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>

        {/* BOTTOM BENTO ROW: Transactions Table (Left 8/12) + Wallet Identity & Rewards (Right 4/12) */}
        <View style={[styles.bentoRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
          {/* Desktop Transactions Table */}
          <View style={[styles.bentoCard, { flex: 8 }]}>
            <View style={[styles.cardHeaderRow, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 14 }]}>
              <Text style={styles.sectionTitle}>{w.transactions}</Text>
              <Pressable onPress={props.onOpenActivity} style={styles.viewAllBtn}>
                <IconSearch size={13} color="rgba(255,255,255,0.75)" />
                <Text style={styles.viewAllText}>{rtl ? 'عرض الكل' : 'View all'}</Text>
              </Pressable>
            </View>

            {tx.length === 0 ? (
              <View style={styles.emptyTable}>
                <Text style={styles.emptyTableText}>{w.none}</Text>
                <Pressable onPress={props.onOpenTopup} style={[styles.topGhostBtn, { marginTop: 10 }]}>
                  <Text style={styles.topGhostText}>{rtl ? 'أضف رصيداً للبدء' : 'Add money to get started'}</Text>
                </Pressable>
              </View>
            ) : (
              <View>
                <View style={[styles.tableHead, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                  <Text style={[styles.th, { flex: 2.2 }]}>{rtl ? 'العملية' : 'Transaction'}</Text>
                  <Text style={[styles.th, { flex: 1.5 }]}>{rtl ? 'التفاصيل' : 'Details'}</Text>
                  <Text style={[styles.th, { flex: 0.9 }]}>{rtl ? 'الحالة' : 'Status'}</Text>
                  <Text style={[styles.th, { flex: 1.1, textAlign: rtl ? 'left' : 'right' }]}>{w.amount}</Text>
                </View>

                {tx.slice(0, 7).map((item) => {
                  const incoming = item.amount >= 0;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => props.onSelectTx(item)}
                      style={({ hovered }: any) => [
                        styles.tableRow,
                        { flexDirection: rtl ? 'row-reverse' : 'row' },
                        hovered && styles.tableRowHover,
                      ]}
                    >
                      <View style={{ flex: 2.2, flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
                        <View style={[styles.txIcon, incoming ? styles.txIconIn : styles.txIconOut]}>
                          {incoming ? <IconArrowIn size={15} color={COLORS.positive} /> : <IconArrowOut size={15} color="#fff" />}
                        </View>
                        <Text style={styles.txName} numberOfLines={1}>{txLabel(item)}</Text>
                      </View>
                      <Text style={[styles.txSubCell, { flex: 1.5 }]} numberOfLines={1}>
                        {formatTxSubtitle(item.memo, item.createdAt, props.lang)}
                      </Text>
                      <View style={{ flex: 0.9, alignItems: rtl ? 'flex-end' : 'flex-start' }}>
                        <View style={styles.statusDone}>
                          <Text style={styles.statusDoneText}>{rtl ? 'مكتمل' : 'Completed'}</Text>
                        </View>
                      </View>
                      <Text style={[styles.txAmtCell, { flex: 1.1, textAlign: rtl ? 'left' : 'right' }, incoming && { color: COLORS.positive }]}>
                        {incoming ? '+' : ''}{money(item.amount)} {item.currency || currency}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Right Rail: Receive Handle Card + Rewards Card */}
          <View style={{ flex: 4, gap: 16 }}>
            <View style={styles.bentoCard}>
              <Text style={styles.sectionTitle}>{rtl ? 'استلام فوري' : 'Instant Receive'}</Text>
              <Text style={styles.cardSubMuted}>
                {rtl ? 'شارك اسمك أو رابط الدفع لاستقبال الأموال من أي مكان.' : 'Share your handle or generate a link to get paid globally.'}
              </Text>
              {props.handle ? (
                <Pressable
                  onPress={() => void Clipboard.setStringAsync(props.handle!).then(() => props.onToast(rtl ? 'تم نسخ الاسم' : 'Handle copied'))}
                  style={styles.handleBox}
                >
                  <Text style={styles.handleBoxVal}>{props.handle}</Text>
                  <Text style={styles.addrCopyLabel}>{rtl ? 'نسخ' : 'Copy'}</Text>
                </Pressable>
              ) : null}
              {walletAddress ? (
                <Pressable
                  onPress={() => void Clipboard.setStringAsync(walletAddress).then(() => props.onToast(rtl ? 'تم نسخ العنوان' : 'Address copied'))}
                  style={styles.addrChip}
                >
                  <Text style={styles.addrChipText} numberOfLines={1}>{walletAddress}</Text>
                  <Text style={styles.addrCopyLabel}>{rtl ? 'نسخ' : 'Copy'}</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={props.onOpenLink} style={[styles.topPrimaryBtn, { justifyContent: 'center', marginTop: 4 }]}>
                <IconLink size={14} color="#070709" strokeWidth={2} />
                <Text style={styles.topPrimaryText}>{w.create}</Text>
              </Pressable>
            </View>

            <Pressable onPress={props.onOpenRewards} style={({ hovered }: any) => [styles.bentoCard, styles.rewardsCard, hovered && { borderColor: 'rgba(225,50,75,0.5)' }]}>
              <View style={[styles.cardHeaderRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
                <Text style={styles.sectionTitle}>{w.rewards}</Text>
                <IconSparkle size={16} color="#FF6B7F" />
              </View>
              <Text style={styles.rewardsPts}>
                {rewards ? rewards.pointsBalance.toLocaleString() : '0'} <Text style={styles.miniStatCur}>PTS</Text>
              </Text>
              <Text style={styles.cardSubMuted}>
                {rewards ? `${rewards.tier.toUpperCase()} · ${rtl ? 'كود الإحالة' : 'Referral'}: ${rewards.referralCode}` : rtl ? 'اكسب نقاط مع كل تحويل' : 'Earn points on transfers & referrals'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Currency Display Picker Modal */}
      <Modal visible={currencyModal} transparent animationType="fade" onRequestClose={() => setCurrencyModal(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setCurrencyModal(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>
              {unifiedUsd ? (rtl ? 'اختر عملة العرض المعادلة' : 'Display Equivalent Currency') : (rtl ? 'محافظ العملات' : 'Select Wallet Currency')}
            </Text>
            {CURRENCIES.map((code) => {
              const active = unifiedUsd ? displayCurrency === code : currency === code;
              return (
                <Pressable
                  key={code}
                  onPress={() => { setCurrencyModal(false); props.onSelectCurrency(code); }}
                  style={[styles.currencyOption, active && styles.currencyOptionActive]}
                >
                  <Text style={styles.currencyOptionCode}>{code}</Text>
                  <Text style={styles.currencyOptionSub}>
                    {unifiedUsd && usdRates?.[code] ? `1 USD ≈ ${usdRates[code]} ${code}` : active ? 'Active' : 'Select'}
                  </Text>
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  shellRow: { flex: 1, width: '100%', height: '100%' },
  sidebar: {
    width: 256,
    backgroundColor: 'rgba(10, 11, 16, 0.84)',
    borderRightWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 22,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },
  brandRow: { alignItems: 'center', gap: 12, paddingHorizontal: 8, marginBottom: 24 },
  brandIconWrap: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: 'rgba(184, 41, 61, 0.22)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center', justifyContent: 'center',
  },
  brandTitle: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', letterSpacing: -0.4 },
  brandBadge: { color: '#FF8596', fontSize: 10, fontWeight: '700', letterSpacing: 1.2, marginTop: 1 },
  navList: { gap: 4 },
  navItem: {
    position: 'relative',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  navItemActive: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  navItemHover: {
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  navAccentBar: {
    position: 'absolute',
    left: 0, top: 10, bottom: 10, width: 3, borderRadius: 3,
    backgroundColor: '#E1324B',
  },
  navLabel: { color: 'rgba(255,255,255,0.62)', fontSize: 14, fontWeight: '500', flex: 1 },
  navLabelActive: { color: '#FFFFFF', fontWeight: '600' },
  navBadge: {
    minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6,
    backgroundColor: '#E1324B', alignItems: 'center', justifyContent: 'center',
  },
  navBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  sidebarFooter: {
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 14, gap: 10,
  },
  userCard: { alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  userAvatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(225,50,75,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  userAvatarText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  userName: { color: '#fff', fontSize: 13.5, fontWeight: '600' },
  userSub: { color: 'rgba(255,255,255,0.48)', fontSize: 11.5, marginTop: 1 },
  addrChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingVertical: 8, paddingHorizontal: 11, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  greenDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.positive },
  addrChipText: { color: 'rgba(255,255,255,0.72)', fontSize: 11.5, flex: 1 },
  addrCopyLabel: { color: COLORS.positive, fontSize: 11, fontWeight: '700' },
  footerBtns: { flexDirection: 'row', gap: 8 },
  footerMiniBtn: {
    flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  footerMiniText: { color: 'rgba(255,255,255,0.78)', fontSize: 12, fontWeight: '600' },

  mainCol: { flex: 1, minWidth: 0 },
  topBar: {
    height: 76,
    paddingHorizontal: 32,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
    backgroundColor: 'rgba(8, 9, 13, 0.55)',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  pageTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '700', letterSpacing: -0.4 },
  pageSub: { color: 'rgba(255,255,255,0.48)', fontSize: 12.5, marginTop: 2 },
  topActions: { alignItems: 'center', gap: 10 },
  topGhostBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 15, paddingVertical: 9, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  topGhostBtnHover: { backgroundColor: 'rgba(255,255,255,0.11)' },
  topGhostText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  topPrimaryBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  topPrimaryText: { color: '#070709', fontSize: 13.5, fontWeight: '700' },
  contentFrame: { flex: 1, width: '100%' },

  dashScroll: { padding: 32, paddingBottom: 60 },
  dashContainer: { width: '100%', maxWidth: 1240, alignSelf: 'center', gap: 20 },
  bentoRow: { gap: 20, alignItems: 'stretch' },
  bentoCard: {
    backgroundColor: 'rgba(17, 19, 27, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    borderRadius: 24,
    padding: 24,
    gap: 12,
  },
  heroBalanceCard: {
    backgroundColor: 'rgba(22, 16, 24, 0.82)',
    borderColor: 'rgba(255,255,255,0.13)',
    justifyContent: 'space-between',
    minHeight: 268,
  },
  cardHeaderRow: { alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  curSelectorPill: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
  },
  curSelectorText: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '600' },
  iconPill: {
    width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center', justifyContent: 'center',
  },
  heroAmountBlock: { marginVertical: 14 },
  heroAmountText: { color: '#FFFFFF', fontSize: 52, fontWeight: '300', letterSpacing: -1.8 },
  heroDec: { color: 'rgba(255,255,255,0.44)', fontWeight: '300' },
  heroCur: { color: 'rgba(255,255,255,0.58)', fontSize: 20, fontWeight: '400' },
  heroFxSub: { color: 'rgba(255,255,255,0.54)', fontSize: 13.5, marginTop: 6 },
  heroActionStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  heroWhiteAction: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 22, paddingVertical: 12,
  },
  heroWhiteActionText: { color: '#070709', fontSize: 14, fontWeight: '700' },
  heroGlassAction: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999, paddingHorizontal: 18, paddingVertical: 12,
  },
  heroGlassActionHover: { backgroundColor: 'rgba(255,255,255,0.13)' },
  heroGlassActionText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' },

  miniStatsRow: { flexDirection: 'row', gap: 16 },
  miniStatCard: { flex: 1, padding: 18, gap: 6 },
  miniStatLabel: { color: 'rgba(255,255,255,0.52)', fontSize: 12.5, fontWeight: '500' },
  miniStatVal: { color: '#FFFFFF', fontSize: 22, fontWeight: '600', letterSpacing: -0.5 },
  miniStatCur: { color: 'rgba(255,255,255,0.48)', fontSize: 12, fontWeight: '500' },
  sectionTitle: { color: '#FFFFFF', fontSize: 16.5, fontWeight: '700', letterSpacing: -0.2 },
  cardSubMuted: { color: 'rgba(255,255,255,0.55)', fontSize: 13, lineHeight: 19 },
  pendingPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
    backgroundColor: 'rgba(225,50,75,0.18)', borderWidth: 1, borderColor: 'rgba(255,107,127,0.35)',
  },
  pendingPillText: { color: '#FCA5A5', fontSize: 11.5, fontWeight: '600' },
  contactGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  contactChip: {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    paddingVertical: 8, paddingHorizontal: 12, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  contactChipHover: { backgroundColor: 'rgba(255,255,255,0.11)' },
  contactAvatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  contactInitials: { color: '#fff', fontSize: 11, fontWeight: '700' },
  contactName: { color: '#FFFFFF', fontSize: 13, fontWeight: '500', maxWidth: 120 },

  viewAllBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  viewAllText: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' },
  emptyTable: { alignItems: 'center', justifyContent: 'center', paddingVertical: 44 },
  emptyTableText: { color: 'rgba(255,255,255,0.48)', fontSize: 14 },
  tableHead: {
    paddingBottom: 10, marginBottom: 4,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  th: { color: 'rgba(255,255,255,0.42)', fontSize: 11.5, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  tableRow: {
    alignItems: 'center', paddingVertical: 13, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  tableRowHover: { backgroundColor: 'rgba(255,255,255,0.04)' },
  txIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  txIconIn: { backgroundColor: 'rgba(52,211,153,0.14)' },
  txIconOut: { backgroundColor: 'rgba(255,255,255,0.08)' },
  txName: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', flex: 1 },
  txSubCell: { color: 'rgba(255,255,255,0.52)', fontSize: 13, paddingHorizontal: 6 },
  statusDone: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
    backgroundColor: 'rgba(52,211,153,0.14)', borderWidth: 1, borderColor: 'rgba(52,211,153,0.32)',
  },
  statusDoneText: { color: COLORS.positive, fontSize: 11, fontWeight: '700' },
  txAmtCell: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },

  handleBox: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14,
    backgroundColor: 'rgba(225,50,75,0.12)', borderWidth: 1, borderColor: 'rgba(255,107,127,0.3)',
  },
  handleBoxVal: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  rewardsCard: {
    backgroundColor: 'rgba(28, 16, 26, 0.78)',
    borderColor: 'rgba(225,50,75,0.28)',
  },
  rewardsPts: { color: '#FFFFFF', fontSize: 32, fontWeight: '300', letterSpacing: -0.8 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalCard: {
    width: '100%', maxWidth: 400, backgroundColor: '#13151E',
    borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', padding: 22, gap: 10,
  },
  modalTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700', marginBottom: 4 },
  currencyOption: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 13, paddingHorizontal: 16, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
  },
  currencyOptionActive: { backgroundColor: 'rgba(225,50,75,0.18)', borderColor: 'rgba(255,107,127,0.5)' },
  currencyOptionCode: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  currencyOptionSub: { color: 'rgba(255,255,255,0.6)', fontSize: 12.5 },
});
