import type {
  MessageKey,
  PrivacyRequestOutcome,
  PrivacyRequestStatus,
  PrivacyRequestType,
  PrivacyRequester,
} from '@bkl/contracts';
import type { BadgeTone } from '../../../shared/ui/index.ts';

/** Catalogue keys for the privacy enums (FR-113). */
export const TYPE_LABEL: Record<PrivacyRequestType, MessageKey> = {
  access: 'prv.type.access',
  rectification: 'prv.type.rectification',
  erasure: 'prv.type.erasure',
};

export const STATUS_LABEL: Record<PrivacyRequestStatus, MessageKey> = {
  open: 'prv.status.open',
  completed: 'prv.status.completed',
  rejected: 'prv.status.rejected',
};

export const STATUS_TONE: Record<PrivacyRequestStatus, BadgeTone> = {
  open: 'info',
  completed: 'arrival',
  rejected: 'neutral',
};

export const REQUESTER_LABEL: Record<PrivacyRequester, MessageKey> = {
  guardian: 'prv.requester.guardian',
  student: 'prv.requester.student',
  authority: 'prv.requester.authority',
  other: 'prv.requester.other',
};

export const OUTCOME_LABEL: Record<PrivacyRequestOutcome, MessageKey> = {
  exported: 'prv.outcome.exported',
  rectified: 'prv.outcome.rectified',
  anonymised: 'prv.outcome.anonymised',
  no_change: 'prv.outcome.no_change',
  rejected: 'prv.outcome.rejected',
};
