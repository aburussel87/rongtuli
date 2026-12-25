import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/files.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../data/models.dart';
import '../save_file.dart';
import '../widgets.dart';

/// Photos (tap to open) and files (tap to save) inside a message bubble.
class BubbleFiles extends ConsumerWidget {
  const BubbleFiles({super.key, required this.chat, required this.items, required this.mine, required this.sending, required this.onOpenPhoto});
  final String chat;
  final List<Attachment> items;
  final bool mine, sending;
  final void Function(List<Attachment> photos, int index) onOpenPhoto;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final photos = [...items.where((a) => a.isPhoto)];
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, spacing: 2, children: [
      if (photos.length == 1) _single(photos),
      if (photos.length > 1)
        for (var i = 0; i < photos.length; i += 2)
          if (i + 1 < photos.length)
            Row(spacing: 2, children: [for (final n in [i, i + 1]) Expanded(child: _tile(context, photos, n, 1))])
          else
            _tile(context, photos, i, 2),
      for (final a in items)
        if (!a.isPhoto) _file(context, ref, a),
    ]);
  }

  /// One photo keeps its shape (tall ones are capped) and has its space before it loads.
  Widget _single(List<Attachment> photos) {
    final a = photos.first;
    final photo = ChatPhoto(chat, a);
    return Tap(
      label: 'Open photo ${a.name}',
      onTap: () => onOpenPhoto(photos, 0),
      child: a.width == null || a.height == null || a.width! <= 0
          ? ConstrainedBox(constraints: const BoxConstraints(maxHeight: 360), child: photo)
          : AspectRatio(aspectRatio: a.width! / (a.height! > a.width! * 1.25 ? a.width! * 1.25 : a.height!), child: photo),
    );
  }

  Widget _tile(BuildContext context, List<Attachment> photos, int i, double ratio) => Tap(
        label: 'Open photo ${photos[i].name}',
        onTap: () => onOpenPhoto(photos, i),
        child: AspectRatio(aspectRatio: ratio, child: ColoredBox(color: context.c.surface2, child: ChatPhoto(chat, photos[i]))),
      );

  Widget _file(BuildContext context, WidgetRef ref, Attachment a) {
    final c = context.c;
    return Tap(
      label: 'Save ${a.name}',
      onTap: sending ? null : () => saveAttachment(ref, chat, a),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        child: Row(spacing: 12, children: [
          Container(
            width: 36,
            height: 36,
            alignment: Alignment.center,
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(8), color: mine ? Colors.white.withValues(alpha: 0.15) : c.primarySoft),
            child: Ico(TIcons.fileIcon, size: 18, colour: mine ? Colors.white : c.primaryText),
          ),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(a.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 500, colour: mine ? Colors.white : c.ink)),
              Text(fileSize(a.size), style: context.text(11, colour: mine ? Colors.white.withValues(alpha: 0.7) : c.muted)),
            ]),
          ),
          if (!sending) Ico(TIcons.download, size: 16, colour: (mine ? Colors.white : c.ink).withValues(alpha: 0.7)),
        ]),
      ),
    );
  }
}
