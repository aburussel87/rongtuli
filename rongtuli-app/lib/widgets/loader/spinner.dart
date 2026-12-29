import 'package:flutter/widgets.dart';

import 'ring.dart';

/// The small one, inside buttons and lines of text, in the text's own colour.
class Spinner extends StatelessWidget {
  const Spinner({super.key, this.size = 16, this.colour});
  final double size;
  final Color? colour;

  @override
  Widget build(BuildContext context) => Semantics(label: 'Loading', child: Ring(size: size, colour: colour ?? DefaultTextStyle.of(context).style.color!));
}
