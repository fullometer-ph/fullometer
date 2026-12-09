# Security Specification & Payload-First TDD (`FullOMeter / PunoMeter`)

## 1. Data Invariants
1. **Zero Self-Assigned Privilege**: A normal authenticated user creating `users/{uid}` MUST have `role == 'Commuter'` and `approvalStatus == 'approved'`. Only `isAdmin()` can assign or approve `Dispatcher`, `Coop_Admin`, `LGU_Analyst`, or `System_Admin` roles.
2. **PII Isolation**: `email` and `phoneNumber` live strictly inside `users/{uid}/private/contact`, never in public `users/{uid}`, `occupancy_reports`, or `terminal_queues`. Only the owner (`request.auth.uid == uid`) or `isAdmin()` may read or write PII.
3. **Immutable Ownership & Timestamps**: `uid`, `reporterId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on every write.
4. **Verified Writer Mandate**: Writing to `occupancy_reports`, `terminal_queues`, or `portal_access_requests` requires a verified email (`request.auth.token.email_verified == true`) or verified phone OTP (`request.auth.token.phone_number != null`), unless acting as Guest Read-Only on public transit feeds.
5. **Strict Schema & Bounds**: Every document enforces `keys().hasAll(...) && keys().hasOnly(...)`, regex ID checks (`^[a-zA-Z0-9_\-]+$`, max 128 chars), bounded strings, and bounded arrays (`<= 25`).
6. **Guest Read-Only Transit Access**: Unauthenticated commuters can read `occupancy_reports` and `terminal_queues` filtered by valid non-empty `routeId` (`resource.data.routeId is string && resource.data.routeId.size() > 0 && resource.data.routeId.size() <= 64`) without hitting blanket reads.

## 2. The "Dirty Dozen" Attack Payloads (All MUST fail with `PERMISSION_DENIED`)
1. **Self-Role Escalation on Signup**: User creates `/users/attackerUid` with `{ role: 'System_Admin', approvalStatus: 'approved' }`.
2. **Profile Role Escalation Update**: Existing Commuter updates `/users/attackerUid` changing `{ role: 'Dispatcher' }` or `{ trustScore: 5.0 }`.
3. **Shadow Ghost Field Injection**: User creates `/occupancy_reports/rep1` adding unexpected field `{ isAdminOverride: true }`.
4. **Spoofed Reporter Identity**: User A creates `/occupancy_reports/rep2` with `{ reporterId: 'userB' }`.
5. **Unverified Email Admin Spoof**: Token has `email: 'pamadiaaa1@gmail.com'` with `email_verified: false` attempting admin approval on `/portal_access_requests/req1`.
6. **Cross-User PII Read**: Authenticated User A attempts `get` on `/users/userB/private/contact`.
7. **Self-Approving Portal Access Request**: User creates `/portal_access_requests/attackerUid` with `{ status: 'approved' }`.
8. **Non-Admin Portal Approval Update**: Non-admin Dispatcher attempts to update `/portal_access_requests/otherUid` to `{ status: 'approved' }`.
9. **ID Poisoning Attack**: Attacker attempts `create` on `/occupancy_reports/invalid!id$longer_than_allowed_or_bad_chars`.
10. **Denial-of-Wallet String Bloat**: Attacker sends 10,000-char `displayName` or `notes` string in `/portal_access_requests/uid`.
11. **Backdated Timestamp Forgery**: User submits `/occupancy_reports/rep3` with client-forged `createdAt` instead of `request.time`.
12. **Blanket User List Scrape**: Authenticated non-admin attempts `list` across `/users` or `/portal_access_requests`.
