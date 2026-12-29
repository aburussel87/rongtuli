import 'dart:typed_data';

import '../../../core/data/json.dart';
import '../../artworks/models.dart' show Author, authorOf;

/// The API accepts only these (and 😡, from an earlier set).
const reactions = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const unsent = 'Message unsent';
const maxFiles = 5, maxFileMb = 15;

/// How long after sending a message its text can still be changed. The API has the same limit.
const _editWindow = Duration(minutes: 15);

/// Whether someone is here now, and since when they aren't.
typedef Presence = ({bool online, DateTime? lastSeenAt});
Presence presenceOf(Json j) => (online: j['online'] as bool, lastSeenAt: dateOf(j['lastSeenAt']));

/// Someone in a chat, and how far messages reached them and were read.
class ThreadPerson {
  const ThreadPerson({required this.author, this.lastReadAt, this.lastDeliveredAt, this.presence});
  ThreadPerson.fromJson(Json j)
      : author = authorOf(j),
        lastReadAt = dateOf(j['lastReadAt']),
        lastDeliveredAt = dateOf(j['lastDeliveredAt']),
        presence = j['online'] is bool ? presenceOf(j) : null;

  final Author author;
  final DateTime? lastReadAt, lastDeliveredAt;

  /// When it was loaded. Afterwards presenceProvider knows better.
  final Presence? presence;

  String get id => author.id;
  String get name => author.displayName;

  ThreadPerson moved({DateTime? read, DateTime? delivered}) =>
      ThreadPerson(author: author, presence: presence, lastReadAt: _later(read, lastReadAt), lastDeliveredAt: _later(delivered, lastDeliveredAt));
}

/// Ticks only move forward.
DateTime? _later(DateTime? a, DateTime? b) => a == null || (b != null && b.isAfter(a)) ? b : a;

class Attachment {
  const Attachment({required this.id, required this.isPhoto, required this.name, required this.size, this.width, this.height, this.local});
  Attachment.fromJson(Json j)
      : id = j['id'] as String,
        isPhoto = j['kind'] == 'IMAGE',
        name = j['name'] as String,
        size = j['size'] as int,
        width = j['width'] as int?,
        height = j['height'] as int?,
        local = null;

  final String id, name;
  final bool isPhoto;
  final int size;
  final int? width, height;

  /// A photo I just sent, shown from this device.
  final Uint8List? local;

  Attachment withLocal(Uint8List? bytes) => Attachment(id: id, isPhoto: isPhoto, name: name, size: size, width: width, height: height, local: bytes);
}

typedef Quote = ({String id, String? senderId, String? senderName, String preview});
typedef Reaction = ({String userId, String emoji});

/// Being sent (from this device), not sent, or stored.
enum Sending { pending, failed, done }

class Message {
  const Message({
    required this.id,
    required this.body,
    required this.createdAt,
    this.clientId,
    this.isSystem = false,
    this.sender,
    this.deleted = false,
    this.editedAt,
    this.replyTo,
    this.reactions = const [],
    this.attachments = const [],
    this.requestId,
    this.sending = Sending.done,
    this.progress = 0,
  });

  factory Message.fromJson(Json j) => Message(
        id: j['id'] as String,
        clientId: j['clientId'] as String?,
        body: j['body'] as String,
        isSystem: j['isSystem'] as bool,
        createdAt: dateOf(j['createdAt'])!,
        sender: maybe(j['sender'], authorOf),
        deleted: j['deleted'] as bool? ?? false,
        editedAt: dateOf(j['editedAt']),
        replyTo: maybe(j['replyTo'], (q) {
          final sender = q['sender'] as Json?;
          return (id: q['id'] as String, senderId: sender?['id'] as String?, senderName: sender?['displayName'] as String?, preview: q['preview'] as String);
        }),
        reactions: listOf(j['reactions'], (r) => (userId: r['userId'] as String, emoji: r['emoji'] as String)),
        attachments: listOf(j['attachments'], Attachment.fromJson),
        requestId: j['requestId'] as String?,
      );

  final String id, body;

  /// This device's own id for it, while and after sending.
  final String? clientId;
  final bool isSystem, deleted;
  final DateTime createdAt;
  final DateTime? editedAt;
  final Author? sender;
  final Quote? replyTo;
  final List<Reaction> reactions;
  final List<Attachment> attachments;

  /// Someone asks to own an artwork: shown as a card.
  final String? requestId;
  final Sending sending;

  /// How much of its files has gone up, 0 to 1.
  final double progress;

  /// Stays the same when the server's copy replaces mine.
  String get key => clientId ?? id;
  bool get stored => sending == Sending.done;
  bool same(Message other) => id == other.id || (other.clientId != null && clientId == other.clientId);

  /// I can still change this message's text.
  bool canEdit(String? me) => sender?.id == me && !isSystem && !deleted && stored && body.isNotEmpty && DateTime.now().difference(createdAt) < _editWindow;

  /// The text, or "Sent 2 photos" when there is none. Worded like the API does for the inbox.
  String get preview {
    if (deleted) return unsent;
    final n = attachments.length;
    if (body.isNotEmpty || n == 0) return body;
    if (attachments.every((a) => a.isPhoto)) return n == 1 ? 'Sent a photo' : 'Sent $n photos';
    return n == 1 ? 'Sent a file: ${attachments.first.name}' : 'Sent $n files';
  }

  Message copyWith({String? body, DateTime? Function()? editedAt, Quote? replyTo, List<Reaction>? reactions, List<Attachment>? attachments, Sending? sending, double? progress, bool? deleted}) => Message(
        id: id,
        clientId: clientId,
        isSystem: isSystem,
        createdAt: createdAt,
        sender: sender,
        body: body ?? this.body,
        editedAt: editedAt == null ? this.editedAt : editedAt(),
        replyTo: replyTo ?? this.replyTo,
        reactions: reactions ?? this.reactions,
        attachments: attachments ?? this.attachments,
        requestId: requestId,
        sending: sending ?? this.sending,
        progress: progress ?? this.progress,
        deleted: deleted ?? this.deleted,
      );
}

typedef CommissionRef = ({String id, int number, String title});
CommissionRef _commissionOf(Json j) => (id: j['id'] as String, number: j['number'] as int, title: j['title'] as String);

class Thread {
  const Thread({required this.id, required this.participants, required this.messages, required this.hasMore, this.commission});
  Thread.fromJson(Json j)
      : id = j['id'] as String,
        commission = maybe(j['commission'], _commissionOf),
        participants = listOf(j['participants'], ThreadPerson.fromJson),
        messages = listOf(j['messages'], Message.fromJson),
        hasMore = j['hasMore'] as bool;

  final String id;
  final CommissionRef? commission;
  final List<ThreadPerson> participants;

  /// Oldest first.
  final List<Message> messages;
  final bool hasMore;

  Thread copyWith({List<ThreadPerson>? participants, List<Message>? messages, bool? hasMore}) =>
      Thread(id: id, commission: commission, participants: participants ?? this.participants, messages: messages ?? this.messages, hasMore: hasMore ?? this.hasMore);
}

typedef LastMessage = ({String? id, String body, bool isSystem, String? senderId, DateTime createdAt});

/// A chat in the list.
class Conversation {
  const Conversation({required this.id, required this.people, this.commission, this.last, this.unread = 0});
  Conversation.fromJson(Json j)
      : id = j['id'] as String,
        people = listOf(j['with'], ThreadPerson.fromJson),
        commission = maybe(j['commission'], _commissionOf),
        last = maybe(j['lastMessage'], (m) => (id: m['id'] as String?, body: m['body'] as String, isSystem: m['isSystem'] as bool, senderId: m['senderId'] as String?, createdAt: dateOf(m['createdAt'])!)),
        unread = j['unreadCount'] as int? ?? (j['unread'] == true ? 1 : 0);

  final String id;

  /// The others in it.
  final List<ThreadPerson> people;
  final CommissionRef? commission;
  final LastMessage? last;
  final int unread;

  Conversation copyWith({List<ThreadPerson>? people, LastMessage? last, int? unread}) =>
      Conversation(id: id, commission: commission, people: people ?? this.people, last: last ?? this.last, unread: unread ?? this.unread);

  bool matches(String words) => words.isEmpty || [people.firstOrNull?.name, people.firstOrNull?.author.username, commission?.title].any((t) => t?.toLowerCase().contains(words) ?? false);
}

enum Tick { pending, failed, sent, delivered, seen }

/// How far my message got: sent, delivered to them, or seen by them.
Tick tickOf(DateTime createdAt, List<ThreadPerson> others, [Sending sending = Sending.done]) {
  if (sending == Sending.failed) return Tick.failed;
  if (sending == Sending.pending) return Tick.pending;
  bool past(DateTime? at) => at != null && !at.isBefore(createdAt);
  if (others.isEmpty) return Tick.sent;
  if (others.every((p) => past(p.lastReadAt))) return Tick.seen;
  if (others.every((p) => past(p.lastDeliveredAt) || past(p.lastReadAt))) return Tick.delivered;
  return Tick.sent;
}
