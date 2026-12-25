import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/theme.dart';

/// A form's text box: the website's `.field`, or with `outlined` the ones on the sign-in pages.
class TextBox extends StatelessWidget {
  const TextBox({super.key, this.controller, this.hint, this.label, this.onChanged, this.onSubmitted, this.lead, this.tail, this.lines = 1, this.maxLines, this.maxLength, this.keyboard, this.action, this.focus, this.autofocus = false, this.outlined = false, this.autofill, this.format, this.height, this.size, this.enabled = true, this.capitals = TextCapitalization.none});

  final TextEditingController? controller;
  final String? hint;

  /// For screen readers, when no [Field] names it.
  final String? label;
  final ValueChanged<String>? onChanged, onSubmitted;
  final Widget? lead, tail;
  final int lines;
  final int? maxLines, maxLength;
  final TextInputType? keyboard;
  final TextInputAction? action;
  final FocusNode? focus;
  final bool autofocus, outlined, enabled;
  final Iterable<String>? autofill;
  final List<TextInputFormatter>? format;
  final double? height;

  /// Of the text.
  final double? size;
  final TextCapitalization capitals;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    OutlineInputBorder border(Color colour, double width) => OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide(color: colour, width: width));
    final idle = border(outlined ? c.line : c.ink.withValues(alpha: 0.07), 1);
    final tall = height ?? (outlined ? 48 : 44);
    final size = isTouch ? 16.0 : (this.size ?? 15.0);
    return Semantics(
      label: label,
      child: TextField(
        controller: controller,
        focusNode: focus,
        autofocus: autofocus,
        enabled: enabled,
        onChanged: onChanged,
        onSubmitted: onSubmitted,
        minLines: lines,
        maxLines: maxLines ?? lines,
        maxLength: maxLength,
        keyboardType: keyboard,
        textInputAction: action,
        autofillHints: autofill,
        inputFormatters: format,
        textCapitalization: capitals,
        style: context.text(size),
        decoration: InputDecoration(
          hintText: hint,
          hintStyle: context.text(size, colour: c.muted.withValues(alpha: 0.8)),
          counterText: '',
          isDense: true,
          filled: true,
          fillColor: outlined ? c.surface : c.surface2,
          hoverColor: Colors.transparent,
          prefixIcon: lead,
          suffixIcon: tail,
          prefixIconConstraints: const BoxConstraints(minWidth: 44),
          suffixIconConstraints: const BoxConstraints(minWidth: 40),
          constraints: lines == 1 && maxLines == null ? BoxConstraints.tightFor(height: tall) : null,
          contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: lines == 1 ? (tall - size * 1.45) / 2 : 12),
          border: idle,
          enabledBorder: idle,
          disabledBorder: idle,
          focusedBorder: border(outlined ? c.main : c.main.withValues(alpha: 0.5), 2),
        ),
      ),
    );
  }
}

/// A named part of a form.
class Field extends StatelessWidget {
  const Field({super.key, required this.label, required this.child, this.hint, this.group = false});
  final String label;
  final Widget child;
  final String? hint;

  /// Several things to press or fill in, each on its own for screen readers.
  final bool group;

  @override
  Widget build(BuildContext context) {
    final field = Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text(label, style: context.text(13, weight: 600)),
      const SizedBox(height: 6),
      child,
      if (hint != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(hint!, style: context.text(12, colour: context.c.muted))),
    ]);
    return group ? Semantics(container: true, explicitChildNodes: true, child: field) : MergeSemantics(child: field);
  }
}

/// Choose one from a list.
class Select<T> extends StatelessWidget {
  const Select({super.key, required this.value, required this.options, required this.onChanged, this.label, this.height = 44});
  final T value;
  final Map<T, String> options;
  final ValueChanged<T> onChanged;
  final String? label;
  final double height;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Semantics(
      label: label,
      child: Container(
        height: height,
        padding: const EdgeInsets.only(left: 16, right: 12),
        decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.ink.withValues(alpha: 0.07))),
        child: DropdownButtonHideUnderline(
          child: DropdownButton<T>(
            value: value,
            isExpanded: true,
            borderRadius: BorderRadius.circular(16),
            dropdownColor: c.surface,
            focusColor: Colors.transparent,
            icon: CustomPaint(size: const Size(12, 8), painter: _Arrow(c.ink)),
            style: context.text(15),
            items: [for (final MapEntry(:key, :value) in options.entries) DropdownMenuItem(value: key, child: Text(value, overflow: TextOverflow.ellipsis))],
            onChanged: (v) => v == null && null is! T ? null : onChanged(v as T),
          ),
        ),
      ),
    );
  }
}

class _Arrow extends CustomPainter {
  _Arrow(this.colour);
  final Color colour;

  @override
  void paint(Canvas canvas, Size size) => canvas.drawPath(
      Path()
        ..moveTo(1, 1)
        ..lineTo(6, 6)
        ..lineTo(11, 1),
      Paint()
        ..color = colour
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6);

  @override
  bool shouldRepaint(_Arrow old) => old.colour != colour;
}
