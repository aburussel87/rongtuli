import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../icons.dart';
import 'button.dart';

/// A dialog: a sheet from the bottom on phones, a box in the middle on wider screens. `page`: room for a whole page.
Future<T?> showModal<T>(BuildContext context, {required String title, required WidgetBuilder builder, bool wide = false, bool page = false}) => showGeneralDialog<T>(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Close',
      barrierColor: Colors.black.withValues(alpha: 0.5),
      transitionDuration: const Duration(milliseconds: 220),
      transitionBuilder: (context, animation, _, child) {
        final curve = CurvedAnimation(parent: animation, curve: Curves.easeOutCubic, reverseCurve: Curves.easeInCubic);
        return context.isWide
            ? FadeTransition(opacity: curve, child: SlideTransition(position: Tween(begin: const Offset(0, 0.02), end: Offset.zero).animate(curve), child: child))
            : SlideTransition(position: Tween(begin: const Offset(0, 1), end: Offset.zero).animate(curve), child: child);
      },
      pageBuilder: (context, _, _) {
        final c = context.c;
        final media = MediaQuery.of(context);
        final centre = context.isWide;
        final pad = centre ? 24.0 : 20.0;
        return Padding(
          // Stays above the keyboard.
          padding: EdgeInsets.only(bottom: media.viewInsets.bottom, left: centre ? 24 : 0, right: centre ? 24 : 0),
          child: Align(
            alignment: centre ? Alignment.center : Alignment.bottomCenter,
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: centre ? (page ? 1152 : wide ? 672 : 448) : double.infinity, maxHeight: (media.size.height - media.viewInsets.bottom) * 0.92),
              child: Material(
                color: c.surface,
                clipBehavior: Clip.antiAlias,
                borderRadius: centre ? BorderRadius.circular(cardRadius) : const BorderRadius.vertical(top: Radius.circular(cardRadius)),
                child: SingleChildScrollView(
                  padding: EdgeInsets.fromLTRB(pad, pad, pad, math.max(pad, centre ? 0 : media.padding.bottom + 12)),
                  child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Expanded(child: Text(title, style: context.title(centre ? 22 : 18))),
                      IconTap(label: 'Close', onTap: () => Navigator.of(context).maybePop(), pad: 4, child: Ico(TIcons.close, colour: c.muted)),
                    ]),
                    const SizedBox(height: 16),
                    Builder(builder: builder),
                  ]),
                ),
              ),
            ),
          ),
        );
      },
    );

/// The buttons at the end of a dialog.
class ModalActions extends StatelessWidget {
  const ModalActions(this.children, {super.key});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Padding(padding: const EdgeInsets.only(top: 20), child: Wrap(alignment: WrapAlignment.end, spacing: 8, runSpacing: 8, children: children));
}
