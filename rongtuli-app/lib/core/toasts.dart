import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

enum ToastTone { info, good, bad }

/// The sender of a chat message, shown as a message-style pop-up.
typedef ToastSender = ({String username, String displayName, String? avatarUrl});

class Toast {
  Toast(this.text, {this.link, this.tone = ToastTone.info, this.from});
  final String text;

  /// The page it opens.
  final String? link;
  final ToastTone tone;
  final ToastSender? from;
}

/// Short messages that pop up over any page.
class Toasts extends Notifier<List<Toast>> {
  @override
  List<Toast> build() => const [];

  void show(String text, {String? link, ToastTone tone = ToastTone.info, ToastSender? from}) {
    final toast = Toast(text, link: link, tone: tone, from: from);
    state = [...state.skip(state.length > 3 ? state.length - 3 : 0), toast];
    // Messages stay a little longer: there's a name and a preview to read.
    Timer(Duration(seconds: from != null || tone == ToastTone.bad ? 7 : 5), () => dismiss(toast));
  }

  void good(String text, {String? link}) => show(text, link: link, tone: ToastTone.good);
  void bad(Object error) => show('$error', tone: ToastTone.bad);

  void dismiss(Toast toast) {
    // Its time can run out after the app has closed.
    if (!ref.mounted) return;
    state = [...state.where((t) => t != toast)];
  }
}

final toastsProvider = NotifierProvider<Toasts, List<Toast>>(Toasts.new);
