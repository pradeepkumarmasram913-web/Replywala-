// Security Rules Verification Specification for ReplyWala
// Verifies the Dirty Dozen adversarial payloads are rejected by firestore.rules.
export const dirtyDozenSecurityChecks = [
  { id: 1, name: 'Unauthenticated read on /users/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email write on /user_profiles/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Self-assigned role=admin on /users/{uid} create', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Cross-user list query on /conversations', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow ghost field on /saved_replies/{id}', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Invalid/oversized document ID on /conversations/{badId}', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'User modifying bonusCredits or dailyLimit on /usage_credits/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Spoofed createdAt timestamp != request.time', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Orphaned generated_replies referencing non-owned conversationId', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Non-owner PII read on /users/{otherUid}', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Non-admin write on /app_settings/pricing', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Non-admin update of status/adminNote on /feedback/{id}', expected: 'PERMISSION_DENIED' },
];
