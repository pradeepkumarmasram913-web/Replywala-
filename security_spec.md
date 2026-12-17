# ReplyWala Firestore Security Specification

## 1. Data Invariants
1. **Identity Isolation**: Every user-owned document (`users/{userId}`, `user_profiles/{userId}`, `usage_credits/{userId}`, `subscriptions/{userId}`, `conversations/{id}`, `generated_replies/{id}`, `saved_replies/{id}`, `feedback/{id}`) strictly enforces `userId == request.auth.uid` (or `uid == request.auth.uid`) and verified authentication (`request.auth.token.email_verified == true`).
2. **No Self-Assigned Privileges or Credits**: Regular users cannot create `users` with `role: 'admin'`, cannot elevate `role`, `plan`, or `status`, and cannot increase `dailyLimit` or `bonusCredits` in `usage_credits`.
3. **Immutable Ownership & Creation Timestamps**: `uid` / `userId` and `createdAt` are immutable once written; all `createdAt`/`updatedAt` timestamps must match `request.time`.
4. **Relational Integrity**: Every `generated_replies` document must reference an existing `conversationId` owned by the same `request.auth.uid`.
5. **PII Protection**: Emails in `users` and `feedback` are readable only by the owner or a verified Admin (`pradeepkumarmasram913@gmail.com` or `admins/{uid}` document).

## 2. The Dirty Dozen Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read of `/users/user1`
2. Unverified email write (`email_verified: false`) to `/user_profiles/user1`
3. Self-escalation on create: `/users/user1` with `{ role: "admin" }`
4. Cross-user list scrape on `/conversations` without matching `userId == request.auth.uid`
5. Shadow field injection on `/saved_replies/s1` with extra `{ isFeatured: true }`
6. Oversized document ID poisoning (>128 chars or invalid chars) on `/conversations/{badId}`
7. Self-credit tampering on `/usage_credits/user1` modifying `bonusCredits` or `dailyLimit`
8. Spoofed timestamp on `/conversations/c1` where `createdAt != request.time`
9. Orphaned `/generated_replies/r1` pointing to non-existent or another user's `conversationId`
10. Non-owner `get` on `/users/otherUser` (PII leak test)
11. Unprivileged user modifying `/app_settings/pricing`
12. Unprivileged user updating `status` or `adminNote` on `/feedback/f1`
