# Measured website assessment — December 10, 2026

Developed by [914 Labs](https://914labs.dev/).

The public assessment at https://accounts.914labsquantum.com/reports/914labs-dev records actual certificate-verified observations of 914labs.dev. It is a saved measurement, not a live scan or a security certification.

At `2026-12-10T16:22:41Z`, OpenSSL 4.1.1 accepted TLS 1.2 with `ECDHE-ECDSA-CHACHA20-POLY1305` and TLS 1.3 with `TLS_AES_256_GCM_SHA384`. The normal TLS 1.3 handshake and the explicit hybrid probe both reported `X25519MLKEM768`. Certificate chain and hostname verification stayed enabled. The leaf certificate uses `id-ecPublicKey` / `prime256v1`, signed with `ecdsa-with-SHA256`, and expires February 28, 2027 at 10:48:42 UTC. These authentication algorithms are separate from hybrid key exchange.

One HTTPS root response returned HTTP 200 with CSP, MIME-sniffing protection, a referrer policy and a permissions policy. HSTS was not present on that response; the report asks for policy review rather than claiming an exploit. Revocation, legacy TLS, other CDN edges, QUIC, application storage, backups, internal services, data lifetime and supplier readiness remain unassessed. No website configuration was changed.

## Use the result

Read the report without an account. In an invited account, choose **Save assessment to my workspace**. The app reuses or creates the 914labs.dev project and atomically saves the report plus four inventory entries. Repeating the action does not duplicate records. Imported assets await review; an unmeasured secrecy lifetime stays **Unknown** through the UI and C-BOM export/import, rather than becoming zero years. A report for another hostname or another account’s project is rejected.

A generic JSON import also accepts the runner’s structured format in an authorized project. The server validates it and strips imported verification authority. Imported report claims remain evidence for review, not authentication of the scanner’s origin.

## Run another authorized measurement

Use an existing supported OpenSSL installation and a fresh output directory:

```sh
python3 scripts/tls_assessment.py YOUR_AUTHORIZED_HOST --output /path/to/new/measurement
```

The runner resolves all addresses first, rejects nonpublic addresses, pins the connection to one selected address and verifies the intended hostname. It uses bounded subprocesses, tests only port 443, does not follow redirects and saves no TLS session keys. Unsupported or incomplete probes remain inconclusive. It does not install a scanner, load an AI model or run exploit checks. The report renderer’s publication destination is explicitly limited to this approved 914labs.dev example.

The method follows [OpenSSL s_client](https://docs.openssl.org/4.1/man1/openssl-s_client/) and [OpenSSL group documentation](https://docs.openssl.org/3.6/man3/SSL_CTX_set1_curves/). Authentication and key exchange are distinct in [TLS 1.3](https://www.rfc-editor.org/rfc/rfc8446).

## Executed validation

- 14 core/measurement tests passed, including unknown lifetime preservation and hybrid-group classification.
- Four Python tests passed; a real disposable TLS server proved trusted-chain success, wrong-hostname rejection and untrusted-certificate rejection.
- All 15 existing WebAuthn/SQLite tests passed.
- Six actual local Worker/D1 checks passed: atomic import, stripped verification authority, idempotence, account isolation, hostname matching and no partial writes for invalid input.
- A real local browser flow with a virtual passkey passed private import/export, duplicate protection, unknown lifetime display, public report viewing and a 390px phone-width check. The report’s initial extensionless asset redirect was corrected before publication. Viewport screenshots were inspected; a full-page Chrome capture produced repeated compositor tiles, so that capture was not treated as reliable layout evidence.
- Root/account typechecks, builds and Worker dry-run passed. Production verification and CI results are recorded separately after deployment; do not infer a pass merely from these local checks.

Measurements cover public website transport. No production owner enrollment, human usability acceptance, physical microphone behavior, model training or model accuracy is established by this work.
