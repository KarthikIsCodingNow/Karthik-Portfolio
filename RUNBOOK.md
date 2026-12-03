# Incident Response Runbook & Operations Guide

## 1. Health & Readiness Monitoring
- **Liveness**: `GET /healthz` → `200 { "status": "ok" }`
- **Readiness**: `GET /readyz` → `200 { "status": "ready" }` (verifies SQLite `SELECT 1` and upload directory read/write access; returns `503` if degraded).
- **Telemetry**: Structured JSON logs emitted to stdout/stderr (`http_telemetry`, `login_success`, `login_failed_bad_password`, `account_locked`, `certificate_created`) with secrets and PII redacted.

## 2. Database Backup & Disaster Recovery
- **RPO Target**: 24 hours (daily automated cron calling `npm run backup:db`).
- **RTO Target**: 30 minutes (restore latest verified `.db` + `.sha256` from `./storage/backups/` or off-box encrypted object storage).
- **Create verified snapshot**:
  ```bash
  npm run backup:db
  ```
- **Verify backup checksum & restore**:
  ```bash
  shasum -a 256 -c storage/backups/portfolio-<timestamp>.db.sha256
  cp storage/backups/portfolio-<timestamp>.db storage/portfolio.db
  ```
- Run a restore verification test at least quarterly.

## 3. Incident Playbooks

### A. Admin Lockout or Auth Compromise
1. Inspect tamper-evident audit chain via `/admin` (`HASH CHAIN: VERIFIED`) or `GET /api/admin/audit-logs/export`.
2. Rotate admin password and clear lockout immediately:
   ```bash
   npm run bootstrap:admin
   ```
3. Rotate `SESSION_SECRET` and `CSRF_SECRET` in your secrets manager/vault and restart the server (invalidates all active cookies/sessions).

### B. Suspected Secret Exposure
1. Immediately rotate `SESSION_SECRET`, `CSRF_SECRET`, and admin password.
2. Disable & re-enroll TOTP MFA in `/admin` (`06 // TWO-FACTOR AUTHENTICATION`).
3. Audit `git log` and CI secret scan (`npm run security:check`).

### C. High/Critical Dependency CVE
1. Run `npm audit --audit-level=high` and regenerate CycloneDX SBOM (`npm run sbom`).
2. Update pinned package version in `package.json`, regenerate `package-lock.json`, open a PR so CI runs SAST + SCA + tests before merging.

## 4. Post-Mortem Template
- **Incident ID / Date (UTC)**:
- **Severity / Customer Impact**:
- **Timeline (Detection → Mitigation → Resolution)**:
- **Root Cause**:
- **Action Items (Preventive Controls & Owners)**:

## 5. Cloud & Compliance Hosting Boundary
- For enterprise compliance (SOC 2 Type II, ISO 27001, HIPAA BAA, GDPR residency), deploy the pinned `Dockerfile` to your own AWS/GCP/Azure account in the required compliance region, inject secrets from AWS Secrets Manager / HashiCorp Vault, place Cloudflare WAF + TLS termination in front of `nginx.conf`, and ship stdout logs + `GET /api/admin/audit-logs/export` to your SIEM for 7-year retention.
