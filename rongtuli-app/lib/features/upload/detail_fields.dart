import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/theme/screen.dart';
import '../../widgets/ui/ui.dart';
import 'draft.dart';
import 'medium_box.dart';

/// What the artwork is.
class DetailFields extends StatelessWidget {
  const DetailFields(this.d, {super.key});
  final ArtworkDraft d;

  @override
  Widget build(BuildContext context) => Stacked([
        Field(label: 'Title', child: TextBox(controller: d.title, maxLength: 120, hint: 'Dusk Over the Salt Flats', capitals: TextCapitalization.sentences)),
        Field(label: 'Description', child: TextBox(controller: d.description, lines: 4, maxLines: 10, maxLength: 2000, hint: 'What went into it?', capitals: TextCapitalization.sentences)),
        Grid(columns: context.isWide ? 2 : 1, children: [
          Field(label: 'Medium', child: MediumBox(d.medium)),
          Field(label: 'Size', child: TextBox(controller: d.size, maxLength: 60, hint: '40 × 30 cm')),
          Field(label: 'Category', child: Select<String>(label: 'Category', value: d.category, options: categoryLabel, onChanged: (v) => d.set(() => d.category = v))),
          Field(label: 'Year', child: TextBox(controller: d.year, maxLength: 4, keyboard: TextInputType.number, format: [FilteringTextInputFormatter.digitsOnly])),
        ]),
        Field(label: 'Tags', hint: 'Separate with commas. Up to 12.', child: TextBox(controller: d.tags, hint: 'landscape, dusk, gouache')),
        Field(
          label: 'How was it made?',
          child: Select<bool>(label: 'How was it made?', value: d.byHand, options: const {true: 'Made by hand', false: 'Made digitally, by me'}, onChanged: (v) => d.set(() => d.byHand = v)),
        ),
        CheckRow(
          'I confirm I made this work myself',
          hint: 'It is not AI-generated, and I can share process files if asked. [AI policy](/legal/ai)',
          on: d.confirmed,
          onTap: () => d.set(() => d.confirmed = !d.confirmed),
        ),
      ]);
}
