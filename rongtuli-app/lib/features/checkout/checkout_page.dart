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
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import '../ownership/ownership_steps.dart';
import 'address_fields.dart';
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
  late final _email = input(_me.email), _code = input();
  late final _address = Address(input, name: _me.displayName);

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
      if (q.needsShipping) ..._address.problems,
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
            if (q.needsShipping) 'shipping': _address.toJson(),
          },
          {'Idempotency-Key': _payKey},
        );
      });
      if (done && mounted) context.go('/checkout/success?orders=${[for (final o in paid!['orders'] as List) '${(o as Json)['id']}:${o['code']}'].join(',')}');
    });
  }

  @override
  Widget build(BuildContext context) {
    // Prices and fees can change while this page is open.
    ref.listen(topicProvider('prices'), (_, _) => _load());
    return CheckoutShell(
      child: Loaded(
        _quote,
        loader: const Skeleton(Shape.order),
        error: (e) => Empty(title: "We couldn't start checkout", body: '$e', action: Button('Back to cart', onTap: () => context.go('/cart'))),
        builder: (Quote q) => TwoColumns(
          sideWidth: 380,
          gap: 32,
          main: Stacked(gap: 24, [
            Semantics(header: true, child: Text('Checkout', style: context.title(context.isWide ? 30 : 24))),
            Panel(title: 'Contact', children: [
              Field(label: 'Email for updates', child: TextBox(controller: _email, keyboard: TextInputType.emailAddress, autofill: const [AutofillHints.email])),
            ]),
            if (q.needsShipping) Panel(title: 'Shipping address', children: [AddressFields(_address)]),
            if (q.items.any((i) => i.ownership)) const OwnershipSteps(),
            const Panel(title: 'Payment', gap: 12, children: [
              Note('This demo store doesn’t take real payments. Pressing Pay places the order as if the payment succeeded. Tulio never stores card details.', title: 'Test mode: no card needed', tone: Tone.warn),
            ]),
          ]),
          side: CheckoutSummary(q, code: _code, codeProblem: _codeProblem, onApply: _apply, onCode: () => setState(() => _codeProblem = null), paying: busy, onPay: () => _pay(q)),
        ),
      ),
    );
  }
}
