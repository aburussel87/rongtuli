import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../learn/learn_link.dart';
import 'draft.dart';

Widget _money(TextEditingController text, String hint) => TextBox(controller: text, hint: hint, keyboard: const TextInputType.numberWithOptions(decimal: true));
Widget _number(TextEditingController text, String hint) => TextBox(controller: text, hint: hint, maxLength: 5, keyboard: TextInputType.number, format: [FilteringTextInputFormatter.digitsOnly]);

/// Hard copies are delivered and digital work changes owner: each has its own ways to sell.
class SaleOptions extends StatelessWidget {
  const SaleOptions(this.d, {super.key});
  final ArtworkDraft d;

  @override
  Widget build(BuildContext context) {
    final wide = context.isWide;
    return Stacked([
      Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Text('Offer for sale', style: context.text(14, weight: 700)),
        LearnLink(d.byHand ? 'delivery' : 'ownership', text: d.byHand ? 'How delivery works' : 'How a sale works'),
      ]),
      if (!d.byHand || d.sellsDigital)
        _Kind('The digital artwork, 1 of 1', on: d.sellsDigital, onTap: () => d.set(() => d.sellsDigital = !d.sellsDigital), children: [
          Grid(columns: wide ? 2 : 1, gap: 12, children: [
            Field(label: 'Price (৳)', child: _money(d.digitalPrice, '2500')),
            Align(alignment: Alignment.bottomLeft, child: CheckRow('Include a commercial licence', on: d.commercial, onTap: () => d.set(() => d.commercial = !d.commercial))),
          ]),
          Text('One buyer becomes its new owner: once they paid, you transfer the original and they get a new key.', style: context.text(12, colour: context.c.muted)),
        ]),
      // Choices from before the two were kept apart can still be changed or switched off.
      if (d.byHand || d.sellsOriginal)
        _Kind('Original, 1 of 1', on: d.sellsOriginal, onTap: () => d.set(() => d.sellsOriginal = !d.sellsOriginal), children: [
          Grid(columns: wide ? 3 : 1, gap: 12, children: [
            Field(label: 'Price (৳)', child: _money(d.originalPrice, '3400')),
            Field(label: 'Shipping (৳)', child: _money(d.originalShipping, '120')),
            Field(label: 'Returns (days)', hint: 'Blank = no change-of-mind returns', child: _number(d.returnDays, '14')),
          ]),
        ]),
      // Work made by hand is sold as the original only, so prints are for digital work.
      if (!d.byHand || d.sellsPrints)
        _Kind(d.byHand ? 'Prints' : 'Prints, delivered', on: d.sellsPrints, onTap: () => d.set(() => d.sellsPrints = !d.sellsPrints), children: [
          for (final p in d.prints) _print(context, p),
          if (!d.byHand && d.prints.length < 4)
            Align(
              alignment: Alignment.centerLeft,
              child: Button('Add a size', small: true, kind: Btn.ghost, icon: const Ico(TIcons.plus, size: 16), onTap: () => d.set(() => d.prints.add(PrintDraft('Giclée print, A2')))),
            ),
        ]),
    ]);
  }

  Widget _print(BuildContext context, PrintDraft p) {
    final name = Field(label: 'Size / paper', child: TextBox(controller: p.name, maxLength: 80));
    final numbers = [
      Expanded(child: Field(label: 'Price (৳)', child: _money(p.price, '450'))),
      Expanded(child: Field(label: 'Shipping', child: _money(p.shipping, '90'))),
      Expanded(child: Field(label: 'Edition', child: _number(p.edition, '50'))),
      if (d.prints.length > 1)
        IconTap(
          label: 'Remove print size',
          onTap: () {
            d.set(() => d.prints.remove(p));
            // Its text boxes are still on screen until the next frame.
            WidgetsBinding.instance.addPostFrameCallback((_) => p.dispose());
          },
          child: Ico(TIcons.trash, size: 16, colour: context.c.badText),
        ),
    ];
    return Container(
      key: ObjectKey(p),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: context.c.surface, borderRadius: BorderRadius.circular(16)),
      child: context.isWide
          ? Row(crossAxisAlignment: CrossAxisAlignment.end, spacing: 12, children: [Expanded(flex: 2, child: name), ...numbers])
          : Stacked(gap: 12, [name, Row(crossAxisAlignment: CrossAxisAlignment.end, spacing: 12, children: numbers)]),
    );
  }
}

/// One way of selling, with its details once it is on.
class _Kind extends StatelessWidget {
  const _Kind(this.title, {required this.on, required this.onTap, required this.children});
  final String title;
  final bool on;
  final VoidCallback onTap;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(color: on ? context.c.primarySoft : context.c.surface, borderRadius: BorderRadius.circular(16), border: Border.all(color: on ? context.c.primarySoft : context.c.line)),
        child: Stacked(gap: 12, [CheckRow(title, bold: true, on: on, onTap: onTap), if (on) ...children]),
      );
}
