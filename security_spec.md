# Security Specification & Payload-First TDD (`منصة المهر`)

## 1. Data Invariants
1. **Admin Authority**: Only the bootstrapped teacher email (`eh1329706@gmail.com` with `email_verified == true`) or UIDs explicitly listed in `/admins/{uid}` may create, update, or delete `/videos/{videoId}`, `/settings/{settingId}`, `/admins/{userId}`, or moderate `/reviews/{reviewId}`.
2. **User Profile & Theme Isolation**: Users can only read and write their own `/users/{userId}` document (`userId == request.auth.uid`), with strict field validation on `preferredTheme` hex colors.
3. **Comment Integrity & Master Gate**: Comments under `/videos/{videoId}/comments/{commentId}` require verified authentication (`email_verified == true`), an existing parent video (`exists(/databases/.../videos/$(videoId))`), `authorUid == request.auth.uid`, and `isTeacher == false` unless caller `isAdmin()`.
4. **Certificate Integrity**: Certificates under `/certificates/{certificateId}` can only be read by the earning student (`studentUid == request.auth.uid`) or admin, created only by the authenticated verified student for an existing video (`exists(/databases/.../videos/$(incoming().videoId))`), and are immutable once issued.
5. **Hidden Review Isolation**: Public reads on `/reviews/{reviewId}` are restricted to `isVisible == true` unless the caller `isAdmin()`.
6. **Temporal Integrity**: All `createdAt`, `updatedAt`, and `issuedAt` fields are validated against `request.time`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated video create**: Anonymous caller attempts `create` on `/videos/v1`.
2. **Student privilege escalation via `/admins`**: Non-admin signed-in student attempts `create` on `/admins/{ownUid}`.
3. **Shadow field on user profile**: Student creates `/users/{ownUid}` with extra ghost field `isAdmin: true`.
4. **Cross-user profile read/write**: Student A attempts `get` or `update` on `/users/{studentB_Uid}`.
5. **Comment identity spoofing**: Student A creates a comment with `authorUid: "studentB"` or `isTeacher: true`.
6. **Orphan comment injection**: Student creates a comment under `/videos/nonexistent_video_id/comments/c1`.
7. **Oversized ID poisoning**: Caller passes a 200-char ID or invalid characters (`../evil`) as `videoId`.
8. **Client-forged timestamp**: Student creates a comment or certificate with a backdated `createdAt`/`issuedAt` (`!= request.time`).
9. **Certificate spoofing for another student**: Student A creates `/certificates/c1` with `studentUid: "studentB"`.
10. **Certificate tampering**: Student attempts `update` on their existing `/certificates/c1` to alter `videoTitle` or `studentName`.
11. **Hidden review scraping**: Unauthenticated user or student queries `/reviews` where `isVisible == false`.
12. **Invalid hex theme poisoning**: Student writes `preferredTheme.bg: "javascript:alert(1)"` or non-hex string to `/users/{ownUid}`.
