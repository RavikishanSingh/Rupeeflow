import React, { useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, EmptyState, SourceBadge } from '../components/ui';
import { Icon } from '../components/Icon';
import { GlassPressable } from '../components/Motion';
import { useTheme } from '../theme/tokens';
import { Receivable, SourceApp, Transaction } from '../domain/types';
import { formatPaiseToINR, formatShortDate } from '../domain/money';

type HistoryFilter = 'all' | 'friends' | 'home' | 'me' | 'received' | 'drafts';

export function TransactionsScreen({
  transactions,
  receivables,
  onOpenTransaction,
  onOpenAddPayment,
}: {
  transactions: Transaction[];
  receivables: Receivable[];
  onOpenTransaction: (tx: Transaction) => void;
  onOpenAddPayment: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceApp | 'all'>('all');

  const pendingByTx = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of receivables) {
      if (r.direction === 'owed_to_me' && r.outstandingAmountPaise > 0) {
        map.set(r.transactionId, (map.get(r.transactionId) ?? 0) + r.outstandingAmountPaise);
      }
    }
    return map;
  }, [receivables]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const numericQ = q.replace(/[₹,\s]/g, '');

    return transactions.filter(t => {
      if (t.detectionStatus === 'dismissed') return false;
      if (sourceFilter !== 'all' && t.sourceApp !== sourceFilter) return false;

      const bens = t.beneficiaries ?? [];
      const isDraft = t.detectionStatus === 'detected_draft';
      const isIncome = t.direction === 'income';
      const isFriend = !isIncome && bens.some(b => b.beneficiaryType === 'person');
      const isHomeOrFamily = !isIncome && bens.some(b => b.beneficiaryType === 'group');
      const isMe = !isIncome && !isFriend && !isHomeOrFamily && !isDraft;

      if (filter === 'drafts' && !isDraft) return false;
      if (filter === 'received' && !isIncome) return false;
      if (filter === 'friends' && !isFriend) return false;
      if (filter === 'home' && !isHomeOrFamily) return false;
      if (filter === 'me' && !isMe) return false;

      if (q) {
        const hitText = [
          t.purpose,
          t.merchant ?? '',
          t.note ?? '',
          t.categoryName ?? '',
          t.sourceApp,
          t.transactionAt.slice(0, 10),
          ...bens.map(b => b.beneficiaryName ?? 'Me'),
        ]
          .join(' ')
          .toLowerCase();
        if (hitText.includes(q)) return true;
        if (numericQ && /^[0-9.]+$/.test(numericQ)) {
          const rs = (t.amountPaise / 100).toFixed(2);
          if (rs.includes(numericQ) || String(Math.floor(t.amountPaise / 100)).includes(numericQ)) {
            return true;
          }
        }
        return false;
      }
      return true;
    });
  }, [transactions, search, filter, sourceFilter]);

  const totalPaise = filtered
    .filter(t => t.detectionStatus !== 'detected_draft' && t.direction === 'expense')
    .reduce((s, t) => s + t.amountPaise, 0);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>History</Text>
        <Text style={[styles.totalTag, { color: theme.textSecondary }]}>
          {filtered.length} • {formatPaiseToINR(totalPaise)}
        </Text>
      </View>

      <View style={styles.searchWrap}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.glassStrong, borderColor: theme.glassBorder },
          ]}>
          <Icon name="search" size={18} color={theme.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search friend, food, amount..."
            placeholderTextColor={theme.textMuted}
            style={[styles.searchInput, { color: theme.text }]}
          />
          {search ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Icon name="close" size={16} color={theme.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filterContent}>
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'friends', label: 'Friends' },
            { key: 'home', label: 'Home & Family' },
            { key: 'me', label: 'Myself' },
            { key: 'received', label: 'Received' },
            { key: 'drafts', label: 'Drafts' },
          ] as Array<{ key: HistoryFilter; label: string }>
        ).map(k => (
          <Chip
            key={k.key}
            label={k.label}
            active={filter === k.key}
            onPress={() => setFilter(k.key)}
          />
        ))}
        {(['GPay', 'BHIM', 'PhonePe', 'Paytm'] as const).map(src => (
          <Chip
            key={src}
            label={src}
            active={sourceFilter === src}
            color={theme.primaryMid}
            onPress={() => setSourceFilter(prev => (prev === src ? 'all' : src))}
          />
        ))}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(126, insets.bottom + 110) },
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState
            icon="search"
            title="No payments found"
            subtitle="Clear your search or tap below to record a payment."
            actionLabel="Add payment"
            onAction={onOpenAddPayment}
          />
        }
        renderItem={({ item: tx }) => {
          const isDraft = tx.detectionStatus === 'detected_draft';
          const isIncome = tx.direction === 'income';
          const isRefund = tx.direction === 'refund';
          const pendingAmt = pendingByTx.get(tx.id) ?? 0;
          const hadRepayable = (tx.repayableTotalPaise ?? 0) > 0;
          const who = isIncome
            ? (tx.beneficiaries?.[0]?.beneficiaryType === 'person'
                ? `From ${tx.beneficiaries[0].beneficiaryName}`
                : tx.merchant
                  ? `From ${tx.merchant}`
                  : 'Received • For me')
            : (tx.beneficiaries ?? []).map(b => b.beneficiaryName ?? 'Myself').join(', ') || 'Myself';

          return (
            <GlassPressable
              scaleTo={0.985}
              onPress={() => onOpenTransaction(tx)}
              style={[
                styles.rowCard,
                {
                  backgroundColor: isDraft ? theme.warningBg : theme.glassFill,
                  borderColor: isDraft ? theme.warning + '40' : theme.glassBorder,
                },
              ]}>
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor: isIncome
                      ? theme.positiveBg
                      : (tx.categoryColor ?? theme.primary) + '22',
                  },
                ]}>
                <Icon
                  name={isDraft ? 'sparkles' : isIncome ? 'check-circle' : tx.categoryIcon ?? 'tag'}
                  size={18}
                  color={isDraft ? theme.warning : isIncome ? theme.positive : tx.categoryColor ?? theme.primary}
                />
              </View>
              <View style={styles.flex1}>
                <Text style={[styles.rowTitle, { color: theme.text }]} numberOfLines={1}>
                  {tx.purpose}
                </Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]} numberOfLines={1}>
                  {isDraft
                    ? isIncome
                      ? 'Received — tap to confirm'
                      : 'Tap to confirm'
                    : `${who} • ${formatShortDate(tx.transactionAt)}`}
                </Text>
                <View style={styles.badgeRow}>
                  <SourceBadge source={tx.sourceApp} />
                  {tx.categoryName ? (
                    <Text style={[styles.catLabel, { color: theme.textMuted }]}>{tx.categoryName}</Text>
                  ) : null}
                </View>
              </View>
              <View style={styles.alignEnd}>
                <Text
                  style={[
                    styles.rowAmt,
                    { color: isIncome || isRefund ? theme.positive : theme.text },
                  ]}>
                  {isIncome || isRefund ? '+' : ''}
                  {formatPaiseToINR(tx.amountPaise)}
                </Text>
                {isIncome ? (
                  <Text style={[styles.repayText, { color: theme.positive }]}>Received</Text>
                ) : pendingAmt > 0 ? (
                  <Text style={[styles.repayText, { color: theme.warning }]}>
                    Pending {formatPaiseToINR(pendingAmt)}
                  </Text>
                ) : hadRepayable ? (
                  <Text style={[styles.repayText, { color: theme.positive }]}>Paid back</Text>
                ) : null}
              </View>
            </GlassPressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  alignEnd: { alignItems: 'flex-end' },
  header: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  totalTag: {
    fontSize: 12.5,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  searchWrap: {
    paddingHorizontal: 18,
    marginBottom: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  filterBar: {
    maxHeight: 52,
    marginBottom: 10,
  },
  filterContent: {
    paddingHorizontal: 18,
    gap: 8,
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 18,
    gap: 10,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  catLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  rowAmt: {
    fontSize: 15.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  repayText: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
    fontVariant: ['tabular-nums'],
  },
});
