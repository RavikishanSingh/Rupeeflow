import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card, EmptyState, PrimaryButton } from '../components/ui';
import { GlassPressable } from '../components/Motion';
import { AnalysisTrendBarChart, CategoryDonutChart } from '../components/Charts';
import { Icon } from '../components/Icon';
import { useTheme } from '../theme/tokens';
import { AnalysisPeriod, AnalysisSummary } from '../domain/types';
import { formatPaiseToINR } from '../domain/money';

const PERIODS: Array<{ key: AnalysisPeriod; label: string }> = [
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
  { key: 'all', label: 'All Time' },
];

export function AnalysisScreen({
  period,
  summary,
  onChangePeriod,
  onShiftPeriod,
  onExportCsv,
  onOpenSettings,
}: {
  period: AnalysisPeriod;
  summary: AnalysisSummary;
  onChangePeriod: (next: AnalysisPeriod) => void;
  onShiftPeriod: (delta: number) => void;
  onExportCsv: () => Promise<void>;
  onOpenSettings: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const trendLabel = (() => {
    if (
      summary.previousPeriodSpentPaise === null ||
      summary.previousPeriodSpentPaise === 0
    ) {
      return null;
    }
    const diff = summary.totalSpentPaise - summary.previousPeriodSpentPaise;
    const pct = Math.round((Math.abs(diff) / summary.previousPeriodSpentPaise) * 100);
    if (pct === 0) return 'Same as last period';
    const prevName =
      period === 'weekly' ? 'last week' : period === 'monthly' ? 'last month' : 'last year';
    return diff > 0 ? `↑ ${pct}% vs ${prevName}` : `↓ ${pct}% vs ${prevName}`;
  })();

  const trendIsUp =
    summary.previousPeriodSpentPaise !== null &&
    summary.totalSpentPaise > summary.previousPeriodSpentPaise;

  const chartTitle =
    period === 'weekly'
      ? 'Daily spending (Mon–Sun)'
      : period === 'monthly'
        ? 'Weekly breakdown this month'
        : period === 'yearly'
          ? 'Monthly spending this year'
          : 'Spending over time';

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.scroll,
        { paddingBottom: Math.max(126, insets.bottom + 110) },
      ]}
      showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Analysis</Text>
        <GlassPressable
          scaleTo={0.9}
          onPress={onOpenSettings}
          style={[
            styles.iconBtn,
            { backgroundColor: theme.glassStrong, borderColor: theme.glassBorder },
          ]}>
          <Icon name="settings" size={20} color={theme.text} />
        </GlassPressable>
      </View>

      {/* Period Segmented Switcher */}
      <View style={[styles.segmented, { backgroundColor: theme.glassFill, borderColor: theme.glassBorder }]}>
        {PERIODS.map(p => {
          const active = period === p.key;
          return (
            <GlassPressable
              key={p.key}
              scaleTo={0.94}
              onPress={() => onChangePeriod(p.key)}
              style={[
                styles.segItem,
                active && { backgroundColor: theme.primary },
              ]}>
              <Text
                style={[
                  styles.segText,
                  { color: active ? theme.primaryText : theme.textSecondary },
                ]}>
                {p.label}
              </Text>
            </GlassPressable>
          );
        })}
      </View>

      {/* Range Navigator */}
      {period !== 'all' ? (
        <View style={[styles.rangeBar, { backgroundColor: theme.glassFill, borderColor: theme.glassBorder }]}>
          <GlassPressable
            scaleTo={0.9}
            onPress={() => onShiftPeriod(-1)}
            style={styles.rangeBtn}
            hitSlop={8}>
            <Icon name="chevron-left" size={18} color={theme.text} />
          </GlassPressable>
          <Text style={[styles.rangeLabel, { color: theme.text }]}>{summary.rangeLabel}</Text>
          <GlassPressable
            scaleTo={0.9}
            onPress={() => onShiftPeriod(1)}
            style={styles.rangeBtn}
            hitSlop={8}>
            <Icon name="chevron-right" size={18} color={theme.text} />
          </GlassPressable>
        </View>
      ) : null}

      {/* Hero Total Spent */}
      <Card style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>
            {period === 'all' ? 'Total spent (all time)' : `Total spent`}
          </Text>
          {trendLabel ? (
            <View
              style={[
                styles.trendPill,
                { backgroundColor: trendIsUp ? theme.warningBg : theme.positiveBg },
              ]}>
              <Text
                style={[
                  styles.trendPillText,
                  { color: trendIsUp ? theme.warning : theme.positive },
                ]}>
                {trendLabel}
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.heroAmt, { color: theme.text }]}>
          {formatPaiseToINR(summary.totalSpentPaise)}
        </Text>
        <Text style={[styles.heroMeta, { color: theme.textSecondary }]}>
          {summary.transactionCount} payment{summary.transactionCount === 1 ? '' : 's'}
          {summary.transactionCount > 0
            ? ` • Avg ${formatPaiseToINR(summary.averageTransactionPaise, { showDecimals: 'never' })} each`
            : ''}
        </Text>
        {(summary.totalReceivedPaise ?? 0) > 0 ? (
          <View style={[styles.trendPill, { backgroundColor: theme.positiveBg, marginTop: 10, alignSelf: 'flex-start' }]}>
            <Text style={[styles.trendPillText, { color: theme.positive }]}>
              Money received (for me): +{formatPaiseToINR(summary.totalReceivedPaise ?? 0)}
            </Text>
          </View>
        ) : null}
      </Card>

      {/* 2x2 Breakdown Grid */}
      <View style={styles.gridWrap}>
        <View style={styles.gridRow}>
          <Card style={styles.gridCard}>
            <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Myself</Text>
            <Text style={[styles.gridVal, { color: theme.text }]}>
              {formatPaiseToINR(summary.personalSpentPaise, { showDecimals: 'never' })}
            </Text>
          </Card>
          <Card style={styles.gridCard}>
            <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Home & Family</Text>
            <Text style={[styles.gridVal, { color: theme.text }]}>
              {formatPaiseToINR(summary.homeFamilySpentPaise, { showDecimals: 'never' })}
            </Text>
          </Card>
        </View>
        <View style={styles.gridRow}>
          <Card style={styles.gridCard}>
            <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>For Friends</Text>
            <Text style={[styles.gridVal, { color: theme.primary }]}>
              {formatPaiseToINR(summary.friendPaidPaise, { showDecimals: 'never' })}
            </Text>
          </Card>
          <Card style={styles.gridCard}>
            <Text style={[styles.kpiLabel, { color: theme.textMuted }]}>Collected Back</Text>
            <Text style={[styles.gridVal, { color: theme.positive }]}>
              {formatPaiseToINR(summary.collectedInPeriodPaise, { showDecimals: 'never' })}
            </Text>
          </Card>
        </View>
      </View>

      {/* Trend Bar Chart */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>{chartTitle}</Text>
        {summary.trend.length === 0 ? (
          <EmptyState
            icon="chart"
            title="No payments in this period"
            subtitle="Record payments or switch to another week, month, or year."
          />
        ) : (
          <View style={styles.chartWrap}>
            <AnalysisTrendBarChart points={summary.trend} />
          </View>
        )}
      </Card>

      {/* Category Breakdown */}
      <Card style={styles.sectionCard}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Where your money went</Text>
        {summary.categoryBreakdown.length === 0 ? (
          <EmptyState
            icon="tag"
            title="No categories yet"
            subtitle="Confirmed expenses in this period will show up here."
          />
        ) : (
          <>
            <View style={styles.donutWrap}>
              <CategoryDonutChart data={summary.categoryBreakdown} />
            </View>
            <View style={styles.catList}>
              {summary.categoryBreakdown.map(cat => {
                const pct =
                  summary.totalSpentPaise > 0
                    ? Math.round((cat.totalSpentPaise / summary.totalSpentPaise) * 100)
                    : 0;
                return (
                  <View key={cat.categoryId} style={styles.catItem}>
                    <View style={styles.catRow}>
                      <View
                        style={[
                          styles.catDot,
                          { backgroundColor: cat.categoryColor + '22' },
                        ]}>
                        <Icon name={cat.categoryIcon} size={15} color={cat.categoryColor} />
                      </View>
                      <View style={styles.flex1}>
                        <Text style={[styles.catName, { color: theme.text }]}>
                          {cat.categoryName}
                        </Text>
                        <Text style={[styles.catMeta, { color: theme.textMuted }]}>
                          {cat.transactionCount} payment{cat.transactionCount === 1 ? '' : 's'} • {pct}%
                        </Text>
                      </View>
                      <Text style={[styles.catAmt, { color: theme.text }]}>
                        {formatPaiseToINR(cat.totalSpentPaise)}
                      </Text>
                    </View>
                    <View style={[styles.track, { backgroundColor: theme.surfaceAlt }]}>
                      <View
                        style={[
                          styles.fill,
                          { width: `${Math.max(4, pct)}%`, backgroundColor: cat.categoryColor },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </Card>

      {/* Top Friends Breakdown */}
      {summary.friendBreakdown.length > 0 ? (
        <Card style={styles.sectionCard}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 10 }]}>
            Spent for friends
          </Text>
          <View style={styles.gap10}>
            {summary.friendBreakdown.map(f => (
              <View key={f.personId} style={styles.friendRow}>
                <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
                  <Text style={[styles.avatarText, { color: theme.primary }]}>
                    {f.personName[0]?.toUpperCase()}
                  </Text>
                </View>
                <View style={styles.flex1}>
                  <Text style={[styles.catName, { color: theme.text }]}>{f.personName}</Text>
                  <Text style={[styles.catMeta, { color: theme.textMuted }]}>
                    {f.txCount} payment{f.txCount === 1 ? '' : 's'}
                    {f.pendingPaise > 0 ? ` • ${formatPaiseToINR(f.pendingPaise)} pending` : ' • Settled'}
                  </Text>
                </View>
                <Text style={[styles.catAmt, { color: theme.text }]}>
                  {formatPaiseToINR(f.totalPaidPaise)}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <PrimaryButton
        label="Export CSV report"
        icon="download"
        variant="soft"
        onPress={onExportCsv}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  gap10: { gap: 10 },
  scroll: { padding: 18 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    marginBottom: 12,
    gap: 2,
  },
  segItem: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 12,
  },
  segText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  rangeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 46,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 12,
  },
  rangeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  heroCard: {
    marginBottom: 12,
    padding: 18,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroAmt: {
    fontSize: 36,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    marginTop: 6,
  },
  heroMeta: {
    fontSize: 12.5,
    marginTop: 4,
    fontWeight: '600',
  },
  trendPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  trendPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  gridWrap: {
    gap: 10,
    marginBottom: 14,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  gridCard: {
    flex: 1,
    padding: 15,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  gridVal: {
    fontSize: 20,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    marginTop: 5,
  },
  sectionCard: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  chartWrap: {
    marginTop: 12,
  },
  donutWrap: {
    alignItems: 'center',
    marginTop: 14,
  },
  catList: {
    gap: 12,
    marginTop: 16,
  },
  catItem: {
    gap: 6,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  catDot: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catName: {
    fontSize: 14,
    fontWeight: '700',
  },
  catMeta: {
    fontSize: 11.5,
  },
  catAmt: {
    fontSize: 14.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
