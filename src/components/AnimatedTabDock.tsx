import React, { useEffect, useRef, useState } from 'react';
import { Animated, LayoutChangeEvent, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/tokens';
import { TabKey } from '../domain/types';
import { Icon } from './Icon';

const TABS: Array<{ key: TabKey; label: string; icon: string }> = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'history', label: 'History', icon: 'list' },
  { key: 'friends', label: 'Friends', icon: 'users' },
  { key: 'analysis', label: 'Analysis', icon: 'chart' },
];

/**
 * Floating iOS 26 Liquid Glass tab bar dock with a smooth spring-sliding capsule indicator.
 */
export function AnimatedTabDock({
  activeTab,
  onSelect,
}: {
  activeTab: TabKey;
  onSelect: (tab: TabKey) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [innerWidth, setInnerWidth] = useState(0);
  const slideX = useRef(new Animated.Value(0)).current;
  const activeIdx = Math.max(
    0,
    TABS.findIndex(t => t.key === activeTab),
  );
  const slotWidth = innerWidth > 0 ? innerWidth / TABS.length : 0;

  useEffect(() => {
    if (slotWidth <= 0) {
      return;
    }
    Animated.spring(slideX, {
      toValue: activeIdx * slotWidth,
      speed: 20,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  }, [activeIdx, slotWidth, slideX]);

  const onLayout = (e: LayoutChangeEvent) => {
    setInnerWidth(e.nativeEvent.layout.width);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.dockOuter,
        { bottom: Math.max(12, insets.bottom + 8) },
      ]}>
      <View
        style={[
          styles.dock,
          {
            backgroundColor: theme.tabBar,
            borderColor: theme.tabDockBorder,
            shadowColor: theme.glassShadow,
            shadowOpacity: theme.mode === 'dark' ? 0.55 : 0.16,
          },
        ]}>
        {/* Specular top glass highlight */}
        <View
          pointerEvents="none"
          style={[styles.dockSheen, { backgroundColor: theme.glassSheen }]}
        />

        <View style={styles.track} onLayout={onLayout}>
          {slotWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.slidingPill,
                {
                  width: slotWidth,
                  backgroundColor: theme.tabPillActive,
                  borderColor: theme.glassBorder,
                  transform: [{ translateX: slideX }],
                },
              ]}
            />
          ) : null}

          {TABS.map(tab => {
            const active = tab.key === activeTab;
            return (
              <TouchableOpacity
                key={tab.key}
                activeOpacity={0.78}
                onPress={() => onSelect(tab.key)}
                style={styles.tabItem}>
                <Icon
                  name={tab.icon}
                  size={20}
                  color={active ? theme.primary : theme.textMuted}
                  strokeWidth={active ? 2.4 : 1.85}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    active ? styles.activeText : styles.idleText,
                    { color: active ? theme.primary : theme.textMuted },
                  ]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dockOuter: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  dock: {
    width: '100%',
    borderRadius: 30,
    borderWidth: 1.2,
    paddingHorizontal: 6,
    paddingVertical: 6,
    overflow: 'hidden',
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  dockSheen: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1.2,
    opacity: 0.85,
  },
  track: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  slidingPill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 24,
    borderWidth: 1,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 3,
  },
  tabLabel: {
    fontSize: 11,
  },
  activeText: {
    fontWeight: '800',
  },
  idleText: {
    fontWeight: '600',
  },
});
