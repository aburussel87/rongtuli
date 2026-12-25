import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';

part 'icons.g.dart';

/// One of the website's line icons.
class TulioIcon {
  const TulioIcon(this.shapes);
  final String shapes;
}

/// Draws an icon in the colour of the text around it, unless told otherwise.
class Ico extends StatelessWidget {
  const Ico(this.icon, {super.key, this.size = 20, this.colour, this.filled = false, this.stroke = 1.8});

  final TulioIcon icon;
  final double size;
  final Color? colour;
  final bool filled;
  final double stroke;

  @override
  Widget build(BuildContext context) => SvgPicture.string(
        '<svg viewBox="0 0 24 24" fill="${filled ? '#000' : 'none'}" stroke="#000" stroke-width="$stroke" stroke-linecap="round" stroke-linejoin="round">${icon.shapes}</svg>',
        width: size,
        height: size,
        excludeFromSemantics: true,
        colorFilter: ColorFilter.mode(colour ?? IconTheme.of(context).color ?? DefaultTextStyle.of(context).style.color!, BlendMode.srcIn),
      );
}
