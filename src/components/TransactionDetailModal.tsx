import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal, PrimaryButton, SourceBadge, StatusBadge } from './ui';
import { useTheme } from '../theme/tokens';
import { Receivable, Transaction } from '../domain/types';
import { formatDateTime, formatPaiseToINR } from '../domain/money';

export function TransactionDetailModal({
  visible,
  transaction,
  linkedReceivables,
  onClose,
  onEdit,
  onDismissDraft,
  onDelete,
  onMarkGotPaid,
  onOpenReminder,
}: {
  visible: boolean;
  transaction: Transaction | null;
  linkedReceivables: Receivable[];
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
  onDismissDraft: (txId: string) => Promise<void>;
  onDelete: (txId: string) => Promise<void>;
  onMarkGotPaid: (receivable: Receivable) => void;
  onOpenReminder: (receivable: Receivable) => void;
}) {
  const theme = useTheme();
  if (!transaction) {
    return null;
  }

  const isDraft = transaction.detectionStatus === 'detected_draft';
  const isRefund = transaction.direction === 'refund';
  const isIncome = transaction.direction === 'income';
  const openRecs = linkedReceivables.filter(
    r => r.direction === 'owed_to_me' && r.outstandingAmountPaise > 0,
  );
  const forNames = isIncome
    ? (transaction.beneficiaries?.[0]?.beneficiaryType === 'person'
        ? `Received from ${transaction.beneficiaries[0].beneficiaryName}`
        : transaction.beneficiaries?.[0]?.beneficiaryType === 'group'
          ? `Received • ${transaction.beneficiaries[0].beneficiaryName}`
          : 'Money received • For me')
    : (transaction.beneficiaries ?? []).map(b => b.beneficiaryName ?? 'Me').join(', ') || 'Me';

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={transaction.purpose}
      subtitle={formatDateTime(transaction.transactionAt)}
      footer={
        <View style={styles.footerRow}>
          {isDraft ? (
            <>
              <PrimaryButton
                label="Ignore"
                variant="danger"
                onPress={async () => {
                  await onDismissDraft(transaction.id);
                  onClose();
                }}
                style={styles.flexSmall}
              />
              <PrimaryButton
                label="Confirm & Save"
                onPress={() => {
                  onClose();
                  onEdit(transaction);
                }}
                style={styles.flexLarge}
              />
            </>
          ) : (
            <>
              <PrimaryButton
                label="Delete"
                variant="danger"
                icon="trash"
                onPress={() =>
                  Alert.alert(
                    'Delete this payment?',
                    'This removes the entry from your history and clears any linked pending balance.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: async () => {
                          await onDelete(transaction.id);
                          onClose();
                        },
                      },
                    ],
                  )
                }
                style={styles.flexSmall}
              />
              <PrimaryButton
                label="Edit"
                icon="edit"
                onPress={() => {
                  onClose();
                  onEdit(transaction);
                }}
                style={styles.flexLarge}
              />
            </>
          )}
        </View>
      }>
      {/* Clean Receipt Card */}
      <View
        style={[
          styles.receipt,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}>
        <Text
          style={[
            styles.amount,
            { color: isRefund || isIncome ? theme.positive : theme.text },
          ]}>
          {isRefund || isIncome ? '+' : ''}
          {formatPaiseToINR(transaction.amountPaise)}
        </Text>

        <View style={styles.badgeRow}>
          <SourceBadge source={transaction.sourceApp} />
          {isIncome ? (
            <View style={[styles.pill, { backgroundColor: theme.positiveBg }]}>
              <Text style={[styles.pillText, { color: theme.positive }]}>Received</Text>
            </View>
          ) : null}
          <View style={[styles.pill, { backgroundColor: theme.surfaceAlt }]}>
            <Text style={[styles.pillText, { color: theme.textSecondary }]}>
              {transaction.categoryName ?? 'Uncategorized'}
            </Text>
          </View>
          {isDraft ? (
            <View style={[styles.pill, { backgroundColor: theme.warningBg }]}>
              <Text style={[styles.pillText, { color: theme.warning }]}>Needs confirmation</Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: theme.textMuted }]}>
            {isIncome ? 'Saved as' : 'For'}
          </Text>
          <Text style={[styles.infoVal, { color: theme.text }]}>{forNames}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={[styles.infoLabel, { color: theme.textMuted }]}>
            {isIncome ? 'Received via' : 'Paid via'}
          </Text>
          <Text style={[styles.infoVal, { color: theme.text }]}>
            {transaction.sourceApp === 'manual' ? transaction.paymentMethod : transaction.sourceApp}
          </Text>
        </View>
        {transaction.merchant ? (
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.textMuted }]}>
              {isIncome ? 'From' : 'Merchant'}
            </Text>
            <Text style={[styles.infoVal, { color: theme.text }]}>{transaction.merchant}</Text>
          </View>
        ) : null}
        {transaction.note ? (
          <View style={styles.infoRow}>
            <Text style={[styles.infoLabel, { color: theme.textMuted }]}>Note</Text>
            <Text style={[styles.infoVal, { color: theme.textSecondary }]}>
              {transaction.note}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Direct Repayment Action */}
      {linkedReceivables.length > 0 ? (
        <View
          style={[
            styles.repayBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}>
          <Text style={[styles.repayHeader, { color: theme.text }]}>Repayment status</Text>
          {linkedReceivables.map(r => (
            <View key={r.id} style={styles.recItem}>
              <View style={styles.recTop}>
                <View>
                  <Text style={[styles.recName, { color: theme.text }]}>{r.personName}</Text>
                  <Text style={[styles.recSub, { color: theme.textMuted }]}>
                    {r.outstandingAmountPaise > 0
                      ? `${formatPaiseToINR(r.outstandingAmountPaise)} left to collect`
                      : `Paid back ${formatPaiseToINR(r.originalAmountPaise)}`}
                  </Text>
                </View>
                <StatusBadge status={r.status} />
              </View>

              {openRecs.some(o => o.id === r.id) ? (
                <View style={styles.recActions}>
                  <PrimaryButton
                    label="Got Paid"
                    icon="check"
                    onPress={() => {
                      onClose();
                      onMarkGotPaid(r);
                    }}
                    style={styles.flexLarge}
                  />
                  <PrimaryButton
                    label="Remind"
                    variant="soft"
                    icon="bell"
                    onPress={() => {
                      onClose();
                      onOpenReminder(r);
                    }}
                    style={styles.flexSmall}
                  />
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  receipt: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    marginBottom: 14,
  },
  amount: {
    fontSize: 38,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    gap: 12,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  infoVal: {
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  repayBox: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  repayHeader: {
    fontSize: 14,
    fontWeight: '800',
  },
  recItem: {
    gap: 10,
  },
  recTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recName: {
    fontSize: 15,
    fontWeight: '800',
  },
  recSub: {
    fontSize: 12,
    marginTop: 2,
  },
  recActions: {
    flexDirection: 'row',
    gap: 8,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flexSmall: { flex: 0.9 },
  flexLarge: { flex: 1.4 },
});
