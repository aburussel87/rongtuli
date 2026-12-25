import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';

/// One box per digit. Underneath is a single text field, so pasting and the phone's own code
/// suggestion fill every box at once.
class OtpInput extends StatefulWidget {
  const OtpInput({super.key, required this.length, required this.controller, required this.onDone, this.enabled = true, this.wrong = 0});
  final int length;
  final TextEditingController controller;
  final ValueChanged<String> onDone;
  final bool enabled;

  /// Goes up with every wrong code: the boxes shake.
  final int wrong;

  @override
  State<OtpInput> createState() => _OtpInputState();
}

class _OtpInputState extends State<OtpInput> with SingleTickerProviderStateMixin {
  late final _shake = AnimationController(vsync: this, duration: const Duration(milliseconds: 400), value: 1);
  final _focus = FocusNode();

  @override
  void didUpdateWidget(OtpInput old) {
    super.didUpdateWidget(old);
    if (old.wrong == widget.wrong) return;
    _shake.forward(from: 0);
    WidgetsBinding.instance.addPostFrameCallback((_) => mounted ? _focus.requestFocus() : null);
  }

  @override
  void dispose() {
    _shake.dispose();
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _shake,
        builder: (_, child) => Transform.translate(offset: Offset(math.sin(_shake.value * 6 * math.pi) * 6 * (1 - _shake.value), 0), child: child),
        child: Stack(children: [
          ExcludeSemantics(child: ListenableBuilder(listenable: Listenable.merge([widget.controller, _focus]), builder: (context, _) => _boxes(context))),
          Positioned.fill(
            child: Semantics(
              label: '${widget.length}-digit sign-in code',
              child: TextField(
                controller: widget.controller,
                focusNode: _focus,
                autofocus: true,
                enabled: widget.enabled,
                keyboardType: TextInputType.number,
                autofillHints: const [AutofillHints.oneTimeCode],
                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(widget.length)],
                showCursor: false,
                enableInteractiveSelection: true,
                style: const TextStyle(color: Colors.transparent, fontSize: 24),
                decoration: const InputDecoration(border: InputBorder.none, contentPadding: EdgeInsets.symmetric(vertical: 14)),
                onChanged: (v) => v.length == widget.length ? widget.onDone(v) : null,
              ),
            ),
          ),
        ]),
      );

  Widget _boxes(BuildContext context) {
    final c = context.c;
    final code = widget.controller.text;
    final wide = context.isWide;
    final gap = widget.length > 6 ? 6.0 : (wide ? 12.0 : 8.0);
    return Row(mainAxisAlignment: MainAxisAlignment.center, spacing: gap, children: [
      for (var i = 0; i < widget.length; i++)
        Flexible(
          child: Builder(builder: (context) {
            final here = _focus.hasFocus && i == math.min(code.length, widget.length - 1);
            final filled = i < code.length;
            return AnimatedContainer(
              duration: const Duration(milliseconds: 150),
              width: wide ? 52 : 44,
              height: wide ? 64 : 56,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: c.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: here ? c.main : (filled ? c.main.withValues(alpha: 0.4) : c.line), width: 2),
                boxShadow: const [BoxShadow(color: Color(0x733D36D8), blurRadius: 16, spreadRadius: -10, offset: Offset(0, 6))],
              ),
              child: Text(filled ? code[i] : '', style: context.text(24, weight: 800)),
            );
          }),
        ),
    ]);
  }
}
