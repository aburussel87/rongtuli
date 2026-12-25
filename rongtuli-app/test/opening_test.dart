import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:tulio/core/theme/look.dart';
import 'package:tulio/core/theme/theme.dart';
import 'package:tulio/widgets/logo/logo.dart';
import 'package:tulio/widgets/logo/opening.dart';

void main() {
  var pressed = 0;
  Widget app({bool still = false}) => MaterialApp(
        theme: themeOf(Look.standard()),
        home: MediaQuery(
          data: MediaQueryData(disableAnimations: still),
          child: Stack(children: [
            Positioned.fill(child: TextButton(onPressed: () => pressed++, child: const Text('page'))),
            const Positioned.fill(child: Opening(play: true)),
          ]),
        ),
      );

  Future<void> run(WidgetTester tester, int ms) async {
    for (var t = 0; t < ms; t += 50) {
      await tester.pump(const Duration(milliseconds: 50));
    }
  }

  testWidgets('plays once, then leaves the page free', (tester) async {
    pressed = 0;
    await tester.pumpWidget(app());
    await run(tester, 1000);
    expect(find.byType(Wordmark), findsOneWidget);
    await run(tester, 1100);
    expect(find.byType(Wordmark), findsNothing);
    await tester.tap(find.text('page'));
    expect(pressed, 1);
  });

  testWidgets('a tap skips it and does not press the page behind', (tester) async {
    pressed = 0;
    await tester.pumpWidget(app());
    await run(tester, 200);
    await tester.tapAt(const Offset(400, 300));
    await run(tester, 500);
    expect(find.byType(Wordmark), findsNothing);
    expect(pressed, 0);
  });

  testWidgets('is left out for people who prefer less motion', (tester) async {
    await tester.pumpWidget(app(still: true));
    expect(find.byType(Wordmark), findsNothing);
  });
}
