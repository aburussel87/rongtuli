import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/theme/screen.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart' show countries;

/// Where something is sent, while it is being filled in. `input`: the form's own, which cleans up.
class Address {
  Address(TextEditingController Function([String]) input, {required String name, required this.country})
      : name = input(name),
        street = input(),
        city = input(),
        postcode = input();
  final TextEditingController name, street, city, postcode;
  String country;

  List<String?> get problems => [need('Full name', name.text), need('Street address', street.text), need('City', city.text), need('Postcode', postcode.text)];
  Json toJson() => {'name': name.text.trim(), 'street': street.text.trim(), 'city': city.text.trim(), 'postcode': postcode.text.trim(), 'country': country};
}

class AddressFields extends StatefulWidget {
  const AddressFields(this.address, {super.key});
  final Address address;

  @override
  State<AddressFields> createState() => _AddressFieldsState();
}

class _AddressFieldsState extends State<AddressFields> {
  @override
  Widget build(BuildContext context) {
    final a = widget.address;
    Widget box(String label, TextEditingController text, int most, String fill) => Field(label: label, child: TextBox(controller: text, maxLength: most, autofill: [fill], capitals: TextCapitalization.words));
    return Stacked([
      box('Full name', a.name, 100, AutofillHints.name),
      box('Street address', a.street, 200, AutofillHints.streetAddressLine1),
      Grid(columns: context.isWide ? 3 : 1, children: [
        box('City', a.city, 100, AutofillHints.addressCity),
        box('Postcode', a.postcode, 20, AutofillHints.postalCode),
        Field(label: 'Country', child: Select<String>(label: 'Country', value: a.country, options: {for (final c in countries) c: c}, onChanged: (v) => setState(() => a.country = v))),
      ]),
    ]);
  }
}
