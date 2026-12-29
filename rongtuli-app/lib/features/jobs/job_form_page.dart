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
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import '../posting/brief_field.dart';
import '../posting/days.dart';
import '../posting/form_bar.dart';
import '../posting/form_choice.dart';
import '../posting/posting_questions.dart';
import '../posting/time_bar.dart';
import '../posting/wizard.dart';
import '../posting/words.dart';
import '../protect/protect_note.dart';
import 'job_card.dart';

/// Posting a job, one question at a time.
class JobFormPage extends ConsumerStatefulWidget {
  const JobFormPage({super.key});

  @override
  ConsumerState<JobFormPage> createState() => _JobFormPageState();
}

class _JobFormPageState extends ConsumerState<JobFormPage> with Acting {
  late final _title = input(), _text = input(), _from = input(), _to = input(), _spots = input('20');
  int _step = 0;
  WorkForm _form = WorkForm.hardCopy;
  String _kind = 'ILLUSTRATION';
  DateTime _until = inDays(14);
  DateTime? _needed;

  int? get _lowest => toPaisa(_from.text);
  int? get _highest => toPaisa(_to.text);
  int get _most => int.tryParse(_spots.text) ?? 0;

  void _go(int step) => setState(() => _step = step);

  void _described() {
    if (!wrong([need('Title', _title.text, min: 5), need('Describe it', _text.text, min: 30)])) _go(2);
  }

  void _priced() {
    final (low, high) = (_lowest, _highest);
    final problems = [
      if (low == null || low <= 0 || high == null || high <= 0) 'Fill in the budget in taka' else if (high < low) 'The highest budget can’t be less than the lowest',
      if (_needed != null && !_needed!.isAfter(_until)) 'The day you need it must be after the last day to apply',
      if (_most < 1 || _most > 100) 'Most offers: a number from 1 to 100',
    ];
    if (!wrong(problems)) _go(3);
  }

  Future<void> _send() => requireAdult(context, ref, () async {
        Json? job;
        final sent = await act(done: 'Your job is on the board', changes: ['jobs'], () async {
          job = await ref.read(apiProvider).post<Json>('/jobs', {
            'title': _title.text.trim(),
            'description': _text.text.trim(),
            'category': _kind,
            'form': _form.code,
            'budgetMinCents': _lowest,
            'budgetMaxCents': _highest,
            'deadline': dayOf(_until),
            if (_needed != null) 'neededBy': dayOf(_needed!),
            'maxApplications': _most,
          });
        });
        if (sent && mounted) context.replace('/jobs/${job!['id']}');
      });

  @override
  Widget build(BuildContext context) => PageBody.of(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const BackLink('Jobs', to: '/jobs'),
          Loaded(ref.watch(postingProvider), loader: const Skeleton(Shape.form), builder: (PostingWords words) => _wizard(context, words)),
        ]),
      );

  Widget _wizard(BuildContext context, PostingWords words) {
    final bar = FormBar(_form, onChange: () => _go(0));
    Widget step(String title, String note, Widget child, {String? next, VoidCallback? onNext}) => Wizard(steps: words.jobSteps, at: _step, onStep: _go, title: title, note: note, next: next, onNext: onNext, busy: busy, child: child);
    return switch (_step) {
      0 => step(
          words.title,
          words.note,
          FormChoice(words, onPick: (form) {
            _form = form;
            _go(1);
          })),
      1 => step('What should it be?', 'The clearer it is, the better the offers. Tap a word below the text to add it.', Stacked(gap: 20, [bar, _describe(context, words)]), next: 'Next', onNext: _described),
      2 => step('How much, and by when?', 'Artists name their own price and date. This tells them what fits you.', Stacked(gap: 20, [bar, _money(context)]), next: 'Next', onNext: _priced),
      _ => step('Ready to post?', 'This is what artists see. Posting is free, and you choose who does it.', _check(context), next: 'Post job', onNext: _send),
    };
  }

  Widget _describe(BuildContext context, PostingWords words) => Panel(gap: 20, children: [
        Grid(columns: context.isWide ? 2 : 1, children: [
          Field(label: 'Title', child: TextBox(controller: _title, maxLength: 120, hint: _form == WorkForm.digital ? 'Cover illustration for a children’s book' : 'Watercolour of our family house', capitals: TextCapitalization.sentences)),
          Field(label: 'Kind of art', child: Select<String>(label: 'Kind of art', value: _kind, options: categoryLabel, onChanged: (v) => setState(() => _kind = v))),
        ]),
        BriefField(words, label: 'Describe it', form: _form, text: _text, most: 4000, hint: 'What it shows, its style, what it is for…'),
      ]);

  Widget _money(BuildContext context) {
    const number = TextInputType.numberWithOptions(decimal: true);
    final offers = daysTo(_until).clamp(1, 9999);
    final left = _needed == null ? 0 : daysTo(_needed!, _until);
    return Panel(gap: 20, children: [
      Grid(columns: 2, children: [
        Field(label: 'Budget from ($taka)', child: TextBox(controller: _from, keyboard: number, hint: '2000')),
        Field(label: 'Up to ($taka)', child: TextBox(controller: _to, keyboard: number, hint: '5000')),
      ]),
      Grid(columns: context.isWide ? 3 : 1, children: [
        Field(label: 'Last day to apply', child: DateBox(label: 'Last day to apply', value: _until, first: inDays(0), onChanged: (d) => setState(() => _until = d ?? _until))),
        Field(label: 'I need it by (optional)', child: DateBox(label: 'I need it by', optional: true, value: _needed, first: daysAfter(_until, 1), onChanged: (d) => setState(() => _needed = d))),
        Field(label: 'Most offers', child: TextBox(controller: _spots, keyboard: TextInputType.number, format: [FilteringTextInputFormatter.digitsOnly])),
      ]),
      Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: context.c.surface2, borderRadius: BorderRadius.circular(16)),
        child: Stacked(gap: 8, [
          TimeBar(
            [(label: 'Artists apply', days: offers, paint: 5), if (left > 0) (label: _form == WorkForm.digital ? 'Work' : 'Work and delivery', days: left, paint: 1)],
            end: left > 0 ? 'With you by ${dateText(_needed)}' : 'Artists tell you when they can finish',
          ),
          Text('You can choose an artist sooner. Then there is more time for the work.', style: context.text(12, colour: context.c.muted)),
        ]),
      ),
    ]);
  }

  Widget _check(BuildContext context) {
    final c = context.c;
    return Stacked(gap: 24, [
      Panel(children: [
        Text(_title.text.trim(), style: context.title(18)),
        Text(categoryLabel[_kind]!, style: context.text(14, colour: c.muted)),
        JobFacts.of(form: _form, lowest: _lowest!, highest: _highest!, until: _until, neededBy: _needed, spots: _most),
        Container(height: 1, color: c.line),
        Text(_text.text.trim(), style: context.text(16, colour: c.ink2)),
      ]),
      const ProtectNote('You pay only after choosing an artist, and we hold the payment until you confirm the finished piece.'),
      const PostingQuestions(),
    ]);
  }
}
