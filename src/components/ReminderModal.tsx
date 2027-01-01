import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { BottomSheetModal, Chip, PrimaryButton } from './ui';
import { useTheme } from '../theme/tokens';
import { Receivable } from '../domain/types';
import { buildPoliteReminderMessage } from '../domain/receivables';
import { formatPaiseToINR } from '../domain/money';
import { rupeeFlowNative } from '../native/rupeeFlowNative';

export function ReminderModal({
  visible,
  receivable,
  onClose,
  onSchedule,
}: {
  visible: boolean;
  receivable: Receivable | null;
  onClose: () => void;
  onSchedule: (receivable: Receivable, scheduledAtIso: string, note: string) => Promise<void>;
}) {
  const theme = useTheme();
  const [hoursPreset, setHoursPreset] = useState(24);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  if (!receivable) return null;

  const politePreview = buildPoliteReminderMessage({
    personName: receivable.personName ?? 'there',
    outstandingPaise: receivable.outstandingAmountPaise,
    purpose: receivable.purpose,
  });

  const handleSave = async () => {
    setSaving(true);
    try {
      const target = new Date(Date.now() + hoursPreset * 3600 * 1000).toISOString();
      await onSchedule(
        receivable,
        target,
        note.trim() || `Gentle follow-up for ${receivable.purpose ?? 'shared expense'}`,
      );
      setNote('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Set local reminder"
      subtitle={`${receivable.personName} • ${formatPaiseToINR(receivable.outstandingAmountPaise)} pending`}
      footer={
        <PrimaryButton
          label={saving ? 'Scheduling...' : 'Schedule private reminder'}
          disabled={saving}
          icon="bell"
          onPress={handleSave}
        />
      }>
      <Text style={[styles.label, { color: theme.textSecondary }]}>Remind me in</Text>
      <View style={styles.chipRow}>
        {[
          { hours: 1, label: '1 hour' },
          { hours: 24, label: 'Tomorrow' },
          { hours: 72, label: '3 days' },
          { hours: 168, label: '1 week' },
        ].map(opt => (
          <Chip
            key={opt.hours}
            label={opt.label}
            active={hoursPreset === opt.hours}
            onPress={() => setHoursPreset(opt.hours)}
          />
        ))}
      </View>

      <Text style={[styles.label, { color: theme.textSecondary, marginTop: 16 }]}>
        Private reminder note
      </Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder={`Follow up with ${receivable.personName} about ${receivable.purpose ?? 'payment'}`}
        placeholderTextColor={theme.textMuted}
        style={[
          styles.input,
          { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
        ]}
      />

      <View style={[styles.previewCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <Text style={[styles.previewTitle, { color: theme.textSecondary }]}>
          Manual polite message preview
        </Text>
        <Text style={[styles.previewBody, { color: theme.text }]}>{politePreview}</Text>
        <Text style={[styles.privacyNote, { color: theme.textMuted }]}>
          RupeeFlow never messages contacts automatically. Share only when you choose.
        </Text>
        <PrimaryButton
          label="Share message via WhatsApp / SMS"
          variant="soft"
          icon="share"
          style={{ marginTop: 10 }}
          onPress={() => {
            rupeeFlowNative.shareText(`Reminder for ${receivable.personName}`, politePreview);
          }}
        />
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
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
  previewCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginTop: 18,
  },
  previewTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  previewBody: {
    fontSize: 14,
    lineHeight: 20,
  },
  privacyNote: {
    fontSize: 11,
    marginTop: 8,
    lineHeight: 16,
  },
});
