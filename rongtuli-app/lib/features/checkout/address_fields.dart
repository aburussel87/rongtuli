import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../widgets/ui/ui.dart';
import '../address/address_button.dart';
import '../address/data.dart';

/// Where something is sent, while it is being filled in. `input`: the form's own, which cleans up.
class Address {
  Address(TextEditingController Function([String]) input, {required String name}) : name = input(name);
  final TextEditingController name;
  Place? place;

  List<String?> get problems => [need('Full name', name.text), if (place == null) 'Add your delivery address'];
  Json toJson() => {'name': name.text.trim(), 'place': place!.toJson()};
}

class AddressFields extends ConsumerStatefulWidget {
  const AddressFields(this.address, {super.key});
  final Address address;

  @override
  ConsumerState<AddressFields> createState() => _AddressFieldsState();
}

class _AddressFieldsState extends ConsumerState<AddressFields> {
  @override
  void initState() {
    super.initState();
    _last();
  }

  /// Starts with the address of the last order. Without it the form is simply empty.
  Future<void> _last() async {
    final a = widget.address;
    if (a.place != null) return;
    final to = await myPlaces(ref).then((m) => m.to, onError: (_) => null);
    if (!mounted || to == null || a.place != null) return;
    setState(() {
      a.name.text = to.name;
      a.place = to.place;
    });
  }

  @override
  Widget build(BuildContext context) {
    final a = widget.address;
    return Stacked([
      Field(label: 'Full name', child: TextBox(controller: a.name, maxLength: 100, autofill: const [AutofillHints.name], capitals: TextCapitalization.words)),
      Field(
        label: 'Address',
        group: true,
        child: AddressButton(title: 'Delivery address', note: 'Only the seller and the carrier of this order see it.', empty: 'Add your address', place: a.place, onSaved: (place) => setState(() => a.place = place)),
      ),
    ]);
  }
}
