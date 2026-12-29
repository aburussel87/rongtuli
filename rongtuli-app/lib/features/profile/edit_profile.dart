import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/picture/picture.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artists/data.dart';
import 'photo_editor.dart';

/// Everything people see on a profile, edited on the profile itself.
Future<void> editProfile(BuildContext context, String username) => showModal<void>(context, title: 'Edit profile', wide: true, builder: (_) => _EditProfile(username));

class _EditProfile extends ConsumerWidget {
  const _EditProfile(this.username);
  final String username;

  @override
  Widget build(BuildContext context, WidgetRef ref) =>
      Loaded(ref.watch(profileProvider(username)), loader: const Skeleton(Shape.form), retry: () => ref.invalidate(profileProvider(username)), builder: (Profile p) => _Form(p));
}

class _Form extends ConsumerStatefulWidget {
  const _Form(this.p);
  final Profile p;

  @override
  ConsumerState<_Form> createState() => _FormState();
}

class _FormState extends ConsumerState<_Form> with Acting {
  // Filled once, so a new photo arriving doesn't wipe what's being typed.
  late final _name = input(widget.p.displayName), _location = input(widget.p.location ?? ''), _bio = input(widget.p.bio ?? '');

  Future<void> _refresh() async {
    ref.invalidate(profileProvider(widget.p.username));
    await ref.read(sessionProvider.notifier).refresh();
  }

  Future<void> _save() async {
    if (wrong([need('Display name', _name.text, min: 2)])) return;
    final saved = await act(done: 'Profile saved', () async {
      await ref.read(apiProvider).patch<Json>('/me/profile', {'displayName': _name.text.trim(), 'bio': _bio.text.trim(), 'location': _location.text.trim()});
      await _refresh();
    });
    if (saved && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final (c, p) = (context.c, widget.p);
    Widget change(String label, PhotoKind kind) => Button(label, small: true, kind: Btn.soft, onTap: () => changePhoto(context, ref, kind, onSaved: _refresh));
    return Stacked([
      Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
        child: Stacked(gap: 0, [
          Container(
            height: context.isWide ? 144 : 112,
            decoration: BoxDecoration(gradient: LinearGradient(colors: [c.primarySoft, c.surface2])),
            child: Stack(fit: StackFit.expand, children: [
              if (p.bannerUrl != null) Picture(p.bannerUrl!),
              Positioned(right: 8, bottom: 8, child: change('Change banner', PhotoKind.banner)),
            ]),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Row(spacing: 16, children: [Avatar(name: p.displayName, username: p.username, url: p.avatarUrl, size: 64), change('Change photo', PhotoKind.avatar)]),
          ),
        ]),
      ),
      Grid(columns: context.isWide ? 2 : 1, children: [
        Field(label: 'Display name', child: TextBox(controller: _name, maxLength: 60, capitals: TextCapitalization.words)),
        Field(label: 'Location', child: TextBox(controller: _location, maxLength: 80, hint: 'City, country', capitals: TextCapitalization.words)),
      ]),
      ValueListenableBuilder(
        valueListenable: _bio,
        builder: (context, text, child) => Field(label: 'Bio', hint: '${text.text.length}/500', child: child!),
        child: TextBox(controller: _bio, lines: 4, maxLines: 8, maxLength: 500, hint: 'What do you make? What inspires you?', capitals: TextCapitalization.sentences),
      ),
      ModalActions([Button('Cancel', kind: Btn.ghost, onTap: () => Navigator.of(context).pop()), Button('Save profile', busy: busy, onTap: _save)]),
    ]);
  }
}
