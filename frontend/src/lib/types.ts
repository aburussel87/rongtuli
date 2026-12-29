import type { Form } from '@/features/posting/words';
import type { Place } from '@/features/address/types';

export type Role = 'USER' | 'STAFF' | 'SUPER_ADMIN';
export type ListingType = 'ORIGINAL' | 'PRINT' | 'DIGITAL';

export interface Me {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: Role;
  adultConfirmed: boolean;
  avatarUrl: string | null;
  commissionsOpen: boolean;
  /** True for a few days after joining: the member can still change their username. */
  canChangeUsername: boolean;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface ArtistSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  location: string | null;
  commissionsOpen: boolean;
}

export interface ArtworkCard {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  medium: string;
  size: string | null;
  category: string;
  isMature: boolean;
  status: 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REMOVED';
  /** Said by the artist, and shown to everyone. */
  aiGenerated?: boolean;
  /** My own work: why our team didn't approve it. */
  reviewNote?: string | null;
  /** My own work, hidden because my free plan has no room for it. */
  hiddenByPlan?: boolean;
  publishedAt: string | null;
  artist: ArtistSummary;
  image: { url: string; width: number; height: number } | null;
  priceFromCents: number | null;
  badge: string;
  primaryListing: { type: ListingType; name: string; priceCents: number; editionSize: number | null } | null;
  likeCount: number;
  commentCount: number;
  liked: boolean;
  saved: boolean;
}

export interface Listing {
  id: string;
  type: ListingType;
  name: string;
  details: string | null;
  priceCents: number;
  shippingCents: number;
  editionSize: number | null;
  soldCount: number;
  remaining: number | null;
  available: boolean;
  commercialLicence: boolean;
  returnDays: number | null;
}

export type MarkCorner = 'TOP_LEFT' | 'TOP_RIGHT' | 'BOTTOM_LEFT' | 'BOTTOM_RIGHT';
export type Watermark = 'NONE' | 'SIGNATURE' | 'CENTRE' | 'TILED';

export interface ArtworkDetail {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  medium: string;
  size: string | null;
  year: number | null;
  tags: string[];
  madeHow: 'BY_HAND' | 'DIGITAL_BY_ME';
  /** My own work: when it passed the check, and who has it while it waits. */
  approvedAt?: string | null;
  waitingFor?: 'STAFF' | 'AI' | null;
  licence: 'PERSONAL' | 'COMMERCIAL_ON_REQUEST' | 'COMMERCIAL';
  /** The area. */
  shipsFrom: string | null;
  /** The full address, only for its artist. */
  shipsFromPlace?: Place | null;
  shippingDays: string | null;
  allowComments: boolean;
  isMature: boolean;
  status: 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REMOVED';
  /** Said by the artist, and shown to everyone. */
  aiGenerated?: boolean;
  /** My own work: why our team didn't approve it. */
  reviewNote?: string | null;
  publishedAt: string | null;
  /** Longest side of the public pictures, in pixels. */
  hiddenByPlan?: boolean;
  displayAsIs: boolean;
  displaySize: number;
  displayQuality: number;
  markStrength: number;
  markCorner: MarkCorner;
  watermark: Watermark;
  freeDownload: boolean;
  hasDownloadFile: boolean;
  /** The full-size file, locked with a key only its owner has. */
  original: { size: number; lockedAt: string; isMine: boolean; sold: boolean; sharedWithMe: boolean } | null;
  isOwner: boolean;
  /** `adjustable` is only there for the artist: false when the old mark can't be removed. */
  images: { id: string; url: string; width: number; height: number; adjustable?: boolean }[];
  artist: ArtistSummary & { followerCount: number; isFollowing: boolean; commissionFromCents: number | null };
  listings: Listing[];
  likeCount: number;
  saveCount: number;
  commentCount: number;
  liked: boolean;
  saved: boolean;
  moreFromArtist: ArtworkCard[];
}

export interface Comment {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; username: string; displayName: string; avatarUrl: string | null };
}

export interface CommissionPackage {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  turnaroundDays: number;
  isActive?: boolean;
}

/** What an artist earned by finishing jobs and commissions. */
export interface Experience {
  points: number;
  finished: number;
}

export interface Profile {
  id: string;
  username: string;
  displayName: string;
  bio: string | null;
  location: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  joinedAt: string;
  isMe: boolean;
  isFollowing: boolean;
  stats: { works: number; followers: number; following: number; sales: number; rating: number | null; reviewCount: number };
  /** Missing for a moment while the site is newer than the API. */
  experience?: Experience;
  commissions: { open: boolean; slots: number; slotsLeft: number; replyDays: number; packages: CommissionPackage[] };
}

export interface Review {
  id: string;
  rating: number;
  body: string;
  kind: string;
  createdAt: string;
  author: { username: string; displayName: string; avatarUrl: string | null } | null;
}

export type OrderStatus = 'PAID' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED' | 'REFUNDED';

export type TransferStatus = 'WAITING' | 'OFFERED' | 'ACCEPTED' | 'CANCELLED' | 'RETURNED';

export interface Order {
  id: string;
  /** T2612290001: T, the day, that day's serial number. */
  code: string;
  status: OrderStatus;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  refundCents: number | null;
  /** Fees charged on top of the price; part of the total. */
  buyerFeeCents: number;
  /** Only the seller gets these. */
  platformFeeCents?: number;
  payoutCents?: number;
  contactEmail: string;
  shipName: string | null;
  shipStreet: string | null;
  shipCity: string | null;
  shipPostcode: string | null;
  shipCountry: string | null;
  shipPlace: Place | null;
  carrier: string | null;
  trackingNumber: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  confirmedAt: string | null;
  /** When silence counts as the buyer confirming. */
  autoConfirmAt: string | null;
  createdAt: string;
  buyer: { id: string; username: string; displayName: string; avatarUrl: string | null } | null;
  seller: { id: string; username: string; displayName: string; avatarUrl: string | null } | null;
  items: {
    id: string;
    artworkId: string | null;
    artworkSlug: string | null;
    artworkTitle: string;
    listingName: string;
    type: ListingType;
    unitPriceCents: number;
    quantity: number;
    imageUrl: string | null;
    downloadedAt: string | null;
  }[];
  reviews: { id: string; rating: number; body: string }[];
  disputes: { id: string; status: string; createdAt: string }[];
  /** A digital original: its owner changes instead of anything being sent. */
  transfer: { id: string; status: TransferStatus; artworkId: string; originalId: string; offeredAt: string | null; acceptedAt: string | null; buyerHasKeys: boolean; sendAgain: boolean } | null;
  canReview: boolean;
  canShip: boolean;
  canCancel: boolean;
  canMarkDelivered: boolean;
  canConfirm: boolean;
  canDispute: boolean;
}

export type CommissionStatus =
  | 'REQUESTED'
  | 'DECLINED'
  | 'QUOTED'
  | 'ACCEPTED'
  | 'IN_PROGRESS'
  | 'SKETCH_REVIEW'
  | 'COLOUR_PASS'
  | 'FINAL_PREVIEW'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'DISPUTED';

export interface Person {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  location?: string | null;
}

export interface CommissionSummary {
  id: string;
  number: number;
  title: string;
  packageName: string;
  status: CommissionStatus;
  /** Null: from before there was a difference. It ends with a plain file. */
  form: Form | null;
  /** The time ran out. Refunded after `caseUntil`, unless there is a case or more time. */
  incompleteAt: string | null;
  /** The buyer has the finished piece: the parcel arrived, or they own the original. */
  arrivedAt: string | null;
  intendedUse: 'PERSONAL' | 'COMMERCIAL';
  startingPriceCents: number;
  quoteCents: number | null;
  budgetCents: number | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
  buyer: Person | null;
  artist: Person | null;
}

export interface CommissionDetail extends CommissionSummary {
  brief: string;
  neededBy: string | null;
  deliveryDays: number;
  /** Until when it is handed in or sent. The due date is when the buyer has it. */
  workDueDate: string | null;
  caseUntil: string | null;
  extensions: { id: string; days: number; reason: string | null; status: 'ASKED' | 'GRANTED' | 'REFUSED'; createdAt: string }[];
  /** The artist gets it once it is paid. */
  shipTo: { name: string; street: string; city: string; postcode: string; country: string; place: Place | null } | null;
  carrier: string | null;
  trackingNumber: string | null;
  transfer: Order['transfer'];
  quoteNote: string | null;
  paidCents: number;
  /** What the buyer still pays: the whole quote before accepting, then nothing. */
  owedCents: number;
  /** Fees on top of the price. Not sent to the artist. */
  buyerFeeCents?: number;
  /** Fees taken from the artist's money. Not sent to the buyer. */
  artistFeeCents?: number;
  refundCents: number | null;
  declineReason: string | null;
  cancelReason: string | null;
  changeRoundsIncluded: number;
  changeRoundsUsed: number;
  timestamps: Record<string, string | null>;
  /** When silence counts as the buyer confirming. */
  autoConfirmAt: string | null;
  role: 'buyer' | 'artist' | 'staff';
  stages: { label: string; state: 'done' | 'current' | 'upcoming' | 'stopped' }[];
  assets: { id: string; kind: 'REFERENCE' | 'SKETCH' | 'PREVIEW' | 'FINAL'; width: number | null; height: number | null; createdAt: string; url: string }[];
  conversationId: string | null;
  review: { id: string; rating: number; body: string } | null;
  disputes: { id: string; status: string; createdAt: string }[];
  actions: Record<
    | 'quote'
    | 'decline'
    | 'accept'
    | 'uploadReferences'
    | 'uploadSketch'
    | 'reviewSketch'
    | 'requestChanges'
    | 'uploadPreview'
    | 'markArrived'
    | 'askForTime'
    | 'answerTime'
    | 'giveTime'
    | 'confirm'
    | 'cancel'
    | 'review'
    | 'dispute',
    boolean
  >;
  cancelOutcome: string | null;
}

export interface Message {
  id: string;
  body: string;
  isSystem: boolean;
  createdAt: string;
  sender: Person | null;
  deleted?: boolean;
  /** This browser's own id for it, while and after sending. */
  clientId?: string | null;
  /** The sender changed the text after sending. */
  editedAt?: string | null;
  /** Only in this browser: still being sent (with how much of its files is up, in %), or not sent. */
  pending?: boolean;
  progress?: number;
  failed?: boolean;
  // Optional, so the site also works for the moment it is live before a new API version.
  replyTo?: { id: string; sender: { id: string; displayName: string } | null; preview: string } | null;
  reactions?: { userId: string; emoji: string }[];
  attachments?: MessageAttachment[];
  /** Someone asks to own an artwork: shown as a card. */
  requestId?: string | null;
}
export interface MessageAttachment {
  id: string;
  kind: 'IMAGE' | 'FILE';
  name: string;
  size: number;
  width: number | null;
  height: number | null;
  /** A photo I just sent, shown from this device. */
  localUrl?: string;
}

/** A chat participant as seen by another participant: presence, and how far messages reached them and were read. */
export interface ThreadPerson extends Person {
  lastReadAt?: string | null;
  lastDeliveredAt?: string | null;
  online?: boolean;
  lastSeenAt?: string | null;
}

export interface Thread {
  id: string;
  commission: { id: string; number: number; title: string } | null;
  participants: ThreadPerson[];
  messages: Message[];
  hasMore: boolean;
}

export interface ConversationSummary {
  id: string;
  lastMessageAt: string;
  commission: { id: string; number: number; title: string } | null;
  with: ThreadPerson[];
  lastMessage: { id?: string; body: string; isSystem: boolean; senderId: string | null; createdAt: string } | null;
  unread: boolean;
  unreadCount?: number;
}

/** A photo, file or link in "Media, files & links". */
export interface LibraryItem {
  messageId: string;
  createdAt: string;
  sender: { id: string; displayName: string } | null;
  file?: MessageAttachment;
  url?: string;
}
export type LibraryKind = 'media' | 'files' | 'links';

export interface Notification {
  id: string;
  text: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}
