import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BottomSheetModal, Chip, PrimaryButton } from './ui';
import { GlassPressable } from './Motion';
import { Icon } from './Icon';
import { useTheme } from '../theme/tokens';
import {
  Category,
  PaymentMethod,
  Person,
  RelationshipType,
  SaveTransactionInput,
  SourceApp,
  SplitParticipantInput,
  Transaction,
} from '../domain/types';
import {
  formatDateTime,
  formatPaiseToINR,
  formatPaiseToInput,
  formatShortDate,
  parseRupeesToPaise,
} from '../domain/money';
import { isMerchantLikeVpa, predictCategoryFromSignals } from '../domain/categoryMatcher';
import { SharedReceiptPayload } from '../native/rupeeFlowNative';

type WhoMode = 'me' | 'home' | 'family' | 'friend';

export interface SmartHintResult {
  categoryId: string | null;
  purpose: string | null;
  whoMode: WhoMode | null;
  personId: string | null;
  matchedLabel: string | null;
}

interface CaptureSheetModalProps {
  visible: boolean;
  editingTransaction: Transaction | null;
  sharedReceipt?: SharedReceiptPayload | null;
  categories: Category[];
  people: Person[];
  onClose: () => void;
  onSave: (input: SaveTransactionInput) => Promise<void>;
  onDismissDraft?: (txId: string) => Promise<void>;
  onCreatePerson: (name: string, rel: RelationshipType) => Promise<Person>;
  onCheckDuplicateRef?: (refId: string) => Promise<Transaction | null>;
  onLookupSmartHint?: (params: {
    personId?: string | null;
    merchant?: string | null;
    purpose?: string | null;
    note?: string | null;
    upiId?: string | null;
  }) => Promise<SmartHintResult>;
  onScanReceipt?: () => Promise<void>;
  onOpenFriendsRepayment?: (personId?: string) => void;
}

const SOURCE_CHIPS: Array<{
  key: string;
  label: string;
  sourceApp: SourceApp;
  method: PaymentMethod;
}> = [
  { key: 'gpay', label: 'GPay', sourceApp: 'GPay', method: 'UPI' },
  { key: 'bhim', label: 'BHIM', sourceApp: 'BHIM', method: 'UPI' },
  { key: 'phonepe', label: 'PhonePe', sourceApp: 'PhonePe', method: 'UPI' },
  { key: 'paytm', label: 'Paytm', sourceApp: 'Paytm', method: 'UPI' },
  { key: 'amazon', label: 'Amazon', sourceApp: 'AmazonPay', method: 'UPI' },
  { key: 'cred', label: 'CRED', sourceApp: 'CRED', method: 'UPI' },
  { key: 'whatsapp', label: 'WhatsApp', sourceApp: 'WhatsApp', method: 'UPI' },
  { key: 'upi', label: 'Other UPI', sourceApp: 'other', method: 'UPI' },
  { key: 'cash', label: 'Cash', sourceApp: 'manual', method: 'cash' },
  { key: 'card', label: 'Card', sourceApp: 'manual', method: 'card' },
];

const QUICK_PRESETS: Array<{ label: string; categoryId: string; icon: string }> = [
  { label: 'Food', categoryId: 'cat-food', icon: 'utensils' },
  { label: 'Tea / Coffee', categoryId: 'cat-food', icon: 'utensils' },
  { label: 'Groceries', categoryId: 'cat-groceries', icon: 'basket' },
  { label: 'Cab / Auto', categoryId: 'cat-travel', icon: 'car' },
  { label: 'Fuel', categoryId: 'cat-travel', icon: 'car' },
  { label: 'Medicines', categoryId: 'cat-health', icon: 'heart' },
  { label: 'Bills', categoryId: 'cat-bills', icon: 'bolt' },
  { label: 'Shopping', categoryId: 'cat-shopping', icon: 'bag' },
];

const INCOME_PRESETS: Array<{ label: string; categoryId: string; icon: string }> = [
  { label: 'For me', categoryId: 'cat-other', icon: 'heart' },
  { label: 'Salary', categoryId: 'cat-other', icon: 'wallet' },
  { label: 'Refund', categoryId: 'cat-other', icon: 'repeat' },
  { label: 'Cashback', categoryId: 'cat-gifts', icon: 'gift' },
  { label: 'Pocket money', categoryId: 'cat-household', icon: 'home' },
  { label: 'Gift', categoryId: 'cat-gifts', icon: 'gift' },
  { label: 'Friend return', categoryId: 'cat-transfers', icon: 'users' },
  { label: 'Self transfer', categoryId: 'cat-transfers', icon: 'repeat' },
];

function sourceKeyFromApp(sourceApp: SourceApp, paymentMethod?: PaymentMethod): string {
  switch (sourceApp) {
    case 'GPay':
      return 'gpay';
    case 'BHIM':
      return 'bhim';
    case 'PhonePe':
      return 'phonepe';
    case 'Paytm':
      return 'paytm';
    case 'AmazonPay':
      return 'amazon';
    case 'CRED':
      return 'cred';
    case 'WhatsApp':
      return 'whatsapp';
    case 'other':
      return 'upi';
    default:
      return paymentMethod === 'cash' ? 'cash' : paymentMethod === 'card' ? 'card' : 'gpay';
  }
}

export function CaptureSheetModal({
  visible,
  editingTransaction,
  sharedReceipt,
  categories,
  people,
  onClose,
  onSave,
  onDismissDraft,
  onCreatePerson,
  onCheckDuplicateRef,
  onLookupSmartHint,
  onScanReceipt,
  onOpenFriendsRepayment,
}: CaptureSheetModalProps) {
  const theme = useTheme();
  const isDraft = editingTransaction?.detectionStatus === 'detected_draft';

  const [txDirection, setTxDirection] = useState<'expense' | 'income' | 'refund'>('expense');
  const [amountInput, setAmountInput] = useState('');
  const [purpose, setPurpose] = useState('');
  const [sourceKey, setSourceKey] = useState('gpay');
  const [categoryId, setCategoryId] = useState('cat-food');
  const [whoMode, setWhoMode] = useState<WhoMode>('me');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [needsRepayment, setNeedsRepayment] = useState(true);
  const [dateOffsetDays, setDateOffsetDays] = useState(0);
  const [note, setNote] = useState('');
  const [dueInDays, setDueInDays] = useState<number | null>(null);
  const [showMore, setShowMore] = useState(false);

  const [showNewFriend, setShowNewFriend] = useState(false);
  const [newFriendName, setNewFriendName] = useState('');
  const [duplicateTx, setDuplicateTx] = useState<Transaction | null>(null);
  const [rememberedNote, setRememberedNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const peopleRef = useRef(people);
  peopleRef.current = people;
  const categoriesRef = useRef(categories);
  categoriesRef.current = categories;
  const dupCheckRef = useRef(onCheckDuplicateRef);
  dupCheckRef.current = onCheckDuplicateRef;
  const smartHintRef = useRef(onLookupSmartHint);
  smartHintRef.current = onLookupSmartHint;
  const userPickedCategoryRef = useRef(false);

  useEffect(() => {
    if (!visible) {
      return;
    }
    let cancelled = false;
    setErrorMsg(null);
    setShowNewFriend(false);
    setNewFriendName('');
    setDateOffsetDays(0);
    setDueInDays(null);
    setDuplicateTx(null);
    setRememberedNote(null);
    userPickedCategoryRef.current = false;

    if (editingTransaction) {
      const editDir = editingTransaction.direction;
      setTxDirection(editDir);
      setAmountInput(formatPaiseToInput(editingTransaction.amountPaise));
      const draftPurpose =
        isDraft && editingTransaction.merchant
          ? editDir === 'income'
            ? ''
            : editingTransaction.merchant
          : editingTransaction.purpose;
      setPurpose(draftPurpose);
      setCategoryId(
        editingTransaction.categoryId ?? (editDir === 'income' ? 'cat-other' : 'cat-food'),
      );
      setNote(editingTransaction.note ?? '');
      setShowMore(Boolean(editingTransaction.note));
      setSourceKey(sourceKeyFromApp(editingTransaction.sourceApp, editingTransaction.paymentMethod));

      const bens = editingTransaction.beneficiaries ?? [];
      const firstPerson = bens.find(
        b => b.beneficiaryType === 'person' && b.beneficiaryPersonId,
      );
      const firstGroup = bens.find(b => b.beneficiaryType === 'group');

      if (firstPerson && firstPerson.beneficiaryPersonId) {
        setWhoMode('friend');
        setSelectedPersonId(firstPerson.beneficiaryPersonId);
        setNeedsRepayment(editDir === 'income' ? false : firstPerson.repayableAmountPaise > 0);
      } else if (firstGroup) {
        setWhoMode(firstGroup.beneficiaryGroupId === 'grp-family' ? 'family' : 'home');
        setSelectedPersonId(null);
        setNeedsRepayment(false);
      } else if (isDraft && editDir === 'income' && editingTransaction.merchant) {
        const lowerMerchant = editingTransaction.merchant.toLowerCase();
        const match = peopleRef.current.find(p => {
          const dn = p.displayName.toLowerCase();
          const first = dn.split(/\s+/)[0];
          return lowerMerchant.includes(dn) || (first.length >= 3 && lowerMerchant.includes(first));
        });
        if (match) {
          setWhoMode('friend');
          setSelectedPersonId(match.id);
        } else {
          // Default received drafts to "Myself" (For me) — 1-tap save!
          setWhoMode('me');
          setSelectedPersonId(null);
        }
        setNeedsRepayment(false);
      } else {
        setWhoMode('me');
        setSelectedPersonId(null);
        setNeedsRepayment(editDir !== 'income');
      }

      // Auto-categorize detected expense drafts using past history + shop keywords!
      if (isDraft && editDir === 'expense' && smartHintRef.current) {
        smartHintRef.current({
          merchant: editingTransaction.merchant,
          purpose: draftPurpose,
          note: editingTransaction.note,
        }).then(hint => {
          if (cancelled || userPickedCategoryRef.current) return;
          if (hint.categoryId) {
            setCategoryId(hint.categoryId);
            setRememberedNote(hint.matchedLabel ?? 'Auto detected');
          }
          if (hint.whoMode) {
            setWhoMode(hint.whoMode);
            if (hint.whoMode === 'friend' && hint.personId) {
              setSelectedPersonId(hint.personId);
            }
          }
        });
      }
    } else if (sharedReceipt) {
      const isReceivedReceipt = sharedReceipt.paymentStatus === 'received';
      setTxDirection(isReceivedReceipt ? 'income' : 'expense');
      setAmountInput(
        sharedReceipt.amountPaise && sharedReceipt.amountPaise > 0
          ? formatPaiseToInput(sharedReceipt.amountPaise)
          : '',
      );
      const isShopVpa = isMerchantLikeVpa(sharedReceipt.upiId);
      const isPersonReceipt = Boolean(sharedReceipt.isLikelyPerson) && !isShopVpa;
      const initialPurpose =
        sharedReceipt.extractedNote ??
        (isReceivedReceipt || isPersonReceipt
          ? ''
          : sharedReceipt.purpose ?? sharedReceipt.merchant ?? '');
      setPurpose(initialPurpose);
      setSourceKey(sourceKeyFromApp(sharedReceipt.sourceApp));
      const initialCat = isReceivedReceipt
        ? 'cat-other'
        : sharedReceipt.suggestedCategoryId ?? 'cat-other';
      setCategoryId(initialCat);
      if (!isReceivedReceipt && sharedReceipt.suggestedCategoryId) {
        setRememberedNote('Auto from receipt');
      }
      setWhoMode(isReceivedReceipt ? 'me' : isPersonReceipt ? 'friend' : 'me');
      setSelectedPersonId(null);
      setNeedsRepayment(!isReceivedReceipt);

      const noteParts: string[] = [];
      if (sharedReceipt.upiId) noteParts.push(`UPI: ${sharedReceipt.upiId}`);
      if (sharedReceipt.externalReference) noteParts.push(`Ref: ${sharedReceipt.externalReference}`);
      setNote(noteParts.join(' • '));
      setShowMore(noteParts.length > 0);

      let matchedPersonId: string | null = null;
      if (sharedReceipt.merchant) {
        const lowerMerchant = sharedReceipt.merchant.toLowerCase();
        const match = peopleRef.current.find(p => {
          const dn = p.displayName.toLowerCase();
          const first = dn.split(/\s+/)[0];
          return lowerMerchant.includes(dn) || (first.length >= 3 && lowerMerchant.includes(first));
        });
        if (match) {
          matchedPersonId = match.id;
          setSelectedPersonId(match.id);
          if (isReceivedReceipt) {
            setWhoMode('friend');
          }
        } else if (isPersonReceipt && !isReceivedReceipt) {
          // One-tap flow: prefill name so tapping Save auto-creates friend + logs payment!
          setNewFriendName(sharedReceipt.merchant);
          setShowNewFriend(true);
        }
      }

      // Duplicate UPI Ref ID check
      if (sharedReceipt.externalReference && dupCheckRef.current) {
        dupCheckRef.current(sharedReceipt.externalReference).then(existing => {
          if (!cancelled && existing) {
            setDuplicateTx(existing);
          }
        });
      }

      // Multi-layer smart category / beneficiary memory for outgoing expenses
      if (!isReceivedReceipt && smartHintRef.current) {
        smartHintRef.current({
          personId: matchedPersonId,
          merchant: sharedReceipt.merchant,
          purpose: initialPurpose,
          note: sharedReceipt.extractedNote,
          upiId: sharedReceipt.upiId,
        }).then(hint => {
          if (cancelled || userPickedCategoryRef.current) return;
          if (hint.categoryId) {
            setCategoryId(hint.categoryId);
            setRememberedNote(hint.matchedLabel ?? 'Remembered');
          }
          if (!matchedPersonId && hint.whoMode) {
            setWhoMode(hint.whoMode);
            if (hint.whoMode === 'friend' && hint.personId) {
              setSelectedPersonId(hint.personId);
              setShowNewFriend(false);
              setNewFriendName('');
            }
          }
          if (!initialPurpose && hint.purpose && !isPersonReceipt) {
            setPurpose(hint.purpose);
          }
        });
      }
    } else {
      setTxDirection('expense');
      setAmountInput('');
      setPurpose('');
      setSourceKey('gpay');
      setCategoryId('cat-food');
      setWhoMode('me');
      setSelectedPersonId(null);
      setNeedsRepayment(true);
      setNote('');
      setShowMore(false);
    }

    return () => {
      cancelled = true;
    };
  }, [visible, editingTransaction, sharedReceipt, isDraft]);

  // Live auto-category detection as user types in "What was it for?" (outgoing expenses & drafts)
  useEffect(() => {
    if (
      !visible ||
      txDirection === 'income' ||
      (editingTransaction && !isDraft) ||
      userPickedCategoryRef.current
    ) {
      return;
    }
    const clean = purpose.trim();
    if (clean.length < 3) {
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      // 1. Instant offline brand/custom-category match first
      const instant = predictCategoryFromSignals({
        purpose: clean,
        note,
        customCategories: categoriesRef.current,
      });
      if (!cancelled && instant.categoryId && !userPickedCategoryRef.current) {
        setCategoryId(instant.categoryId);
        setRememberedNote(instant.reason ?? 'Auto detected');
      }
      // 2. Then refine with user's actual SQLite history (overrides keyword if shop/UPI history exists!)
      if (smartHintRef.current) {
        smartHintRef
          .current({
            purpose: clean,
            merchant: sharedReceipt?.merchant ?? clean,
            note,
            upiId: sharedReceipt?.upiId,
          })
          .then(hint => {
            if (cancelled || userPickedCategoryRef.current || !hint.categoryId) {
              return;
            }
            setCategoryId(hint.categoryId);
            setRememberedNote(hint.matchedLabel ?? 'Remembered');
          });
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, txDirection, purpose, note, editingTransaction, isDraft, sharedReceipt]);

  const isIncome = txDirection === 'income';
  const amountPaise = useMemo(() => parseRupeesToPaise(amountInput) ?? 0, [amountInput]);
  const selectedPerson = people.find(p => p.id === selectedPersonId) ?? null;
  const activeSource = SOURCE_CHIPS.find(s => s.key === sourceKey) ?? SOURCE_CHIPS[0];
  const pendingNewFriendName =
    whoMode === 'friend' && !selectedPersonId ? newFriendName.trim() : '';

  const handleSelectExistingFriend = async (person: Person) => {
    setSelectedPersonId(person.id);
    setNewFriendName('');
    setShowNewFriend(false);
    setErrorMsg(null);
    // Apply remembered category for this friend if user hasn't manually picked one (expenses only)
    if (!isIncome && !editingTransaction && !userPickedCategoryRef.current && onLookupSmartHint) {
      const hint = await onLookupSmartHint({ personId: person.id });
      if (hint.categoryId) {
        setCategoryId(hint.categoryId);
        setRememberedNote(`Usually for ${person.displayName}`);
      }
    }
  };

  const handleAddFriend = async () => {
    const clean = newFriendName.trim();
    if (!clean) {
      setErrorMsg('Enter your friend’s name.');
      return;
    }
    try {
      const created = await onCreatePerson(clean, 'friend');
      setSelectedPersonId(created.id);
      setWhoMode('friend');
      setNeedsRepayment(!isIncome);
      setNewFriendName('');
      setShowNewFriend(false);
      setErrorMsg(null);
    } catch (e: any) {
      setErrorMsg(e?.message ?? 'Could not add friend.');
    }
  };

  const handleSave = async () => {
    if (amountPaise <= 0) {
      setErrorMsg('Enter an amount greater than ₹0.');
      return;
    }

    let resolvedPersonId = selectedPersonId;
    let resolvedPersonName = selectedPerson?.displayName ?? '';

    if (whoMode === 'friend' && !resolvedPersonId) {
      const cleanName = newFriendName.trim();
      if (!cleanName) {
        setErrorMsg('Pick a friend or type a name to add.');
        return;
      }
      // One-tap Save: auto-create friend if user didn't tap the separate "Add" button!
      setSaving(true);
      setErrorMsg(null);
      try {
        const existingMatch = people.find(
          p => p.displayName.toLowerCase() === cleanName.toLowerCase(),
        );
        const target = existingMatch ?? (await onCreatePerson(cleanName, 'friend'));
        resolvedPersonId = target.id;
        resolvedPersonName = target.displayName;
        setSelectedPersonId(target.id);
      } catch (e: any) {
        setSaving(false);
        setErrorMsg(e?.message ?? 'Could not add friend.');
        return;
      }
    }

    const catName = categories.find(c => c.id === categoryId)?.name ?? 'Expense';
    const rawMerchant = editingTransaction?.merchant ?? sharedReceipt?.merchant ?? null;
    const finalPurpose =
      purpose.trim() ||
      (isIncome
        ? whoMode === 'friend' && resolvedPersonName
          ? `Received from ${resolvedPersonName}`
          : whoMode === 'home'
            ? 'Received for Home'
            : whoMode === 'family'
              ? 'Received from Family'
              : rawMerchant
                ? `Received from ${rawMerchant}`
                : 'Received for me'
        : whoMode === 'friend' && resolvedPersonName
          ? `Paid for ${resolvedPersonName}`
          : whoMode === 'home'
            ? `Home • ${catName}`
            : whoMode === 'family'
              ? `Family • ${catName}`
              : catName);

    let participant: SplitParticipantInput;
    let expectRepayment = false;

    if (whoMode === 'me') {
      participant = {
        key: 'user',
        beneficiaryType: 'user',
        personId: null,
        groupId: null,
        label: 'Me',
      };
    } else if (whoMode === 'home') {
      participant = {
        key: 'group:grp-home',
        beneficiaryType: 'group',
        personId: null,
        groupId: 'grp-home',
        label: 'Home',
      };
    } else if (whoMode === 'family') {
      participant = {
        key: 'group:grp-family',
        beneficiaryType: 'group',
        personId: null,
        groupId: 'grp-family',
        label: 'Family',
      };
    } else {
      participant = {
        key: `person:${resolvedPersonId}`,
        beneficiaryType: 'person',
        personId: resolvedPersonId,
        groupId: null,
        label: resolvedPersonName || 'Friend',
      };
      expectRepayment = !isIncome && needsRepayment;
    }

    const baseDate = editingTransaction
      ? new Date(editingTransaction.transactionAt)
      : sharedReceipt?.transactionAtIso
        ? new Date(sharedReceipt.transactionAtIso)
        : new Date();
    if (!editingTransaction && !sharedReceipt?.transactionAtIso && dateOffsetDays > 0) {
      baseDate.setDate(baseDate.getDate() - dateOffsetDays);
    }

    const dueDate =
      !isIncome && expectRepayment && dueInDays !== null
        ? new Date(Date.now() + dueInDays * 86400 * 1000).toISOString()
        : null;

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave({
        id: editingTransaction?.id,
        amountPaise,
        direction: editingTransaction?.direction === 'refund' ? 'refund' : txDirection,
        categoryId,
        purpose: finalPurpose,
        payerType: 'user',
        payerPersonId: null,
        paymentMethod: activeSource.method,
        sourceApp: activeSource.sourceApp,
        merchant: rawMerchant,
        transactionAt: baseDate.toISOString(),
        note: note.trim() || null,
        externalReference:
          editingTransaction?.externalReference ??
          sharedReceipt?.externalReference ??
          null,
        splitMethod: 'full',
        expectRepayment,
        participants: [participant],
        dueDate,
        reminderAt: dueDate,
      });
      onClose();
    } catch (e: any) {
      setErrorMsg(e?.message ?? 'Could not save payment.');
    } finally {
      setSaving(false);
    }
  };

  const effectiveFriendLabel = selectedPerson?.displayName ?? pendingNewFriendName;
  const buttonLabel = saving
    ? 'Saving...'
    : duplicateTx
      ? 'Save duplicate anyway'
      : isIncome
        ? isDraft
          ? `Save received (+${formatPaiseToINR(amountPaise)})`
          : whoMode === 'friend' && effectiveFriendLabel && amountPaise > 0
            ? `Save +${formatPaiseToINR(amountPaise)} from ${effectiveFriendLabel}`
            : amountPaise > 0
              ? `Save • For me (+${formatPaiseToINR(amountPaise)})`
              : 'Save received money'
        : isDraft
          ? 'Confirm & Save'
          : whoMode === 'friend' && needsRepayment && effectiveFriendLabel && amountPaise > 0
            ? !selectedPerson && pendingNewFriendName
              ? `Save • Add ${pendingNewFriendName} (${formatPaiseToINR(amountPaise)})`
              : `Save • ${effectiveFriendLabel} owes ${formatPaiseToINR(amountPaise)}`
            : amountPaise > 0
              ? `Save ${formatPaiseToINR(amountPaise)}`
              : 'Save payment';

  const receiptStatusWarning =
    sharedReceipt?.paymentStatus === 'failed'
      ? {
          title: 'This receipt looks failed',
          body: 'Double-check before saving so failed attempts don’t inflate your spending.',
          bg: theme.dangerBg,
          fg: theme.danger,
        }
      : sharedReceipt?.paymentStatus === 'pending'
        ? {
            title: 'Payment is still pending',
            body: 'Save only once confirmed, or keep track until it clears.',
            bg: theme.warningBg,
            fg: theme.warning,
          }
        : null;

  const activePresets = isIncome ? INCOME_PRESETS : QUICK_PRESETS;
  const modalTitle = isDraft
    ? isIncome
      ? `${formatPaiseToINR(editingTransaction?.amountPaise ?? 0)} received`
      : `${formatPaiseToINR(editingTransaction?.amountPaise ?? 0)} detected`
    : sharedReceipt
      ? `${isIncome ? 'Received' : 'From'} ${sharedReceipt.sourceApp === 'other' ? 'UPI' : sharedReceipt.sourceApp}${isIncome ? '' : ' receipt'}`
      : editingTransaction
        ? isIncome
          ? 'Edit received money'
          : 'Edit payment'
        : isIncome
          ? 'Add received money'
          : 'Add payment';
  const modalSubtitle = isDraft
    ? isIncome
      ? `From ${editingTransaction?.sourceApp} — keep for yourself or pick who sent it`
      : `From ${editingTransaction?.sourceApp} — pick who it was for`
    : sharedReceipt
      ? sharedReceipt.amountPaise
        ? isIncome
          ? 'Detected as received — save for you or pick sender'
          : sharedReceipt.fromOcr
            ? 'Read offline — verify & tap Save'
            : 'Filled from shared receipt — tap Save'
        : 'Couldn’t read amount — please type it below'
      : isIncome
        ? 'Not counted in spending — saved cleanly under money received'
        : 'Takes 3 seconds — or scan a screenshot';

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={modalTitle}
      subtitle={modalSubtitle}
      footer={
        <View style={styles.footerWrap}>
          {errorMsg ? (
            <Text style={[styles.errorText, { color: theme.danger }]}>{errorMsg}</Text>
          ) : null}
          <View style={styles.footerRow}>
            {isDraft && onDismissDraft && editingTransaction ? (
              <PrimaryButton
                label="Ignore"
                variant="danger"
                onPress={async () => {
                  await onDismissDraft(editingTransaction.id);
                  onClose();
                }}
                style={styles.ignoreBtn}
              />
            ) : duplicateTx ? (
              <PrimaryButton
                label="Skip"
                variant="outline"
                onPress={onClose}
                style={styles.ignoreBtn}
              />
            ) : null}
            <PrimaryButton
              label={buttonLabel}
              disabled={saving}
              onPress={handleSave}
              style={styles.saveBtn}
            />
          </View>
        </View>
      }>
      {/* Paid vs Received Mode Switcher */}
      {txDirection !== 'refund' ? (
        <View
          style={[
            styles.modeToggle,
            { backgroundColor: theme.glassFill, borderColor: theme.glassBorder },
          ]}>
          <GlassPressable
            scaleTo={0.96}
            onPress={() => {
              setTxDirection('expense');
              setNeedsRepayment(whoMode === 'friend');
              if (!userPickedCategoryRef.current && categoryId === 'cat-other') {
                setCategoryId('cat-food');
              }
            }}
            style={[
              styles.modeBtn,
              !isIncome && { backgroundColor: theme.primary },
            ]}>
            <Icon
              name="wallet"
              size={14}
              color={!isIncome ? theme.primaryText : theme.textSecondary}
            />
            <Text
              style={[
                styles.modeBtnText,
                { color: !isIncome ? theme.primaryText : theme.textSecondary },
              ]}>
              Paid (Spent)
            </Text>
          </GlassPressable>
          <GlassPressable
            scaleTo={0.96}
            onPress={() => {
              setTxDirection('income');
              setNeedsRepayment(false);
              setDueInDays(null);
              if (!userPickedCategoryRef.current && categoryId === 'cat-food') {
                setCategoryId('cat-other');
              }
            }}
            style={[
              styles.modeBtn,
              isIncome && { backgroundColor: theme.positive },
            ]}>
            <Icon
              name="check-circle"
              size={14}
              color={isIncome ? '#FFFFFF' : theme.textSecondary}
            />
            <Text
              style={[
                styles.modeBtnText,
                { color: isIncome ? '#FFFFFF' : theme.textSecondary },
              ]}>
              Received (For Me)
            </Text>
          </GlassPressable>
        </View>
      ) : null}

      {/* Positive banner when in Received mode */}
      {isIncome ? (
        <View
          style={[
            styles.statusBanner,
            { backgroundColor: theme.positiveBg, borderColor: theme.positive + '44' },
          ]}>
          <Icon name="check-circle" size={16} color={theme.positive} />
          <View style={styles.flex1}>
            <Text style={[styles.statusTitle, { color: theme.positive }]}>
              Money received — won’t add to spending
            </Text>
            <Text style={[styles.statusBody, { color: theme.text }]}>
              Keep Myself selected if this money is for you, or pick who sent it below.
            </Text>
          </View>
        </View>
      ) : null}

      {/* Duplicate UPI Ref ID Warning */}
      {duplicateTx ? (
        <View
          style={[
            styles.statusBanner,
            { backgroundColor: theme.warningBg, borderColor: theme.warning + '48' },
          ]}>
          <Icon name="alert" size={16} color={theme.warning} />
          <View style={styles.flex1}>
            <Text style={[styles.statusTitle, { color: theme.warning }]}>
              Already recorded ({formatPaiseToINR(duplicateTx.amountPaise)})
            </Text>
            <Text style={[styles.statusBody, { color: theme.text }]}>
              Matching Ref ID saved on {formatShortDate(duplicateTx.transactionAt)} — “
              {duplicateTx.purpose}”. Tap Skip unless this is a separate entry.
            </Text>
          </View>
        </View>
      ) : null}

      {/* Failed / Pending / Received receipt notice */}
      {receiptStatusWarning ? (
        <View
          style={[
            styles.statusBanner,
            { backgroundColor: receiptStatusWarning.bg, borderColor: receiptStatusWarning.fg + '40' },
          ]}>
          <Icon name="alert" size={16} color={receiptStatusWarning.fg} />
          <View style={styles.flex1}>
            <Text style={[styles.statusTitle, { color: receiptStatusWarning.fg }]}>
              {receiptStatusWarning.title}
            </Text>
            <Text style={[styles.statusBody, { color: theme.text }]}>
              {receiptStatusWarning.body}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Auto-fill summary card */}
      {sharedReceipt &&
      (sharedReceipt.merchant ||
        sharedReceipt.transactionAtIso ||
        sharedReceipt.upiId ||
        sharedReceipt.externalReference) ? (
        <View
          style={[
            styles.receiptMetaCard,
            { backgroundColor: theme.positiveBg, borderColor: theme.positive + '40' },
          ]}>
          <View style={styles.receiptMetaHead}>
            <Icon name="check-circle" size={14} color={theme.positive} strokeWidth={2.4} />
            <Text style={[styles.receiptMetaTitle, { color: theme.positive }]}>
              Auto-filled from {sharedReceipt.sourceApp === 'other' ? 'receipt' : sharedReceipt.sourceApp}
            </Text>
          </View>
          {sharedReceipt.merchant ? (
            <Text style={[styles.receiptMetaLine, { color: theme.text }]}>
              {isIncome ? 'From' : 'Paid to'}: {sharedReceipt.merchant}
            </Text>
          ) : null}
          {sharedReceipt.transactionAtIso ? (
            <Text style={[styles.receiptMetaLine, { color: theme.text }]}>
              Date: {formatDateTime(sharedReceipt.transactionAtIso)}
            </Text>
          ) : null}
          {sharedReceipt.upiId ? (
            <Text style={[styles.receiptMetaLine, { color: theme.text }]}>
              UPI ID: {sharedReceipt.upiId}
            </Text>
          ) : null}
          {sharedReceipt.externalReference ? (
            <Text style={[styles.receiptMetaLine, { color: theme.text }]}>
              Ref ID: {sharedReceipt.externalReference}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Amount + Scan receipt button */}
      <View
        style={[
          styles.amountCard,
          { backgroundColor: theme.glassStrong, borderColor: theme.glassBorder },
        ]}>
        <View style={styles.amountTopRow}>
          <Text style={[styles.amountMiniLabel, { color: theme.textMuted }]}>Amount</Text>
          {!editingTransaction && onScanReceipt ? (
            <GlassPressable
              scaleTo={0.93}
              onPress={onScanReceipt}
              style={[
                styles.scanBtn,
                { backgroundColor: theme.primarySoft, borderColor: theme.primary + '30' },
              ]}>
              <Icon name="scan" size={14} color={theme.primary} strokeWidth={2.2} />
              <Text style={[styles.scanBtnText, { color: theme.primary }]}>Scan receipt</Text>
            </GlassPressable>
          ) : null}
        </View>
        <View style={styles.amountInputRow}>
          <Text style={[styles.rupeePrefix, { color: theme.primary }]}>₹</Text>
          <TextInput
            value={amountInput}
            onChangeText={setAmountInput}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={theme.textMuted}
            autoFocus={!editingTransaction && !sharedReceipt}
            style={[styles.amountInput, { color: theme.text }]}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          {SOURCE_CHIPS.map(s => (
            <Chip
              key={s.key}
              label={s.label}
              active={sourceKey === s.key}
              onPress={() => setSourceKey(s.key)}
            />
          ))}
        </ScrollView>
      </View>

      {/* Who was this for? / Who sent this? */}
      <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
        {isIncome ? 'Who sent this? (Keep Myself if for you)' : 'Who was this for?'}
      </Text>
      <View style={styles.whoGrid}>
        {(
          [
            { key: 'me', label: isIncome ? 'Myself' : 'Myself', icon: 'heart' },
            { key: 'home', label: 'Home', icon: 'home' },
            { key: 'family', label: 'Family', icon: 'users' },
            { key: 'friend', label: 'Friend', icon: 'wallet' },
          ] as Array<{ key: WhoMode; label: string; icon: string }>
        ).map(opt => {
          const active = whoMode === opt.key;
          return (
            <GlassPressable
              key={opt.key}
              scaleTo={0.94}
              onPress={() => {
                setWhoMode(opt.key);
                if (opt.key === 'friend') {
                  setNeedsRepayment(!isIncome);
                  if (!selectedPersonId && people.length === 1) {
                    setSelectedPersonId(people[0].id);
                  }
                }
              }}
              style={[
                styles.whoTile,
                {
                  backgroundColor: active ? theme.primary : theme.glassStrong,
                  borderColor: active ? 'rgba(255,255,255,0.28)' : theme.border,
                },
              ]}>
              <Icon
                name={opt.icon}
                size={20}
                color={active ? theme.primaryText : theme.primary}
                strokeWidth={active ? 2.3 : 1.95}
              />
              <Text
                style={[
                  styles.whoText,
                  { color: active ? theme.primaryText : theme.text },
                ]}>
                {opt.label}
              </Text>
            </GlassPressable>
          );
        })}
      </View>

      {/* Simple friend picker with 1-tap auto-add on Save */}
      {whoMode === 'friend' ? (
        <View
          style={[
            styles.friendBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}>
          <View style={styles.wrapRow}>
            {people.map(p => (
              <Chip
                key={p.id}
                label={p.displayName}
                active={selectedPersonId === p.id}
                onPress={() => handleSelectExistingFriend(p)}
              />
            ))}
            <Chip
              label="+ Add friend"
              icon="plus"
              color={theme.primaryMid}
              active={showNewFriend}
              onPress={() => {
                setShowNewFriend(v => !v);
                if (!showNewFriend) {
                  setSelectedPersonId(null);
                }
              }}
            />
          </View>

          {showNewFriend ? (
            <View style={styles.addFriendWrap}>
              <View style={styles.addFriendRow}>
                <TextInput
                  value={newFriendName}
                  onChangeText={text => {
                    setNewFriendName(text);
                    if (selectedPersonId) setSelectedPersonId(null);
                  }}
                  placeholder="Friend's name (auto-saved on Save)"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.addFriendInput,
                    { backgroundColor: theme.canvas, borderColor: theme.border, color: theme.text },
                  ]}
                />
                <PrimaryButton
                  compact
                  label="Add"
                  variant="soft"
                  onPress={handleAddFriend}
                  style={styles.addFriendBtn}
                />
              </View>
              {pendingNewFriendName ? (
                <Text style={[styles.oneTapHint, { color: theme.positive }]}>
                  One-tap ready: tapping Save will add {pendingNewFriendName} automatically.
                </Text>
              ) : null}
            </View>
          ) : null}

          {!isIncome ? (
            <View style={[styles.repayRow, { borderTopColor: theme.border }]}>
              <View style={styles.flex1}>
                <Text style={[styles.repayTitle, { color: theme.text }]}>
                  They need to pay me back
                </Text>
                <Text style={[styles.repaySub, { color: theme.textMuted }]}>
                  Keep ON so it appears in your Friends list
                </Text>
              </View>
              <Switch
                value={needsRepayment}
                onValueChange={setNeedsRepayment}
                trackColor={{ true: theme.primaryMid, false: theme.borderStrong }}
              />
            </View>
          ) : (
            <View style={[styles.repayRow, { borderTopColor: theme.border }]}>
              <View style={styles.flex1}>
                <Text style={[styles.repayTitle, { color: theme.positive }]}>
                  Saved as received (no debt added)
                </Text>
                <Text style={[styles.repaySub, { color: theme.textMuted }]}>
                  If they’re paying back an expense you paid, mark it in Friends → Got Paid.
                </Text>
                {onOpenFriendsRepayment && selectedPersonId ? (
                  <TouchableOpacity
                    onPress={() => {
                      onClose();
                      onOpenFriendsRepayment(selectedPersonId);
                    }}
                    style={styles.friendsJumpBtn}>
                    <Text style={[styles.friendsJumpText, { color: theme.primary }]}>
                      Mark as Got Paid in Friends →
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}
        </View>
      ) : null}

      {/* What was it for? */}
      <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
        {isIncome ? 'What is this money for?' : 'What was it for?'}
      </Text>
      <TextInput
        value={purpose}
        onChangeText={setPurpose}
        placeholder={
          isIncome
            ? 'e.g. For me, Salary, Refund, Gift (optional)'
            : 'e.g. Lunch, Cab, Medicines (optional)'
        }
        placeholderTextColor={theme.textMuted}
        style={[
          styles.input,
          { backgroundColor: theme.surface, borderColor: theme.border, color: theme.text },
        ]}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.chipRow, styles.presetRow]}>
        {activePresets.map(p => (
          <Chip
            key={p.label}
            label={p.label}
            icon={p.icon}
            active={purpose === p.label}
            onPress={() => {
              userPickedCategoryRef.current = true;
              setPurpose(p.label);
              setCategoryId(p.categoryId);
              if (p.label === 'For me' && isIncome) {
                setWhoMode('me');
                setSelectedPersonId(null);
              }
              setRememberedNote(null);
            }}
          />
        ))}
      </ScrollView>

      {/* Category + smart memory indicator */}
      <View style={styles.catHeader}>
        <Text style={[styles.sectionLabel, styles.noMargin, { color: theme.textSecondary }]}>
          Category
        </Text>
        {rememberedNote ? (
          <View style={[styles.memoryPill, { backgroundColor: theme.primarySoft }]}>
            <Icon name="sparkles" size={12} color={theme.primary} />
            <Text style={[styles.memoryText, { color: theme.primary }]}>{rememberedNote}</Text>
          </View>
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}>
        {categories.map(c => (
          <Chip
            key={c.id}
            label={c.name}
            icon={c.icon}
            color={c.color}
            active={categoryId === c.id}
            onPress={() => {
              userPickedCategoryRef.current = true;
              setCategoryId(c.id);
              setRememberedNote(null);
            }}
          />
        ))}
      </ScrollView>

      {/* Optional: date / note / reminder */}
      <TouchableOpacity
        onPress={() => setShowMore(v => !v)}
        style={[styles.moreToggle, { borderColor: theme.border }]}>
        <Icon name="clock" size={15} color={theme.textSecondary} />
        <Text style={[styles.moreText, { color: theme.textSecondary }]}>
          {showMore ? 'Hide date & note' : 'Date, note, or due reminder (optional)'}
        </Text>
      </TouchableOpacity>

      {showMore ? (
        <View
          style={[
            styles.friendBox,
            { backgroundColor: theme.surface, borderColor: theme.border },
          ]}>
          {!editingTransaction ? (
            <>
              <Text style={[styles.miniLabel, { color: theme.textSecondary }]}>When</Text>
              <View style={[styles.wrapRow, styles.mb10]}>
                {[
                  { offset: 0, label: 'Today' },
                  { offset: 1, label: 'Yesterday' },
                  { offset: 2, label: '2 days ago' },
                ].map(d => (
                  <Chip
                    key={d.offset}
                    label={d.label}
                    active={dateOffsetDays === d.offset}
                    onPress={() => setDateOffsetDays(d.offset)}
                  />
                ))}
              </View>
            </>
          ) : null}

          {!isIncome && whoMode === 'friend' && needsRepayment ? (
            <>
              <Text style={[styles.miniLabel, { color: theme.textSecondary }]}>
                Remind me to collect in
              </Text>
              <View style={[styles.wrapRow, styles.mb10]}>
                {[
                  { days: null, label: 'No reminder' },
                  { days: 2, label: '2 days' },
                  { days: 7, label: '1 week' },
                ].map(r => (
                  <Chip
                    key={String(r.days)}
                    label={r.label}
                    active={dueInDays === r.days}
                    onPress={() => setDueInDays(r.days)}
                  />
                ))}
              </View>
            </>
          ) : null}

          <Text style={[styles.miniLabel, { color: theme.textSecondary }]}>Note</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Optional note"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              { backgroundColor: theme.canvas, borderColor: theme.border, color: theme.text },
            ]}
          />
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  mb10: { marginBottom: 10 },
  noMargin: { marginTop: 0, marginBottom: 0 },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 10,
  },
  modeToggle: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
    gap: 4,
    marginBottom: 10,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  modeBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  friendsJumpBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  friendsJumpText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  statusTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  statusBody: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  amountCard: {
    borderRadius: 22,
    borderWidth: 1.2,
    padding: 16,
    marginBottom: 8,
  },
  amountTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  amountMiniLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  scanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  scanBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  receiptMetaCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 10,
    gap: 3,
  },
  receiptMetaHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  receiptMetaTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  receiptMetaLine: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  rupeePrefix: {
    fontSize: 34,
    fontWeight: '900',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 38,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 14,
    marginBottom: 8,
  },
  catHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
    gap: 8,
  },
  memoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  memoryText: {
    fontSize: 11,
    fontWeight: '700',
  },
  miniLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  whoGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  whoTile: {
    flex: 1,
    minHeight: 74,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 18,
    borderWidth: 1.2,
  },
  whoText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  friendBox: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginTop: 10,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  addFriendWrap: {
    marginTop: 10,
    gap: 6,
  },
  addFriendRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  addFriendInput: {
    flex: 1,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
  },
  addFriendBtn: {
    minHeight: 46,
    paddingHorizontal: 16,
  },
  oneTapHint: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  repayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  repayTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  repaySub: {
    fontSize: 11.5,
    marginTop: 2,
  },
  input: {
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 2,
  },
  presetRow: {
    marginTop: 8,
  },
  moreToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 13,
    paddingVertical: 11,
    marginTop: 16,
  },
  moreText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footerWrap: {
    gap: 8,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  ignoreBtn: {
    flex: 0.7,
  },
  saveBtn: {
    flex: 1.5,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
