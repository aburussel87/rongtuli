import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'package:go_router/go_router.dart';
import '../../core/data/json.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';
import 'models.dart';

/// What the artist can do with their own work.
class OwnerTools extends ConsumerStatefulWidget {
  const OwnerTools(this.art, {super.key});
  final ArtworkDetail art;

  @override
  ConsumerState<OwnerTools> createState() => _OwnerToolsState();
}

class _OwnerToolsState extends ConsumerState<OwnerTools> {
  bool _busy = false;

  Future<void> _toggle() async {
    final art = widget.art;
    setState(() => _busy = true);
    try {
      final draft = art.status == 'DRAFT';
      final now = await ref.read(apiProvider).post<Json>('/artworks/${art.id}/${draft ? 'publish' : 'unpublish'}');
      ref.read(toastsProvider.notifier).good(draft ? publishedText(now['status'] as String) : 'Moved to drafts');
      ref.invalidate(artworkProvider(art.slug));
    } catch (e) {
      ref.read(toastsProvider.notifier).bad(e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _delete() async {
    final sure = await showModal<bool>(
      context,
      title: 'Delete this artwork?',
      builder: (context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Text('It disappears from your profile and Explore. Past orders keep their records.', style: context.text(14, colour: context.c.ink2)),
        ModalActions([
          Button('Keep it', kind: Btn.ghost, onTap: () => Navigator.of(context).pop(false)),
          Button('Delete', kind: Btn.danger, onTap: () => Navigator.of(context).pop(true)),
        ]),
      ]),
    );
    if (sure != true) return;
    final toasts = ref.read(toastsProvider.notifier);
    try {
      await ref.read(apiProvider).delete<Object?>('/artworks/${widget.art.id}');
      toasts.good('Artwork deleted');
      if (mounted) context.back();
    } catch (e) {
      toasts.bad(e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final (c, art) = (context.c, widget.art);
    final hidden = art.public && art.hiddenByPlan;
    final state = switch (art.status) {
      'PUBLISHED' => '',
      'PENDING' => ' · Being checked (only you can see it)',
      'DRAFT' => ' · ${art.stateLabel} (only you can see it)',
      _ => ' · Removed by moderators',
    };
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 20),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: c.primarySoft.withValues(alpha: 0.6), borderRadius: BorderRadius.circular(16)),
      child: Wrap(alignment: WrapAlignment.spaceBetween, crossAxisAlignment: WrapCrossAlignment.center, spacing: 16, runSpacing: 8, children: [
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('This is your work$state', style: context.text(14, weight: 600, colour: c.ink2)),
          if (art.declined) Text(art.reviewNote!, style: context.text(14, colour: c.badText)),
          if (hidden) Text('Hidden: free plan. Only you can see it.', style: context.text(14, weight: 600, colour: c.badText)),
        ]),
        Wrap(spacing: 8, runSpacing: 8, children: [
          if (hidden) Button('Pay to show it', small: true, onTap: () => context.open('/studio/plan')),
          if (art.canPromote) Button('Promote', small: true, onTap: () => context.open('/studio/promote?artwork=${art.id}')),
          Button('Edit', small: true, kind: Btn.soft, onTap: () => context.push('/upload?edit=${art.id}')),
          if (art.status != 'REMOVED') Button(art.status == 'DRAFT' ? 'Publish' : (art.waiting ? 'Take back' : 'Unpublish'), small: true, kind: Btn.soft, busy: _busy, onTap: _toggle),
          Button('Delete', small: true, kind: Btn.ghost, colour: c.badText, onTap: _delete),
        ]),
      ]),
    );
  }
}
