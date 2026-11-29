'use client';

// This file is part of ReplayPatch.
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useRef, useState } from 'react';

type LogEntry = { id: number; kind: 'ok' | 'reject' | 'info'; title: string; detail: string };
type AttestationView = { key: string; verdict: boolean; epoch: string; evidence: string };
type ConsoleState = {
  ledger: {
    attestations: AttestationView[];
    nullifierCount: string;
    reviewerCount: string;
    reviewerCommitment: string | null;
    disclosureCount: string;
    disclosureAuditor: string | null;
    total: string;
    domainTagSealed: boolean;
  };
  log: LogEntry[];
  history: { key: string; ok: boolean; recordingHash: string }[];
  last: { key: string; ok: boolean } | null;
};

const SHORT = (v: string | null | undefined, n = 12) =>
  v ? `${v.slice(0, n)}…${v.slice(-4)}` : '—';

// Shown under the buttons so an evaluator knows what each scenario demonstrates
// and what result to look for, before clicking anything.
const SCENARIOS: Record<string, { detail: string; expect: string }> = {
  proof: {
    detail: 'Reset → attest → verify → scoped disclosure in four circuit calls.',
    expect: 'PASS recorded; the proof still verifies after later runs',
  },
  replay: {
    detail: 'Submit the same recording twice to the compiled circuit.',
    expect: 'RP: recording already attested',
  },
  stranger: {
    detail: 'Attest with a witness that is not in the credential set.',
    expect: 'RP: reporter is not credentialed',
  },
  history: {
    detail: 'Two runs, verify run #0, then tamper with its verdict.',
    expect: 'first proof verifies; tampered proof rejected',
  },
  disclosure: {
    detail: 'Try to disclose an attestation as an unauthorised caller.',
    expect: 'RP: only the reporter may disclose',
  },
};

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function textHashHex(text: string): Promise<string> {
  return sha256Hex(new TextEncoder().encode(text).buffer);
}

function randomSalt(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function ConfidentialConsole() {
  const [state, setState] = useState<ConsoleState | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState('recording.mp4');
  const [recordingHash, setRecordingHash] = useState('');
  const [patchHash, setPatchHash] = useState('');
  const [salt, setSalt] = useState('');
  const [ok, setOk] = useState(true);
  const [role, setRole] = useState<'credentialed' | 'stranger'>('credentialed');
  const [scenario, setScenario] = useState('Ready');
  const [active, setActive] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const call = useCallback(async (body: Record<string, unknown>) => {
    setError(null);
    const res = await fetch('/api/qa', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = String(json.error ?? 'Request failed');
      setError(message);
      throw new Error(message);
    }
    setState(json as ConsoleState);
    return json as ConsoleState;
  }, []);

  useEffect(() => {
    fetch('/api/qa')
      .then((r) => r.json())
      .then((j) => setState(j))
      .catch(() => setError('Could not load genesis state from /api/qa'));
  }, []);

  // Newest circuit events are appended at the end; keep them in view.
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state?.log.length]);

  const ensureInputs = useCallback(async () => {
    let rec = recordingHash;
    let patch = patchHash;
    let s = salt;
    if (!rec) {
      rec = await textHashHex('replaypatch://sample/bug-recording-001');
      setRecordingHash(rec);
    }
    if (!patch) {
      patch = await textHashHex('replaypatch://sample/patch-001');
      setPatchHash(patch);
    }
    if (!s) {
      s = randomSalt();
      setSalt(s);
    }
    return { rec, patch, s };
  }, [recordingHash, patchHash, salt]);

  const onFile = useCallback(
    async (file: File) => {
      setFileName(file.name);
      setRecordingHash(await sha256Hex(await file.arrayBuffer()));
      setScenario('Local hash computed');
    },
    [],
  );

  // A real bug recording judges can test with, hashed locally like an upload.
  const loadSample = useCallback(async () => {
    setBusy(true);
    setScenario('Loading sample clip');
    try {
      const res = await fetch('/sample-bug-recording.mp4');
      if (!res.ok) throw new Error(`Sample clip unavailable (${res.status})`);
      const bytes = await res.arrayBuffer();
      setFileName('sample-bug-recording.mp4');
      setRecordingHash(await sha256Hex(bytes));
      setScenario('Sample clip hashed locally');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setScenario('Sample clip failed to load');
    } finally {
      setBusy(false);
    }
  }, []);

  const runStep = useCallback(
    async (body: Record<string, unknown>, delay = 420) => {
      await call(body);
      await sleep(delay);
    },
    [call],
  );

  const runScenario = useCallback(
    async (name: string) => {
      if (busy) return;
      setBusy(true);
      setActive(name);
      setScenario(name);
      try {
        if (name === 'proof') {
          await runStep({ action: 'reset' });
          const { rec, patch, s } = await ensureInputs();
          await runStep({ action: 'attest', recordingHash: rec, patchHash: patch, salt: s, ok: true, role: 'credentialed' });
          await runStep({ action: 'verify', index: -1, tampered: false });
          await runStep({ action: 'disclose', index: -1, role: 'credentialed' }, 650);
        } else if (name === 'replay') {
          const { rec, patch, s } = await ensureInputs();
          await runStep({ action: 'attest', recordingHash: rec, patchHash: patch, salt: s, ok: true, role: 'credentialed' });
          await runStep({ action: 'replay' }, 650);
        } else if (name === 'stranger') {
          const { rec, patch, s } = await ensureInputs();
          await runStep({
            action: 'attest',
            recordingHash: await textHashHex(`${rec}:stranger`),
            patchHash: patch,
            salt: s,
            ok: true,
            role: 'stranger',
          }, 650);
        } else if (name === 'history') {
          await runStep({ action: 'reset' });
          const { rec, patch, s } = await ensureInputs();
          const rec2 = await textHashHex(`${rec}:second-run`);
          const s2 = randomSalt();
          await runStep({ action: 'attest', recordingHash: rec, patchHash: patch, salt: s, ok: true, role: 'credentialed' });
          await runStep({ action: 'attest', recordingHash: rec2, patchHash: patch, salt: s2, ok: false, role: 'credentialed' });
          await runStep({ action: 'verify', index: 0, tampered: false });
          await runStep({ action: 'verify', index: 0, tampered: true }, 650);
        } else if (name === 'disclosure') {
          const { rec, patch, s } = await ensureInputs();
          await runStep({ action: 'attest', recordingHash: rec, patchHash: patch, salt: s, ok: true, role: 'credentialed' });
          await runStep({ action: 'disclose', index: -1, role: 'stranger' }, 650);
        }
        setScenario('Complete');
      } catch {
        setScenario('Scenario failed');
      } finally {
        setBusy(false);
      }
    },
    [busy, call, ensureInputs, runStep],
  );

  const ledger = state?.ledger;

  return (
    <>
      <nav className="nav">
        <div className="brand">
          <div className="mark-frame">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 2 3 6.5v11L12 22l9-4.5v-11L12 2Z" stroke="currentColor" strokeWidth="1.6" />
              <path d="m7.5 9.5 4.5 2.4 4.5-2.4M12 12v6" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </div>
          <div className="name">Replay<b>Patch</b> <span className="brand-suffix">Confidential</span></div>
        </div>
        <div className="nav-right">
          <span className="pill live">Midnight · Wave 3</span>
          <a className="link-btn" href="https://github.com/bernieboy0001/replaypatch" target="_blank" rel="noreferrer">
            Source ↗
          </a>
        </div>
      </nav>

      <header className="hero">
        <div className="eyebrow"><span className="dot" /> Privacy-first QA attestation</div>
        <h1>Prove a QA run passed.<br /><span className="hl">Reveal nothing else.</span></h1>
        <p className="sub">
          A compiled Compact contract records that a credentialed reviewer verified a build —
          without publishing the recording, the customer, or the reviewer&apos;s identity.
        </p>
        <div className="hero-chips">
          <span className="chip-line">◈ <b>4 circuits</b> compiled with full proving keys</span>
          <span className="chip-line">◈ <b>8 tests</b> passing on the generated runtime</span>
          <span className="chip-line">◈ <b>0 bytes</b> of evidence uploaded</span>
        </div>
      </header>

      <section className="scenarios" data-testid="scenarios">
        <div className="scenario-label">RUN A PROOF SCENARIO</div>
        <div className="scenario-row">
          <button
            data-testid="scenario-proof" className="scenario primary" disabled={busy}
            title={SCENARIOS.proof.detail} aria-label="01 Full proof run"
            onClick={() => runScenario('proof')}
          >
            <b>01</b> Full proof run
          </button>
          <button
            data-testid="scenario-replay" className="scenario danger" disabled={busy}
            title={SCENARIOS.replay.detail} aria-label="02 Replay attack"
            onClick={() => runScenario('replay')}
          >
            <b>02</b> Replay attack
          </button>
          <button
            data-testid="scenario-stranger" className="scenario danger" disabled={busy}
            title={SCENARIOS.stranger.detail} aria-label="03 Uncredentialed reviewer"
            onClick={() => runScenario('stranger')}
          >
            <b>03</b> Uncredentialed reviewer
          </button>
          <button
            data-testid="scenario-history" className="scenario" disabled={busy}
            title={SCENARIOS.history.detail} aria-label="04 Historical verify"
            onClick={() => runScenario('history')}
          >
            <b>04</b> Historical verify
          </button>
          <button
            data-testid="scenario-disclosure" className="scenario danger" disabled={busy}
            title={SCENARIOS.disclosure.detail} aria-label="05 Disclosure access"
            onClick={() => runScenario('disclosure')}
          >
            <b>05</b> Disclosure access
          </button>
          <button
            data-testid="scenario-reset"
            className="scenario ghost"
            disabled={busy}
            onClick={async () => {
              setActive(null);
              setScenario('Reset to genesis');
              try {
                await call({ action: 'reset' });
              } catch {
                /* the error banner shows the API message */
              }
            }}
          >
            Reset
          </button>
        </div>
        <div className="scenario-status" aria-live="polite">
          <span className={busy ? 'spin-dot' : 'idle-dot'} /> <b>{scenario}</b>
          {active && SCENARIOS[active] && (
            <span className="scenario-help">
              {SCENARIOS[active].detail} <em>Expect: {SCENARIOS[active].expect}</em>
            </span>
          )}
        </div>
        {error && (
          <div className="error-banner" role="alert">
            <b>Circuit rejected:</b> {error}
          </div>
        )}
      </section>

      <section className="console-grid">
        <div className="pane witness">
          <div className="pane-head">
            <div>
              <div className="kicker">LOCAL ONLY</div>
              <h2>Private witness</h2>
            </div>
            <span className="tag local">never uploaded</span>
          </div>

          <label className="field-label" htmlFor="recfile">Bug recording</label>
          <label className="filebox" htmlFor="recfile">
            <span className="file-icon">▣</span>
            <span className="file-name">{fileName}</span>
            <span className="file-hint">SHA-256 in browser</span>
            <input
              id="recfile"
              data-testid="recfile"
              type="file"
              accept="video/*"
              onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
            />
          </label>

          <div className="sample-row">
            <button
              type="button"
              className="sample-btn"
              data-testid="load-sample"
              disabled={busy}
              onClick={loadSample}
            >
              ▶ Use sample bug clip
            </button>
            <a href="/sample-bug-recording.mp4" download="sample-bug-recording.mp4">
              Download clip ↓
            </a>
            <span>8.9s · 291 KB · hashed on this device</span>
          </div>

          <div className="kv">
            <span>recording hash</span>
            <code data-testid="recording-hash">{SHORT(recordingHash, 16)}</code>
          </div>
          <div className="kv">
            <span>patch hash</span>
            <code data-testid="patch-hash">{SHORT(patchHash, 16)}</code>
          </div>
          <div className="kv">
            <span>salt</span>
            <code>{SHORT(salt, 16)}</code>
          </div>

          <div className="field-row">
            <div>
              <div className="field-label" id="verdict-label">Verdict</div>
              <div className="segmented" role="group" aria-labelledby="verdict-label">
                <button className={ok ? 'on green' : ''} aria-pressed={ok} onClick={() => setOk(true)}>PASS</button>
                <button className={!ok ? 'on red' : ''} aria-pressed={!ok} onClick={() => setOk(false)}>FAIL</button>
              </div>
            </div>
            <div>
              <div className="field-label" id="witness-label">Reviewer witness</div>
              <div className="segmented" role="group" aria-labelledby="witness-label">
                <button
                  className={role === 'credentialed' ? 'on' : ''}
                  aria-pressed={role === 'credentialed'}
                  onClick={() => setRole('credentialed')}
                  data-testid="role-credentialed"
                >Credentialed</button>
                <button
                  className={role === 'stranger' ? 'on' : ''}
                  aria-pressed={role === 'stranger'}
                  onClick={() => setRole('stranger')}
                  data-testid="role-stranger"
                >Stranger</button>
              </div>
            </div>
          </div>

          <button
            className="attest-btn"
            data-testid="attest"
            disabled={busy || !recordingHash}
            onClick={async () => {
              setBusy(true);
              setActive(null);
              setScenario('Manual attestation');
              try {
                // ensureInputs may generate a hash/salt on this click; use the
                // values it returns instead of the stale React state values.
                const inputs = await ensureInputs();
                await call({
                  action: 'attest',
                  recordingHash: inputs.rec,
                  patchHash: inputs.patch,
                  salt: inputs.s,
                  ok,
                  role,
                });
                setScenario('Attestation complete');
              } catch {
                setScenario('Attestation failed');
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Executing circuit…' : 'Attest on Midnight →'}
          </button>
          <p className="pane-note">
            The circuit proves reviewer membership, checks the nullifier, and writes a commitment key.
            The recording bytes never leave this device.
          </p>
        </div>

        <div className="pane ledger" data-testid="ledger">
          <div className="pane-head">
            <div>
              <div className="kicker">TRANSPARENT LEDGER</div>
              <h2>What the chain sees</h2>
            </div>
            <span className="tag live">simulated settlement</span>
          </div>

          <div className="stats">
            <div className="stat"><b>{ledger?.attestations.length ?? 0}</b><span>attestations</span></div>
            <div className="stat"><b>{ledger?.nullifierCount ?? '0'}</b><span>nullifiers</span></div>
            <div className="stat"><b>{ledger?.reviewerCount ?? '0'}</b><span>reviewers</span></div>
            <div className="stat"><b>{ledger?.disclosureCount ?? '0'}</b><span>disclosures</span></div>
          </div>

          <div className="ledger-row">
            <span>sealed domainTag</span>
            <code className="sealed">{ledger?.domainTagSealed ? '▒▒▒▒▒▒▒▒ · circuit-readable only' : '—'}</code>
          </div>
          <div className="ledger-row">
            <span>reviewer commitment</span>
            <code>{SHORT(ledger?.reviewerCommitment, 14)}</code>
          </div>
          <div className="ledger-row">
            <span>disclosure auditor</span>
            <code>{SHORT(ledger?.disclosureAuditor, 14)}</code>
          </div>
          <div className="ledger-row">
            <span>latest attestation</span>
            <code className={state?.last?.ok ? 'ok-code' : 'reject-code'}>
              {state?.last ? `${SHORT(state.last.key, 10)} · ${state.last.ok ? 'PASS' : 'FAIL'}` : '—'}
            </code>
          </div>

          <div className="ledger-title">ATTESTATION REGISTRY</div>
          <div className="registry" data-testid="registry">
            {(ledger?.attestations.length ?? 0) === 0 && <div className="empty">No attestations yet. Run a scenario.</div>}
            {ledger?.attestations.map((a, i) => (
              <div className="reg-row" key={a.key}>
                <span className="reg-index">#{i}</span>
                <code>{SHORT(a.key, 12)}</code>
                <span className={a.verdict ? 'verdict pass' : 'verdict fail'}>{a.verdict ? 'PASS' : 'FAIL'}</span>
                <span className="epoch">epoch {a.epoch}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="lower-grid">
        <div className="pane log" data-testid="event-log" ref={logRef}>
          <div className="pane-head">
            <div>
              <div className="kicker">CIRCUIT TRACE</div>
              <h2>Event log</h2>
            </div>
          </div>
          {(state?.log.length ?? 0) === 0 && <div className="empty">Waiting for a circuit call.</div>}
          {state?.log.map((entry) => (
            <div className={`log-row ${entry.kind}`} key={entry.id}>
              <span className="log-dot" />
              <div>
                <b>{entry.title}</b>
                <p>{entry.detail}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="pane never">
          <div className="pane-head">
            <div>
              <div className="kicker">PRIVACY GUARANTEE</div>
              <h2>Never written on-chain</h2>
            </div>
          </div>
          <ul className="never-list">
            <li><span>✕</span> The screen recording or any frame of it</li>
            <li><span>✕</span> The customer name, ticket ID or repo URL</li>
            <li><span>✕</span> The reviewer&apos;s identity — only a pseudonymous commitment</li>
            <li><span>✕</span> The evidence preimage — only a one-way commitment</li>
          </ul>
          <div className="callout">
            <b>Selective disclosure.</b> The reporter can grant one named auditor access.
            The ledger records that a disclosure happened, not what was disclosed.
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="f-left"><b>ReplayPatch Confidential</b> · Midnight Buildathon Wave 3 · Apache-2.0</div>
        <div className="f-right">
          <a href="https://github.com/bernieboy0001/replaypatch/tree/main/contracts/compact/qa-attestation-v2.compact" target="_blank" rel="noreferrer">Compact source ↗</a>
          <a href="https://github.com/bernieboy0001/replaypatch/tree/main/tests/qa-attestation.test.ts" target="_blank" rel="noreferrer">Tests ↗</a>
        </div>
      </footer>
    </>
  );
}
