import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/motion/paint_pan.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import '../profile/edit_profile.dart';
import 'data.dart';
import 'experience_badge.dart';
import 'follow_button.dart';

/// Banner, photo, name, actions and the figures.
class ArtistHeader extends ConsumerStatefulWidget {
  const ArtistHeader(this.p, {super.key});
  final Profile p;

  @override
  ConsumerState<ArtistHeader> createState() => _ArtistHeaderState();
}

class _ArtistHeaderState extends ConsumerState<ArtistHeader> {
  int? _followers;
  bool _opening = false;

  Future<void> _message() async {
    setState(() => _opening = true);
    try {
      final chat = await ref.read(apiProvider).post<Json>('/conversations/with/${widget.p.username}');
      if (mounted) context.open('/messages/${chat['id']}');
    } catch (e) {
      ref.read(toastsProvider.notifier).bad(e);
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final (c, p) = (context.c, widget.p);
    final wide = context.isWide;
    final side = wide ? 24.0 : 16.0;
    final banner = wide ? 224.0 : 160.0;
    final lift = wide ? 64.0 : 48.0;
    final photo = Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(shape: BoxShape.circle, color: c.surface),
      child: Avatar(name: p.displayName, username: p.username, url: p.avatarUrl, size: 112),
    );
    final name = Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 4, children: [
      Semantics(header: true, child: Text(p.displayName, style: context.title(wide ? 36 : 24))),
      Text('@${p.username}${p.location == null ? '' : ' · ${p.location}'} · Joined ${p.joinedAt.year}', style: context.text(14, colour: c.muted)),
      if (p.bio?.isNotEmpty ?? false) ConstrainedBox(constraints: const BoxConstraints(maxWidth: 576), child: Text(p.bio!, style: context.text(14, colour: c.ink2))),
    ]);
    final actions = Wrap(spacing: 8, runSpacing: 8, children: [
      if (p.isMe) ...[
        Button('Edit profile', kind: Btn.soft, onTap: () => editProfile(context, p.username)),
        Button('Upload', onTap: () => context.open('/upload')),
      ] else ...[
        FollowButton(username: p.username, following: p.isFollowing, kind: Btn.dark, small: false, onChanged: (n) => setState(() => _followers = n)),
        Button('Message', kind: Btn.soft, busy: _opening, onTap: () => requireLogin(context, ref, _message)),
        if (p.commissionsOpen) Button('Commission me', onTap: () => context.open('/commission/${p.username}')),
      ],
    ]);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Stack(clipBehavior: Clip.none, children: [
        // The banner fills the box from edge to edge; the photo sits half over it.
        Positioned(
          left: -side,
          right: -side,
          top: 0,
          height: banner,
          child: ClipRRect(
            borderRadius: BorderRadius.vertical(top: Radius.circular(wide ? cardRadius : 0)),
            child: PaintPan(child: p.bannerUrl == null ? const SizedBox.expand() : Picture(p.bannerUrl!)),
          ),
        ),
        // Full width, however short the words: the banner follows it.
        Container(
          width: double.infinity,
          padding: EdgeInsets.only(top: banner - lift),
          child: context.isMedium
              ? Row(crossAxisAlignment: CrossAxisAlignment.end, spacing: 16, children: [photo, Expanded(child: Padding(padding: EdgeInsets.only(top: lift + 12, bottom: 4), child: name)), actions])
              : Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [photo, name, actions]),
        ),
      ]),
      const SizedBox(height: 20),
      Wrap(spacing: 24, runSpacing: 4, children: [
        for (final (n, label) in [(p.works, 'works'), (_followers ?? p.followers, 'followers'), (p.following, 'following'), (p.sales, 'sales')]) _figure(context, compact(n), label),
        if (p.rating != null) _figure(context, '${p.rating}', 'from ${p.reviewCount} reviews'),
        ExperienceBadge(p.experience, detailed: true),
      ]),
    ]);
  }

  Widget _figure(BuildContext context, String n, String label) => Text.rich(TextSpan(children: [
        TextSpan(text: n, style: context.text(16, weight: 700)),
        TextSpan(text: ' $label', style: context.text(14, colour: context.c.muted)),
      ]));
}
