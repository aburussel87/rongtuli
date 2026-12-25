import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/toasts.dart';
import '../../widgets/ui/button.dart';
import '../auth/gate.dart';

class FollowButton extends ConsumerStatefulWidget {
  const FollowButton({super.key, required this.username, required this.following, this.kind = Btn.soft, this.small = true, this.onChanged});
  final String username;
  final bool following;
  final Btn kind;
  final bool small;

  /// Gets the new number of followers.
  final ValueChanged<int>? onChanged;

  @override
  ConsumerState<FollowButton> createState() => _FollowButtonState();
}

class _FollowButtonState extends ConsumerState<FollowButton> {
  late bool _on = widget.following;
  bool _busy = false;

  @override
  void didUpdateWidget(FollowButton old) {
    super.didUpdateWidget(old);
    if (old.following != widget.following) _on = widget.following;
  }

  Future<void> _toggle() async {
    final next = !_on;
    setState(() {
      _on = next;
      _busy = true;
    });
    try {
      final r = await ref.read(apiProvider).send<Json>(next ? 'POST' : 'DELETE', '/artists/${widget.username}/follow');
      if (mounted) widget.onChanged?.call(r['followers'] as int);
    } catch (e) {
      if (mounted) setState(() => _on = !next);
      ref.read(toastsProvider.notifier).bad(e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (ref.watch(meProvider)?.username == widget.username) return const SizedBox.shrink();
    return Button(_on ? 'Following' : 'Follow', kind: widget.kind, small: widget.small, onTap: _busy ? null : () => requireLogin(context, ref, _toggle));
  }
}
