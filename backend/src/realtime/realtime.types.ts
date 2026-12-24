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

/** Someone is writing a comment on an artwork you have open. */
export interface CommentTypingPayload {
  artworkId: string;
  user: { id: string; username: string; displayName: string; avatarUrl: string | null };
  typing: boolean;
}

/** A new comment, sent whole to everyone who has the artwork open. */
export interface CommentPayload {
  artworkId: string;
  comment: {
    id: string;
    body: string;
    createdAt: Date | string;
    author: { id: string; username: string; displayName: string; avatarUrl: string | null };
  };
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
    deleted: boolean;
    createdAt: Date | string;
    sender: { id: string; username: string; displayName: string; avatarUrl: string | null } | null;
    replyTo: { id: string; sender: { id: string; displayName: string } | null; preview: string } | null;
    reactions: { userId: string; emoji: string }[];
    attachments: { id: string; kind: 'IMAGE' | 'FILE'; name: string; size: number; width: number | null; height: number | null }[];
  };
}

/** Someone reacted to a message, or took it back (null). Sent to everyone in the conversation. */
export interface ReactionPayload {
  conversationId: string;
  messageId: string;
  userId: string;
  emoji: string | null;
}

/** Someone read a conversation up to `at`. Sent only to the other participants. */
export interface ReadPayload {
  conversationId: string;
  userId: string;
  at: string;
}

export const STAFF_ROOM = 'staff';
export const userRoom = (id: string) => `user:${id}`;
/** Signed-in people who have this artwork's page open. */
export const artworkRoom = (id: string) => `artwork:${id}`;
export const sessionRoom = (id: string) => `session:${id}`;
export const roleRoom = (role: string) => `role:${role}`;
