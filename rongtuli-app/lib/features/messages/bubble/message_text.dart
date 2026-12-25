import 'package:flutter/gestures.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/config.dart';
import '../../../core/nav.dart';
import '../../../core/theme/theme.dart';

final _link = RegExp(r'https?://[^\s<]+');

/// The full stop or bracket after a link isn't part of it.
final _trailing = RegExp(r'''[.,;:!?)\]}'"।]+$''');

/// What a message says: links that open, and pasted tables as lists. `end` follows the last word.
class MessageText extends StatefulWidget {
  const MessageText(this.body, {super.key, required this.mine, required this.end});
  final String body;
  final bool mine;
  final Widget end;

  @override
  State<MessageText> createState() => _MessageTextState();
}

class _MessageTextState extends State<MessageText> {
  final _taps = <TapGestureRecognizer>[];

  void _forget() {
    for (final tap in _taps) {
      tap.dispose();
    }
    _taps.clear();
  }

  @override
  void dispose() {
    _forget();
    super.dispose();
  }

  void _open(String url) {
    final uri = Uri.tryParse(url);
    if (uri == null) return;
    // Tulio's own pages open here.
    if (uri.host == Uri.parse(Config.siteUrl).host && uri.path.startsWith('/') && GoRouter.maybeOf(context) != null) {
      context.open(uri.hasQuery ? '${uri.path}?${uri.query}' : uri.path);
    } else {
      openOutside(url);
    }
  }

  List<InlineSpan> _linked(String text) {
    final out = <InlineSpan>[];
    var at = 0;
    for (final m in _link.allMatches(text)) {
      final url = m[0]!.replaceFirst(_trailing, '');
      final tap = TapGestureRecognizer()..onTap = () => _open(url);
      _taps.add(tap);
      out
        ..add(TextSpan(text: text.substring(at, m.start)))
        ..add(TextSpan(text: url, recognizer: tap, style: const TextStyle(decoration: TextDecoration.underline)));
      at = m.start + url.length;
    }
    return out..add(TextSpan(text: text.substring(at)));
  }

  @override
  Widget build(BuildContext context) {
    _forget();
    final style = context.text(14, colour: widget.mine ? Colors.white : context.c.ink, height: 1.6).copyWith(decorationColor: widget.mine ? Colors.white : context.c.ink);
    final end = WidgetSpan(alignment: PlaceholderAlignment.middle, child: Transform.translate(offset: const Offset(0, 4), child: Padding(padding: const EdgeInsets.only(left: 8), child: widget.end)));
    final blocks = splitTables(widget.body);
    if (blocks case [(text: final String text, rows: null)]) return Text.rich(TextSpan(children: [..._linked(text), end]), style: style);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
      for (final (i, b) in blocks.indexed)
        if (b.rows case final rows?) _table(rows, style) else Text.rich(TextSpan(children: [..._linked(b.text!), if (i == blocks.length - 1) end]), style: style),
      if (blocks.last.rows != null) widget.end,
    ]);
  }

  /// A pasted table as a list: the first cell stands out, the rest follow it.
  Widget _table(List<List<String>> rows, TextStyle style) {
    // With three or more rows, the first is the heading row ("Size | Price").
    final head = rows.length >= 3 ? rows.first : null;
    final muted = widget.mine ? Colors.white.withValues(alpha: 0.7) : context.c.muted;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, spacing: 4, children: [
        if (head != null) Text(head.where((c) => c.isNotEmpty).join(' → '), style: context.text(12, weight: 500, colour: muted)),
        for (final row in (head == null ? rows : rows.skip(1)).where((r) => r.any((c) => c.isNotEmpty)))
          Text.rich(TextSpan(style: style, children: [
            TextSpan(text: '•  ', style: TextStyle(color: muted)),
            TextSpan(style: context.text(14, weight: 600, colour: style.color), children: _linked(row.first)),
            ...switch ([for (final (k, c) in row.indexed) if (k > 0 && c.isNotEmpty) (label: head != null && k < head.length ? head[k] : '', cell: c)]) {
              [] => const [],
              [final only] => [TextSpan(text: ' → ', style: TextStyle(color: muted)), ..._linked(only.cell)],
              final cells => [
                  const TextSpan(text: '\n'),
                  for (final (k, c) in cells.indexed)
                    TextSpan(style: context.text(13, colour: muted), children: [if (k > 0) const TextSpan(text: ' · '), if (c.label.isNotEmpty) TextSpan(text: '${c.label}: '), ..._linked(c.cell)]),
                ],
            },
          ])),
      ]),
    );
  }
}

typedef TextBlock = ({String? text, List<List<String>>? rows});

/// A copied table arrives as lines with tabs between the cells. Two or more in a row become a table.
List<TextBlock> splitTables(String body) {
  final out = <TextBlock>[];
  final lines = body.split('\n');
  for (var i = 0; i < lines.length;) {
    var j = i;
    while (j < lines.length && lines[j].contains('\t')) {
      j++;
    }
    if (j - i >= 2) {
      out.add((text: null, rows: [for (final l in lines.sublist(i, j)) [for (final c in l.split('\t')) c.trim()]]));
      i = j;
      continue;
    }
    if (out.isNotEmpty && out.last.text != null) {
      out.last = (text: '${out.last.text}\n${lines[i]}', rows: null);
    } else {
      out.add((text: lines[i], rows: null));
    }
    i++;
  }
  return out;
}
