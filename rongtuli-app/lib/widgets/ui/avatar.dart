import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/theme/colour.dart';
import '../../core/theme/theme.dart';
import '../picture/picture.dart';

const _colours = [0xFF5146D9, 0xFF13705F, 0xFFD2551F, 0xFF1F3A55, 0xFFA3214A, 0xFF7B5A12, 0xFF6A3FB3, 0xFF1F6F97];

class Avatar extends StatelessWidget {
  const Avatar({super.key, required this.name, this.username, this.url, this.size = 40, this.ring = false});
  final String name;
  final String? username, url;
  final double size;
  final bool ring;

  @override
  Widget build(BuildContext context) {
    // The same sum as on the website, so everyone keeps their colour.
    final hash = (username ?? name).codeUnits.fold<int>(0, (h, unit) => (h * 31 + unit) & 0xFFFFFFFF);
    final colour = Color(_colours[hash % _colours.length]);
    final letters = DecoratedBox(
      decoration: BoxDecoration(shape: BoxShape.circle, gradient: RadialGradient(center: const Alignment(-0.4, -0.5), radius: 0.9, colors: [Color.lerp(Colors.white, colour, 0.8)!, colour])),
      child: Center(child: Text(initials(name), style: context.text(math.max(11, size * 0.36), weight: 700, colour: Colors.white, height: 1))),
    );
    final photo = SizedBox.square(dimension: size, child: url == null ? letters : ClipOval(child: Picture(url!, fallback: letters)));
    if (!ring) return ExcludeSemantics(child: photo);
    return ExcludeSemantics(
      child: Container(
        padding: const EdgeInsets.all(2),
        decoration: BoxDecoration(shape: BoxShape.circle, color: mix(context.c.main, context.c.surface, 0.7)),
        child: photo,
      ),
    );
  }
}
