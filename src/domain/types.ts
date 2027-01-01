export type RelationshipType = 'friend' | 'family' | 'roommate' | 'other';
export type PaymentMethod = 'UPI' | 'cash' | 'card' | 'bank_transfer' | 'other';
export type SourceApp =
  | 'GPay'
  | 'BHIM'
  | 'PhonePe'
  | 'Paytm'
  | 'AmazonPay'
  | 'CRED'
  | 'WhatsApp'
  | 'other'
  | 'manual';
export type TransactionDirection = 'expense' | 'income' | 'refund';
export type DetectionStatus = 'manual' | 'detected_draft' | 'confirmed' | 'dismissed';
export type SplitMethod = 'none' | 'equal' | 'custom' | 'full';
export type BeneficiaryType = 'user' | 'person' | 'group';
export type ReceivableDirection = 'owed_to_me' | 'i_owe';
export type ReceivableStatus =
  | 'pending'
  | 'partially_repaid'
  | 'repaid'
  | 'overdue'
  | 'disputed'
  | 'reversed';
export type RepaymentDirection = 'received' | 'paid';
export type ReminderStatus = 'scheduled' | 'sent' | 'dismissed' | 'snoozed';
export type ThemeMode = 'light' | 'dark';

export interface User {
  id: string;
  displayName: string;
  email: string | null;
  timezone: string;
  createdAt: string;
  updatedAt: string;
}

export interface Person {
  id: string;
  ownerUserId: string;
  displayName: string;
  relationshipType: RelationshipType;
  phone: string | null;
  notes: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Group {
  id: string;
  ownerUserId: string;
  name: string;
  groupType: string;
  memberIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  ownerUserId: string | null;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  createdAt: string;
}

export interface TransactionBeneficiary {
  id: string;
  transactionId: string;
  beneficiaryType: BeneficiaryType;
  beneficiaryPersonId: string | null;
  beneficiaryGroupId: string | null;
  beneficiaryName?: string;
  allocatedAmountPaise: number;
  repayableAmountPaise: number;
  createdAt: string;
}

export interface Transaction {
  id: string;
  ownerUserId: string;
  amountPaise: number;
  currency: 'INR';
  direction: TransactionDirection;
  categoryId: string | null;
  categoryName?: string;
  categoryIcon?: string;
  categoryColor?: string;
  purpose: string;
  payerType: 'user' | 'person';
  payerPersonId: string | null;
  payerName?: string;
  paymentMethod: PaymentMethod;
  sourceApp: SourceApp;
  merchant: string | null;
  transactionAt: string;
  note: string | null;
  externalReference: string | null;
  detectionStatus: DetectionStatus;
  splitMethod: SplitMethod;
  idempotencyKey: string | null;
  linkedTransactionId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  beneficiaries?: TransactionBeneficiary[];
  repayableTotalPaise?: number;
}

export interface Receivable {
  id: string;
  ownerUserId: string;
  transactionId: string;
  personId: string;
  personName?: string;
  purpose?: string;
  categoryName?: string;
  categoryColor?: string;
  sourceApp?: SourceApp;
  transactionAt?: string;
  direction: ReceivableDirection;
  originalAmountPaise: number;
  outstandingAmountPaise: number;
  dueDate: string | null;
  status: ReceivableStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RepaymentAllocation {
  id: string;
  repaymentId: string;
  receivableId: string;
  amountPaise: number;
  transactionPurpose?: string;
}

export interface Repayment {
  id: string;
  ownerUserId: string;
  personId: string;
  personName?: string;
  direction: RepaymentDirection;
  amountPaise: number;
  receivedAt: string;
  paymentMethod: PaymentMethod;
  note: string | null;
  createdAt: string;
  allocations?: RepaymentAllocation[];
}

export interface Reminder {
  id: string;
  ownerUserId: string;
  receivableId: string;
  personName?: string;
  purpose?: string;
  outstandingAmountPaise?: number;
  scheduledAt: string;
  channel: 'local_notification';
  status: ReminderStatus;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DetectedPaymentEvent {
  id: string;
  ownerUserId: string;
  sourceApp: SourceApp;
  notificationFingerprint: string;
  amountPaise: number | null;
  eventAt: string;
  merchant: string | null;
  externalReference: string | null;
  status: 'draft' | 'confirmed' | 'dismissed' | 'duplicate';
  transactionId: string | null;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  transactionId: string;
  action: 'created' | 'edited' | 'confirmed' | 'refunded' | 'dismissed' | 'merged';
  summary: string;
  previousJson: string | null;
  newJson: string | null;
  createdAt: string;
}

export interface PersonBalanceSummary {
  person: Person;
  owedToMePaise: number;
  iOwePaise: number;
  netPaise: number;
  openReceivableCount: number;
  overdueCount: number;
  oldestPendingAt: string | null;
}

export interface CategorySpend {
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  totalSpentPaise: number;
  personalSharePaise: number;
  sharedSharePaise: number;
  transactionCount: number;
}

export interface MonthlyTrendPoint {
  monthKey: string; // YYYY-MM
  label: string;
  totalSpentPaise: number;
  personalSharePaise: number;
  sharedSharePaise: number;
}

export interface DashboardSummary {
  monthKey: string;
  totalSpentPaise: number;
  personalSpentPaise: number;
  sharedPaidPaise: number;
  owedToMePaise: number;
  iOwePaise: number;
  pendingDraftCount: number;
  overdueCount: number;
  topCategory: CategorySpend | null;
  categoryBreakdown: CategorySpend[];
  monthlyTrend: MonthlyTrendPoint[];
}

export interface SplitParticipantInput {
  key: string; // 'user' or 'person:<id>' or 'group:<id>'
  beneficiaryType: BeneficiaryType;
  personId: string | null;
  groupId: string | null;
  label: string;
  customAmountPaise?: number;
}

export interface SaveTransactionInput {
  id?: string;
  amountPaise: number;
  direction?: TransactionDirection;
  categoryId: string | null;
  purpose: string;
  payerType: 'user' | 'person';
  payerPersonId: string | null;
  paymentMethod: PaymentMethod;
  sourceApp: SourceApp;
  merchant?: string | null;
  transactionAt: string;
  note?: string | null;
  externalReference?: string | null;
  detectionStatus?: DetectionStatus;
  splitMethod: SplitMethod;
  expectRepayment: boolean;
  participants: SplitParticipantInput[];
  dueDate?: string | null;
  reminderAt?: string | null;
  linkedTransactionId?: string | null;
  idempotencyKey?: string | null;
}

export interface TransactionFilters {
  search?: string;
  monthKey?: string; // YYYY-MM
  categoryId?: string;
  sourceApp?: SourceApp | 'all';
  detectionStatus?: DetectionStatus | 'all';
  kind?: 'all' | 'personal' | 'shared' | 'refund';
  personId?: string;
}

export interface PermissionStatus {
  notificationListener: boolean;
  listenerConnected?: boolean;
  overlay: boolean;
  postNotifications: boolean;
  exactAlarms: boolean;
  batteryOptimizationIgnored: boolean;
  isSamsung: boolean;
  androidSdk: number;
  deviceModel: string;
  manufacturer: string;
}

export interface NativeInitialAction {
  type: 'capture_draft' | 'open_receivable' | 'quick_add' | 'open_friends';
  id: string;
}

export type TabKey = 'home' | 'history' | 'friends' | 'analysis';

export type AnalysisPeriod = 'weekly' | 'monthly' | 'yearly' | 'all';

export interface AnalysisTrendPoint {
  key: string;
  label: string;
  totalSpentPaise: number;
  personalSharePaise: number;
  friendSharePaise: number;
}

export interface FriendSpendSummary {
  personId: string;
  personName: string;
  totalPaidPaise: number;
  pendingPaise: number;
  txCount: number;
}

export interface AnalysisSummary {
  period: AnalysisPeriod;
  rangeLabel: string;
  startIso: string | null;
  endIso: string | null;
  totalSpentPaise: number;
  personalSpentPaise: number;
  homeFamilySpentPaise: number;
  friendPaidPaise: number;
  collectedInPeriodPaise: number;
  totalReceivedPaise?: number;
  totalStillPendingPaise: number;
  previousPeriodSpentPaise: number | null;
  transactionCount: number;
  averageTransactionPaise: number;
  topCategory: CategorySpend | null;
  categoryBreakdown: CategorySpend[];
  friendBreakdown: FriendSpendSummary[];
  trend: AnalysisTrendPoint[];
}

export interface AppSettings {
  theme: ThemeMode;
  onboardingCompleted: boolean;
  overlayEnabled: boolean;
  bankAlertsEnabled: boolean;
  detectionEnabled: boolean;
  defaultSourceApp: SourceApp;
}
