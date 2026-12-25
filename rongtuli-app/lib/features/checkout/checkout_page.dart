import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/api/api_error.dart';
import '../../core/data/json.dart';
import '../../core/live/topics.dart';
import '../../core/providers.dart';
import '../../core/session.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../core/uuid.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import 'checkout_shell.dart';
import 'checkout_summary.dart';
import 'data.dart';

/// Prices the order (the cart, or one listing for "Buy now"), takes a discount code and pays.
class CheckoutPage extends ConsumerStatefulWidget {
  const CheckoutPage({super.key, this.listing});
  final String? listing;

  @override
  ConsumerState<CheckoutPage> createState() => _CheckoutPageState();
}

class _CheckoutPageState extends ConsumerState<CheckoutPage> with Acting {
  late final _me = ref.read(meProvider)!;
  late final _email = input(_me.email), _name = input(_me.displayName);
  late final _street = input(), _city = input(), _postcode = input(), _code = input();
  String _country = 'United States';

  /// One per visit to this page: a second press, or a retry after a dropped connection, uses it again, so the
  /// server answers with the first payment instead of charging twice.
  final _payKey = uuid();

  AsyncValue<Quote> _quote = const AsyncLoading();
  String? _applied, _codeProblem;
  int _asked = 0;

  Json get _order => {
        if (widget.listing != null) 'items': [{'listingId': widget.listing, 'quantity': 1}],
        'discountCode': ?_applied,
      };

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final turn = ++_asked;
    try {
      final quote = Quote.fromJson(await ref.read(apiProvider).post<Json>('/checkout/quote', _order));
      if (mounted && turn == _asked) setState(() => _quote = AsyncData(quote));
    } catch (e, at) {
      if (!mounted || turn != _asked) return;
      // A wrong code shouldn't stop the order: drop it and say why.
      if (_applied != null && e is ApiError && e.message.toLowerCase().contains('discount')) {
        setState(() {
          _applied = null;
          _codeProblem = e.message;
        });
        return _load();
      }
      setState(() => _quote = AsyncError(e, at));
    }
  }

  void _apply() {
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _codeProblem = null;
      _applied = _code.text.trim().toUpperCase();
    });
    _load();
  }

  Future<void> _pay(Quote q) async {
    final problems = [
      need('Email', _email.text),
      if (!_email.text.contains('@')) 'That email address isn’t complete',
      if (q.needsShipping) ...[need('Full name', _name.text), need('Street address', _street.text), need('City', _city.text), need('Postcode', _postcode.text)],
    ];
    if (wrong(problems)) return;
    await requireAdult(context, ref, () async {
      Json? paid;
      final done = await act(changes: ['cart', 'orders'], () async {
        paid = await ref.read(apiProvider).post<Json>(
          '/checkout',
          {
            ..._order,
            'contactEmail': _email.text.trim(),
            if (q.needsShipping) 'shipping': {'name': _name.text.trim(), 'street': _street.text.trim(), 'city': _city.text.trim(), 'postcode': _postcode.text.trim(), 'country': _country},
          },
          {'Idempotency-Key': _payKey},
        );
      });
      if (done && mounted) context.go('/checkout/success?orders=${[for (final o in paid!['orders'] as List) '${(o as Json)['id']}:${o['number']}'].join(',')}');
    });
  }

  @override
  Widget build(BuildContext context) {
    // Prices and fees can change while this page is open.
    ref.listen(topicProvider('prices'), (_, _) => _load());
    return CheckoutShell(
      child: Loaded(
        _quote,
        error: (e) => Empty(title: "We couldn't start checkout", body: '$e', action: Button('Back to cart', onTap: () => context.go('/cart'))),
        builder: (Quote q) => TwoColumns(
          sideWidth: 380,
          gap: 32,
          main: Stacked(gap: 24, [
            Semantics(header: true, child: Text('Checkout', style: context.title(context.isWide ? 30 : 24))),
            Panel(title: 'Contact', children: [
              Field(label: 'Email for receipts and updates', child: TextBox(controller: _email, keyboard: TextInputType.emailAddress, autofill: const [AutofillHints.email])),
            ]),
            if (q.needsShipping) _shipping(context),
            const Panel(title: 'Payment', gap: 12, children: [
              Note('This demo store doesn’t take real payments. Pressing Pay places the order as if the payment succeeded. Tulio never stores card details.', title: 'Test mode: no card needed', tone: Tone.warn),
            ]),
          ]),
          side: CheckoutSummary(q, code: _code, codeProblem: _codeProblem, onApply: _apply, onCode: () => setState(() => _codeProblem = null), paying: busy, onPay: () => _pay(q)),
        ),
      ),
    );
  }

  Widget _shipping(BuildContext context) {
    Widget box(String label, TextEditingController text, int most, String fill) => Field(label: label, child: TextBox(controller: text, maxLength: most, autofill: [fill], capitals: TextCapitalization.words));
    return Panel(title: 'Shipping address', children: [
      box('Full name', _name, 100, AutofillHints.name),
      box('Street address', _street, 200, AutofillHints.streetAddressLine1),
      Grid(columns: context.isWide ? 3 : 1, children: [
        box('City', _city, 100, AutofillHints.addressCity),
        box('Postcode', _postcode, 20, AutofillHints.postalCode),
        Field(label: 'Country', child: Select<String>(label: 'Country', value: _country, options: {for (final c in countries) c: c}, onChanged: (v) => setState(() => _country = v))),
      ]),
    ]);
  }
}
