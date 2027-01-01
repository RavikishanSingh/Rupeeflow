import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/tokens';
import { ReceivableStatus, SourceApp } from '../domain/types';
import { formatFullMonthLabel } from '../domain/money';
import { Icon } from './Icon';
import { GlassPressable } from './Motion';

/**
 * Clean iOS Liquid Glass Card.
 * Intentionally avoids Android `elevation` on translucent rgba backgrounds
 * (which causes gray shadow bleed-through), using crisp dual-layer rims and
 * a top specular sheen instead for a bright, authentic frosted look.
 */
export function Card({
  children,
  style,
  strong = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  strong?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.cardOuter,
        {
          borderColor: theme.border,
          backgroundColor: strong ? theme.glassStrong : theme.glassFill,
        },
        style,
      ]}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.cardRim,
          { borderColor: theme.glassBorder },
        ]}
      />
      <View
        pointerEvents="none"
        style={[styles.cardSheen, { backgroundColor: theme.glassSheen }]}
      />
      {children}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  icon,
  variant = 'primary',
  compact = false,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: string;
  variant?: 'primary' | 'soft' | 'danger' | 'outline';
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const bg =
    variant === 'primary'
      ? theme.primary
      : variant === 'soft'
        ? theme.primarySoft
        : variant === 'danger'
          ? theme.dangerBg
          : theme.glassSubtle;
  const textColor =
    variant === 'primary'
      ? theme.primaryText
      : variant === 'soft'
        ? theme.primary
        : variant === 'danger'
          ? theme.danger
          : theme.text;
  const borderColor =
    variant === 'outline'
      ? theme.borderStrong
      : variant === 'primary'
        ? 'rgba(255,255,255,0.22)'
        : variant === 'soft'
          ? theme.primary + '26'
          : variant === 'danger'
            ? theme.danger + '26'
            : theme.border;

  return (
    <GlassPressable
      disabled={disabled}
      onPress={onPress}
      scaleTo={0.96}
      style={[
        styles.btn,
        compact ? styles.btnCompact : styles.btnRegular,
        {
          backgroundColor: bg,
          borderColor,
          opacity: disabled ? 0.48 : 1,
          elevation: variant === 'primary' ? 4 : 0,
          shadowColor: theme.primary,
          shadowOpacity: variant === 'primary' ? 0.28 : 0,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 6 },
        },
        style,
      ]}>
      {variant === 'primary' ? <View pointerEvents="none" style={styles.btnSheen} /> : null}
      {icon ? (
        <Icon
          name={icon}
          size={compact ? 15 : 17}
          color={textColor}
          strokeWidth={2.2}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          compact ? styles.btnTextCompact : styles.btnText,
          { color: textColor },
        ]}>
        {label}
      </Text>
    </GlassPressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
  color,
  icon,
  style,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  color?: string;
  icon?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  const bg = active ? color ?? theme.primary : theme.glassFill;
  const fg = active
    ? theme.mode === 'dark' && !color
      ? theme.primaryText
      : '#FFFFFF'
    : theme.text;
  return (
    <GlassPressable
      onPress={onPress}
      scaleTo={0.93}
      style={[
        styles.chip,
        {
          backgroundColor: bg,
          borderColor: active ? 'rgba(255,255,255,0.28)' : theme.border,
        },
        style,
      ]}>
      {icon ? <Icon name={icon} size={14} color={fg} strokeWidth={2.1} /> : null}
      <Text style={[styles.chipText, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </GlassPressable>
  );
}

export function SourceBadge({ source }: { source: SourceApp }) {
  const theme = useTheme();
  const label =
    source === 'other'
      ? 'UPI'
      : source === 'manual'
        ? 'Manual'
        : source === 'AmazonPay'
          ? 'Amazon Pay'
          : source === 'WhatsApp'
            ? 'WhatsApp'
            : source;
  const bg =
    source === 'GPay' || source === 'Paytm'
      ? theme.infoBg
      : source === 'BHIM' || source === 'AmazonPay'
        ? theme.warningBg
        : source === 'WhatsApp'
          ? theme.positiveBg
          : source === 'PhonePe' || source === 'CRED'
            ? theme.primarySoft
            : theme.glassSubtle;
  const fg =
    source === 'GPay' || source === 'Paytm'
      ? theme.info
      : source === 'BHIM' || source === 'AmazonPay'
        ? theme.warning
        : source === 'WhatsApp'
          ? theme.positive
          : source === 'PhonePe' || source === 'CRED'
            ? theme.primary
            : theme.textSecondary;
  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor: fg + '25' }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function StatusBadge({ status }: { status: ReceivableStatus }) {
  const theme = useTheme();
  const map: Record<ReceivableStatus, { label: string; bg: string; fg: string }> = {
    pending: { label: 'Pending', bg: theme.warningBg, fg: theme.warning },
    partially_repaid: { label: 'Partial', bg: theme.infoBg, fg: theme.info },
    repaid: { label: 'Repaid', bg: theme.positiveBg, fg: theme.positive },
    overdue: { label: 'Overdue', bg: theme.dangerBg, fg: theme.danger },
    disputed: { label: 'Disputed', bg: theme.dangerBg, fg: theme.danger },
    reversed: { label: 'Reversed', bg: theme.glassSubtle, fg: theme.textMuted },
  };
  const info = map[status] ?? map.pending;
  return (
    <View style={[styles.badge, { backgroundColor: info.bg, borderColor: info.fg + '25' }]}>
      <Text style={[styles.badgeText, { color: info.fg }]}>{info.label}</Text>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  icon: string;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.emptyWrap}>
      <View
        style={[
          styles.emptyIconCircle,
          { backgroundColor: theme.primarySoft, borderColor: theme.border },
        ]}>
        <Icon name={icon} size={26} color={theme.primary} strokeWidth={2} />
      </View>
      <Text style={[styles.emptyTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.emptySub, { color: theme.textSecondary }]}>{subtitle}</Text>
      {actionLabel && onAction ? (
        <PrimaryButton
          label={actionLabel}
          onPress={onAction}
          variant="soft"
          style={styles.emptyAction}
        />
      ) : null}
    </View>
  );
}

export function MonthSwitcher({
  monthKey,
  onChange,
}: {
  monthKey: string;
  onChange: (nextMonthKey: string) => void;
}) {
  const theme = useTheme();
  const shift = (delta: number) => {
    const [yStr, mStr] = monthKey.split('-');
    const dt = new Date(Number.parseInt(yStr, 10), Number.parseInt(mStr, 10) - 1 + delta, 1);
    onChange(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
  };
  return (
    <View
      style={[
        styles.monthWrap,
        { backgroundColor: theme.glassFill, borderColor: theme.border },
      ]}>
      <TouchableOpacity onPress={() => shift(-1)} hitSlop={8} style={styles.monthBtn}>
        <Icon name="chevron-left" size={16} color={theme.text} />
      </TouchableOpacity>
      <Text style={[styles.monthText, { color: theme.text }]}>
        {formatFullMonthLabel(monthKey)}
      </Text>
      <TouchableOpacity onPress={() => shift(1)} hitSlop={8} style={styles.monthBtn}>
        <Icon name="chevron-right" size={16} color={theme.text} />
      </TouchableOpacity>
    </View>
  );
}

/**
 * BottomSheetModal reads real safe-area insets from the outer SafeAreaProvider
 * so the sheet top never clips the camera cutout and its footer buttons always
 * sit cleanly above Android's gesture navigation bar.
 */
export function BottomSheetModal({
  visible,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const sheetY = useRef(new Animated.Value(96)).current;

  useEffect(() => {
    if (visible) {
      backdropOpacity.setValue(0);
      sheetY.setValue(96);
      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(sheetY, {
          toValue: 0,
          speed: 14,
          bounciness: 4,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, backdropOpacity, sheetY]);

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: theme.surfaceOverlay, opacity: backdropOpacity },
          ]}>
          <Pressable style={styles.flex1} onPress={onClose} />
        </Animated.View>
        <View
          style={[styles.sheetOuter, { paddingTop: Math.max(24, insets.top + 12) }]}
          pointerEvents="box-none">
          <Animated.View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.sheetBg,
                borderColor: theme.glassBorder,
                paddingLeft: insets.left,
                paddingRight: insets.right,
                transform: [{ translateY: sheetY }],
              },
            ]}>
            <View
              pointerEvents="none"
              style={[styles.sheetTopHighlight, { backgroundColor: theme.glassSheen }]}
            />
            <View style={styles.handleWrap}>
              <View style={[styles.handle, { backgroundColor: theme.borderStrong }]} />
            </View>
            <View style={[styles.sheetHeader, { borderBottomColor: theme.glassBorderInner }]}>
              <View style={styles.flex1}>
                <Text style={[styles.sheetTitle, { color: theme.text }]}>{title}</Text>
                {subtitle ? (
                  <Text style={[styles.sheetSub, { color: theme.textSecondary }]}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              <GlassPressable
                onPress={onClose}
                scaleTo={0.9}
                style={[
                  styles.closeCircle,
                  { backgroundColor: theme.glassStrong, borderColor: theme.border },
                ]}>
                <Icon name="close" size={18} color={theme.text} strokeWidth={2.2} />
              </GlassPressable>
            </View>
            <ScrollView
              contentContainerStyle={[
                styles.sheetBody,
                { paddingBottom: footer ? 24 : Math.max(28, insets.bottom + 20) },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {children}
            </ScrollView>
            {footer ? (
              <View
                style={[
                  styles.sheetFooter,
                  {
                    backgroundColor: theme.glassStrong,
                    borderTopColor: theme.glassBorderInner,
                    paddingBottom: Math.max(16, insets.bottom + 12),
                  },
                ]}>
                {footer}
              </View>
            ) : null}
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  cardOuter: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    overflow: 'hidden',
  },
  cardRim: {
    borderRadius: 21,
    borderWidth: 1,
    opacity: 0.72,
  },
  cardSheen: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    opacity: 0.9,
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  btnRegular: {
    minHeight: 50,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 16,
  },
  btnCompact: {
    minHeight: 38,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 12,
  },
  btnSheen: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.42)',
  },
  btnText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  btnTextCompact: {
    fontSize: 13,
    fontWeight: '700',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
  emptyAction: {
    marginTop: 16,
    paddingHorizontal: 22,
  },
  monthWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  monthBtn: {
    padding: 6,
  },
  monthText: {
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 8,
    minWidth: 116,
    textAlign: 'center',
  },
  sheetOuter: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '100%',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1.2,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  sheetTopHighlight: {
    position: 'absolute',
    top: 0,
    left: 28,
    right: 28,
    height: 1.2,
    opacity: 0.85,
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handle: {
    width: 42,
    height: 4.5,
    borderRadius: 3,
    opacity: 0.65,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sheetSub: {
    fontSize: 12.5,
    marginTop: 2,
  },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBody: {
    padding: 20,
  },
  sheetFooter: {
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
