# Handling and reporting

Development only. Use synthetic data in a private Windows user profile. Keep the backend on loopback. Do not expose it through a proxy or a firewall rule. A local process, imported document, updated dependency or unauthorized OS user may compromise the trust boundary. Do not enter real plans, personal data, credentials or restricted material. No shared workstation support.

Report concerns privately to the repository owner without raw customer data. The maintainer should isolate affected builds, preserve sanitized evidence, suspend distribution, assess impact, repair and retest, and restore verified backups. Review dependencies on each change and monthly. Reassess after changes to trust boundaries. Required ASVS mapping, external review, secret scanning, authentication and protected storage remain open. No release with unresolved high or critical risks.

## M1 local accounts

The loopback service requires a launcher setup code for initial enrollment. Only use this with synthetic data under one trusted Windows profile. The initial code is valid only before the first account exists. The launcher displays it locally. Do not share it. Local verifiers use Node 24 Argon2id with a random 16-byte salt, 64 MiB, three passes and one lane. No passwords in project snapshots. Authentication tries are bounded by two concurrent computations and a per-name cooldown after five failures in a minute. Restart clears counters. Sessions are per process, random, in memory, and expired or revoked at sign-out. State-changing requests require the exact origin. Cookies are HttpOnly, Secure, SameSite Strict and scoped to the API path. Never run untrusted local servers alongside Studio.

MFA, password recovery, administrative account lifecycle, per-project isolation, protected storage, session management across processes, durable audit and independent review remain release blockers. All signed-in users can read and export all local data. Anyone with access to underlying files or an older executable can access the project store. Do not expose the service remotely.
