/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { NativeModules } from 'react-native';

NativeModules.RupeeFlowDb = {
  exec: jest.fn().mockResolvedValue(null),
  run: jest.fn().mockResolvedValue({ rowsAffected: 1, lastInsertRowId: 1 }),
  query: jest.fn().mockResolvedValue([{ key: 'onboarding_completed', value: '0' }]),
  batch: jest.fn().mockResolvedValue(null),
};

NativeModules.RupeeFlowNative = {
  getPermissionStatus: jest.fn().mockResolvedValue({
    notificationListener: false,
    overlay: false,
    postNotifications: false,
    exactAlarms: false,
    batteryOptimizationIgnored: false,
    isSamsung: true,
    androidSdk: 36,
    deviceModel: 'SM-S711B',
    manufacturer: 'samsung',
  }),
  getRecentDetectionStats: jest.fn().mockResolvedValue({
    draft: 0,
    confirmed: 0,
    dismissed: 0,
    duplicate: 0,
  }),
  getRecentDiagnostics: jest.fn().mockResolvedValue([]),
  consumeInitialAction: jest.fn().mockResolvedValue(null),
  consumeInitialSharedReceipt: jest.fn().mockResolvedValue(null),
  addListener: jest.fn(),
  removeListeners: jest.fn(),
};

import App from '../App';

test('renders onboarding cleanly after local DB init', async () => {
  let renderer: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  await ReactTestRenderer.act(async () => {
    await Promise.resolve();
  });
  expect(renderer!.toJSON()).toBeTruthy();
  await ReactTestRenderer.act(async () => {
    renderer!.unmount();
  });
});
