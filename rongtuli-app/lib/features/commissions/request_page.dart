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
import '../../widgets/ui/ui.dart';
import '../artists/data.dart';
import '../auth/gate.dart';
import '../messages/compose/picked_files.dart';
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
  bool _commercial = false;
  DateTime? _neededBy;
  var _files = const <PickedFile>[];

  CommissionInfo get a => widget.a;
  CommissionPackage get _chosen => a.packages.firstWhere((p) => p.id == _package, orElse: () => a.packages.first);

  Future<void> _addPictures() async {
    final picked = await pickPictures(ref, most: _mostReferences);
    if (mounted) setState(() => _files = [...[..._files, ...picked].take(_mostReferences)]);
  }

  Future<void> _send() async {
    final budget = _budget.text.trim().isEmpty ? null : toPaisa(_budget.text);
    if (wrong([need('Your brief', _brief.text, min: 10), if (_budget.text.trim().isNotEmpty && budget == null) 'The budget must be a number'])) return;
    await requireAdult(context, ref, () async {
      final toasts = ref.read(toastsProvider.notifier);
      final api = ref.read(apiProvider);
      final subject = _subject.text.trim();
      String? id;
      final sent = await act(done: 'Request sent! The artist will reply with a quote.', changes: ['commissions'], () async {
        id = (await api.post<Json>('/commissions', {
          'artistUsername': a.username,
          'packageId': _chosen.id,
          if (subject.isNotEmpty) 'subject': subject,
          'brief': _brief.text.trim(),
          'intendedUse': _commercial ? 'COMMERCIAL' : 'PERSONAL',
          if (_neededBy != null) 'neededBy': dayOf(_neededBy!),
          'budgetCents': ?budget,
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
  Widget build(BuildContext context) {
    final c = context.c;
    Widget step(String title) => Semantics(header: true, child: Text(title, style: context.text(14, weight: 700)));
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      BackLink(a.displayName, to: '/@${a.username}'),
      TitleRow(title: 'Commission ${a.displayName}', under: Text('Usually replies within ${count(a.replyDays, 'day')} · ${a.slotsLeft} of ${a.slots} slots open', style: context.text(14, colour: c.muted))),
      const SizedBox(height: 24),
      TwoColumns(
        gap: 32,
        main: Stacked(gap: 24, [
          Stacked(gap: 12, [
            step('1. Choose a package'),
            Grid(columns: context.hasRail ? 3 : (context.isWide ? 2 : 1), gap: 12, children: [for (final p in a.packages) _PackageCard(p, on: p.id == _chosen.id, onTap: () => setState(() => _package = p.id))]),
          ]),
          Stacked([
            step("2. Describe what you'd like"),
            Field(label: 'Short title (optional)', hint: "e.g. your pet's name or the album title", child: TextBox(controller: _subject, maxLength: 40, hint: 'Biscuit', capitals: TextCapitalization.sentences)),
            Field(
              label: 'Your brief',
              hint: 'Subject, mood, colours, size, anything that must or must not be in it.',
              child: TextBox(controller: _brief, lines: 6, maxLines: 14, maxLength: 3000, capitals: TextCapitalization.sentences, hint: 'A portrait of my dog Biscuit sitting in the garden in warm evening light…'),
            ),
            Field(
              group: true,
              label: 'Reference images (up to $_mostReferences)',
              hint: 'Only you and the artist can see these.',
              child: Stacked(gap: 8, [
                PickedFiles(_files, onRemove: (i) => setState(() => _files = [..._files]..removeAt(i))),
                if (_files.length < _mostReferences) Align(alignment: Alignment.centerLeft, child: Button('Add pictures', kind: Btn.soft, small: true, icon: const Ico(TIcons.upload, size: 16), onTap: _addPictures)),
              ]),
            ),
          ]),
          Stacked([
            step('3. A few details'),
            Grid(columns: context.isWide ? 3 : 1, children: [
              Field(label: 'How will you use it?', child: Select<bool>(label: 'How will you use it?', value: _commercial, options: const {false: 'Personal use', true: 'Commercial use'}, onChanged: (v) => setState(() => _commercial = v))),
              Field(label: 'Needed by (optional)', child: DateBox(label: 'Needed by', optional: true, value: _neededBy, first: inDays(1), onChanged: (d) => setState(() => _neededBy = d))),
              Field(label: 'Budget in taka (optional)', child: TextBox(controller: _budget, keyboard: const TextInputType.numberWithOptions(decimal: true), hint: inTaka(_chosen.priceCents))),
            ]),
            if (_commercial) Text('Commercial use (merch, covers, ads) usually costs more. The artist will include it in their quote.', style: context.text(12, colour: c.muted)),
          ]),
        ]),
        side: _summary(context),
      ),
    ]);
  }

  /// The terms at a glance, how it works, and the Send button.
  Widget _summary(BuildContext context) {
    final c = context.c;
    return Panel(children: [
      PersonRow(name: a.displayName, username: a.username, avatarUrl: a.avatarUrl, note: '@${a.username}'),
      Stacked(gap: 8, [
        Fact('Package', _chosen.name),
        Fact('Starting price', money(_chosen.priceCents)),
        Fact('Change rounds', '${a.changeRounds} included'),
        if (_neededBy != null) Fact('Needed by', dateText(_neededBy)),
      ]),
      Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
        child: Stacked(gap: 6, [
          for (final (i, line) in const [
            'You send a request. Nothing is charged.',
            'The artist replies with a quote and date.',
            'Accept and pay. Tulio holds the money.',
            'Approve the sketch, then confirm the finished piece to release the payment.',
          ].indexed)
            Text('${i + 1}. $line', style: context.text(13, colour: c.ink2)),
        ]),
      ),
      Button(busy ? 'Sending…' : 'Send request', wide: true, height: 48, busy: busy, onTap: _send),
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
