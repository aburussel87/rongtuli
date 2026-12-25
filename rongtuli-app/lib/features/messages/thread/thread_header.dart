import 'package:material_ui/material_ui.dart';

import '../../../core/format.dart';
import '../../../core/nav.dart';
import '../../../core/theme/screen.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../data/models.dart';
import '../widgets.dart';

/// Who I'm talking to, whether they're active or typing, and what was shared.
class ThreadHeader extends StatelessWidget {
  const ThreadHeader({super.key, required this.person, required this.typing, required this.commission, required this.onLibrary, this.alone = true});
  final ThreadPerson? person;
  final bool typing;
  final CommissionRef? commission;
  final VoidCallback onLibrary;

  /// Not inside another page.
  final bool alone;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final wide = context.isWide;
    final who = person;
    return Container(
      padding: EdgeInsets.fromLTRB(wide ? 16 : 8, 10 + (context.isMedium || !alone ? 0 : MediaQuery.paddingOf(context).top), wide ? 16 : 8, 10),
      decoration: BoxDecoration(color: c.surface, border: Border(bottom: BorderSide(color: c.line))),
      child: Row(spacing: 8, children: [
        if (alone && !context.isMedium) IconTap(label: 'Back to chats', pad: 10, onTap: () => context.back('/messages'), child: const Ico(TIcons.arrowLeft)),
        Expanded(
          child: who == null
              ? const SizedBox(height: 40)
              : Tap(
                  label: who.name,
                  onTap: () => context.open('/@${who.author.username}'),
                  child: Row(spacing: 12, children: [
                    PersonPhoto(who.author),
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(who.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 600, height: 1.25)),
                        if (typing) Text('${firstName(who.name)} is typing…', maxLines: 1, style: context.text(12, colour: c.primaryText)) else PresenceText(who.id),
                      ]),
                    ),
                  ]),
                ),
        ),
        if (commission case final job? when alone) Button(wide ? 'View commission' : '#${job.number}', kind: Btn.soft, small: true, onTap: () => context.open('/commissions/${job.id}')),
        IconTap(label: 'Media, files and links', pad: 10, onTap: onLibrary, child: Ico(TIcons.images, colour: c.ink2)),
      ]),
    );
  }
}
