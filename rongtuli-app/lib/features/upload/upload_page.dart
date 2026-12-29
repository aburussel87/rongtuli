import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/data.dart';
import '../artworks/models.dart';
import '../artworks/picture_look.dart';
import '../plan/data.dart';
import '../plan/plan_card.dart';
import 'draft.dart';
import 'last_look.dart';
import 'upload_form.dart';

/// Posting an artwork, or changing one (`edit`: its id).
class UploadPage extends ConsumerStatefulWidget {
  const UploadPage({super.key, this.edit});
  final String? edit;

  @override
  ConsumerState<UploadPage> createState() => _UploadPageState();
}

class _UploadPageState extends ConsumerState<UploadPage> {
  /// Made once: what is being written isn't replaced when something loads again.
  ArtworkDraft? _draft;
  bool _saving = false;

  @override
  void dispose() {
    _draft?.dispose();
    super.dispose();
  }

  Widget _form(ArtworkDraft Function() make, ArtworkDetail? existing) =>
      UploadForm(_draft ??= make(), existing: existing, onSaving: (saving) => setState(() => _saving = saving));

  @override
  Widget build(BuildContext context) => PageBody.of(child: widget.edit == null ? _new(context) : _edit(context, widget.edit!));

  Widget _edit(BuildContext context, String id) => Loaded(
        ref.watch(artworkProvider(id)),
        loader: const Skeleton.of([Shape.header, Shape.upload]),
        retry: () => ref.invalidate(artworkProvider(id)),
        builder: (ArtworkDetail art) => art.isOwner
            ? Stacked(gap: 0, [const PageHeader(title: 'Edit artwork', note: "Post it to your followers, and choose whether it's also for sale.", icon: TIcons.upload), _form(() => ArtworkDraft.of(art), art)])
            : const Empty(title: 'This isn’t your artwork', body: 'You can only edit your own work.'),
      );

  Widget _new(BuildContext context) => Loaded(
        ref.watch(planProvider),
        loader: const Skeleton.of([Shape.header, Shape.question]),
        retry: () => ref.invalidate(planProvider),
        builder: (Plan plan) {
          // Paying updates the plan, and the form takes this card's place.
          if (plan.isFull && !_saving) {
            return Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 672),
                child: Stacked(gap: 0, [
                  PageHeader(title: 'Upload art', note: 'The free plan has room for ${plan.freeArtworks} artworks, and you have ${plan.artworks}. Pay for a month to upload more.', icon: TIcons.upload),
                  const PlanCard(),
                ]),
              ),
            );
          }
          return Stacked(gap: 0, [
            const PageHeader(title: 'Upload art', note: "Post it to your followers, and choose whether it's also for sale.", icon: TIcons.upload),
            if (plan.status == 'BASIC')
              Container(
                margin: const EdgeInsets.only(bottom: 20),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                decoration: BoxDecoration(color: context.c.primarySoft, borderRadius: BorderRadius.circular(16)),
                child: Prose('Free plan: ${plan.artworks} of ${plan.freeArtworks} artworks used. [Get unlimited uploads](/pricing)', colour: context.c.ink2),
              ),
            _form(() => ArtworkDraft(look: lastLook(ref.read(prefsProvider)) ?? PictureLook.usual), null),
          ]);
        },
      );
}
