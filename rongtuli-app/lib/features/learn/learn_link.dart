import 'package:material_ui/material_ui.dart';

import '../../core/nav.dart';
import '../../widgets/ui/ui.dart';

/// To the page that explains `delivery`, the transfer (`ownership`) of a digital original, or `jobs`.
class LearnLink extends StatelessWidget {
  const LearnLink(this.about, {super.key, this.text = 'Learn more'});
  final String about, text;

  @override
  Widget build(BuildContext context) => TextLink(text, size: 14, weight: 600, onTap: () => context.open('/learn/$about'));
}
