import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassBackground } from '../components/GlassBackground';
import { GlassPressable } from '../components/Motion';
import { Card, Chip, PrimaryButton } from '../components/ui';
import { TutorialModal } from '../components/TutorialModal';
import { Icon } from '../components/Icon';
import { useTheme } from '../theme/tokens';
import {
  AppSettings,
  Category,
  PermissionStatus,
  Reminder,
} from '../domain/types';
import { DetectionStats, DiagnosticAlert, rupeeFlowNative } from '../native/rupeeFlowNative';
import { formatDateTime, formatPaiseToINR } from '../domain/money';

export function SettingsModal({
  visible,
  settings,
  permissions,
  detectionStats,
  diagnostics,
  categories,
  reminders,
  onClose,
  onRefreshPermissions,
  onToggleSetting,
  onSimulatePayment,
  onAddCategory,
  onDeleteCategory,
  onSnoozeReminder,
  onDismissReminder,
  onExportTransactionsCsv,
  onSaveTransactionsCsv,
  onExportReceivablesCsv,
  onExportJsonBackup,
  onLoadDemoData,
  onWipeAllData,
}: {
  visible: boolean;
  settings: AppSettings;
  permissions: PermissionStatus;
  detectionStats: DetectionStats;
  diagnostics: DiagnosticAlert[];
  categories: Category[];
  reminders: Reminder[];
  onClose: () => void;
  onRefreshPermissions: () => Promise<void>;
  onToggleSetting: (key: string, value: string) => Promise<void>;
  onSimulatePayment: (kind: 'gpay' | 'bhim' | 'bank_sms' | 'dup' | 'credit') => Promise<void>;
  onAddCategory: (name: string, icon: string, color: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onSnoozeReminder: (rem: Reminder) => Promise<void>;
  onDismissReminder: (rem: Reminder) => Promise<void>;
  onExportTransactionsCsv: () => Promise<void>;
  onSaveTransactionsCsv: () => Promise<void>;
  onExportReceivablesCsv: () => Promise<void>;
  onExportJsonBackup: () => Promise<void>;
  onLoadDemoData: () => Promise<void>;
  onWipeAllData: () => Promise<void>;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [newCatName, setNewCatName] = useState('');
  const [showCats, setShowCats] = useState(false);
  const [showReminders, setShowReminders] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);

  const permRow = (
    title: string,
    desc: string,
    granted: boolean,
    actionLabel: string,
    onAction: () => void,
  ) => (
    <View style={[styles.permRow, { borderTopColor: theme.border }]}>
      <View style={{ flex: 1 }}>
        <View style={styles.permHead}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: granted ? theme.positive : theme.warning },
            ]}
          />
          <Text style={[styles.rowTitle, { color: theme.text }]}>{title}</Text>
        </View>
        <Text style={[styles.rowSub, { color: theme.textMuted }]}>{desc}</Text>
      </View>
      <GlassPressable
        onPress={onAction}
        scaleTo={0.94}
        style={[
          styles.permBtn,
          {
            backgroundColor: granted ? theme.positiveBg : theme.primarySoft,
            borderColor: (granted ? theme.positive : theme.primary) + '2E',
          },
        ]}>
        <Text
          style={[
            styles.permBtnText,
            { color: granted ? theme.positive : theme.primary },
          ]}>
          {granted ? 'Active' : actionLabel}
        </Text>
      </GlassPressable>
    </View>
  );

  return (
    <Modal
      visible={visible}
      statusBarTranslucent
      animationType="slide"
      onRequestClose={onClose}>
      <GlassBackground>
        <View
          style={[
            styles.root,
            {
              paddingTop: insets.top,
              paddingLeft: insets.left,
              paddingRight: insets.right,
            },
          ]}>
        <View style={[styles.header, { borderBottomColor: theme.glassBorderInner }]}>
          <GlassPressable
            onPress={onClose}
            scaleTo={0.9}
            style={[
              styles.headerBtn,
              { backgroundColor: theme.glassStrong, borderColor: theme.glassBorder },
            ]}>
            <Icon name="chevron-left" size={20} color={theme.text} />
          </GlassPressable>
          <Text style={[styles.title, { color: theme.text }]}>Settings & Detection</Text>
          <GlassPressable
            onPress={onRefreshPermissions}
            scaleTo={0.9}
            hitSlop={8}
            style={[
              styles.headerBtn,
              { backgroundColor: theme.glassStrong, borderColor: theme.glassBorder },
            ]}>
            <Icon name="refresh" size={18} color={theme.primary} />
          </GlassPressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: Math.max(36, insets.bottom + 24) },
          ]}
          showsVerticalScrollIndicator={false}>
          {/* Tutorial / How to Use card */}
          <GlassPressable
            scaleTo={0.975}
            onPress={() => setShowTutorial(true)}
            style={styles.tutorialBannerWrap}>
            <Card
              style={[
                styles.tutorialBanner,
                { backgroundColor: theme.primarySoft, borderColor: theme.primary + '36' },
              ]}>
              <View style={[styles.tutorialIconBox, { backgroundColor: theme.primary }]}>
                <Icon name="book" size={19} color={theme.primaryText} strokeWidth={2.2} />
              </View>
              <View style={styles.flex1}>
                <Text style={[styles.rowTitle, { color: theme.text }]}>
                  How to use RupeeFlow
                </Text>
                <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
                  Step-by-step guide: Share OCR, auto-categories, widget & more
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color={theme.primary} />
            </Card>
          </GlassPressable>

          {/* Payment Detection Controls */}
          <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
            GPay & BHIM Payment Detection
          </Text>
          <Card style={{ paddingVertical: 6, marginBottom: 14 }}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.text }]}>Enable detection</Text>
                <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                  Creates a draft prompt after GPay/BHIM payment alerts
                </Text>
              </View>
              <Switch
                value={settings.detectionEnabled}
                onValueChange={v => onToggleSetting('detection_enabled', v ? '1' : '0')}
                trackColor={{ true: theme.primaryMid, false: theme.borderStrong }}
              />
            </View>
            <View style={[styles.switchRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.text }]}>
                  Floating overlay popup (optional)
                </Text>
                <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                  Shows a compact card over GPay/BHIM; falls back to heads-up notification
                </Text>
              </View>
              <Switch
                value={settings.overlayEnabled}
                onValueChange={v => onToggleSetting('overlay_enabled', v ? '1' : '0')}
                trackColor={{ true: theme.primaryMid, false: theme.borderStrong }}
              />
            </View>
            <View style={[styles.switchRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: theme.text }]}>
                  Include other bank/UPI notifications
                </Text>
                <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                  Helpful if GPay/BHIM hides notifications on your phone
                </Text>
              </View>
              <Switch
                value={settings.bankAlertsEnabled}
                onValueChange={v => onToggleSetting('bank_alerts_enabled', v ? '1' : '0')}
                trackColor={{ true: theme.primaryMid, false: theme.borderStrong }}
              />
            </View>

            {permRow(
              'Notification access',
              'Required to detect GPay & BHIM payment alerts locally',
              permissions.notificationListener,
              'Enable',
              () => {
                rupeeFlowNative.openNotificationListenerSettings();
              },
            )}
            {permRow(
              'Post notifications',
              'Required on Android 13+ for capture prompts & reminders',
              permissions.postNotifications,
              'Allow',
              async () => {
                await rupeeFlowNative.requestPostNotifications();
                setTimeout(onRefreshPermissions, 800);
              },
            )}
            {permRow(
              'Display over other apps',
              'Needed only if Floating overlay popup is turned on',
              permissions.overlay,
              'Grant',
              () => {
                rupeeFlowNative.openOverlaySettings();
              },
            )}
            {permRow(
              'Battery unrestricted',
              'Prevents Android / Samsung from killing the listener',
              permissions.batteryOptimizationIgnored,
              'Fix',
              () => {
                rupeeFlowNative.requestIgnoreBatteryOptimizations();
              },
            )}
          </Card>

          {/* Samsung One UI Helper */}
          <Card style={[styles.samsungCard, { backgroundColor: theme.surfaceAlt }]}>
            <View style={styles.permHead}>
              <Icon name="alert" size={16} color={theme.warning} />
              <Text style={[styles.rowTitle, { color: theme.text }]}>
                Why didn’t Google Pay trigger a popup?
              </Text>
            </View>
            <Text style={[styles.rowSub, { color: theme.textSecondary, marginTop: 6, lineHeight: 19 }]}>
              On Android, Google Pay often shows the payment tick inside the app without posting a
              status-bar notification. Keep “Include other bank/UPI notifications” ON so RupeeFlow
              catches your bank debit SMS automatically (via Google Messages / Samsung Messages).{'\n'}
              • Listener status: {permissions.listenerConnected ? 'Connected' : 'Toggle Notification Access off & on'}
            </Text>
            <View style={[styles.wrapRow, { marginTop: 10 }]}>
              <Chip
                label="Check GPay Notifs"
                onPress={() =>
                  rupeeFlowNative.openTargetAppNotificationSettings('com.google.android.apps.nbu.paisa.user')
                }
              />
              <Chip
                label="Enable BHIM Notifs"
                onPress={() =>
                  rupeeFlowNative.openTargetAppNotificationSettings('in.org.npci.upiapp')
                }
              />
            </View>
            <PrimaryButton
              label="Open App Info"
              variant="outline"
              onPress={() => rupeeFlowNative.openAppDetailsSettings()}
              style={{ marginTop: 10 }}
            />
          </Card>

          {/* Phase 0 Test Simulator */}
          <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
            Test Payment Detector (No Real Spend)
          </Text>
          <Card style={{ marginBottom: 14, gap: 10 }}>
            <Text style={[styles.rowSub, { color: theme.textSecondary }]}>
              Runs the real Kotlin parser, SHA-256 deduplication, SQLite draft creator, heads-up
              notification, and optional overlay popup.
            </Text>
            <View style={styles.simStats}>
              <Text style={[styles.simStatText, { color: theme.textMuted }]}>
                Drafts: {detectionStats.draft} • Confirmed: {detectionStats.confirmed} • Dismissed:{' '}
                {detectionStats.dismissed}
              </Text>
            </View>
            <View style={styles.wrapRow}>
              <Chip label="Simulate GPay ₹500" onPress={() => onSimulatePayment('gpay')} />
              <Chip label="Simulate Bank SMS ₹250" onPress={() => onSimulatePayment('bank_sms')} />
              <Chip label="Simulate BHIM ₹420" onPress={() => onSimulatePayment('bhim')} />
              <Chip label="Test duplicate dedup" onPress={() => onSimulatePayment('dup')} />
              <Chip label="Simulate received ₹500" onPress={() => onSimulatePayment('credit')} />
            </View>
            {diagnostics.length > 0 ? (
              <View style={{ marginTop: 6, gap: 4 }}>
                <Text style={[styles.simStatText, { color: theme.textSecondary }]}>
                  Recent alerts seen (metadata only):
                </Text>
                {diagnostics.slice(0, 5).map((d, idx) => (
                  <Text key={`${d.atMs}-${idx}`} style={[styles.rowSub, { color: theme.textMuted }]}>
                    • {d.sourceLabel} — {d.outcome}
                    {d.amountPaise ? ` (${formatPaiseToINR(d.amountPaise)})` : ''}
                  </Text>
                ))}
              </View>
            ) : null}
          </Card>

          {/* Appearance */}
          <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>Appearance</Text>
          <Card style={{ marginBottom: 14 }}>
            <View style={styles.switchRow}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon
                  name={settings.theme === 'dark' ? 'moon' : 'sun'}
                  size={18}
                  color={theme.primary}
                />
                <Text style={[styles.rowTitle, { color: theme.text }]}>Dark theme</Text>
              </View>
              <Switch
                value={settings.theme === 'dark'}
                onValueChange={v => onToggleSetting('theme', v ? 'dark' : 'light')}
                trackColor={{ true: theme.primaryMid, false: theme.borderStrong }}
              />
            </View>
          </Card>

          {/* Categories & Reminders */}
          <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>Organization</Text>
          <Card style={{ marginBottom: 14, gap: 8 }}>
            <TouchableOpacity onPress={() => setShowCats(v => !v)} style={styles.expandHead}>
              <Text style={[styles.rowTitle, { color: theme.text }]}>
                Categories ({categories.length})
              </Text>
              <Icon name="chevron-right" size={18} color={theme.textMuted} />
            </TouchableOpacity>
            {showCats ? (
              <View style={{ gap: 8, paddingTop: 6 }}>
                <View style={styles.wrapRow}>
                  {categories.map(c => (
                    <View
                      key={c.id}
                      style={[
                        styles.catPill,
                        { backgroundColor: theme.surfaceAlt, borderColor: theme.border },
                      ]}>
                      <Icon name={c.icon} size={13} color={c.color} />
                      <Text style={[styles.catPillText, { color: theme.text }]}>{c.name}</Text>
                      {!c.isDefault ? (
                        <TouchableOpacity onPress={() => onDeleteCategory(c.id)}>
                          <Icon name="close" size={13} color={theme.danger} />
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ))}
                </View>
                <View style={styles.addCatRow}>
                  <TextInput
                    value={newCatName}
                    onChangeText={setNewCatName}
                    placeholder="New custom category"
                    placeholderTextColor={theme.textMuted}
                    style={[
                      styles.catInput,
                      { backgroundColor: theme.canvas, borderColor: theme.border, color: theme.text },
                    ]}
                  />
                  <PrimaryButton
                    label="Add"
                    variant="soft"
                    disabled={!newCatName.trim()}
                    onPress={async () => {
                      await onAddCategory(newCatName.trim(), 'tag', '#0F766E');
                      setNewCatName('');
                    }}
                  />
                </View>
              </View>
            ) : null}

            <TouchableOpacity
              onPress={() => setShowReminders(v => !v)}
              style={[styles.expandHead, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.border, paddingTop: 10 }]}>
              <Text style={[styles.rowTitle, { color: theme.text }]}>
                Reminders ({reminders.filter(r => r.status === 'scheduled' || r.status === 'snoozed').length} active)
              </Text>
              <Icon name="chevron-right" size={18} color={theme.textMuted} />
            </TouchableOpacity>
            {showReminders ? (
              <View style={{ gap: 8, paddingTop: 6 }}>
                {reminders.length === 0 ? (
                  <Text style={[styles.rowSub, { color: theme.textMuted }]}>No reminders scheduled.</Text>
                ) : (
                  reminders.map(rem => (
                    <View
                      key={rem.id}
                      style={[styles.remBox, { backgroundColor: theme.canvas, borderColor: theme.border }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.rowTitle, { color: theme.text, fontSize: 13 }]}>
                          {rem.personName} • {formatPaiseToINR(rem.outstandingAmountPaise ?? 0)}
                        </Text>
                        <Text style={[styles.rowSub, { color: theme.textMuted }]}>
                          {formatDateTime(rem.scheduledAt)} • {rem.status}
                        </Text>
                      </View>
                      {rem.status === 'scheduled' || rem.status === 'snoozed' ? (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <Chip label="+1d" onPress={() => onSnoozeReminder(rem)} />
                          <Chip label="Done" onPress={() => onDismissReminder(rem)} />
                        </View>
                      ) : null}
                    </View>
                  ))
                )}
              </View>
            ) : null}
          </Card>

          {/* Export & Backup */}
          <Text style={[styles.groupTitle, { color: theme.textSecondary }]}>
            Data, Export & Privacy
          </Text>
          <Card style={{ gap: 10, marginBottom: 14 }}>
            <PrimaryButton label="Share Transactions CSV" icon="share" variant="soft" onPress={onExportTransactionsCsv} />
            <PrimaryButton label="Save Transactions CSV to Downloads" icon="download" variant="outline" onPress={onSaveTransactionsCsv} />
            <PrimaryButton label="Share Friends & Repayments CSV" icon="share" variant="outline" onPress={onExportReceivablesCsv} />
            <PrimaryButton label="Export Full JSON Backup" icon="download" variant="outline" onPress={onExportJsonBackup} />
            <PrimaryButton label="Load Sample Demo Data" variant="outline" onPress={onLoadDemoData} />
            <PrimaryButton
              label="Delete All Local Data"
              variant="danger"
              icon="trash"
              onPress={() =>
                Alert.alert(
                  'Delete all RupeeFlow data?',
                  'This permanently clears all transactions, people, receivables, repayments, and reminders on this device.',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete everything', style: 'destructive', onPress: onWipeAllData },
                  ],
                )
              }
            />
          </Card>

          <Text style={[styles.privacyFooter, { color: theme.textMuted }]}>
            RupeeFlow v1.0 • Local-first SQLite storage • No bank passwords, UPI PINs, or SMS
            permissions requested.
          </Text>

          <GlassPressable
            scaleTo={0.97}
            onPress={() => {
              Linking.openURL('https://portfolio-ravik.netlify.app/').catch(() => {});
            }}
            style={styles.creditWrap}>
            <Card style={styles.creditCard}>
              <View style={[styles.creditBadge, { backgroundColor: theme.primarySoft }]}>
                <Text style={[styles.creditBadgeText, { color: theme.primary }]}>RS</Text>
              </View>
              <View style={styles.flex1}>
                <Text style={[styles.creditTitle, { color: theme.text }]}>
                  Built by Ravikishan Singh
                </Text>
                <Text style={[styles.creditSub, { color: theme.primary }]}>
                  portfolio-ravik.netlify.app
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color={theme.primary} />
            </Card>
          </GlassPressable>
        </ScrollView>
      </View>
      </GlassBackground>
      <TutorialModal visible={showTutorial} onClose={() => setShowTutorial(false)} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex1: { flex: 1 },
  tutorialBannerWrap: {
    marginBottom: 16,
  },
  tutorialBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  tutorialIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  scroll: {
    padding: 18,
  },
  groupTitle: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
    marginTop: 4,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  permHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  permBtn: {
    minHeight: 34,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  samsungCard: {
    marginBottom: 16,
  },
  simStats: {
    paddingVertical: 2,
  },
  simStatText: {
    fontSize: 12,
    fontWeight: '600',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  expandHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  catPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  addCatRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  catInput: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
  },
  remBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  privacyFooter: {
    textAlign: 'center',
    fontSize: 11.5,
    lineHeight: 17,
    marginTop: 8,
    marginBottom: 12,
  },
  creditWrap: {
    marginBottom: 22,
  },
  creditCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  creditBadge: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  creditBadgeText: {
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  creditTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  creditSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
});
