import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/nav.dart';
import '../../../core/theme/screen.dart';
import '../../../core/theme/theme.dart';
import '../../../layout/page_body.dart';
import '../../../widgets/painted/step_trail.dart';
import '../../../widgets/skeleton/skeleton.dart';
import '../../../widgets/ui/ui.dart';
import '../../artworks/data.dart';
import '../../artworks/models.dart';
import 'framed_picture.dart';

typedef _Stage = ({int at, FrameLook look, String title, String text});

_Stage _stageOf(ArtworkDetail art) => switch (art) {
      ArtworkDetail(public: true) => (at: 2, look: FrameLook.public, title: 'It’s on the wall', text: '“${art.title}” is public. Your followers can see it now.'),
      ArtworkDetail(waiting: true, withAi: true) => (
          at: 1,
          look: FrameLook.ai,
          title: 'Taking a close look',
          text: 'An AI check is looking at your pictures. You can wait here or leave: we’ll tell you as soon as it’s done.'
        ),
      ArtworkDetail(waiting: true) => (at: 1, look: FrameLook.team, title: 'In good hands', text: 'Someone from our team looks at it before it goes public. We’ll tell you as soon as it is.'),
      _ => (at: 0, look: FrameLook.declined, title: art.declined ? 'Not approved' : 'Saved as a draft', text: art.reviewNote ?? 'Only you can see it. Publish it whenever you like.'),
    };

/// After an upload: public at once, with the AI, or with our team. It changes by itself when there is news.
class SentPage extends ConsumerStatefulWidget {
  const SentPage(this.slug, {super.key});
  final String slug;

  @override
  ConsumerState<SentPage> createState() => _SentPageState();
}

class _SentPageState extends ConsumerState<SentPage> {
  /// News comes over the live connection; this is for when there is none.
  late final Timer _again = Timer.periodic(const Duration(seconds: 5), (t) {
    final art = ref.read(artworkProvider(widget.slug)).value;
    if (art != null && art.waiting && (art.withAi || t.tick % 6 == 0)) ref.invalidate(artworkProvider(widget.slug));
  });

  @override
  void initState() {
    super.initState();
    _again;
  }

  @override
  void dispose() {
    _again.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => PageBody.of(
        child: Loaded(
          ref.watch(artworkProvider(widget.slug)),
          loader: const Skeleton(Shape.sheet),
          retry: () => ref.invalidate(artworkProvider(widget.slug)),
          builder: (ArtworkDetail art) => art.isOwner ? _view(context, art) : const Empty(title: 'This isn’t your artwork', body: 'You can only see this for your own work.'),
        ),
      );

  Widget _view(BuildContext context, ArtworkDetail art) {
    final (stage, wide) = (_stageOf(art), context.isWide);
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 576),
        child: Column(children: [
          const SizedBox(height: 8),
          StepTrail(stage.at, steps: const ['Sent', 'Check', 'Public']),
          const SizedBox(height: 32),
          FramedPicture(art.images.firstOrNull, stage.look, label: art.title),
          const SizedBox(height: 28),
          Semantics(liveRegion: true, header: true, child: Text(stage.title, textAlign: TextAlign.center, style: context.title(wide ? 38 : 28))),
          const SizedBox(height: 8),
          Text(stage.text, textAlign: TextAlign.center, style: context.text(wide ? 16 : 14, colour: context.c.ink2)),
          const SizedBox(height: 24),
          Wrap(alignment: WrapAlignment.center, spacing: 8, runSpacing: 8, children: [
            if (stage.look == FrameLook.declined) Button('Edit it', onTap: () => context.push('/upload?edit=${art.id}')) else Button('See the artwork', onTap: () => context.open('/art/${art.slug}')),
            Button('My artworks', kind: Btn.soft, onTap: () => context.open('/studio/artworks')),
            Button('Upload another', kind: Btn.ghost, onTap: () => context.open('/upload')),
          ]),
          const SizedBox(height: 32),
        ]),
      ),
    );
  }
}
