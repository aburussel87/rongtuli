import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/ui/card.dart';

class SettingsSection extends StatelessWidget {
  const SettingsSection({super.key, required this.title, required this.child});
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => TulioCard(
        padding: EdgeInsets.all(context.isWide ? 24 : 20),
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, spacing: 16, children: [
          Semantics(header: true, child: Text(title, style: context.title(context.isWide ? 22 : 18))),
          child,
        ]),
      );
}
