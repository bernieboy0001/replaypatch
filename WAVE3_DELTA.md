# What changed since Wave 2

**Project:** ReplayPatch → ReplayPatch Confidential
**Wave:** Midnight Buildathon Wave 3
**Deadline:** 2026-11-30 16:00 (AKINDO banner)

## Summary

Wave 2 proved that a Compact contract could anchor a QA verdict. Wave 3 makes it
a usable privacy primitive: a keyed attestation registry with credential checks,
replay protection, scoped disclosure and a tested end-to-end console.

The old 0G/OpenAI pipeline was the product in earlier waves. In Wave 3, **Midnight
is the product**. The stale Wave 2/0G submission copy is preserved under
`legacy/wave2/` for lineage, but it is not required to evaluate this submission.

## 1. Contract: singleton → registry

Wave 2 (`legacy/wave2/qa-attestation.compact`) wrote three global cells on
every `attest`:

```compact
export ledger attestationId: Bytes<32>;
export ledger reporter: Bytes<32>;
export ledger passed: Boolean;
```

Consequences: call `attest` a second time and the first proof is gone; there was
nothing to stop the same recording being attested twice.

Wave 3 (`contracts/compact/qa-attestation-v2.compact`) introduces:

- `attestations: Map<Bytes<32>, Attestation>` — each run keyed by a commitment
  over sealed `domainTag`, reporter, recording, patch and salt.
- `nullifiers: Set<Bytes<32>>` — replayed recordings are rejected on-chain.
- `reviewers: Set<Bytes<32>>` — pseudonymous credential commitments, registered
  by an admin witness.
- `disclosures: Map<Bytes<32>, Bytes<32>>` — scoped, reporter-controlled reveal
  events.
- `sealed ledger domainTag` — a private on-chain anchor readable only by circuits.

Four circuits compile with full proving keys under compiler `0.31.1`, language
`0.23`, runtime `0.16.0`.

## 2. Credentials and replay

Wave 3 proves reviewer membership inside the circuit:

```compact
const reporter = reporterId();                 // H(pad("rp:reporter:"), secret)
assert(reviewers.member(disclose(reporter)), "RP: reporter is not credentialed");
```

The nullifier is derived from the recording and salt, and inserted before the
attestation is written:

```compact
const nullifier = persistentHash([pad("rp:nullifier:"), recordingHash, salt]);
assert(!nullifiers.member(disclose(nullifier)), "RP: recording already attested");
```

An evaluator can see both failures live in the console scenarios **02** and **03**.

## 3. Verification that survives later runs

`verify` recomputes the commitment from a private witness and compares it to the
keyed registry entry, checks the evidence commitment, and checks the verdict.
Because entry keys never get overwritten, the *first* attestation still verifies
after a second one (and a tampered verdict is rejected).

This is a direct fix for the Wave 2 overwrite flaw.

## 4. Selective disclosure

`discloseTo(key, auditor)` requires the caller's `reporterId()` to equal the
stored reporter. The ledger records a disclosure event keyed by the attestation;
the content of the disclosure is not written to the transparent ledger.

## 5. Quality assurance

Wave 2 had no tests. Wave 3 adds `tests/qa-attestation.test.ts` — 8 tests that
drive the **generated** contract runtime through `lib/midnight/simulator.ts`:

```
Test Files  1 passed (1)
     Tests  8 passed (8)
```

Every assertion exercises real circuit execution, including both rejection
paths. `npm test` and `npm run build` both pass.

## 6. User experience

The console is now Midnight-first:

- browser-side SHA-256 hashing of the uploaded recording;
- a private-witness panel showing only local digests;
- a transparent-ledger panel showing the attestation registry, nullifiers and
  disclosure events;
- a sealed-ledger indicator explaining what circuits can read and explorers
  cannot;
- five one-click scenarios that make the privacy guarantees visible in seconds;
  each button now states what it demonstrates and the exact assertion to expect;
- visible API error banner and per-scenario success/failure status instead of
  silent failures;
- the disclosure auditor commitment and latest attestation verdict are now
  rendered on the transparent-ledger panel;
- a **Use sample bug clip** button loads and hashes a real 8.9-second bug
  recording from `public/sample-bug-recording.mp4`, so evaluators can test the
  end-to-end flow without supplying evidence of their own;
- the circuit trace auto-scrolls to the newest event, and segmented controls
  expose `role="group"` / `aria-pressed` with a polite live status region;
- reduced-motion users get animations disabled.

The 0G/AI pipeline is no longer on the landing path.

## 7. Submission hygiene

- Repository description and `midnightntwrk` topic set.
- Apache-2.0 `LICENSE` added; Midnight-related code carries SPDX headers.
- README rewritten around setup, architecture, testing and evaluation, with a
  CI badge.
- `.github/workflows/ci.yml` re-runs `npm ci`, `npm test` and `npm run build` on
  every push and pull request, so the passing test claim is independently visible.
- Slide deck, 3:40 narrated walkthrough and 42-second proof reel under `deck/`
  and `demo/`.
- All stale Wave 2 submission copy, the old Compact source and its generated
  artifacts are under `legacy/wave2/` so judges are not misled by stale
  chain/explorer references.

## Honest scope note

The console executes the compiled contract in-process as a deterministic
settlement simulator. Wave 3 did not deploy to a public Midnight testnet. The
technical gates — a compiling Compact contract, meaningful new Midnight
functionality, tests, documentation and a working end-to-end frontend — are all
met locally, and the same compiled circuits are what a networked deployment
would call.
