import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';

const OUTER_LAYOUT_KEYS = new Set<string>([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginHorizontal',
  'marginVertical',
  'width',
  'minWidth',
  'maxWidth',
]);

/**
 * Staggered iOS-style spring arrival for cards & sections.
 * Uses native driver so scroll & transition stay silky 60fps.
 */
export function FadeInUp({
  children,
  delay = 0,
  offsetY = 16,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  offsetY?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 340,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        delay,
        speed: 15,
        bounciness: 5,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

/**
 * Tactile iOS spring-scale pressable.
 * Correctly lifts flex/margin/position keys onto the outer Pressable so buttons
 * and cards inside flex rows always size cleanly and evenly.
 */
export function GlassPressable({
  children,
  onPress,
  disabled,
  scaleTo = 0.968,
  style,
  hitSlop,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  scaleTo?: number;
  style?: StyleProp<ViewStyle>;
  hitSlop?: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const flat = StyleSheet.flatten(style) ?? {};
  const outerStyle: Record<string, unknown> = {};
  const innerStyle: Record<string, unknown> = {};

  for (const key of Object.keys(flat)) {
    const value = (flat as Record<string, unknown>)[key];
    if (OUTER_LAYOUT_KEYS.has(key)) {
      outerStyle[key] = value;
    } else {
      innerStyle[key] = value;
    }
  }
  // If outer has explicit width (e.g. FAB), inner should fill it seamlessly
  if (outerStyle.width !== undefined) {
    innerStyle.width = '100%';
  }

  const animateTo = (toValue: number) => {
    Animated.spring(scale, {
      toValue,
      speed: 30,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={onPress}
      onPressIn={() => animateTo(scaleTo)}
      onPressOut={() => animateTo(1)}
      style={outerStyle as ViewStyle}>
      <Animated.View style={[innerStyle as ViewStyle, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Smooth pulsing indicator dot for pending detected payments.
 */
export function PulseDot({ color, size = 8 }: { color: string; size?: number }) {
  const pulse = useRef(new Animated.Value(0.65)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.5,
          duration: 850,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: pulse,
        transform: [
          {
            scale: pulse.interpolate({
              inputRange: [0.5, 1],
              outputRange: [0.85, 1.2],
            }),
          },
        ],
      }}
    />
  );
}
