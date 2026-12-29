import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/files.dart';
import '../../../core/nav.dart';
import '../../../core/theme/screen.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/skeleton/skeleton.dart';
import '../../../widgets/ui/ui.dart';
import '../data/chat_time.dart';
import '../data/library.dart';
import '../save_file.dart';
import '../widgets.dart';
import 'photo_viewer.dart';

/// "Media, files & links": everything shared in a chat, newest first. Closes with the message to show in
/// the chat, if that was asked for.
class ChatLibrary extends ConsumerStatefulWidget {
  const ChatLibrary(this.chat, {super.key});
  final String chat;

  @override
  ConsumerState<ChatLibrary> createState() => _ChatLibraryState();
}

class _ChatLibraryState extends ConsumerState<ChatLibrary> {
  LibraryKind _kind = LibraryKind.media;

  void _show(String messageId) => Navigator.of(context).pop(messageId);

  @override
  Widget build(BuildContext context) {
    final provider = libraryProvider((widget.chat, _kind));
    final empty = switch (_kind) { LibraryKind.media => 'Photos', LibraryKind.files => 'Files', LibraryKind.links => 'Links' };
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Tabs(
        value: _kind,
        onChanged: (k) => setState(() => _kind = k),
        tabs: const [TabItem(LibraryKind.media, 'Media', TIcons.images), TabItem(LibraryKind.files, 'Files', TIcons.fileIcon), TabItem(LibraryKind.links, 'Links', TIcons.linkIcon)],
      ),
      ConstrainedBox(
        constraints: BoxConstraints(minHeight: MediaQuery.sizeOf(context).height * 0.4),
        child: Loaded(
          ref.watch(provider),
          loader: const Skeleton(Shape.lines),
          retry: () => ref.invalidate(provider),
          builder: (Library list) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (list.items.isEmpty) Padding(padding: const EdgeInsets.symmetric(vertical: 64), child: Text('$empty sent in this chat show up here.', textAlign: TextAlign.center, style: context.text(14, colour: context.c.muted))),
            if (_kind == LibraryKind.media) ..._media(list.items) else for (final it in list.items) _row(it),
            if (list.next != null) _More(key: ValueKey((_kind, list.next, list.failed)), failed: list.failed, onMore: ref.read(provider.notifier).loadMore),
          ]),
        ),
      ),
    ]);
  }

  /// Photos in a grid, by month.
  List<Widget> _media(List<LibraryItem> items) {
    final months = <String, List<int>>{};
    for (final (i, it) in items.indexed) {
      (months[monthLabel(it.createdAt)] ??= []).add(i);
    }
    Future<void> open(int i) async {
      final message = await showPhotos(context, widget.chat, [for (final it in items) (photo: it.file!, caption: '${it.sender} · ${shortDate(it.createdAt)}', messageId: it.messageId)], i);
      if (message != null && mounted) _show(message);
    }

    return [
      for (final MapEntry(key: month, value: photos) in months.entries) ...[
        Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(month.toUpperCase(), style: context.text(12, weight: 600, colour: context.c.muted, spacing: 0.025))),
        GridView.count(
          crossAxisCount: context.isWide ? 4 : 3,
          mainAxisSpacing: 4,
          crossAxisSpacing: 4,
          shrinkWrap: true,
          padding: EdgeInsets.zero,
          physics: const NeverScrollableScrollPhysics(),
          children: [
            for (final i in photos)
              Tap(
                label: 'Open photo ${items[i].file!.name}',
                onTap: () => open(i),
                child: ClipRRect(borderRadius: BorderRadius.circular(6), child: ColoredBox(color: context.c.surface2, child: SizedBox.expand(child: ChatPhoto(widget.chat, items[i].file!)))),
              ),
          ],
        ),
        const SizedBox(height: 16),
      ],
    ];
  }

  Widget _row(LibraryItem it) {
    final c = context.c;
    final file = it.file;
    final about = '${file == null ? '' : '${fileSize(file.size)} · '}${it.sender} · ${shortDate(it.createdAt)}';
    final host = file == null ? (Uri.tryParse(it.url!)?.host.replaceFirst(RegExp(r'^www\.'), '') ?? it.url!) : file.name;
    Text line(String text, TextStyle style) => Text(text, maxLines: 1, overflow: TextOverflow.ellipsis, style: style);
    return Row(children: [
      Expanded(
        child: Tap(
          label: file == null ? 'Open $host' : 'Save $host',
          onTap: () => file == null ? openOutside(it.url!) : saveAttachment(ref, widget.chat, file),
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(spacing: 12, children: [
              Container(width: 40, height: 40, alignment: Alignment.center, decoration: BoxDecoration(color: c.primarySoft, borderRadius: BorderRadius.circular(8)), child: Ico(file == null ? TIcons.linkIcon : TIcons.fileIcon, colour: c.primaryText)),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  line(host, context.text(14, weight: 500)),
                  if (file == null) line(it.url!, context.text(12, colour: c.primaryText)),
                  line(about, context.text(11, colour: c.muted)),
                ]),
              ),
            ]),
          ),
        ),
      ),
      IconTap(label: 'Show in chat', pad: 10, onTap: () => _show(it.messageId), child: Ico(TIcons.bubble, size: 17, colour: c.muted)),
    ]);
  }
}

/// The end of what is loaded: gets the next part as it comes near the screen.
class _More extends StatefulWidget {
  const _More({super.key, required this.failed, required this.onMore});
  final bool failed;
  final VoidCallback onMore;

  @override
  State<_More> createState() => _MoreState();
}

class _MoreState extends State<_More> {
  ScrollPosition? _position;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _position?.removeListener(_check);
    _position = Scrollable.maybeOf(context)?.position?..addListener(_check);
    WidgetsBinding.instance.addPostFrameCallback((_) => _check());
  }

  @override
  void dispose() {
    _position?.removeListener(_check);
    super.dispose();
  }

  void _check() {
    if (mounted && !widget.failed && (_position?.hasContentDimensions ?? false) && _position!.extentAfter < 300) widget.onMore();
  }

  @override
  Widget build(BuildContext context) =>
      widget.failed ? Padding(padding: const EdgeInsets.all(16), child: Center(child: Button("Couldn't load more. Try again", kind: Btn.soft, small: true, onTap: widget.onMore))) : const SectionLoader(label: 'Loading more');
}
