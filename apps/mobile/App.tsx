import React, { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from './src/storage';
import * as Clipboard from 'expo-clipboard';
import {
  api, API_URL, ApiError, AuthSession, DirectoryContact, MarketCode, MerchantAnalytics, MerchantDetails,
  MerchantInvitation, MerchantMember, MerchantStore, MerchantSummary, MyMerchantInvitation,
  OnchainTransfer, OnchainWalletResponse, PreparedUsdcTx, ReceiveCode, ResolvedRecipient, RewardSummary,
  setAccessTokenCache, setOnAuthExpired, Tx, WalletPaymentRequest, WalletSummary,
} from './src/api';
import { AuroraBackground } from './src/components/AuroraBackground';
import { ConfirmPrompt, ConfirmSheet, FeedbackSheet, ToastBanner } from './src/components/FeedbackUI';
import { GlassSurface } from './src/components/GlassSurface';
import { IconChart, IconHome, IconSettings, IconSparkle } from './src/components/Icons';
import { useIsDesktopWeb, WebAppShell, WebHomeDashboard, WebNavKey } from './src/components/WebLayout';
import { AppFeedback, classifyError } from './src/errors';
import { Lang, makeKey, MARKETS, money, parseMoney, T, validPhone } from './src/i18n';
import { BusinessScreen } from './src/screens/BusinessScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PaymentLinkScreen, ReceiptScreen, ReceiveRequestScreen, TopupModal, TransactionDetailScreen } from './src/screens/SecondaryScreens';
import { SendScreen } from './src/screens/SendScreen';
import { AccountScreen, ActivityScreen, RewardsScreen } from './src/screens/TabsScreens';
import { useFawranPrivy } from './src/privy/PrivyBridge';
import { installAudioUnlock, playCoinReceivedSound, playCoinSentSound } from './src/sound';
import { COLORS } from './src/theme';

const TOP_INSET = Platform.OS === 'web' ? 18 : Platform.OS === 'android' ? (StatusBar.currentHeight ?? 28) + 6 : 52;
const MAX_TRANSFER_MINOR = 5_000_000;

const phoneCoreDigits = (raw: string) => raw.replace(/[^0-9]/g, '').replace(/^00/, '').slice(-10);
const isSamePhone = (a: string, b: string) => {
  const ca = phoneCoreDigits(a);
  const cb = phoneCoreDigits(b);
  return ca.length >= 9 && ca === cb;
};

export default function App() {
  const privy = useFawranPrivy();
  const isDesktopWeb = useIsDesktopWeb();
  const [lang, setLang] = useState<Lang>('en');
  const [token, setToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'email' | 'phone'>(privy.available ? 'email' : 'phone');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [countryCode, setCountryCode] = useState<MarketCode>('EG');
  const [recipientCountryCode, setRecipientCountryCode] = useState<MarketCode>('EG');
  const [displayCurrency, setDisplayCurrency] = useState('EGP');
  const [directoryContacts, setDirectoryContacts] = useState<DirectoryContact[]>([]);

  const [balance, setBalance] = useState(0);
  const [balanceVisible, setBalanceVisible] = useState(true);
  const [tx, setTx] = useState<Tx[]>([]);
  const [currency, setCurrency] = useState('EGP');
  const [wallets, setWallets] = useState<WalletSummary[]>([]);
  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [rewards, setRewards] = useState<RewardSummary | null>(null);
  const [referralInput, setReferralInput] = useState('');

  const [tab, setTab] = useState<'home' | 'activity' | 'rewards' | 'account'>('home');
  const [activityFilter, setActivityFilter] = useState<'all' | 'in' | 'out'>('all');
  const [activitySearch, setActivitySearch] = useState('');
  const [page, setPage] = useState<'tabs' | 'send' | 'link' | 'request' | 'receipt' | 'transaction' | 'business'>('tabs');
  const [selectedTx, setSelectedTx] = useState<Tx | null>(null);
  const [onchainWallet, setOnchainWallet] = useState<OnchainWalletResponse | null>(null);
  const [onchainTransfers, setOnchainTransfers] = useState<OnchainTransfer[]>([]);
  const lastBalanceRef = useRef<{ currency: string; amount: number } | null>(null);
  const lastOnchainBalanceRef = useRef<{ address: string; amount: number } | null>(null);

  const unifiedUsd = Boolean(onchainWallet?.bound && onchainWallet.wallet);
  const activeBalance = unifiedUsd ? onchainWallet!.wallet!.balanceMinor : balance;
  const activeCurrency = unifiedUsd ? 'USD' : currency;
  const unifiedTx: Tx[] = unifiedUsd
    ? onchainTransfers.map((t) => ({
        id: t.txHash,
        kind: t.direction === 'incoming' ? 'transfer_in' : 'transfer_out',
        amount: t.direction === 'incoming' ? t.amountMinor : -t.amountMinor,
        currency: 'USD',
        createdAt: t.createdAt,
        memo:
          t.memo ||
          (t.direction === 'incoming'
            ? `${lang === 'ar' ? 'من' : 'From'} ${t.counterpartyLabel || t.fromAddress.slice(0, 8)}`
            : `${lang === 'ar' ? 'إلى' : 'To'} ${t.counterpartyLabel || t.toAddress.slice(0, 8)}`),
      }))
    : tx;

  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [topup, setTopup] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('instapay');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [recipientModalSignal, setRecipientModalSignal] = useState(0);
  const [linkAmount, setLinkAmount] = useState('');
  const [description, setDescription] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [receipt, setReceipt] = useState<{ amount: number; currency: string; to: string; at: string } | null>(null);

  const [paymentRequests, setPaymentRequests] = useState<WalletPaymentRequest[]>([]);
  const [receiveCode, setReceiveCode] = useState<ReceiveCode | null>(null);
  const [requestToPhone, setRequestToPhone] = useState('');
  const [requestAmount, setRequestAmount] = useState('');
  const [requestNote, setRequestNote] = useState('');

  const [merchants, setMerchants] = useState<MerchantSummary[]>([]);
  const [activeMerchant, setActiveMerchant] = useState<MerchantDetails | null>(null);
  const [merchantOffers, setMerchantOffers] = useState<any[]>([]);
  const [merchantCampaigns, setMerchantCampaigns] = useState<any[]>([]);
  const [merchantMembers, setMerchantMembers] = useState<MerchantMember[]>([]);
  const [merchantInvitations, setMerchantInvitations] = useState<MerchantInvitation[]>([]);
  const [myMerchantInvitations, setMyMerchantInvitations] = useState<MyMerchantInvitation[]>([]);
  const [merchantStores, setMerchantStores] = useState<MerchantStore[]>([]);
  const [merchantAnalytics, setMerchantAnalytics] = useState<MerchantAnalytics | null>(null);
  const [merchantCampaignAudit, setMerchantCampaignAudit] = useState<{ campaignId: string; events: any[] } | null>(null);

  // Custom dark-glass feedback state (replaces raw OS Alert.alert everywhere)
  const [feedback, setFeedback] = useState<AppFeedback | null>(null);
  const [confirmPrompt, setConfirmPrompt] = useState<ConfirmPrompt | null>(null);
  const [toast, setToast] = useState<{ text: string; tone?: 'success' | 'info' | 'warning' } | null>(null);
  const retryRef = useRef<(() => void) | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [merchantFields, setMerchantFields] = useState({
    merchantLegalName: '',
    merchantDisplayName: '',
    registrationNumber: '',
    merchantLinkAmount: '',
    merchantLinkCode: '',
    merchantOfferName: '',
    merchantCampaignName: '',
    merchantCampaignBudget: '',
    merchantStoreName: '',
    merchantStoreAddress: '',
    merchantStoreCountry: 'EG' as MarketCode,
    merchantInvitePhone: '',
    merchantInviteRole: 'manager' as 'admin' | 'manager' | 'viewer',
  });

  const setMerchantField = (field: string, value: any) =>
    setMerchantFields((prev) => ({ ...prev, [field]: value }));

  const topupAttempt = useRef<{ fp: string; key: string } | null>(null);
  const transferAttempt = useRef<{ fp: string; key: string } | null>(null);
  const paymentRequestAttempt = useRef<{ fp: string; key: string } | null>(null);

  const w = T[lang];
  const rtl = lang === 'ar';

  const showToast = (text: string, tone: 'success' | 'info' | 'warning' = 'success') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ text, tone });
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  const showError = (
    err: unknown,
    opts?: { attemptedAmount?: number; isAuthFlow?: boolean; onRetry?: () => void },
  ) => {
    retryRef.current = opts?.onRetry ?? null;
    setFeedback(
      classifyError(err, {
        lang,
        balance,
        currency,
        attemptedAmount: opts?.attemptedAmount,
        isAuthFlow: opts?.isAuthFlow,
      }),
    );
  };

  const showFeedback = (fb: AppFeedback, onRetry?: () => void) => {
    retryRef.current = onRetry ?? null;
    setFeedback(fb);
  };

  const handleFeedbackAction = (action: NonNullable<AppFeedback['actionType']>) => {
    if (action === 'topup') {
      setPage('tabs');
      setTab('home');
      setAmount('');
      setTopup(true);
      return;
    }
    if (action === 'edit_recipient') {
      if (page === 'send') setRecipientModalSignal((n) => n + 1);
      return;
    }
    if (action === 'retry') {
      retryRef.current?.();
      return;
    }
    if (action === 'relogin') {
      clearSessionState();
    }
  };

  const clearSessionState = () => {
    setAccessTokenCache(null);
    setToken(null);
    setBalance(0);
    setTx([]);
    setWallets([]);
    setSessions([]);
    setRewards(null);
    setMerchants([]);
    setActiveMerchant(null);
    setMerchantOffers([]);
    setMerchantCampaigns([]);
    setMerchantMembers([]);
    setMerchantInvitations([]);
    setMyMerchantInvitations([]);
    setMerchantStores([]);
    setMerchantAnalytics(null);
    setPage('tabs');
  };

  useEffect(() => {
    setOnAuthExpired(clearSessionState);
    return () => setOnAuthExpired(null);
  }, []);

  useEffect(() => {
    installAudioUnlock();
    (async () => {
      const [l, t, p, cc, cur, defaultCur] = await Promise.all([
        SecureStore.getItemAsync('fawran.lang'),
        SecureStore.getItemAsync('fawran.token'),
        SecureStore.getItemAsync('fawran.phone'),
        SecureStore.getItemAsync('fawran.countryCode'),
        SecureStore.getItemAsync('fawran.currency'),
        SecureStore.getItemAsync('fawran.defaultCurrency'),
      ]);
      if (l === 'ar' || l === 'en') setLang(l);
      if (cc && ['AE', 'EG', 'SA', 'GB', 'US'].includes(cc)) {
        setCountryCode(cc as MarketCode);
        setRecipientCountryCode(cc as MarketCode);
      }
      if (cur && ['AED', 'EGP', 'SAR', 'GBP', 'USD'].includes(cur)) setCurrency(cur);
      else if (defaultCur && ['AED', 'EGP', 'SAR', 'GBP', 'USD'].includes(defaultCur)) setCurrency(defaultCur);
      if (t) {
        setAccessTokenCache(t);
        setToken(t);
        setPhone(p || '');
      }
    })();
  }, []);

  const refresh = async () => {
    if (!token) return;
    setRefreshing(true);
    try {
      const [a, b, s, ws, rw, ms, requests, ow, ot, contacts] = await Promise.all([
        api<{ balance: number }>('/wallet?currency=' + encodeURIComponent(currency), token),
        api<Tx[]>('/transactions?currency=' + encodeURIComponent(currency), token),
        api<AuthSession[]>('/auth/sessions', token),
        api<WalletSummary[]>('/wallets', token),
        api<RewardSummary>('/rewards', token),
        api<MerchantSummary[]>('/merchants/me', token),
        api<WalletPaymentRequest[]>('/wallet/requests', token),
        api<OnchainWalletResponse>('/onchain/wallet', token).catch(() => null),
        api<OnchainTransfer[]>('/onchain/transfers', token).catch(() => []),
        api<DirectoryContact[]>('/directory/contacts', token).catch(() => []),
      ]);
      setBalance(a.balance);
      lastBalanceRef.current = { currency, amount: a.balance };
      setTx(b);
      setSessions(s);
      setWallets(ws);
      setRewards(rw);
      setMerchants(ms);
      setPaymentRequests(requests);
      if (ow) {
        setOnchainWallet(ow);
        if (ow.bound && ow.wallet && ow.wallet.rpcAvailable) {
          lastOnchainBalanceRef.current = {
            address: ow.wallet.walletAddress.toLowerCase(),
            amount: ow.wallet.balanceMinor,
          };
        }
      }
      if (Array.isArray(ot)) setOnchainTransfers(ot);
      if (Array.isArray(contacts)) setDirectoryContacts(contacts);
    } catch (e) {
      if ((e as ApiError).status === 401) {
        await SecureStore.deleteItemAsync('fawran.token');
        await SecureStore.deleteItemAsync('fawran.refreshToken');
        clearSessionState();
        showError(e);
      } else {
        showError(e, { onRetry: () => void refresh() });
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (token) void refresh();
  }, [token, currency]);

  // Silent live polling for incoming/outgoing fiat & Base USDC balance changes + coin sound
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const intervalMs = unifiedUsd ? 5_000 : 8_000;

    const pollBalances = async () => {
      if (cancelled) return;
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.hidden) return;
      try {
        // 1. Poll primary fiat wallet balance
        const a = await api<{ balance: number }>('/wallet?currency=' + encodeURIComponent(currency), token);
        if (cancelled) return;
        const prev = lastBalanceRef.current;
        if (prev && prev.currency === currency && a.balance !== prev.amount) {
          const delta = a.balance - prev.amount;
          setBalance(a.balance);
          lastBalanceRef.current = { currency, amount: a.balance };
          if (delta > 0) {
            playCoinReceivedSound();
            showToast(
              rtl ? `تم استلام +${money(delta)} ${currency}` : `Received +${money(delta)} ${currency}`,
              'success',
            );
          }
          // Refresh transactions & wallets silently
          const [b, ws] = await Promise.all([
            api<Tx[]>('/transactions?currency=' + encodeURIComponent(currency), token),
            api<WalletSummary[]>('/wallets', token),
          ]);
          if (!cancelled) {
            setTx(b);
            setWallets(ws);
          }
        } else if (!prev || prev.currency !== currency) {
          lastBalanceRef.current = { currency, amount: a.balance };
        }

        // 2. Poll unified non-custodial Base USDC balance
        if (onchainWallet?.bound) {
          const ow = await api<OnchainWalletResponse>('/onchain/wallet', token);
          if (cancelled) return;
          setOnchainWallet(ow);
          if (ow.bound && ow.wallet && ow.wallet.rpcAvailable) {
            const addr = ow.wallet.walletAddress.toLowerCase();
            const nextBal = ow.wallet.balanceMinor;
            const prevOn = lastOnchainBalanceRef.current;
            if (prevOn && prevOn.address === addr && nextBal !== prevOn.amount) {
              const delta = nextBal - prevOn.amount;
              lastOnchainBalanceRef.current = { address: addr, amount: nextBal };
              if (delta > 0) {
                playCoinReceivedSound();
                showToast(
                  rtl ? `تم استلام +$${money(delta)} دولار على Base` : `Received +$${money(delta)} USD on Base!`,
                  'success',
                );
              } else {
                playCoinSentSound();
                showToast(
                  rtl ? `تم خصم -$${money(Math.abs(delta))} دولار على Base` : `Sent $${money(Math.abs(delta))} USD on Base`,
                  'info',
                );
              }
              const tr = await api<OnchainTransfer[]>('/onchain/transfers', token);
              if (!cancelled && Array.isArray(tr)) setOnchainTransfers(tr);
            } else if (!prevOn || prevOn.address !== addr) {
              lastOnchainBalanceRef.current = { address: addr, amount: nextBal };
            }
          }
        }
      } catch {
        // Silent background poll — never interrupt UI on transient network blips
      }
    };

    const id = setInterval(() => void pollBalances(), intervalMs);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [token, currency, page, onchainWallet?.bound, rtl]);

  const handlePayDeepLink = async (url: string) => {
    try {
      const parsed = new URL(url);
      const code = parsed.searchParams.get('code');
      if (parsed.protocol !== 'fawran:' || parsed.hostname !== 'pay' || !code || !token) return;
      const [resolved, currentWallets] = await Promise.all([
        api<{ recipientPhone: string; currency: string; currencies: string[] }>('/wallet/resolve/' + encodeURIComponent(code), token),
        wallets.length ? Promise.resolve(wallets) : api<WalletSummary[]>('/wallets', token),
      ]);
      if (!wallets.length) setWallets(currentWallets);
      setTo(resolved.recipientPhone);
      setAmount('');
      setNote('');
      setPage('send');
      const shared = resolved.currencies.includes(currency)
        ? currency
        : resolved.currencies.find((c) => currentWallets.some((wallet) => wallet.currency === c));
      if (shared) setCurrency(shared);
      else {
        showFeedback({
          tone: 'info',
          icon: 'wallet',
          title: rtl ? 'لا توجد محفظة مشتركة' : 'No Matching Currency Wallet',
          message: rtl
            ? 'أضف محفظة بعملة المستلم أولاً من الشاشة الرئيسية قبل التحويل.'
            : 'Add a wallet matching the recipient’s currency from Home before sending.',
        });
      }
    } catch (e) {
      showError(e);
    }
  };
  const handlePayDeepLinkRef = useRef(handlePayDeepLink);
  handlePayDeepLinkRef.current = handlePayDeepLink;

  useEffect(() => {
    if (!token) return;
    const sub = Linking.addEventListener('url', (ev) => { void handlePayDeepLinkRef.current(ev.url); });
    void Linking.getInitialURL().then((url) => { if (url) void handlePayDeepLinkRef.current(url); });
    return () => sub.remove();
  }, [token]);

  const setLanguage = async (l: Lang) => {
    setLang(l);
    await SecureStore.setItemAsync('fawran.lang', l);
    showToast(l === 'ar' ? 'تم التغيير إلى العربية' : 'Switched to English', 'info');
  };

  const requestOtp = async () => {
    if (authMode === 'email' && privy.available) {
      const cleanedEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
        showFeedback({
          tone: 'warning',
          icon: 'alert',
          title: rtl ? 'البريد الإلكتروني غير صحيح' : 'Invalid Email Address',
          message: rtl ? 'أدخل بريداً إلكترونياً صحيحاً لاستلام كود الدخول.' : 'Enter a valid email address to receive your sign-in code.',
        });
        return;
      }
      setBusy(true);
      try {
        await privy.sendEmailCode(cleanedEmail);
        setOtpSent(true);
        showToast(rtl ? 'تم إرسال كود التأكيد إلى بريدك الإلكتروني' : 'Verification code sent to your email', 'info');
      } catch (e) {
        showError(e, { isAuthFlow: true, onRetry: () => void requestOtp() });
      } finally {
        setBusy(false);
      }
      return;
    }
    if (!validPhone(phone, countryCode)) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'رقم الموبايل غير صحيح' : 'Invalid Mobile Number',
        message: rtl
          ? `تحقق من صحة الرقم لدولة ${countryCode} (مثال لمصر: 01011112222).`
          : `Enter a valid ${countryCode} mobile number (e.g. ${countryCode === 'EG' ? '010 1111 2222' : '050 123 4567'}).`,
      });
      return;
    }
    setBusy(true);
    try {
      await api('/auth/otp', null, 'POST', { phone: phone.trim(), countryCode });
      setOtpSent(true);
      showToast(rtl ? 'تم إرسال كود التأكيد (000000)' : 'Verification code sent · Dev OTP: 000000', 'info');
    } catch (e) {
      showError(e, { isAuthFlow: true, onRetry: () => void requestOtp() });
    } finally {
      setBusy(false);
    }
  };

  const login = async () => {
    if (!otpSent) {
      await requestOtp();
      return;
    }
    if (!/^[0-9]{6}$/.test(otp.trim())) {
      showFeedback({
        tone: 'warning',
        icon: 'shield',
        title: rtl ? 'أدخل 6 أرقام' : 'Enter 6-Digit Code',
        message: rtl
          ? 'كود التأكيد يجب أن يتكون من 6 أرقام.'
          : 'Your verification code must be 6 digits.',
      });
      return;
    }
    setBusy(true);
    try {
      if (authMode === 'email' && privy.available) {
        const { accessToken } = await privy.verifyEmailCode(otp.trim());
        const r = await api<{
          token: string; refreshToken: string; countryCode: MarketCode; defaultCurrency: string;
          email?: string | null; handle?: string | null;
        }>('/auth/privy', null, 'POST', { privyAccessToken: accessToken });
        setAccessTokenCache(r.token);
        setCountryCode(r.countryCode);
        setRecipientCountryCode(r.countryCode);
        setCurrency(r.defaultCurrency);
        const ident = r.email || email.trim().toLowerCase();
        setPhone(ident);
        await Promise.all([
          SecureStore.setItemAsync('fawran.token', r.token),
          SecureStore.setItemAsync('fawran.refreshToken', r.refreshToken),
          SecureStore.setItemAsync('fawran.phone', ident),
          SecureStore.setItemAsync('fawran.countryCode', r.countryCode),
          SecureStore.setItemAsync('fawran.defaultCurrency', r.defaultCurrency),
          SecureStore.setItemAsync('fawran.currency', r.defaultCurrency),
        ]);
        setToken(r.token);
        return;
      }

      const r = await api<{ token: string; refreshToken: string; countryCode: MarketCode; defaultCurrency: string }>(
        '/auth/verify', null, 'POST', { phone: phone.trim(), code: otp.trim(), countryCode },
      );
      setAccessTokenCache(r.token);
      setCountryCode(r.countryCode);
      setRecipientCountryCode(r.countryCode);
      setCurrency(r.defaultCurrency);
      await Promise.all([
        SecureStore.setItemAsync('fawran.token', r.token),
        SecureStore.setItemAsync('fawran.refreshToken', r.refreshToken),
        SecureStore.setItemAsync('fawran.phone', phone.trim()),
        SecureStore.setItemAsync('fawran.countryCode', r.countryCode),
        SecureStore.setItemAsync('fawran.defaultCurrency', r.defaultCurrency),
        SecureStore.setItemAsync('fawran.currency', r.defaultCurrency),
      ]);
      setToken(r.token);
    } catch (e) {
      showError(e, { isAuthFlow: true });
    } finally {
      setBusy(false);
    }
  };

  const createCurrencyWallet = async (code: string) => {
    if (wallets.some((x) => x.currency === code)) {
      setCurrency(code);
      await SecureStore.setItemAsync('fawran.currency', code);
      return;
    }
    setBusy(true);
    try {
      await api('/wallets', token, 'POST', { currency: code });
      setCurrency(code);
      await SecureStore.setItemAsync('fawran.currency', code);
      showToast(rtl ? `تم إنشاء محفظة ${code}` : `${code} wallet created`, 'success');
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  const doTopup = async () => {
    if (currency !== 'EGP') {
      showFeedback({
        tone: 'info',
        icon: 'wallet',
        title: rtl ? 'شحن الجنيه المصري فقط' : 'EGP Top-Up Only',
        message: rtl
          ? 'الشحن التجريبي متاح لمحفظة EGP فقط حاليًا.'
          : 'Simulated top-ups are currently available for EGP wallets only.',
      });
      return;
    }
    const n = parseMoney(amount);
    if (!n || n > MAX_TRANSFER_MINOR) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'أدخل مبلغ شحن صحيح' : 'Invalid Top-Up Amount',
        message: rtl
          ? 'أدخل مبلغًا بين 0.01 و 50,000.00 جنيه.'
          : 'Enter an amount between 0.01 and 50,000.00 EGP.',
      });
      return;
    }
    const fp = `${n}|${method}`;
    if (topupAttempt.current?.fp !== fp) topupAttempt.current = { fp, key: makeKey() };
    setBusy(true);
    try {
      await api('/wallet/topup', token, 'POST', { amount: n, method }, topupAttempt.current.key);
      setTopup(false);
      setAmount('');
      topupAttempt.current = null;
      await refresh();
      playCoinReceivedSound();
      showToast(rtl ? `تم إضافة ${money(n)} EGP إلى محفظتك` : `Added ${money(n)} EGP to your wallet`, 'success');
    } catch (e) {
      setTopup(false);
      showError(e, { attemptedAmount: n });
    } finally {
      setBusy(false);
    }
  };

  const executeTransfer = async (n: number) => {
    setBusy(true);
    try {
      if (unifiedUsd) {
        const prepared = await api<PreparedUsdcTx>('/onchain/transfers/prepare', token, 'POST', {
          recipient: to.trim(),
          amountMinor: n,
        });
        const txHash = await privy.sendPreparedUsdcTx({
          to: prepared.to,
          data: prepared.data,
          chainId: prepared.chainId,
        });
        const displayRecipient = prepared.recipientHandle || to.trim();
        playCoinSentSound();
        setReceipt({ amount: n, currency: 'USD', to: displayRecipient, at: new Date().toISOString() });
        setPage('receipt');
        const savedNote = note.trim();
        setAmount('');
        setTo('');
        setNote('');
        transferAttempt.current = null;
        // Verify on-chain receipt after Base 2s block confirmation and refresh balance/history
        void (async () => {
          await new Promise((r) => setTimeout(r, 3200));
          try {
            await api('/onchain/transfers/record', token, 'POST', {
              txHash,
              ...(savedNote ? { memo: savedNote } : {}),
            });
          } catch {}
          await refresh();
        })();
        return;
      }

      await api('/transfers', token, 'POST', {
        toPhone: to.trim(), countryCode: recipientCountryCode, amount: n, currency,
        ...(note.trim() ? { note: note.trim() } : {}),
      }, transferAttempt.current!.key);
      setReceipt({ amount: n, currency, to: to.trim(), at: new Date().toISOString() });
      setPage('receipt');
      setAmount('');
      setTo('');
      setNote('');
      transferAttempt.current = null;
      playCoinSentSound();
      await refresh();
    } catch (e) {
      showError(e, { attemptedAmount: n, onRetry: () => void executeTransfer(n) });
    } finally {
      setBusy(false);
    }
  };

  const doSend = () => {
    if (!unifiedUsd && !validPhone(to, recipientCountryCode)) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'رقم المستلم غير صحيح' : 'Invalid Recipient Number',
        message: rtl
          ? 'تأكد من إدخال رقم موبايل صحيح للمستلم ومطابقته للدولة المختارة.'
          : 'Check the recipient mobile number and selected country code.',
        actionLabel: rtl ? 'تعديل المستلم' : 'Edit Recipient',
        actionType: 'edit_recipient',
      });
      return;
    }
    if (unifiedUsd && to.trim().length < 3) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'اختر المستلم' : 'Select a Recipient',
        message: rtl ? 'أدخل @handle أو بريد إلكتروني أو رقم هاتف المستلم.' : 'Enter the recipient’s @handle, email, phone, or 0x address.',
        actionLabel: rtl ? 'اختيار المستلم' : 'Choose Recipient',
        actionType: 'edit_recipient',
      });
      return;
    }
    if (!unifiedUsd && isSamePhone(to, phone)) {
      showFeedback({
        tone: 'info',
        icon: 'alert',
        title: rtl ? 'لا يمكنك التحويل لنفسك' : 'Cannot Send to Yourself',
        message: rtl
          ? 'اختر رقم موبايل شخص آخر لإتمام التحويل.'
          : 'You entered your own number. Pick a different recipient to send money.',
        actionLabel: rtl ? 'تغيير المستلم' : 'Change Recipient',
        actionType: 'edit_recipient',
      });
      return;
    }
    const n = parseMoney(amount);
    if (!n) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'أدخل مبلغ التحويل' : 'Enter an Amount',
        message: rtl
          ? 'اكتب مبلغًا أكبر من صفر باستخدام لوحة الأرقام للمتابعة.'
          : 'Use the keypad to enter an amount greater than 0.00 before sending.',
      });
      return;
    }
    if (n > MAX_TRANSFER_MINOR) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'تجاوزت الحد الأقصى للتحويل' : 'Transfer Limit Exceeded',
        message: rtl
          ? `الحد الأقصى للتحويل الواحد هو 50,000.00 ${activeCurrency}.`
          : `The maximum single transfer limit is 50,000.00 ${activeCurrency}.`,
      });
      return;
    }
    if (n > activeBalance) {
      showFeedback({
        tone: 'warning',
        icon: 'wallet',
        title: rtl ? 'الرصيد غير كافٍ' : 'Insufficient Balance',
        message: rtl
          ? 'رصيد محفظتك الحالي لا يكفي لإتمام هذا التحويل.'
          : 'You don’t have enough available balance for this transfer.',
        detail: rtl
          ? `المتاح: ${money(activeBalance)} ${activeCurrency}  •  ينقصك: ${money(n - activeBalance)} ${activeCurrency}`
          : `Available: ${money(activeBalance)} ${activeCurrency}  •  Short by ${money(n - activeBalance)} ${activeCurrency}`,
        actionLabel: unifiedUsd || currency === 'EGP' ? (rtl ? 'إضافة رصيد الآن' : 'Add Money') : undefined,
        actionType: unifiedUsd || currency === 'EGP' ? 'topup' : undefined,
      });
      return;
    }

    const fp = `${recipientCountryCode}|${to.trim()}|${n}|${activeCurrency}|${note.trim()}`;
    if (transferAttempt.current?.fp !== fp) transferAttempt.current = { fp, key: makeKey() };

    setConfirmPrompt({
      icon: 'send',
      tone: 'info',
      title: w.confirm,
      subtitle: rtl ? 'راجع تفاصيل التحويل قبل الإرسال الفوري.' : 'Review transfer details before sending instantly.',
      rows: [
        { label: w.to, value: to.trim() },
        { label: w.amount, value: `${money(n)} ${activeCurrency}` },
        { label: w.fee, value: w.free, highlight: true },
        ...(note.trim() ? [{ label: w.transactionNote, value: note.trim() }] : []),
      ],
      confirmLabel: rtl ? `تأكيد وإرسال ${money(n)} ${activeCurrency}` : `Confirm & Send ${money(n)} ${activeCurrency}`,
      cancelLabel: w.cancel,
      onConfirm: () => executeTransfer(n),
    });
  };

  const loadReceiveCode = async () => {
    setBusy(true);
    try { setReceiveCode(await api<ReceiveCode>('/wallet/receive-code', token)); }
    catch (e) { showError(e, { onRetry: () => void loadReceiveCode() }); }
    finally { setBusy(false); }
  };

  const createPaymentRequest = async () => {
    if (!validPhone(requestToPhone, recipientCountryCode)) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'رقم الموبايل غير صحيح' : 'Invalid Mobile Number',
        message: rtl ? 'أدخل رقم موبايل صحيح للشخص المطلوب منه.' : 'Enter a valid mobile number for the person you’re requesting from.',
      });
      return;
    }
    if (isSamePhone(requestToPhone, phone)) {
      showFeedback({
        tone: 'info',
        icon: 'alert',
        title: rtl ? 'لا يمكنك الطلب من نفسك' : 'Cannot Request from Yourself',
        message: rtl ? 'أدخل رقم موبايل شخص آخر لإرسال طلب الدفع.' : 'Enter another person’s phone number to send a payment request.',
      });
      return;
    }
    const n = parseMoney(requestAmount);
    if (!n || n > MAX_TRANSFER_MINOR) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'المبلغ غير صالح' : 'Invalid Request Amount',
        message: rtl ? 'أدخل مبلغًا صحيحًا بين 0.01 و 50,000.00.' : 'Enter an amount between 0.01 and 50,000.00.',
      });
      return;
    }
    const fp = `${recipientCountryCode}|${requestToPhone.trim()}|${n}|${currency}|${requestNote.trim()}`;
    if (paymentRequestAttempt.current?.fp !== fp) paymentRequestAttempt.current = { fp, key: makeKey() };
    setBusy(true);
    try {
      await api('/wallet/requests', token, 'POST', {
        toPhone: requestToPhone.trim(), amount: n, currency, countryCode: recipientCountryCode,
        note: requestNote.trim() || undefined,
      }, paymentRequestAttempt.current.key);
      paymentRequestAttempt.current = null;
      setRequestToPhone('');
      setRequestAmount('');
      setRequestNote('');
      setPaymentRequests(await api<WalletPaymentRequest[]>('/wallet/requests', token));
      showToast(rtl ? 'تم إرسال طلب الدفع' : 'Payment request sent', 'success');
    } catch (e) {
      showError(e, { attemptedAmount: n });
    } finally {
      setBusy(false);
    }
  };

  const acceptPaymentRequest = (req: WalletPaymentRequest) => {
    if (req.currency === currency && req.amount > balance) {
      showFeedback({
        tone: 'warning',
        icon: 'wallet',
        title: rtl ? 'الرصيد غير كافٍ' : 'Insufficient Balance',
        message: rtl
          ? 'لا يمكنك قبول طلب الدفع حاليًا لأن رصيدك أقل من المبلغ المطلوب.'
          : 'You don’t have enough balance to pay this request right now.',
        detail: rtl
          ? `المطلوب: ${money(req.amount)} ${req.currency}  •  المتاح: ${money(balance)} ${currency}`
          : `Requested: ${money(req.amount)} ${req.currency}  •  Available: ${money(balance)} ${currency}`,
        actionLabel: currency === 'EGP' ? (rtl ? 'إضافة رصيد الآن' : 'Add Money') : undefined,
        actionType: currency === 'EGP' ? 'topup' : undefined,
      });
      return;
    }
    setConfirmPrompt({
      icon: 'send',
      tone: 'info',
      title: rtl ? 'تأكيد دفع الطلب' : 'Confirm Payment Request',
      rows: [
        { label: w.to, value: req.counterparty_phone },
        { label: w.amount, value: `${money(req.amount)} ${req.currency}` },
        { label: w.fee, value: w.free, highlight: true },
        ...(req.note ? [{ label: w.transactionNote, value: req.note }] : []),
      ],
      confirmLabel: rtl ? `دفع ${money(req.amount)} ${req.currency}` : `Pay ${money(req.amount)} ${req.currency}`,
      cancelLabel: w.cancel,
      onConfirm: async () => {
        setBusy(true);
        try {
          await api('/wallet/requests/' + encodeURIComponent(req.id) + '/accept', token, 'POST', {});
          await refresh();
          showToast(rtl ? 'تم سداد طلب الدفع بنجاح' : 'Payment request settled', 'success');
        } catch (e) {
          showError(e, { attemptedAmount: req.amount });
        } finally {
          setBusy(false);
        }
      },
    });
  };

  const declinePaymentRequest = async (req: WalletPaymentRequest) => {
    setBusy(true);
    try {
      await api('/wallet/requests/' + encodeURIComponent(req.id) + '/decline', token, 'POST', {});
      setPaymentRequests(await api<WalletPaymentRequest[]>('/wallet/requests', token));
      showToast(rtl ? 'تم رفض الطلب' : 'Request declined', 'info');
    } catch (e) { showError(e); }
    finally { setBusy(false); }
  };

  const cancelPaymentRequest = (req: WalletPaymentRequest) =>
    setConfirmPrompt({
      icon: 'alert',
      destructive: true,
      title: rtl ? 'إلغاء طلب الدفع؟' : 'Cancel Payment Request?',
      subtitle: rtl ? 'لن يتم خصم أي أموال ولن يتمكن المستلم من قبوله.' : 'No money will move and the recipient will no longer be able to pay it.',
      confirmLabel: rtl ? 'إلغاء الطلب' : 'Cancel Request',
      cancelLabel: w.cancel,
      onConfirm: async () => {
        setBusy(true);
        try {
          await api('/wallet/requests/' + encodeURIComponent(req.id) + '/cancel', token, 'POST', {});
          setPaymentRequests(await api<WalletPaymentRequest[]>('/wallet/requests', token));
          showToast(rtl ? 'تم إلغاء الطلب' : 'Request cancelled', 'info');
        } catch (e) { showError(e); }
        finally { setBusy(false); }
      },
    });

  const doLink = async () => {
    const n = parseMoney(linkAmount);
    if (!n || n > MAX_TRANSFER_MINOR) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'المبلغ غير صالح' : 'Invalid Link Amount',
        message: rtl ? 'أدخل مبلغًا صحيحًا بين 0.01 و 50,000.00.' : 'Enter an amount between 0.01 and 50,000.00.',
      });
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ code: string; url?: string; checkoutPath?: string }>('/links', token, 'POST', {
        amount: n, currency: activeCurrency, ...(description.trim() ? { description: description.trim() } : {}),
      });
      setLinkUrl(r.url || `${API_URL}${r.checkoutPath || `/pay/${r.code}`}`);
      showToast(rtl ? 'تم إنشاء رابط الدفع' : 'Payment link ready', 'success');
    } catch (e) { showError(e, { attemptedAmount: n }); }
    finally { setBusy(false); }
  };

  const claimReferral = async () => {
    const code = referralInput.trim().toUpperCase();
    if (!/^[A-F0-9]{16}$/.test(code)) {
      showFeedback({
        tone: 'warning',
        icon: 'alert',
        title: rtl ? 'كود الإحالة غير صحيح' : 'Invalid Referral Code',
        message: rtl
          ? 'كود الإحالة يجب أن يتكون من 16 حرفًا أو رقمًا (A–F و 0–9).'
          : 'Referral codes must be exactly 16 characters (letters A–F and digits 0–9).',
      });
      return;
    }
    setBusy(true);
    try {
      await api('/rewards/referrals/claim', token, 'POST', { code });
      setReferralInput('');
      await refresh();
      showToast(rtl ? 'تم تسجيل كود الإحالة بنجاح' : 'Referral code claimed', 'success');
    } catch (e) { showError(e); }
    finally { setBusy(false); }
  };

  const loadMerchant = async (id: string) => {
    if (!token) return;
    setBusy(true);
    try {
      const details = await api<MerchantDetails>('/merchants/' + id, token);
      const [offers, campaigns, members, invitations, stores, analytics] = await Promise.all([
        api<any[]>('/merchants/' + id + '/offers', token),
        api<any[]>('/merchants/' + id + '/campaigns', token),
        api<MerchantMember[]>('/merchants/' + id + '/members', token),
        ['owner', 'admin'].includes(details.role)
          ? api<MerchantInvitation[]>('/merchants/' + id + '/invitations', token)
          : Promise.resolve([] as MerchantInvitation[]),
        api<MerchantStore[]>('/merchants/' + id + '/stores', token),
        api<MerchantAnalytics>('/merchants/' + id + '/analytics', token),
      ]);
      setActiveMerchant(details);
      setMerchantOffers(offers);
      setMerchantCampaigns(campaigns);
      setMerchantAnalytics(analytics);
      setMerchantMembers(members);
      setMerchantInvitations(invitations);
      setMerchantStores(stores);
    } catch (e) { showError(e); }
    finally { setBusy(false); }
  };

  const openBusiness = () => {
    setPage('business');
    if (token) void api<MyMerchantInvitation[]>('/merchant-invitations/me', token).then(setMyMerchantInvitations).catch(() => undefined);
    if (merchants[0]) void loadMerchant(activeMerchant?.merchantId || merchants[0].id);
  };

  const promptLogout = (all: boolean) =>
    setConfirmPrompt({
      icon: 'shield',
      destructive: true,
      title: all ? w.logoutAll : w.logout,
      subtitle: w.signOutHelp,
      confirmLabel: all ? w.logoutAll : w.logout,
      cancelLabel: w.cancel,
      onConfirm: async () => {
        try { await api(all ? '/auth/logout-all' : '/auth/logout', token, 'POST', {}); } catch {}
        try { await privy.logoutPrivy(); } catch {}
        await Promise.all([
          SecureStore.deleteItemAsync('fawran.token'),
          SecureStore.deleteItemAsync('fawran.refreshToken'),
          SecureStore.deleteItemAsync('fawran.phone'),
        ]);
        setOnchainWallet(null);
        setOnchainTransfers([]);
        lastOnchainBalanceRef.current = null;
        clearSessionState();
      },
    });

  const revokeSession = async (id: string) => {
    setBusy(true);
    try {
      await api('/auth/sessions/' + encodeURIComponent(id), token, 'DELETE');
      await refresh();
      showToast(rtl ? 'تم إنهاء الجلسة' : 'Session revoked', 'info');
    } catch (e) { showError(e); }
    finally { setBusy(false); }
  };

  const rampUrl =
    onchainWallet?.wallet && onchainWallet?.config?.rampProvider && onchainWallet?.config?.rampBaseUrl
      ? `${onchainWallet.config.rampBaseUrl}?cryptoCurrencyCode=USDC&network=base&walletAddress=${encodeURIComponent(onchainWallet.wallet.walletAddress)}&fiatCurrency=USD&fiatAmount=100`
      : null;

  const activeWebNav: WebNavKey =
    page === 'send' ? 'send'
    : page === 'link' ? 'link'
    : page === 'request' ? 'request'
    : page === 'business' ? 'business'
    : page === 'transaction' ? 'activity'
    : page === 'receipt' ? 'home'
    : tab;

  const webHeaderMeta: Record<WebNavKey, { title: string; subtitle: string }> = {
    home: {
      title: rtl ? 'نظرة عامة' : 'Overview',
      subtitle: unifiedUsd
        ? rtl ? 'محفظة دولار عالمية موحدة · تسوية فورية' : 'Unified Global USD · Live instant settlement'
        : rtl ? 'رصيدك وتحويلاتك الفورية في مكان واحد' : 'Your balance, quick contacts, and instant transfers',
    },
    send: {
      title: w.sendMoney,
      subtitle: rtl ? 'أرسل الأموال فوراً عبر @handle أو البريد أو رقم الموبايل' : 'Send money instantly via @handle, email, phone, or 0x address',
    },
    link: {
      title: w.link,
      subtitle: rtl ? 'أنشئ رابط دفع احترافي وشاركه في ثوانٍ' : 'Create a shareable hosted checkout link in seconds',
    },
    request: {
      title: rtl ? 'استلام و QR' : 'Receive & Requests',
      subtitle: rtl ? 'رمز الاستلام وطلبات الدفع الواردة والصادرة' : 'Your receive code and incoming/outgoing payment requests',
    },
    activity: {
      title: w.activity,
      subtitle: rtl ? 'سجل كامل لجميع العمليات والمدفوعات' : 'Search and filter your complete transaction ledger',
    },
    rewards: {
      title: w.rewards,
      subtitle: rtl ? 'نقاط الولاء وبرامج الإحالة والمكافآت' : 'Loyalty points, tier progress, and referral bonuses',
    },
    business: {
      title: w.business,
      subtitle: rtl ? 'إدارة حسابك التجاري والفروع والفريق والحملات' : 'Manage merchant accounts, stores, team members, and campaigns',
    },
    account: {
      title: w.account,
      subtitle: rtl ? 'هوية المحفظة والأمان والجلسات النشطة' : 'Wallet identity, security settings, and active sessions',
    },
  };

  const handleWebNavigate = (nav: WebNavKey) => {
    if (nav === 'send') {
      setAmount('');
      setTo('');
      setNote('');
      setPage('send');
      return;
    }
    if (nav === 'link') {
      setLinkUrl('');
      setPage('link');
      return;
    }
    if (nav === 'request') {
      setPage('request');
      void loadReceiveCode();
      return;
    }
    if (nav === 'business') {
      openBusiness();
      return;
    }
    setPage('tabs');
    setTab(nav);
  };

  const pendingIncomingRequests = paymentRequests.filter(
    (r) => r.direction === 'incoming' && r.status === 'pending',
  ).length;

  const renderShell = (content: React.ReactNode, auroraIntensity = 1, wrapDesktopSubPage = false) => {
    const inner =
      isDesktopWeb && token ? (
        <WebAppShell
          activeNav={activeWebNav}
          title={webHeaderMeta[activeWebNav].title}
          subtitle={webHeaderMeta[activeWebNav].subtitle}
          lang={lang}
          w={w}
          rtl={rtl}
          identity={onchainWallet?.wallet?.handle || phone || (rtl ? 'حسابي' : 'Personal')}
          subIdentity={onchainWallet?.wallet?.email || (unifiedUsd ? 'Global USD' : `${countryCode} · ${currency}`)}
          walletAddress={onchainWallet?.wallet?.walletAddress ?? null}
          pendingRequests={pendingIncomingRequests}
          unifiedUsd={unifiedUsd}
          onNavigate={handleWebNavigate}
          onOpenTopup={() => { setAmount(''); setTopup(true); }}
          onRefresh={() => void refresh()}
          onSetLang={(l) => void setLanguage(l)}
          onLogout={() => promptLogout(false)}
          onToast={(t) => showToast(t)}
        >
          {wrapDesktopSubPage ? <View style={styles.desktopSubWrap}>{content}</View> : content}
        </WebAppShell>
      ) : (
        content
      );

    return (
      <View style={styles.shell}>
        <StatusBar barStyle="light-content" />
        <AuroraBackground intensity={auroraIntensity} />
        <View style={[styles.safe, isDesktopWeb && { paddingTop: 0 }]}>{inner}</View>
        {token ? (
          <TopupModal
            visible={topup}
            w={w}
            rtl={rtl}
            busy={busy}
            amount={amount}
            method={method}
            unifiedUsd={unifiedUsd}
            walletAddress={onchainWallet?.wallet?.walletAddress ?? null}
            isTestnet={onchainWallet?.config?.isTestnet ?? false}
            rampUrl={rampUrl}
            explorerUrl={onchainWallet?.wallet?.explorerUrl ?? null}
            onToast={(t) => showToast(t)}
            onChangeAmount={setAmount}
            onChangeMethod={setMethod}
            onConfirm={() => void doTopup()}
            onClose={() => setTopup(false)}
          />
        ) : null}
        <ToastBanner toast={toast} />
        <FeedbackSheet
          feedback={feedback}
          dismissLabel={rtl ? 'حسنًا' : 'Got it'}
          onDismiss={() => setFeedback(null)}
          onAction={handleFeedbackAction}
        />
        <ConfirmSheet prompt={confirmPrompt} busy={busy} onClose={() => setConfirmPrompt(null)} />
      </View>
    );
  };

  if (!token) {
    return renderShell(
      <LoginScreen
        lang={lang}
        w={w}
        rtl={rtl}
        authMode={authMode}
        privyAvailable={privy.available}
        email={email}
        countryCode={countryCode}
        phone={phone}
        otp={otp}
        otpSent={otpSent}
        busy={busy}
        onSetAuthMode={(m) => { setAuthMode(m); setOtpSent(false); setOtp(''); }}
        onChangeEmail={setEmail}
        onSetLang={(l) => void setLanguage(l)}
        onSelectMarket={(c) => { setCountryCode(c); setRecipientCountryCode(c); setOtpSent(false); setOtp(''); }}
        onChangePhone={setPhone}
        onChangeOtp={setOtp}
        onSubmit={() => void login()}
        onResendOtp={() => void requestOtp()}
        onResetOtp={() => { setOtpSent(false); setOtp(''); }}
      />,
      1.05,
    );
  }

  if (page === 'send') {
    return renderShell(
      <SendScreen
        w={w}
        rtl={rtl}
        unifiedUsd={unifiedUsd}
        contacts={directoryContacts}
        balance={activeBalance}
        currency={activeCurrency}
        to={to}
        amount={amount}
        note={note}
        recipientCountryCode={recipientCountryCode}
        busy={busy}
        recipientModalSignal={recipientModalSignal}
        onChangeTo={setTo}
        onChangeAmount={setAmount}
        onChangeNote={setNote}
        onChangeCountry={setRecipientCountryCode}
        onBack={() => setPage('tabs')}
        onSubmit={doSend}
      />,
      1.05,
    );
  }

  if (page === 'request') {
    return renderShell(
      <ReceiveRequestScreen
        w={w}
        rtl={rtl}
        currency={currency}
        busy={busy}
        receiveCode={receiveCode}
        paymentRequests={paymentRequests}
        recipientCountryCode={recipientCountryCode}
        requestToPhone={requestToPhone}
        requestAmount={requestAmount}
        requestNote={requestNote}
        onChangeCountry={setRecipientCountryCode}
        onChangePhone={setRequestToPhone}
        onChangeAmount={setRequestAmount}
        onChangeNote={setRequestNote}
        onLoadReceiveCode={() => void loadReceiveCode()}
        onCreateRequest={() => void createPaymentRequest()}
        onAcceptRequest={acceptPaymentRequest}
        onDeclineRequest={(r) => void declinePaymentRequest(r)}
        onCancelRequest={cancelPaymentRequest}
        onToast={(t) => showToast(t)}
        onBack={() => setPage('tabs')}
      />,
      0.85,
      true,
    );
  }

  if (page === 'link') {
    return renderShell(
      <PaymentLinkScreen
        w={w}
        rtl={rtl}
        currency={activeCurrency}
        busy={busy}
        linkAmount={linkAmount}
        description={description}
        linkUrl={linkUrl}
        onChangeAmount={setLinkAmount}
        onChangeDesc={setDescription}
        onCreate={() => void doLink()}
        onReset={() => { setLinkUrl(''); setLinkAmount(''); setDescription(''); }}
        onToast={(t) => showToast(t)}
        onBack={() => setPage('tabs')}
      />,
      0.85,
      true,
    );
  }

  if (page === 'transaction' && selectedTx) {
    return renderShell(
      <TransactionDetailScreen
        lang={lang}
        w={w}
        rtl={rtl}
        currency={activeCurrency}
        tx={selectedTx}
        onToast={(t) => showToast(t)}
        onBack={() => setPage('tabs')}
      />,
      0.85,
      true,
    );
  }

  if (page === 'receipt' && receipt) {
    return renderShell(
      <ReceiptScreen
        lang={lang}
        w={w}
        rtl={rtl}
        receipt={receipt}
        onToast={(t) => showToast(t)}
        onDone={() => { setPage('tabs'); setTab('home'); }}
      />,
      1,
      true,
    );
  }

  if (page === 'business') {
    return renderShell(
      <BusinessScreen
        w={w}
        rtl={rtl}
        busy={busy}
        phone={phone}
        countryCode={countryCode}
        currency={currency}
        merchants={merchants}
        activeMerchant={activeMerchant}
        merchantAnalytics={merchantAnalytics}
        merchantOffers={merchantOffers}
        merchantCampaigns={merchantCampaigns}
        merchantCampaignAudit={merchantCampaignAudit}
        merchantStores={merchantStores}
        merchantMembers={merchantMembers}
        merchantInvitations={merchantInvitations}
        myMerchantInvitations={myMerchantInvitations}
        {...merchantFields}
        onSetField={setMerchantField}
        onToast={(t) => showToast(t)}
        onBack={() => setPage('tabs')}
        onLoadMerchant={(id) => void loadMerchant(id)}
        onCreateMerchant={async () => {
          if (!merchantFields.merchantLegalName.trim() || !merchantFields.merchantDisplayName.trim()) {
            showFeedback({ tone: 'warning', icon: 'alert', title: w.invalidRequest, message: rtl ? 'أدخل الاسم القانوني واسم النشاط التجاري.' : 'Enter both the legal name and display name.' });
            return;
          }
          const market = MARKETS.find((m) => m.code === countryCode)!;
          setBusy(true);
          try {
            const created = await api<{ merchantId: string }>('/merchants', token, 'POST', {
              legalName: merchantFields.merchantLegalName.trim(), displayName: merchantFields.merchantDisplayName.trim(),
              countryCode: market.code, currency: market.currency,
            });
            setMerchantField('merchantLegalName', '');
            setMerchantField('merchantDisplayName', '');
            setMerchants(await api<MerchantSummary[]>('/merchants/me', token));
            await loadMerchant(created.merchantId);
            showToast(rtl ? 'تم إنشاء الحساب التجاري' : 'Business account created', 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onSubmitKyb={async () => {
          if (!activeMerchant || merchantFields.registrationNumber.trim().length < 2) {
            showFeedback({ tone: 'warning', icon: 'alert', title: w.invalidRequest, message: rtl ? 'أدخل رقم تسجيل تجاري صحيح.' : 'Enter a valid business registration number.' });
            return;
          }
          setBusy(true);
          try {
            await api('/merchants/' + activeMerchant.merchantId + '/kyb/submit', token, 'POST', {
              registrationNumber: merchantFields.registrationNumber.trim(),
              documentTypes: ['trade_license', 'beneficial_owner_id', 'proof_of_address'],
            });
            setMerchantField('registrationNumber', '');
            await loadMerchant(activeMerchant.merchantId);
            showToast(rtl ? 'تم إرسال بيانات التحقق' : 'KYB submitted for review', 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onCreateMerchantAccount={async () => {
          if (!activeMerchant) return;
          setBusy(true);
          try {
            await api('/merchants/' + activeMerchant.merchantId + '/accounts', token, 'POST', { currency });
            await loadMerchant(activeMerchant.merchantId);
            showToast(rtl ? `تمت إضافة محفظة ${currency}` : `${currency} merchant wallet ready`, 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onCreateMerchantLink={async () => {
          if (!activeMerchant) return;
          const n = parseMoney(merchantFields.merchantLinkAmount);
          if (!n) {
            showFeedback({ tone: 'warning', icon: 'alert', title: w.invalidAmount, message: rtl ? 'أدخل مبلغًا أكبر من صفر.' : 'Enter an amount greater than 0.' });
            return;
          }
          setBusy(true);
          try {
            const r = await api<{ code: string; checkoutPath: string }>('/merchants/' + activeMerchant.merchantId + '/payment-links', token, 'POST', {
              amount: n, currency: activeMerchant.currency, description: 'Merchant checkout',
            });
            setMerchantField('merchantLinkCode', r.code);
            setMerchantField('merchantLinkAmount', '');
            await Clipboard.setStringAsync(r.checkoutPath);
            showToast(`${w.ready} · ${w.copied}`, 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onCreateOffer={async () => {
          if (!activeMerchant || !merchantFields.merchantOfferName.trim()) return;
          setBusy(true);
          try {
            await api('/merchants/' + activeMerchant.merchantId + '/offers', token, 'POST', { name: merchantFields.merchantOfferName.trim() });
            setMerchantField('merchantOfferName', '');
            await loadMerchant(activeMerchant.merchantId);
            showToast(rtl ? 'تم إنشاء العرض' : 'Offer created', 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onCreateCampaign={async () => {
          if (!activeMerchant || !merchantFields.merchantCampaignName.trim()) return;
          const budget = parseMoney(merchantFields.merchantCampaignBudget);
          if (!budget) {
            showFeedback({ tone: 'warning', icon: 'alert', title: w.invalidAmount, message: rtl ? 'أدخل ميزانية صحيحة.' : 'Enter a valid campaign budget.' });
            return;
          }
          setBusy(true);
          try {
            await api('/merchants/' + activeMerchant.merchantId + '/campaigns', token, 'POST', {
              name: merchantFields.merchantCampaignName.trim(), currency: activeMerchant.currency, budgetMinor: budget, pointsPerMinor: 1,
            });
            setMerchantField('merchantCampaignName', '');
            setMerchantField('merchantCampaignBudget', '');
            await loadMerchant(activeMerchant.merchantId);
            showToast(rtl ? 'تم إنشاء الحملة' : 'Campaign created', 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onSubmitCampaign={async (id) => {
          if (!activeMerchant) return;
          setBusy(true);
          try {
            await api('/merchants/' + activeMerchant.merchantId + '/campaigns/' + id + '/submit', token, 'POST', {});
            await loadMerchant(activeMerchant.merchantId);
            showToast(rtl ? 'تم إرسال الحملة للمراجعة' : 'Campaign submitted', 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onArchiveCampaign={async (id) => {
          if (!activeMerchant) return;
          setBusy(true);
          try {
            await api('/merchants/' + activeMerchant.merchantId + '/campaigns/' + id + '/archive', token, 'POST', {});
            await loadMerchant(activeMerchant.merchantId);
            showToast(rtl ? 'تمت أرشفة الحملة' : 'Campaign archived', 'info');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onLoadCampaignAudit={async (id) => {
          if (!activeMerchant) return;
          setBusy(true);
          try { setMerchantCampaignAudit({ campaignId: id, events: await api<any[]>('/merchants/' + activeMerchant.merchantId + '/campaigns/' + id + '/audit', token) }); }
          catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onCreateStore={async () => {
          if (!activeMerchant || merchantFields.merchantStoreName.trim().length < 2) {
            showFeedback({ tone: 'warning', icon: 'alert', title: w.invalidRequest, message: rtl ? 'أدخل اسم الفرع (حرفان على الأقل).' : 'Enter a store name (at least 2 characters).' });
            return;
          }
          setBusy(true);
          try {
            await api('/merchants/' + activeMerchant.merchantId + '/stores', token, 'POST', {
              name: merchantFields.merchantStoreName.trim(), countryCode: merchantFields.merchantStoreCountry,
              address: merchantFields.merchantStoreAddress.trim() || undefined,
            });
            setMerchantField('merchantStoreName', '');
            setMerchantField('merchantStoreAddress', '');
            await loadMerchant(activeMerchant.merchantId);
            showToast(rtl ? 'تم إنشاء الفرع' : 'Store created', 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onUpdateStoreStatus={async (store, status) => {
          if (!activeMerchant) return;
          setBusy(true);
          try {
            await api('/merchants/' + activeMerchant.merchantId + '/stores/' + store.storeId, token, 'PATCH', { status });
            await loadMerchant(activeMerchant.merchantId);
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onInviteMember={async () => {
          if (!activeMerchant || !/^\+[1-9]\d{7,14}$/.test(merchantFields.merchantInvitePhone.trim())) {
            showFeedback({ tone: 'warning', icon: 'alert', title: w.invalidPhone, message: rtl ? 'استخدم الصيغة الدولية مثل +201001234567.' : 'Use international format, e.g. +201001234567.' });
            return;
          }
          setBusy(true);
          try {
            await api('/merchants/' + activeMerchant.merchantId + '/invitations', token, 'POST', {
              phone: merchantFields.merchantInvitePhone.trim(), role: merchantFields.merchantInviteRole,
            });
            setMerchantField('merchantInvitePhone', '');
            await loadMerchant(activeMerchant.merchantId);
            showToast(rtl ? 'تم إرسال الدعوة' : 'Invitation sent', 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onAcceptInvitation={async (invId, mId) => {
          setBusy(true);
          try {
            await api('/merchant-invitations/' + invId + '/accept', token, 'POST');
            await refresh();
            await loadMerchant(mId);
            showToast(rtl ? 'تم قبول الدعوة' : 'Invitation accepted', 'success');
          } catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onRevokeInvitation={async (invId) => {
          if (!activeMerchant) return;
          setBusy(true);
          try { await api('/merchants/' + activeMerchant.merchantId + '/invitations/' + invId, token, 'DELETE'); await loadMerchant(activeMerchant.merchantId); }
          catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onChangeMemberRole={async (m, role) => {
          if (!activeMerchant) return;
          setBusy(true);
          try { await api('/merchants/' + activeMerchant.merchantId + '/members/' + m.userId + '/role', token, 'PATCH', { role }); await loadMerchant(activeMerchant.merchantId); }
          catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
        onRemoveMember={async (m) => {
          if (!activeMerchant) return;
          setBusy(true);
          try { await api('/merchants/' + activeMerchant.merchantId + '/members/' + m.userId, token, 'DELETE'); await loadMerchant(activeMerchant.merchantId); }
          catch (e) { showError(e); }
          finally { setBusy(false); }
        }}
      />,
      0.75,
      true,
    );
  }

  return renderShell(
    <View style={{ flex: 1 }}>
      {tab === 'home' && (
        isDesktopWeb ? (
          <WebHomeDashboard
            lang={lang}
            w={w}
            rtl={rtl}
            phone={phone}
            handle={onchainWallet?.wallet?.handle ?? null}
            walletAddress={onchainWallet?.wallet?.walletAddress ?? null}
            unifiedUsd={unifiedUsd}
            displayCurrency={displayCurrency}
            usdRates={onchainWallet?.rates}
            contacts={directoryContacts}
            balance={activeBalance}
            balanceVisible={balanceVisible}
            currency={activeCurrency}
            wallets={wallets}
            tx={unifiedTx}
            rewards={rewards}
            paymentRequests={paymentRequests}
            onToggleBalanceVisible={() => setBalanceVisible((v) => !v)}
            onSelectCurrency={(c) => {
              if (unifiedUsd) {
                setDisplayCurrency(c);
                showToast(rtl ? `عرض المعادل بعملة ${c}` : `Showing live ${c} equivalent`, 'info');
              } else {
                void createCurrencyWallet(c);
              }
            }}
            onOpenSend={(prefill) => {
              setAmount('');
              setTo(prefill || '');
              setNote('');
              setPage('send');
            }}
            onOpenReceive={() => {
              setPage('request');
              void loadReceiveCode();
            }}
            onOpenTopup={() => {
              setAmount('');
              setTopup(true);
            }}
            onOpenLink={() => {
              setLinkUrl('');
              setPage('link');
            }}
            onOpenActivity={() => setTab('activity')}
            onOpenRewards={() => setTab('rewards')}
            onSelectTx={(item) => {
              setSelectedTx(item);
              setPage('transaction');
            }}
            onToast={(t) => showToast(t)}
          />
        ) : (
          <HomeScreen
            lang={lang}
            w={w}
            rtl={rtl}
            phone={phone}
            handle={onchainWallet?.wallet?.handle ?? null}
            unifiedUsd={unifiedUsd}
            displayCurrency={displayCurrency}
            usdRates={onchainWallet?.rates}
            contacts={directoryContacts}
            balance={activeBalance}
            balanceVisible={balanceVisible}
            currency={activeCurrency}
            wallets={wallets}
            tx={unifiedTx}
            paymentRequests={paymentRequests}
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            onToggleBalanceVisible={() => setBalanceVisible((v) => !v)}
            onSelectCurrency={(c) => {
              if (unifiedUsd) {
                setDisplayCurrency(c);
                showToast(rtl ? `عرض المعادل بعملة ${c}` : `Showing live ${c} equivalent`, 'info');
              } else {
                void createCurrencyWallet(c);
              }
            }}
            onOpenSend={(prefill) => {
              setAmount('');
              setTo(prefill || '');
              setNote('');
              setPage('send');
            }}
            onOpenReceive={() => {
              setPage('request');
              void loadReceiveCode();
            }}
            onOpenTopup={() => {
              setAmount('');
              setTopup(true);
            }}
            onOpenLink={() => {
              setLinkUrl('');
              setPage('link');
            }}
            onOpenBusiness={openBusiness}
            onOpenActivity={() => setTab('activity')}
            onSelectTx={(item) => {
              setSelectedTx(item);
              setPage('transaction');
            }}
          />
        )
      )}

      {tab === 'activity' && (
        <View style={isDesktopWeb ? styles.desktopSubWrap : { flex: 1 }}>
          <ActivityScreen
            lang={lang}
            w={w}
            rtl={rtl}
            currency={activeCurrency}
            tx={unifiedTx}
            filter={activityFilter}
            search={activitySearch}
            refreshing={refreshing}
            onChangeFilter={setActivityFilter}
            onChangeSearch={setActivitySearch}
            onRefresh={() => void refresh()}
            onSelectTx={(item) => {
              setSelectedTx(item);
              setPage('transaction');
            }}
          />
        </View>
      )}

      {tab === 'rewards' && (
        <View style={isDesktopWeb ? styles.desktopSubWrap : { flex: 1 }}>
          <RewardsScreen
            lang={lang}
            w={w}
            rtl={rtl}
            rewards={rewards}
            referralInput={referralInput}
            busy={busy}
            refreshing={refreshing}
            onChangeReferral={setReferralInput}
            onClaimReferral={() => void claimReferral()}
            onRefresh={() => void refresh()}
            onToast={(t) => showToast(t)}
          />
        </View>
      )}

      {tab === 'account' && (
        <View style={isDesktopWeb ? styles.desktopSubWrap : { flex: 1 }}>
          <AccountScreen
            lang={lang}
            w={w}
            rtl={rtl}
            phone={phone}
            email={onchainWallet?.wallet?.email ?? null}
            handle={onchainWallet?.wallet?.handle ?? null}
            walletAddress={onchainWallet?.wallet?.walletAddress ?? null}
            currency={activeCurrency}
            sessions={sessions}
            busy={busy}
            onSetLang={(l) => void setLanguage(l)}
            onOpenBusiness={openBusiness}
            onUpdateHandle={
              onchainWallet?.wallet
                ? async (newHandle) => {
                    setBusy(true);
                    try {
                      const updated = await api<OnchainWalletResponse>('/onchain/wallet/bind', token, 'POST', {
                        walletAddress: onchainWallet.wallet!.walletAddress,
                        handle: newHandle,
                        provider: onchainWallet.wallet!.provider,
                      });
                      setOnchainWallet(updated);
                      showToast(rtl ? `تم تحديث الاسم إلى ${updated.wallet?.handle}` : `Handle updated to ${updated.wallet?.handle}`);
                    } catch (e) {
                      showError(e);
                    } finally {
                      setBusy(false);
                    }
                  }
                : undefined
            }
            onRevokeSession={(id) => void revokeSession(id)}
            onLogout={() => promptLogout(false)}
            onLogoutAll={() => promptLogout(true)}
            onToast={(t) => showToast(t)}
          />
        </View>
      )}

      {/* Floating Glass Pill Bottom Dock (Mobile / Compact Viewports Only) */}
      {!isDesktopWeb && (
        <View pointerEvents="box-none" style={styles.dockWrap}>
          <GlassSurface variant="card" radius={34} style={[styles.dock, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
            {[
              { id: 'home' as const, label: w.home, icon: (a: boolean) => <IconHome size={18} color={a ? COLORS.white : 'rgba(255,255,255,0.45)'} filled={a} /> },
              { id: 'activity' as const, label: w.activity, icon: (a: boolean) => <IconChart size={18} color={a ? COLORS.white : 'rgba(255,255,255,0.45)'} strokeWidth={1.5} /> },
              { id: 'rewards' as const, label: w.rewards, icon: (a: boolean) => <IconSparkle size={18} color={a ? COLORS.white : 'rgba(255,255,255,0.45)'} strokeWidth={1.5} /> },
              { id: 'account' as const, label: w.account, icon: (a: boolean) => <IconSettings size={18} color={a ? COLORS.white : 'rgba(255,255,255,0.45)'} strokeWidth={1.5} /> },
            ].map((item) => {
              const active = tab === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setTab(item.id)}
                  style={{ flex: 1 }}
                >
                  {active ? (
                    <GlassSurface variant="dockActive" radius={28} style={styles.dockItem}>
                      {item.icon(true)}
                      <Text style={[styles.dockLabel, styles.dockLabelActive]} numberOfLines={1}>
                        {item.label}
                      </Text>
                    </GlassSurface>
                  ) : (
                    <View style={styles.dockItem}>
                      {item.icon(false)}
                      <Text style={styles.dockLabel} numberOfLines={1}>
                        {item.label}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </GlassSurface>
        </View>
      )}
    </View>,
    tab === 'home' ? 1 : 0.72,
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  safe: {
    flex: 1,
    paddingTop: TOP_INSET,
  },
  desktopSubWrap: {
    flex: 1,
    width: '100%',
    maxWidth: 880,
    alignSelf: 'center',
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  dockWrap: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 18,
  },
  dock: {
    backgroundColor: 'rgba(18, 19, 25, 0.90)',
    paddingVertical: 5,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  dockItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 3,
  },
  dockLabel: {
    color: 'rgba(255,255,255,0.44)',
    fontSize: 10,
    fontWeight: '400',
  },
  dockLabelActive: {
    color: COLORS.white,
    fontWeight: '500',
  },
});
