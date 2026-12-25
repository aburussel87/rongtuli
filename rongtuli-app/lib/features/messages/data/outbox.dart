
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

import '../../../core/data/json.dart';
import '../../../core/files.dart';
import '../../../core/providers.dart';
import '../../../core/session.dart';
import '../../../core/uuid.dart';
import '../../artworks/models.dart' show Author;
import 'models.dart';

/// Messages on their way.
class Outbox {
  Outbox(this._ref);
  final Ref _ref;

  /// The files of messages not stored yet, by client id, so a failed one can be sent again.
  final _files = <String, List<PickedFile>>{};

  /// The last text on its way in each chat: the next one waits for it, so they arrive in order.
  final _lastText = <String, Future<void>>{};

  /// A new message of mine, as the chat shows it before the server has it.
  Message draft(Me me, String body, List<PickedFile> picked, Quote? replyTo) {
    final clientId = uuid();
    if (picked.isNotEmpty) _files[clientId] = picked;
    final Author sender = (id: me.id, username: me.username, displayName: me.displayName, avatarUrl: me.avatarUrl);
    return Message(
      id: 'local-$clientId',
      clientId: clientId,
      body: body,
      createdAt: DateTime.now(),
      sender: sender,
      replyTo: replyTo,
      sending: Sending.pending,
      attachments: [
        for (final (i, f) in picked.indexed) Attachment(id: '$clientId-$i', isPhoto: isPhoto(f.bytes), name: f.name, size: f.bytes.length, local: isPhoto(f.bytes) ? f.bytes : null),
      ],
    );
  }

  void forget(Message m) => _files.remove(m.clientId);

  Future<Message> send(String chat, Message m, void Function(double part) onProgress) async {
    final path = '/conversations/$chat/messages';
    final fields = {if (m.body.isNotEmpty) 'body': m.body, if (m.replyTo != null) 'replyToId': m.replyTo!.id, 'clientId': m.clientId!};
    final api = _ref.read(apiProvider);
    if (_files[m.clientId] case final picked?) {
      var shown = 0.0;
      final saved = await api.form<Json>(
        path,
        fields: fields,
        files: [for (final f in picked) http.MultipartFile.fromBytes('files', f.bytes, filename: f.name)],
        onProgress: (part) {
          // Every few percent is enough for the bar.
          if (part - shown < 0.04 && part < 1) return;
          shown = part;
          onProgress(part);
        },
      );
      forget(m);
      return Message.fromJson(saved);
    }
    final before = _lastText[chat] ?? Future.value();
    final sent = before.then((_) => api.post<Json>(path, fields));
    // The one after waits for this one, whether it worked or not.
    _lastText[chat] = sent.then((_) {}, onError: (_) {});
    return Message.fromJson(await sent);
  }
}

final outboxProvider = Provider((ref) {
  // Nothing of one member's stays for the next.
  ref.watch(memberIdProvider);
  return Outbox(ref);
});
