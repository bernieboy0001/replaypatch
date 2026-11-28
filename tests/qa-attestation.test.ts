// This file is part of ReplayPatch.
// SPDX-License-Identifier: Apache-2.0
//
// Simulator tests for the compiled Wave 3 Compact contract.
// Every assertion drives the generated contract runtime, not a reimplementation.

import { beforeEach, describe, expect, it } from 'vitest';
import {
  QAAttestationSimulator,
  key32,
  pad32,
  reporterCommitment,
} from '../lib/midnight/simulator.js';

const ADMIN = key32(1);
const REPORTER = key32(2);
const STRANGER = key32(9);

const REC_A = pad32('recording-alpha');
const PATCH_A = pad32('patch-alpha');
const SALT_A = pad32('salt-alpha');
const REC_B = pad32('recording-beta');
const PATCH_B = pad32('patch-beta');
const SALT_B = pad32('salt-beta');
const AUDITOR = pad32('auditor-key');

describe('ReplayPatch Confidential — compiled Compact contract', () => {
  let sim: QAAttestationSimulator;

  beforeEach(async () => {
    sim = new QAAttestationSimulator(ADMIN, REPORTER);
    await sim.addReviewer(reporterCommitment(REPORTER));
  });

  it('initialises with a sealed domain tag and an empty registry', () => {
    const fresh = new QAAttestationSimulator(ADMIN, REPORTER);
    expect(fresh.state.attestations.isEmpty()).toBe(true);
    expect(fresh.state.nullifiers.isEmpty()).toBe(true);
    expect(fresh.state.domainTag.some((b) => b !== 0)).toBe(true);
    expect(fresh.state.total).toBe(1n);
  });

  it('accepts a reviewer only from the credential admin', async () => {
    expect(sim.state.reviewers.size()).toBe(1n);

    // Same ledger, but this caller holds the wrong admin witness key.
    sim.setAdminKey(STRANGER);
    await expect(
      sim.addReviewer(reporterCommitment(STRANGER)),
    ).rejects.toThrow(/not the credential admin/);
    expect(sim.state.reviewers.size()).toBe(1n);
  });

  it('records a credentialed attestation without publishing its preimage', async () => {
    const key = await sim.attest(REC_A, PATCH_A, true, SALT_A);
    const state = sim.state;

    expect(state.attestations.size()).toBe(1n);
    expect(state.nullifiers.size()).toBe(1n);
    expect(state.total).toBe(2n);

    const entry = state.attestations.lookup(key);
    expect(entry.verdict).toBe(true);
    expect(entry.epoch).toBe(2n);
    expect(entry.evidence.some((b) => b !== 0)).toBe(true);
  });

  it('rejects a second attestation of the same recording', async () => {
    await sim.attest(REC_A, PATCH_A, true, SALT_A);
    await expect(
      sim.attest(REC_A, PATCH_A, true, SALT_A),
    ).rejects.toThrow(/already attested/);
    expect(sim.state.attestations.size()).toBe(1n);
  });

  it('rejects an uncredentialed reporter', async () => {
    sim.setReporterKey(STRANGER);
    await expect(
      sim.attest(REC_A, PATCH_A, true, SALT_A),
    ).rejects.toThrow(/not credentialed/);
    expect(sim.state.attestations.isEmpty()).toBe(true);
  });

  it('verifies the preimage and rejects a forged verdict', async () => {
    const key = await sim.attest(REC_A, PATCH_A, true, SALT_A);
    await expect(sim.verify(key, REC_A, PATCH_A, true, SALT_A)).resolves.toBeUndefined();
    await expect(
      sim.verify(key, REC_A, PATCH_A, false, SALT_A),
    ).rejects.toThrow(/verdict does not match/);
  });

  it('still verifies the first attestation after a later one is recorded', async () => {
    // Wave 2 stored one global attestation, so this assertion could not pass.
    const first = await sim.attest(REC_A, PATCH_A, true, SALT_A);
    const second = await sim.attest(REC_B, PATCH_B, false, SALT_B);

    expect(first).not.toEqual(second);
    expect(sim.state.attestations.size()).toBe(2n);
    await expect(sim.verify(first, REC_A, PATCH_A, true, SALT_A)).resolves.toBeUndefined();
    await expect(sim.verify(second, REC_B, PATCH_B, false, SALT_B)).resolves.toBeUndefined();
  });

  it('records a scoped disclosure only when the original reporter asks', async () => {
    const key = await sim.attest(REC_A, PATCH_A, true, SALT_A);
    await sim.discloseTo(key, AUDITOR);

    expect(sim.state.disclosures.member(key)).toBe(true);
    expect(sim.state.disclosures.lookup(key)).toEqual(AUDITOR);

    sim.setReporterKey(STRANGER);
    await expect(sim.discloseTo(key, AUDITOR)).rejects.toThrow(/only the reporter/);
  });
});
