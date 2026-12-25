import 'package:material_ui/material_ui.dart';

import '../core/nav.dart';
import '../core/theme/theme.dart';
import '../widgets/icons.dart';
import '../widgets/ui/field.dart';

class SearchBox extends StatefulWidget {
  const SearchBox({super.key, this.autofocus = false, this.onSearch});
  final bool autofocus;

  /// After a search was sent.
  final VoidCallback? onSearch;

  @override
  State<SearchBox> createState() => _SearchBoxState();
}

class _SearchBoxState extends State<SearchBox> {
  final _text = TextEditingController();
  final _focus = FocusNode();

  @override
  void initState() {
    super.initState();
    // Not the field's own autofocus: that gives way when something else on the page already has the focus.
    if (widget.autofocus) WidgetsBinding.instance.addPostFrameCallback((_) => mounted ? _focus.requestFocus() : null);
  }

  @override
  void dispose() {
    _focus.dispose();
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => TextBox(
        controller: _text,
        focus: _focus,
        height: 40,
        size: 14,
        label: 'Search art, artists, tags',
        hint: 'Search art, artists, tags',
        action: TextInputAction.search,
        lead: Ico(TIcons.search, size: 16, colour: context.c.muted),
        onSubmitted: (value) {
          final q = value.trim();
          context.open('/explore${q.isEmpty ? '' : '?q=${Uri.encodeQueryComponent(q)}'}');
          widget.onSearch?.call();
        },
      );
}
