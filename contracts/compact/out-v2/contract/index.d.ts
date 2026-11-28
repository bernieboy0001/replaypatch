import type * as __compactRuntime from '@midnight-ntwrk/compact-runtime';

export type Witnesses<PS> = {
  localReporterKey(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
  localAdminKey(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
}

export type ImpureCircuits<PS> = {
  addReviewer(context: __compactRuntime.CircuitContext<PS>,
              reviewerCommitment_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  attest(context: __compactRuntime.CircuitContext<PS>,
         recordingHash_0: Uint8Array,
         patchHash_0: Uint8Array,
         ok_0: boolean,
         salt_0: Uint8Array): __compactRuntime.CircuitResults<PS, Uint8Array>;
  verify(context: __compactRuntime.CircuitContext<PS>,
         key_0: Uint8Array,
         recordingHash_0: Uint8Array,
         patchHash_0: Uint8Array,
         ok_0: boolean,
         salt_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  discloseTo(context: __compactRuntime.CircuitContext<PS>,
             key_0: Uint8Array,
             auditor_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
}

export type ProvableCircuits<PS> = {
  addReviewer(context: __compactRuntime.CircuitContext<PS>,
              reviewerCommitment_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  attest(context: __compactRuntime.CircuitContext<PS>,
         recordingHash_0: Uint8Array,
         patchHash_0: Uint8Array,
         ok_0: boolean,
         salt_0: Uint8Array): __compactRuntime.CircuitResults<PS, Uint8Array>;
  verify(context: __compactRuntime.CircuitContext<PS>,
         key_0: Uint8Array,
         recordingHash_0: Uint8Array,
         patchHash_0: Uint8Array,
         ok_0: boolean,
         salt_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  discloseTo(context: __compactRuntime.CircuitContext<PS>,
             key_0: Uint8Array,
             auditor_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
}

export type PureCircuits = {
}

export type Circuits<PS> = {
  addReviewer(context: __compactRuntime.CircuitContext<PS>,
              reviewerCommitment_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  attest(context: __compactRuntime.CircuitContext<PS>,
         recordingHash_0: Uint8Array,
         patchHash_0: Uint8Array,
         ok_0: boolean,
         salt_0: Uint8Array): __compactRuntime.CircuitResults<PS, Uint8Array>;
  verify(context: __compactRuntime.CircuitContext<PS>,
         key_0: Uint8Array,
         recordingHash_0: Uint8Array,
         patchHash_0: Uint8Array,
         ok_0: boolean,
         salt_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
  discloseTo(context: __compactRuntime.CircuitContext<PS>,
             key_0: Uint8Array,
             auditor_0: Uint8Array): __compactRuntime.CircuitResults<PS, []>;
}

export type Ledger = {
  attestations: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): { reporter: Uint8Array,
                                 verdict: boolean,
                                 epoch: bigint,
                                 evidence: Uint8Array
                               };
    [Symbol.iterator](): Iterator<[Uint8Array, { reporter: Uint8Array, verdict: boolean, epoch: bigint, evidence: Uint8Array }]>
  };
  nullifiers: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  reviewers: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  disclosures: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): Uint8Array;
    [Symbol.iterator](): Iterator<[Uint8Array, Uint8Array]>
  };
  readonly adminKeyHash: Uint8Array;
  readonly total: bigint;
  readonly domainTag: Uint8Array;
}

export type ContractReferenceLocations = any;

export declare const contractReferenceLocations : ContractReferenceLocations;

export declare class Contract<PS = any, W extends Witnesses<PS> = Witnesses<PS>> {
  witnesses: W;
  circuits: Circuits<PS>;
  impureCircuits: ImpureCircuits<PS>;
  provableCircuits: ProvableCircuits<PS>;
  constructor(witnesses: W);
  initialState(context: __compactRuntime.ConstructorContext<PS>,
               adminKey_0: Uint8Array): __compactRuntime.ConstructorResult<PS>;
}

export declare function ledger(state: __compactRuntime.StateValue | __compactRuntime.ChargedState): Ledger;
export declare const pureCircuits: PureCircuits;
