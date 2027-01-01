import { SqlExecutor, SqlStatement } from './database';
import { generateUuid } from '../domain/money';

export const DEFAULT_USER_ID = '00000000-0000-4000-8000-000000000001';

export const DEFAULT_CATEGORIES = [
  { id: 'cat-food', name: 'Food & dining', icon: 'utensils', color: '#D97706' },
  { id: 'cat-groceries', name: 'Groceries', icon: 'basket', color: '#2D6A4F' },
  { id: 'cat-travel', name: 'Travel & fuel', icon: 'car', color: '#2563EB' },
  { id: 'cat-shopping', name: 'Shopping', icon: 'bag', color: '#7C3AED' },
  { id: 'cat-bills', name: 'Bills & utilities', icon: 'bolt', color: '#0891B2' },
  { id: 'cat-health', name: 'Healthcare / medicines', icon: 'heart', color: '#DC2626' },
  { id: 'cat-household', name: 'Household', icon: 'home', color: '#4B5563' },
  { id: 'cat-education', name: 'Education', icon: 'book', color: '#4F46E5' },
  { id: 'cat-entertainment', name: 'Entertainment', icon: 'film', color: '#DB2777' },
  { id: 'cat-gifts', name: 'Gifts', icon: 'gift', color: '#EA580C' },
  { id: 'cat-transfers', name: 'Transfers', icon: 'repeat', color: '#0F766E' },
  { id: 'cat-other', name: 'Other', icon: 'tag', color: '#6B7280' },
] as const;

export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    email TEXT,
    timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS people (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    display_name TEXT NOT NULL,
    relationship_type TEXT NOT NULL DEFAULT 'friend',
    phone TEXT,
    notes TEXT,
    archived_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS groups (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    group_type TEXT NOT NULL DEFAULT 'household',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS group_members (
    group_id TEXT NOT NULL,
    person_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (group_id, person_id),
    FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
    FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT,
    name TEXT NOT NULL,
    icon TEXT NOT NULL,
    color TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    amount_paise INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    direction TEXT NOT NULL DEFAULT 'expense',
    category_id TEXT,
    purpose TEXT NOT NULL,
    payer_type TEXT NOT NULL DEFAULT 'user',
    payer_person_id TEXT,
    payment_method TEXT NOT NULL DEFAULT 'UPI',
    source_app TEXT NOT NULL DEFAULT 'manual',
    merchant TEXT,
    transaction_at TEXT NOT NULL,
    note TEXT,
    external_reference TEXT,
    detection_status TEXT NOT NULL DEFAULT 'manual',
    split_method TEXT NOT NULL DEFAULT 'none',
    idempotency_key TEXT UNIQUE,
    linked_transaction_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    FOREIGN KEY (payer_person_id) REFERENCES people(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS transaction_beneficiaries (
    id TEXT PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    beneficiary_type TEXT NOT NULL,
    beneficiary_person_id TEXT,
    beneficiary_group_id TEXT,
    allocated_amount_paise INTEGER NOT NULL,
    repayable_amount_paise INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
    FOREIGN KEY (beneficiary_person_id) REFERENCES people(id) ON DELETE SET NULL,
    FOREIGN KEY (beneficiary_group_id) REFERENCES groups(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS receivables (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    transaction_id TEXT NOT NULL,
    person_id TEXT NOT NULL,
    direction TEXT NOT NULL DEFAULT 'owed_to_me',
    original_amount_paise INTEGER NOT NULL,
    outstanding_amount_paise INTEGER NOT NULL,
    due_date TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
    FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS repayments (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    person_id TEXT NOT NULL,
    direction TEXT NOT NULL DEFAULT 'received',
    amount_paise INTEGER NOT NULL,
    received_at TEXT NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'UPI',
    note TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS repayment_allocations (
    id TEXT PRIMARY KEY,
    repayment_id TEXT NOT NULL,
    receivable_id TEXT NOT NULL,
    amount_paise INTEGER NOT NULL,
    FOREIGN KEY (repayment_id) REFERENCES repayments(id) ON DELETE CASCADE,
    FOREIGN KEY (receivable_id) REFERENCES receivables(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS reminders (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    receivable_id TEXT NOT NULL,
    scheduled_at TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'local_notification',
    status TEXT NOT NULL DEFAULT 'scheduled',
    note TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (receivable_id) REFERENCES receivables(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS detected_payment_events (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    source_app TEXT NOT NULL,
    notification_fingerprint TEXT NOT NULL UNIQUE,
    amount_paise INTEGER,
    event_at TEXT NOT NULL,
    merchant TEXT,
    external_reference TEXT,
    status TEXT NOT NULL DEFAULT 'draft',
    transaction_id TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS transaction_audit_logs (
    id TEXT PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    action TEXT NOT NULL,
    summary TEXT NOT NULL,
    previous_json TEXT,
    new_json TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tx_owner_date ON transactions(owner_user_id, transaction_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_tx_status ON transactions(detection_status)`,
  `CREATE INDEX IF NOT EXISTS idx_rec_owner_person ON receivables(owner_user_id, person_id, status)`,
  `CREATE INDEX IF NOT EXISTS idx_rep_alloc_rec ON repayment_allocations(receivable_id)`,
  `CREATE INDEX IF NOT EXISTS idx_detect_fp ON detected_payment_events(notification_fingerprint)`,
];

export async function initializeDatabase(db: SqlExecutor): Promise<void> {
  const now = new Date().toISOString();
  const statements: SqlStatement[] = SCHEMA_STATEMENTS.map(sql => ({ sql }));

  statements.push({
    sql: `INSERT OR IGNORE INTO users (id, display_name, email, timezone, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)`,
    params: [DEFAULT_USER_ID, 'Me', null, 'Asia/Kolkata', now, now],
  });

  for (const cat of DEFAULT_CATEGORIES) {
    statements.push({
      sql: `INSERT OR IGNORE INTO categories (id, owner_user_id, name, icon, color, is_default, created_at)
            VALUES (?, NULL, ?, ?, ?, 1, ?)`,
      params: [cat.id, cat.name, cat.icon, cat.color, now],
    });
  }

  statements.push(
    {
      sql: `INSERT OR IGNORE INTO groups (id, owner_user_id, name, group_type, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      params: ['grp-home', DEFAULT_USER_ID, 'Home', 'household', now, now],
    },
    {
      sql: `INSERT OR IGNORE INTO groups (id, owner_user_id, name, group_type, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)`,
      params: ['grp-family', DEFAULT_USER_ID, 'Family', 'family', now, now],
    },
    {
      sql: `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
      params: ['theme', 'light', now],
    },
    {
      sql: `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
      params: ['overlay_enabled', '0', now],
    },
    {
      sql: `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
      params: ['detection_enabled', '1', now],
    },
    {
      sql: `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
      params: ['bank_alerts_enabled', '1', now],
    },
    {
      sql: `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
      params: ['onboarding_completed', '0', now],
    },
  );

  await db.batch(statements);
}

/**
 * Optional realistic demo dataset mirroring the PRD's ₹1,500 dinner scenario
 * plus a couple of household/friend expenses and detected drafts.
 */
export async function seedSampleData(db: SqlExecutor): Promise<void> {
  const existing = await db.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM transactions WHERE owner_user_id = ? AND deleted_at IS NULL`,
    [DEFAULT_USER_ID],
  );
  if (existing && Number(existing.cnt) > 0) {
    return;
  }

  const now = Date.now();
  const isoAgo = (days: number, hours = 0) =>
    new Date(now - (days * 86400 + hours * 3600) * 1000).toISOString();

  const pAarav = 'per-aarav';
  const pRiya = 'per-riya';
  const pKabir = 'per-kabir';
  const pMummy = 'per-mummy';

  const txDinnerAarav = 'tx-demo-dinner-aarav';
  const txCabKabir = 'tx-demo-cab-kabir';
  const txCoffeeRiya = 'tx-demo-coffee-riya';
  const txGroceries = 'tx-demo-groceries';
  const txMeds = 'tx-demo-meds';
  const txLunchMe = 'tx-demo-lunch-me';
  const txLastMonthBills = 'tx-demo-lastmonth-bills';
  const txDraft1 = 'tx-demo-draft-1';
  const recAarav = 'rec-demo-aarav';
  const recKabir = 'rec-demo-kabir';
  const recRiya = 'rec-demo-riya';
  const repAaravPart = 'rep-demo-aarav-part';

  const statements: SqlStatement[] = [
    {
      sql: `INSERT OR IGNORE INTO people (id, owner_user_id, display_name, relationship_type, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      params: [pAarav, DEFAULT_USER_ID, 'Aarav', 'friend', null, isoAgo(40), isoAgo(40)],
    },
    {
      sql: `INSERT OR IGNORE INTO people (id, owner_user_id, display_name, relationship_type, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      params: [pRiya, DEFAULT_USER_ID, 'Riya', 'friend', null, isoAgo(40), isoAgo(40)],
    },
    {
      sql: `INSERT OR IGNORE INTO people (id, owner_user_id, display_name, relationship_type, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      params: [pKabir, DEFAULT_USER_ID, 'Kabir', 'roommate', null, isoAgo(40), isoAgo(40)],
    },
    {
      sql: `INSERT OR IGNORE INTO people (id, owner_user_id, display_name, relationship_type, notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      params: [pMummy, DEFAULT_USER_ID, 'Maa', 'family', null, isoAgo(40), isoAgo(40)],
    },
    // 1. Dinner paid for Aarav ₹700 (Aarav returned ₹300 -> ₹400 pending)
    {
      sql: `INSERT INTO transactions (id, owner_user_id, amount_paise, currency, direction, category_id, purpose, payer_type, payment_method, source_app, merchant, transaction_at, detection_status, split_method, created_at, updated_at)
            VALUES (?, ?, 70000, 'INR', 'expense', 'cat-food', 'Dinner for Aarav', 'user', 'UPI', 'GPay', 'Spice Route', ?, 'confirmed', 'full', ?, ?)`,
      params: [txDinnerAarav, DEFAULT_USER_ID, isoAgo(1, 4), isoAgo(1, 4), isoAgo(1, 4)],
    },
    {
      sql: `INSERT INTO transaction_beneficiaries (id, transaction_id, beneficiary_type, beneficiary_person_id, allocated_amount_paise, repayable_amount_paise, created_at)
            VALUES (?, ?, 'person', ?, 70000, 70000, ?)`,
      params: [generateUuid(), txDinnerAarav, pAarav, isoAgo(1, 4)],
    },
    {
      sql: `INSERT INTO receivables (id, owner_user_id, transaction_id, person_id, direction, original_amount_paise, outstanding_amount_paise, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, 'owed_to_me', 70000, 40000, 'partially_repaid', ?, ?)`,
      params: [recAarav, DEFAULT_USER_ID, txDinnerAarav, pAarav, isoAgo(1, 4), isoAgo(0, 6)],
    },
    {
      sql: `INSERT INTO repayments (id, owner_user_id, person_id, direction, amount_paise, received_at, payment_method, note, created_at)
            VALUES (?, ?, ?, 'received', 30000, ?, 'UPI', 'Returned on GPay', ?)`,
      params: [repAaravPart, DEFAULT_USER_ID, pAarav, isoAgo(0, 6), isoAgo(0, 6)],
    },
    {
      sql: `INSERT INTO repayment_allocations (id, repayment_id, receivable_id, amount_paise) VALUES (?, ?, ?, 30000)`,
      params: [generateUuid(), repAaravPart, recAarav],
    },
    // 2. Cab paid for Kabir ₹960 (BHIM)
    {
      sql: `INSERT INTO transactions (id, owner_user_id, amount_paise, currency, direction, category_id, purpose, payer_type, payment_method, source_app, merchant, transaction_at, detection_status, split_method, created_at, updated_at)
            VALUES (?, ?, 96000, 'INR', 'expense', 'cat-travel', 'Airport cab for Kabir', 'user', 'UPI', 'BHIM', 'Uber India', ?, 'manual', 'full', ?, ?)`,
      params: [txCabKabir, DEFAULT_USER_ID, isoAgo(4), isoAgo(4), isoAgo(4)],
    },
    {
      sql: `INSERT INTO transaction_beneficiaries (id, transaction_id, beneficiary_type, beneficiary_person_id, allocated_amount_paise, repayable_amount_paise, created_at)
            VALUES (?, ?, 'person', ?, 96000, 96000, ?)`,
      params: [generateUuid(), txCabKabir, pKabir, isoAgo(4)],
    },
    {
      sql: `INSERT INTO receivables (id, owner_user_id, transaction_id, person_id, direction, original_amount_paise, outstanding_amount_paise, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, 'owed_to_me', 96000, 96000, 'pending', ?, ?)`,
      params: [recKabir, DEFAULT_USER_ID, txCabKabir, pKabir, isoAgo(4), isoAgo(4)],
    },
    // 3. Coffee paid for Riya ₹320 (already settled!)
    {
      sql: `INSERT INTO transactions (id, owner_user_id, amount_paise, currency, direction, category_id, purpose, payer_type, payment_method, source_app, merchant, transaction_at, detection_status, split_method, created_at, updated_at)
            VALUES (?, ?, 32000, 'INR', 'expense', 'cat-food', 'Coffee for Riya', 'user', 'UPI', 'GPay', 'Third Wave', ?, 'confirmed', 'full', ?, ?)`,
      params: [txCoffeeRiya, DEFAULT_USER_ID, isoAgo(6), isoAgo(6), isoAgo(6)],
    },
    {
      sql: `INSERT INTO transaction_beneficiaries (id, transaction_id, beneficiary_type, beneficiary_person_id, allocated_amount_paise, repayable_amount_paise, created_at)
            VALUES (?, ?, 'person', ?, 32000, 32000, ?)`,
      params: [generateUuid(), txCoffeeRiya, pRiya, isoAgo(6)],
    },
    {
      sql: `INSERT INTO receivables (id, owner_user_id, transaction_id, person_id, direction, original_amount_paise, outstanding_amount_paise, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, 'owed_to_me', 32000, 0, 'repaid', ?, ?)`,
      params: [recRiya, DEFAULT_USER_ID, txCoffeeRiya, pRiya, isoAgo(6), isoAgo(5)],
    },
    // 4. Household groceries ₹2,450
    {
      sql: `INSERT INTO transactions (id, owner_user_id, amount_paise, currency, direction, category_id, purpose, payer_type, payment_method, source_app, merchant, transaction_at, detection_status, split_method, created_at, updated_at)
            VALUES (?, ?, 245000, 'INR', 'expense', 'cat-groceries', 'Groceries', 'user', 'UPI', 'GPay', 'BigBasket', ?, 'confirmed', 'full', ?, ?)`,
      params: [txGroceries, DEFAULT_USER_ID, isoAgo(2), isoAgo(2), isoAgo(2)],
    },
    {
      sql: `INSERT INTO transaction_beneficiaries (id, transaction_id, beneficiary_type, beneficiary_group_id, allocated_amount_paise, repayable_amount_paise, created_at)
            VALUES (?, ?, 'group', 'grp-home', 245000, 0, ?)`,
      params: [generateUuid(), txGroceries, isoAgo(2)],
    },
    // 5. Medicines for Maa (Family, not repayable) ₹680
    {
      sql: `INSERT INTO transactions (id, owner_user_id, amount_paise, currency, direction, category_id, purpose, payer_type, payment_method, source_app, merchant, transaction_at, detection_status, split_method, created_at, updated_at)
            VALUES (?, ?, 68000, 'INR', 'expense', 'cat-health', 'Medicines for Maa', 'user', 'UPI', 'BHIM', 'Apollo Pharmacy', ?, 'manual', 'full', ?, ?)`,
      params: [txMeds, DEFAULT_USER_ID, isoAgo(9), isoAgo(9), isoAgo(9)],
    },
    {
      sql: `INSERT INTO transaction_beneficiaries (id, transaction_id, beneficiary_type, beneficiary_group_id, allocated_amount_paise, repayable_amount_paise, created_at)
            VALUES (?, ?, 'group', 'grp-family', 68000, 0, ?)`,
      params: [generateUuid(), txMeds, isoAgo(9)],
    },
    // 6. Personal lunch ₹280
    {
      sql: `INSERT INTO transactions (id, owner_user_id, amount_paise, currency, direction, category_id, purpose, payer_type, payment_method, source_app, transaction_at, detection_status, split_method, created_at, updated_at)
            VALUES (?, ?, 28000, 'INR', 'expense', 'cat-food', 'Lunch', 'user', 'UPI', 'GPay', ?, 'manual', 'full', ?, ?)`,
      params: [txLunchMe, DEFAULT_USER_ID, isoAgo(0, 3), isoAgo(0, 3), isoAgo(0, 3)],
    },
    {
      sql: `INSERT INTO transaction_beneficiaries (id, transaction_id, beneficiary_type, allocated_amount_paise, repayable_amount_paise, created_at)
            VALUES (?, ?, 'user', 28000, 0, ?)`,
      params: [generateUuid(), txLunchMe, isoAgo(0, 3)],
    },
    // 7. Last month electricity bill so Monthly vs Last Month & Yearly look alive
    {
      sql: `INSERT INTO transactions (id, owner_user_id, amount_paise, currency, direction, category_id, purpose, payer_type, payment_method, source_app, transaction_at, detection_status, split_method, created_at, updated_at)
            VALUES (?, ?, 185000, 'INR', 'expense', 'cat-bills', 'Electricity bill', 'user', 'UPI', 'BHIM', ?, 'manual', 'full', ?, ?)`,
      params: [txLastMonthBills, DEFAULT_USER_ID, isoAgo(35), isoAgo(35), isoAgo(35)],
    },
    {
      sql: `INSERT INTO transaction_beneficiaries (id, transaction_id, beneficiary_type, beneficiary_group_id, allocated_amount_paise, repayable_amount_paise, created_at)
            VALUES (?, ?, 'group', 'grp-home', 185000, 0, ?)`,
      params: [generateUuid(), txLastMonthBills, isoAgo(35)],
    },
    // 8. One pending detected draft awaiting confirmation
    {
      sql: `INSERT INTO transactions (id, owner_user_id, amount_paise, currency, direction, category_id, purpose, payer_type, payment_method, source_app, merchant, transaction_at, detection_status, split_method, created_at, updated_at)
            VALUES (?, ?, 42000, 'INR', 'expense', NULL, 'Payment to Chai Point', 'user', 'UPI', 'GPay', 'Chai Point', ?, 'detected_draft', 'none', ?, ?)`,
      params: [txDraft1, DEFAULT_USER_ID, isoAgo(0, 2), isoAgo(0, 2), isoAgo(0, 2)],
    },
    {
      sql: `INSERT INTO detected_payment_events (id, owner_user_id, source_app, notification_fingerprint, amount_paise, event_at, merchant, status, transaction_id, created_at)
            VALUES (?, ?, 'GPay', 'demo-fp-chai', 42000, ?, 'Chai Point', 'draft', ?, ?)`,
      params: [generateUuid(), DEFAULT_USER_ID, isoAgo(0, 2), txDraft1, isoAgo(0, 2)],
    },
  ];

  await db.batch(statements);
}
