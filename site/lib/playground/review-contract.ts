import type { Document } from './document.ts';
import type { DecisionSide } from './decision.ts';

export type Comparison = {
  title: string;
  layout: 'phone' | 'tablet';
  scale: 1 | 1.5;
  sides: [DecisionSide, DecisionSide];
};
export type ReviewSummary = Comparison & { id: string; author: string; createdAt: string };
export type Alternative = DecisionSide & {
  number: number;
  document: Document;
  domain?: string;
  domainVersion: string;
  briefRevision: string;
  brief: { name: string; purpose: string; brief: string };
};
export type Feedback = {
  requestId: string;
  side: 0 | 1;
  kind: 'comment' | 'approve' | 'reject';
  text: string;
  author: string;
  createdAt: string;
};
export type FixedReview = Omit<ReviewSummary, 'sides'> & {
  sides: [Alternative, Alternative]; renderer: string; player: string; feedback: Feedback[];
};
