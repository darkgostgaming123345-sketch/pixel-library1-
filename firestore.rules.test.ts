/**
 * Phase 0 Security Rules Verification Suite (Dirty Dozen Adversarial Matrix)
 * Run with @firebase/rules-unit-testing against the Firestore Emulator.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated pattern creation',
    collection: 'patterns',
    operation: 'create',
    auth: null,
    payload: { name: 'Injected', status: 'Published' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Non-admin signed-in pattern mutation',
    collection: 'patterns',
    operation: 'update',
    auth: { uid: 'visitor-1', email: 'visitor@example.com', email_verified: true },
    payload: { name: 'Tampered' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified email admin spoof',
    collection: 'patterns',
    operation: 'create',
    auth: { uid: 'spoof-1', email: 'darkgostgaming123345@gmail.com', email_verified: false },
    payload: { name: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Public read of Draft pattern',
    collection: 'patterns',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Public unfiltered list query without status == Published',
    collection: 'patterns',
    operation: 'list',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow ghost field injection on pattern create',
    collection: 'patterns',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'darkgostgaming123345@gmail.com', email_verified: true },
    payload: { name: 'Ghost', ghostField: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Malformed document ID poisoning',
    collection: 'patterns',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'darkgostgaming123345@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged createdAt timestamp',
    collection: 'patterns',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'darkgostgaming123345@gmail.com', email_verified: true },
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Owner UID spoofing on create',
    collection: 'patterns',
    operation: 'create',
    auth: { uid: 'admin-1', email: 'darkgostgaming123345@gmail.com', email_verified: true },
    payload: { ownerUid: 'another-uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Public access to admin-only screenshotImports',
    collection: 'screenshotImports',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Non-admin video deletion',
    collection: 'videos',
    operation: 'delete',
    auth: { uid: 'visitor-2', email: 'visitor2@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Self-assigned admin privilege escalation',
    collection: 'admins',
    operation: 'create',
    auth: { uid: 'visitor-3', email: 'attacker@example.com', email_verified: true },
    payload: { email: 'attacker@example.com', role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
];
