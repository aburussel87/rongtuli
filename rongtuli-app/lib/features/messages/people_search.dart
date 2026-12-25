import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'data/models.dart';
import 'data/presence.dart';
import 'widgets.dart';

const _reasons = {'chatted': 'You’ve messaged', 'mutual': 'You follow each other', 'following': 'You follow', 'follows_you': 'Follows you'};

typedef _Found = ({ThreadPerson person, String? why});

final _peopleProvider = FutureProvider.autoDispose.family<List<_Found>, String>((ref, q) async {
  final list = listOf(await ref.fetch<List<dynamic>>('/conversations/people${qs({'q': q})}'), (j) => (person: ThreadPerson.fromJson(j), why: _reasons[j['reason']]));
  if (ref.mounted) ref.read(presenceProvider.notifier).seed(list.map((f) => f.person));
  return list;
});

/// Finds someone to message. Starts with suggestions (recent chats, people you follow); typing ranks
/// everyone by name and how close they are to you. Closes with the chat to open.
class PeopleSearch extends ConsumerStatefulWidget {
  const PeopleSearch({super.key});

  @override
  ConsumerState<PeopleSearch> createState() => _PeopleSearchState();
}

class _PeopleSearchState extends ConsumerState<PeopleSearch> {
  final _focus = FocusNode();
  Timer? _pause;
  String _q = '';
  List<_Found> _shown = const [];
  String? _opening;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => mounted ? _focus.requestFocus() : null);
  }

  @override
  void dispose() {
    _pause?.cancel();
    _focus.dispose();
    super.dispose();
  }

  void _type(String text) {
    _pause?.cancel();
    _pause = Timer(const Duration(milliseconds: 200), () => setState(() => _q = text.trim()));
  }

  Future<void> _start(String username) async {
    if (_opening != null) return;
    setState(() => _opening = username);
    try {
      final chat = await ref.read(apiProvider).post<Json>('/conversations/with/${Uri.encodeComponent(username)}');
      if (mounted) Navigator.of(context).pop(chat['id'] as String);
    } catch (e) {
      ref.read(toastsProvider.notifier).bad(e);
      if (mounted) setState(() => _opening = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final short = _q.isNotEmpty && _q.replaceFirst('@', '').length < 2;
    final people = short ? null : ref.watch(_peopleProvider(_q));
    // While the next answer is on its way, the last one stays.
    if (people?.value case final list?) _shown = list;
    final waiting = people != null && !people.hasValue && !people.hasError;
    Widget note(String text, [Color? colour]) => Padding(padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4), child: Text(text, style: context.text(14, colour: colour ?? c.muted)));
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      TextBox(
        focus: _focus,
        height: 44,
        size: 15,
        hint: 'Search people',
        label: 'Search people to message',
        lead: Ico(TIcons.search, size: 16, colour: c.muted),
        action: TextInputAction.go,
        onChanged: _type,
        onSubmitted: (_) => _shown.isEmpty ? null : _start(_shown.first.person.author.username),
      ),
      Padding(padding: const EdgeInsets.fromLTRB(8, 20, 8, 4), child: Text(_q.isEmpty ? 'SUGGESTED' : 'PEOPLE', style: context.text(12, weight: 600, colour: c.muted, spacing: 0.025))),
      ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 200),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (short)
            note('Keep typing…')
          else if (people!.hasError)
            note('${people.error}', c.badText)
          else if (_shown.isEmpty)
            note(waiting ? 'Searching…' : (_q.isEmpty ? 'Search by name or @username.' : 'No one found for “$_q”.'))
          else
            for (final f in _shown) Opacity(opacity: waiting ? 0.7 : 1, child: _row(f)),
        ]),
      ),
    ]);
  }

  Widget _row(_Found f) {
    final who = f.person.author;
    final c = context.c;
    return Tap(
      label: who.displayName,
      onTap: () => _start(who.username),
      builder: (context, hover, child) => Container(padding: const EdgeInsets.all(8), decoration: BoxDecoration(color: hover ? c.primarySoft : null, borderRadius: BorderRadius.circular(12)), child: child),
      child: Row(spacing: 12, children: [
        PersonPhoto(who),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(who.displayName, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 600)),
            Text('@${who.username}${f.why == null ? '' : ' · ${f.why}'}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(12, colour: c.muted)),
          ]),
        ),
        if (_opening == who.username) Spinner(colour: c.primaryText),
      ]),
    );
  }
}
