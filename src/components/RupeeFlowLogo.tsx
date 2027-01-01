import React from 'react';
import { Image, StyleSheet } from 'react-native';

const LOGO_ASSET = require('../assets/rupeeflow_logo.png');

/**
 * Crisp Liquid Glass RupeeFlow emblem shared with the native Android launcher icon.
 */
export function RupeeFlowLogo({ size = 84 }: { size?: number }) {
  return (
    <Image
      source={LOGO_ASSET}
      resizeMode="cover"
      style={[
        styles.img,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.23),
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  img: {
    overflow: 'hidden',
  },
});
