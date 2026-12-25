import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tulio/core/api/api.dart';
import 'package:tulio/core/api/token_store.dart';
import 'package:tulio/core/live/live.dart';
import 'package:tulio/core/providers.dart';
import 'package:tulio/core/session.dart';
import 'package:tulio/core/theme/look.dart';
import 'package:tulio/core/theme/theme.dart';
import 'package:tulio/features/messages/data/models.dart';
import 'package:tulio/features/messages/data/presence.dart';
import 'package:tulio/features/messages/data/thread.dart';
import 'package:tulio/features/messages/thread/thread_view.dart';
import 'package:tulio/widgets/ui/toast.dart';

const me = {'id': 'me', 'username': 'rafi', 'displayName': 'Rafi Khan', 'avatarUrl': null};
const ana = {'id': 'ana', 'username': 'ana', 'displayName': 'Ana Beltrán', 'avatarUrl': null};

/// A chat's server, in memory.
class Server {
  Server(int messages) : stored = [for (var i = 0; i < messages; i++) message('m$i', i.isEven ? me : ana, 'message number $i', DateTime.now().subtract(Duration(minutes: messages - i)))];
  final List<Map<String, Object?>> stored;
  final calls = <String>[];
  bool down = false;

  /// Runs after the server has worked out its answer and before it arrives.
  void Function(String call)? meanwhile;

  static Map<String, Object?> message(String id, Map<String, Object?> from, String body, DateTime at, {String? clientId}) => {
        'id': id, 'clientId': clientId, 'body': body, 'isSystem': false, 'deleted': false, 'createdAt': at.toUtc().toIso8601String(), 'editedAt': null, //
        'sender': from, 'replyTo': null, 'reactions': <Object>[], 'attachments': <Object>[],
      };

  Future<http.Response> answer(http.Request r) async {
    final path = r.url.path.replaceFirst('/api', '');
    calls.add('${r.method} $path');
    http.Response ok(Object? body) {
      final bytes = utf8.encode(jsonEncode(body));
      meanwhile?.call('${r.method} $path');
      return http.Response.bytes(bytes, 200);
    }

    if (path == '/auth/me') return ok({...me, 'email': 'r@example.com'});
    if (path == '/notifications/counts') return ok({'notifications': 0, 'messages': 0, 'cart': 0});
    if (down) return http.Response('{"message":"Server is resting"}', 503);
    if (r.method == 'POST' && path.endsWith('/messages')) {
      final b = jsonDecode(r.body) as Map;
      final m = message('s${stored.length}', me, b['body'] as String, DateTime.now(), clientId: b['clientId'] as String);
      stored.add(m);
      return ok(m);
    }
    if (r.method == 'PATCH') {
      final m = stored.firstWhere((m) => path.endsWith('/${m['id']}'));
      m['body'] = (jsonDecode(r.body) as Map)['body'];
      m['editedAt'] = DateTime.now().toUtc().toIso8601String();
      return ok(m);
    }
    if (r.method == 'GET' && path == '/conversations/c') {
      final before = r.url.queryParameters['before'];
      final all = before == null ? stored : [...stored.where((m) => (m['createdAt']! as String).compareTo(before) < 0)];
      final page = all.length > 50 ? all.sublist(all.length - 50) : all;
      return ok({'id': 'c', 'commission': null, 'participants': [me, {...ana, 'online': true, 'lastSeenAt': null}], 'messages': page, 'hasMore': all.length > 50});
    }
    return ok({'ok': true});
  }
}

class Offline extends Live {
  @override
  Null build() => null;
}

void main() {
  late ProviderContainer app;
  late Server server;

  Future<void> open(WidgetTester tester, int messages) async {
    SharedPreferences.setMockInitialValues({});
    tester.view.physicalSize = const Size(390, 780);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    server = Server(messages);
    final tokens = TokenStore();
    app = ProviderContainer(retry: (_, _) => null, overrides: [
      tokensProvider.overrideWithValue(tokens),
      prefsProvider.overrideWithValue(await SharedPreferences.getInstance()),
      apiProvider.overrideWithValue(Api(tokens, client: MockClient(server.answer))),
      liveProvider.overrideWith(Offline.new),
    ]);
    await app.read(sessionProvider.future);
    app.read(herePathProvider.notifier).set('/messages/c');
    await tester.pumpWidget(UncontrolledProviderScope(
      container: app,
      child: MaterialApp(theme: themeOf(Look.standard()), home: Scaffold(body: Stack(children: [const Positioned.fill(child: ThreadView('c')), ToastLayer(open: (_) {})]))),
    ));
    await settle(tester);
  }

  testWidgets('opens at the latest message, and tells the server it was read', (tester) async {
    await open(tester, 30);
    expect(find.textContaining('message number 29', findRichText: true), findsOneWidget);
    expect(find.textContaining('message number 0', findRichText: true), findsNothing);
    expect(find.text('Active now'), findsOneWidget);
    expect(server.calls, contains('POST /conversations/c/read'));
    await close(tester, app);
  });

  testWidgets('a chat that is not on screen is not marked read', (tester) async {
    await open(tester, 3);
    server.calls.clear();
    app.read(herePathProvider.notifier).set('/@ana');
    app.read(_hand).add('x1', ana, 'are you there');
    await settle(tester);
    expect(server.calls, isNot(contains('POST /conversations/c/read')));
    app.read(herePathProvider.notifier).set('/messages/c');
    await settle(tester);
    expect(server.calls, contains('POST /conversations/c/read'));
    await close(tester, app);
  });

  testWidgets('older messages load by themselves, and the place is kept', (tester) async {
    await open(tester, 120);
    await tester.drag(find.byType(CustomScrollView), const Offset(0, 6000));
    await settle(tester);
    expect(app.read(threadProvider('c')).value!.messages.length, greaterThan(50));
    expect(tester.takeException(), isNull);
    await close(tester, app);
  });

  testWidgets('a new message while reading further up does not move the page', (tester) async {
    await open(tester, 40);
    await tester.drag(find.byType(CustomScrollView), const Offset(0, 900));
    await settle(tester);
    final reading = find.textContaining('message number 2', findRichText: true).first;
    final at = tester.getTopLeft(reading);
    app.read(_hand).add('x1', ana, 'one more thing');
    await settle(tester);
    expect(tester.getTopLeft(reading), at);
    expect(find.text('1 new'), findsOneWidget);
    await tester.tap(find.text('1 new'));
    await settle(tester);
    expect(find.textContaining('one more thing', findRichText: true), findsOneWidget);
    expect(find.text('1 new'), findsNothing);
    await close(tester, app);
  });

  testWidgets('sends, and a failed message can be sent again', (tester) async {
    await open(tester, 3);
    await tester.enterText(find.byType(TextField), 'hello there');
    await tester.pump();
    server.down = true;
    await tester.tap(find.bySemanticsLabel('Send'));
    await settle(tester);
    expect(find.text('Not sent · Tap to retry'), findsOneWidget);
    server.down = false;
    await tester.tap(find.text('Not sent · Tap to retry'));
    await settle(tester);
    expect(find.text('Not sent · Tap to retry'), findsNothing);
    expect(find.textContaining('hello there', findRichText: true), findsOneWidget);
    expect(server.stored.where((m) => m['body'] == 'hello there').length, 1);
    await close(tester, app);
  });

  testWidgets('hold a message: react, reply and edit', (tester) async {
    await open(tester, 3);
    final mine = find.textContaining('message number 2', findRichText: true);
    await tester.longPress(mine);
    await settle(tester);
    for (final label in ['Reply', 'Edit', 'Copy', 'Unsend', 'React ❤️']) {
      expect(find.bySemanticsLabel(label), findsWidgets, reason: label);
    }
    await tester.tap(find.bySemanticsLabel('React ❤️'));
    await settle(tester);
    expect(app.read(threadProvider('c')).value!.messages.last.reactions, [(userId: 'me', emoji: '❤️')]);

    await tester.longPress(mine);
    await settle(tester);
    await tester.tap(find.text('Edit'));
    await settle(tester);
    expect(find.text('Editing message'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'better words');
    await tester.pump();
    await tester.tap(find.bySemanticsLabel('Save changes'));
    await settle(tester);
    expect(find.textContaining('better words', findRichText: true), findsOneWidget);
    expect(find.textContaining('Edited'), findsOneWidget);
    expect(server.stored.last['body'], 'better words');
    await close(tester, app);
  });

  testWidgets('a reaction that overtakes an answer from the server stays', (tester) async {
    await open(tester, 3);
    final thread = app.read(threadProvider('c').notifier);
    List<Object> reactions() => app.read(threadProvider('c')).value!.messages.last.reactions;

    // To a message whose sending isn't answered yet.
    server.meanwhile = (call) {
      if (call != 'POST /conversations/c/messages') return;
      app.read(_hand).put(server.stored.last);
      thread.reacted(server.stored.last['id']! as String, 'ana', '👍');
    };
    await tester.enterText(find.byType(TextField), 'quick one');
    await tester.pump();
    await tester.tap(find.bySemanticsLabel('Send'));
    await settle(tester);
    expect(reactions(), [(userId: 'ana', emoji: '👍')]);

    // While the chat loads again.
    server.meanwhile = (call) {
      if (call != 'GET /conversations/c') return;
      server.meanwhile = null;
      server.stored.last['reactions'] = [{'userId': 'ana', 'emoji': '😂'}];
      thread.reacted(server.stored.last['id']! as String, 'ana', '😂');
    };
    await thread.refresh();
    expect(reactions(), [(userId: 'ana', emoji: '😂')]);
    await close(tester, app);
  });

  testWidgets('swiping a message right replies to it', (tester) async {
    await open(tester, 3);
    await tester.drag(find.textContaining('message number 1', findRichText: true), const Offset(140, 0));
    await settle(tester);
    expect(find.text('Replying to Ana Beltrán'), findsOneWidget);
    await close(tester, app);
  });

  testWidgets('shows who is typing, and seen', (tester) async {
    await open(tester, 3);
    app.read(typingProvider.notifier).put('c', 'ana', true);
    await settle(tester);
    expect(find.text('Ana is typing…'), findsOneWidget);
    app.read(typingProvider.notifier).put('c', 'ana', false);
    app.read(threadProvider('c').notifier).receipt('ana', read: DateTime.now());
    await settle(tester);
    expect(find.text('Seen'), findsOneWidget);
    await close(tester, app);
  });
}

/// Plays the live connection's part.
final _hand = Provider(_Hand.new);

class _Hand {
  _Hand(this.ref);
  final Ref ref;
  void add(String id, Map<String, Object?> from, String body) => put(Server.message(id, from, body, DateTime.now()));
  void put(Map<String, Object?> message) => ref.read(chatChangesProvider).addMessage('c', Message.fromJson(jsonDecode(jsonEncode(message)) as Map<String, dynamic>));
}

/// Not pumpAndSettle: loaders and typing dots never stop moving.
Future<void> settle(WidgetTester tester) async {
  for (var i = 0; i < 12; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

Future<void> close(WidgetTester tester, ProviderContainer app) async {
  await tester.pumpWidget(const SizedBox());
  app.dispose();
  await tester.pump(const Duration(minutes: 6));
  debugDefaultTargetPlatformOverride = null;
}
