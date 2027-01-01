import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Rect, Text as SvgText } from 'react-native-svg';
import { AnalysisTrendPoint, CategorySpend, MonthlyTrendPoint } from '../domain/types';
import { formatPaiseToINR } from '../domain/money';
import { useTheme } from '../theme/tokens';

export function CategoryDonutChart({
  data,
  size = 156,
  strokeWidth = 22,
}: {
  data: CategorySpend[];
  size?: number;
  strokeWidth?: number;
}) {
  const theme = useTheme();
  const total = data.reduce((sum, d) => sum + d.totalSpentPaise, 0);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  let cumulativeOffset = 0;

  return (
    <View style={[styles.donutWrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={theme.surfaceAlt}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {total > 0 &&
          data.slice(0, 6).map(item => {
            const pct = item.totalSpentPaise / total;
            const dash = Math.max(0, pct * circumference - 2);
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += pct * circumference;
            return (
              <Circle
                key={item.categoryId}
                cx={center}
                cy={center}
                r={radius}
                stroke={item.categoryColor}
                strokeWidth={strokeWidth}
                fill="none"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                transform={`rotate(-90 ${center} ${center})`}
              />
            );
          })}
      </Svg>
      <View style={styles.donutCenter}>
        <Text style={[styles.donutCaption, { color: theme.textMuted }]}>Total</Text>
        <Text style={[styles.donutValue, { color: theme.text }]}>
          {formatPaiseToINR(total, { showDecimals: 'never' })}
        </Text>
      </View>
    </View>
  );
}

export function AnalysisTrendBarChart({
  points,
  height = 172,
}: {
  points: AnalysisTrendPoint[];
  height?: number;
}) {
  const theme = useTheme();
  const grow = useRef(new Animated.Value(0.2)).current;
  const keySig = points.map(p => `${p.key}:${p.totalSpentPaise}`).join('|');

  useEffect(() => {
    grow.setValue(0.2);
    Animated.timing(grow, {
      toValue: 1,
      duration: 460,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [keySig, grow]);

  if (points.length === 0) {
    return null;
  }
  const width = 320;
  const chartHeight = height - 30;
  const maxVal = Math.max(100, ...points.map(p => p.totalSpentPaise));
  const barSlot = width / Math.max(1, points.length);
  const barWidth = Math.min(30, Math.max(12, barSlot * 0.56));

  return (
    <View style={styles.barWrap}>
      <Animated.View style={{ opacity: grow, transform: [{ scaleY: grow }] }}>
        <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
          {points.map((p, idx) => {
            const x = idx * barSlot + (barSlot - barWidth) / 2;
            const totalH =
              p.totalSpentPaise > 0
                ? Math.max(6, (p.totalSpentPaise / maxVal) * (chartHeight - 16))
                : 3;
            const friendH =
              p.totalSpentPaise > 0
                ? (p.friendSharePaise / maxVal) * (chartHeight - 16)
                : 0;
            const personalH = Math.max(0, totalH - friendH);
            const yPersonal = chartHeight - personalH;
            const yFriend = yPersonal - friendH;

            return (
              <React.Fragment key={p.key}>
                <Rect
                  x={x}
                  y={yPersonal}
                  width={barWidth}
                  height={personalH}
                  rx={Math.min(5, barWidth / 3)}
                  fill={p.totalSpentPaise > 0 ? theme.primary : theme.surfaceAlt}
                />
                {friendH > 0 ? (
                  <Rect
                    x={x}
                    y={yFriend}
                    width={barWidth}
                    height={friendH}
                    rx={Math.min(5, barWidth / 3)}
                    fill="#67B28E"
                  />
                ) : null}
                <SvgText
                  x={x + barWidth / 2}
                  y={height - 8}
                  fontSize={points.length > 8 ? 10 : 11}
                  fill={theme.textMuted}
                  textAnchor="middle">
                  {p.label}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </Animated.View>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.primary }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>Me & Home</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#67B28E' }]} />
          <Text style={[styles.legendText, { color: theme.textSecondary }]}>For Friends</Text>
        </View>
      </View>
    </View>
  );
}

export function MonthlyTrendBarChart({
  points,
  height = 164,
}: {
  points: MonthlyTrendPoint[];
  height?: number;
}) {
  return (
    <AnalysisTrendBarChart
      height={height}
      points={points.map(p => ({
        key: p.monthKey,
        label: p.label,
        totalSpentPaise: p.totalSpentPaise,
        personalSharePaise: p.personalSharePaise,
        friendSharePaise: p.sharedSharePaise,
      }))}
    />
  );
}

const styles = StyleSheet.create({
  donutWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCaption: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  donutValue: {
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  barWrap: {
    width: '100%',
  },
  legendRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 6,
    justifyContent: 'center',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '500',
  },
});
