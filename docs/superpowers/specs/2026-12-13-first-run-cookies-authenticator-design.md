# First-run cookie and authenticator reliability design

**Date:** December 13, 2026  
**Application:** 0.3.1  
**Branch:** `dev/0.3.1-incomplete`  
**Tracked issues:** NEXT-08 and NEXT-09  
**Status:** Approved design; implementation and owner verification complete

## Purpose

Make first administrator setup safe to complete in a normal browser. Studio must explain and verify its cookie requirement before creating identity state, enroll authenticators using standard interoperable data, present a locally generated QR code by default, and let an interrupted enrollment resume without account recovery.

This is a development-only workflow for synthetic data. It does not change the project schema, recovery-key rules, session cryptography, password policy, or release and engineering-approval gates.

## Observed behavior and evidence

### Cookie interruption

The current service inserts the administrator row during `POST /setup`, before authenticator enrollment and before the browser confirms that it stored the session cookie returned by `POST /factor`. If cookies are blocked, the account can exist while the browser remains signed out. After a refresh, setup is no longer available because the service checks whether any identity user exists.

The recovery key and backup codes are generated only when authenticator enrollment finishes. An interruption before that point produces no recovery kit. The owner reported that no `Studio-recovery.txt` file exists.

### Authenticator interoperability

The owner tried codes from both Google Authenticator and Microsoft Authenticator; Studio rejected both. This establishes a Studio-side interoperability or challenge-handling failure, not an app-specific preference problem.

`server/factors.ts` currently maps 32 random bytes directly to 52 Base32 characters. This encodes 260 character bits for a 256-bit key and leaves four random unused padding bits. The encoding is not canonical RFC 4648 Base32. The existing RFC 6238 test uses a canonical 32-character secret, while browser enrollment tests calculate expected codes with Studio's own `otp` function. Those tests cannot detect disagreement with independent authenticator applications.

An independent Python standard-library Base32/HMAC calculation matched Studio for one sampled noncanonical 52-character secret and time step. Canonical secret generation is therefore a concrete correction and the leading compatibility hypothesis, not proof that it is the only cause. Implementation tests must also cover challenge expiry, attempts, and time-window behavior without assuming the encoding is the sole possible defect.

### Separate launcher failure

The launcher can remain on “Waiting for local storage to finish. Please try closing again.” after its service has exited. During diagnosis, no process listened on port 4317 and the remaining Node process belonged to another application. This stale launcher state is NEXT-10 and is outside this design's implementation scope.

## Goals

1. Prove that the browser can return a non-sensitive Studio cookie before administrator creation or authenticator enrollment.
2. Show a clear cookie requirement and recovery action instead of allowing a half-completed first run.
3. Use canonical, independently decodable authenticator enrollment data.
4. Make QR scanning the default enrollment path and retain manual entry as a fallback.
5. Preserve existing sign-in, MFA, backup-code, recovery, authorization, and origin checks.
6. Explain how to resume an interrupted first enrollment using the administrator credentials already created.
7. Add regression tests that do not derive their expected authenticator result solely from production code.

## Non-goals

- No browser setting will be changed programmatically. Web pages cannot open a native first-party cookie permission prompt or enable cookies on the user's behalf.
- No authentication bypass, password reset without the required proof, recovery-key recovery, or deletion of the interrupted profile.
- No external QR image service, remote authenticator service, telemetry, or secret transmission.
- No change to installed 0.1.1 or 0.3.0 profiles and no owner-PC installation.
- No NEXT-07 launcher clipboard or NEXT-10 launcher shutdown-state implementation in this design; both remain separately tracked in the 0.3.1 batch.
- No merge, release, schema migration, or professional engineering approval.

## Cookie round-trip design

### Service probe

Extend `GET /api/v1/session` to return a `cookies` boolean alongside `setup` and `user`.

When the request does not contain the Studio probe cookie, the service returns `cookies: false` and sets a non-sensitive, port-specific probe cookie. When a subsequent request returns that probe value, the service reports `cookies: true`.

The probe mirrors the session cookie's transport boundaries:

- `HttpOnly`
- `Secure`
- `SameSite=Strict`
- `Path=/api/v1/`
- port-specific name separate from the authentication cookie
- fixed non-secret value; it is a transport check, never an authorization credential

The session response continues to report the actual authenticated user independently of the probe result. A missing probe never revokes an existing valid session.

### Server-side enforcement

Before processing `POST /setup`, `POST /login`, or `POST /factor`, require the valid probe cookie. If it is absent, return **412 Precondition Failed** before deriving passwords, inserting an account, creating or consuming a factor challenge, enrolling a factor, or creating a session.

The server check is essential even when the browser UI performs the same check. It prevents direct or stale clients from creating identity state without demonstrating cookie round-trip support.

Keep the existing **428** response for administrator reauthentication distinct from the new **412** cookie response. Preserve all current origin, content-type, rate-limit, lockout, credential, factor, and authorization checks.

### Browser flow

After each initial session request that reports `cookies: false`, the browser immediately requests the session once more. The second request distinguishes a newly issued probe from rejected cookies without showing a false warning on the first load.

If the probe still fails:

- Replace the credential or factor form with **Allow cookies to continue**.
- Explain that Studio uses a local cookie only to keep the workspace signed in.
- Show the exact current local origin, normally `http://127.0.0.1:4317`.
- Tell the user to allow cookies for that site in browser settings, then select **Check again**.
- Keep **Check again** keyboard accessible and prevent duplicate submissions while checking.
- Do not show administrator creation, sign-in, recovery, or factor controls until the check succeeds.

A successful retry reloads the current session state and reveals the appropriate form without restarting Studio. The existing final session confirmation remains in place as defense in depth.

Map HTTP 412 to the same cookie instruction. Do not misreport it as invalid credentials, an unavailable service, or an administrator reauthentication requirement.

## Interrupted-enrollment guidance

When setup is no longer available and a signed-out local user sees **Sign in**, add concise guidance:

> If administrator setup was interrupted, sign in with the username and password you created to continue authenticator enrollment.

The existing service already creates a fresh enrollment challenge when the account has no saved factor. Preserve that behavior. Do not expose whether a particular username exists, reveal a factor secret for an already-enrolled account, or bypass verification.

If an account has completed factor enrollment, normal sign-in continues to require its current authenticator code or an unused backup code. Recovery rules remain unchanged.

## Canonical authenticator enrollment

Generate a fresh secret from **20 cryptographically random bytes** and encode it as **32 canonical RFC 4648 Base32 characters** using the existing `ABCDEFGHIJKLMNOPQRSTUVWXYZ234567` alphabet. Twenty bytes produce exactly 32 characters with no padding characters and no nonzero unused bits.

Do not reuse a pending secret after its challenge expires or after enrollment succeeds. Existing enrolled factors must continue to work; do not rewrite or migrate their encrypted secrets.

Construct a standard enrollment URI containing:

- scheme `otpauth://totp/`
- label `Fire Alarm Design Studio:<username>`
- `secret=<canonical secret>`
- `issuer=Fire Alarm Design Studio`
- `algorithm=SHA1`
- `digits=6`
- `period=30`

Percent-encode label and issuer components correctly. Return the enrollment URI only with a new enrollment challenge; never return it for an account with an enrolled factor.

## QR presentation

Render the enrollment URI as an SVG QR code in the browser using a pinned, locally bundled QR library. The application must not request a QR image from another origin.

The enrollment screen shows:

1. **Scan with your authenticator app** as the primary instruction.
2. A visible QR code with an accessible label that does not contain the secret.
3. A collapsed **Can’t scan the QR code?** disclosure containing the manual Base32 key.
4. The existing six-digit verification field and **Verify** action.

The QR code and manual key represent the same secret. Treat both as credentials: do not log them, add them to screenshots or test artifacts, persist them in browser storage, or expose them after enrollment. Use no secret value in the QR accessible name.

The existing three-minute challenge, attempt bound, six-digit verification, recovery-kit download, and final session-cookie confirmation remain in force.

## Error handling

- **Cookie probe missing or rejected:** HTTP 412 and the cookie-continuation UI; no identity mutation.
- **Service unavailable:** retain the existing distinct service-unavailable message and do not blame credentials.
- **Invalid username or password:** retain generic credential failure behavior and lockout limits.
- **Expired, exhausted, or invalid factor challenge:** retain generic verification failure and require a fresh sign-in challenge when necessary. Add focused tests for these cases so they are not confused with app incompatibility.
- **Enrollment succeeds but final session confirmation fails:** retain the explicit cookie error; server-side preflight should make this exceptional rather than a normal first-run path.
- **Recovery kit absent:** do not suggest that recovery can proceed without the required key and proof.

## Test strategy

### Node service tests

Add failing tests before implementation for:

- first session response issuing a probe and reporting `cookies: false`;
- second request with the probe reporting `cookies: true`;
- setup, login, and factor returning 412 without the probe;
- rejected setup without a probe leaving `identity.users` empty;
- setup with a valid probe preserving existing enrollment behavior;
- existing authenticated sessions remaining valid without a probe;
- 20-byte secrets producing exactly 32 canonical Base32 characters across leading-zero and random vectors;
- independent RFC 4648 decoding of generated secrets to the original bytes;
- independent HMAC-SHA1 RFC 6238 calculations for generated secrets at current, previous, and next steps;
- rejection outside the permitted time window, after challenge expiry, and after the attempt bound;
- correct `otpauth://` scheme, label, issuer, algorithm, digits, period, and escaping;
- no secret or enrollment URI returned for an already-enrolled account.

The independent test decoder and HMAC calculation must not call the production Base32 encoder, production Base32 decoder, or production `otp` function to derive their expected result.

### Browser tests

Use a fresh isolated service and browser context. Intercept API responses to remove `Set-Cookie` headers, simulating rejected cookies without merely spoofing `navigator.cookieEnabled`.

Verify:

- the cookie instructions appear and no administrator account is created;
- **Check again** succeeds after response interception is removed;
- setup then completes without restarting the service;
- the enrollment QR is rendered locally and the manual disclosure contains the same canonical secret as the enrollment response;
- refresh before factor completion returns to sign-in with resume guidance, and signing in starts a fresh enrollment;
- existing sign-in, viewer-enrollment, backup-code, recovery, and account-administration scenarios still pass;
- narrow-screen layout remains within the viewport and all new controls work by keyboard.

### Required interactive Windows acceptance

Automation does not prove authenticator interoperability. On a disposable 0.3.1 profile with synthetic credentials:

1. Scan the QR using Google Authenticator and complete enrollment.
2. Repeat separately using Microsoft Authenticator.
3. Sign out and complete a fresh TOTP sign-in with each app.
4. Confirm the manual key works as a fallback.
5. Confirm blocked-cookie setup creates no account and resumes after allowing cookies.
6. Save the recovery kit and confirm it is not exposed again after dismissal.

Record actual results without retaining secrets, QR images, generated codes, passwords, or recovery material. No fix is verified until these checks pass.

## Acceptance criteria

NEXT-08 and NEXT-09 are development-complete only when all automated checks pass and the complete local verification suite passes. They remain awaiting owner verification until the interactive Windows, Google Authenticator, Microsoft Authenticator, and blocked-cookie checks pass. No merge, release, or owner-PC installation is implied.
