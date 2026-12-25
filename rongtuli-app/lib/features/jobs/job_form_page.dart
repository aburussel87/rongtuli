import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import '../protect/off_platform_warning.dart';
import '../protect/protect_note.dart';

class JobFormPage extends ConsumerStatefulWidget {
  const JobFormPage({super.key});

  @override
  ConsumerState<JobFormPage> createState() => _JobFormPageState();
}

class _JobFormPageState extends ConsumerState<JobFormPage> with Acting {
  late final _title = input(), _text = input(), _from = input(), _to = input(), _spots = input('20');
  String _kind = 'ILLUSTRATION';
  DateTime _until = inDays(14);

  Future<void> _send() async {
    final (from, to, spots) = (toPaisa(_from.text), toPaisa(_to.text), int.tryParse(_spots.text));
    final problems = [
      need('What do you need?', _title.text, min: 5),
      need('Describe it', _text.text, min: 30),
      if (from == null || from <= 0 || to == null || to <= 0) 'Fill in the budget in taka',
      if (from != null && to != null && to < from) 'The highest budget can’t be less than the lowest',
      if (spots == null || spots < 1 || spots > 100) 'Applications: a number from 1 to 100',
    ];
    if (wrong(problems)) return;
    await requireAdult(context, ref, () async {
      Json? job;
      final sent = await act(changes: ['jobs'], () async {
        job = await ref.read(apiProvider).post<Json>('/jobs', {
          'title': _title.text.trim(),
          'description': _text.text.trim(),
          'category': _kind,
          'budgetMinCents': from,
          'budgetMaxCents': to,
          'deadline': dayOf(_until),
          'maxApplications': spots,
        });
      });
      if (sent && mounted) context.replace('/jobs/${job!['id']}');
    });
  }

  @override
  Widget build(BuildContext context) {
    const number = TextInputType.numberWithOptions(decimal: true);
    return PageBody.of(
      child: Align(
        alignment: Alignment.topLeft,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 768),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            const BackLink('Jobs', to: '/jobs'),
            const PageHeader(title: 'Post a job', note: 'Free for you. Artists apply with a price and a date, and you choose one.'),
            Panel(gap: 20, children: [
              Field(label: 'What do you need?', child: TextBox(controller: _title, maxLength: 120, hint: 'Cover illustration for a children’s book', capitals: TextCapitalization.sentences)),
              Field(
                label: 'Describe it',
                hint: 'Size, style, what it is for, how many pieces, file formats. The clearer it is, the better the offers.',
                child: TextBox(controller: _text, lines: 7, maxLines: 16, maxLength: 4000, capitals: TextCapitalization.sentences),
              ),
              ListenableBuilder(listenable: _text, builder: (_, _) => OffPlatformWarning(_text.text)),
              Grid(columns: context.isWide ? 2 : 1, children: [
                Field(label: 'Kind of art', child: Select<String>(label: 'Kind of art', value: _kind, options: categoryLabel, onChanged: (v) => setState(() => _kind = v))),
                Field(label: 'Last day to apply', child: DateBox(label: 'Last day to apply', value: _until, first: inDays(0), onChanged: (d) => setState(() => _until = d ?? _until))),
                Field(label: 'Budget from ($taka)', child: TextBox(controller: _from, keyboard: number, hint: '50')),
                Field(label: 'Budget up to ($taka)', child: TextBox(controller: _to, keyboard: number, hint: '150')),
                Field(label: 'Most applications', hint: 'The job stops taking applications at this number.', child: TextBox(controller: _spots, keyboard: TextInputType.number, format: [FilteringTextInputFormatter.digitsOnly])),
              ]),
              const ProtectNote('You pay only after choosing an artist, and we hold the payment until you confirm the finished piece.'),
              Align(alignment: Alignment.centerLeft, child: Button('Post job', wide: !context.isWide, busy: busy, onTap: _send)),
            ]),
          ]),
        ),
      ),
    );
  }
}
