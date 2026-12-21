/** Which settings switch a push belongs to. Moderation notices are never pushed. */
export type PushKind = 'messages' | 'orders' | 'social';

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
