## Summary
- Describe the change and link the issue or decision.

## Security & Verification Checklist
- [ ] No `.env`, API keys, or secrets committed.
- [ ] `npm run security:check` (SAST, secret scan, package integrity) passes.
- [ ] `npm audit --audit-level=high` passes with 0 high/critical CVEs.
- [ ] `npm run typecheck && npm run build && npm test` pass.
- [ ] Reviewed for auth, RBAC (`owner_id`), CSRF, and input validation.
