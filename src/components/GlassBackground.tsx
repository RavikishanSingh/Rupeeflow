import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '../theme/tokens';

/**
 * Calm iOS-style ambient mesh gradient backdrop with gently drifting soft aurora orbs.
 * Gives every frosted glass card real depth and optical translucency.
 */
export function GlassBackground({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const driftA = useRef(new Animated.Value(0)).current;
  const driftB = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loopA = Animated.loop(
      Animated.sequence([
        Animated.timing(driftA, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(driftA, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    const loopB = Animated.loop(
      Animated.sequence([
        Animated.timing(driftB, {
          toValue: 1,
          duration: 12000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(driftB, {
          toValue: 0,
          duration: 12000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loopA.start();
    loopB.start();
    return () => {
      loopA.stop();
      loopB.stop();
    };
  }, [driftA, driftB]);

  const txA = driftA.interpolate({ inputRange: [0, 1], outputRange: [-18, 22] });
  const tyA = driftA.interpolate({ inputRange: [0, 1], outputRange: [0, 26] });
  const txB = driftB.interpolate({ inputRange: [0, 1], outputRange: [20, -24] });
  const tyB = driftB.interpolate({ inputRange: [0, 1], outputRange: [12, -20] });

  return (
    <View style={[styles.container, { backgroundColor: theme.bgBase }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="rfBase" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor={theme.bgBase} stopOpacity="1" />
              <Stop offset="55%" stopColor={theme.mode === 'dark' ? '#0B1A14' : '#F4F8F5'} stopOpacity="1" />
              <Stop offset="100%" stopColor={theme.mode === 'dark' ? '#081310' : '#EBF2EE'} stopOpacity="1" />
            </LinearGradient>
            <RadialGradient id="rfStaticWash" cx="50%" cy="85%" rx="70%" ry="45%">
              <Stop offset="0%" stopColor={theme.orbD} stopOpacity={theme.mode === 'dark' ? '0.45' : '0.42'} />
              <Stop offset="100%" stopColor={theme.orbD} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100" height="100" fill="url(#rfBase)" />
          <Rect x="0" y="0" width="100" height="100" fill="url(#rfStaticWash)" />
        </Svg>

        {/* Drifting top-left emerald orb */}
        <Animated.View
          style={[
            styles.orb,
            styles.orbTopLeft,
            { transform: [{ translateX: txA }, { translateY: tyA }] },
          ]}>
          <Svg width={340} height={340} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="orbGradA" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0%" stopColor={theme.orbA} stopOpacity={theme.mode === 'dark' ? '0.58' : '0.52'} />
                <Stop offset="100%" stopColor={theme.orbA} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#orbGradA)" />
          </Svg>
        </Animated.View>

        {/* Drifting top-right sky/mint orb */}
        <Animated.View
          style={[
            styles.orb,
            styles.orbTopRight,
            { transform: [{ translateX: txB }, { translateY: tyA }] },
          ]}>
          <Svg width={300} height={300} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="orbGradB" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0%" stopColor={theme.orbB} stopOpacity={theme.mode === 'dark' ? '0.46' : '0.48'} />
                <Stop offset="100%" stopColor={theme.orbB} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#orbGradB)" />
          </Svg>
        </Animated.View>

        {/* Drifting bottom-left warm accent orb */}
        <Animated.View
          style={[
            styles.orb,
            styles.orbBottom,
            { transform: [{ translateX: txB }, { translateY: tyB }] },
          ]}>
          <Svg width={320} height={320} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id="orbGradC" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0%" stopColor={theme.orbC} stopOpacity={theme.mode === 'dark' ? '0.26' : '0.36'} />
                <Stop offset="100%" stopColor={theme.orbC} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="100" fill="url(#orbGradC)" />
          </Svg>
        </Animated.View>
      </View>

      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  content: { flex: 1 },
  orb: {
    position: 'absolute',
  },
  orbTopLeft: {
    top: -110,
    left: -95,
  },
  orbTopRight: {
    top: 40,
    right: -120,
  },
  orbBottom: {
    bottom: 20,
    left: -80,
  },
});
