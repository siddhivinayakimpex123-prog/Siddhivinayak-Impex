# Security Specification — Sri Siddhi Vinayak Impex

## 1. Data Invariants
1. Only the verified store admin (`siddhivinayakimpex123@gmail.com` with `email_verified == true`, or a UID in `/admins/{uid}`) may create, update, or delete `/products`, `/brands`, `/categories`, `/subcategories`, `/banners`, or `/storeSettings`.
2. Users cannot assign themselves `'admin'` in `/users/{uid}` during creation or update.
3. User profiles and orders are isolated to `request.auth.uid == owner` or `isAdmin()`. No blanket `list` access exists for PII collections.
4. Every document ID matches `^[a-zA-Z0-9_\-]+$` and is at most 128 characters.
5. Every string and array field has strict size bounds. Image arrays hold at most 4 compressed image entries (`<= 120000` chars each).
6. Completed (`delivered`) and `cancelled` orders are locked from further status changes unless overridden by an admin.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unverified Admin Email Spoof**: Write to `/products/p1` with `email: "siddhivinayakimpex123@gmail.com"` and `email_verified: false` -> `PERMISSION_DENIED`.
2. **Customer Product Create**: Authenticated non-admin creates `/products/p1` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Role**: New user creates `/users/{uid}` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
4. **Role Escalation Update**: Existing user updates `/users/{uid}` setting `role: "admin"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection on Product**: Admin creates `/products/p1` with extra key `shadowFlag: true` -> `PERMISSION_DENIED`.
6. **Oversized ID Poisoning**: Admin creates `/products/<150-char-id>` -> `PERMISSION_DENIED`.
7. **Oversized Image Array**: Admin creates `/products/p1` with 10 images -> `PERMISSION_DENIED`.
8. **Negative Price Injection**: Admin creates `/products/p1` with `price: -50` -> `PERMISSION_DENIED`.
9. **Other User Profile Read**: Customer A calls `get /users/customerB` -> `PERMISSION_DENIED`.
10. **Order Owner Spoofing**: Customer A creates `/orders/o1` with `userId: "customerB"` -> `PERMISSION_DENIED`.
11. **Non-Admin Order Status Hijack**: Customer A updates `/orders/o1` with `status: "delivered"` -> `PERMISSION_DENIED`.
12. **Blanket Order List Scraping**: Customer A runs unfiltered `list /orders` -> `PERMISSION_DENIED`.
