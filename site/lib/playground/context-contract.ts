// An external reader receives only the payload the author saw before granting access.
import type { DecisionSide } from './decision.ts';

export type ContextField = 'wording' | 'rule' | 'participant' | 'evidence' | 'checks';
export type Scope = {
  side: DecisionSide;
  fields: ContextField[];
  columns: string[];
};
export type Recipient = { id: string; identity: string; client: string; organization: string };
export type ShareRequest = Scope & { recipient: string; minutes: 5 | 15 | 30 };
export type Payload = Record<string, unknown>;
// Only the author can see the starting record label and the design name.
export type ShareLabel = { design: string; action: string; start: string; number: number; columns: string[] };
export type SharePreview = { preview: string; recipient: Recipient; payload: Payload; expiresAt: string; label: ShareLabel };
export type Grant = { id: string; recipient: Recipient; expiresAt: string; scope: Scope; label: ShareLabel };
export type Sharing = { recipients: Recipient[]; grants: Grant[] };
