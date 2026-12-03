# Security Specification & Payload-First TDD (`LED Pixel Pattern Studio`)

## 1. Data Invariants
1. **Strict Admin-Only Writes**: Only a verified administrator (`request.auth.token.email_verified == true` and either matching the bootstrapped owner email or present in `/admins/{uid}`) may create, update, or delete `/patterns`, `/videos`, `/screenshotImports`, or `/ledSizes`.
2. **Public Read-Only Isolation**: Unauthenticated visitors and non-admin signed-in users can ONLY `get` and `list` documents in `/patterns` and `/videos` where `resource.data.status == 'Published'`. Draft patterns, Draft videos, and all `/screenshotImports` and `/admins` documents are strictly unreadable to non-admins.
3. **Immutable Ownership & Creation Time**: `ownerUid` and `createdAt` must match `request.auth.uid` and `request.time` on creation and cannot be altered on update.
4. **Strict Payload Bounding**: All document IDs match `^[a-zA-Z0-9_\\-]+$` (`<= 128` chars), all strings have strict `.size()` bounds, `pixels` array is bounded (`1..2500` elements, `pixels[0] is string`), and `keys().hasOnly(...)` rejects shadow fields.
5. **No Client Self-Promotion**: `/admins/{adminUid}` allows zero client writes (`create`, `update`, `delete` all `false`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated Pattern Create**: Anonymous/public client attempts `create` on `/patterns/p1`.
2. **Non-Admin Signed-In Pattern Update**: Authenticated non-admin user attempts `update` on a published pattern.
3. **Unverified Email Admin Spoof**: User with `email_verified: false` claiming admin email attempts `create` on `/patterns/p2`.
4. **Public Draft Pattern Read**: Unauthenticated visitor attempts `get` on `/patterns/draft1` (`status: 'Draft'`).
5. **Unfiltered Pattern List Query**: Public visitor runs `list` on `/patterns` without `where('status', '==', 'Published')`.
6. **Shadow Ghost Field Injection**: Admin attempts `create` on `/patterns/p3` with extra ghost key `isSuperVerified: true`.
7. **ID Poisoning Attack**: Admin attempts `create` on `/patterns/bad..id$with/slashes`.
8. **Client-Forged Timestamp**: Admin attempts `create` on `/patterns/p4` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
9. **Owner UID Spoofing**: Admin attempts `create` on `/patterns/p5` with `ownerUid: "someone-else"`.
10. **Public Screenshot Import Read/Write**: Public visitor attempts `get` or `create` on `/screenshotImports/imp1`.
11. **Public Video Delete/Update**: Non-admin attempts `delete` or `update` on `/videos/vid1`.
12. **Self-Assigned Admin Escalation**: Non-admin user attempts `setDoc` on `/admins/{theirUid}` with `{ role: 'admin' }`.
