/**
 * Verification matrix for the 12 adversarial payloads defined in security_spec.md.
 * Every case below is designed to assert PERMISSION_DENIED against firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-user profile read',
    operation: 'get',
    path: '/users/userA',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow field injection on profile create',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      uid: 'userA',
      displayName: 'User A',
      email: 'a@example.com',
      photoUrl: '',
      provider: 'google',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified email profile write',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: false },
    payload: {
      uid: 'userA',
      displayName: 'User A',
      email: 'a@example.com',
      photoUrl: '',
      provider: 'google',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity spoofing on alert create',
    operation: 'create',
    path: '/users/userA/alerts/alert1',
    auth: { uid: 'userA', email_verified: true },
    payload: { userId: 'userB', term: 'PS5', maxPrice: 3000, store: 'Amazon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Orphaned alert create without parent user document',
    operation: 'create',
    path: '/users/userNoProfile/alerts/alert1',
    auth: { uid: 'userNoProfile', email_verified: true },
    payload: { userId: 'userNoProfile', term: 'PS5', maxPrice: 3000, store: 'Amazon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: '/users/userA/alerts/alert2',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      userId: 'userA',
      term: 'Air Fryer',
      maxPrice: 350,
      store: 'Magalu',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Oversized alert term payload poisoning',
    operation: 'create',
    path: '/users/userA/alerts/alert3',
    auth: { uid: 'userA', email_verified: true },
    payload: { userId: 'userA', term: 'x'.repeat(250), maxPrice: 350, store: 'Amazon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable createdAt mutation on profile update',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Search trend counter inflation (+9999)',
    operation: 'update',
    path: '/searchTrends/ps5',
    auth: { uid: 'userA', email_verified: true },
    payload: { count: 9999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Search trend term hijack',
    operation: 'update',
    path: '/searchTrends/ps5',
    auth: { uid: 'userA', email_verified: true },
    payload: { term: 'spam-term' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Unauthorized search trend deletion',
    operation: 'delete',
    path: '/searchTrends/ps5',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket users collection listing',
    operation: 'list',
    path: '/users',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
