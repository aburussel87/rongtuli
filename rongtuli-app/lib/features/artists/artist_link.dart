import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/avatar.dart';
import '../../widgets/ui/tap.dart';

/// Someone's photo and name with a line under it, leading to their profile.
class ArtistLink extends StatelessWidget {
  const ArtistLink({super.key, required this.username, required this.name, required this.avatarUrl, required this.note, this.size = 36, this.nameSize = 14, this.gap = 12, this.extra});
  final String username, name, note;
  final String? avatarUrl;
  final double size, nameSize, gap;
  final Widget? extra;

  @override
  Widget build(BuildContext context) => Tap(
        label: '$name, $note',
        onTap: () => context.open('/@$username'),
        child: Row(spacing: gap, children: [
          Avatar(name: name, username: username, url: avatarUrl, size: size),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
              Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(nameSize, weight: 700, height: 1.35)),
              Text(note, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: context.c.muted, height: 1.35)),
              ?extra,
            ]),
          ),
        ]),
      );
}
