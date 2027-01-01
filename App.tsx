import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { defaultDb } from './src/data/database';
import { initializeDatabase, seedSampleData } from './src/data/schema';
import { RupeeFlowRepository } from './src/data/repositories';
import {
  AnalysisPeriod,
  AppSettings,
  Category,
  PaymentMethod,
  PermissionStatus,
  Person,
  PersonBalanceSummary,
  Receivable,
  RelationshipType,
  Reminder,
  Repayment,
  SaveTransactionInput,
  TabKey,
  Transaction,
} from './src/domain/types';
import { buildAnalysisSummary, shiftAnchorDate } from './src/domain/analysis';
import { formatMonthKey, formatPaiseToINR } from './src/domain/money';
import { buildReceivablesCsv, buildTransactionsCsv } from './src/domain/csv';
import {
  DetectionStats,
  DiagnosticAlert,
  rupeeFlowNative,
  SharedReceiptPayload,
} from './src/native/rupeeFlowNative';
import { ThemeProvider, useTheme } from './src/theme/tokens';
import { Icon } from './src/components/Icon';
import { GlassBackground } from './src/components/GlassBackground';
import { AnimatedTabDock } from './src/components/AnimatedTabDock';
import { FadeInUp, GlassPressable } from './src/components/Motion';
import { LoadingScreen } from './src/screens/LoadingScreen';
import { CaptureSheetModal } from './src/components/CaptureSheetModal';
import { RepaymentModal } from './src/components/RepaymentModal';
import { TransactionDetailModal } from './src/components/TransactionDetailModal';
import { ReminderModal } from './src/components/ReminderModal';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { TransactionsScreen } from './src/screens/TransactionsScreen';
import { FriendsScreen } from './src/screens/FriendsScreen';
import { AnalysisScreen } from './src/screens/AnalysisScreen';
import { SettingsModal } from './src/screens/SettingsScreen';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  onboardingCompleted: false,
  overlayEnabled: false,
  bankAlertsEnabled: false,
  detectionEnabled: true,
  defaultSourceApp: 'GPay',
};

const EMPTY_PERMS: PermissionStatus = {
  notificationListener: false,
  overlay: false,
  postNotifications: false,
  exactAlarms: false,
  batteryOptimizationIgnored: false,
  isSamsung: false,
  androidSdk: 0,
  deviceModel: 'Android',
  manufacturer: 'Android',
};

function RupeeFlowShell({
  repo,
  settings,
  onSettingsChanged,
}: {
  repo: RupeeFlowRepository;
  settings: AppSettings;
  onSettingsChanged: (next: AppSettings) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dockBottom = Math.max(12, insets.bottom + 8);
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [analysisPeriod, setAnalysisPeriod] = useState<AnalysisPeriod>('monthly');
  const [analysisAnchor, setAnalysisAnchor] = useState<Date>(() => new Date());

  const [categories, setCategories] = useState<Category[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [receivables, setReceivables] = useState<Receivable[]>([]);
  const [repayments, setRepayments] = useState<Repayment[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [personBalances, setPersonBalances] = useState<PersonBalanceSummary[]>([]);
  const [permissions, setPermissions] = useState<PermissionStatus>(EMPTY_PERMS);
  const [detectionStats, setDetectionStats] = useState<DetectionStats>({
    draft: 0,
    confirmed: 0,
    dismissed: 0,
    duplicate: 0,
  });
  const [diagnostics, setDiagnostics] = useState<DiagnosticAlert[]>([]);

  // Modals
  const [showSettings, setShowSettings] = useState(false);
  const [showCapture, setShowCapture] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [sharedReceipt, setSharedReceipt] = useState<SharedReceiptPayload | null>(null);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);
  const [repaymentCtx, setRepaymentCtx] = useState<{
    personId: string;
    selectedIds?: string[];
  } | null>(null);
  const [reminderTarget, setReminderTarget] = useState<Receivable | null>(null);

  // Subtle toast banner
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const refreshPermissions = useCallback(async () => {
    const [p, s, d] = await Promise.all([
      rupeeFlowNative.getPermissionStatus(),
      rupeeFlowNative.getRecentDetectionStats(),
      rupeeFlowNative.getRecentDiagnostics(),
    ]);
    setPermissions(p);
    setDetectionStats(s);
    setDiagnostics(d);
  }, []);

  const reloadAll = useCallback(async () => {
    const [cats, ppl, txs, recs, reps, rems, bals, st] = await Promise.all([
      repo.listCategories(),
      repo.listPeople(false),
      repo.listTransactions({ detectionStatus: 'all' }),
      repo.listReceivables(),
      repo.listRepayments(),
      repo.listReminders(),
      repo.listPersonBalances(),
      repo.getSettings(),
    ]);
    setCategories(cats);
    setPeople(ppl);
    setTransactions(txs);
    setReceivables(recs);
    setRepayments(reps);
    setReminders(rems);
    setPersonBalances(bals);
    onSettingsChanged(st);
    await refreshPermissions();
    await rupeeFlowNative.refreshWidget();
  }, [repo, onSettingsChanged, refreshPermissions]);

  useEffect(() => {
    reloadAll();
  }, [reloadAll]);

  const handleDeepLink = useCallback(
    async (action: { type: 'capture_draft' | 'open_receivable' | 'quick_add' | 'open_friends'; id: string }) => {
      if (action.type === 'capture_draft') {
        const tx = await repo.getTransactionById(action.id);
        if (tx && tx.detectionStatus === 'detected_draft') {
          setEditingTx(tx);
          setShowCapture(true);
        }
      } else if (action.type === 'quick_add') {
        setEditingTx(null);
        setSharedReceipt(null);
        setShowCapture(true);
      } else if (action.type === 'open_receivable' || action.type === 'open_friends') {
        setActiveTab('friends');
      }
    },
    [repo],
  );

  useEffect(() => {
    rupeeFlowNative.consumeInitialAction().then(act => {
      if (act) {
        handleDeepLink(act);
      }
    });
    rupeeFlowNative.consumeInitialSharedReceipt().then(receipt => {
      if (receipt) {
        setEditingTx(null);
        setSharedReceipt(receipt);
        setShowCapture(true);
        showToast(
          receipt.amountPaise
            ? `Fetched ${formatPaiseToINR(receipt.amountPaise)} from receipt`
            : 'Receipt opened — enter amount',
        );
      }
    });
    const offLink = rupeeFlowNative.onDeepLink(act => {
      reloadAll().then(() => handleDeepLink(act));
    });
    const offShareLoading = rupeeFlowNative.onReceiptLoading(() => {
      showToast('Reading receipt...');
    });
    const offShare = rupeeFlowNative.onSharedReceipt(() => {
      // Atomically pop so mount + live event never double-open or drop a receipt
      rupeeFlowNative.consumeInitialSharedReceipt().then(receipt => {
        if (!receipt) {
          return;
        }
        setEditingTx(null);
        setSharedReceipt(receipt);
        setShowCapture(true);
        showToast(
          receipt.amountPaise
            ? `Fetched ${formatPaiseToINR(receipt.amountPaise)} from receipt`
            : 'Receipt opened — enter amount',
        );
      });
    });
    const offDetect = rupeeFlowNative.onPaymentDetected(evt => {
      reloadAll();
      showToast(`Detected ${evt.sourceApp} ${formatPaiseToINR(evt.amountPaise)}`);
    });
    const offChange = rupeeFlowNative.onDataChanged(() => {
      reloadAll();
    });
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        reloadAll();
      }
    });
    return () => {
      offLink();
      offShareLoading();
      offShare();
      offDetect();
      offChange();
      appStateSub.remove();
    };
  }, [handleDeepLink, reloadAll, showToast]);

  const pendingDrafts = useMemo(
    () => transactions.filter(t => t.detectionStatus === 'detected_draft'),
    [transactions],
  );
  const confirmedTransactions = useMemo(
    () =>
      transactions.filter(
        t => t.detectionStatus !== 'detected_draft' && t.detectionStatus !== 'dismissed',
      ),
    [transactions],
  );

  // Instant integer-paise analytics for Home (week & month) + Analysis tab (weekly/monthly/yearly/all)
  const weekAnalysis = useMemo(
    () =>
      buildAnalysisSummary({
        period: 'weekly',
        anchorDate: new Date(),
        transactions,
        receivables,
        repayments,
      }),
    [transactions, receivables, repayments],
  );

  const monthAnalysis = useMemo(
    () =>
      buildAnalysisSummary({
        period: 'monthly',
        anchorDate: new Date(),
        transactions,
        receivables,
        repayments,
      }),
    [transactions, receivables, repayments],
  );

  const selectedAnalysis = useMemo(
    () =>
      buildAnalysisSummary({
        period: analysisPeriod,
        anchorDate: analysisAnchor,
        transactions,
        receivables,
        repayments,
      }),
    [analysisPeriod, analysisAnchor, transactions, receivables, repayments],
  );

  const handleSaveTransaction = async (input: SaveTransactionInput) => {
    await repo.saveTransaction(input);
    if (input.id) {
      await rupeeFlowNative.clearDraftNotification(input.id);
    }
    if (input.reminderAt) {
      const rems = await repo.listReminders();
      for (const rem of rems.filter(r => r.status === 'scheduled')) {
        await rupeeFlowNative.scheduleReminder({
          reminderId: rem.id,
          receivableId: rem.receivableId,
          title: `Reminder: ${rem.personName ?? 'Follow up'}`,
          body: `${formatPaiseToINR(rem.outstandingAmountPaise ?? 0)} pending for ${rem.purpose ?? 'payment'}.`,
          triggerAtIso: rem.scheduledAt,
        });
      }
    }
    await reloadAll();
    showToast(input.id ? 'Payment updated' : 'Payment saved');
  };

  const handleSimulate = async (kind: 'gpay' | 'bhim' | 'bank_sms' | 'dup' | 'credit') => {
    let pkg = 'com.google.android.apps.nbu.paisa.user';
    let title = 'Paid ₹500 to Spice Route';
    let text = 'UPI payment successful. Ref no 421988123456';
    if (kind === 'bhim') {
      pkg = 'in.org.npci.upiapp';
      title = 'BHIM Payment Successful';
      text = 'You paid Rs. 420.50 to Fresh Mart. UTR 991122334455';
    } else if (kind === 'bank_sms') {
      pkg = 'com.google.android.apps.messaging';
      title = 'VM-SBIUPI-S';
      text = 'Dear UPI user A/C X1234 debited by 250.00 on date 31Dec26 trf to RAHUL SHARMA Refno 601234567890. If not u call 1800111109';
    } else if (kind === 'dup') {
      pkg = 'com.google.android.apps.nbu.paisa.user';
      title = 'Paid ₹500 to Spice Route';
      text = 'UPI payment successful. Ref no 421988123456';
    } else if (kind === 'credit') {
      pkg = 'com.google.android.apps.nbu.paisa.user';
      title = 'Received ₹500 from Aarav';
      text = 'Credited to your bank account via UPI';
    }

    const res = await rupeeFlowNative.simulatePaymentNotification(pkg, title, text);
    await reloadAll();
    if (!res.parsed) {
      showToast('Ignored non-payment notification');
    } else if (!res.created) {
      showToast('Duplicate ignored automatically');
    } else if (res.direction === 'income') {
      showToast(`Captured received ${formatPaiseToINR(res.amountPaise ?? 0)}`);
    } else {
      showToast(`Captured ${res.sourceApp} ${formatPaiseToINR(res.amountPaise ?? 0)}`);
    }
  };

  const repaymentPerson = repaymentCtx
    ? people.find(p => p.id === repaymentCtx.personId)
    : null;
  const repaymentOpenRecs = repaymentCtx
    ? receivables.filter(
        r =>
          r.personId === repaymentCtx.personId &&
          r.direction === 'owed_to_me' &&
          r.outstandingAmountPaise > 0,
      )
    : [];

  const monthTag = formatMonthKey(new Date());

  return (
    <GlassBackground>
      <View
        style={[
          styles.safe,
          {
            paddingTop: insets.top,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}>
        <StatusBar barStyle={theme.mode === 'dark' ? 'light-content' : 'dark-content'} />

        <View style={styles.flex1}>
          {activeTab === 'home' ? (
            <FadeInUp key="tab-home" delay={0} offsetY={12} style={styles.flex1}>
              <HomeScreen
                monthAnalysis={monthAnalysis}
                weekAnalysis={weekAnalysis}
                pendingDrafts={pendingDrafts}
                personBalances={personBalances}
                recentTransactions={confirmedTransactions}
                onOpenSettings={() => setShowSettings(true)}
                onOpenAddPayment={() => {
                  setEditingTx(null);
                  setShowCapture(true);
                }}
                onOpenDraft={draft => {
                  setEditingTx(draft);
                  setShowCapture(true);
                }}
                onOpenTransaction={tx => setDetailTx(tx)}
                onOpenFriends={() => setActiveTab('friends')}
                onOpenHistory={() => setActiveTab('history')}
                onOpenAnalysis={() => setActiveTab('analysis')}
                onGotPaidForPerson={personId => setRepaymentCtx({ personId })}
              />
            </FadeInUp>
          ) : null}

          {activeTab === 'history' ? (
            <FadeInUp key="tab-history" delay={0} offsetY={12} style={styles.flex1}>
              <TransactionsScreen
                transactions={transactions}
                receivables={receivables}
                onOpenTransaction={tx => setDetailTx(tx)}
                onOpenAddPayment={() => {
                  setEditingTx(null);
                  setShowCapture(true);
                }}
              />
            </FadeInUp>
          ) : null}

          {activeTab === 'friends' ? (
            <FadeInUp key="tab-friends" delay={0} offsetY={12} style={styles.flex1}>
              <FriendsScreen
                balances={personBalances}
                receivables={receivables}
                repayments={repayments}
                onCreatePerson={async inp => {
                  const p = await repo.createPerson(inp);
                  await reloadAll();
                  showToast(`Added ${p.displayName}`);
                  return p;
                }}
                onRecordRepayment={(personId, recId) =>
                  setRepaymentCtx({
                    personId,
                    selectedIds: recId ? [recId] : undefined,
                  })
                }
                onOpenReminder={rec => setReminderTarget(rec)}
              />
            </FadeInUp>
          ) : null}

          {activeTab === 'analysis' ? (
            <FadeInUp key="tab-analysis" delay={0} offsetY={12} style={styles.flex1}>
              <AnalysisScreen
                period={analysisPeriod}
                summary={selectedAnalysis}
                onChangePeriod={next => {
                  setAnalysisPeriod(next);
                  setAnalysisAnchor(new Date());
                }}
                onShiftPeriod={delta =>
                  setAnalysisAnchor(prev => shiftAnchorDate(analysisPeriod, prev, delta))
                }
                onOpenSettings={() => setShowSettings(true)}
                onExportCsv={async () => {
                  const csv = buildTransactionsCsv(confirmedTransactions);
                  await rupeeFlowNative.shareCsv(`rupeeflow-${analysisPeriod}-${monthTag}.csv`, csv);
                  showToast('Prepared CSV report');
                }}
              />
            </FadeInUp>
          ) : null}

          {/* Floating Glass Toast */}
          {toast ? (
            <FadeInUp
              key={toast}
              delay={0}
              offsetY={14}
              style={[
                styles.toast,
                {
                  bottom: dockBottom + 78,
                  backgroundColor: theme.glassStrong,
                  borderColor: theme.glassBorder,
                  shadowColor: theme.glassShadow,
                },
              ]}>
              <Text style={[styles.toastText, { color: theme.primary }]}>{toast}</Text>
            </FadeInUp>
          ) : null}

          {/* Floating Glass Quick-Add Button */}
          {activeTab !== 'home' ? (
            <GlassPressable
              scaleTo={0.9}
              onPress={() => {
                setEditingTx(null);
                setShowCapture(true);
              }}
              style={[
                styles.fab,
                {
                  bottom: dockBottom + 78,
                  backgroundColor: theme.primary,
                  borderColor: 'rgba(255,255,255,0.28)',
                  shadowColor: theme.primary,
                },
              ]}>
              <Icon name="plus" size={26} color={theme.primaryText} strokeWidth={2.5} />
            </GlassPressable>
          ) : null}

          {/* Floating iOS Liquid Glass Tab Dock */}
          <AnimatedTabDock activeTab={activeTab} onSelect={setActiveTab} />
        </View>

      {/* Modals */}
      <CaptureSheetModal
        visible={showCapture}
        editingTransaction={editingTx}
        sharedReceipt={sharedReceipt}
        categories={categories}
        people={people}
        onClose={() => {
          setShowCapture(false);
          setEditingTx(null);
          setSharedReceipt(null);
        }}
        onSave={handleSaveTransaction}
        onDismissDraft={async txId => {
          await repo.dismissDraft(txId);
          await rupeeFlowNative.clearDraftNotification(txId);
          await reloadAll();
          showToast('Ignored');
        }}
        onCreatePerson={async (name, rel: RelationshipType) => {
          const created = await repo.createPerson({
            displayName: name,
            relationshipType: rel,
          });
          const ppl = await repo.listPeople(false);
          setPeople(ppl);
          return created;
        }}
        onCheckDuplicateRef={refId => repo.findByExternalReference(refId)}
        onLookupSmartHint={params => repo.getSmartHint(params)}
        onScanReceipt={async () => {
          await rupeeFlowNative.pickReceiptImage();
        }}
        onOpenFriendsRepayment={personId => {
          setActiveTab('friends');
          if (personId) {
            setRepaymentCtx({ personId });
          }
        }}
      />

      <TransactionDetailModal
        visible={Boolean(detailTx)}
        transaction={detailTx}
        linkedReceivables={
          detailTx ? receivables.filter(r => r.transactionId === detailTx.id) : []
        }
        onClose={() => setDetailTx(null)}
        onEdit={tx => {
          setEditingTx(tx);
          setShowCapture(true);
        }}
        onDismissDraft={async txId => {
          await repo.dismissDraft(txId);
          await rupeeFlowNative.clearDraftNotification(txId);
          await reloadAll();
          showToast('Ignored');
        }}
        onDelete={async txId => {
          await repo.deleteTransaction(txId);
          await reloadAll();
          showToast('Deleted');
        }}
        onMarkGotPaid={rec =>
          setRepaymentCtx({
            personId: rec.personId,
            selectedIds: [rec.id],
          })
        }
        onOpenReminder={rec => setReminderTarget(rec)}
      />

      <RepaymentModal
        visible={Boolean(repaymentCtx && repaymentPerson)}
        personName={repaymentPerson?.displayName ?? ''}
        direction="received"
        openReceivables={repaymentOpenRecs}
        initialSelectedIds={repaymentCtx?.selectedIds}
        onClose={() => setRepaymentCtx(null)}
        onSubmit={async params => {
          if (!repaymentCtx) return;
          await repo.recordRepayment({
            personId: repaymentCtx.personId,
            direction: 'received',
            amountPaise: params.amountPaise,
            paymentMethod: params.paymentMethod as PaymentMethod,
            receivedAt: params.receivedAt,
            note: params.note,
            selectedReceivableIds: params.selectedReceivableIds,
          });
          await reloadAll();
          showToast('Marked as paid back');
        }}
      />

      <ReminderModal
        visible={Boolean(reminderTarget)}
        receivable={reminderTarget}
        onClose={() => setReminderTarget(null)}
        onSchedule={async (rec, scheduledAtIso, note) => {
          const rem = await repo.createReminder(rec.id, scheduledAtIso, note);
          await rupeeFlowNative.scheduleReminder({
            reminderId: rem.id,
            receivableId: rec.id,
            title: `Reminder: ${rec.personName}`,
            body: `${formatPaiseToINR(rec.outstandingAmountPaise)} pending for ${rec.purpose ?? 'payment'}.`,
            triggerAtIso: scheduledAtIso,
          });
          await reloadAll();
          showToast('Private reminder scheduled');
        }}
      />

      <SettingsModal
        visible={showSettings}
        settings={settings}
        permissions={permissions}
        detectionStats={detectionStats}
        diagnostics={diagnostics}
        categories={categories}
        reminders={reminders}
        onClose={() => setShowSettings(false)}
        onRefreshPermissions={refreshPermissions}
        onToggleSetting={async (key, value) => {
          await repo.setSetting(key, value);
          await reloadAll();
        }}
        onSimulatePayment={handleSimulate}
        onAddCategory={async (name, icon, color) => {
          await repo.createCategory(name, icon, color);
          await reloadAll();
        }}
        onDeleteCategory={async id => {
          await repo.deleteCategory(id);
          await reloadAll();
        }}
        onSnoozeReminder={async rem => {
          const nextIso = new Date(Date.now() + 86400 * 1000).toISOString();
          await repo.updateReminderStatus(rem.id, 'snoozed', nextIso);
          await rupeeFlowNative.scheduleReminder({
            reminderId: rem.id,
            receivableId: rem.receivableId,
            title: `Reminder: ${rem.personName ?? 'Follow up'}`,
            body: `${formatPaiseToINR(rem.outstandingAmountPaise ?? 0)} pending.`,
            triggerAtIso: nextIso,
          });
          await reloadAll();
          showToast('Snoozed 1 day');
        }}
        onDismissReminder={async rem => {
          await repo.updateReminderStatus(rem.id, 'dismissed');
          await rupeeFlowNative.cancelReminder(rem.id);
          await reloadAll();
          showToast('Reminder done');
        }}
        onExportTransactionsCsv={async () => {
          const csv = buildTransactionsCsv(confirmedTransactions);
          await rupeeFlowNative.shareCsv(`rupeeflow-payments-${monthTag}.csv`, csv);
        }}
        onSaveTransactionsCsv={async () => {
          const csv = buildTransactionsCsv(confirmedTransactions);
          const loc = await rupeeFlowNative.saveCsvToDownloads(
            `rupeeflow-payments-${monthTag}.csv`,
            csv,
          );
          showToast(`Saved to ${loc ?? 'Downloads'}`);
        }}
        onExportReceivablesCsv={async () => {
          const csv = buildReceivablesCsv(receivables, repayments);
          await rupeeFlowNative.shareCsv(`rupeeflow-friends-${monthTag}.csv`, csv);
        }}
        onExportJsonBackup={async () => {
          const json = await repo.exportBackupJson();
          await rupeeFlowNative.shareText('RupeeFlow Backup JSON', json);
        }}
        onLoadDemoData={async () => {
          await seedSampleData(defaultDb);
          await reloadAll();
          showToast('Sample records loaded (if empty)');
        }}
        onWipeAllData={async () => {
          await repo.wipeAllUserData();
          await repo.setSetting('onboarding_completed', '1');
          await reloadAll();
          showToast('All data cleared');
        }}
      />
      </View>
    </GlassBackground>
  );
}

export default function App() {
  const repo = useMemo(() => new RupeeFlowRepository(defaultDb), []);
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isSamsung, setIsSamsung] = useState(false);

  useEffect(() => {
    let mounted = true;
    const startMs = Date.now();
    (async () => {
      try {
        await initializeDatabase(defaultDb);
        const [st, perms, incomingShare] = await Promise.all([
          repo.getSettings(),
          rupeeFlowNative.getPermissionStatus(),
          rupeeFlowNative.isIncomingShare(),
        ]);
        const elapsed = Date.now() - startMs;
        const minSplashMs = incomingShare ? 0 : 1150;
        if (elapsed < minSplashMs) {
          await new Promise<void>(resolve => setTimeout(resolve, minSplashMs - elapsed));
        }
        if (mounted) {
          setSettings(st);
          setIsSamsung(perms.isSamsung);
          setReady(true);
        }
      } catch (e: any) {
        if (mounted) {
          setInitError(e?.message ?? 'Failed to initialize local SQLite database.');
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [repo]);

  return (
    <SafeAreaProvider>
      <ThemeProvider mode={settings.theme}>
        {!ready ? (
          <LoadingScreen error={initError} />
        ) : !settings.onboardingCompleted ? (
          <OnboardingScreen
            isSamsung={isSamsung}
            onComplete={async loadDemo => {
              if (loadDemo) {
                await seedSampleData(defaultDb);
              }
              await repo.setSetting('onboarding_completed', '1');
              const updated = await repo.getSettings();
              setSettings(updated);
            }}
          />
        ) : (
          <RupeeFlowShell
            repo={repo}
            settings={settings}
            onSettingsChanged={setSettings}
          />
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex1: { flex: 1 },
  fab: {
    position: 'absolute',
    right: 18,
    width: 58,
    height: 58,
    borderRadius: 22,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowOpacity: 0.32,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  toast: {
    position: 'absolute',
    left: 18,
    right: 18,
    borderRadius: 18,
    borderWidth: 1.2,
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 4,
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    alignItems: 'center',
  },
  toastText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
