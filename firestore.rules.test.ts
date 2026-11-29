/**
 * Security Rules Verification Spec for Business (بزنس) Firestore Rules
 * Documents and verifies the "Dirty Dozen" adversarial payloads against firestore.rules.
 */

export interface DirtyDozenCase {
  id: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authUid: string | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'dd-01-unauthenticated-user-read',
    collectionPath: '/users/user123',
    operation: 'get',
    authUid: null,
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isSignedIn()',
  },
  {
    id: 'dd-02-impersonated-user-create',
    collectionPath: '/users/victimUid',
    operation: 'create',
    authUid: 'attackerUid',
    payload: { uid: 'victimUid', age: 25, pointsBalance: 0 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId) && data.uid == request.auth.uid',
  },
  {
    id: 'dd-03-underage-user-create',
    collectionPath: '/users/attackerUid',
    operation: 'create',
    authUid: 'attackerUid',
    payload: { uid: 'attackerUid', age: 16, pointsBalance: 0 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'data.age >= 18 && data.age <= 120',
  },
  {
    id: 'dd-04-initial-points-spoof',
    collectionPath: '/users/attackerUid',
    operation: 'create',
    authUid: 'attackerUid',
    payload: { uid: 'attackerUid', age: 22, pointsBalance: 999999 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'data.pointsBalance == 0',
  },
  {
    id: 'dd-05-shadow-ghost-field',
    collectionPath: '/users/attackerUid',
    operation: 'create',
    authUid: 'attackerUid',
    payload: { uid: 'attackerUid', age: 22, pointsBalance: 0, isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'data.keys().hasOnly([...])',
  },
  {
    id: 'dd-06-pii-cross-user-read',
    collectionPath: '/users/victimUid/private/account',
    operation: 'get',
    authUid: 'attackerUid',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId)',
  },
  {
    id: 'dd-07-cross-user-profile-tamper',
    collectionPath: '/users/victimUid',
    operation: 'update',
    authUid: 'attackerUid',
    payload: { name: 'Hacked' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isOwner(userId) required for profile edits',
  },
  {
    id: 'dd-08-cross-user-points-drain',
    collectionPath: '/users/victimUid',
    operation: 'update',
    authUid: 'attackerUid',
    payload: { pointsBalance: 0 },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'incoming().pointsBalance > existing().pointsBalance',
  },
  {
    id: 'dd-09-chat-eavesdrop',
    collectionPath: '/chats/userA_userB/messages/msg1',
    operation: 'get',
    authUid: 'attackerUid',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'request.auth.uid in get(.../chats/$(chatId)).data.participantIds',
  },
  {
    id: 'dd-10-chat-sender-spoof',
    collectionPath: '/chats/attackerUid_userB/messages/msg1',
    operation: 'create',
    authUid: 'attackerUid',
    payload: { senderId: 'userB', type: 'text', text: 'spoofed' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'data.senderId == request.auth.uid',
  },
  {
    id: 'dd-11-oversized-document-id',
    collectionPath: `/users/${'a'.repeat(300)}`,
    operation: 'get',
    authUid: 'attackerUid',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(userId) size <= 128',
  },
  {
    id: 'dd-12-forged-timestamp',
    collectionPath: '/likes/attackerUid_victimUid',
    operation: 'create',
    authUid: 'attackerUid',
    payload: { fromUserId: 'attackerUid', toUserId: 'victimUid', type: 'like', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: 'data.createdAt == request.time',
  },
];
