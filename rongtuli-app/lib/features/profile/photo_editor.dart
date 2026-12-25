import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/files.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../widgets/files/pick_files.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'photo_painter.dart';
import 'placement.dart';

enum PhotoKind {
  avatar('Adjust photo', 'Photo saved', 1, 800, 'Drag to centre your face, and zoom if you need to.'),
  banner('Adjust banner', 'Banner saved', 3, 2000, 'Drag to choose what shows. Phones and wide screens cut the edges a little.');

  const PhotoKind(this.title, this.saved, this.aspect, this.width, this.hint);
  final String title, saved, hint;
  final double aspect;
  final int width;
}

/// Lets the person choose a photo or banner, place it, and save it. Nothing is sent before Save.
Future<void> changePhoto(BuildContext context, WidgetRef ref, PhotoKind kind, {required Future<void> Function() onSaved}) async {
  final file = (await pickPictures(ref)).firstOrNull;
  if (file == null || !context.mounted) return;
  await showModal<void>(context, title: kind.title, wide: kind == PhotoKind.banner, builder: (_) => _PhotoEditor(kind, file, onSaved));
}

class _PhotoEditor extends ConsumerStatefulWidget {
  const _PhotoEditor(this.kind, this.file, this.onSaved);
  final PhotoKind kind;
  final PickedFile file;
  final Future<void> Function() onSaved;

  @override
  ConsumerState<_PhotoEditor> createState() => _PhotoEditorState();
}

class _PhotoEditorState extends ConsumerState<_PhotoEditor> with Acting {
  ui.Image? _image;
  bool _broken = false;
  Placement _place = const Placement();
  double _spread = 1;

  @override
  void initState() {
    super.initState();
    _open();
  }

  Future<void> _open() async {
    try {
      final buffer = await ui.ImmutableBuffer.fromUint8List(widget.file.bytes);
      // Large enough to zoom into, small enough for a phone's memory.
      final codec = await ui.instantiateImageCodecWithSize(buffer, getTargetSize: (w, h) => math.max(w, h) <= 4000 ? const ui.TargetImageSize() : (w >= h ? const ui.TargetImageSize(width: 4000) : const ui.TargetImageSize(height: 4000)));
      final image = (await codec.getNextFrame()).image;
      codec.dispose();
      mounted ? setState(() => _image = image) : image.dispose();
    } catch (_) {
      if (mounted) setState(() => _broken = true);
    }
  }

  @override
  void dispose() {
    _image?.dispose();
    super.dispose();
  }

  void _move(Placement to) {
    if (_image case final i?) setState(() => _place = to.within(i.width.toDouble(), i.height.toDouble(), widget.kind.aspect));
  }

  KeyEventResult _key(FocusNode _, KeyEvent e) {
    final step = {LogicalKeyboardKey.arrowLeft: (-0.02, 0.0), LogicalKeyboardKey.arrowRight: (0.02, 0.0), LogicalKeyboardKey.arrowUp: (0.0, -0.02), LogicalKeyboardKey.arrowDown: (0.0, 0.02)}[e.logicalKey];
    if (step == null || e is KeyUpEvent) return KeyEventResult.ignored;
    _move(_place.moved(step.$1, step.$2));
    return KeyEventResult.handled;
  }

  Future<void> _save() async {
    final (kind, api) = (widget.kind, ref.read(apiProvider));
    final saved = await act(done: kind.saved, changes: ['artworks'], () async {
      final bytes = await PhotoPainter(_image!, _place, kind.aspect).save(kind.width);
      await api.form<Object?>('/me/${kind.name}', files: [partOf('file', (name: 'photo.png', bytes: bytes))]);
      await widget.onSaved();
    });
    if (saved && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final (c, kind, image) = (context.c, widget.kind, _image);
    if (_broken) {
      return Stacked([
        Text('This photo can’t be opened. Try another one, saved as JPG, PNG or WebP.', style: context.text(14, colour: c.muted)),
        Button('Close', kind: Btn.soft, onTap: () => Navigator.of(context).pop()),
      ]);
    }
    final frame = LayoutBuilder(
      builder: (context, box) => Focus(
        onKeyEvent: _key,
        child: Listener(
          // The wheel zooms here, and must not scroll the dialog as well.
          onPointerSignal: (e) => e is PointerScrollEvent ? GestureBinding.instance.pointerSignalResolver.register(e, (_) => _move(_place.zoomed(_place.zoom * math.exp(-e.scrollDelta.dy / 400)))) : null,
          child: RawGestureDetector(
            gestures: {
              _HoldPhoto: GestureRecognizerFactoryWithHandlers<_HoldPhoto>(_HoldPhoto.new, (g) {
                g
                  ..onStart = ((_) => _spread = 1)
                  ..onUpdate = (d) {
                    _move(_place.moved(d.focalPointDelta.dx / box.maxWidth, d.focalPointDelta.dy / box.maxWidth, d.scale / _spread));
                    _spread = d.scale;
                  };
              }),
            },
            child: MouseRegion(
              cursor: SystemMouseCursors.grab,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: ColoredBox(
                  color: c.surface2,
                  child: image == null
                      ? const Center(child: Loader(small: true))
                      : CustomPaint(size: Size.infinite, painter: PhotoPainter(image, _place, kind.aspect), foregroundPainter: kind == PhotoKind.avatar ? const _Round() : null),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    return Stacked(gap: 0, [
      Center(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: kind == PhotoKind.avatar ? 320 : double.infinity),
          child: Semantics(label: 'Photo position. Drag, or use the arrow keys.', child: AspectRatio(aspectRatio: kind.aspect, child: frame)),
        ),
      ),
      const SizedBox(height: 12),
      Text(kind.hint, textAlign: TextAlign.center, style: context.text(12, colour: c.muted)),
      const SizedBox(height: 8),
      Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 320),
          child: Row(spacing: 12, children: [
            Expanded(child: Slider(label: 'Zoom', min: 1, max: Placement.maxZoom, value: _place.zoom, onChanged: image == null ? null : (v) => _move(_place.zoomed(v)))),
            Button('Rotate', small: true, kind: Btn.soft, icon: const Ico(TIcons.rotate, size: 16), onTap: image == null ? null : () => _move(_place.turned())),
          ]),
        ),
      ),
      ModalActions([
        Button('Cancel', kind: Btn.ghost, onTap: () => Navigator.of(context).pop()),
        Button('Save', busy: busy, onTap: image == null ? null : _save),
      ]),
    ]);
  }
}

/// Takes hold of the photo at the first touch, so the dialog behind it doesn't scroll instead.
class _HoldPhoto extends ScaleGestureRecognizer {
  @override
  void addAllowedPointer(PointerDownEvent event) {
    super.addAllowedPointer(event);
    resolve(GestureDisposition.accepted);
  }
}

/// What stays visible once the photo is shown as a circle.
class _Round extends CustomPainter {
  const _Round();

  @override
  void paint(Canvas canvas, Size size) {
    final box = Offset.zero & size;
    canvas
      ..drawPath(Path.combine(PathOperation.difference, Path()..addRect(box), Path()..addOval(box)), Paint()..color = const Color(0x8C141232))
      ..drawOval(
          box.deflate(1),
          Paint()
            ..color = const Color(0xFFFFFFFF)
            ..style = PaintingStyle.stroke
            ..strokeWidth = 2);
  }

  @override
  bool shouldRepaint(_Round old) => false;
}
