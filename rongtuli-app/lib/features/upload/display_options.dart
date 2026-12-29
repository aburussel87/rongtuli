import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/models.dart';
import '../artworks/picture_look.dart';
import 'custom_picture.dart';
import 'draft.dart';
import 'picture_preview.dart';
import 'preview/visitor_preview.dart';

/// Size, compression, watermark and free download of the pictures visitors see. The original is never sent.
class DisplayOptions extends StatefulWidget {
  const DisplayOptions(this.d, {super.key, this.existing});
  final ArtworkDraft d;
  final ArtworkDetail? existing;

  @override
  State<DisplayOptions> createState() => _DisplayOptionsState();
}

class _DisplayOptionsState extends State<DisplayOptions> {
  bool _byHand = false;

  @override
  Widget build(BuildContext context) {
    final (c, d, look) = (context.c, widget.d, widget.d.look);
    void change(PictureLook to) => d.set(() => d.look = to);
    final custom = _byHand || look.preset == null;
    final first = d.images.firstOrNull;
    final source = first == null ? d.files.firstOrNull : null;

    Widget choice(String name, String note, bool on, VoidCallback pick) => Tap(
          label: '$name. $note',
          selected: on,
          radius: 16,
          onTap: pick,
          builder: (context, hover, _) => Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: on ? c.primarySoft : (hover ? c.surface2 : null), borderRadius: BorderRadius.circular(16)),
            foregroundDecoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: on ? c.main : c.line, width: on ? 2 : 1)),
            child: ExcludeSemantics(child: Stacked(gap: 2, [Text(name, style: context.text(14, weight: 700)), Text(note, style: context.text(12, colour: c.muted))])),
          ),
          child: const SizedBox(),
        );

    return TulioCard(
      padding: const EdgeInsets.all(16),
      child: Stacked([
        Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
          Expanded(
            child: Stacked(gap: 0, [
              Text('How visitors see it', style: context.text(14, weight: 700)),
              Text(d.locked ? 'Visitors get a small copy. The original stays locked.' : 'Visitors get a copy made with these settings. You can change them any time.', style: context.text(12, colour: c.muted)),
            ]),
          ),
          PreviewButton(d, existing: widget.existing),
        ]),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(color: look.asIs ? c.primarySoft : null, borderRadius: BorderRadius.circular(16), border: Border.all(color: look.asIs ? c.main : c.line, width: look.asIs ? 2 : 1)),
          child: CheckRow(
            'Already compressed',
            hint: 'My picture is ready. Show it as it is, with no watermark added.',
            on: look.asIs,
            onTap: () => change((look.validSize ? look : PictureLook.usual).copyWith(asIs: !look.asIs)),
          ),
        ),
        if (look.asIs) ...[
          if (d.paid) const Note('Because the original is locked, visitors see your picture at no more than 1200 px. We add no watermark, so put your own on it if you want one.', ink: true),
        ] else if (d.paid)
          const Note('The original is locked, so visitors see a preview of at most 1200 px with a repeated watermark, and there is no free download. If you prepared a smaller or marked picture yourself, turn on “Already compressed”.', ink: true)
        else ...[
          Grid(columns: context.isWide ? 3 : 2, gap: 8, children: [
            for (final (i, p) in PictureLook.presets.indexed)
              choice(p.name, p.note, !custom && look.preset == i, () {
                _byHand = false;
                change(p.look);
              }),
            choice('Custom', 'Choose everything yourself', custom, () => setState(() => _byHand = true)),
          ]),
          if (custom) CustomPicture(look, onChanged: change),
        ],
        if (first == null || first.adjustable) PicturePreview(file: source, imageId: first?.id, look: look, paid: d.paid),
        if (!d.paid)
          CheckRow(
            'Let visitors download it for free',
            hint: 'They get the picture as shown, never your original. Without this there is no download button and the picture has no link to open or save, but anyone can still take a screenshot.',
            on: d.freeDownload,
            onTap: () => d.set(() => d.freeDownload = !d.freeDownload),
          ),
        if (!d.locked && d.images.any((i) => !i.adjustable))
          Text('A picture here was saved with its watermark before these settings existed, so it stays as it is. Upload it again to change it.', style: context.text(12, colour: c.muted)),
      ]),
    );
  }
}
