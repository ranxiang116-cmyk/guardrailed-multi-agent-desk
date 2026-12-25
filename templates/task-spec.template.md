# Task Contract Template (`task-spec.md`)

## 1. Objective
<!-- One crisp paragraph describing the exact user outcome -->

## 2. Explicit Non-Goals (Scope Guard)
- Do NOT introduce external runtime dependencies unless listed below.
- Do NOT modify files outside the owned directories.
- Do NOT claim completion without running every command in Section 4.

## 3. Owned Files / Output Artifacts
- `src/...`
- `test.mjs`
- `README.md`

## 4. Deterministic Verification Commands (Required Pass Criteria)
- [ ] `node test.mjs` -> exit code `0`, all assertions passing.
- [ ] `node templates/pre-push-privacy-gate.mjs --mode dir --target .` -> exit code `0`.
- [ ] Smoke test CLI / static bundle with sample input -> verified expected output.

## 5. Escalation & Failure Rules
- Maximum automated fix iterations: `3`.
- If an external resource returns 4xx/5xx or is unreachable, record the exact error and mark `BLOCKED` instead of guessing or fabricating data.
