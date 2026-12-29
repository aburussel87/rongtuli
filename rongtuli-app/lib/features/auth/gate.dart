import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/theme.dart';
import '../../layout/nav_links.dart';
import '../../layout/page_skeleton.dart';
import '../../widgets/ui/ui.dart';

/// Runs `action` for a member; sends everyone else to log in and back.
void requireLogin(BuildContext context, WidgetRef ref, VoidCallback action) {
  if (ref.read(sessionProvider).isLoading && !ref.read(sessionProvider).hasValue) return;
  if (ref.read(meProvider) != null) return action();
  context.open(loginFor(GoRouterState.of(context).uri.toString()));
}

/// Shows a page only to members; everyone else goes to log in and back.
class MembersOnly extends ConsumerWidget {
  const MembersOnly({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final session = ref.watch(sessionProvider);
    if (session.value != null) return child;
    if (session.hasValue && !session.isLoading) {
      final here = GoRouterState.of(context).uri.toString();
      WidgetsBinding.instance.addPostFrameCallback((_) => context.mounted ? context.go(loginFor(here)) : null);
    }
    return const PageSkeleton();
  }
}

/// Buying, selling and commissioning are for people of 18 and over. Asked once, when it's needed.
Future<void> requireAdult(BuildContext context, WidgetRef ref, VoidCallback action) async {
  if (ref.read(meProvider)?.adultConfirmed ?? false) return action();
  final yes = await showModal<bool>(context, title: 'Are you 18 or older?', builder: (_) => const _AdultQuestion());
  if (yes ?? false) action();
}

class _AdultQuestion extends ConsumerStatefulWidget {
  const _AdultQuestion();

  @override
  ConsumerState<_AdultQuestion> createState() => _AdultQuestionState();
}

class _AdultQuestionState extends ConsumerState<_AdultQuestion> {
  bool _busy = false;
  Object? _error;

  Future<void> _confirm() async {
    setState(() => _busy = true);
    try {
      await ref.read(apiProvider).post<Json>('/auth/confirm-adult', {'confirm': true});
      await ref.read(sessionProvider.notifier).refresh();
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e;
      });
    }
  }

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 12, children: [
        Text('Buying, selling and commissioning on Tulio are for people aged 18 and over. We only ask once.', style: context.text(14, colour: context.c.ink2)),
        ErrorBox(_error),
        ModalActions([
          Button("I'm under 18", kind: Btn.ghost, onTap: () => Navigator.of(context).pop(false)),
          Button("Yes, I'm 18 or older", busy: _busy, onTap: _confirm),
        ]),
      ]);
}
