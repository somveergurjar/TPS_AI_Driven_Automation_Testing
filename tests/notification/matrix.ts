/**
 * Notification matrix — single source of truth for the notification suite.
 * Transcribed from the client's Point 144 matrix, with the red/strikethrough review marks
 * applied (client confirmed 2026-10-22: "red = removed/wrong").
 *
 * Email recipients : PD, PE, AIU (affected individual user), APP (assigned approvers with Drawing
 *                    Approval Authority), PO (relevant plant owners), EXT (relevant externals).
 * In-app recipients: SA (Super Admin), PD, PE.
 */
export type EmailRecipient = 'PD' | 'PE' | 'AIU' | 'APP' | 'PO' | 'EXT';
export type InAppRecipient = 'SA' | 'PD' | 'PE';

export interface MatrixEvent {
  id: string;
  name: string;
  email: EmailRecipient[];
  inApp: InAppRecipient[];
  /** false = row struck out by the client: the event must NOT notify anyone. */
  inScope: boolean;
  /** Email still delivered when the user has Email Notifications switched OFF (client answer 2026-10-22). */
  emailAlwaysSent?: boolean;
  /** Client-side test status noted in the matrix document. */
  clientStatus?: string;
}

export const MATRIX: MatrixEvent[] = [
  { id: 'N1',  name: 'Account invitation issued or re-sent', email: ['AIU'], inApp: [], inScope: true, emailAlwaysSent: true, clientStatus: 'tested (Item 2 in Excel)' },
  { id: 'N2',  name: 'Account invitation delivery failed', email: [], inApp: ['SA'], inScope: true },
  // Red note: PE/PD were receiving an EMAIL for this — it must be an in-app notification only.
  { id: 'N3',  name: 'Project Engineer / Project Director added, removed or reassigned within a specific project', email: [], inApp: ['PD', 'PE'], inScope: true, clientStatus: 'not tested yet; email to PE/PD is a known defect' },
  { id: 'N4',  name: 'Project access granted', email: ['AIU'], inApp: [], inScope: true, clientStatus: 'tested' },
  { id: 'N5',  name: 'Project access amended, renewed or revoked', email: ['AIU'], inApp: [], inScope: true, emailAlwaysSent: true /* revoked only — see open question Q-N5 */, clientStatus: 'tested' },
  { id: 'N6',  name: 'Access grant expiring in 30 days', email: ['AIU'], inApp: [], inScope: true, clientStatus: 'tested' },
  { id: 'N7',  name: 'Access grant expired', email: ['AIU'], inApp: [], inScope: true, emailAlwaysSent: true, clientStatus: 'tested' },
  { id: 'N8',  name: 'Drawing submitted for client review', email: ['APP'], inApp: [], inScope: true, clientStatus: 'tested (Item 3 in Excel)' },
  { id: 'N9',  name: 'Client approves or rejects a drawing', email: ['APP', 'PO', 'EXT'], inApp: ['PD', 'PE'], inScope: true, clientStatus: 'tested (Item 4 in Excel)' },
  // Red mark: Super Admin X removed.
  { id: 'N10', name: 'Client response reminder — 3 days after drawing submitted for client review', email: ['APP'], inApp: ['PD', 'PE'], inScope: true, clientStatus: 'tested, waiting results' },
  // Row struck out by the client: removed from the matrix.
  { id: 'N11', name: 'Client response overdue', email: [], inApp: [], inScope: false, clientStatus: 'struck out — removed' },
  { id: 'N12', name: 'Drawing recalled or withdrawn, where permitted', email: ['APP'], inApp: ['PD', 'PE'], inScope: true, clientStatus: 'tested (Item 6 in Excel)' },
  { id: 'N13', name: 'External decision (approved/rejected) recorded by TPS', email: ['PD', 'PE', 'APP', 'PO'], inApp: ['PD', 'PE'], inScope: true, clientStatus: 'tested (Item 5 in Excel)' },
  { id: 'N14', name: 'Critical access, security or email-delivery failure', email: [], inApp: ['SA'], inScope: true },
];

export const byId = (id: string) => MATRIX.find(e => e.id === id)!;
