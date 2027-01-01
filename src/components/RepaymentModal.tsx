import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { BottomSheetModal, Chip, PrimaryButton } from './ui';
import { useTheme } from '../theme/tokens';
import { PaymentMethod, Receivable } from '../domain/types';
import {
  formatPaiseToINR,
  formatPaiseToInput,
  parseRupeesToPaise,
} from '../domain/money';
import { planRepaymentAllocations } from '../domain/receivables';

export function RepaymentModal({
  visible,
  personName,
  direction,
  openReceivables,
  initialSelectedIds,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  personName: string;
  direction: 'received' | 'paid';
  openReceivables: Receivable[];
  initialSelectedIds?: string[];
  onClose: () => void;
  onSubmit: (params: {
    amountPaise: number;
    paymentMethod: PaymentMethod;
    receivedAt: string;
    note: string | null;
    selectedReceivableIds: string[];
  }) => Promise<void>;
}) {
  const theme = useTheme();
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const targetIds = useMemo(
    () =>
      initialSelectedIds && initialSelectedIds.length > 0
        ? initialSelectedIds
        : openReceivables.map(r => r.id),
    [initialSelectedIds, openReceivables],
  );

  const maxTotalPaise = useMemo(
    () =>
      openReceivables
        .filter(r => targetIds.includes(r.id))
        .reduce((s, r) => s + r.outstandingAmountPaise, 0),
    [openReceivables, targetIds],
  );

  useEffect(() => {
    if (!visible) {
      return;
    }
    setErrorMsg(null);
    setNote('');
    setMethod('UPI');
    setAmountInput(maxTotalPaise > 0 ? formatPaiseToInput(maxTotalPaise) : '');
  }, [visible, maxTotalPaise]);

  const parsedPaise = useMemo(() => parseRupeesToPaise(amountInput) ?? 0, [amountInput]);
  const plan = useMemo(
    () =>
      planRepaymentAllocations({
        receivables: openReceivables,
        amountPaise: parsedPaise,
        selectedReceivableIds: targetIds,
      }),
    [openReceivables, parsedPaise, targetIds],
  );

  const handleConfirm = async () => {
    if (!plan.isValid) {
      setErrorMsg(plan.error ?? 'Enter a valid amount.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await onSubmit({
        amountPaise: parsedPaise,
        paymentMethod: method,
        receivedAt: new Date().toISOString(),
        note: note.trim() || null,
        selectedReceivableIds: targetIds,
      });
      onClose();
    } catch (e: any) {
      setErrorMsg(e?.message ?? 'Could not save repayment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={direction === 'received' ? `${personName} paid me` : `I paid ${personName}`}
      subtitle={`Pending balance: ${formatPaiseToINR(maxTotalPaise)}`}
      footer={
        <View style={styles.footerWrap}>
          {errorMsg ? (
            <Text style={[styles.error, { color: theme.danger }]}>{errorMsg}</Text>
          ) : null}
          <PrimaryButton
            label={
              saving
                ? 'Saving...'
                : parsedPaise > 0
                  ? `Confirm ${formatPaiseToINR(parsedPaise)} received`
                  : 'Confirm repayment'
            }
            disabled={saving || !plan.isValid}
            onPress={handleConfirm}
          />
        </View>
      }>
      <Text style={[styles.label, { color: theme.textSecondary }]}>How much?</Text>
      <View
        style={[
          styles.amountRow,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}>
        <Text style={[styles.prefix, { color: theme.primary }]}>₹</Text>
        <TextInput
          value={amountInput}
          onChangeText={setAmountInput}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={theme.textMuted}
          style={[styles.amountInput, { color: theme.text }]}
        />
      </View>

      <View style={styles.chipRow}>
        <Chip
          label="Full amount"
          active={parsedPaise === maxTotalPaise && maxTotalPaise > 0}
          onPress={() => setAmountInput(formatPaiseToInput(maxTotalPaise))}
        />
        <Chip
          label="Half"
          onPress={() => setAmountInput(formatPaiseToInput(Math.floor(maxTotalPaise / 2)))}
        />
      </View>

      <Text style={[styles.label, { color: theme.textSecondary, marginTop: 18 }]}>
        Received via
      </Text>
      <View style={styles.chipRow}>
        {(['UPI', 'cash', 'bank_transfer'] as PaymentMethod[]).map(m => (
          <Chip
            key={m}
            label={m === 'bank_transfer' ? 'Bank' : m === 'cash' ? 'Cash' : 'UPI'}
            active={method === m}
            onPress={() => setMethod(m)}
          />
        ))}
      </View>

      <Text style={[styles.label, { color: theme.textSecondary, marginTop: 18 }]}>
        Note (optional)
      </Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="e.g. Returned on GPay"
        placeholderTextColor={theme.textMuted}
        style={[
          styles.input,
          { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
        ]}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  footerWrap: { gap: 8 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 10,
  },
  prefix: {
    fontSize: 30,
    fontWeight: '900',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 34,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  error: {
    fontSize: 12,
    fontWeight: '700',
  },
});
