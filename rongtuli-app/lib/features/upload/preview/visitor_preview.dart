import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/providers.dart';
import '../../../core/session.dart';
import '../../../core/theme/screen.dart';
import '../../../core/theme/theme.dart';
import '../../../core/toasts.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/skeleton/skeleton.dart';
import '../../../widgets/ui/ui.dart';
import '../../artists/data.dart';
import '../../artworks/artwork_about.dart';
import '../../artworks/gallery.dart';
import '../../artworks/models.dart';
import '../../artworks/picture_look.dart';
import '../draft.dart';
import 'as_visitors_see.dart';
import 'visitor_picture.dart';

/// Opens the artwork's page as visitors will see it, before anything is saved.
class PreviewButton extends ConsumerWidget {
  const PreviewButton(this.d, {super.key, this.existing});
  final ArtworkDraft d;
  final ArtworkDetail? existing;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Button('Preview', small: true, kind: Btn.soft, icon: const Ico(TIcons.eye, size: 16), onTap: () {
        final me = ref.read(meProvider);
        if (me == null) return;
        if (!d.look.validSize) {
          ref.read(toastsProvider.notifier).bad('The picture size must be between ${PictureLook.minSize} and ${PictureLook.maxSize} pixels.');
          return;
        }
        FocusScope.of(context).unfocus();
        showModal<void>(context, title: 'How visitors see it', page: true, builder: (_) => _Page(d, me: me, existing: existing));
      });
}

class _Page extends ConsumerStatefulWidget {
  const _Page(this.d, {required this.me, required this.existing});
  final ArtworkDraft d;
  final Me me;
  final ArtworkDetail? existing;

  @override
  ConsumerState<_Page> createState() => _PageState();
}

class _PageState extends ConsumerState<_Page> {
  late final int _wanted = widget.d.images.length + widget.d.files.length;
  final _made = <ArtImage>[];
  String? _error;

  @override
  void initState() {
    super.initState();
    _make();
  }

  /// One after the other, the main picture first.
  Future<void> _make() async {
    final (d, api) = (widget.d, ref.read(apiProvider));
    final (look, paid, images, files) = (d.look, d.paid, d.images, d.files);
    void add(ArtImage image) => setState(() => _made.add(image));
    try {
      for (final image in images) {
        // Saved with its mark long ago: it stays as it is.
        final made = image.adjustable ? await visitorPicture(api, look, paid: paid, imageId: image.id) : null;
        if (!mounted) return;
        add(made == null ? image : ArtImage.made(made.bytes, made.width, made.height));
      }
      for (final file in files) {
        final made = await visitorPicture(api, look, paid: paid, file: file);
        if (!mounted) return;
        add(ArtImage.made(made.bytes, made.width, made.height));
      }
    } catch (e) {
      if (mounted) setState(() => _error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final profile = ref.watch(profileProvider(widget.me.username)).value;
    final (:art, :missing) = asVisitorsSee(widget.d, me: widget.me, profile: profile, stored: widget.existing);
    final picture = _made.isNotEmpty
        ? Gallery(art, preview: _made)
        : _wanted > 0 && _error == null
            ? const Skeleton(Shape.picture, label: 'Making the pictures')
            : ConstrainedBox(
                constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.6),
                child: AspectRatio(
                  aspectRatio: 4 / 5,
                  child: Container(
                    alignment: Alignment.center,
                    padding: const EdgeInsets.all(24),
                    decoration: BoxDecoration(color: context.c.surface2, borderRadius: BorderRadius.circular(28)),
                    child: Text(_wanted > 0 ? 'The pictures couldn’t be made' : 'Your main picture goes here', textAlign: TextAlign.center, style: context.text(14, colour: context.c.muted)),
                  ),
                ),
              );
    // Only to look at: nothing here can be bought, liked or followed.
    final about = ExcludeFocus(child: AbsorbPointer(child: ArtworkAbout(art, preview: true)));
    return Stacked([
      Text('Nothing is saved yet. Buttons don’t work here.', style: context.text(14, colour: context.c.muted)),
      if (missing.isNotEmpty) Note('Not for sale yet: ${missing.join('. ')}.', tone: Tone.warn),
      if (_error case final error?) Note(error, tone: Tone.bad),
      if (context.isLaptop)
        Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 32, children: [Expanded(flex: 11, child: picture), Expanded(flex: 10, child: about)])
      else
        Stacked(gap: 32, [picture, about]),
    ]);
  }
}
