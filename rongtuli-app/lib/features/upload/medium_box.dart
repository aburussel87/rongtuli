import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';

const _mediums = ['Gouache', 'Watercolour', 'Oil', 'Acrylic', 'Ink', 'Pencil', 'Charcoal', 'Risograph', 'Screen print', 'Linocut', 'Digital', 'Pixel art', 'Mixed media', 'Collage', 'Ceramic'];

/// What it is made with, with suggestions while typing.
class MediumBox extends StatefulWidget {
  const MediumBox(this.text, {super.key});
  final TextEditingController text;

  @override
  State<MediumBox> createState() => _MediumBoxState();
}

class _MediumBoxState extends State<MediumBox> {
  final _focus = FocusNode();

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, box) => RawAutocomplete<String>(
          textEditingController: widget.text,
          focusNode: _focus,
          optionsBuilder: (typed) {
            final start = typed.text.trim().toLowerCase();
            return start.isEmpty ? const [] : _mediums.where((m) => m.toLowerCase().startsWith(start) && m != typed.text);
          },
          fieldViewBuilder: (context, text, focus, _) => TextBox(controller: text, focus: focus, maxLength: 60, hint: 'Gouache on panel', capitals: TextCapitalization.sentences),
          optionsViewBuilder: (context, choose, options) => Align(
            alignment: Alignment.topLeft,
            child: Container(
              width: box.maxWidth,
              margin: const EdgeInsets.only(top: 4),
              padding: const EdgeInsets.symmetric(vertical: 6),
              decoration: BoxDecoration(color: context.c.surface, borderRadius: BorderRadius.circular(16), boxShadow: context.c.popShadow(), border: Border.all(color: context.c.line)),
              child: Stacked(gap: 0, [
                for (final option in options)
                  Tap(onTap: () => choose(option), child: Padding(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10), child: Text(option, style: context.text(14)))),
              ]),
            ),
          ),
        ),
      );
}
