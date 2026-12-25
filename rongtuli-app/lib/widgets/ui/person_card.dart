import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'avatar.dart';
import 'card.dart';

/// Who the other side is.
class PersonCard extends StatelessWidget {
  const PersonCard({super.key, required this.name, required this.username, required this.avatarUrl, required this.note, this.action});
  final String name, username, note;
  final String? avatarUrl;
  final Widget? action;

  @override
  Widget build(BuildContext context) => TulioCard(padding: const EdgeInsets.all(20), child: PersonRow(name: name, username: username, avatarUrl: avatarUrl, note: note, action: action));
}

class PersonRow extends StatelessWidget {
  const PersonRow({super.key, required this.name, required this.username, required this.avatarUrl, required this.note, this.action});
  final String name, username, note;
  final String? avatarUrl;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Row(spacing: 12, children: [
        Avatar(name: name, username: username, url: avatarUrl, size: 44),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(name, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
            Text(note, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, colour: context.c.muted)),
          ]),
        ),
        ?action,
      ]);
}
