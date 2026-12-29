import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:tulio/core/files.dart';
import 'package:tulio/core/uuid.dart';
import 'package:tulio/core/off_platform.dart';
import 'package:tulio/features/messages/bubble/message_text.dart';
import 'package:tulio/features/messages/data/chat_time.dart';
import 'package:tulio/features/messages/data/models.dart';
import 'package:tulio/features/messages/data/thread.dart';

final start = DateTime(2026, 12, 25, 10);
const ana = (id: 'ana', username: 'ana', displayName: 'Ana Beltrán', avatarUrl: null);
Message msg(String id, int minute, {String? clientId, Sending sending = Sending.done, List<Attachment> files = const [], String body = 'hi'}) =>
    Message(id: id, clientId: clientId, body: body, createdAt: start.add(Duration(minutes: minute)), sender: ana, sending: sending, attachments: files);
Thread chat(List<Message> messages, {bool hasMore = false, List<ThreadPerson> people = const []}) => Thread(id: 'c', participants: people, messages: messages, hasMore: hasMore);

void main() {
  test('ticks: sent, delivered, seen', () {
    ThreadPerson to({int? read, int? got}) => ThreadPerson(author: ana, lastReadAt: read == null ? null : start.add(Duration(minutes: read)), lastDeliveredAt: got == null ? null : start.add(Duration(minutes: got)));
    expect(tickOf(start, [to()]), Tick.sent);
    expect(tickOf(start, [to(read: -5, got: 0)]), Tick.delivered);
    expect(tickOf(start, [to(read: 1)]), Tick.seen);
    expect(tickOf(start, [to(read: 1), to(got: 1)]), Tick.delivered);
    expect(tickOf(start, [to(read: 1)], Sending.failed), Tick.failed);
  });

  test('ticks never go back', () {
    final p = ThreadPerson(author: ana, lastReadAt: start);
    expect(p.moved(read: start.subtract(const Duration(minutes: 1))).lastReadAt, start);
    expect(p.moved(read: start.add(const Duration(minutes: 1))).lastReadAt, start.add(const Duration(minutes: 1)));
  });

  group('loading a chat again', () {
    List<String> ids(Thread t) => [for (final m in t.messages) m.id];

    test('keeps older messages, and mine that are not stored yet', () {
      final shown = chat([msg('1', 1), msg('2', 2), msg('3', 3), msg('local-x', 0, clientId: 'x', sending: Sending.failed)], hasMore: true);
      final merged = mergeThread(shown, chat([msg('2', 2), msg('3', 3), msg('4', 4)]));
      expect(ids(merged), ['1', '2', '3', '4', 'local-x']);
      expect(merged.hasMore, isTrue);
    });

    test('my message shows once after it is stored', () {
      final merged = mergeThread(chat([msg('local-x', 1, clientId: 'x', sending: Sending.pending)]), chat([msg('9', 1, clientId: 'x')]));
      expect(ids(merged), ['9']);
    });

    test('starts again when there would be a gap', () => expect(ids(mergeThread(chat([msg('1', 1)]), chat([msg('60', 60)], hasMore: true))), ['60']));

    test('keeps my photo from this device', () {
      Attachment photo([Uint8List? local]) => Attachment(id: 'p', isPhoto: true, name: 'a.webp', size: 1, local: local);
      final merged = mergeThread(chat([msg('1', 1, files: [photo(Uint8List(1))])]), chat([msg('1', 1, files: [photo()])]));
      expect(merged.messages.single.attachments.single.local, isNotNull);
    });
  });

  test('messages close together are one block', () {
    expect(sameRun(msg('1', 0), msg('2', 4)), isTrue);
    expect(sameRun(msg('1', 0), msg('2', 6)), isFalse);
    expect(sameRun(null, msg('2', 6)), isFalse);
  });

  test('days and times as on the website', () {
    final now = DateTime(2026, 12, 25, 18);
    expect(dayLabel(DateTime(2026, 12, 25, 1), now), 'Today');
    expect(dayLabel(DateTime(2026, 12, 24, 23), now), 'Yesterday');
    expect(dayLabel(DateTime(2026, 12, 12), now), 'Sat, 12 Dec');
    expect(dayLabel(DateTime(2025, 12, 12), now), 'Fri, 12 Dec 2025');
    expect(shortTime(DateTime(2026, 12, 25, 9, 5), now), '09:05');
    expect(shortTime(DateTime(2026, 12, 22), now), 'Tue');
    expect(shortTime(DateTime(2025, 3, 2), now), '2 Mar 25');
  });

  test('a message without text says what it holds', () {
    const photo = Attachment(id: '1', isPhoto: true, name: 'a.jpg', size: 1), file = Attachment(id: '2', isPhoto: false, name: 'b.pdf', size: 1);
    expect(msg('1', 0, body: '', files: const [photo, photo]).preview, 'Sent 2 photos');
    expect(msg('1', 0, body: '', files: const [file]).preview, 'Sent a file: b.pdf');
    expect(msg('1', 0, body: '', files: const [photo, file]).preview, 'Sent 2 files');
  });

  test('a pasted table becomes a list', () {
    final blocks = splitTables('Prices:\nSize\tPrice\nA4\t500\nA3\t900\nok');
    expect([for (final b in blocks) b.text], ['Prices:', null, 'ok']);
    expect(blocks[1].rows!.last, ['A3', '900']);
    expect(splitTables('one\ttab only').single.text, 'one\ttab only');
  });

  test('warns about paying elsewhere, in English and Bangla', () {
    for (final text in ['send to bKash', '01711 223344', '০১৭১১২২৩৩৪৪', 'a@b.com', 'pay me directly', 'বিকাশ করুন', 'on WhatsApp?', 'see https://example.com/me', 'www.my-shop.com', 'fb.com/tomas', 'wa.me/88017', 'https://tulio.bd.evil.com/pay']) {
      expect(looksOffPlatform(text), isTrue, reason: text);
    }
    for (final text in ['I love this painting', 'order 1200 for 3 prints', 'ছবিটা সুন্দর', 'like https://tulio.bd/art/red-boat', 'It is on https://www.tulio.bd.']) {
      expect(looksOffPlatform(text), isFalse, reason: text);
    }
  });

  test('ids and photo files', () {
    expect(uuid(), matches(RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')));
    expect(isPhoto(Uint8List.fromList([0xFF, 0xD8, 0xFF, 0])), isTrue);
    expect(isPhoto(Uint8List.fromList('%PDF-1.7'.codeUnits)), isFalse);
    expect(isPhoto(Uint8List(2)), isFalse);
  });
}
