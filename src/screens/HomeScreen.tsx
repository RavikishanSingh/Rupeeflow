import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Card, EmptyState, SourceBadge } from '../components/ui';
import { Icon } from '../components/Icon';
import { FadeInUp, GlassPressable, PulseDot } from '../components/Motion';
import { useTheme } from '../theme/tokens';
import {
  AnalysisSummary,
  PersonBalanceSummary,
  Transaction,
} from '../domain/types';
import { formatPaiseToINR, formatShortDate } from '../domain/money';

function forLabel(tx: Transaction): string {
  const first = tx.beneficiaries?.[0];
  if (tx.direction === 'income') {
    if (first && first.beneficiaryType === 'person' && first.beneficiaryName) {
      return `From ${first.beneficiaryName}`;
    }
    if (first && first.beneficiaryType === 'group' && first.beneficiaryName) {
      return `Received • ${first.beneficiaryName}`;
    }
    return tx.merchant ? `From ${tx.merchant}` : 'Received • For me';
  }
  if (!first) return 'Myself';
  if (first.beneficiaryType === 'user') return 'Myself';
  return first.beneficiaryName ?? 'Friend';
}

export function HomeScreen({
  monthAnalysis,
  weekAnalysis,
  pendingDrafts,
  personBalances,
  recentTransactions,
  onOpenSettings,
  onOpenAddPayment,
  onOpenDraft,
  onOpenTransaction,
  onOpenFriends,
  onOpenHistory,
  onOpenAnalysis,
  onGotPaidForPerson,
}: {
  monthAnalysis: AnalysisSummary;
  weekAnalysis: AnalysisSummary;
  pendingDrafts: Transaction[];
  personBalances: PersonBalanceSummary[];
  recentTransactions: Transaction[];
  onOpenSettings: () => void;
  onOpenAddPayment: () => void;
  onOpenDraft: (draft: Transaction) => void;
  onOpenTransaction: (tx: Transaction) => void;
  onOpenFriends: () => void;
  onOpenHistory: () => void;
  onOpenAnalysis: () => void;
  onGotPaidForPerson: (personId: string) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const owingPeople = personBalances
    .filter(p => p.owedToMePaise > 0)
    .sort((a, b) => b.owedToMePaise - a.owedToMePaise);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.container,
        { paddingBottom: Math.max(126, insets.bottom + 110) },
      ]}
      showsVerticalScrollIndicator={false}>
      {/* Header */}
      <FadeInUp delay={0}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.brand, { color: theme.text }]}>RupeeFlow</Text>
            <Text style={[styles.subtitle, { color: theme.textMuted }]}>
              Simple payments & friend records
            </Text>
          </View>
          <GlassPressable
            onPress={onOpenSettings}
            scaleTo={0.9}
            style={[
              styles.iconBtn,
              {
                backgroundColor: theme.glassStrong,
                borderColor: theme.glassBorder,
              },
            ]}>
            <Icon name="settings" size={20} color={theme.text} />
          </GlassPressable>
        </View>
      </FadeInUp>

      {/* Hero: Friends owe you (Emerald Liquid Glass card) */}
      <FadeInUp delay={55}>
        <GlassPressable onPress={onOpenFriends} scaleTo={0.975} style={styles.heroWrap}>
          <View
            style={[
              styles.hero,
              {
                borderColor: 'rgba(255,255,255,0.28)',
                shadowColor: theme.primary,
              },
            ]}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id="homeHeroGrad" x1="0" y1="0" x2="1" y2="1">
                    <Stop offset="0%" stopColor="#1B6649" />
                    <Stop offset="55%" stopColor="#124533" />
                    <Stop offset="100%" stopColor="#0B2E22" />
                  </LinearGradient>
                  <LinearGradient id="homeHeroSheen" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
                    <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100" height="100" fill="url(#homeHeroGrad)" />
                <Rect x="0" y="0" width="100" height="55" fill="url(#homeHeroSheen)" />
              </Svg>
            </View>
            <View pointerEvents="none" style={styles.heroSheenLine} />

            <View style={styles.heroTop}>
              <Text style={[styles.heroLabel, { color: theme.heroSubtext }]}>
                Friends owe you
              </Text>
              <View style={[styles.heroPill, { backgroundColor: theme.heroPillBg }]}>
                <Text style={[styles.heroPillText, { color: theme.heroPillText }]}>
                  {owingPeople.length} {owingPeople.length === 1 ? 'friend' : 'friends'}
                </Text>
              </View>
            </View>
            <Text style={styles.heroAmount}>
              {formatPaiseToINR(monthAnalysis.totalStillPendingPaise)}
            </Text>
            <View style={styles.heroBottom}>
              <Text style={[styles.heroHint, { color: theme.heroSubtext }]}>
                Tap to collect or see friend records
              </Text>
              <Icon name="chevron-right" size={18} color={theme.heroSubtext} />
            </View>
          </View>
        </GlassPressable>
      </FadeInUp>

      {/* Quick Add Glass CTA */}
      <FadeInUp delay={105}>
        <GlassPressable
          onPress={onOpenAddPayment}
          scaleTo={0.97}
          style={[
            styles.quickAdd,
            {
              backgroundColor: theme.glassStrong,
              borderColor: theme.glassBorder,
              shadowColor: theme.glassShadow,
            },
          ]}>
          <View
            pointerEvents="none"
            style={[styles.topSheen, { backgroundColor: theme.glassSheen }]}
          />
          <View style={[styles.quickAddIcon, { backgroundColor: theme.primary }]}>
            <Icon name="plus" size={18} color={theme.primaryText} strokeWidth={2.5} />
          </View>
          <View style={styles.flex1}>
            <Text style={[styles.quickAddTitle, { color: theme.text }]}>Add a payment</Text>
            <Text style={[styles.quickAddSub, { color: theme.textMuted }]}>
              Or share any GPay / BHIM receipt to RupeeFlow
            </Text>
          </View>
          <Icon name="chevron-right" size={18} color={theme.primary} />
        </GlassPressable>
      </FadeInUp>

      {/* Quick Week & Month Summary */}
      <FadeInUp delay={150}>
        <View style={styles.kpiRow}>
          <GlassPressable onPress={onOpenAnalysis} style={styles.flex1}>
            <Card style={styles.kpiCard}>
              <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>This week</Text>
              <Text style={[styles.kpiValue, { color: theme.text }]}>
                {formatPaiseToINR(weekAnalysis.totalSpentPaise, { showDecimals: 'never' })}
              </Text>
              <Text style={[styles.kpiMeta, { color: theme.textSecondary }]}>
                {weekAnalysis.transactionCount} payment
                {weekAnalysis.transactionCount === 1 ? '' : 's'}
              </Text>
            </Card>
          </GlassPressable>
          <GlassPressable onPress={onOpenAnalysis} style={styles.flex1}>
            <Card style={styles.kpiCard}>
              <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>This month</Text>
              <Text style={[styles.kpiValue, { color: theme.text }]}>
                {formatPaiseToINR(monthAnalysis.totalSpentPaise, { showDecimals: 'never' })}
              </Text>
              <Text style={[styles.kpiMeta, { color: theme.primary }]}>See analysis →</Text>
            </Card>
          </GlassPressable>
        </View>
      </FadeInUp>

      {/* Detected Payment Drafts */}
      {pendingDrafts.length > 0 ? (
        <FadeInUp delay={190}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.rowCenter}>
                <PulseDot color={theme.warning} size={8} />
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Confirm detected payments ({pendingDrafts.length})
                </Text>
              </View>
            </View>
            <View style={styles.gap8}>
              {pendingDrafts.slice(0, 3).map(draft => (
                <GlassPressable
                  key={draft.id}
                  onPress={() => onOpenDraft(draft)}
                  scaleTo={0.97}
                  style={[
                    styles.draftCard,
                    {
                      backgroundColor: theme.warningBg,
                      borderColor: theme.warning + '40',
                    },
                  ]}>
                  <View style={styles.flex1}>
                    <View style={styles.draftTopRow}>
                      <SourceBadge source={draft.sourceApp} />
                      <Text style={[styles.draftTime, { color: theme.warning }]}>
                        {formatShortDate(draft.transactionAt)}
                      </Text>
                    </View>
                    <Text style={[styles.draftTitle, { color: theme.text }]} numberOfLines={1}>
                      {draft.purpose}
                    </Text>
                    <Text style={[styles.draftHint, { color: theme.textSecondary }]}>
                      {draft.direction === 'income'
                        ? 'Received — tap to save for you or pick sender'
                        : 'Tap to pick who it was for'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.draftAmt,
                      { color: draft.direction === 'income' ? theme.positive : theme.text },
                    ]}>
                    {draft.direction === 'income' ? '+' : ''}
                    {formatPaiseToINR(draft.amountPaise)}
                  </Text>
                </GlassPressable>
              ))}
            </View>
          </View>
        </FadeInUp>
      ) : null}

      {/* Friends who owe you */}
      <FadeInUp delay={225}>
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Waiting to collect</Text>
            {owingPeople.length > 0 ? (
              <GlassPressable onPress={onOpenFriends}>
                <Text style={[styles.linkText, { color: theme.primary }]}>See all</Text>
              </GlassPressable>
            ) : null}
          </View>
          {owingPeople.length === 0 ? (
            <Card>
              <Text style={[styles.miniEmpty, { color: theme.textSecondary }]}>
                Everyone is settled up! When you pay for a friend, they’ll show up here
                automatically.
              </Text>
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {owingPeople.slice(0, 4).map((item, idx) => (
                <View
                  key={item.person.id}
                  style={[
                    styles.personRow,
                    idx > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: theme.glassBorderInner,
                    },
                  ]}>
                  <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
                    <Text style={[styles.avatarText, { color: theme.primary }]}>
                      {item.person.displayName[0]?.toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.rowTitle, { color: theme.text }]}>
                      {item.person.displayName}
                    </Text>
                    <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                      {item.openReceivableCount} payment
                      {item.openReceivableCount === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <Text style={[styles.rowAmt, { color: theme.positive }]}>
                    {formatPaiseToINR(item.owedToMePaise)}
                  </Text>
                  <GlassPressable
                    onPress={() => onGotPaidForPerson(item.person.id)}
                    scaleTo={0.92}
                    style={[
                      styles.gotPaidBtn,
                      {
                        backgroundColor: theme.primarySoft,
                        borderColor: theme.primary + '30',
                      },
                    ]}>
                    <Text style={[styles.gotPaidText, { color: theme.primary }]}>Got Paid</Text>
                  </GlassPressable>
                </View>
              ))}
            </Card>
          )}
        </View>
      </FadeInUp>

      {/* Recent payments */}
      <FadeInUp delay={265}>
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Recent payments</Text>
            <GlassPressable onPress={onOpenHistory}>
              <Text style={[styles.linkText, { color: theme.primary }]}>View all</Text>
            </GlassPressable>
          </View>
          {recentTransactions.length === 0 ? (
            <Card>
              <EmptyState
                icon="wallet"
                title="No payments recorded yet"
                subtitle="Tap “Add a payment” above to record your first one."
                actionLabel="Add payment"
                onAction={onOpenAddPayment}
              />
            </Card>
          ) : (
            <Card style={styles.listCard}>
              {recentTransactions.slice(0, 5).map((tx, idx) => (
                <GlassPressable
                  key={tx.id}
                  onPress={() => onOpenTransaction(tx)}
                  scaleTo={0.985}
                  style={[
                    styles.txRow,
                    idx > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: theme.glassBorderInner,
                    },
                  ]}>
                  <View
                    style={[
                      styles.catIconBox,
                      { backgroundColor: (tx.categoryColor ?? theme.primary) + '20' },
                    ]}>
                    <Icon
                      name={tx.categoryIcon ?? 'tag'}
                      size={17}
                      color={tx.categoryColor ?? theme.primary}
                    />
                  </View>
                  <View style={styles.flex1}>
                    <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                      {tx.purpose}
                    </Text>
                    <View style={styles.txMeta}>
                      <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                        {forLabel(tx)} • {formatShortDate(tx.transactionAt)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.alignEnd}>
                    <Text
                      style={[
                        styles.rowAmt,
                        {
                          color:
                            tx.direction === 'income' || tx.direction === 'refund'
                              ? theme.positive
                              : theme.text,
                        },
                      ]}>
                      {tx.direction === 'income' || tx.direction === 'refund' ? '+' : ''}
                      {formatPaiseToINR(tx.amountPaise)}
                    </Text>
                    {tx.direction === 'income' ? (
                      <Text style={[styles.repayHint, { color: theme.positive }]}>Received</Text>
                    ) : (tx.repayableTotalPaise ?? 0) > 0 ? (
                      <Text style={[styles.repayHint, { color: theme.positive }]}>Owes you</Text>
                    ) : null}
                  </View>
                </GlassPressable>
              ))}
            </Card>
          )}
        </View>
      </FadeInUp>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  gap8: { gap: 8 },
  alignEnd: { alignItems: 'flex-end' },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  container: { padding: 18 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  brand: {
    fontSize: 27,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    marginTop: 2,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroWrap: {
    marginBottom: 12,
  },
  hero: {
    borderRadius: 28,
    padding: 22,
    borderWidth: 1.2,
    overflow: 'hidden',
    shadowOpacity: 0.28,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  heroSheenLine: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1.2,
    backgroundColor: 'rgba(255,255,255,0.48)',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  heroPill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  heroPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  heroAmount: {
    fontSize: 44,
    fontWeight: '900',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    marginTop: 10,
    letterSpacing: -1,
  },
  heroBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  heroHint: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  quickAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 22,
    borderWidth: 1.2,
    padding: 14,
    marginBottom: 12,
    overflow: 'hidden',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    opacity: 0.85,
  },
  quickAddIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  quickAddSub: {
    fontSize: 12,
    marginTop: 1,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  kpiCard: {
    padding: 14,
  },
  kpiLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    marginTop: 6,
  },
  kpiMeta: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  section: {
    marginBottom: 18,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  draftCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
  },
  draftTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  draftTime: {
    fontSize: 11,
    fontWeight: '700',
  },
  draftTitle: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  draftHint: {
    fontSize: 12,
    marginTop: 2,
  },
  draftAmt: {
    fontSize: 17,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  miniEmpty: {
    fontSize: 13,
    lineHeight: 19,
  },
  listCard: {
    paddingVertical: 6,
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  rowAmt: {
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  gotPaidBtn: {
    minHeight: 36,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gotPaidText: {
    fontSize: 12,
    fontWeight: '800',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
  },
  catIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 1,
  },
  repayHint: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
});
