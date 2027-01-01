import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomSheetModal, Card, Chip, PrimaryButton } from './ui';
import { Icon } from './Icon';
import { useTheme } from '../theme/tokens';

type GuideSection = 'all' | 'capture' | 'friends' | 'analysis' | 'shortcuts' | 'privacy';

interface GuideItem {
  id: string;
  section: Exclude<GuideSection, 'all'>;
  step: string;
  icon: string;
  accent: string;
  title: string;
  summary: string;
  bullets: string[];
  tip?: string;
}

const GUIDE_ITEMS: GuideItem[] = [
  {
    id: 'quick-add',
    section: 'capture',
    step: '01',
    icon: 'plus',
    accent: '#144231',
    title: 'Add any payment in 3 seconds',
    summary: 'Record cash, card, or UPI expenses manually whenever you like.',
    bullets: [
      'Tap “Add a payment” on Home (or the floating + button on any other tab).',
      'Type the amount and pick the payment app (GPay, BHIM, PhonePe, Paytm, Amazon, CRED, WhatsApp, Cash, or Card).',
      'Choose who it was for: Myself, Home, Family, or Friend — then tap Save.',
    ],
    tip: 'Don’t worry about splits — just log the payment straight under the person or group it was for.',
  },
  {
    id: 'share-ocr',
    section: 'capture',
    step: '02',
    icon: 'share',
    accent: '#2563EB',
    title: 'Share receipts to auto-fill everything',
    summary: 'Works offline with Google Pay, BHIM, PhonePe, Paytm, Amazon Pay, CRED, and WhatsApp Pay.',
    bullets: [
      'After paying, tap Share receipt (or take a screenshot) and choose “Add to RupeeFlow”.',
      'RupeeFlow reads the screenshot on your phone using offline OCR and fills Amount, Shop/Person, UPI ID, Ref ID, Date, App, Note, and Category.',
      'Forgot to share right away? Open Add payment and tap “Scan receipt” to pick the screenshot from your Gallery.',
    ],
    tip: 'If the receipt shows a new friend’s name, just tap Save — RupeeFlow creates the friend and logs the payment in one tap!',
  },
  {
    id: 'smart-cats',
    section: 'capture',
    step: '03',
    icon: 'sparkles',
    accent: '#7C3AED',
    title: 'Smart auto-categories & duplicate guard',
    summary: 'RupeeFlow gets smarter every time you save a payment.',
    bullets: [
      'Remembers categories by exact UPI ID across apps, by your most common category at each shop, and by friend.',
      'Automatically recognizes 120+ Indian brands (Swiggy, Zomato, Blinkit, DMart, Uber, Jio, Apollo, Rent, etc.) and your custom categories as you type.',
      'Merchant QR codes (paytmqr, bharatpe, etc.) are treated as shops so RupeeFlow won’t ask to add them as friends.',
      'If a shared receipt has a Ref ID already saved, an amber warning pops up so you never log the same payment twice.',
    ],
    tip: 'You stay in control: tapping any category chip manually locks your choice and teaches RupeeFlow for next time.',
  },
  {
    id: 'auto-detect',
    section: 'capture',
    step: '04',
    icon: 'bell',
    accent: '#D97706',
    title: 'Automatic bank & UPI alert drafts',
    summary: 'Catch debit notifications locally without ever granting SMS permission.',
    bullets: [
      'In Settings → Payment Detection, turn on Notification Access and allow Post Notifications.',
      'Keep “Include other bank/UPI notifications” ON — Google Pay often skips notifications, so your bank debit SMS alert (via Google/Samsung Messages) is the most reliable trigger.',
      'On Samsung phones, set Battery to Unrestricted so Android doesn’t stop the listener.',
      'Optionally turn on “Floating overlay popup” if you want a quick card over other apps.',
    ],
    tip: 'Detected alerts wait safely as drafts until you confirm — nothing is added silently.',
  },
  {
    id: 'friends',
    section: 'friends',
    step: '05',
    icon: 'users',
    accent: '#0E6B46',
    title: 'Track friends & collect with 1 tap',
    summary: 'Never forget money you paid on someone else’s behalf.',
    bullets: [
      'Whenever you save a payment under Friend with “They need to pay me back” ON, they appear in the Friends tab.',
      'Tap “Got Paid” to record a full or partial repayment — partial repayments reduce what’s left without erasing history.',
      'Tap “Remind” to schedule a private local notification for yourself, or preview a polite message you can manually share via WhatsApp/SMS.',
    ],
    tip: 'RupeeFlow never messages your friends automatically without your action.',
  },
  {
    id: 'analysis',
    section: 'analysis',
    step: '06',
    icon: 'chart',
    accent: '#0891B2',
    title: 'History search & spending Analysis',
    summary: 'Understand where your money goes across any timeframe.',
    bullets: [
      'Use History to search by friend, shop, note, category, date, or amount — and filter by All, Friends, Home & Family, Myself, Drafts, or app.',
      'Open Analysis to switch between Weekly, Monthly, Yearly, and All Time, with arrows to step back to previous weeks/months/years.',
      'Tap “Export CSV report” in Analysis or Settings to share or save spreadsheets to Downloads/RupeeFlow.',
    ],
  },
  {
    id: 'shortcuts',
    section: 'shortcuts',
    step: '07',
    icon: 'layers',
    accent: '#4F46E5',
    title: 'Home widget, Quick Settings tile & Shortcuts',
    summary: 'Open Add payment or check pending balances without hunting for the app.',
    bullets: [
      'Home Screen Widget: Touch & hold your home screen → Widgets → RupeeFlow to add the live “Friends owe you” card with a 1-tap + button.',
      'Quick Settings Tile: Swipe down twice from the top of your screen → Edit buttons → drag “RupeeFlow” into your quick panel to log payments from anywhere.',
      'App Shortcuts: Press and hold the RupeeFlow icon to jump straight to “Add payment” or “Friends”.',
    ],
  },
  {
    id: 'privacy',
    section: 'privacy',
    step: '08',
    icon: 'shield',
    accent: '#0F766E',
    title: 'Privacy, offline data & backups',
    summary: 'Your financial records stay private on this device.',
    bullets: [
      'All transactions, friends, repayments, and OCR scanning run 100% locally in SQLite on your phone.',
      'Zero bank passwords, zero UPI PINs, zero SMS permission, and no raw receipt images or notification text stored.',
      'Use Settings → Export Full JSON Backup or Save Transactions CSV periodically so you always keep a copy.',
      'Switch between Light and Dark liquid-glass themes anytime under Settings → Appearance.',
    ],
  },
];

const FILTERS: Array<{ key: GuideSection; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'capture', label: 'Capture' },
  { key: 'friends', label: 'Friends' },
  { key: 'analysis', label: 'Analysis' },
  { key: 'shortcuts', label: 'Shortcuts' },
  { key: 'privacy', label: 'Privacy' },
];

export function TutorialModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [section, setSection] = useState<GuideSection>('all');

  const items = useMemo(
    () => (section === 'all' ? GUIDE_ITEMS : GUIDE_ITEMS.filter(i => i.section === section)),
    [section],
  );

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="How to use RupeeFlow"
      subtitle="Step-by-step guide to every feature"
      footer={
        <PrimaryButton
          label="Got it"
          icon="check"
          onPress={onClose}
        />
      }>
      {/* Quick summary strip */}
      <Card style={[styles.introCard, { backgroundColor: theme.primarySoft, borderColor: theme.primary + '30' }]}>
        <View style={styles.introHead}>
          <Icon name="sparkles" size={16} color={theme.primary} />
          <Text style={[styles.introTitle, { color: theme.primary }]}>
            Fastest workflow (3 seconds)
          </Text>
        </View>
        <Text style={[styles.introBody, { color: theme.text }]}>
          Pay in GPay / BHIM / PhonePe / Paytm → tap Share receipt → choose{' '}
          <Text style={styles.bold}>Add to RupeeFlow</Text> → check the auto-filled amount, shop/friend &
          category → tap <Text style={styles.bold}>Save</Text>.
        </Text>
      </Card>

      {/* Section filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filterContent}>
        {FILTERS.map(f => (
          <Chip
            key={f.key}
            label={f.label}
            active={section === f.key}
            onPress={() => setSection(f.key)}
          />
        ))}
      </ScrollView>

      {/* Step-by-step guide cards */}
      <View style={styles.list}>
        {items.map(item => (
          <Card key={item.id} style={styles.guideCard}>
            <View style={styles.cardTop}>
              <View style={[styles.iconBox, { backgroundColor: item.accent + '1E' }]}>
                <Icon name={item.icon} size={18} color={item.accent} strokeWidth={2.2} />
              </View>
              <View style={styles.flex1}>
                <Text style={[styles.stepTag, { color: item.accent }]}>STEP {item.step}</Text>
                <Text style={[styles.cardTitle, { color: theme.text }]}>{item.title}</Text>
              </View>
            </View>

            <Text style={[styles.summary, { color: theme.textSecondary }]}>{item.summary}</Text>

            <View style={styles.bullets}>
              {item.bullets.map((line, idx) => (
                <View key={idx} style={styles.bulletRow}>
                  <View style={[styles.bulletDot, { backgroundColor: item.accent }]} />
                  <Text style={[styles.bulletText, { color: theme.text }]}>{line}</Text>
                </View>
              ))}
            </View>

            {item.tip ? (
              <View style={[styles.tipBox, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
                <Text style={[styles.tipText, { color: theme.textSecondary }]}>
                  <Text style={[styles.bold, { color: theme.primary }]}>Tip: </Text>
                  {item.tip}
                </Text>
              </View>
            ) : null}
          </Card>
        ))}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  bold: { fontWeight: '800' },
  introCard: {
    marginBottom: 14,
    padding: 15,
    gap: 6,
  },
  introHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  introTitle: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  introBody: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  filterBar: {
    marginBottom: 14,
  },
  filterContent: {
    gap: 8,
    paddingVertical: 2,
  },
  list: {
    gap: 12,
  },
  guideCard: {
    gap: 10,
    padding: 16,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTag: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    marginTop: 1,
  },
  summary: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  bullets: {
    gap: 7,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
  },
  bulletText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  tipBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginTop: 2,
  },
  tipText: {
    fontSize: 12,
    lineHeight: 17,
  },
});
