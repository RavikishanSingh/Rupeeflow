import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import { NativeInitialAction, PermissionStatus, SourceApp } from '../domain/types';

export interface DetectionStats {
  draft: number;
  confirmed: number;
  dismissed: number;
  duplicate: number;
}

export interface DiagnosticAlert {
  packageName: string;
  sourceLabel: string;
  outcome: string;
  amountPaise: number | null;
  atMs: number;
}

export interface SimulationResult {
  parsed: boolean;
  created: boolean;
  sourceApp?: string;
  direction?: 'expense' | 'income';
  amountPaise?: number;
  merchant?: string | null;
  transactionId?: string | null;
}

export interface SharedReceiptPayload {
  amountPaise: number | null;
  sourceApp: SourceApp;
  merchant: string | null;
  isLikelyPerson?: boolean;
  upiId: string | null;
  externalReference: string | null;
  transactionAtIso: string | null;
  suggestedCategoryId: string | null;
  purpose: string | null;
  extractedNote?: string | null;
  paymentStatus?: 'success' | 'pending' | 'failed' | 'received' | 'unknown';
  fromOcr: boolean;
}

interface NativeRupeeFlowBridge {
  getPermissionStatus(): Promise<PermissionStatus>;
  requestPostNotifications(): Promise<boolean>;
  openNotificationListenerSettings(): Promise<boolean>;
  openOverlaySettings(): Promise<boolean>;
  openAppNotificationSettings(): Promise<boolean>;
  openTargetAppNotificationSettings(targetPackage: string): Promise<boolean>;
  getRecentDiagnostics(): Promise<DiagnosticAlert[]>;
  requestIgnoreBatteryOptimizations(): Promise<boolean>;
  openBatterySettings(): Promise<boolean>;
  openAppDetailsSettings(): Promise<boolean>;
  consumeInitialAction(): Promise<NativeInitialAction | null>;
  consumeInitialSharedReceipt(): Promise<SharedReceiptPayload | null>;
  isIncomingShare(): Promise<boolean>;
  pickReceiptImage(): Promise<boolean>;
  refreshWidget(): Promise<void>;
  clearDraftNotification(txId: string): Promise<void>;
  scheduleReminder(
    reminderId: string,
    receivableId: string,
    title: string,
    body: string,
    triggerAtMs: number,
  ): Promise<boolean>;
  cancelReminder(reminderId: string): Promise<boolean>;
  simulatePaymentNotification(
    packageName: string,
    title: string,
    text: string,
  ): Promise<SimulationResult>;
  getRecentDetectionStats(): Promise<DetectionStats>;
  shareCsv(filename: string, content: string): Promise<string>;
  saveCsvToDownloads(filename: string, content: string): Promise<string>;
  shareText(title: string, text: string): Promise<boolean>;
  addListener(eventName: string): void;
  removeListeners(count: number): void;
}

const nativeMod =
  Platform.OS === 'android'
    ? (NativeModules.RupeeFlowNative as NativeRupeeFlowBridge | undefined)
    : undefined;

const emitter = nativeMod ? new NativeEventEmitter(nativeMod as never) : null;

export const rupeeFlowNative = {
  isAvailable: Boolean(nativeMod),

  async getPermissionStatus(): Promise<PermissionStatus> {
    if (!nativeMod) {
      return {
        notificationListener: false,
        overlay: false,
        postNotifications: false,
        exactAlarms: false,
        batteryOptimizationIgnored: false,
        isSamsung: false,
        androidSdk: 0,
        deviceModel: Platform.OS,
        manufacturer: Platform.OS,
      };
    }
    return nativeMod.getPermissionStatus();
  },

  async requestPostNotifications(): Promise<boolean> {
    return nativeMod ? nativeMod.requestPostNotifications() : false;
  },

  async openNotificationListenerSettings(): Promise<boolean> {
    return nativeMod ? nativeMod.openNotificationListenerSettings() : false;
  },

  async openOverlaySettings(): Promise<boolean> {
    return nativeMod ? nativeMod.openOverlaySettings() : false;
  },

  async openAppNotificationSettings(): Promise<boolean> {
    return nativeMod ? nativeMod.openAppNotificationSettings() : false;
  },

  async openTargetAppNotificationSettings(targetPackage: string): Promise<boolean> {
    return nativeMod ? nativeMod.openTargetAppNotificationSettings(targetPackage) : false;
  },

  async getRecentDiagnostics(): Promise<DiagnosticAlert[]> {
    return nativeMod ? nativeMod.getRecentDiagnostics() : [];
  },

  async requestIgnoreBatteryOptimizations(): Promise<boolean> {
    return nativeMod ? nativeMod.requestIgnoreBatteryOptimizations() : false;
  },

  async openBatterySettings(): Promise<boolean> {
    return nativeMod ? nativeMod.openBatterySettings() : false;
  },

  async openAppDetailsSettings(): Promise<boolean> {
    return nativeMod ? nativeMod.openAppDetailsSettings() : false;
  },

  async consumeInitialAction(): Promise<NativeInitialAction | null> {
    return nativeMod ? nativeMod.consumeInitialAction() : null;
  },

  async consumeInitialSharedReceipt(): Promise<SharedReceiptPayload | null> {
    return nativeMod ? nativeMod.consumeInitialSharedReceipt() : null;
  },

  async isIncomingShare(): Promise<boolean> {
    return nativeMod ? nativeMod.isIncomingShare() : false;
  },

  async pickReceiptImage(): Promise<boolean> {
    return nativeMod ? nativeMod.pickReceiptImage() : false;
  },

  async refreshWidget(): Promise<void> {
    if (nativeMod) {
      await nativeMod.refreshWidget();
    }
  },

  async clearDraftNotification(txId: string): Promise<void> {
    if (nativeMod) {
      await nativeMod.clearDraftNotification(txId);
    }
  },

  async scheduleReminder(params: {
    reminderId: string;
    receivableId: string;
    title: string;
    body: string;
    triggerAtIso: string;
  }): Promise<boolean> {
    if (!nativeMod) {
      return false;
    }
    const ms = new Date(params.triggerAtIso).getTime();
    if (Number.isNaN(ms) || ms <= Date.now()) {
      return false;
    }
    return nativeMod.scheduleReminder(
      params.reminderId,
      params.receivableId,
      params.title,
      params.body,
      ms,
    );
  },

  async cancelReminder(reminderId: string): Promise<boolean> {
    return nativeMod ? nativeMod.cancelReminder(reminderId) : false;
  },

  async simulatePaymentNotification(
    packageName: string,
    title: string,
    text: string,
  ): Promise<SimulationResult> {
    if (!nativeMod) {
      return { parsed: false, created: false };
    }
    return nativeMod.simulatePaymentNotification(packageName, title, text);
  },

  async getRecentDetectionStats(): Promise<DetectionStats> {
    if (!nativeMod) {
      return { draft: 0, confirmed: 0, dismissed: 0, duplicate: 0 };
    }
    return nativeMod.getRecentDetectionStats();
  },

  async shareCsv(filename: string, content: string): Promise<string | null> {
    return nativeMod ? nativeMod.shareCsv(filename, content) : null;
  },

  async saveCsvToDownloads(filename: string, content: string): Promise<string | null> {
    return nativeMod ? nativeMod.saveCsvToDownloads(filename, content) : null;
  },

  async shareText(title: string, text: string): Promise<boolean> {
    return nativeMod ? nativeMod.shareText(title, text) : false;
  },

  onDeepLink(handler: (action: NativeInitialAction) => void): () => void {
    if (!emitter) {
      return () => {};
    }
    const sub = emitter.addListener('RupeeFlowDeepLink', evt => {
      handler(evt as NativeInitialAction);
    });
    return () => sub.remove();
  },

  onSharedReceipt(handler: (receipt: SharedReceiptPayload) => void): () => void {
    if (!emitter) {
      return () => {};
    }
    const sub = emitter.addListener('RupeeFlowSharedReceipt', evt => {
      handler(evt as SharedReceiptPayload);
    });
    return () => sub.remove();
  },

  onReceiptLoading(handler: () => void): () => void {
    if (!emitter) {
      return () => {};
    }
    const sub = emitter.addListener('RupeeFlowReceiptLoading', handler);
    return () => sub.remove();
  },

  onPaymentDetected(
    handler: (payload: { transactionId: string; sourceApp: string; amountPaise: number }) => void,
  ): () => void {
    if (!emitter) {
      return () => {};
    }
    const sub = emitter.addListener('RupeeFlowPaymentDetected', evt => {
      handler(evt as { transactionId: string; sourceApp: string; amountPaise: number });
    });
    return () => sub.remove();
  },

  onDataChanged(handler: () => void): () => void {
    if (!emitter) {
      return () => {};
    }
    const sub = emitter.addListener('RupeeFlowDataChanged', handler);
    return () => sub.remove();
  },
};
