# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants

1. **Root Profile Integrity (`/users/{userId}`)**:
   - Every user profile document ID `{userId}` must equal `request.auth.uid`, and `request.auth.token.email_verified == true`.
   - `uid` must match `request.auth.uid` and is immutable after creation.
   - `createdAt` must equal `request.time` on create and is immutable; `updatedAt` must equal `request.time` on create and update.
2. **Master Gate & Ownership (`/users/{userId}/products|sales|transactions/{docId}`)**:
   - All subcollection writes and reads require `request.auth != null`, `request.auth.token.email_verified == true`, and `request.auth.uid == userId`.
   - On `create`, the parent `/users/{userId}` document must exist (`exists(...)`), `incoming().ownerId == request.auth.uid`, and `incoming().createdAt == request.time`.
   - On `list`, `resource.data.ownerId == request.auth.uid` is enforced directly in rules.
   - On `update`, `ownerId` and `createdAt` are immutable, and only allowlisted fields for the named action may change via `affectedKeys().hasOnly(...)`.
3. **Path Variable & Payload Size Hardening**:
   - Document IDs (`userId`, `productId`, `saleId`, `transactionId`) must match `^[a-zA-Z0-9_\\-]+$` and have length `<= 128`.
   - Every string field has explicit `.size()` bounds; numeric fields (`price`, `amount`, `sortOrder`, `created`) are bounded within safe ranges.

## 2. The "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)

1. **Unauthenticated read/write**: Read or write `/users/alice/products/p1` with `auth == null`.
2. **Unverified email write**: Create `/users/alice/products/p1` with `email_verified: false`.
3. **Cross-tenant read/write**: User `bob` attempts to read or create `/users/alice/products/p1`.
4. **Owner spoofing on create**: User `alice` creates `/users/alice/products/p1` with `ownerId: "bob"`.
5. **Shadow / ghost field injection**: User `alice` creates `/users/alice/products/p1` with extra key `isAdmin: true`.
6. **Orphaned subcollection create**: User `alice` creates `/users/alice/sales/s1` before `/users/alice` exists.
7. **ID poisoning**: User `alice` creates `/users/alice/products/bad..id` or a 300-character ID.
8. **Type poisoning on price/amount**: User `alice` sets `price: "8000"` (string instead of int) or `amount: -500`.
9. **Oversized string / Denial-of-Wallet**: User `alice` sets `name` > 60 chars or `image` > 300,000 chars or `rawMessage` > 1,000 chars.
10. **Immutable field tampering on update**: User `alice` updates `ownerId` or `createdAt` on `/users/alice/products/p1`.
11. **Client-forged timestamp**: User `alice` sets `createdAt` or `updatedAt` to a past timestamp instead of `request.time`.
12. **Blanket list scraping**: User `bob` lists `/users/alice/transactions` without matching `ownerId`.
