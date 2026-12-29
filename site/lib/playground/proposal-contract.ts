// Proposal access is a separate, explicit permission. A Phase 3 action
// share never creates a proposal draft or discloses the rest of a design.
import type { Recipient } from './context-contract.ts';
import type { Document } from './document.ts';

export type Base = { feature: string; id: string; revision: string };
export type PermitRequest = Base & { recipient: string; minutes: 5 | 15 | 30 };
export type Permit = {
  id: string; recipient: Recipient; expiresAt: string; base: Base; name: string; number: number;
};
export type PermitPreview = {
  preview: string; permit: Permit; payload: { revision: string; document: Document; checks: { count: number; items: unknown[] } };
  operations: string[];
};
export type ProposalAccess = { recipients: Recipient[]; permits: Permit[] };
export type ClientRequest =
  | { action: 'inspect' }
  | { action: 'apply'; requestId: string; draft: string; operations: unknown[] }
  | { action: 'submit'; requestId: string; draft: string; title: string };
export type Submission = {
  permit: Permit; workspaceId: string; author: string; title: string; requestId: string;
  operations: unknown[]; renderer: string; domainVersion: string; document: Document;
};
export type ProposalSummary = {
  id: string; title: string; recipient: Recipient; base: Base; name: string; number: number;
  state: 'submitted' | 'adopted' | 'declined' | 'undone';
  createdAt: string; revision?: string; adopter?: string;
};
export type ProposalDetail = ProposalSummary & {
  original: Document; current: Document; candidate: Document; latest: string; latestNumber: number;
  adoption?: { before: Document; from: number; to: number };
  domain?: string; operations: unknown[]; comparison: string; blocked?: string;
};
export type Decision = {
  id: string; action: 'adopt' | 'decline' | 'undo'; requestId: string; comparison: string;
};
