import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import 'tap.dart';

/// On or off.
class Toggle extends StatelessWidget {
  const Toggle({super.key, required this.on, required this.onChanged, required this.label});
  final bool on;
  final ValueChanged<bool>? onChanged;
  final String label;

  @override
  Widget build(BuildContext context) => Semantics(
        toggled: on,
        child: Tap(
          label: label,
          radius: 99,
          onTap: onChanged == null ? null : () => onChanged!(!on),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 150),
            width: 44,
            height: 24,
            padding: const EdgeInsets.all(2),
            alignment: on ? Alignment.centerRight : Alignment.centerLeft,
            decoration: BoxDecoration(color: on ? context.c.main : context.c.line, borderRadius: BorderRadius.circular(99)),
            child: Container(width: 20, height: 20, decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle, boxShadow: [BoxShadow(color: Color(0x33000000), blurRadius: 3, offset: Offset(0, 1))])),
          ),
        ),
      );
}
