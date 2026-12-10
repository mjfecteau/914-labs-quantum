# Public source release — December 10, 2026

Hosted tools: https://914labsquantum.com/tools. Developed by [914 Labs](https://914labs.dev/).

The Bitcoin address inspector and browser-only ML-KEM learning demo now have examples, clear results, reset controls and phone layouts. The inspector exports JSON observations. Neither needs an account. The private assessment workspace now uses independent, invite-only passkey accounts at https://accounts.914labsquantum.com/.

Verification: 10 core tests, TypeScript checking, native Sites build and two Playwright desktop/phone flow tests passed. Browser checks include keyboard submit, invalid/stale input, real JSON download, ML-KEM round trip, contrast, overflow and no application data submissions or record writes. The live hosting platform issues its own Cloudflare challenge request; the browser test records this separately from tool requests. Hosted `/tools` returned 200; anonymous `/api/admin` returned 401 without records. The same two flows also passed against the deployed custom domain, including the visible 914 Labs developer credit. These checks do not constitute an independent security audit.

This public export is based on hosted source commit `4a5538510deff0d5e95a6741d494fd2efb5e91ba`. It omits live hosting identity and private runtime data. The owner allowlist and matching test fixture are replaced with `owner@example.invalid`. Set your own reviewed owner configuration and Sites project identity before deployment; never remove authorization to bypass a sign-in prompt. The retained native owner route remains protected for continuity. New account onboarding uses the separate passkey gateway described in accounts/README.md.

Use Node >=22.13, `npm ci`, then `npm run dev`. Run `node --experimental-strip-types --test tests/core.mjs`, `npx tsc --noEmit`, and `python tests/usability.py` against a loopback preview after installing `tests/requirements.txt` and Playwright Chromium. Local Vite development uses `hosting.example.json` for its DB binding. Sites publication requires your own `.openai/hosting.json` and `site-identity.json`; these live identity files are deliberately excluded.

Bootstrap 5.3.9 and existing third-party license notices are preserved.

---

# 914 Labs Quantum / Quantum Scan

Quantum Scan is a private assessment workspace with a public, original post-quantum cryptography explainer. Developed by 914 Labs (https://914labs.dev/).

## Working scope

- Independent invite-only passkeys, eight-hour hashed sessions, owner-managed invitations and revocation, per-account D1 records and same-origin mutations. The protected native owner route remains available for continuity.
- Public DNS / HTTPS root-path observations and security-header review. Redirects are recorded and not followed; no arbitrary ports or paths.
- Local source-text algorithm discovery. Source text stays in the browser; candidate metadata is saved only after user selection.
- Cryptography Bill of Materials: manual entry, editing, import, CycloneDX 1.6 export.
- Six-control readiness assessment with explicit methodology and unknown coverage. Prioritized findings, remediation owners/dates/status and recorded retest evidence.
- Normalized external-runner evidence import; see public/runner-contract.json. This contract is not a native SSLyze output adapter.
- Browser-only ML-KEM-768 / HKDF / AES-GCM learning demonstration; not a production protocol or peer-authentication implementation.
- Browser-only Bitcoin address checksum and script-type inspection; no blockchain node, balance lookup, private keys or signing.
- Downloadable reports and AI review packets. No model provider is configured; no automated AI decisions or remote changes are performed.

## Release status

Private beta / release candidate for the above scope. No independent audit or NIST certification is claimed. A readiness percentage is not a target safety score. Quantum Vault, Sign and Wallet remain separate future products.

## Local development

Use Node >=22.13. Follow the Sites portable setup and installation scripts. Set npm_config_cache to a writable task-local cache if the machine's external-drive cache is unavailable. npm run dev starts a loopback preview. The starter simulates a seedy@sites.test identity only in development. Production accepts only the configured owner email and platform identity. Changing owner membership requires an intentional source/configuration review; email is only the allowlist check, while records use the stable platform user ID.

Run npm run db:generate for new schema changes. Existing migrations are immutable. Build with the Sites build helper; apply pending local D1 SQL through Wrangler using dist/server/wrangler.json. Sites applies hosted migrations on publication.

Tests: node --experimental-strip-types --test tests/core.mjs; npx tsc --noEmit. Browser QA includes public and admin layouts, source/inventory workflows, assessment saving, remediation saving, Bitcoin parsing and the ML-KEM round trip. Test data belongs only to the local database.

## Diagnostic runner integration

The next separate service should run pinned SSLyze/testssl.sh versions in an isolated Linux container. Authenticate job submission, validate authorized targets, block private/reserved destinations at connection time, pin resolved public IPs, revalidate redirects, enforce resource/time limits and preserve raw reports outside browser bundles. Normalize actual measured evidence into the documented import contract. Do not mark post-quantum support unless the group was actually negotiated. The current hosted baseline cannot enumerate TLS versions, certificates, ciphers or negotiated PQ groups.

## Before broader customer release

Review authentication and tenant isolation with a second account; complete independent application security review; add the diagnostic runner and native report adapters; add audit history, retention/backup/restore verification, production rate limits and support processes. Add account onboarding only after the access model is reviewed. Do not route customer keys or seed phrases through the app.

## Repository and data boundaries

The private Sites source repository is the authoritative hosting repository. Runtime D1 data, secrets, cookies, node_modules and local development state are excluded from source. Working checkouts and build packages are not independent verified backups. Public source repositories in the tool directory are links with explicit integration/license status, not bundled or implicitly licensed implementations.
