import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import 'auth_heading.dart';
import 'auth_layout.dart';
import 'gate.dart';
import 'sign_in_page.dart';

/// First step after joining: choose the name and username people will see.
class WelcomePage extends ConsumerWidget {
  const WelcomePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final next = safeNext(GoRouterState.of(context).uri.queryParameters['next']);
    final me = ref.watch(meProvider);
    if (me != null && !me.canChangeUsername) WidgetsBinding.instance.addPostFrameCallback((_) => context.mounted ? context.go(next) : null);
    return AuthLayout(child: MembersOnly(child: me == null || !me.canChangeUsername ? const SizedBox() : _Form(me, next)));
  }
}

class _Form extends ConsumerStatefulWidget {
  const _Form(this.me, this.next);
  final Me me;
  final String next;

  @override
  ConsumerState<_Form> createState() => _FormState();
}

class _FormState extends ConsumerState<_Form> {
  late final _name = TextEditingController(text: widget.me.displayName);
  late final _username = TextEditingController(text: widget.me.username);
  bool _busy = false;
  Object? _error;

  @override
  void dispose() {
    _name.dispose();
    _username.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await ref.read(apiProvider).post<Json>('/auth/finish-signup', {'displayName': _name.text.trim(), 'username': _username.text});
      await ref.read(sessionProvider.notifier).refresh();
      if (mounted) context.go(widget.next == '/' ? '/explore' : widget.next);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Align(alignment: Alignment.centerLeft, child: Container(width: 48, height: 48, alignment: Alignment.center, decoration: BoxDecoration(color: c.goodSoft, borderRadius: BorderRadius.circular(16)), child: const Text('🎨', style: TextStyle(fontSize: 24)))),
      const SizedBox(height: 16),
      const AuthHeading("You're in!", 'Pick the name and username people will see. You can change your name later on your profile.'),
      const SizedBox(height: 24),
      // Their profile as others will see it.
      ListenableBuilder(
        listenable: Listenable.merge([_name, _username]),
        builder: (context, _) {
          final name = _name.text.trim();
          return Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.line)),
            child: Row(spacing: 12, children: [
              Avatar(name: name.isEmpty ? '?' : name, username: _username.text, url: null, size: 48),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(name.isEmpty ? 'Your name' : name, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 700)),
                  Text('@${_username.text.isEmpty ? 'username' : _username.text}', maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, colour: c.muted)),
                ]),
              ),
            ]),
          );
        },
      ),
      const SizedBox(height: 24),
      Field(label: 'Your name', child: TextBox(controller: _name, outlined: true, maxLength: 60, autofill: const [AutofillHints.name], capitals: TextCapitalization.words)),
      const SizedBox(height: 16),
      Field(
        label: 'Username',
        hint: '3–30 letters, numbers, dots or underscores. This is your profile link and can only be changed in your first week.',
        child: TextBox(
          controller: _username,
          outlined: true,
          maxLength: 30,
          lead: Padding(padding: const EdgeInsets.only(left: 16, right: 4), child: Text('@', style: context.text(16, colour: c.muted))),
          format: [TextInputFormatter.withFunction((_, v) => v.copyWith(text: v.text.toLowerCase())), FilteringTextInputFormatter.allow(RegExp('[a-z0-9._]'))],
        ),
      ),
      const SizedBox(height: 16),
      if (_error != null) Padding(padding: const EdgeInsets.only(bottom: 16), child: ErrorBox(_error)),
      Button('Continue', wide: true, height: 48, radius: 16, busy: _busy, onTap: _save),
      const SizedBox(height: 16),
      Center(child: TextLink('Skip for now', colour: c.muted, onTap: () => context.go(widget.next))),
    ]);
  }
}
