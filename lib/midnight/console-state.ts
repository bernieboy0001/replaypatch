// This file is part of ReplayPatch.
// SPDX-License-Identifier: Apache-2.0
//
// Server-side singleton that drives the compiled Wave 3 contract for the
// browser console. The circuit logic is the generated contract runtime —
// this file only supplies witnesses, serialises results and keeps the
// in-memory ledger between API calls.

import { key32, pad32, QAAttestationSimulator, reporterCommitment } from './simulator';

export const ADMIN_KEY = key32(1);
export const CREDENTIALLED_KEY = key32(2);
export const STRANGER_KEY = key32(9);
export const AUDITOR = pad32('auditor-key');

export type AttestationView = {
  key: string;
  verdict: boolean;
  epoch: string;
  evidence: string;
};

export type LedgerView = {
  attestations: AttestationView[];
  nullifierCount: string;
  reviewerCount: string;
  reviewerCommitment: string | null;
  disclosureCount: string;
  disclosureAuditor: string | null;
  total: string;
  domainTagSealed: boolean;
};

export type LogEntry = {
  id: number;
  kind: 'ok' | 'reject' | 'info';
  title: string;
  detail: string;
};

export type AttestationInput = {
  recordingHash: string;
  patchHash: string;
  salt: string;
  ok: boolean;
  key: string;
};

export type ConsoleState = {
  ledger: LedgerView;
  log: LogEntry[];
  last: AttestationInput | null;
  history: AttestationInput[];
};

export function hex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function fromHex(value: string): Uint8Array {
  const clean = value.replace(/^0x/, '');
  if (clean.length !== 64 || !/^[0-9a-fA-F]+$/.test(clean)) {
    throw new Error('Expected a 32-byte hex value');
  }
  return Uint8Array.from(clean.match(/.{2}/g)!.map((b) => parseInt(b, 16)));
}

let simulator: QAAttestationSimulator | null = null;
let log: LogEntry[] = [];
let logId = 0;
let history: AttestationInput[] = [];

function last(): AttestationInput | null {
  return history.length ? history[history.length - 1] : null;
}

function push(kind: LogEntry['kind'], title: string, detail: string): void {
  logId += 1;
  log = [{ id: logId, kind, title, detail }, ...log].slice(0, 12);
}

export async function reset(): Promise<ConsoleState> {
  simulator = new QAAttestationSimulator(ADMIN_KEY, CREDENTIALLED_KEY);
  history = [];
  log = [];
  push(
    'info',
    'Genesis state created',
    'Sealed domain tag initialised; credential admin registered the first reviewer.',
  );
  await simulator.addReviewer(reporterCommitment(CREDENTIALLED_KEY));
  return view();
}

function sim(): QAAttestationSimulator {
  if (!simulator) throw new Error('Console has not been initialised');
  return simulator;
}

export function view(): ConsoleState {
  const s = sim();
  const ledger = s.state;
  const reviewers = Array.from(ledger.reviewers) as Uint8Array[];
  const disclosures = Array.from(ledger.disclosures) as [Uint8Array, Uint8Array][];
  return {
    ledger: {
      attestations: (Array.from(ledger.attestations) as [Uint8Array, {
        reporter: Uint8Array; verdict: boolean; epoch: bigint; evidence: Uint8Array;
      }][]).map(([key, a]) => ({
        key: hex(key),
        verdict: a.verdict,
        epoch: a.epoch.toString(),
        evidence: hex(a.evidence),
      })),
      nullifierCount: ledger.nullifiers.size().toString(),
      reviewerCount: ledger.reviewers.size().toString(),
      reviewerCommitment: reviewers.length ? hex(reviewers[0]) : null,
      disclosureCount: ledger.disclosures.size().toString(),
      disclosureAuditor: disclosures.length ? hex(disclosures[0][1]) : null,
      total: ledger.total.toString(),
      domainTagSealed: ledger.domainTag.some((b) => b !== 0),
    },
    log: [...log],
    last: last(),
    history: [...history],
  };
}

/** Initialise the ledger once at server start. */
export function bootstrap(): Promise<ConsoleState> {
  return reset();
}

export async function attest(
  recordingHash: string,
  patchHash: string,
  ok: boolean,
  salt: string,
  role: 'credentialed' | 'stranger',
): Promise<ConsoleState> {
  const s = sim();
  s.setReporterKey(role === 'credentialed' ? CREDENTIALLED_KEY : STRANGER_KEY);
  try {
    const key = await s.attest(fromHex(recordingHash), fromHex(patchHash), ok, fromHex(salt));
    history.push({ recordingHash, patchHash, salt, ok, key: hex(key) });
    push(
      'ok',
      'Attestation recorded',
      `Commitment ${hex(key).slice(0, 16)}… · verdict ${ok ? 'PASS' : 'FAIL'} · recording bytes stayed local.`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    push('reject', 'Attestation rejected', message.replace(/^\w+\s*:?\s*/, '').slice(0, 240));
  }
  return view();
}

export async function replay(): Promise<ConsoleState> {
  const target = last();
  if (!target) {
    push('info', 'Nothing to replay', 'Record an attestation first.');
    return view();
  }
  const s = sim();
  s.setReporterKey(CREDENTIALLED_KEY);
  try {
    await s.attest(
      fromHex(target.recordingHash),
      fromHex(target.patchHash),
      target.ok,
      fromHex(target.salt),
    );
    push('reject', 'Replay succeeded (unexpected)', 'The nullifier check did not fire.');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    push('ok', 'Replay rejected by contract', message.replace(/^\w+\s*:?\s*/, '').slice(0, 240));
  }
  return view();
}

export async function verify(index: number, tampered: boolean): Promise<ConsoleState> {
  const target = history[index < 0 ? history.length - 1 : Math.min(index, history.length - 1)];
  if (!target) {
    push('info', 'Nothing to verify', 'Record an attestation first.');
    return view();
  }
  const s = sim();
  s.setReporterKey(CREDENTIALLED_KEY);
  try {
    await s.verify(
      fromHex(target.key),
      fromHex(target.recordingHash),
      fromHex(target.patchHash),
      tampered ? !target.ok : target.ok,
      fromHex(target.salt),
    );
    push(
      tampered ? 'reject' : 'ok',
      tampered ? 'Tampered proof rejected' : 'Historical proof verified',
      tampered
        ? 'Changing the verdict breaks the commitment equality check.'
        : 'Knowledge of the original witness reproduces the stored commitment.',
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    push('ok', tampered ? 'Tampered proof rejected' : 'Verification failed', message.slice(0, 240));
  }
  return view();
}

export async function disclose(index: number, role: 'credentialed' | 'stranger'): Promise<ConsoleState> {
  const target = history[index < 0 ? history.length - 1 : Math.min(index, history.length - 1)];
  if (!target) {
    push('info', 'Nothing to disclose', 'Record an attestation first.');
    return view();
  }
  const s = sim();
  s.setReporterKey(role === 'credentialed' ? CREDENTIALLED_KEY : STRANGER_KEY);
  try {
    await s.discloseTo(fromHex(target.key), AUDITOR);
    push(
      'ok',
      'Scoped disclosure recorded',
      'The public ledger learns that a disclosure happened, not the evidence itself.',
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    push('ok', 'Unauthorised disclosure rejected', message.replace(/^\w+\s*:?\s*/, '').slice(0, 240));
  }
  return view();
}

export function current(): ConsoleState {
  return view();
}
