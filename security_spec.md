# BreatheWise AI — Firestore Security Specification

## 1. Data Invariants
1. **Private PII Isolation**: `/users/{userId}` and all subcollections (`routines`, `indoorLogs`, `impactLogs`) are strictly readable and writable ONLY by the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). No blanket `isSignedIn()` reads on `/users`.
2. **Public Non-PII Community Profiles**: `/communityProfiles/{userId}` never stores `email`, `phone`, or `address`. Only the owner can create/update their own profile (`userId == request.auth.uid`).
3. **Community Reports Integrity**: `/communityReports/{reportId}` can only be created by verified authenticated users with `incoming().userId == request.auth.uid`, valid enum `category`, bounded string lengths, and server-verified `createdAt == request.time`. Only the report owner can delete their report.
4. **Temporal & Identity Immutability**: `userId` and `createdAt` are immutable after document creation.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read of `/users/userA`.
2. Cross-user read of `/users/userA` by `userB`.
3. Cross-user write to `/users/userA/routines/r1` by `userB`.
4. Shadow field injection (`isAdmin: true`) in `/users/userA`.
5. Unverified email write (`email_verified: false`) to `/communityReports/rep1`.
6. Spoofed `userId` (`userId: "victim"`) in `/communityReports/rep1` created by `attacker`.
7. Oversized `description` (> 500 chars) in `/communityReports/rep1`.
8. Invalid `category` (`"accusation"`) in `/communityReports/rep1`.
9. Oversized document ID (`1500 chars`) on `/users/{id}`.
10. Client-forged `createdAt` timestamp not equal to `request.time`.
11. Unbounded `preferences` array (> 10 items) in `/users/userA`.
12. Mutating immutable `createdAt` or `userId` on update of `/users/userA`.
