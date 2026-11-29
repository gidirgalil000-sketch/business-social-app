# Firestore Security Specification (Business / بزنس)

## 1. Data Invariants
1. **Adult-Only User Profiles (`/users/{userId}`)**: Every user profile must be created by the matching authenticated user (`uid == request.auth.uid == userId`), have `age >= 18`, start with `pointsBalance == 0` on creation, and keep `uid`, `numericId`, and `createdAt` immutable.
2. **PII Isolation (`/users/{userId}/private/{docId}`)**: Email addresses and private account state (blocked IDs, owned frames, claimed tasks) are stored strictly in `/users/{userId}/private/*` and readable/writable only by `request.auth.uid == userId`.
3. **Private Chat Participation (`/chats/{chatId}` & `/chats/{chatId}/messages/{messageId}`)**: A chat thread strictly binds 2 participants (`participantIds.size() == 2`), `participantIds` is immutable, and messages inside `/chats/{chatId}/messages` enforce a Master Gate `get()` verifying `request.auth.uid in parent.participantIds` and `senderId == request.auth.uid`.
4. **Groups & Bounded Subcollections (`/groups/{groupId}` & `/groups/{groupId}/members/{memberId}`)**: Membership is stored in a subcollection (no unbounded arrays); joining increments `memberCount` by 1 and requires creating `/groups/{groupId}/members/{uid}` in the same atomic batch (`existsAfter`).
5. **Likes & Gifts (`/likes/{likeId}`, `/gifts/{giftTxId}`)**: Users can only create likes where `fromUserId == request.auth.uid` and `toUserId != request.auth.uid`; gifts enforce `senderId == request.auth.uid` and positive integer cost, and receiving a gift from another user may only increment the recipient's `pointsBalance` atomically alongside a `/gifts/{giftTxId}` record.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read of `/users/u1`**: Missing `request.auth`.
2. **Impersonated user creation (`/users/victimUid` with `uid: "attacker"`)**: Fails `uid == userId && uid == request.auth.uid`.
3. **Underage registration (`age: 16`)**: Fails `age >= 18`.
4. **Initial points spoofing (`pointsBalance: 999999` on user create)**: Fails `pointsBalance == 0`.
5. **Shadow ghost field (`isAdmin: true` on `/users/{uid}`)**: Fails `keys().hasOnly(...)`.
6. **Reading another user's private PII (`/users/victimUid/private/account`)**: Fails `isOwner(userId)`.
7. **Unauthorized profile edit (`/users/victimUid` changing `name` as attacker)**: Fails `isOwner(userId)` for profile fields.
8. **Malicious balance drain (`/users/victimUid` decrementing `pointsBalance` as attacker)**: Non-owner updates may only increment `pointsBalance` (`incoming().pointsBalance > existing().pointsBalance`) with `affectedKeys().hasOnly(['pointsBalance', 'updatedAt'])`.
9. **Eavesdropping/reading private chat as non-participant (`/chats/a_b/messages/m1`)**: Fails Master Gate `request.auth.uid in chat.participantIds`.
10. **Sender spoofing in chat message (`senderId: "otherUid"`)**: Fails `senderId == request.auth.uid`.
11. **Oversized resource-exhaustion ID (`/users/${'a'.repeat(300)}`)**: Fails `isValidId()` (`size() <= 128`).
12. **Client-forged timestamp (`createdAt: "2020-01-01"`)**: Fails `createdAt == request.time`.
