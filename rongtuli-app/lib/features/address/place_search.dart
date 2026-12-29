import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';

/// Finds an area, a street or a building. What it finds lies over `child`, the map.
class PlaceSearch extends ConsumerStatefulWidget {
  const PlaceSearch({super.key, required this.onFound, required this.child});
  final ValueChanged<Found> onFound;
  final Widget child;

  @override
  ConsumerState<PlaceSearch> createState() => _PlaceSearchState();
}

class _PlaceSearchState extends ConsumerState<PlaceSearch> with Acting {
  late final _text = input();
  Timer? _wait;
  List<Found>? _results;
  String _asked = '';

  @override
  void dispose() {
    _wait?.cancel();
    super.dispose();
  }

  void _typed(String text) {
    final q = _asked = text.trim();
    _wait?.cancel();
    if (q.length < 2) return setState(() => _results = null);
    _wait = Timer(const Duration(milliseconds: 450), () async {
      final found = await searchPlaces(ref, q).onError((_, _) => const []);
      if (mounted && q == _asked) setState(() => _results = found);
    });
  }

  void _choose(Found found) {
    _wait?.cancel();
    _text.clear();
    _asked = '';
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _results = null);
    widget.onFound(found);
  }

  @override
  Widget build(BuildContext context) {
    final (c, results) = (context.c, _results);
    return Stack(children: [
      Stacked(gap: 8, [
        TextBox(
          controller: _text,
          label: 'Search the map',
          hint: 'Search an area, road or building',
          maxLength: 100,
          action: TextInputAction.search,
          lead: Ico(TIcons.search, size: 17, colour: c.muted),
          onChanged: _typed,
          onSubmitted: (_) => results == null || results.isEmpty ? null : _choose(results.first),
        ),
        widget.child,
      ]),
      if (results != null)
        Positioned(
          left: 0,
          right: 0,
          top: 48,
          child: Container(
            constraints: const BoxConstraints(maxHeight: 236),
            decoration: BoxDecoration(color: c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: c.line), boxShadow: c.softShadow),
            clipBehavior: Clip.antiAlias,
            child: results.isEmpty
                ? Padding(padding: const EdgeInsets.all(14), child: Text('Nothing found. Choose it from the lists or press the map.', style: context.text(14, colour: c.muted)))
                : ListView(padding: const EdgeInsets.all(6), shrinkWrap: true, children: [
                    for (final r in results)
                      Tap(
                        onTap: () => _choose(r),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(r.name, style: context.text(14, weight: 600)),
                            Text(r.note, style: context.text(12, colour: c.muted)),
                          ]),
                        ),
                      ),
                  ]),
          ),
        ),
    ]);
  }
}
