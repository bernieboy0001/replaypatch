// This file is part of ReplayPatch.
// SPDX-License-Identifier: Apache-2.0
//
// In-process simulator for the compiled Wave 3 Compact contract.
// No node, wallet, indexer or proof server is required. Every circuit call
// below is executed by the generated contract runtime, never reimplemented.

import {
  CompactTypeBytes,
  CompactTypeVector,
  createCircuitContext,
  createConstructorContext,
  persistentHash,
  sampleContractAddress,
  type CircuitContext,
  type WitnessContext,
} from '@midnight-ntwrk/compact-runtime';
import { setNetworkId } from '@midnight-ntwrk/midnight-js-network-id';
import {
  Contract,
  ledger,
  type Ledger,
} from '../../contracts/compact/out-v2/contract/index.js';

setNetworkId('undeployed');

const COIN = '0'.repeat(64);
const ADDRESS = sampleContractAddress();

export type PrivateState = {
  reporterKey: Uint8Array;
  adminKey: Uint8Array;
};

export function key32(seed: number): Uint8Array {
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) out[i] = (seed + i * 17) & 0xff;
  return out;
}

export function pad32(text: string): Uint8Array {
  const out = new Uint8Array(32);
  out.set(new TextEncoder().encode(text).slice(0, 32));
  return out;
}

/** Must match reporterId() in qa-attestation-v2.compact. */
export function reporterCommitment(reporterKey: Uint8Array): Uint8Array {
  return persistentHash(
    new CompactTypeVector(2, new CompactTypeBytes(32)),
    [pad32('rp:reporter:'), reporterKey],
  );
}

export function hashHex(input: string): Uint8Array {
  // Deterministic, dependency-free stand-in for a client-side digest.
  // In the app, hashes come from WebCrypto SHA-256 over the actual file.
  const out = new Uint8Array(32);
  for (let i = 0; i < input.length; i += 1) {
    out[i % 32] = (out[i % 32] ^ input.charCodeAt(i)) & 0xff;
  }
  return out;
}

const witnesses = {
  localReporterKey: (ctx: WitnessContext<Ledger, PrivateState>): [PrivateState, Uint8Array] => [
    ctx.privateState,
    ctx.privateState.reporterKey,
  ],
  localAdminKey: (ctx: WitnessContext<Ledger, PrivateState>): [PrivateState, Uint8Array] => [
    ctx.privateState,
    ctx.privateState.adminKey,
  ],
};

export class QAAttestationSimulator {
  private readonly contract = new Contract<PrivateState>(witnesses);
  private ctx: CircuitContext<PrivateState>;

  constructor(
    private readonly adminKey: Uint8Array = key32(1),
    reporterKey: Uint8Array = key32(2),
  ) {
    const initial = this.contract.initialState(
      createConstructorContext({ reporterKey, adminKey }, COIN),
      adminKey,
    );
    this.ctx = createCircuitContext(
      ADDRESS,
      initial.currentZswapLocalState,
      initial.currentContractState,
      initial.currentPrivateState,
    );
  }

  /** Rebuild the circuit context with new private witnesses, keeping the ledger. */
  private withPrivateState(patch: Partial<PrivateState>): void {
    this.ctx = createCircuitContext(
      ADDRESS,
      this.ctx.currentZswapLocalState,
      this.ctx.currentQueryContext.state,
      { ...this.ctx.currentPrivateState, ...patch },
    );
  }

  /** Switch the local witness key without resetting the ledger. */
  setReporterKey(reporterKey: Uint8Array): void {
    this.withPrivateState({ reporterKey });
  }

  /** Switch the admin witness key without resetting the ledger. */
  setAdminKey(adminKey: Uint8Array): void {
    this.withPrivateState({ adminKey });
  }

  async addReviewer(commitment: Uint8Array): Promise<void> {
    const result = await this.contract.impureCircuits.addReviewer(this.ctx, commitment);
    this.ctx = result.context;
  }

  async attest(
    recordingHash: Uint8Array,
    patchHash: Uint8Array,
    ok: boolean,
    salt: Uint8Array,
  ): Promise<Uint8Array> {
    const result = await this.contract.impureCircuits.attest(
      this.ctx, recordingHash, patchHash, ok, salt,
    );
    this.ctx = result.context;
    return result.result;
  }

  async verify(
    key: Uint8Array,
    recordingHash: Uint8Array,
    patchHash: Uint8Array,
    ok: boolean,
    salt: Uint8Array,
  ): Promise<void> {
    const result = await this.contract.impureCircuits.verify(
      this.ctx, key, recordingHash, patchHash, ok, salt,
    );
    this.ctx = result.context;
  }

  async discloseTo(key: Uint8Array, auditor: Uint8Array): Promise<void> {
    const result = await this.contract.impureCircuits.discloseTo(this.ctx, key, auditor);
    this.ctx = result.context;
  }

  get state(): Ledger {
    return ledger(this.ctx.currentQueryContext.state);
  }
}
