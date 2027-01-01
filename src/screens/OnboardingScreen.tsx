import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassBackground } from '../components/GlassBackground';
import { RupeeFlowLogo } from '../components/RupeeFlowLogo';
import { FadeInUp } from '../components/Motion';
import { Card, PrimaryButton } from '../components/ui';
import { Icon } from '../components/Icon';
import { useTheme } from '../theme/tokens';

export function OnboardingScreen({
  isSamsung,
  onComplete,
}: {
  isSamsung: boolean;
  onComplete: (loadDemoData: boolean) => Promise<void>;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [loadDemo, setLoadDemo] = useState(true);
  const [busy, setBusy] = useState(false);

  return (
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
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <FadeInUp delay={0}>
            <View style={[styles.logoPedestal, { backgroundColor: theme.glassStrong, borderColor: theme.glassBorder }]}>
              <RupeeFlowLogo size={68} />
            </View>
            <Text style={[styles.title, { color: theme.text }]}>RupeeFlow</Text>
          </FadeInUp>
        <Text style={[styles.tagline, { color: theme.primary }]}>
          Never forget money you paid on someone else's behalf.
        </Text>
        <Text style={[styles.intro, { color: theme.textSecondary }]}>
          Record payments you make for yourself, home, family, or a friend — and see weekly,
          monthly, yearly, and all-time spending in one calm app.
        </Text>

        <View style={{ gap: 12, marginTop: 22 }}>
          <Card style={styles.featureCard}>
            <View style={[styles.iconBox, { backgroundColor: theme.positiveBg }]}>
              <Icon name="sparkles" size={18} color={theme.positive} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.featTitle, { color: theme.text }]}>
                Draft-first payment detection
              </Text>
              <Text style={[styles.featSub, { color: theme.textSecondary }]}>
                Reads only GPay/BHIM payment alerts in memory when you grant access. Every payment
                waits as a draft until you confirm.
              </Text>
            </View>
          </Card>

          <Card style={styles.featureCard}>
            <View style={[styles.iconBox, { backgroundColor: theme.infoBg }]}>
              <Icon name="users" size={18} color={theme.info} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.featTitle, { color: theme.text }]}>Simple friend records</Text>
              <Text style={[styles.featSub, { color: theme.textSecondary }]}>
                No complicated splits or merges. Just tap Friend, save the payment, and hit Got Paid
                when they return it.
              </Text>
            </View>
          </Card>

          <Card style={styles.featureCard}>
            <View style={[styles.iconBox, { backgroundColor: theme.warningBg }]}>
              <Icon name="shield" size={18} color={theme.warning} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.featTitle, { color: theme.text }]}>Private & local-first</Text>
              <Text style={[styles.featSub, { color: theme.textSecondary }]}>
                Zero bank credentials, zero UPI PINs, zero SMS permissions, and no raw notification
                text stored. Data lives offline in SQLite on this phone.
              </Text>
            </View>
          </Card>
        </View>

        {isSamsung ? (
          <View style={[styles.samsungNote, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}>
            <Icon name="alert" size={16} color={theme.warning} />
            <Text style={[styles.samsungText, { color: theme.textSecondary }]}>
              Samsung One UI detected: after setup, open Settings → Payment Detection to allow
              Notification Access and set battery usage to Unrestricted.
            </Text>
          </View>
        ) : null}

        <Card style={styles.demoCard}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.featTitle, { color: theme.text }]}>Load sample records</Text>
            <Text style={[styles.featSub, { color: theme.textSecondary }]}>
              Adds a few example payments for friends, home, and yourself so you can explore right away.
            </Text>
          </View>
          <Switch
            value={loadDemo}
            onValueChange={setLoadDemo}
            trackColor={{ true: theme.primaryMid, false: theme.borderStrong }}
          />
        </Card>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(20, insets.bottom + 14) }]}>
        <PrimaryButton
          label={busy ? 'Preparing workspace...' : 'Get started'}
          disabled={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await onComplete(loadDemo);
            } finally {
              setBusy(false);
            }
          }}
        />
      </View>
      </View>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 22, paddingBottom: 28 },
  logoPedestal: {
    width: 86,
    height: 86,
    borderRadius: 26,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  title: {
    fontSize: 32,
    fontWeight: '900',
    marginTop: 18,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  intro: {
    fontSize: 14,
    lineHeight: 21,
    marginTop: 10,
  },
  featureCard: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'flex-start',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  featSub: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 3,
  },
  samsungNote: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginTop: 14,
  },
  samsungText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
  },
  footer: {
    padding: 20,
    paddingTop: 10,
  },
});
