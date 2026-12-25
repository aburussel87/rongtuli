import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/look.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'palette_editor.dart';
import 'settings_section.dart';

const _modes = {LookMode.light: 'Light', LookMode.dark: 'Dark', LookMode.custom: 'Custom'};

class AppearanceSection extends ConsumerWidget {
  const AppearanceSection({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final look = ref.watch(lookProvider);
    void set(Look next) => ref.read(lookProvider.notifier).change(next);
    return SettingsSection(
      title: 'Appearance',
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 576),
          child: Row(spacing: context.isWide ? 16 : 10, children: [
            for (final MapEntry(key: mode, value: label) in _modes.entries) Expanded(child: _mode(context, look, mode, label, () => set(look.copyWith(mode: mode)))),
          ]),
        ),
        if (look.mode == LookMode.custom) PaletteEditor(look: look, onChanged: set),
        const SizedBox(height: 24),
        Text('Font', style: context.text(14, weight: 700)),
        const SizedBox(height: 8),
        Wrap(spacing: 8, runSpacing: 8, children: [
          for (final font in LookFont.values) FilterChoice(font.label, on: look.font == font, family: font.family, onTap: () => set(look.copyWith(font: font))),
        ]),
        const SizedBox(height: 16),
        Text('Saved on this device only. Other people see Tulio in their own look.', style: context.text(12, colour: context.c.muted)),
      ]),
    );
  }

  Widget _mode(BuildContext context, Look look, LookMode mode, String label, VoidCallback onTap) {
    final c = context.c;
    final on = look.mode == mode;
    final shown = mode == LookMode.custom ? look.copyWith(mode: mode) : Look.standard().copyWith(mode: mode);
    return Tap(
      selected: on,
      shrink: 0.98,
      radius: 16,
      onTap: onTap,
      builder: (context, hover, child) => AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.all(6),
        decoration: BoxDecoration(
          color: on ? c.surface : null,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: on ? c.main : (hover ? c.muted.withValues(alpha: 0.5) : c.line), width: 2),
        ),
        child: child,
      ),
      child: Column(children: [
        _Preview(TulioColours.of(shown)),
        Padding(
          padding: const EdgeInsets.fromLTRB(6, 6, 6, 4),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Flexible(child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(14, weight: 600))),
            Opacity(opacity: on ? 1 : 0, child: Ico(TIcons.check, size: 16, colour: c.primaryText)),
          ]),
        ),
      ]),
    );
  }
}

/// A tiny picture of Tulio in one look.
class _Preview extends StatelessWidget {
  const _Preview(this.c);
  final TulioColours c;

  @override
  Widget build(BuildContext context) {
    Widget bar(Color colour, double height) => Container(height: height, decoration: BoxDecoration(color: colour, borderRadius: BorderRadius.circular(3)));
    BoxDecoration box() => BoxDecoration(color: c.raised == c.page ? c.surface : c.raised, borderRadius: BorderRadius.circular(6));
    return Container(
      height: 80,
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(color: c.page, borderRadius: BorderRadius.circular(12)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 6, children: [
        Expanded(child: Container(padding: const EdgeInsets.all(4), decoration: box(), child: Column(spacing: 4, children: [bar(c.main, 8), bar(c.line, 6), bar(c.line, 6)]))),
        Expanded(
          flex: 3,
          child: Container(
            padding: const EdgeInsets.all(4),
            decoration: box(),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 4, children: [
              Expanded(child: DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(colors: c.paints), borderRadius: BorderRadius.circular(3)), child: const SizedBox.expand())),
              FractionallySizedBox(widthFactor: 2 / 3, child: bar(c.line, 6)),
            ]),
          ),
        ),
      ]),
    );
  }
}
