import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StatusBar, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassBackground } from '../components/GlassBackground';
import { RupeeFlowLogo } from '../components/RupeeFlowLogo';
import { useTheme } from '../theme/tokens';

/**
 * Animated iOS glass splash / loading screen shown cleanly during startup.
 */
export function LoadingScreen({
  error,
}: {
  error?: string | null;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const logoScale = useRef(new Animated.Value(0.68)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textY = useRef(new Animated.Value(18)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const ringA = useRef(new Animated.Value(0)).current;
  const ringB = useRef(new Animated.Value(0)).current;
  const floatY = useRef(new Animated.Value(0)).current;
  const shimmerX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          speed: 10,
          bounciness: 10,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.spring(textY, {
          toValue: 0,
          speed: 14,
          bounciness: 6,
          useNativeDriver: true,
        }),
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 380,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    const makeRingLoop = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, {
            toValue: 1,
            duration: 2100,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ]),
      );

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: -7,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatY, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const shimmerLoop = Animated.loop(
      Animated.timing(shimmerX, {
        toValue: 1,
        duration: 1350,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    );

    const lA = makeRingLoop(ringA, 0);
    const lB = makeRingLoop(ringB, 900);
    lA.start();
    lB.start();
    floatLoop.start();
    shimmerLoop.start();
    return () => {
      lA.stop();
      lB.stop();
      floatLoop.stop();
      shimmerLoop.stop();
    };
  }, [logoScale, logoOpacity, textY, textOpacity, ringA, ringB, floatY, shimmerX]);

  const barTx = shimmerX.interpolate({
    inputRange: [0, 1],
    outputRange: [-110, 150],
  });

  return (
    <GlassBackground>
      <StatusBar barStyle={theme.mode === 'dark' ? 'light-content' : 'dark-content'} />
      <View
        style={[
          styles.root,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            paddingLeft: Math.max(28, insets.left + 16),
            paddingRight: Math.max(28, insets.right + 16),
          },
        ]}>
        <View style={styles.logoStage}>
          {/* Expanding frosted pulse rings */}
          <Animated.View
            style={[
              styles.ring,
              {
                borderColor: theme.primary,
                opacity: ringA.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }),
                transform: [
                  { scale: ringA.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.9] }) },
                ],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.ring,
              {
                borderColor: theme.primaryMid,
                opacity: ringB.interpolate({ inputRange: [0, 1], outputRange: [0.28, 0] }),
                transform: [
                  { scale: ringB.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.9] }) },
                ],
              },
            ]}
          />

          {/* Floating glass pedestal + emblem */}
          <Animated.View
            style={[
              styles.glassPedestal,
              {
                backgroundColor: theme.glassStrong,
                borderColor: theme.glassBorder,
                shadowColor: theme.primary,
                opacity: logoOpacity,
                transform: [{ scale: logoScale }, { translateY: floatY }],
              },
            ]}>
            <RupeeFlowLogo size={88} />
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.wordmarkWrap,
            { opacity: textOpacity, transform: [{ translateY: textY }] },
          ]}>
          <Text style={[styles.brand, { color: theme.text }]}>RupeeFlow</Text>
          <Text style={[styles.tagline, { color: theme.textSecondary }]}>
            {error ? 'Could not start ledger' : 'Your money, accounted for'}
          </Text>

          {error ? (
            <Text style={[styles.errorText, { color: theme.danger }]}>{error}</Text>
          ) : (
            <View
              style={[
                styles.progressTrack,
                { backgroundColor: theme.glassFill, borderColor: theme.glassBorder },
              ]}>
              <Animated.View
                style={[
                  styles.progressBar,
                  {
                    backgroundColor: theme.primary,
                    transform: [{ translateX: barTx }],
                  },
                ]}
              />
            </View>
          )}
        </Animated.View>

        <Animated.View
          style={[
            styles.creditFooter,
            { opacity: textOpacity, bottom: Math.max(24, insets.bottom + 16) },
          ]}>
          <Text style={[styles.creditText, { color: theme.textMuted }]}>
            Built by{' '}
            <Text style={[styles.creditName, { color: theme.textSecondary }]}>
              Ravikishan Singh
            </Text>
          </Text>
        </Animated.View>
      </View>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  logoStage: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  ring: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 36,
    borderWidth: 2,
  },
  glassPedestal: {
    padding: 12,
    borderRadius: 34,
    borderWidth: 1.5,
    shadowOpacity: 0.25,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
  wordmarkWrap: {
    alignItems: 'center',
  },
  brand: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: -0.8,
  },
  tagline: {
    fontSize: 14.5,
    fontWeight: '600',
    marginTop: 6,
  },
  errorText: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 14,
  },
  progressTrack: {
    width: 144,
    height: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginTop: 28,
  },
  progressBar: {
    width: 58,
    height: 5,
    borderRadius: 999,
  },
  creditFooter: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  creditText: {
    fontSize: 12,
    fontWeight: '500',
  },
  creditName: {
    fontWeight: '700',
  },
});
