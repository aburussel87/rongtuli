import type { PushKind } from '../push/push.types';
/**
 * Topics tell open panels which data to re-fetch through the normal API. Apart from chat
 * messages (pushed only to the people in that conversation, who could read them over HTTP
 * anyway), events carry no business data.
 */
export type Topic =
  | 'artworks'
  | 'orders'
  | 'commissions'
  | 'messages'
  | 'notifications'
  | 'cart'
  | 'reports'
  | 'disputes'
  | 'users'
  | 'staff'
  | 'settings'
  | 'payouts'
  | 'discounts';

export interface NoticePayload {
  text: string;
  link?: string;
  topic?: Topic;
  /** Chat messages only: who sent it and the message preview, for a message-style pop-up. */
  from?: { id: string; username: string; displayName: string; avatarUrl: string | null };
  preview?: string;
  /**
   * Which push switch this belongs to, or false for never (moderation). Unset: worked out from
   * the link (orders, commissions, cases → orders; artworks and profiles → social).
   */
  push?: PushKind | false;
}

/** "Someone is typing in a conversation you're part of." Sent only to the other participants. */
export interface TypingPayload {
  conversationId: string;
  userId: string;
  typing: boolean;
}

/** A conversation partner came online or left. Sent only to people who share a conversation. */
export interface PresencePayload {
  userId: string;
  online: boolean;
  lastSeenAt: string | null;
}

/** A new chat message, pushed whole (like Messenger) to every participant's open tabs. */
export interface MessagePayload {
  conversationId: string;
  message: {
    id: string;
    body: string;
    isSystem: boolean;
    createdAt: Date | string;
    sender: { id: string; username: string; displayName: string; avatarUrl: string | null } | null;
  };
}

/** Someone read a conversation up to `at`. Sent only to the other participants. */
export interface ReadPayload {
  conversationId: string;
  userId: string;
  at: string;
}

export const STAFF_ROOM = 'staff';
export const userRoom = (id: string) => `user:${id}`;
export const sessionRoom = (id: string) => `session:${id}`;
export const roleRoom = (role: string) => `role:${role}`;
