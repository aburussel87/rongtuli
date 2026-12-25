import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tulio/core/theme/look.dart';
import 'package:tulio/core/theme/theme.dart';
import 'package:tulio/layout/search_box.dart';

void main() {
  testWidgets('the phone search takes the cursor, even from something that had it', (tester) async {
    final other = FocusNode();
    addTearDown(other.dispose);
    Widget page(bool searching) => MaterialApp(
          theme: themeOf(Look.standard()),
          home: Scaffold(body: Column(children: [Focus(focusNode: other, child: const Text('other')), if (searching) const SearchBox(autofocus: true)])),
        );
    await tester.pumpWidget(page(false));
    other.requestFocus();
    await tester.pump();
    expect(other.hasFocus, isTrue);
    await tester.pumpWidget(page(true));
    await tester.pump();
    expect(other.hasFocus, isFalse);
    expect(tester.testTextInput.hasAnyClients, isTrue);
  });
}
