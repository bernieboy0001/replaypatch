# AKINDO submission — ReplayPatch Confidential (Midnight Buildathon Wave 3)

Ready-to-paste form copy. ✅ = fillable now. ⏳ = needs your account/YouTube URL.

---

## Team name ✅

**ReplayPatch**

## Team icon ✅

Upload `logo/replaypatch-icon.png` (1024×1024 PNG, orange rounded-square with the ReplayPatch checkmark). `logo/replaypatch-icon.svg` is the source if the form prefers SVG.

## About this team ✅

Paste this into the **Write** tab of the Markdown field:

```markdown
**ReplayPatch** builds privacy-first QA tooling on Midnight. Our premise: a "tests passed" claim should be verifiable without publishing the customer recording or the engineer who signed it off.

We are an independent, open-source team. For Wave 3 we built **ReplayPatch Confidential**, a keyed attestation registry compiled from Midnight Compact 0.31.1. The browser hashes evidence locally; the circuit proves a credentialed, pseudonymous reviewer verified the build, rejects replays with a nullifier, and lets only the original reporter grant scoped disclosure.

The contract, an in-process simulator running its generated circuits, 8 passing tests, a live console, a 9-slide deck and a narrated walkthrough are all public under Apache-2.0: https://github.com/bernieboy0001/replaypatch

Try it: https://replaypatch.vercel.app — press **Use sample bug clip** to hash a real bug recording and run the attest → verify → replay flow yourself.
```

## Updates in this Wave (≤3,000 characters) ✅

```text
Wave 3 turns ReplayPatch into ReplayPatch Confidential, a privacy-first QA primitive on Midnight.

CONTRACT — contracts/compact/qa-attestation-v2.compact replaces Wave 2's three singleton ledger cells with a keyed attestation Map, a nullifier Set, a pseudonymous reviewer credential Set, a reporter-scoped disclosure Map, and a sealed domainTag that circuits can read but explorers cannot. Four circuits (addReviewer, attest, verify, discloseTo) compile with full proving/verifier keys under Compact 0.31.1, language 0.23, runtime 0.16.0. The circuit now proves reviewer membership, rejects replayed recordings with "RP: recording already attested", blocks strangers with "RP: reporter is not credentialed", and allows only the original reporter to disclose ("RP: only the reporter may disclose"). Verification recomputes the commitment from a private witness, so the first attestation still verifies after later runs — fixing Wave 2's overwrite flaw.

QA — added 8 Vitest tests that execute the generated contract runtime, including both rejection paths. npm test (8/8) and npm run build pass, enforced by CI on every push and pull request.

CONSOLE — Midnight-first UI with browser-side SHA-256 (recording bytes never leave the device), private-witness vs transparent-ledger panels, a sealed-tag indicator, five one-click scenarios with the exact assertion to expect, a visible error banner, disclosure-auditor and latest-attestation rows, an auto-scrolling circuit trace, ARIA live status and reduced-motion support. A "Use sample bug clip" button and downloadable /sample-bug-recording.mp4 let anyone hash a real 8.9-second bug recording and run attest → verify → replay without supplying their own evidence.

SUBMISSION — 9-slide deck, 3:40 narrated walkthrough, 42-second proof reel, six screenshots, README and WAVE3_DELTA.md. Apache-2.0 license, CI badge, midnightntwrk topic. Stale Wave 2 source and compiled artifacts are under legacy/wave2/ so judges see only current claims.

Repo: https://github.com/bernieboy0001/replaypatch
Live demo: https://replaypatch.vercel.app

Scope note: the console executes the compiled contract in-process as a deterministic settlement simulator. No public Midnight testnet deployment is claimed.
```

## Milestone fields (4th / 5th Wave)

There is no 4th- or 5th-wave work in this repo; this entry is for Wave 3. If the fields are required, paste this into each:

```text
Not applicable — this submission is for Midnight Buildathon Wave 3. No deliverable was built in this wave.
```

## Feedback on Reactive / Reactive MCP ✅

```text
No direct feedback — we did not use Reactive or a Reactive MCP in this submission. Our stack was the Midnight Compact toolchain, Next.js, Vitest and a local Graft MCP for repository context. Constructive note: a Reactive MCP that can compile Compact sources, run assertions and return exact failure strings inside the agent loop would cut the edit → test → demo cycle significantly. Clear setup docs and deterministic outputs would be the most valuable parts.
```

Shorter version if the field is tight:

```text
Not applicable — Reactive / Reactive MCP was not used in this build.
```

## Tagline

**Prove a QA run passed — without revealing the recording, the customer, or the reviewer.**

## Product description (≤100 characters)

Prove QA passed on Midnight — no recording, customer, or reviewer revealed.

## Product type

**Functional** — public repo, compiled Compact contract, 8 passing tests, working console, local deterministic settlement simulation. (No public testnet deployment is claimed.)

---

## Image gallery (5/5)

Upload from `wave3-gallery/` (generated from the live console):

1. `1_hero.png` — Midnight-first landing page and one-click proof scenarios.
2. `2_full-proof.png` — attest + historical verify + scoped disclosure, with registry entry.
3. `3_replay-rejected.png` — contract assertion `RP: recording already attested`.
4. `4_uncredentialed.png` — contract assertion `RP: reporter is not credentialed`.
5. `5_historical-verify.png` — first attestation verifies after a later run; tampered verdict rejected.

Optional sixth: `6_disclosure-access.png` — only the original reporter may disclose.

## About (Markdown)

### What it does

ReplayPatch Confidential is a privacy-first QA primitive on Midnight. The browser computes SHA-256 of a bug recording locally; a Compact circuit proves the caller holds a credentialed, pseudonymous reviewer secret, checks that the recording has not been attested before, and writes a commitment keyed by the sealed `domainTag`, reporter, recording hash, patch hash and salt. The transparent ledger shows the verdict and registry entry — never the evidence or the reviewer's identity.

### The problem it solves

"Tests passed" is a trust claim. Publishing the evidence to verify it leaks the customer's recording and the engineer who ran it. Keeping it private removes auditability. The dual-ledger model proves the claim while hiding the preimage: observers can see *that* a run was attested and its verdict, but cannot reconstruct what was tested or who tested it.

### Challenges I ran into

Compact 0.23 sealed fields are read-only from exported circuits, so the credential set could not be sealed; I used a transparent `Set` of pseudonymous commitments and kept `domainTag` sealed as the private on-chain anchor. A Merkle-root credential was prototyped and abandoned because `MerkleTree.root()` is runtime-only and `merkleTreePathRoot` returns `MerkleTreeDigest`, not `Bytes<32>`. I also fixed an 11-byte auditor literal that Compact rejected by padding it to `Bytes<32>`.

### Technologies I used

Midnight Compact 0.31.1 (language 0.23) · `@midnight-ntwrk/compact-runtime` 0.16.0 · Next.js 15 · TypeScript · WebCrypto SHA-256 · Vitest 3 · in-process compiled-contract simulator.

### How we built it

Wrote `qa-attestation-v2.compact` with four circuits (`addReviewer`, `attest`, `verify`, `discloseTo`) and compiled full proving/verifier keys. Built an in-process harness that executes the **generated** contract runtime, then exposed it through `POST /api/qa`. The console sends only 32-byte digests and a salt; scenario buttons drive reset → attest → verify → disclose and surface the contract's own assertion messages.

### What we learned

Midnight's sealed ledger is a genuinely different privacy tool: circuits can read a value that block explorers cannot. Moving from singleton cells to a keyed `Map` was the key design change — it made historical proofs survive later runs and made replay protection meaningful.

### Who it's for

- **QA leads and engineering managers** who need a verifiable "tests passed" signal without publishing customer recordings or internal identities.
- **Auditors and compliance reviewers** who need scoped, reporter-granted access to evidence instead of a public dump.
- **Open-source maintainers** who want a privacy-preserving trust badge that stays valid after later releases.

### What's next for ReplayPatch

1. **Testnet pilot** — connect the same compiled circuits to a Midnight wallet/provider and proof server, and expose an explorer link per attestation.
2. **Credential lifecycle** — verifiable credential rotation and revocation, so a leaked reviewer secret can be retired without invalidating historical proofs.
3. **Adoption path** — ship a CI action that emits an attestation commitment from each green build, then a public QA badge consumers can check against the registry. Start with OSS maintainers, then expand to QA teams in regulated industries where evidence confidentiality is a hard requirement.

---

## Deliverable URL ✅

https://github.com/bernieboy0001/replaypatch

## Video ⏳

Upload **`demo/wave3-narrated-walkthrough.mp4`** (3:40 narrated walkthrough — the main submission video) to YouTube and paste the public URL here:

- YouTube URL: ⏳
- Local source: `demo/wave3-narrated-walkthrough.mp4`
- Backup short cut: `demo/wave3-proof-reel.mp4` (42s silent proof reel)

**Upload pack (copy/paste):**

- Title: `ReplayPatch Confidential — Prove a QA run passed, reveal nothing else (Midnight Wave 3 walkthrough)`
- Description:
  ```
  ReplayPatch Confidential proves a QA run passed without revealing the recording,
  the customer, or which reviewer signed it off.

  This narrated walkthrough explains every action in detail against the compiled
  Midnight Compact contract: genesis and the sealed domain tag, credential
  registration, attest, historical verify, reporter-scoped disclosure, a replay
  attack, an uncredentialed reviewer, proof history, and disclosure access. The
  voice names the exact contract assertions shown on screen.

  A Midnight Compact contract records a keyed attestation, checks a pseudonymous
  credential set, rejects replayed recordings with a nullifier, and lets only the
  original reporter grant scoped disclosure. The browser hashes the recording
  locally with WebCrypto; only 32-byte commitments reach the ledger.

  4 compiled circuits · 8/8 tests · 5 proof scenarios · Apache-2.0
  Repo: https://github.com/bernieboy0001/replaypatch
  Live demo: https://replaypatch.vercel.app

  Scope note: the console runs the compiled contract in-process as a deterministic
  settlement simulator. No public Midnight testnet deployment is claimed.
  ```
- Tags: `Midnight, Compact, zero knowledge, privacy, QA, Next.js, TypeScript, WebCrypto, buildathon, walkthrough, voiceover`
- Visibility: Public · Category: Science & Technology

## Live demo ✅

https://replaypatch.vercel.app — production deployment verified end-to-end: the landing page reads **ReplayPatch Confidential**, `GET /api/qa` returns the genesis ledger, and the attest → verify → replay → disclose sequence returns the contract's own assertions (`RP: reporter is not credentialed`, `RP: recording already attested`).

**Try it:** press **Use sample bug clip** in the private-witness panel (or download `/sample-bug-recording.mp4` from the live site) to hash a real 8.9-second bug recording locally, then attest it and run the replay attack. No evidence bytes are uploaded.

## Build with (infrastructure layer) ✅

Midnight Compact 0.31.1 · Midnight dual-ledger model · `@midnight-ntwrk/compact-runtime` 0.16.0 · Next.js 15 · TypeScript · WebCrypto · Vitest

## Product Category (max 3) ✅

Developer Tools, Privacy Infrastructure, QA Infrastructure

## Tags (max 10) ✅

Midnight, Compact, Zero Knowledge, Privacy, QA, Next.js, TypeScript, WebCrypto, Vitest, Apache-2.0

## Product detail visibility ✅

Show

## Midnight integration proof ✅

- Compact source: `contracts/compact/qa-attestation-v2.compact`
- Compiled artifacts: `contracts/compact/out-v2/` (ZKIR, proving keys, verifier keys)
- Compiler metadata: `contracts/compact/out-v2/compiler/contract-info.json` — compiler `0.31.1`, language `0.23`, runtime `0.16.0`
- Four circuits: `addReviewer`, `attest`, `verify`, `discloseTo`
- Tests: `tests/qa-attestation.test.ts` — 8/8 passing against the generated contract runtime (`npm test`)
- Live console driver: `app/api/qa/route.ts` → `lib/midnight/simulator.ts`
- Delta from Wave 2: `WAVE3_DELTA.md`

**Scope note:** the console is a deterministic local settlement simulator. No public Midnight testnet address is claimed. The same compiled circuits are what a networked deployment would call.

## Connect ⏳

- X: ⏳ *(post the mandatory Wave 3 X post, then paste its URL)*
- Discord: ⏳
- Telegram: ⏳
- Email: ⏳

## Suggested X post ⏳

> ReplayPatch Confidential proves a QA run passed — without revealing the recording, the customer, or which reviewer signed off.
>
> A Midnight Compact contract records a keyed attestation, checks a pseudonymous credential set, rejects replayed recordings with a nullifier, and lets only the original reporter grant scoped disclosure.
>
> 4 circuits compiled · 8/8 tests · 5 one-click proof scenarios.
>
> Repo: https://github.com/bernieboy0001/replaypatch
>
> #MidnightBuildathon #Midnight #Compact #PrivacyFirst #ZK #QA @AKINDO_io
