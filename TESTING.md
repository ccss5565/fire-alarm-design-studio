# Verification

Use Node from .nvmrc. Run npm ci --ignore-scripts then npm run verify. The repository suite checks the exact specification digest, file exclusions and generated matrix. Keep synthetic examples only. CI runs on Windows and retains a dependency inventory. Evidence records are scoped to the tests actually run.

Before release also test clean install, populated upgrade, rollback, uninterrupted offline use, authorization, concurrency, large plans, supported browsers, independently computed engineering fixtures and approval gates. See MASTER_PROMPT.md sections 11 and 22–37.
