# Security Specification — Radar Promo Brasil

## 1. Data Invariants
1. **User Isolation (PII Protection):** `/users/{userId}` contains email and profile metadata and is readable/deletable only by `request.auth.uid == userId`; create/update additionally require a verified email token.
2. **Master Gate Parent Sync:** Subcollections `/users/{userId}/alerts/{alertId}` and `/users/{userId}/coupons/{couponId}` require the parent `/users/{userId}` document to exist on create/update and strictly require `resource.data.userId == request.auth.uid`.
3. **Immutable Ownership & Timestamps:** `uid`, `userId`, `slug`, `isPublic`, and `createdAt` are immutable in their respective collections. Search trend `term` is immutable; alert `term` may be edited by its owner. `createdAt` equals `request.time` on create and is preserved on updates; documents with `updatedAt` require it to equal `request.time` on writes.
4. **Public Trending Counter Integrity:** `/searchTrends/{termSlug}` is publicly readable only when `resource.data.isPublic == true && resource.data.count >= 1`. Authenticated verified users may create a trend only with `count == 1` and may update a trend only by incrementing `count` by exactly `+1` and updating `updatedAt`.
5. **Path ID & Payload Bounds:** Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string enforces explicit `.size()` bounds, and every create/update enforces strict key allowlists (`hasAll` + `hasOnly` / `affectedKeys().hasOnly`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Profile Read:** User B attempts `get(/users/userA)` -> DENIED.
2. **Shadow Field Injection on Profile Create:** User A creates `/users/userA` with extra field `isAdmin: true` -> DENIED.
3. **Unverified Email Write:** Unverified user attempts `create(/users/userA)` -> DENIED.
4. **Identity Spoofing on Alert Create:** User A creates `/users/userA/alerts/a1` with `userId: "userB"` -> DENIED.
5. **Orphaned Alert Write:** User A creates `/users/userA/alerts/a1` before `/users/userA` exists -> DENIED.
6. **Client-Forged Timestamp:** User A creates alert with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> DENIED.
7. **Oversized String / Resource Poisoning:** User A creates alert with `term` > 120 chars or `alertId` with invalid chars (`../evil`) -> DENIED.
8. **Immutable Field Mutation:** User A updates `/users/userA` changing `createdAt` or `uid` -> DENIED.
9. **Trend Counter Inflation Attack:** User A updates `/searchTrends/ps5` setting `count: existing + 9999` -> DENIED.
10. **Trend Hijack Attack:** User A updates `/searchTrends/ps5` changing `term: "spam"` -> DENIED.
11. **Trend Deletion Attack:** User A attempts `delete(/searchTrends/ps5)` -> DENIED.
12. **Blanket User Listing:** User A attempts `list(/users)` -> DENIED.


## Executable verification — 2026-12-01

`firestore.rules.test.ts` contains the original exported attack vectors, not a runnable test harness. The executable local emulator suite is `tests/firestore.rules.emulator.mjs`, launched with the demo-only `firebase.audit.json`. Five tests exercise both successful operations and denied cross-user, malformed, orphaned, timestamp, ownership and counter mutations. Passing these tests does not establish that the same rules are deployed to production.

See [public-site audit](docs/AUDITORIA-SITE-2026-12-01.md) for HTTP/OAuth/push hardening, browser checks and outstanding launch validation.
