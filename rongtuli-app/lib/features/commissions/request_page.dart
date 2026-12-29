import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/files.dart';
import '../../core/format.dart';
import '../../core/money.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../layout/page_body.dart';
import '../../widgets/files/pick_files.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artists/data.dart';
import '../auth/gate.dart';
import '../messages/compose/picked_files.dart';
import '../posting/brief_field.dart';
import '../posting/days.dart';
import '../posting/form_bar.dart';
import '../posting/form_choice.dart';
import '../posting/posting_questions.dart';
import '../posting/wizard.dart';
import '../posting/words.dart';
import 'data.dart';
import 'quote_form.dart' show inTaka;

const _mostReferences = 5;

/// Asks an artist to make something.
class CommissionRequestPage extends ConsumerWidget {
  const CommissionRequestPage(this.username, {super.key});
  final String username;

  @override
  Widget build(BuildContext context, WidgetRef ref) => PageBody.of(
        child: Loaded(
          ref.watch(commissionInfoProvider(username)),
          loader: const Skeleton(Shape.form),
          retry: () => ref.invalidate(commissionInfoProvider(username)),
          builder: (CommissionInfo a) {
            if (ref.watch(meProvider)?.username == a.username) {
              return Empty(title: 'This is your own commission page', body: 'Buyers see the packages below when they ask you for a commission.', action: Button('Manage packages', onTap: () => context.open('/studio/commissions')));
            }
            if (!a.open || a.packages.isEmpty || a.slotsLeft == 0) {
              return Empty(
                  title: "${a.displayName} isn't taking commissions right now", body: 'Follow them to hear when slots open up again.', action: Button('Back to profile', onTap: () => context.open('/@${a.username}')));
            }
            return _RequestForm(a);
          },
        ),
      );
}

class _RequestForm extends ConsumerStatefulWidget {
  const _RequestForm(this.a);
  final CommissionInfo a;

  @override
  ConsumerState<_RequestForm> createState() => _RequestFormState();
}

class _RequestFormState extends ConsumerState<_RequestForm> with Acting {
  late final _subject = input(), _brief = input(), _budget = input();
  late String _package = widget.a.packages.first.id;
  int _step = 0;
  WorkForm _form = WorkForm.hardCopy;
  bool _commercial = false;
  DateTime? _neededBy;
  var _files = const <PickedFile>[];

  CommissionInfo get a => widget.a;
  CommissionPackage get _chosen => a.packages.firstWhere((p) => p.id == _package, orElse: () => a.packages.first);

  Future<void> _addPictures() async {
    final picked = await pickPictures(ref, most: _mostReferences);
    if (mounted) setState(() => _files = [...[..._files, ...picked].take(_mostReferences)]);
  }

  int? get _paisa => _budget.text.trim().isEmpty ? null : toPaisa(_budget.text);
  void _go(int step) => setState(() => _step = step);
  void _described() {
    if (!wrong([need('Your brief', _brief.text, min: 10), if (_budget.text.trim().isNotEmpty && _paisa == null) 'The budget must be a number'])) _go(3);
  }

  Future<void> _send() async {
    await requireAdult(context, ref, () async {
      final toasts = ref.read(toastsProvider.notifier);
      final api = ref.read(apiProvider);
      final subject = _subject.text.trim();
      String? id;
      final sent = await act(done: 'Request sent! The artist will reply with a quote.', changes: ['commissions'], () async {
        id = (await api.post<Json>('/commissions', {
          'artistUsername': a.username,
          'packageId': _chosen.id,
          'form': _form.code,
          if (subject.isNotEmpty) 'subject': subject,
          'brief': _brief.text.trim(),
          'intendedUse': _commercial ? 'COMMERCIAL' : 'PERSONAL',
          if (_neededBy != null) 'neededBy': dayOf(_neededBy!),
          'budgetCents': ?_paisa,
        }))['id'] as String;
        if (_files.isEmpty) return;
        try {
          await api.form<Object?>('/commissions/$id/references', files: [for (final f in _files) partOf('images', f)]);
        } catch (_) {
          toasts.bad('Request sent, but the reference images could not be uploaded. Send them in the messages of this commission.');
        }
      });
      // In the place of this form: going back shouldn't lead to a request that is already sent.
      if (sent && mounted) context.replace('/commissions/$id');
    });
  }

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        BackLink(a.displayName, to: '/@${a.username}'),
        Loaded(ref.watch(postingProvider), loader: const Skeleton(Shape.form), builder: (PostingWords words) => _wizard(context, words)),
      ]);

  Widget _wizard(BuildContext context, PostingWords words) {
    final bar = FormBar(_form, onChange: () => _go(0));
    Widget step(String title, String note, Widget child, {String? next, VoidCallback? onNext}) => Wizard(steps: words.commissionSteps, at: _step, onStep: _go, title: title, note: note, next: next, onNext: onNext, busy: busy, child: child);
    return switch (_step) {
      0 => step(
          words.title,
          '${a.displayName} usually replies within ${count(a.replyDays, 'day')}. ${a.slotsLeft} of ${a.slots} slots open.',
          FormChoice(words, onPick: (form) {
            _form = form;
            _go(1);
          })),
      1 => step(
          'Choose a package',
          'What ${a.displayName} offers. The final price comes with their answer.',
          Stacked(gap: 20, [
            bar,
            Grid(columns: context.isWide ? 2 : 1, gap: 12, children: [for (final p in a.packages) _PackageCard(p, on: p.id == _chosen.id, onTap: () => setState(() => _package = p.id))]),
          ]),
          next: 'Next',
          onNext: () => _go(2)),
      2 => step('What’s your idea?', 'Tap a word below the text to add it. Pictures say even more.', Stacked(gap: 20, [bar, _idea(context, words)]), next: 'Next', onNext: _described),
      _ => step('Ready to send?', 'Sending is free. You pay only when you accept the artist’s price and date.', Stacked(gap: 24, [_summary(context), const PostingQuestions()]), next: 'Send request', onNext: _send),
    };
  }

  Widget _idea(BuildContext context, PostingWords words) {
    final left = _neededBy == null ? null : daysTo(_neededBy!);
    return Panel(gap: 20, children: [
      Field(label: 'Short title (optional)', hint: "e.g. your pet's name or the album title", child: TextBox(controller: _subject, maxLength: 40, hint: 'Biscuit', capitals: TextCapitalization.sentences)),
      BriefField(words, label: 'Your brief', form: _form, text: _brief, most: 3000, hint: 'A portrait of my dog Biscuit sitting in the garden in warm evening light…'),
      Field(
        group: true,
        label: 'Reference images (up to $_mostReferences)',
        hint: 'Only you and the artist can see these.',
        child: Stacked(gap: 8, [
          PickedFiles(_files, onRemove: (i) => setState(() => _files = [..._files]..removeAt(i))),
          if (_files.length < _mostReferences) Align(alignment: Alignment.centerLeft, child: Button('Add pictures', kind: Btn.soft, small: true, icon: const Ico(TIcons.upload, size: 16), onTap: _addPictures)),
        ]),
      ),
      Grid(columns: context.isWide ? 3 : 1, children: [
        Field(label: 'How will you use it?', child: Select<bool>(label: 'How will you use it?', value: _commercial, options: const {false: 'Personal use', true: 'Commercial use'}, onChanged: (v) => setState(() => _commercial = v))),
        Field(label: 'Needed by (optional)', child: DateBox(label: 'Needed by', optional: true, value: _neededBy, first: inDays(1), onChanged: (d) => setState(() => _neededBy = d))),
        Field(label: 'Budget in taka (optional)', child: TextBox(controller: _budget, keyboard: const TextInputType.numberWithOptions(decimal: true), hint: inTaka(_chosen.priceCents))),
      ]),
      if (_commercial) Text('Commercial use (merch, covers, ads) usually costs more. The artist will include it in their quote.', style: context.text(12, colour: context.c.muted)),
      if (left != null && left < _chosen.turnaroundDays)
        Note('This package usually takes about ${count(_chosen.turnaroundDays, 'day')}. In ${count(left, 'day')} it may cost more, or not be possible.', tone: Tone.warn),
    ]);
  }

  /// Everything the artist gets, before it is sent.
  Widget _summary(BuildContext context) {
    final c = context.c;
    final subject = _subject.text.trim();
    return Panel(children: [
      PersonRow(name: a.displayName, username: a.username, avatarUrl: a.avatarUrl, note: '@${a.username}'),
      Stacked(gap: 8, [
        Fact('Package', subject.isEmpty ? _chosen.name : '${_chosen.name}: $subject'),
        Fact('You get', _form.label),
        Fact('Starting price', money(_chosen.priceCents)),
        if (_paisa case final budget?) Fact('Your budget', money(budget)),
        if (_neededBy != null) Fact('Needed by', dateText(_neededBy)),
        Fact('Change rounds', '${a.changeRounds} included'),
      ]),
      Container(height: 1, color: c.line),
      Text(_brief.text.trim(), style: context.text(14, colour: c.ink2)),
      if (_files.isNotEmpty) Text('With ${count(_files.length, 'reference picture')}. Only you and the artist see them.', style: context.text(12, colour: c.muted)),
      Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
        child: Stacked(gap: 6, [
          for (final (i, line) in [
            'The artist replies with a price and a date.',
            'You accept and pay. Tulio holds the money.',
            'You approve the sketch, and the artist finishes the piece.',
            '${_form == WorkForm.digital ? 'The ownership goes to you.' : 'It is sent to you.'} You confirm, and the artist is paid.',
          ].indexed)
            Text('${i + 1}. $line', style: context.text(13, colour: c.ink2)),
        ]),
      ),
      Prose('See the [commission rules](/legal/commissions) for cancellations and refunds.', size: 12, align: TextAlign.center, colour: c.muted),
    ]);
  }
}

class _PackageCard extends StatelessWidget {
  const _PackageCard(this.p, {required this.on, required this.onTap});
  final CommissionPackage p;
  final bool on;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Tap(
      selected: on,
      radius: cardRadius,
      onTap: onTap,
      child: Container(
        foregroundDecoration: on ? BoxDecoration(borderRadius: BorderRadius.circular(cardRadius), border: Border.all(color: c.main, width: 2)) : null,
        child: TulioCard(
          padding: const EdgeInsets.all(16),
          child: Stacked(gap: 4, [
            Text(p.name, style: context.text(16, weight: 700)),
            if (p.description?.isNotEmpty ?? false) Text(p.description!, style: context.text(14, colour: c.muted)),
            const SizedBox(height: 4),
            Prose('**From ${money(p.priceCents)}** · ~${p.turnaroundDays} days'),
          ]),
        ),
      ),
    );
  }
}
