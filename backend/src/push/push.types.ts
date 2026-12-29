/** Which settings switch a push belongs to. Notices from moderators have none: they are always sent. */
export type PushKind = 'messages' | 'orders' | 'social';

/** Staff-panel topics worth an alert, and the word for one of them. Each is also the permission that gets it. */
export const STAFF_ALERTS = { reports: 'report', disputes: 'case', promotions: 'ad', artworks: 'artwork to check' } as const;
export type StaffAlert = keyof typeof STAFF_ALERTS;
export const isStaffAlert = (topic?: string): topic is StaffAlert => !!topic && topic in STAFF_ALERTS;

export interface PushContent {
  title: string;
  body: string;
  /** Site path to open on tap, e.g. /messages/abc. */
  link?: string;
  /** Notifications with the same tag replace each other on the device (one per chat). */
  tag?: string;
  /** Sender's photo for chat messages. */
  image?: string | null;
}
