import React from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { AuthSession, RewardSummary, Tx } from '../api';
import { IconArrowIn, IconArrowOut, IconBriefcase, IconSearch, IconSparkle } from '../components/Icons';
import { Copy, formatTxSubtitle, Lang, money } from '../i18n';
import { COLORS } from '../theme';

/* ─────────────────────────── Activity Screen ─────────────────────────── */
export function ActivityScreen(props: {
  lang: Lang; w: Copy; rtl: boolean; currency: string;
  tx: Tx[]; filter: 'all' | 'in' | 'out'; search: string; refreshing: boolean;
  onChangeFilter: (f: 'all' | 'in' | 'out') => void;
  onChangeSearch: (s: string) => void;
  onRefresh: () => void;
  onSelectTx: (item: Tx) => void;
}) {
  const { w, rtl, currency, tx, filter, search, refreshing } = props;
  const now = new Date();
  const monthTx = tx.filter((x) => {
    const d = new Date(x.createdAt);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
  const monthIn = monthTx.filter((x) => x.amount > 0).reduce((n, x) => n + x.amount, 0);
  const monthOut = Math.abs(monthTx.filter((x) => x.amount < 0).reduce((n, x) => n + x.amount, 0));
  const filtered = tx.filter(
    (x) =>
      (filter === 'all' || (filter === 'in' ? x.amount >= 0 : x.amount < 0)) &&
      (!search.trim() || [x.kind, x.memo || ''].join(' ').toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())),
  );
  const txLabel = (x: Tx) =>
    x.kind === 'topup' ? w.kTopup : x.kind === 'link_payment' ? w.kLink : x.amount >= 0 ? w.kReceive : w.kSend;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={props.onRefresh} tintColor={COLORS.white} />}
    >
      <Text style={[styles.screenTitle, { textAlign: rtl ? 'right' : 'left' }]}>{w.activity}</Text>

      {/* Monthly Cashflow Summary Glass Card */}
      <View style={styles.glassCard}>
        <View style={[styles.rowBetween, { flexDirection: rtl ? 'row-reverse' : 'row', marginBottom: 14 }]}>
          <Text style={styles.cardHeading}>{w.thisMonth}</Text>
          <Text style={styles.mutedSmall}>
            {now.toLocaleDateString(props.lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' })}
          </Text>
        </View>
        <View style={[styles.rowBetween, { flexDirection: rtl ? 'row-reverse' : 'row', gap: 12 }]}>
          <View style={styles.metricBox}>
            <Text style={styles.mutedSmall}>{w.moneyIn}</Text>
            <Text style={[styles.metricValue, { color: COLORS.positive }]}>+{money(monthIn)} <Text style={styles.metricCur}>{currency}</Text></Text>
          </View>
          <View style={styles.metricDivider} />
          <View style={styles.metricBox}>
            <Text style={styles.mutedSmall}>{w.moneyOut}</Text>
            <Text style={styles.metricValue}>-{money(monthOut)} <Text style={styles.metricCur}>{currency}</Text></Text>
          </View>
        </View>
        <View style={styles.flowTrack}>
          <View style={[styles.flowIn, { flex: monthIn || monthOut ? Math.max(monthIn, 1) : 1 }]} />
          <View style={[styles.flowOut, { flex: monthIn || monthOut ? Math.max(monthOut, 1) : 1 }]} />
        </View>
      </View>

      {/* Search Bar */}
      <View style={[styles.searchShell, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <IconSearch size={16} color={COLORS.textMuted} />
        <TextInput
          value={search}
          onChangeText={props.onChangeSearch}
          placeholder={w.searchTransactions}
          placeholderTextColor={COLORS.textSubtle}
          style={[styles.searchInput, { textAlign: rtl ? 'right' : 'left' }]}
        />
      </View>

      {/* Filter Pills */}
      <View style={[styles.pillRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        {(['all', 'in', 'out'] as const).map((k) => {
          const active = filter === k;
          const label = k === 'all' ? w.all : k === 'in' ? w.incoming : w.outgoing;
          return (
            <Pressable key={k} onPress={() => props.onChangeFilter(k)} style={[styles.pill, active && styles.pillActive]}>
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {/* Transactions List */}
      <View style={styles.glassCard}>
        {filtered.length === 0 ? (
          <Text style={styles.emptyText}>{w.none}</Text>
        ) : (
          filtered.map((item) => {
            const incoming = item.amount >= 0;
            return (
              <Pressable
                key={item.id}
                onPress={() => props.onSelectTx(item)}
                style={[styles.txRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}
              >
                <View style={[styles.txIcon, incoming ? styles.txIconIn : styles.txIconOut]}>
                  {incoming ? <IconArrowIn size={16} color={COLORS.positive} /> : <IconArrowOut size={16} color={COLORS.text} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.txTitle, { textAlign: rtl ? 'right' : 'left' }]}>{txLabel(item)}</Text>
                  <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left' }]} numberOfLines={1}>
                    {formatTxSubtitle(item.memo, item.createdAt, props.lang)}
                  </Text>
                </View>
                <Text style={[styles.txAmount, incoming && { color: COLORS.positive }]}>
                  {incoming ? '+' : ''}{money(item.amount)} <Text style={styles.metricCur}>{item.currency || currency}</Text>
                </Text>
              </Pressable>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

/* ─────────────────────────── Rewards Screen ─────────────────────────── */
export function RewardsScreen(props: {
  lang: Lang; w: Copy; rtl: boolean;
  rewards: RewardSummary | null; referralInput: string; busy: boolean; refreshing: boolean;
  onChangeReferral: (s: string) => void;
  onClaimReferral: () => void;
  onRefresh: () => void;
  onToast: (text: string) => void;
}) {
  const { w, rtl, rewards, referralInput, busy, refreshing } = props;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={props.onRefresh} tintColor={COLORS.white} />}
    >
      <Text style={[styles.screenTitle, { textAlign: rtl ? 'right' : 'left' }]}>{w.rewards}</Text>

      {/* Hero Points Card */}
      <View style={styles.pointsHero}>
        <Text style={styles.mutedSmall}>{rtl ? 'رصيد النقاط' : 'Points balance'}</Text>
        <Text style={styles.pointsBig}>
          {(rewards?.pointsBalance ?? 0).toLocaleString(props.lang === 'ar' ? 'ar-EG' : 'en-US')}{' '}
          <Text style={styles.pointsUnit}>PTS</Text>
        </Text>
        <View style={[styles.rowBetween, { flexDirection: rtl ? 'row-reverse' : 'row', marginTop: 14 }]}>
          <View style={styles.tierBadge}>
            <Text style={styles.tierBadgeText}>{(rewards?.tier ?? 'starter').toUpperCase()}</Text>
          </View>
          <Text style={styles.mutedSmall}>
            {(rtl ? 'الإجمالي المكتسب: ' : 'Lifetime earned: ') + (rewards?.lifetimeEarnedPoints ?? 0).toLocaleString()}
          </Text>
        </View>
      </View>

      {/* Referral Card */}
      <View style={styles.glassCard}>
        <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left', marginBottom: 6 }]}>
          {rtl ? 'ادعُ أصدقاءك' : 'Invite friends'}
        </Text>
        <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left', marginBottom: 14 }]}>
          {rtl ? 'شارك كود الإحالة الخاص بك لكسب النقاط عند التأهيل.' : 'Share your referral code to earn points when friends qualify.'}
        </Text>
        <View style={styles.codeBox}>
          <Text selectable style={styles.codeText}>{rewards?.referralCode || '—'}</Text>
        </View>
        <View style={styles.btnPair}>
          <Pressable
            onPress={() => {
              if (!rewards?.referralCode) return;
              void Clipboard.setStringAsync(rewards.referralCode).then(() => props.onToast(w.copied));
            }}
            style={[styles.whiteBtn, { flex: 1 }]}
          >
            <Text style={styles.whiteBtnText}>{w.copy}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (!rewards?.referralCode) return;
              void Share.share({ message: `Fawran referral code: ${rewards.referralCode}` });
            }}
            style={[styles.ghostBtn, { flex: 1 }]}
          >
            <Text style={styles.ghostBtnText}>{w.share}</Text>
          </Pressable>
        </View>
      </View>

      {/* Claim Referral */}
      <View style={styles.glassCard}>
        <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left', marginBottom: 10 }]}>
          {rtl ? 'لديك كود إحالة؟' : 'Have a referral code?'}
        </Text>
        <TextInput
          value={referralInput}
          onChangeText={props.onChangeReferral}
          placeholder="ABCD1234EFGH5678"
          placeholderTextColor={COLORS.textSubtle}
          autoCapitalize="characters"
          style={styles.darkInput}
        />
        <Pressable disabled={busy} onPress={props.onClaimReferral} style={[styles.whiteBtn, { marginTop: 12 }, busy && { opacity: 0.65 }]}>
          {busy ? <ActivityIndicator color={COLORS.bg} /> : <Text style={styles.whiteBtnText}>{rtl ? 'تفعيل الكود' : 'Claim code'}</Text>}
        </Pressable>
      </View>

      {/* Points History */}
      <View style={styles.glassCard}>
        <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left', marginBottom: 10 }]}>
          {rtl ? 'سجل النقاط' : 'Points history'}
        </Text>
        {!rewards?.history.length ? (
          <Text style={styles.emptyText}>{w.none}</Text>
        ) : (
          rewards.history.map((item) => (
            <View key={item.id} style={[styles.txRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.txTitle, { textAlign: rtl ? 'right' : 'left' }]}>{item.kind.toUpperCase()}</Text>
                <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left' }]}>
                  {new Date(item.createdAt).toLocaleDateString()}
                </Text>
              </View>
              <Text style={[styles.txAmount, { color: COLORS.positive }]}>+{item.points} PTS</Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

/* ─────────────────────────── Account / Settings Screen ─────────────────────────── */
export function AccountScreen(props: {
  lang: Lang; w: Copy; rtl: boolean;
  phone: string; email?: string | null; handle?: string | null; walletAddress?: string | null;
  currency: string; sessions: AuthSession[]; busy: boolean;
  onSetLang: (l: Lang) => void;
  onOpenBusiness: () => void;
  onUpdateHandle?: (handle: string) => Promise<void>;
  onRevokeSession: (id: string) => void;
  onLogout: () => void;
  onLogoutAll: () => void;
  onToast?: (text: string) => void;
}) {
  const { w, rtl, phone, email, handle, walletAddress, currency, sessions, busy } = props;
  const [editingHandle, setEditingHandle] = React.useState(false);
  const [handleDraft, setHandleDraft] = React.useState(handle?.replace(/^@/, '') ?? '');
  const displayIdentity = handle || email || phone || w.app;

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <Text style={[styles.screenTitle, { textAlign: rtl ? 'right' : 'left' }]}>{w.account}</Text>

      {/* Profile Header Card */}
      <View style={styles.glassCard}>
        <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 14 }}>
          <View style={styles.profileAvatar}>
            <Text style={styles.profileAvatarText}>{(displayIdentity.replace(/^@/, '').slice(0, 2) || 'F').toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left' }]}>{displayIdentity}</Text>
            <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left', marginTop: 3 }]} numberOfLines={1}>
              {email || phone || currency} · {currency}
            </Text>
          </View>
          {props.onUpdateHandle && (
            <Pressable
              onPress={() => { setHandleDraft(handle?.replace(/^@/, '') ?? ''); setEditingHandle((v) => !v); }}
              style={styles.pill}
            >
              <Text style={styles.pillText}>{rtl ? 'تعديل @' : 'Edit @'}</Text>
            </Pressable>
          )}
        </View>
        {editingHandle && props.onUpdateHandle && (
          <View style={{ marginTop: 12, gap: 8 }}>
            <TextInput
              value={handleDraft}
              onChangeText={setHandleDraft}
              placeholder="e.g. ahmed_cairo"
              placeholderTextColor={COLORS.textSubtle}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.searchInput}
            />
            <Pressable
              disabled={busy || !handleDraft.trim()}
              onPress={() => void props.onUpdateHandle!(handleDraft.trim()).then(() => setEditingHandle(false))}
              style={[styles.pill, styles.pillActive, { alignItems: 'center', paddingVertical: 11 }]}
            >
              <Text style={[styles.pillText, styles.pillTextActive]}>{rtl ? 'حفظ الاسم' : 'Save @handle'}</Text>
            </Pressable>
          </View>
        )}
        {walletAddress && (
          <Pressable
            onPress={() => void Clipboard.setStringAsync(walletAddress).then(() => props.onToast?.(rtl ? 'تم نسخ العنوان' : 'Wallet address copied'))}
            style={{ marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Text style={styles.mutedSmall}>{rtl ? 'المحفظة الشخصية' : 'Self-custody wallet'}</Text>
            <Text style={[styles.mutedSmall, { color: COLORS.positive }]}>
              {walletAddress.slice(0, 8)}...{walletAddress.slice(-6)} · Copy
            </Text>
          </Pressable>
        )}
      </View>

      {/* Business Hub Entry */}
      <Pressable
        onPress={props.onOpenBusiness}
        style={[styles.glassCard, { flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 14, borderColor: 'rgba(184,41,61,0.35)' }]}
      >
        <View style={[styles.txIcon, { backgroundColor: 'rgba(184,41,61,0.22)' }]}>
          <IconBriefcase size={18} color={COLORS.white} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.txTitle, { textAlign: rtl ? 'right' : 'left' }]}>{w.business}</Text>
          <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left', marginTop: 2 }]}>
            {rtl ? 'إدارة المتجر، الروابط التجارية والتحليلات' : 'Merchant accounts, KYB, stores & analytics'}
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      {/* Language Toggle */}
      <View style={styles.glassCard}>
        <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left', marginBottom: 12 }]}>{w.language}</Text>
        <View style={styles.btnPair}>
          <Pressable onPress={() => props.onSetLang('ar')} style={[styles.pill, { flex: 1, alignItems: 'center' }, props.lang === 'ar' && styles.pillActive]}>
            <Text style={[styles.pillText, props.lang === 'ar' && styles.pillTextActive]}>العربية</Text>
          </Pressable>
          <Pressable onPress={() => props.onSetLang('en')} style={[styles.pill, { flex: 1, alignItems: 'center' }, props.lang === 'en' && styles.pillActive]}>
            <Text style={[styles.pillText, props.lang === 'en' && styles.pillTextActive]}>English</Text>
          </Pressable>
        </View>
      </View>

      {/* Active Sessions */}
      <View style={styles.glassCard}>
        <Text style={[styles.cardHeading, { textAlign: rtl ? 'right' : 'left', marginBottom: 4 }]}>{w.activeSessions}</Text>
        <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left', marginBottom: 12 }]}>{w.sessionHelp}</Text>
        {sessions.map((s) => (
          <View key={s.id} style={[styles.txRow, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.txTitle, { textAlign: rtl ? 'right' : 'left' }]}>
                {s.is_current ? w.currentDevice : w.otherDevice}
              </Text>
              <Text style={[styles.mutedSmall, { textAlign: rtl ? 'right' : 'left' }]}>
                {new Date(s.last_used_at || s.created_at).toLocaleString()}
              </Text>
            </View>
            {!s.is_current && (
              <Pressable disabled={busy} onPress={() => props.onRevokeSession(s.id)} style={styles.dangerChip}>
                <Text style={styles.dangerChipText}>{w.revoke}</Text>
              </Pressable>
            )}
          </View>
        ))}
      </View>

      {/* Sign out buttons */}
      <View style={{ gap: 10 }}>
        <Pressable onPress={props.onLogout} style={styles.ghostBtn}>
          <Text style={styles.ghostBtnText}>{w.logout}</Text>
        </Pressable>
        <Pressable onPress={props.onLogoutAll} style={[styles.ghostBtn, { borderColor: 'rgba(248,113,113,0.35)' }]}>
          <Text style={[styles.ghostBtnText, { color: COLORS.danger }]}>{w.logoutAll}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 118, gap: 14 },
  screenTitle: { color: COLORS.white, fontSize: 26, fontWeight: '700', letterSpacing: -0.5, marginBottom: 4 },
  glassCard: {
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 24,
    padding: 18,
  },
  pointsHero: {
    backgroundColor: 'rgba(184, 41, 61, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(184, 41, 61, 0.32)',
    borderRadius: 26,
    padding: 22,
  },
  pointsBig: { color: COLORS.white, fontSize: 38, fontWeight: '700', marginTop: 6, letterSpacing: -1 },
  pointsUnit: { color: COLORS.textSubtle, fontSize: 16, fontWeight: '600' },
  tierBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: COLORS.white,
  },
  tierBadgeText: { color: COLORS.bg, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  rowBetween: { justifyContent: 'space-between', alignItems: 'center' },
  cardHeading: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
  mutedSmall: { color: COLORS.textMuted, fontSize: 12 },
  metricBox: { flex: 1, gap: 4 },
  metricDivider: { width: 1, height: 34, backgroundColor: COLORS.border },
  metricValue: { color: COLORS.white, fontSize: 17, fontWeight: '700' },
  metricCur: { color: COLORS.textMuted, fontSize: 11, fontWeight: '500' },
  flowTrack: {
    flexDirection: 'row',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: COLORS.glassStrong,
    marginTop: 14,
    gap: 3,
  },
  flowIn: { backgroundColor: COLORS.positive, borderRadius: 3 },
  flowOut: { backgroundColor: COLORS.crimson, borderRadius: 3 },
  searchShell: {
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 18,
    paddingHorizontal: 14,
    height: 48,
  },
  searchInput: { flex: 1, color: COLORS.white, fontSize: 14.5 },
  pillRow: { gap: 8 },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pillActive: { backgroundColor: COLORS.white, borderColor: COLORS.white },
  pillText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  pillTextActive: { color: COLORS.bg },
  txRow: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  txIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  txIconIn: { backgroundColor: COLORS.positiveBg },
  txIconOut: { backgroundColor: COLORS.glassStrong },
  txTitle: { color: COLORS.white, fontSize: 14.5, fontWeight: '600' },
  txAmount: { color: COLORS.white, fontSize: 14.5, fontWeight: '700' },
  emptyText: { color: COLORS.textMuted, fontSize: 13.5, textAlign: 'center', paddingVertical: 18 },
  codeBox: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 14,
  },
  codeText: { color: COLORS.white, fontSize: 18, fontWeight: '700', letterSpacing: 2 },
  btnPair: { flexDirection: 'row', gap: 10 },
  whiteBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whiteBtnText: { color: COLORS.bg, fontSize: 14.5, fontWeight: '700' },
  ghostBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.glass,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: { color: COLORS.white, fontSize: 14.5, fontWeight: '600' },
  darkInput: {
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 13,
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '600',
  },
  profileAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.crimsonGlow,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: { color: COLORS.white, fontSize: 18, fontWeight: '800' },
  chevron: { color: COLORS.textMuted, fontSize: 22 },
  dangerChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: COLORS.dangerBg,
  },
  dangerChipText: { color: COLORS.danger, fontSize: 12, fontWeight: '700' },
});
