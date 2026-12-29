import 'dart:async';
import 'dart:math' as math;

import 'package:audioplayers/audioplayers.dart';
import 'package:material_ui/material_ui.dart';

import 'printed.dart';

/// The first time on this device the paper comes out of a printer, with its sound. After that it is just there.
class ReceiptPrinter extends StatefulWidget {
  const ReceiptPrinter({super.key, required this.id, required this.child});
  final String id;
  final Widget child;

  @override
  State<ReceiptPrinter> createState() => _ReceiptPrinterState();
}

class _ReceiptPrinterState extends State<ReceiptPrinter> with SingleTickerProviderStateMixin {
  late final _run = AnimationController(vsync: this, duration: const Duration(milliseconds: 2500), value: 1);
  AudioPlayer? _sound;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_sound == null && !MediaQuery.disableAnimationsOf(context)) unawaited(_print());
  }

  Future<void> _print() async {
    final sound = _sound = AudioPlayer();
    if (await wasPrinted(widget.id) || !mounted) return;
    unawaited(_play(sound));
    await _run.forward(from: 0);
    await markPrinted(widget.id);
  }

  /// A printer without sound is fine: the phone is muted or the browser doesn't allow it yet.
  Future<void> _play(AudioPlayer sound) async {
    try {
      // Follows the silent switch, and leaves someone's music playing.
      await sound.setAudioContext(AudioContextConfig(respectSilence: true, focus: AudioContextConfigFocus.mixWithOthers).build());
      await sound.play(AssetSource('content/printer.wav'), volume: 0.5);
    } catch (_) {}
  }

  @override
  void dispose() {
    unawaited(_sound?.dispose());
    _run.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 352),
          child: AnimatedBuilder(
            animation: _run,
            child: widget.child,
            builder: (context, paper) {
              final busy = _run.isAnimating;
              // The motor pushes it out in short steps.
              final out = (_run.value * 24).floor() / 24;
              return Stack(children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(22, 52, 22, 24),
                  child: ClipRect(clipper: const _Below(), child: Align(alignment: Alignment.bottomCenter, heightFactor: math.max(out, 0.001), child: paper)),
                ),
                Positioned(top: 0, left: 0, right: 0, height: 53, child: Transform.translate(offset: Offset(0, busy && (_run.value * 48).floor().isOdd ? 0.8 : 0), child: _Machine(blink: busy && (_run.value * 12).floor().isOdd))),
              ]);
            },
          ),
        ),
      );
}

/// Room for the paper's shadow at the sides and below, but nothing above the slot.
class _Below extends CustomClipper<Rect> {
  const _Below();

  @override
  Rect getClip(Size size) => Rect.fromLTRB(-20, 0, size.width + 20, size.height + 24);

  @override
  bool shouldReclip(_Below old) => false;
}

class _Machine extends StatelessWidget {
  const _Machine({required this.blink});
  final bool blink;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: const BorderRadius.vertical(top: Radius.circular(22), bottom: Radius.circular(10)),
            gradient: const LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [Color(0xFF4A4660), Color(0xFF221F33)]),
            boxShadow: [BoxShadow(color: const Color(0xFF14121F).withValues(alpha: 0.35), blurRadius: 24, spreadRadius: -10, offset: const Offset(0, 12))],
          ),
          child: Stack(children: [
            Positioned(left: 13, right: 13, bottom: 0, height: 8, child: DecoratedBox(decoration: BoxDecoration(color: const Color(0xFF0B0A12), borderRadius: BorderRadius.circular(8)))),
            Positioned(
              top: 16,
              right: 20,
              child: Opacity(
                opacity: blink ? 0.25 : 1,
                child: Container(width: 8, height: 8, decoration: const BoxDecoration(color: Color(0xFF5EE08C), shape: BoxShape.circle, boxShadow: [BoxShadow(color: Color(0xFF5EE08C), blurRadius: 10)])),
              ),
            ),
          ]),
        ),
      );
}
