import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/money.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../commissions/quote_form.dart' show inTaka;
import 'data.dart';

/// What buyers can ask me for.
class PackageManager extends ConsumerWidget {
  const PackageManager({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    void edit(MyPackage? p) => showModal<void>(context, title: p == null ? 'New package' : 'Edit package', builder: (_) => _PackageForm(p));
    return Loaded(
      ref.watch(myPackagesProvider),
      loader: const Skeleton(Shape.panel),
      retry: () => ref.invalidate(myPackagesProvider),
      builder: (List<MyPackage> list) => Panel(gap: 8, children: [
        Row(children: [Expanded(child: Text('Packages', style: context.title(20))), Button('Add', small: true, kind: Btn.soft, icon: const Ico(TIcons.plus, size: 15), onTap: () => edit(null))]),
        const SizedBox(),
        if (list.isEmpty) Text('Add at least one package so buyers know what you offer.', style: context.text(14, colour: c.muted)),
        for (final p in list)
          Opacity(
            opacity: p.active ? 1 : 0.6,
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: c.surface2.withValues(alpha: 0.7), borderRadius: BorderRadius.circular(16)),
              child: Row(spacing: 8, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(p.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.text(16, weight: 600)),
                    Text('From ${money(p.priceCents)} · ~${p.days} days${p.active ? '' : ' · hidden'}', style: context.text(12, colour: c.muted)),
                  ]),
                ),
                Button('Edit', small: true, kind: Btn.ghost, onTap: () => edit(p)),
              ]),
            ),
          ),
      ]),
    );
  }
}

class _PackageForm extends ConsumerStatefulWidget {
  const _PackageForm(this.p);
  final MyPackage? p;

  @override
  ConsumerState<_PackageForm> createState() => _PackageFormState();
}

class _PackageFormState extends ConsumerState<_PackageForm> with Acting {
  late final _name = input(widget.p?.name ?? ''), _about = input(widget.p?.description ?? '');
  late final _price = input(widget.p == null ? '' : inTaka(widget.p!.priceCents)), _days = input('${widget.p?.days ?? 14}');
  late bool _active = widget.p?.active ?? true;

  Future<void> _done(String what, String done, Future<void> Function() work) async {
    if (await act(what: what, done: done, changes: ['commissions'], work) && mounted) Navigator.of(context).pop();
  }

  void _save() {
    final (price, days, about) = (toPaisa(_price.text), int.tryParse(_days.text), _about.text.trim());
    if (wrong([need('Name', _name.text, min: 2), if (price == null || price <= 0) 'Fill in the starting price in taka', if (days == null || days < 1 || days > 180) 'Turnaround: 1 to 180 days'])) return;
    final body = {'name': _name.text.trim(), if (about.isNotEmpty) 'description': about, 'priceCents': price, 'turnaroundDays': days, 'isActive': _active};
    final api = ref.read(apiProvider);
    _done('save', 'Package saved', () => widget.p == null ? api.post<Json>('/me/commission-packages', body) : api.patch<Json>('/me/commission-packages/${widget.p!.id}', body));
  }

  @override
  Widget build(BuildContext context) => Stacked([
        Field(label: 'Name', child: TextBox(controller: _name, maxLength: 60, hint: 'Pet portrait', capitals: TextCapitalization.sentences)),
        Field(label: "What's included", child: TextBox(controller: _about, lines: 3, maxLines: 6, maxLength: 500, hint: 'One pet, simple background, A4 digital file', capitals: TextCapitalization.sentences)),
        Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
          Expanded(child: Field(label: 'Starting price ($taka)', child: TextBox(controller: _price, keyboard: const TextInputType.numberWithOptions(decimal: true)))),
          Expanded(child: Field(label: 'Turnaround (days)', child: TextBox(controller: _days, keyboard: TextInputType.number, format: [FilteringTextInputFormatter.digitsOnly]))),
        ]),
        CheckRow('Show to buyers', on: _active, onTap: () => setState(() => _active = !_active)),
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          if (widget.p case final p?)
            Button('Delete', kind: Btn.ghost, colour: context.c.badText, busy: doing('delete'), onTap: () => _done('delete', 'Package removed', () => ref.read(apiProvider).delete<Object?>('/me/commission-packages/${p.id}')))
          else
            const SizedBox(),
          Button('Save package', busy: doing('save'), onTap: _save),
        ]),
      ]);
}
