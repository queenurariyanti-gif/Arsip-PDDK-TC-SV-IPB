# Security Specification — Arsip Pendikab

## 1. Data Invariants
1. **Default-Deny & Verified Google Auth**: Every collection requires `request.auth != null` and `request.auth.token.email_verified == true`. Unauthenticated callers cannot read or write any document.
2. **Role-Based Access Control (RBAC)**:
   - `isBootstrappedAdmin()` recognizes `nurariynti@gmail.com` only when `email_verified == true`.
   - `isAdmin()` verifies `isBootstrappedAdmin()` OR existence of `/admins/{request.auth.uid}`.
   - `isPengurus()` verifies `isAdmin()` OR a matching document in `/authorizedEmails/{emailKey(email)}` where `data.email == email.lower()`.
3. **Immutable Ownership & Server Timestamps**: On creation, `ownerId == request.auth.uid`, `createdAt == request.time`, and `updatedAt == request.time`. On update, `ownerId` and `createdAt` cannot change and `updatedAt == request.time`.
4. **Strict Keys & Validation Blueprints**: Every write passes a dedicated `isValid[Entity]()` helper enforcing exact allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), strict types, bounded string lengths, regex formats for `periodId` / dates / IDs, and bounded array lengths.
5. **PII Isolation**: Member contact details (`email`, `phone`, `address`) live exclusively in `/members/{memberId}/private/contact` gated by `isPengurus()` and parent existence check (`exists(...)`).
6. **Master Gate for Subcollections**: Attendance documents under `/meetings/{meetingId}/attendance/{memberId}` require the parent meeting document to exist and enforce `isPengurus()`.
7. **Admin-Only Governance**: Only `isAdmin()` may modify `/settings/workspace` (including `editPinHash`, `activePeriodId`, `periods`), `/authorizedEmails/*`, or `/admins/*`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read of `/members`** -> `PERMISSION_DENIED` (auth gate).
2. **Unverified email spoof (`email: "nurariynti@gmail.com", email_verified: false`) writing `/settings/workspace`** -> `PERMISSION_DENIED` (`email_verified == true` enforced).
3. **Non-pengurus signed-in Google user listing `/letters`** -> `PERMISSION_DENIED` (`isPengurus()` enforced).
4. **Shadow field injection (`isAdmin: true`) on `/members/{id}` create** -> `PERMISSION_DENIED` (`hasOnly` enforced).
5. **Owner ID spoofing (`ownerId: "victim-uid"`) on `/programs/{id}` create** -> `PERMISSION_DENIED` (`ownerId == request.auth.uid`).
6. **Client-forged timestamp (`createdAt: 2020-01-01`) on `/letters/{id}` create** -> `PERMISSION_DENIED` (`createdAt == request.time`).
7. **Oversized ID poisoning (150-char doc ID) on `/members/{id}`** -> `PERMISSION_DENIED` (`isValidId` <= 128).
8. **Value poisoning (`score: 999` or string score) on `/programs/{id}` update** -> `PERMISSION_DENIED` (`isValidProgram` checks `0 <= score <= 100`).
9. **Unauthorized PIN hash overwrite by regular pengurus on `/settings/workspace`** -> `PERMISSION_DENIED` (`isAdmin()` required).
10. **Self-promotion write to `/admins/{uid}` by regular pengurus** -> `PERMISSION_DENIED` (`isAdmin()` required).
11. **Orphan attendance write to `/meetings/nonexistent/attendance/m1`** -> `PERMISSION_DENIED` (parent `exists()` gate).
12. **Array bombing (50 items in `responsibilities`) on `/jobdesks/{id}`** -> `PERMISSION_DENIED` (`size() <= 20` enforced).
