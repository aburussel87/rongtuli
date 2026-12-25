import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';

class AuthHeading extends StatelessWidget {
  const AuthHeading(this.title, this.note, {super.key});
  final String title;
  final String? note;

  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 8, children: [
        Semantics(header: true, child: Text(title, style: context.title(context.isWide ? 34 : 28))),
        if (note != null) Text(note!, style: context.text(15, colour: context.c.muted)),
      ]);
}
