import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/colour.dart';
import 'field.dart';
import 'modal.dart';

/// Pick a colour with three sliders or its code. Every change is given straight away.
Future<void> pickColour(BuildContext context, {required String title, required Color value, required ValueChanged<Color> onChanged}) =>
    showModal<void>(context, title: title, builder: (_) => _Picker(value, onChanged));

class _Picker extends StatefulWidget {
  const _Picker(this.value, this.onChanged);
  final Color value;
  final ValueChanged<Color> onChanged;

  @override
  State<_Picker> createState() => _PickerState();
}

class _PickerState extends State<_Picker> {
  late HSVColor _colour = HSVColor.fromColor(widget.value);
  late final _code = TextEditingController(text: toHex(widget.value));

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  void _slide(HSVColor colour) {
    setState(() => _colour = colour);
    _code.text = toHex(colour.toColor());
    widget.onChanged(colour.toColor());
  }

  void _type(String code) {
    if (!isHex(code)) return;
    setState(() => _colour = HSVColor.fromColor(fromHex(code)));
    widget.onChanged(fromHex(code));
  }

  @override
  Widget build(BuildContext context) {
    final h = _colour;
    return Column(spacing: 16, children: [
      Container(height: 64, decoration: BoxDecoration(color: h.toColor(), borderRadius: BorderRadius.circular(16))),
      _track('Colour', h.hue, 360, [for (var i = 0; i <= 6; i++) HSVColor.fromAHSV(1, (i * 60) % 360, 1, 1).toColor()], (v) => _slide(h.withHue(v % 360))),
      _track('Strength', h.saturation, 1, [h.withSaturation(0).toColor(), h.withSaturation(1).toColor()], (v) => _slide(h.withSaturation(v))),
      _track('Brightness', h.value, 1, [Colors.black, h.withValue(1).toColor()], (v) => _slide(h.withValue(v))),
      Field(label: 'Colour code', child: TextBox(controller: _code, maxLength: 7, format: [FilteringTextInputFormatter.allow(RegExp('[#0-9a-fA-F]'))], onChanged: _type)),
    ]);
  }

  Widget _track(String label, double value, double max, List<Color> colours, ValueChanged<double> onChanged) => Stack(alignment: Alignment.center, children: [
        Container(height: 14, margin: const EdgeInsets.symmetric(horizontal: 12), decoration: BoxDecoration(gradient: LinearGradient(colors: colours), borderRadius: BorderRadius.circular(99))),
        SliderTheme(
          data: SliderTheme.of(context).copyWith(activeTrackColor: Colors.transparent, inactiveTrackColor: Colors.transparent, thumbColor: Colors.white, overlayColor: Colors.white24),
          child: Semantics(label: label, child: Slider(value: value.clamp(0, max), max: max, onChanged: onChanged)),
        ),
      ]);
}
