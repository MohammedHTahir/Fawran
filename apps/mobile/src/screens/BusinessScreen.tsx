import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  MarketCode, MerchantAnalytics, MerchantDetails, MerchantInvitation, MerchantMember,
  MerchantStore, MerchantSummary, MyMerchantInvitation,
} from '../api';
import { IconBack } from '../components/Icons';
import { Copy, MARKETS, money } from '../i18n';
import { COLORS } from '../theme';

export interface BusinessScreenProps {
  w: Copy; rtl: boolean; busy: boolean; phone: string; countryCode: MarketCode; currency: string;
  merchants: MerchantSummary[];
  activeMerchant: MerchantDetails | null;
  merchantAnalytics: MerchantAnalytics | null;
  merchantOffers: any[];
  merchantCampaigns: any[];
  merchantCampaignAudit: { campaignId: string; events: any[] } | null;
  merchantStores: MerchantStore[];
  merchantMembers: MerchantMember[];
  merchantInvitations: MerchantInvitation[];
  myMerchantInvitations: MyMerchantInvitation[];
  merchantLegalName: string; merchantDisplayName: string; registrationNumber: string;
  merchantLinkAmount: string; merchantLinkCode: string;
  merchantOfferName: string; merchantCampaignName: string; merchantCampaignBudget: string;
  merchantStoreName: string; merchantStoreAddress: string; merchantStoreCountry: MarketCode;
  merchantInvitePhone: string; merchantInviteRole: 'admin' | 'manager' | 'viewer';
  onSetField: (field: string, value: any) => void;
  onBack: () => void;
  onLoadMerchant: (id: string) => void;
  onCreateMerchant: () => void;
  onSubmitKyb: () => void;
  onCreateMerchantAccount: () => void;
  onCreateMerchantLink: () => void;
  onCreateOffer: () => void;
  onCreateCampaign: () => void;
  onSubmitCampaign: (id: string) => void;
  onArchiveCampaign: (id: string) => void;
  onLoadCampaignAudit: (id: string) => void;
  onCreateStore: () => void;
  onUpdateStoreStatus: (s: MerchantStore, status: 'active' | 'suspended') => void;
  onInviteMember: () => void;
  onAcceptInvitation: (invId: string, merchantId: string) => void;
  onRevokeInvitation: (invId: string) => void;
  onChangeMemberRole: (m: MerchantMember, role: 'admin' | 'manager' | 'viewer') => void;
  onRemoveMember: (m: MerchantMember) => void;
  onToast: (text: string) => void;
}

export function BusinessScreen(props: BusinessScreenProps) {
  const { w, rtl, busy, activeMerchant } = props;

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={[styles.header, { flexDirection: rtl ? 'row-reverse' : 'row' }]}>
        <Pressable accessibilityRole="button" onPress={props.onBack} style={styles.circleBtn}>
          <IconBack size={18} color={COLORS.white} rtl={rtl} />
        </Pressable>
        <Text style={[styles.headerTitle, { textAlign: rtl ? 'right' : 'left' }]}>{w.business}</Text>
        <View style={{ width: 42 }} />
      </View>

      {props.myMerchantInvitations.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{rtl ? 'دعوات الأعمال الواردة' : 'Business invitations'}</Text>
          {props.myMerchantInvitations.map((inv) => (
            <View key={inv.invitationId} style={styles.itemRow}>
              <Text style={styles.itemTitle}>{inv.merchantName}</Text>
              <Text style={styles.muted}>{inv.role} · {inv.invitedByPhone}</Text>
              <Pressable disabled={busy} onPress={() => props.onAcceptInvitation(inv.invitationId, inv.merchantId)} style={[styles.whiteBtn, { marginTop: 8 }]}>
                <Text style={styles.whiteBtnText}>{rtl ? 'قبول الدعوة' : 'Accept invitation'}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {props.merchants.length > 0 && (
        <View style={styles.chipRow}>
          {props.merchants.map((m) => {
            const selected = activeMerchant?.merchantId === m.id;
            return (
              <Pressable key={m.id} onPress={() => props.onLoadMerchant(m.id)} style={[styles.chip, selected && styles.chipActive]}>
                <Text style={[styles.chipText, selected && styles.chipTextActive]}>{m.display_name}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {!activeMerchant ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{w.createBusiness}</Text>
          <TextInput value={props.merchantLegalName} onChangeText={(v) => props.onSetField('merchantLegalName', v)} placeholder={w.legalName} placeholderTextColor={COLORS.textSubtle} style={styles.input} />
          <TextInput value={props.merchantDisplayName} onChangeText={(v) => props.onSetField('merchantDisplayName', v)} placeholder={w.displayName} placeholderTextColor={COLORS.textSubtle} style={styles.input} />
          <Text style={styles.muted}>{props.countryCode} · {MARKETS.find((m) => m.code === props.countryCode)?.currency || props.currency}</Text>
          <Pressable disabled={busy} onPress={props.onCreateMerchant} style={styles.whiteBtn}>
            {busy ? <ActivityIndicator color={COLORS.bg} /> : <Text style={styles.whiteBtnText}>{w.createBusiness}</Text>}
          </Pressable>
          <Text style={styles.note}>{w.businessNote}</Text>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.heroName}>{activeMerchant.displayName}</Text>
            <Text style={styles.muted}>{activeMerchant.legalName}</Text>
            <View style={styles.kvRow}><Text style={styles.muted}>{w.kyb}</Text><Text style={styles.kvVal}>{activeMerchant.kybStatus}</Text></View>
            <View style={styles.kvRow}><Text style={styles.muted}>{w.settlement}</Text><Text style={styles.kvVal}>{activeMerchant.accounts[0]?.settlementStatus || 'blocked'}</Text></View>
            <View style={styles.kvRow}><Text style={styles.muted}>{w.status}</Text><Text style={styles.kvVal}>{activeMerchant.status}</Text></View>
            {activeMerchant.accounts.map((a) => (
              <View key={a.currency} style={styles.kvRow}>
                <Text style={styles.itemTitle}>{a.currency}</Text>
                <Text style={styles.itemTitle}>{money(a.balance)} {a.currency}</Text>
              </View>
            ))}
            <Pressable disabled={busy} onPress={props.onCreateMerchantAccount} style={styles.ghostBtn}>
              <Text style={styles.ghostBtnText}>{w.createMerchantAccount}</Text>
            </Pressable>
          </View>

          {/* Analytics */}
          <View style={styles.card}>
            <View style={styles.kvRow}>
              <Text style={styles.cardTitle}>{w.analytics}</Text>
              <Text style={styles.muted}>{w.last30days}</Text>
            </View>
            <View style={styles.statRow}>
              <View style={styles.statTile}>
                <Text style={styles.muted}>{w.paymentLinks}</Text>
                <Text style={styles.statNum}>{props.merchantAnalytics?.totals.linkCount ?? 0}</Text>
              </View>
              <View style={styles.statTile}>
                <Text style={styles.muted}>{w.paidPayments}</Text>
                <Text style={[styles.statNum, { color: COLORS.positive }]}>{props.merchantAnalytics?.totals.paidCount ?? 0}</Text>
              </View>
            </View>
          </View>

          {activeMerchant.kybStatus !== 'approved' ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{w.submitKyb}</Text>
              <TextInput value={props.registrationNumber} onChangeText={(v) => props.onSetField('registrationNumber', v)} placeholder="REG-123456" placeholderTextColor={COLORS.textSubtle} style={styles.input} />
              <Pressable disabled={busy} onPress={props.onSubmitKyb} style={styles.whiteBtn}>
                <Text style={styles.whiteBtnText}>{w.submitKyb}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{w.createMerchantLink}</Text>
              <TextInput value={props.merchantLinkAmount} onChangeText={(v) => props.onSetField('merchantLinkAmount', v)} placeholder="0.00" placeholderTextColor={COLORS.textSubtle} keyboardType="decimal-pad" style={styles.input} />
              <Pressable disabled={busy} onPress={props.onCreateMerchantLink} style={styles.whiteBtn}>
                <Text style={styles.whiteBtnText}>{w.createMerchantLink}</Text>
              </Pressable>
              {props.merchantLinkCode ? (
                <Pressable onPress={() => void Clipboard.setStringAsync(props.merchantLinkCode).then(() => props.onToast(w.copied))} style={styles.ghostBtn}>
                  <Text style={styles.ghostBtnText}>{w.copy}: {props.merchantLinkCode}</Text>
                </Pressable>
              ) : null}

              <Text style={[styles.cardTitle, { marginTop: 10 }]}>{w.createOffer}</Text>
              <TextInput value={props.merchantOfferName} onChangeText={(v) => props.onSetField('merchantOfferName', v)} placeholder={w.offerName} placeholderTextColor={COLORS.textSubtle} style={styles.input} />
              <Pressable disabled={busy} onPress={props.onCreateOffer} style={styles.ghostBtn}><Text style={styles.ghostBtnText}>{w.createOffer}</Text></Pressable>

              <Text style={[styles.cardTitle, { marginTop: 10 }]}>{w.createCampaign}</Text>
              <TextInput value={props.merchantCampaignName} onChangeText={(v) => props.onSetField('merchantCampaignName', v)} placeholder={w.campaignName} placeholderTextColor={COLORS.textSubtle} style={styles.input} />
              <TextInput value={props.merchantCampaignBudget} onChangeText={(v) => props.onSetField('merchantCampaignBudget', v)} placeholder={w.campaignBudget} placeholderTextColor={COLORS.textSubtle} keyboardType="numeric" style={styles.input} />
              <Pressable disabled={busy} onPress={props.onCreateCampaign} style={styles.ghostBtn}><Text style={styles.ghostBtnText}>{w.createCampaign}</Text></Pressable>
            </View>
          )}

          {/* Campaigns & Offers */}
          {(props.merchantOffers.length > 0 || props.merchantCampaigns.length > 0) && (
            <View style={styles.card}>
              {props.merchantCampaigns.map((c) => (
                <View key={c.id} style={styles.itemRow}>
                  <View style={styles.kvRow}>
                    <Text style={styles.itemTitle}>{c.name}</Text>
                    <Text style={styles.muted}>{c.status}</Text>
                  </View>
                  <View style={styles.chipRow}>
                    {['owner', 'admin'].includes(activeMerchant.role) && ['pending_funding', 'rejected'].includes(c.status) && (
                      <Pressable onPress={() => props.onSubmitCampaign(c.id)} style={styles.chip}><Text style={styles.chipText}>{w.submitCampaignReview}</Text></Pressable>
                    )}
                    {['owner', 'admin'].includes(activeMerchant.role) && ['pending_funding', 'rejected', 'approved', 'draft'].includes(c.status) && (
                      <Pressable onPress={() => props.onArchiveCampaign(c.id)} style={[styles.chip, { borderColor: COLORS.danger }]}><Text style={[styles.chipText, { color: COLORS.danger }]}>{w.archiveCampaign}</Text></Pressable>
                    )}
                    <Pressable onPress={() => props.onLoadCampaignAudit(c.id)} style={styles.chip}><Text style={styles.chipText}>{w.campaignAudit}</Text></Pressable>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Stores */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{rtl ? 'الفروع والمتاجر' : 'Stores & branches'}</Text>
            {props.merchantStores.map((s) => (
              <View key={s.storeId} style={styles.itemRow}>
                <View style={styles.kvRow}>
                  <Text style={styles.itemTitle}>{s.name}</Text>
                  {['owner', 'admin'].includes(activeMerchant.role) && (
                    <Pressable onPress={() => props.onUpdateStoreStatus(s, s.status === 'active' ? 'suspended' : 'active')}>
                      <Text style={{ color: s.status === 'active' ? COLORS.danger : COLORS.positive, fontWeight: '700', fontSize: 12 }}>
                        {s.status === 'active' ? (rtl ? 'إيقاف' : 'Suspend') : (rtl ? 'تفعيل' : 'Activate')}
                      </Text>
                    </Pressable>
                  )}
                </View>
                <Text style={styles.muted}>{s.countryCode}{s.address ? ` · ${s.address}` : ''} · {s.status}</Text>
              </View>
            ))}
            {['owner', 'admin', 'manager'].includes(activeMerchant.role) && (
              <>
                <TextInput value={props.merchantStoreName} onChangeText={(v) => props.onSetField('merchantStoreName', v)} placeholder={rtl ? 'اسم الفرع' : 'Store name'} placeholderTextColor={COLORS.textSubtle} style={styles.input} />
                <TextInput value={props.merchantStoreAddress} onChangeText={(v) => props.onSetField('merchantStoreAddress', v)} placeholder={rtl ? 'العنوان (اختياري)' : 'Address (optional)'} placeholderTextColor={COLORS.textSubtle} style={styles.input} />
                <Pressable disabled={busy} onPress={props.onCreateStore} style={styles.ghostBtn}>
                  <Text style={styles.ghostBtnText}>{rtl ? 'إنشاء فرع' : 'Create store'}</Text>
                </Pressable>
              </>
            )}
          </View>

          {/* Team Members */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{rtl ? 'فريق العمل' : 'Team members'}</Text>
            {props.merchantMembers.map((m) => (
              <View key={m.userId} style={styles.itemRow}>
                <View style={styles.kvRow}>
                  <Text style={styles.itemTitle}>{m.phone}</Text>
                  <Text style={styles.muted}>{m.role.toUpperCase()}</Text>
                </View>
              </View>
            ))}
            {['owner', 'admin'].includes(activeMerchant.role) && (
              <>
                <TextInput value={props.merchantInvitePhone} onChangeText={(v) => props.onSetField('merchantInvitePhone', v)} placeholder="+201001234567" placeholderTextColor={COLORS.textSubtle} keyboardType="phone-pad" style={styles.input} />
                <View style={styles.chipRow}>
                  {(activeMerchant.role === 'owner' ? (['admin', 'manager', 'viewer'] as const) : (['manager', 'viewer'] as const)).map((r) => (
                    <Pressable key={r} onPress={() => props.onSetField('merchantInviteRole', r)} style={[styles.chip, props.merchantInviteRole === r && styles.chipActive]}>
                      <Text style={[styles.chipText, props.merchantInviteRole === r && styles.chipTextActive]}>{r}</Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable disabled={busy} onPress={props.onInviteMember} style={styles.ghostBtn}>
                  <Text style={styles.ghostBtnText}>{rtl ? 'إرسال الدعوة' : 'Invite member'}</Text>
                </Pressable>
              </>
            )}
          </View>
        </>
      )}
      <Text style={styles.note}>{w.businessNote}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 48, gap: 14 },
  header: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  circleBtn: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: COLORS.glass, borderWidth: 1, borderColor: COLORS.border,
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { flex: 1, color: COLORS.white, fontSize: 18, fontWeight: '700', paddingHorizontal: 12 },
  card: {
    backgroundColor: COLORS.glass, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 24, padding: 18, gap: 10,
  },
  heroName: { color: COLORS.white, fontSize: 20, fontWeight: '700' },
  cardTitle: { color: COLORS.white, fontSize: 16, fontWeight: '600' },
  itemRow: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.08)', gap: 6 },
  itemTitle: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  muted: { color: COLORS.textMuted, fontSize: 12 },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kvVal: { color: COLORS.white, fontSize: 13, fontWeight: '600' },
  statRow: { flexDirection: 'row', gap: 10 },
  statTile: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 16,
    borderWidth: 1, borderColor: COLORS.border, padding: 14, gap: 4,
  },
  statNum: { color: COLORS.white, fontSize: 22, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14,
    backgroundColor: COLORS.glass, borderWidth: 1, borderColor: COLORS.border,
  },
  chipActive: { backgroundColor: COLORS.white, borderColor: COLORS.white },
  chipText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: COLORS.bg },
  input: {
    backgroundColor: 'rgba(0,0,0,0.3)', borderWidth: 1, borderColor: COLORS.borderStrong,
    borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, color: COLORS.white, fontSize: 14.5,
  },
  whiteBtn: { height: 48, borderRadius: 24, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  whiteBtnText: { color: COLORS.bg, fontSize: 14.5, fontWeight: '700' },
  ghostBtn: {
    height: 46, borderRadius: 23, backgroundColor: COLORS.glass,
    borderWidth: 1, borderColor: COLORS.borderStrong, alignItems: 'center', justifyContent: 'center',
  },
  ghostBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  note: { color: COLORS.textSubtle, fontSize: 11.5, textAlign: 'center', marginTop: 4 },
});
