import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

/// A part of a page that "…#name" in the address leads to.
class Anchor extends StatefulWidget {
  const Anchor(this.name, {super.key, required this.child});
  final String name;
  final Widget child;

  @override
  State<Anchor> createState() => _AnchorState();
}

class _AnchorState extends State<Anchor> {
  String? _went;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final uri = GoRouterState.of(context).uri;
    if (uri.fragment != widget.name || _went == '$uri') return;
    _went = '$uri';
    // After the page has slid in and everything above has its height.
    WidgetsBinding.instance.addPostFrameCallback((_) => mounted ? Scrollable.ensureVisible(context, duration: const Duration(milliseconds: 350), curve: Curves.easeOut) : null);
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
