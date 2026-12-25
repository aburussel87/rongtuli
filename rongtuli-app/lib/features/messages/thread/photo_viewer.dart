import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/theme/screen.dart';
import '../../../core/theme/theme.dart';
import '../../../widgets/icons.dart';
import '../../../widgets/ui/ui.dart';
import '../data/models.dart';
import '../save_file.dart';
import '../widgets.dart';

typedef ViewerPhoto = ({Attachment photo, String? caption, String? messageId});

/// Photos on the whole screen: swipe, arrow keys or the side buttons move between them, pinch looks closer.
/// Gives back the message to show in the chat, if that was asked for.
Future<String?> showPhotos(BuildContext context, String chat, List<ViewerPhoto> photos, int index) => showGeneralDialog<String>(
      context: context,
      barrierColor: const Color(0xF20B0A12),
      transitionDuration: const Duration(milliseconds: 200),
      transitionBuilder: (_, animation, _, child) => FadeTransition(opacity: animation, child: child),
      pageBuilder: (_, _, _) => _Viewer(chat, photos, index),
    );

class _Viewer extends ConsumerStatefulWidget {
  const _Viewer(this.chat, this.photos, this.index);
  final String chat;
  final List<ViewerPhoto> photos;
  final int index;

  @override
  ConsumerState<_Viewer> createState() => _ViewerState();
}

class _ViewerState extends ConsumerState<_Viewer> {
  late final _pages = PageController(initialPage: widget.index);
  late int _at = widget.index;

  /// Looking closer: a finger then moves the picture, not to the next one.
  bool _closer = false;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  void _move(int by) {
    final to = _at + by;
    if (to >= 0 && to < widget.photos.length) _pages.animateToPage(to, duration: const Duration(milliseconds: 220), curve: Curves.easeOut);
  }

  @override
  Widget build(BuildContext context) {
    final photos = widget.photos;
    final now = photos[_at];
    Widget button(String label, TulioIcon icon, VoidCallback onTap) => IconTap(label: label, pad: 10, onTap: onTap, child: Ico(icon, colour: Colors.white));
    Widget side(String label, TulioIcon icon, int by) => Tap(
          label: label,
          onTap: () => _move(by),
          child: Container(width: 44, height: 44, alignment: Alignment.center, decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white.withValues(alpha: 0.1)), child: Ico(icon, size: 24, colour: Colors.white)),
        );
    return CallbackShortcuts(
      bindings: {
        const SingleActivator(LogicalKeyboardKey.arrowRight): () => _move(1),
        const SingleActivator(LogicalKeyboardKey.arrowLeft): () => _move(-1),
        const SingleActivator(LogicalKeyboardKey.escape): () => Navigator.of(context).pop(),
      },
      child: Focus(
        autofocus: true,
        child: Material(
          type: MaterialType.transparency,
          child: Column(children: [
            Padding(
              padding: EdgeInsets.fromLTRB(16, 12 + MediaQuery.paddingOf(context).top, 8, 12),
              child: Row(children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    if (now.caption != null) Text(now.caption!, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, colour: Colors.white)),
                    if (photos.length > 1) Text('${_at + 1} / ${photos.length}', style: context.text(12, colour: Colors.white60)),
                  ]),
                ),
                if (now.messageId != null) button('Show in chat', TIcons.bubble, () => Navigator.of(context).pop(now.messageId)),
                // One still being sent isn't on the server yet.
                if (now.photo.id.length == 36) button('Download', TIcons.download, () => saveAttachment(ref, widget.chat, now.photo)),
                button('Close', TIcons.close, () => Navigator.of(context).pop()),
              ]),
            ),
            Expanded(
              child: Stack(alignment: Alignment.center, children: [
                PageView.builder(
                  controller: _pages,
                  physics: _closer ? const NeverScrollableScrollPhysics() : null,
                  onPageChanged: (i) => setState(() {
                    _at = i;
                    _closer = false;
                  }),
                  itemCount: photos.length,
                  itemBuilder: (_, i) => _Zoom(onCloser: (on) => on != _closer ? setState(() => _closer = on) : null, child: ChatPhoto(widget.chat, photos[i].photo, fit: BoxFit.contain, full: true)),
                ),
                if (context.isWide && _at > 0) Positioned(left: 12, child: side('Previous photo', TIcons.chevronLeft, -1)),
                if (context.isWide && _at < photos.length - 1) Positioned(right: 12, child: side('Next photo', TIcons.chevronRight, 1)),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}

class _Zoom extends StatefulWidget {
  const _Zoom({required this.onCloser, required this.child});
  final ValueChanged<bool> onCloser;
  final Widget child;

  @override
  State<_Zoom> createState() => _ZoomState();
}

class _ZoomState extends State<_Zoom> {
  final _view = TransformationController();

  @override
  void dispose() {
    _view.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => InteractiveViewer(
        transformationController: _view,
        maxScale: 5,
        onInteractionEnd: (_) => widget.onCloser(_view.value.getMaxScaleOnAxis() > 1.01),
        child: Padding(padding: const EdgeInsets.all(16), child: SizedBox.expand(child: widget.child)),
      );
}
