import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/dashed.dart';
import '../../widgets/ui/ui.dart';
import 'draft.dart';

/// One picture in the form, stored already or just chosen. The first one is the main picture.
class FormPicture {
  const FormPicture({required this.small, required this.large, required this.fresh, this.remove, this.makeMain});
  final Widget small, large;

  /// Not on Tulio yet.
  final bool fresh;

  /// Null while something else is going on.
  final VoidCallback? remove, makeMain;
}

/// Four places next to the main picture. `onAdd` is null while there is no main picture.
class SupportingPictures extends StatelessWidget {
  const SupportingPictures(this.pictures, {super.key, required this.newCanLead, required this.onAdd});
  final List<FormPicture> pictures;

  /// Whether new pictures can be made the main one. Next to stored ones they get their place when they are saved.
  final bool newCanLead;
  final VoidCallback? onAdd;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Stacked(gap: 4, [
      Row(spacing: 12, children: [
        Expanded(child: Text('Supporting pictures', style: context.text(14, weight: 700))),
        Text('${pictures.length} of ${ArtworkDraft.mostSupporting}', style: context.text(12, colour: c.muted)),
      ]),
      Text('Optional: close-ups, work in progress, or the piece in a room.', style: context.text(12, colour: c.muted)),
      const SizedBox(height: 4),
      LayoutBuilder(builder: (context, box) {
        final side = ((box.maxWidth - 3 * 12) / 4).floorToDouble();
        return Wrap(spacing: 12, runSpacing: 12, children: [
          for (final (i, p) in pictures.indexed)
            SizedBox(
              width: side,
              child: Column(children: [
                _picture(context, p, i + 1, side),
                const SizedBox(height: 4),
                if (p.fresh && !newCanLead)
                  Text('New', style: context.text(12, colour: c.muted))
                else
                  TextLink('Make main', size: 12, onTap: p.makeMain),
              ]),
            ),
          for (var i = pictures.length; i < ArtworkDraft.mostSupporting; i++)
            Opacity(
              opacity: onAdd == null ? 0.5 : 1,
              child: Tap(
                label: 'Add a supporting picture',
                radius: 16,
                onTap: onAdd,
                child: Dashed(colour: c.line, child: SizedBox.square(dimension: side, child: Center(child: Ico(TIcons.plus, size: 20, colour: c.muted)))),
              ),
            ),
        ]);
      }),
    ]);
  }

  Widget _picture(BuildContext context, FormPicture p, int number, double side) => Container(
        width: side,
        height: side,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(color: context.c.surface2, borderRadius: BorderRadius.circular(16)),
        foregroundDecoration: p.fresh ? BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: context.c.main.withValues(alpha: 0.5), width: 2)) : null,
        child: Stack(fit: StackFit.expand, children: [
          p.small,
          Positioned(right: 0, top: 0, child: RemovePicture('Remove supporting picture $number', onTap: p.remove)),
        ]),
      );
}

/// The bin in the corner of a picture.
class RemovePicture extends StatelessWidget {
  const RemovePicture(this.label, {super.key, required this.onTap, this.size = 14});
  final String label;
  final VoidCallback? onTap;
  final double size;

  @override
  Widget build(BuildContext context) => Tap(
        label: label,
        radius: 99,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(4),
          child: Container(
            padding: EdgeInsets.all(size / 2.4),
            decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white.withValues(alpha: 0.9)),
            child: Ico(TIcons.trash, size: size, colour: const Color(0xFFB4233A)),
          ),
        ),
      );
}
