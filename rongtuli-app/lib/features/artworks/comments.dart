import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/live/typing_signal.dart';
import '../../core/nav.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import '../reports/report_button.dart';
import 'data.dart';
import 'live_comments.dart';
import 'models.dart';

/// The comments under an artwork, live. A sliver.
class Comments extends ConsumerWidget {
  const Comments(this.art, {super.key});
  final ArtworkDetail art;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = commentsProvider(art.id);
    final list = ref.watch(provider).value;
    final typing = ref.watch(liveCommentsProvider(art.id));
    final comments = list?.items ?? const <Comment>[];
    return SliverMainAxisGroup(slivers: [
      SliverList.list(children: [
        Semantics(header: true, child: Text('Comments (${list?.total ?? art.commentCount})', style: context.title(context.isWide ? 22 : 18))),
        const SizedBox(height: 16),
        if (art.allowComments) _Write(art.id) else Text('The artist has turned off comments on this work.', style: context.text(14, colour: context.c.muted)),
        const SizedBox(height: 20),
        if (typing.isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(bottom: 16),
            child: Row(spacing: 12, children: [
              Avatar(name: typing.first.displayName, username: typing.first.username, url: typing.first.avatarUrl, size: 36),
              Flexible(child: Text(typingText([for (final p in typing) p.displayName]), style: context.text(14, colour: context.c.muted))),
              const TypingDots(),
            ]),
          ),
      ]),
      SliverList.builder(itemCount: comments.length, itemBuilder: (_, i) => _Comment(comments[i], art, key: ValueKey(comments[i].id))),
      LoadMore(list: list, onMore: ref.read(provider.notifier).loadMore),
    ]);
  }
}

class _Write extends ConsumerStatefulWidget {
  const _Write(this.artworkId);
  final String artworkId;

  @override
  ConsumerState<_Write> createState() => _WriteState();
}

class _WriteState extends ConsumerState<_Write> {
  final _text = TextEditingController();
  late final _typing = TypingSignal(ref, {'artworkId': widget.artworkId});
  bool _busy = false;

  @override
  void dispose() {
    _typing.dispose();
    _text.dispose();
    super.dispose();
  }

  Future<void> _post() async {
    final body = _text.text.trim();
    if (body.isEmpty || _busy) return;
    _typing.stop();
    setState(() => _busy = true);
    try {
      await ref.read(apiProvider).post<Object?>('/artworks/${widget.artworkId}/comments', {'body': body});
      _text.clear();
      if (mounted) ref.invalidate(commentsProvider(widget.artworkId));
    } catch (e) {
      ref.read(toastsProvider.notifier).bad(e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    void post() => requireLogin(context, ref, _post);
    return ConstrainedBox(
      constraints: const BoxConstraints(maxWidth: 768),
      child: Row(spacing: 8, children: [
        Expanded(child: TextBox(controller: _text, hint: 'Add a comment', label: 'Add a comment', maxLength: 1000, action: TextInputAction.send, capitals: TextCapitalization.sentences, onChanged: _typing.note, onSubmitted: (_) => post())),
        ListenableBuilder(listenable: _text, builder: (_, _) => Button('Post', kind: Btn.dark, busy: _busy, onTap: _text.text.trim().isEmpty ? null : post)),
      ]),
    );
  }
}

class _Comment extends ConsumerWidget {
  const _Comment(this.comment, this.art, {super.key});
  final Comment comment;
  final ArtworkDetail art;

  Future<void> _delete(WidgetRef ref) async {
    final toasts = ref.read(toastsProvider.notifier);
    final list = ref.read(commentsProvider(art.id).notifier);
    try {
      await ref.read(apiProvider).delete<Object?>('/comments/${comment.id}');
      list.edit((l) => l.items.any((c) => c.id == comment.id) ? l.copyWith(items: [...l.items.where((c) => c.id != comment.id)], total: l.total - 1) : l);
    } catch (e) {
      toasts.bad(e);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    final author = comment.author;
    final mine = ref.watch(memberIdProvider) == author.id;
    void profile() => context.open('/@${author.username}');
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
        Tap(label: author.displayName, radius: 99, onTap: profile, child: Avatar(name: author.displayName, username: author.username, url: author.avatarUrl, size: 36)),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 4, children: [
            Text.rich(TextSpan(children: [
              WidgetSpan(alignment: PlaceholderAlignment.baseline, baseline: TextBaseline.alphabetic, child: TextLink(author.username, weight: 700, colour: c.ink, onTap: profile)),
              TextSpan(text: '  ${comment.body}', style: context.text(14, colour: c.ink2)),
            ])),
            Row(spacing: 12, children: [
              Text(timeAgo(comment.createdAt), style: context.text(12, colour: c.muted)),
              if (mine || art.isOwner) TextLink('Delete', size: 12, colour: c.muted, onTap: () => _delete(ref)) else ReportButton(ReportTarget.comment, comment.id),
            ]),
          ]),
        ),
      ]),
    );
  }
}
