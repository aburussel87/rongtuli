import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/files.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../widgets/picture/private_picture.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/picture_look.dart';
import 'preview/visitor_picture.dart';

/// The picture exactly as the server would make it for visitors, a moment after the last change. Of one
/// just chosen (`file`) or one already on Tulio (`imageId`).
class PicturePreview extends ConsumerStatefulWidget {
  const PicturePreview({super.key, required this.file, required this.imageId, required this.look, required this.paid});
  final PickedFile? file;
  final String? imageId;
  final PictureLook look;
  final bool paid;

  @override
  ConsumerState<PicturePreview> createState() => _PicturePreviewState();
}

class _PicturePreviewState extends ConsumerState<PicturePreview> {
  Timer? _wait;
  MadePicture? _made;
  bool _busy = false;
  String? _error;

  /// Goes up with every change, so a late answer to an older one is left out.
  int _turn = 0;

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void didUpdateWidget(PicturePreview old) {
    super.didUpdateWidget(old);
    final other = !identical(old.file?.bytes, widget.file?.bytes) || old.imageId != widget.imageId;
    if (other || old.look != widget.look || old.paid != widget.paid) _start(other: other);
  }

  @override
  void dispose() {
    _wait?.cancel();
    super.dispose();
  }

  void _start({bool other = false}) {
    _wait?.cancel();
    _turn++;
    _error = null;
    final none = widget.file == null && widget.imageId == null;
    // Another picture: the old one's preview would mislead.
    if (none || other) _made = null;
    _busy = !none && widget.look.validSize;
    if (_busy) _wait = Timer(const Duration(milliseconds: 400), _make);
  }

  Future<void> _make() async {
    final (turn, look, file, api) = (_turn, widget.look, widget.file, ref.read(apiProvider));
    try {
      final made = await visitorPicture(api, look, paid: widget.paid, file: file, imageId: widget.imageId);
      if (mounted && turn == _turn) {
        setState(() {
          _made = made;
          _busy = false;
        });
      }
    } catch (e) {
      if (mounted && turn == _turn) {
        setState(() {
          _error = '$e';
          _busy = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final (c, made) = (context.c, _made);
    if (widget.file == null && widget.imageId == null) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(12)),
        child: Text('Add a picture to see exactly what visitors will see.', style: context.text(14, colour: c.muted)),
      );
    }
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16)),
      child: Stacked(gap: 8, [
        Tap(
          label: 'See it larger',
          onTap: made == null ? null : () => showPicture(context, ReadyPicture(MemoryImage(made.bytes), fit: BoxFit.contain)),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 160, maxHeight: 320),
            child: Center(
              child: made == null
                  ? (_busy ? const Loader(small: true, label: 'Making the preview') : Text('No preview', style: context.text(14, colour: c.muted)))
                  : AnimatedOpacity(
                      opacity: _busy ? 0.5 : 1,
                      duration: const Duration(milliseconds: 150),
                      child: ClipRRect(borderRadius: BorderRadius.circular(12), child: Image.memory(made.bytes, fit: BoxFit.contain, gaplessPlayback: true, semanticLabel: 'What visitors will see')),
                    ),
            ),
          ),
        ),
        Semantics(
          liveRegion: true,
          child: Text(
            _error ?? (_busy ? (made == null ? 'Making the preview…' : 'Updating…') : (made == null ? '' : 'What visitors get: ${made.width} × ${made.height} px · ${fileSize(made.bytes.length)}. Tap to see it larger.')),
            textAlign: TextAlign.center,
            style: context.text(12, colour: _error == null ? c.muted : c.badText),
          ),
        ),
      ]),
    );
  }
}
