import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/files.dart';
import '../../core/format.dart';
import '../../core/live/topics.dart';
import '../../core/money.dart';
import '../../core/providers.dart';
import '../../core/save_file.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/files/pick_files.dart';
import '../../widgets/icons.dart';
import '../../widgets/picture/private_picture.dart';
import '../../widgets/ui/ui.dart';
import '../protect/off_platform_warning.dart';
import '../protect/protect_note.dart';
import '../posting/words.dart';
import 'data.dart';
import 'hand_in.dart';
import 'next_step.dart';
import 'pay_form.dart';
import 'quote_form.dart';
import 'send_form.dart';

/// Takes a step in a commission and says it worked. An error is left to whoever asked.
Future<void> commissionStep(WidgetRef ref, String id, String step, String done, {Json? body, PickedFile? file, Map<String, String> fields = const {}}) async {
  final api = ref.read(apiProvider);
  final (toasts, commissions, messages) = (ref.read(toastsProvider.notifier), ref.read(topicProvider('commissions').notifier), ref.read(topicProvider('messages').notifier));
  file == null ? await api.post<Object?>('/commissions/$id/$step', body) : await api.form<Object?>('/commissions/$id/$step', fields: fields, files: [partOf('file', file)]);
  commissions.changed();
  messages.changed();
  toasts.good(done);
}

/// What happens next, the latest sketch or final, and the buttons for this step.
class CommissionWork extends ConsumerStatefulWidget {
  const CommissionWork(this.c, {super.key});
  final CommissionDetail c;

  @override
  ConsumerState<CommissionWork> createState() => _CommissionWorkState();
}

class _CommissionWorkState extends ConsumerState<CommissionWork> with Acting {
  CommissionDetail get c => widget.c;
  bool get _hard => c.form == WorkForm.hardCopy;
  static const _paid = 'Paid. Tulio holds the money, and the artist can start!';

  Future<void> _step(String step, String done, {Json? body, PickedFile? file}) => commissionStep(ref, c.id, step, done, body: body, file: file);
  void _now(String step, String done) => act(what: step, () => _step(step, done));

  Future<void> _upload(String step, String done) async {
    final file = (await pickPictures(ref)).firstOrNull;
    if (file != null && mounted) await act(what: step, () => _step(step, done, file: file));
  }

  void _changes() => ask(context,
      title: 'What should change?', hint: 'e.g. Make the background warmer and the ears a bit bigger', min: 3, yes: 'Send', under: OffPlatformWarning.new, run: (a) => _step('request-changes', 'Changes requested', body: {'note': a.text}));
  void _decline() => ask(context,
      title: 'Decline this request?', hint: 'Reason (optional)', yes: 'Decline', kind: Btn.danger, under: OffPlatformWarning.new, run: (a) => _step('decline', 'Request declined', body: {if (a.text.isNotEmpty) 'reason': a.text}));
  void _confirm() => askConfirm(context,
      extra: c.owedCents > 0 ? 'You also pay the remaining ${money(c.owedCents)} now.' : switch (c.form) { WorkForm.hardCopy => 'Only confirm when you have the piece in your hands.', WorkForm.digital => '', null => 'You then get the full-resolution file.' }, run: () => _step('confirm', 'Confirmed. The artist gets the payment.'));
  void _review() => ask(context,
      title: 'How did it go?', stars: true, min: 3, hint: 'What was it like working with this artist?', yes: 'Post review', run: (a) => _step('review', 'Thanks for your review!', body: {'rating': a.rating, 'body': a.text}));
  void _pay() => showModal<void>(context, title: 'Where should it go?', builder: (_) => PayForm(c, pay: (body) => _step('accept', _paid, body: body)));
  void _sent() => showModal<void>(context,
      title: 'Is it finished and sent?', builder: (_) => SendForm(c, send: (photo, fields) => commissionStep(ref, c.id, 'preview', 'The buyer knows it is on its way.', file: photo, fields: fields)));
  void _handIn() => handIn(context, c, send: (copy) => _step('preview', 'Handed in. Now write down its key.', file: copy));
  void _quote() => showModal<void>(context, title: 'Send a quote', builder: (_) => QuoteForm(c, send: (body) => _step('quote', 'Quote sent', body: body)));

  @override
  Widget build(BuildContext context) {
    final (sketch, preview, finished) = (c.last('SKETCH'), c.last('PREVIEW'), c.last('FINAL'));
    final held = switch (c.form) { WorkForm.hardCopy => 'the piece has arrived', WorkForm.digital => 'the original belongs to its new owner', null => 'the piece is finished' };
    final shown = finished ?? preview ?? sketch;
    Widget button(String step, String label, VoidCallback onTap, {Btn kind = Btn.primary, TulioIcon? icon}) =>
        Button(label, kind: kind, busy: doing(step), icon: icon == null ? null : Ico(icon, size: 16), onTap: busy && !doing(step) ? null : onTap);
    final buttons = [
      if (c.can('accept')) button('accept', 'Accept and pay ${money(c.owedCents + c.buyerFeeCents)}', _hard ? _pay : () => _now('accept', _paid)),
      if (c.can('quote')) button('quote', c.status == 'QUOTED' ? 'Change quote' : 'Send quote', _quote),
      if (c.can('uploadSketch')) button('sketch', doing('sketch') ? 'Uploading…' : (sketch == null ? 'Upload sketch' : 'Upload a new sketch'), () => _upload('sketch', 'Sketch sent for review'), icon: TIcons.upload),
      if (c.can('reviewSketch')) button('approve-sketch', 'Approve sketch', () => _now('approve-sketch', 'Sketch approved'), kind: Btn.good, icon: TIcons.check),
      if (c.can('requestChanges')) button('changes', 'Ask for changes', _changes, kind: Btn.soft),
      if (c.can('uploadPreview') && c.form != null)
        button('hand-in', _hard ? 'I finished and sent it' : (preview == null ? 'Hand in the original' : 'Replace the file'), _hard ? _sent : _handIn, icon: c.form!.icon),
      if (c.can('markArrived')) button('arrived', 'It arrived', () => _now('arrived', 'Marked as arrived. The buyer can confirm it now.'), icon: TIcons.check),
      if (c.can('uploadPreview') && c.form == null) button('preview', doing('preview') ? 'Uploading…' : 'Upload final', () => _upload('preview', 'Delivered. The buyer can now confirm it.'), icon: TIcons.upload),
      if (c.can('confirm')) button('confirm', c.owedCents > 0 ? 'Confirm and pay ${money(c.owedCents)}' : switch (c.form) { WorkForm.hardCopy => 'I have it, confirm', WorkForm.digital => 'Confirm', null => 'Confirm and get the file' }, _confirm, kind: Btn.good, icon: TIcons.check),
      if (finished != null && c.status == 'COMPLETED' && (c.isBuyer || c.isArtist))
        button('download', 'Download final file', () => download(ref, '${c.filePath(finished)}?download=1', fallback: c.title), icon: TIcons.download),
      if (c.can('review')) button('review', 'Leave a review', _review, kind: Btn.soft),
      if (c.can('decline')) button('decline', 'Decline', _decline, kind: Btn.ghost),
    ];
    return Panel(children: [
      Note(nextStep(c), ink: true),
      if (c.can('accept') || c.status == 'FINAL_PREVIEW')
        ProtectNote(c.isBuyer ? 'We hold your payment and only release it to the artist when $held and you confirm it.' : 'We hold the buyer’s payment for you and release it when $held and they confirm it.'),
      if (shown != null)
        Column(spacing: 8, children: [
          Tap(
            label: 'See it full screen',
            radius: 16,
            onTap: () => showPicture(context, PrivatePicture(c.filePath(shown), alt: c.title, fit: BoxFit.contain, full: true)),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 520, minHeight: 120),
              child: ClipRRect(borderRadius: BorderRadius.circular(16), child: PrivatePicture(c.filePath(shown), key: ValueKey(shown.id), alt: c.title, fit: BoxFit.contain, full: true)),
            ),
          ),
          Text('${switch (shown.kind) { 'SKETCH' => 'Latest sketch', 'PREVIEW' => _hard ? 'The finished piece' : 'Watermarked small copy', _ => 'Final file' }} · ${dateText(shown.createdAt)}', style: context.text(12, colour: context.c.muted)),
        ]),
      if (buttons.isNotEmpty) Wrap(spacing: 8, runSpacing: 8, children: buttons),
    ]);
  }
}
