import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/look.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';

/// Colours of a custom look. Every change shows everywhere straight away.
class PaletteEditor extends StatelessWidget {
  const PaletteEditor({super.key, required this.look, required this.onChanged});
  final Look look;
  final ValueChanged<Look> onChanged;

  bool _same(Palette p) => p.main == look.palette.main && listEquals(p.paints, look.palette.paints) && mapEquals(p.sections, look.palette.sections);

  void _set({Color? main, List<Color>? paints, Map<Section, Color>? sections}) {
    final p = look.palette;
    onChanged(look.copyWith(palette: Palette(main: main ?? p.main, paints: paints ?? p.paints, sections: sections ?? p.sections)));
  }

  @override
  Widget build(BuildContext context) {
    final (c, p) = (context.c, look.palette);
    Widget title(String text) => Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(text, style: context.text(14, weight: 700)));
    final background = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      title('Background'),
      Wrap(spacing: 8, children: [
        FilterChoice('Light', on: !look.baseDark, onTap: () => onChanged(look.copyWith(baseDark: false))),
        FilterChoice('Dark', on: look.baseDark, onTap: () => onChanged(look.copyWith(baseDark: true))),
      ]),
    ]);
    final main = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [title('Main colour'), _Well('Buttons and links', p.main, (v) => _set(main: v))]);
    return Container(
      margin: const EdgeInsets.only(top: 20),
      padding: EdgeInsets.all(context.isWide ? 20 : 16),
      decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 24, children: [
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          title('Start from'),
          Wrap(spacing: 8, runSpacing: 8, children: [
            for (final MapEntry(key: name, value: palette) in palettes.entries)
              FilterChoice(
                name,
                on: _same(palette),
                lead: Container(width: 32, height: 20, decoration: BoxDecoration(gradient: LinearGradient(colors: palette.paints), borderRadius: BorderRadius.circular(99))),
                onTap: () => onChanged(look.copyWith(palette: palette)),
              ),
          ]),
        ]),
        if (context.isWide) Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Expanded(child: background), Expanded(child: main)]) else ...[background, main],
        Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Text('Gradient', style: context.text(14, weight: 700)),
          Text('Covers, moving paint, the background glow and buttons under the mouse.', style: context.text(12, colour: c.muted)),
          Container(height: 40, margin: const EdgeInsets.symmetric(vertical: 12), decoration: BoxDecoration(gradient: LinearGradient(colors: p.paints), borderRadius: BorderRadius.circular(12))),
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            for (final (i, paint) in p.paints.indexed) _Well('Gradient colour ${i + 1}', paint, (v) => _set(paints: [...p.paints]..[i] = v), named: false),
          ]),
        ]),
        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          title('Sections'),
          LayoutBuilder(builder: (context, box) {
            final width = (box.maxWidth - 1) / (context.isWide ? 3 : 2);
            return Wrap(runSpacing: 12, children: [
              for (final s in Section.values) SizedBox(width: width, child: _Well(s.label, p.sections[s]!, (v) => _set(sections: {...p.sections, s: v}))),
            ]);
          }),
        ]),
        Container(
          padding: const EdgeInsets.only(top: 16),
          decoration: BoxDecoration(border: Border(top: BorderSide(color: c.line))),
          child: Wrap(alignment: WrapAlignment.spaceBetween, crossAxisAlignment: WrapCrossAlignment.center, spacing: 12, runSpacing: 12, children: [
            Text('Very pale colours are darkened a little where white text sits on them, so it stays readable.', style: context.text(12, colour: c.muted)),
            Button('Reset colours', kind: Btn.soft, small: true, onTap: () => onChanged(look.copyWith(palette: palettes['Tulio'], baseDark: false))),
          ]),
        ),
      ]),
    );
  }
}

/// A colour to press and change.
class _Well extends StatelessWidget {
  const _Well(this.label, this.value, this.onChanged, {this.named = true});
  final String label;
  final Color value;
  final ValueChanged<Color> onChanged;
  final bool named;

  @override
  Widget build(BuildContext context) => Tap(
        label: label,
        onTap: () => pickColour(context, title: label, value: value, onChanged: onChanged),
        child: Row(mainAxisSize: MainAxisSize.min, spacing: 10, children: [
          Container(width: 36, height: 36, decoration: BoxDecoration(color: value, borderRadius: BorderRadius.circular(12), border: Border.all(color: context.c.surface, width: 2), boxShadow: context.c.softShadow)),
          if (named) Flexible(child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14))),
        ]),
      );
}
