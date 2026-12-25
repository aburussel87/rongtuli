import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/picture_look.dart';
import 'choice_row.dart';

/// Every picture setting by hand.
class CustomPicture extends StatefulWidget {
  const CustomPicture(this.look, {super.key, required this.onChanged});
  final PictureLook look;
  final ValueChanged<PictureLook> onChanged;

  @override
  State<CustomPicture> createState() => _CustomPictureState();
}

class _CustomPictureState extends State<CustomPicture> {
  late final _size = TextEditingController(text: '${widget.look.size}');

  @override
  void didUpdateWidget(CustomPicture old) {
    super.didUpdateWidget(old);
    // Moved with the slider, not typed.
    if ((int.tryParse(_size.text) ?? 0) != widget.look.size) _size.text = '${widget.look.size}';
  }

  @override
  void dispose() {
    _size.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final (look, change) = (widget.look, widget.onChanged);
    const min = PictureLook.minSize, max = PictureLook.maxSize;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(16), border: Border.all(color: context.c.line)),
      child: Stacked([
        Field(
          group: true,
          label: 'Size, longest side in pixels',
          hint: look.validSize ? 'A copy would print sharply up to about ${(look.size / 200 * 2.54).round()} cm. Smaller protects better.' : 'Choose $min to $max.',
          child: Row(spacing: 12, children: [
            Expanded(child: Slider(label: 'Size', min: min.toDouble(), max: max.toDouble(), divisions: (max - min) ~/ 50, value: look.size.clamp(min, max).toDouble(), onChanged: (v) => change(look.copyWith(size: v.round())))),
            SizedBox(
              width: 88,
              child: TextBox(controller: _size, label: 'Size in pixels', maxLength: 4, keyboard: TextInputType.number, format: [FilteringTextInputFormatter.digitsOnly], onChanged: (v) => change(look.copyWith(size: int.tryParse(v) ?? 0))),
            ),
          ]),
        ),
        Field(
          label: 'Quality: ${look.quality} of 100',
          hint: 'Lower makes a smaller file with less detail, which is worth less to someone copying it.',
          child: Slider(
            label: 'Quality',
            min: PictureLook.minQuality.toDouble(),
            max: PictureLook.maxQuality.toDouble(),
            divisions: PictureLook.maxQuality - PictureLook.minQuality,
            value: look.quality.toDouble(),
            onChanged: (v) => change(look.copyWith(quality: v.round())),
          ),
        ),
        ChoiceRow('Watermark', options: {for (final m in Mark.values) m: m.label}, value: look.mark, hint: look.mark.hint, onChanged: (v) => change(look.copyWith(mark: v))),
        if (look.mark != Mark.none) ChoiceRow('How strong it looks', options: markStrengths, value: look.strength, onChanged: (v) => change(look.copyWith(strength: v))),
        if (look.mark == Mark.signature) ChoiceRow('Corner', options: markCorners, value: look.corner, onChanged: (v) => change(look.copyWith(corner: v))),
      ]),
    );
  }
}
