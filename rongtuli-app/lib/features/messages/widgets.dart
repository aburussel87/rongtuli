import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/private_picture.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/models.dart' show Author;
import 'data/models.dart';
import 'data/presence.dart';

/// Someone's photo with a dot: green while active, grey when they aren't.
class PersonPhoto extends ConsumerWidget {
  const PersonPhoto(this.person, {super.key, this.size = 40, this.dot = true});
  final Author? person;
  final double size;
  final bool dot;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final presence = dot && person != null ? ref.watch(presenceProvider.select((all) => all[person!.id])) : null;
    return Stack(clipBehavior: Clip.none, children: [
      Avatar(name: person?.displayName ?? '?', username: person?.username, url: person?.avatarUrl, size: size),
      if (presence != null)
        Positioned(
          right: -2,
          bottom: -2,
          child: Semantics(
            label: presence.online ? activeNow : 'Inactive',
            child: Container(
              width: 16,
              height: 16,
              decoration: BoxDecoration(shape: BoxShape.circle, color: presence.online ? context.c.good : const Color(0xFFB5B3C7), border: Border.all(color: context.c.page, width: 2)),
            ),
          ),
        ),
    ]);
  }
}

/// "Active now", "Active 5m ago", "Inactive" under a name.
class PresenceText extends ConsumerStatefulWidget {
  const PresenceText(this.userId, {super.key});
  final String userId;

  @override
  ConsumerState<PresenceText> createState() => _PresenceTextState();
}

class _PresenceTextState extends ConsumerState<PresenceText> {
  /// Counts the minutes up while the chat stays open.
  late final _minute = Timer.periodic(const Duration(minutes: 1), (_) => setState(() {}));

  @override
  void initState() {
    super.initState();
    _minute;
  }

  @override
  void dispose() {
    _minute.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final label = presenceLabel(ref.watch(presenceProvider.select((all) => all[widget.userId])));
    if (label == null) return const SizedBox.shrink();
    return Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: label == activeNow ? context.c.goodText : context.c.muted));
  }
}

/// Clock while sending, ✓ sent, ✓✓ delivered, coloured ✓✓ seen.
class TickIcon extends StatelessWidget {
  const TickIcon(this.tick, {super.key, required this.colour, required this.seen});
  final Tick tick;
  final Color colour, seen;

  @override
  Widget build(BuildContext context) {
    final (icon, label) = switch (tick) {
      Tick.pending => (TIcons.clock, 'Sending'),
      Tick.failed => (TIcons.alert, 'Not sent'),
      Tick.sent => (TIcons.check, 'Sent'),
      Tick.delivered => (TIcons.checkCheck, 'Delivered'),
      Tick.seen => (TIcons.checkCheck, 'Seen'),
    };
    return Semantics(label: label, child: Ico(icon, size: 14, stroke: 2.2, colour: tick == Tick.seen ? seen : colour));
  }
}

/// Whoever is typing gets their photo and a bubble of dots.
class TypingBubble extends StatelessWidget {
  const TypingBubble(this.people, {super.key});
  final List<ThreadPerson> people;

  @override
  Widget build(BuildContext context) => Semantics(
        liveRegion: true,
        label: typingText([for (final p in people) p.name]),
        child: Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Row(crossAxisAlignment: CrossAxisAlignment.end, spacing: 8, children: [
            PersonPhoto(people.first.author, size: 28, dot: false),
            Container(
              height: 36,
              padding: const EdgeInsets.symmetric(horizontal: 14),
              decoration: BoxDecoration(color: context.c.surface, borderRadius: const BorderRadius.all(Radius.circular(16)).copyWith(bottomLeft: const Radius.circular(6)), boxShadow: chatShadow),
              child: const TypingDots(),
            ),
          ]),
        ),
      );
}

const chatShadow = [BoxShadow(color: Color(0x1A000000), blurRadius: 3, offset: Offset(0, 1))];

/// A chat's photo: from this device while it is being sent, from the API afterwards. Only people in the
/// chat can load it.
class ChatPhoto extends StatelessWidget {
  const ChatPhoto(this.chat, this.photo, {super.key, this.fit = BoxFit.cover, this.full = false});
  final String chat;
  final Attachment photo;
  final BoxFit fit;

  /// With all its pixels, to look at closely.
  final bool full;

  @override
  Widget build(BuildContext context) => photo.local != null
      ? ReadyPicture(MemoryImage(photo.local!), alt: photo.name, fit: fit, full: full)
      : PrivatePicture(attachmentPath(chat, photo), alt: photo.name, fit: fit, full: full);
}

String attachmentPath(String chat, Attachment a) => '/conversations/$chat/attachments/${a.id}';
