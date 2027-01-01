import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { BottomSheetModal, Card, Chip, EmptyState, PrimaryButton, StatusBadge } from '../components/ui';
import { GlassPressable } from '../components/Motion';
import { Icon } from '../components/Icon';
import { useTheme } from '../theme/tokens';
import {
  Person,
  PersonBalanceSummary,
  Receivable,
  RelationshipType,
  Repayment,
} from '../domain/types';
import { formatDateTime, formatPaiseToINR, formatShortDate } from '../domain/money';

type FriendsFilter = 'pending' | 'all' | 'settled';

export function FriendsScreen({
  balances,
  receivables,
  repayments,
  onCreatePerson,
  onRecordRepayment,
  onOpenReminder,
}: {
  balances: PersonBalanceSummary[];
  receivables: Receivable[];
  repayments: Repayment[];
  onCreatePerson: (input: {
    displayName: string;
    relationshipType: RelationshipType;
  }) => Promise<Person>;
  onRecordRepayment: (personId: string, recId?: string) => void;
  onOpenReminder: (receivable: Receivable) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<FriendsFilter>('pending');
  const [showAdd, setShowAdd] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newRel, setNewRel] = useState<RelationshipType>('friend');

  const totalToCollect = useMemo(
    () =>
      receivables
        .filter(r => r.direction === 'owed_to_me' && r.outstandingAmountPaise > 0)
        .reduce((s, r) => s + r.outstandingAmountPaise, 0),
    [receivables],
  );

  const visiblePeople = useMemo(() => {
    const sorted = [...balances].sort((a, b) => b.owedToMePaise - a.owedToMePaise);
    if (filter === 'pending') {
      return sorted.filter(b => b.owedToMePaise > 0);
    }
    if (filter === 'settled') {
      return sorted.filter(b => b.owedToMePaise === 0);
    }
    return sorted;
  }, [balances, filter]);

  const selectedSummary = balances.find(b => b.person.id === selectedPersonId) ?? null;
  const selectedRecs = selectedPersonId
    ? receivables.filter(r => r.personId === selectedPersonId && r.direction === 'owed_to_me')
    : [];
  const selectedReps = selectedPersonId
    ? repayments.filter(rep => rep.personId === selectedPersonId && rep.direction === 'received')
    : [];

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Friends</Text>
        <GlassPressable
          scaleTo={0.93}
          onPress={() => setShowAdd(true)}
          style={[
            styles.addBtn,
            { backgroundColor: theme.primarySoft, borderColor: theme.primary + '30' },
          ]}>
          <Icon name="plus" size={16} color={theme.primary} strokeWidth={2.5} />
          <Text style={[styles.addBtnText, { color: theme.primary }]}>Add friend</Text>
        </GlassPressable>
      </View>

      {/* Clear summary banner */}
      <View style={styles.bannerWrap}>
        <View
          style={[
            styles.banner,
            {
              borderColor: 'rgba(255,255,255,0.28)',
              shadowColor: theme.primary,
            },
          ]}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="friendsHeroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0%" stopColor="#1B6649" />
                  <Stop offset="55%" stopColor="#124533" />
                  <Stop offset="100%" stopColor="#0B2E22" />
                </LinearGradient>
                <LinearGradient id="friendsHeroSheen" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
                  <Stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100" height="100" fill="url(#friendsHeroGrad)" />
              <Rect x="0" y="0" width="100" height="55" fill="url(#friendsHeroSheen)" />
            </Svg>
          </View>
          <View pointerEvents="none" style={styles.bannerSheenLine} />
          <Text style={[styles.bannerLabel, { color: theme.heroSubtext }]}>Total to collect</Text>
          <Text style={styles.bannerAmt}>{formatPaiseToINR(totalToCollect)}</Text>
          <Text style={[styles.bannerSub, { color: theme.heroSubtext }]}>
            {balances.filter(b => b.owedToMePaise > 0).length} friend
            {balances.filter(b => b.owedToMePaise > 0).length === 1 ? '' : 's'} pending
          </Text>
        </View>
      </View>

      <View style={styles.chipRow}>
        <Chip
          label="To collect"
          active={filter === 'pending'}
          onPress={() => setFilter('pending')}
        />
        <Chip
          label={`All (${balances.length})`}
          active={filter === 'all'}
          onPress={() => setFilter('all')}
        />
        <Chip
          label="Settled"
          active={filter === 'settled'}
          onPress={() => setFilter('settled')}
        />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(126, insets.bottom + 110) },
        ]}
        showsVerticalScrollIndicator={false}>
        {visiblePeople.length === 0 ? (
          <EmptyState
            icon={filter === 'pending' ? 'check' : 'users'}
            title={
              filter === 'pending'
                ? 'Nothing pending to collect!'
                : 'No friends here yet'
            }
            subtitle={
              filter === 'pending'
                ? 'Whenever you pay for a friend, they will appear here with a Got Paid button.'
                : 'Add friends or family you sometimes pay for.'
            }
            actionLabel={filter === 'pending' ? undefined : 'Add friend'}
            onAction={filter === 'pending' ? undefined : () => setShowAdd(true)}
          />
        ) : (
          <View style={styles.gap10}>
            {visiblePeople.map(item => {
              const firstOpenRec = receivables.find(
                r =>
                  r.personId === item.person.id &&
                  r.direction === 'owed_to_me' &&
                  r.outstandingAmountPaise > 0,
              );

              return (
                <GlassPressable
                  key={item.person.id}
                  scaleTo={0.985}
                  onPress={() => setSelectedPersonId(item.person.id)}>
                  <Card style={styles.friendCard}>
                    <View style={styles.topRow}>
                      <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
                        <Text style={[styles.avatarText, { color: theme.primary }]}>
                          {item.person.displayName[0]?.toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.flex1}>
                        <Text style={[styles.name, { color: theme.text }]}>
                          {item.person.displayName}
                        </Text>
                        <Text style={[styles.sub, { color: theme.textMuted }]}>
                          {item.owedToMePaise > 0
                            ? `${item.openReceivableCount} unpaid payment${item.openReceivableCount === 1 ? '' : 's'}`
                            : 'All paid back'}
                        </Text>
                      </View>
                      <View style={styles.alignEnd}>
                        <Text
                          style={[
                            styles.amt,
                            {
                              color:
                                item.owedToMePaise > 0 ? theme.positive : theme.textMuted,
                            },
                          ]}>
                          {formatPaiseToINR(item.owedToMePaise)}
                        </Text>
                        <Text style={[styles.sub, { color: theme.textMuted }]}>
                          {item.owedToMePaise > 0 ? 'owes you' : 'settled'}
                        </Text>
                      </View>
                    </View>

                    {item.owedToMePaise > 0 && firstOpenRec ? (
                      <View style={styles.actionsRow}>
                        <PrimaryButton
                          compact
                          icon="check"
                          label="Got Paid"
                          onPress={() => onRecordRepayment(item.person.id)}
                          style={styles.flexPrimaryAct}
                        />
                        <PrimaryButton
                          compact
                          variant="outline"
                          icon="bell"
                          label="Remind"
                          onPress={() => onOpenReminder(firstOpenRec)}
                          style={styles.flexSoftAct}
                        />
                      </View>
                    ) : null}
                  </Card>
                </GlassPressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Add Friend Modal */}
      <BottomSheetModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        title="Add friend"
        subtitle="Saved privately on this phone"
        footer={
          <PrimaryButton
            label="Save"
            disabled={!newName.trim()}
            onPress={async () => {
              await onCreatePerson({
                displayName: newName.trim(),
                relationshipType: newRel,
              });
              setNewName('');
              setShowAdd(false);
            }}
          />
        }>
        <Text style={[styles.label, { color: theme.textSecondary }]}>Name</Text>
        <TextInput
          value={newName}
          onChangeText={setNewName}
          placeholder="e.g. Rohan, Aarav, Didi"
          placeholderTextColor={theme.textMuted}
          autoFocus
          style={[
            styles.input,
            { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
          ]}
        />
        <Text style={[styles.label, { color: theme.textSecondary, marginTop: 14 }]}>Tag</Text>
        <View style={styles.wrapRow}>
          {(['friend', 'family', 'roommate', 'other'] as RelationshipType[]).map(r => (
            <Chip
              key={r}
              label={r[0].toUpperCase() + r.slice(1)}
              active={newRel === r}
              onPress={() => setNewRel(r)}
            />
          ))}
        </View>
      </BottomSheetModal>

      {/* Friend Detail History Sheet */}
      <BottomSheetModal
        visible={Boolean(selectedSummary)}
        onClose={() => setSelectedPersonId(null)}
        title={selectedSummary?.person.displayName ?? ''}
        subtitle={
          selectedSummary && selectedSummary.owedToMePaise > 0
            ? `Owes you ${formatPaiseToINR(selectedSummary.owedToMePaise)}`
            : 'All settled up'
        }
        footer={
          selectedSummary && selectedSummary.owedToMePaise > 0 ? (
            <PrimaryButton
              label={`Got Paid (${formatPaiseToINR(selectedSummary.owedToMePaise)})`}
              icon="check"
              onPress={() => {
                const pid = selectedSummary.person.id;
                setSelectedPersonId(null);
                onRecordRepayment(pid);
              }}
            />
          ) : undefined
        }>
        <Text style={[styles.label, { color: theme.textSecondary }]}>Payments made for them</Text>
        {selectedRecs.length === 0 ? (
          <Text style={[styles.sub, { color: theme.textMuted, marginBottom: 14 }]}>
            No payments recorded yet.
          </Text>
        ) : (
          <View style={[styles.gap8, styles.mb16]}>
            {selectedRecs.map(r => (
              <Card key={r.id} style={styles.innerCard}>
                <View style={styles.topRow}>
                  <View style={styles.flex1}>
                    <Text style={[styles.name, { color: theme.text, fontSize: 14 }]}>
                      {r.purpose}
                    </Text>
                    <Text style={[styles.sub, { color: theme.textMuted }]}>
                      {formatShortDate(r.transactionAt ?? r.createdAt)} • Original{' '}
                      {formatPaiseToINR(r.originalAmountPaise)}
                    </Text>
                  </View>
                  <View style={styles.alignEnd}>
                    <Text style={[styles.amt, { color: theme.text, fontSize: 15 }]}>
                      {formatPaiseToINR(r.outstandingAmountPaise)}
                    </Text>
                    <StatusBadge status={r.status} />
                  </View>
                </View>
                {r.outstandingAmountPaise > 0 ? (
                  <View style={styles.actionsRow}>
                    <PrimaryButton
                      compact
                      variant="soft"
                      icon="check"
                      label="Mark this paid"
                      onPress={() => {
                        setSelectedPersonId(null);
                        onRecordRepayment(r.personId, r.id);
                      }}
                      style={styles.flexPrimaryAct}
                    />
                    <PrimaryButton
                      compact
                      variant="outline"
                      icon="bell"
                      label="Remind"
                      onPress={() => {
                        setSelectedPersonId(null);
                        onOpenReminder(r);
                      }}
                      style={styles.flexSoftAct}
                    />
                  </View>
                ) : null}
              </Card>
            ))}
          </View>
        )}

        <Text style={[styles.label, { color: theme.textSecondary }]}>Repayments received</Text>
        {selectedReps.length === 0 ? (
          <Text style={[styles.sub, { color: theme.textMuted }]}>No repayments yet.</Text>
        ) : (
          <View style={styles.gap8}>
            {selectedReps.map(rep => (
              <Card key={rep.id} style={styles.innerCard}>
                <View style={styles.topRow}>
                  <View style={styles.flex1}>
                    <Text style={[styles.name, { color: theme.text, fontSize: 14 }]}>
                      Paid back • {rep.paymentMethod}
                    </Text>
                    <Text style={[styles.sub, { color: theme.textMuted }]}>
                      {formatDateTime(rep.receivedAt)}
                      {rep.note ? ` • ${rep.note}` : ''}
                    </Text>
                  </View>
                  <Text style={[styles.amt, { color: theme.positive, fontSize: 15 }]}>
                    +{formatPaiseToINR(rep.amountPaise)}
                  </Text>
                </View>
              </Card>
            ))}
          </View>
        )}
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  alignEnd: { alignItems: 'flex-end', gap: 3 },
  gap8: { gap: 8 },
  gap10: { gap: 10 },
  mb16: { marginBottom: 16 },
  header: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  bannerWrap: {
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  banner: {
    borderRadius: 26,
    padding: 20,
    borderWidth: 1.2,
    overflow: 'hidden',
    shadowOpacity: 0.26,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  bannerSheenLine: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1.2,
    backgroundColor: 'rgba(255,255,255,0.48)',
  },
  bannerLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  bannerAmt: {
    fontSize: 34,
    fontWeight: '900',
    color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
    marginTop: 4,
  },
  bannerSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  scroll: {
    paddingHorizontal: 18,
  },
  friendCard: {
    gap: 12,
  },
  innerCard: {
    padding: 12,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '800',
  },
  name: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  sub: {
    fontSize: 12,
    marginTop: 1,
  },
  amt: {
    fontSize: 18,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  flexPrimaryAct: {
    flex: 1.4,
  },
  flexSoftAct: {
    flex: 0.85,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
});
