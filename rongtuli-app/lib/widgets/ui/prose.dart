import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../core/theme/theme.dart';

/// Words with links and bold in them: "Read the [Terms](/legal/terms)", "**Free** for you", and "==[a place]==" for
/// what is still to be decided.
class Prose extends StatefulWidget {
  const Prose(this.text, {super.key, this.size = 14, this.colour, this.align, this.height, this.linkColour});
  final String text;
  final double size;
  final Color? colour, linkColour;
  final TextAlign? align;
  final double? height;

  @override
  State<Prose> createState() => _ProseState();
}

class _ProseState extends State<Prose> {
  static final _marks = RegExp(r'\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|==([^=]+)==');
  final _taps = <TapGestureRecognizer>[];

  void _clear() {
    for (final tap in _taps) {
      tap.dispose();
    }
    _taps.clear();
  }

  @override
  void dispose() {
    _clear();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    _clear();
    final c = context.c;
    final text = widget.text;
    final spans = <InlineSpan>[];
    var at = 0;
    for (final m in _marks.allMatches(text)) {
      if (m.start > at) spans.add(TextSpan(text: text.substring(at, m.start)));
      if (m[2] case final to?) {
        final tap = TapGestureRecognizer()..onTap = () => to.startsWith('/') ? context.open(to) : openOutside(to);
        _taps.add(tap);
        spans.add(TextSpan(text: m[1], recognizer: tap, mouseCursor: SystemMouseCursors.click, style: TextStyle(color: widget.linkColour ?? c.primaryText, fontVariations: const [FontVariation('wght', 600)], fontWeight: FontWeight.w600)));
      } else if (m[4] != null) {
        spans.add(TextSpan(text: m[4], style: TextStyle(color: c.warnText, backgroundColor: c.warnSoft)));
      } else {
        spans.add(TextSpan(text: m[3], style: const TextStyle(fontVariations: [FontVariation('wght', 700)], fontWeight: FontWeight.w700)));
      }
      at = m.end;
    }
    if (at < text.length) spans.add(TextSpan(text: text.substring(at)));
    return Text.rich(TextSpan(children: spans), textAlign: widget.align, style: context.text(widget.size, colour: widget.colour, height: widget.height));
  }
}
