import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';

const _reasons = {
  'AI_GENERATED': 'AI-generated, but not labelled',
  'STOLEN_ART': 'Stolen art / not their work',
  'HARASSMENT': 'Harassment or hate',
  'OFF_PLATFORM': 'Asks to deal or pay outside Tulio',
  'SPAM': 'Spam or fake engagement',
  'MATURE_UNMARKED': 'Mature content not marked',
  'ILLEGAL': 'Illegal item or content',
  'OTHER': 'Something else',
};

enum ReportTarget { artwork, comment, user, message, job }

class ReportButton extends ConsumerWidget {
  const ReportButton(this.target, this.id, {super.key, this.label = 'Report'});
  final ReportTarget target;
  final String id, label;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Tap(
        label: label,
        onTap: () => requireLogin(context, ref, () => showModal<void>(context, title: 'Report this', builder: (_) => _ReportForm(target, id))),
        builder: (context, hover, _) {
          final colour = hover ? context.c.badText : context.c.muted;
          return Row(mainAxisSize: MainAxisSize.min, spacing: 6, children: [Ico(TIcons.flag, size: 14, colour: colour), Text(label, style: context.text(12, weight: 600, colour: colour))]);
        },
        child: const SizedBox(),
      );
}

class _ReportForm extends ConsumerStatefulWidget {
  const _ReportForm(this.target, this.id);
  final ReportTarget target;
  final String id;

  @override
  ConsumerState<_ReportForm> createState() => _ReportFormState();
}

class _ReportFormState extends ConsumerState<_ReportForm> {
  final _details = TextEditingController();
  String _reason = 'AI_GENERATED';
  bool _busy = false;
  Object? _error;

  @override
  void dispose() {
    _details.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() => _busy = true);
    try {
      final details = _details.text.trim();
      await ref.read(apiProvider).post<Object?>('/reports', {'targetType': widget.target.name.toUpperCase(), 'targetId': widget.id, 'reason': _reason, if (details.isNotEmpty) 'details': details});
      ref.read(toastsProvider.notifier).good('Thanks. We review reports within 48 hours.');
      if (mounted) Navigator.of(context).pop();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e;
      });
    }
  }

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text("What's wrong?", style: context.text(13, weight: 600)),
        const SizedBox(height: 6),
        for (final MapEntry(:key, :value) in _reasons.entries)
          Tap(
            selected: _reason == key,
            onTap: () => setState(() => _reason = key),
            builder: (context, hover, _) => Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
              decoration: BoxDecoration(color: hover ? context.c.surface2 : null, borderRadius: BorderRadius.circular(12)),
              child: Row(spacing: 12, children: [
                AnimatedContainer(
                  duration: const Duration(milliseconds: 150),
                  width: 16,
                  height: 16,
                  decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: _reason == key ? context.c.main : context.c.muted, width: _reason == key ? 5 : 1.5)),
                ),
                Expanded(child: Text(value, style: context.text(14))),
              ]),
            ),
            child: const SizedBox(),
          ),
        const SizedBox(height: 12),
        Field(label: 'Details (optional)', child: TextBox(controller: _details, lines: 3, maxLines: 6, maxLength: 2000, hint: 'Links to the original work help with stolen-art reports.')),
        if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: ErrorBox(_error)),
        ModalActions([
          Button('Cancel', kind: Btn.ghost, onTap: () => Navigator.of(context).pop()),
          Button('Send report', kind: Btn.danger, busy: _busy, onTap: _send),
        ]),
      ]);
}
