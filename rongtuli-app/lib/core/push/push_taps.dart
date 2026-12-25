import 'dart:async';

import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/widgets.dart';

import 'push.dart';

/// The page a notification is about: the server sends the whole address.
String? pagePathOf(Object? link) {
  final uri = Uri.tryParse(link is String ? link : '');
  if (uri == null || !uri.path.startsWith('/') || uri.path.startsWith('//')) return null;
  return uri.hasQuery ? '${uri.path}?${uri.query}' : uri.path;
}

/// Opens the right page when a notification is tapped, also when that is what started the app.
class PushTaps extends StatefulWidget {
  const PushTaps({super.key, required this.open, required this.child});
  final void Function(String path) open;
  final Widget child;

  @override
  State<PushTaps> createState() => _PushTapsState();
}

class _PushTapsState extends State<PushTaps> {
  StreamSubscription<RemoteMessage>? _taps;

  @override
  void initState() {
    super.initState();
    _listen();
  }

  Future<void> _listen() async {
    final messaging = await messagingOrNull();
    if (messaging == null || !mounted) return;
    _taps = FirebaseMessaging.onMessageOpenedApp.listen(_open);
    if (await messaging.getInitialMessage() case final first?) _open(first);
  }

  void _open(RemoteMessage message) {
    final path = pagePathOf(message.data['link']);
    if (path != null && mounted) widget.open(path);
  }

  @override
  void dispose() {
    _taps?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
