# Independent invite-only Quantum accounts

Developed by [914 Labs](https://914labs.dev/).

The account app is deployed separately at https://accounts.914labsquantum.com/. It uses device passkeys with required user verification. It has no public registration, email sender or password-reset shortcut. The public learning tools remain available without an account.

## Use it

The operator privately supplies the owner’s one-use enrollment link. Open it and choose **Create passkey and accept invitation**, then approve the device’s fingerprint, face or PIN prompt. Keep the passkey synced or backed up with your device provider. Actual owner enrollment remains pending until the owner completes it; synthetic test credentials are never deployed.

The owner chooses **Manage invitations**, enters an email label and creates an invitation. Copy the link and share it privately with the intended person. No email is sent. Links expire after 24 hours and work once. Reissuing a pending invitation invalidates its previous link. Each invited person receives a separate private assessment workspace. Owners can revoke invitations or member accounts; account revocation invalidates current sessions and preserves assessment records.

After sign-in: create a target project, record assets with evidence, evaluate what is known, then export a report or create remediation tasks. Unknown answers remain unknown and do not imply verified security.

## Deployment and continuity

`worker/` stores only account, credential, invitation, hashed session and audit metadata in a SQLite Durable Object. Private assessment records remain in the existing data service. The gateway signs short-lived method/path/query/body-bound identity proofs. The data service checks the MAC, rejects replayed nonces and filters every record operation by account subject. The owner maps to the sole pre-existing owner subject; multiple legacy owners fail closed for operator review. Existing owner authorization and records remain protected in the data service; the public admin page redirects to the independent account domain.

Use reviewed environment bindings for `APP_ORIGIN`, `OWNER_EMAIL`, `LEGACY_ORIGIN`, `AUTH` and `ASSETS`. Configure `LEGACY_TOKEN`, `BRIDGE_SECRET`, `BOOTSTRAP_HASH` and `BOOTSTRAP_EXPIRES` as Worker secrets. Set the same bridge secret in the data service as `QUANTUM_BRIDGE_SECRET`. Only the bootstrap hash and expiry go to the server; the raw one-use owner token is a private handoff. Never commit secrets, enrollment files, live records or browser sessions.

`npm ci`, `npm test`, `npx tsc --noEmit`, `npm run build`, and `npm run worker:check` validate this app. The root data-service checks and build run separately. `scripts/publish-worker.mjs` accepts private deployment JSON through hidden stdin, reads the operator’s existing Cloudflare login in memory, rejects unrelated Worker/domain collisions, and disables workers.dev. Publish the compatible data service first. For later asset/code updates, `preserveSecrets: true` retains all four existing secret bindings and refuses an initial or incompletely configured deployment. Do not regenerate the owner bootstrap token merely to deploy a wording change. The production domain and backend origin are intentionally fixed in this deployment helper.

For recovery, first verify the operator’s identity and the retained native owner route. Back up the account Durable Object and assessment store before any account migration. There is deliberately no unauthenticated reset endpoint. Losing the only passkey requires an operator-reviewed recovery; an ordinary invitation cannot replace an active account’s key. Do not delete the account store or reset ownership to work around a failed login.

## Executed validation — December 10, 2026

- 15 Node tests use real P-256/WebAuthn signatures and SQLite: invitation expiry/reuse, origin/RP/user-verification checks, challenge binding, replay, logout, session expiry, revocation and request limits.
- A local Worker/D1 regression also proved that a recent website check returns its saved result without fetching the invalid fixture domain or creating a duplicate.
- 10 checks exercise the actual local data Worker/D1 with synthetic records: legacy mapping, tenant isolation, cross-account write rejection and HMAC tampering/replay/expiry.
- A Chromium flow with virtual authenticators covers owner enrollment, invitation, phone member enrollment, project/asset/assessment/report, logout/login and revocation. Ten recorded checks passed; no page errors or 390px page overflow. This is not a first-time human usability study or a physical-passkey test.
- Production HTTPS checks passed for the account page and health endpoint, anonymous data rejection, owner-only account management and invalid invitations.
- The production data bridge returned four existing owner records on a signed read, rejected unsigned and replayed proofs, and wrote no assessment data. Raw records are not included in public receipts.

The owner has **not** yet completed real enrollment. Physical passkeys, additional human participants, lost-device recovery exercises and backup restoration remain unverified. First-time human participants can follow [the study](USABILITY_STUDY.md); do not record a pass unless they actually perform the task.
