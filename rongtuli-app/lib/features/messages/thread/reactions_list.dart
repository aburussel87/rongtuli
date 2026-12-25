import 'package:material_ui/material_ui.dart';

import '../../../core/theme/theme.dart';
import '../../../widgets/ui/ui.dart';
import '../data/models.dart';
import '../widgets.dart';

/// Who reacted with what. Tapping my own takes it back.
class ReactionsList extends StatefulWidget {
  const ReactionsList({super.key, required this.m, required this.people, required this.me, required this.onRemove});
  final Message m;
  final List<ThreadPerson> people;
  final String? me;
  final VoidCallback onRemove;

  @override
  State<ReactionsList> createState() => _ReactionsListState();
}

class _ReactionsListState extends State<ReactionsList> {
  String? _only;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final all = widget.m.reactions;
    // Mine first.
    final rows = [...all.where((r) => r.userId == widget.me), ...all.where((r) => r.userId != widget.me)].where((r) => _only == null || r.emoji == _only);
    Widget tab(String? key, String label) => Tap(
          selected: _only == key,
          onTap: () => setState(() => _only = key),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(color: _only == key ? c.primarySoft : null, borderRadius: BorderRadius.circular(99)),
            child: Text(label, style: context.text(14, weight: 600, colour: _only == key ? c.primaryText : c.muted)),
          ),
        );
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Wrap(spacing: 4, runSpacing: 4, children: [
        tab(null, 'All ${all.length}'),
        for (final e in {for (final r in all) r.emoji}) tab(e, '$e ${all.where((r) => r.emoji == e).length}'),
      ]),
      Divider(height: 24, color: c.line),
      for (final r in rows) _row(context, r),
    ]);
  }

  Widget _row(BuildContext context, Reaction r) {
    final mine = r.userId == widget.me;
    final who = widget.people.where((p) => p.id == r.userId).firstOrNull;
    return Tap(
      onTap: mine
          ? () {
              Navigator.of(context).pop();
              widget.onRemove();
            }
          : null,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Row(spacing: 12, children: [
          PersonPhoto(who?.author, size: 36, dot: false),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(mine ? 'You' : who?.name ?? 'Deleted account', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 500)),
              if (mine) Text('Tap to remove', style: context.text(12, colour: context.c.muted)),
            ]),
          ),
          Text(r.emoji, style: context.text(20)),
        ]),
      ),
    );
  }
}
