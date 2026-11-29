# ReplayPatch Confidential

[![CI: contract tests + build](https://github.com/bernieboy0001/replaypatch/actions/workflows/ci.yml/badge.svg)](https://github.com/bernieboy0001/replaypatch/actions/workflows/ci.yml)

> **Prove a QA run passed without revealing the recording, the customer, or which reviewer signed it off.**

ReplayPatch Confidential is a privacy-first QA primitive built on **Midnight** for the
AKINDO Midnight Buildathon **Wave 3**. A Compact contract records a credentialed
reviewer's verdict as a commitment on the transparent ledger, while the recording,
the patch, the salt and the reviewer's identity stay private.

**Repository:** https://github.com/bernieboy0001/replaypatch
**License:** Apache-2.0 · **Topic:** `midnightntwrk`

---

## The problem

A bug report is a trust problem. "The test passed" tells you nothing about *who*
ran it, *what* they ran, or whether the same recording was already submitted.
Making the evidence public fixes trust but leaks the recording, the customer and
the engineer. Making it private fixes leakage but destroys auditability.

Midnight lets us have both: the circuit proves the facts and the ledger stores
only a commitment.

## What the contract proves

| Claim | How it is enforced |
| --- | --- |
| The reviewer is credentialed | `reviewers.member(reporter)` — membership of a pseudonymous commitment set |
| The recording was not already attested | `nullifiers` set keyed by `H(recordingHash, salt)` |
| The verdict belongs to this evidence | `attestationKey` binds reporter, recording, patch, salt and sealed `domainTag` |
| Every historical run stays verifiable | Attestations are keyed in a `Map`, not overwritten |
| Only the reporter can disclose | `discloseTo` requires `reporterId()` to equal the stored reporter |
| The recording never reaches the chain | It is hashed in the browser; only 32-byte digests become circuit inputs |

### Dual-ledger model

```
TRANSPARENT LEDGER                     SEALED LEDGER          PRIVATE WITNESS
──────────────────────                  ─────────────          ───────────────
attestations: Map<key, Attestation>    domainTag              recording hash
nullifiers:   Set<digest>              (circuit-readable,     patch hash
reviewers:    Set<Bytes<32>>            hidden from observers) salt
disclosures:  Map<key, auditor>                               reporter secret
adminKeyHash / total                                          admin secret
```

The transparent ledger publishes *that* a QA run was attested and its verdict.
It never publishes the evidence preimage or a reviewer identity. The sealed
`domainTag` is an on-chain private anchor: circuits can read it, block explorers
cannot.

---

## What changed since Wave 2

Wave 2 shipped a Compact prototype that stored `attestationId`, `reporter` and
`passed` in three singleton ledger cells. Every call overwrote the previous one,
so an old proof could not be verified and the same recording could be attested
again and again.

Wave 3 replaces the prototype with a registry:

| Wave 2 | Wave 3 |
| --- | --- |
| Singleton cells, overwritten | `Map<Bytes<32>, Attestation>` — historical proofs survive |
| No credential check | Credentialed-reviewer set, admin-gated registration |
| Replay possible | Nullifier set rejects duplicate recordings |
| No disclosure control | `discloseTo` scoped to the original reporter |
| No tests | 8 simulator tests on the **generated** contract runtime |
| 0G/AI pipeline was the product | Midnight is the product; stale Wave 2 copy is in `legacy/wave2/` |

Full detail: [WAVE3_DELTA.md](WAVE3_DELTA.md).

## Who it's for / adoption path

- **QA leads and engineering managers** need a verifiable "tests passed" signal
  without publishing customer recordings or internal identities.
- **Auditors and compliance reviewers** need reporter-granted, scoped access to
  evidence rather than a public dump.
- **Open-source maintainers** want a privacy-preserving trust badge that stays
  valid after later releases.

Roadmap: testnet pilot with the same compiled circuits via a Midnight
wallet/provider and proof server → credential rotation and revocation → a CI
action that emits an attestation from each green build → a public QA badge
consumers can verify. Start with OSS maintainers, then regulated-industry QA
teams where evidence confidentiality is a hard requirement.

---

## Quick start

Requirements: Node 20+, npm. For recompiling the contract, Linux/WSL with the
Compact version manager (`~/.local/bin/compact`) is used; prebuilt artifacts are
committed so **no compiler is needed to run the app or tests**.

```bash
git clone https://github.com/bernieboy0001/replaypatch.git
cd replaypatch
npm ci

npm test          # 8 passing simulator tests against the compiled contract
npm run dev       # http://localhost:3000
```

In the console, press **01 Full proof run**. Then try **02 Replay attack**,
**03 Uncredentialed reviewer**, **04 Historical verify** and
**05 Disclosure access**. Each scenario drives the compiled circuits and shows
the transparent-ledger delta and the circuit trace.

The file input computes SHA-256 in the browser with WebCrypto. Only the 32-byte
digest and a random salt are sent to the API; the recording bytes never leave
the device. To try it without your own evidence, press **Use sample bug clip**
(or download `public/sample-bug-recording.mp4`) — an 8.9-second bug recording
that is hashed locally exactly like an upload.

**Narrated walkthrough:** `demo/wave3-narrated-walkthrough.mp4` (3:40) explains
every console action with on-device voiceover. Regenerate with
`npm run demo:narrated` against a running `npm run dev` (Python 3 with
`kokoro-onnx` + `soundfile` required for local TTS). See `demo/README.md`.

## API (local console driver)

| Route | Purpose |
| --- | --- |
| `GET /api/qa` | Current public ledger view and event log |
| `POST /api/qa` | `{ "action": "reset" \| "attest" \| "replay" \| "verify" \| "disclose" }` |

The route executes the generated contract runtime in-process. It is a
deterministic simulator for evaluation — no wallet, proof server or node is
required. Proving and verifier keys are compiled into `contracts/compact/out-v2/`.

---

## Recompiling the contract

```bash
# Linux/WSL. The version manager selects compiler 0.31.1 / language 0.23.0.
~/.local/bin/compact compile \
  contracts/compact/qa-attestation-v2.compact \
  contracts/compact/out-v2
```

`contracts/compact/out-v2/compiler/contract-info.json` records:

```json
{ "compiler-version": "0.31.1", "language-version": "0.23.0", "runtime-version": "0.16.0" }
```

Four circuits are generated with full proving keys: `addReviewer`, `attest`,
`verify`, `discloseTo`.

## Test suite

`tests/qa-attestation.test.ts` runs against the generated JS contract, not a
reimplementation:

1. Genesis state has a sealed domain tag and empty registry.
2. Reviewer registration requires the admin witness.
3. Credentialed attestation records a commitment, verdict and epoch.
4. A duplicate recording is rejected by its nullifier.
5. An uncredentialed reporter is rejected by set membership.
6. A forged verdict fails historical verification.
7. The first attestation still verifies after a later one is recorded.
8. Disclosure is rejected unless the original reporter asks.

Run with `npm test`.

---

## Repository layout

```
contracts/compact/qa-attestation-v2.compact   Wave 3 Compact source
contracts/compact/out-v2/                    compiled circuits, ZKIR and keys
lib/midnight/simulator.ts                    in-process contract harness
lib/midnight/console-state.ts                witness/ledger serialisation for the console
components/ConfidentialConsole.tsx           Midnight-first UI
app/api/qa/route.ts                          circuit execution endpoint
tests/qa-attestation.test.ts                 simulator tests
AKINDO-WAVE3.md                              ready-to-paste Wave 3 form copy
deck/                                        9-slide PDF deck + HTML source
demo/wave3-narrated-walkthrough.mp4           3:40 narrated main submission video
demo/wave3-proof-reel.mp4                     42-second silent proof reel
demo/narration/script.json                    voiceover script + scene timing
public/sample-bug-recording.mp4                downloadable test clip (8.9s)
wave3-gallery/                               screenshots from the live console
scripts/make-deck.cjs                        reproducible PDF render
scripts/make-wave3-demo.cjs                  reproducible silent reel/gallery capture
scripts/make-narrated-demo.cjs               reproducible narrated walkthrough
legacy/wave2/                                stale Wave 2/0G submission copy (historical)
```

## Design notes / trade-offs

- `reviewers` is a **transparent** `Set` of `H(secret)` commitments. Compact
  0.23 sealed ledger fields are read-only from exported circuits, so the
  credential set cannot be sealed. Membership still proves knowledge privately;
  the sealed `domainTag` is the private on-chain anchor.
- A Merkle-root credential was prototyped and abandoned: `MerkleTree.root()` is
  runtime-only and `merkleTreePathRoot` yields `MerkleTreeDigest`, not
  `Bytes<32>`. The commitment set is simpler and compiles cleanly.
- The console is a deterministic local settlement simulator. A production
  deployment would connect the same compiled circuits through Midnight's
  wallet/provider and proof server; the contract and tests do not change.

## Attribution

Built with the Midnight Compact toolchain (`compact` 0.31.1,
`@midnight-ntwrk/compact-runtime` 0.16.0) for the
[Midnight Buildathon](https://app.akindo.io/wave-hacks/jaMZjqPOBsLXvjdG).
Midnight-related code is licensed under **Apache-2.0**; see [LICENSE](LICENSE).

#MidnightBuildathon #PrivacyFirst #Midnight #Compact #QA
