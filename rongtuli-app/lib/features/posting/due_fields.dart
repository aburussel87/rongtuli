import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../widgets/ui/ui.dart';
import 'days.dart';
import 'time_bar.dart';
import 'words.dart';

const usualDeliveryDays = 3;

/// For the artist: the day the buyer has it, how long delivery takes, and what that leaves for the work.
class DueFields extends StatelessWidget {
  const DueFields({super.key, required this.form, required this.due, required this.delivery, required this.onDue});
  final WorkForm? form;
  final DateTime? due;
  final TextEditingController delivery;
  final ValueChanged<DateTime?> onDue;

  static int daysOf(WorkForm? form, String delivery) => form == WorkForm.hardCopy ? int.tryParse(delivery.trim()) ?? 0 : 0;

  /// What is wrong with it, for the pop-up.
  static String? problem(WorkForm? form, DateTime? due, String delivery) {
    if (due == null) return form == WorkForm.hardCopy ? 'Choose the day the buyer has it' : 'Choose the day you finish it';
    if (form == WorkForm.hardCopy && (int.tryParse(delivery.trim()) ?? -1) < 0) return 'Fill in the days for delivery';
    return daysTo(due) - daysOf(form, delivery) < 1 ? 'That leaves no time to work. Choose a later day.' : null;
  }

  @override
  Widget build(BuildContext context) {
    final hard = form == WorkForm.hardCopy;
    final label = hard ? 'The buyer has it by' : 'Finished by';
    final day = Field(label: label, child: DateBox(label: label, value: due, first: inDays(1), onChanged: onDue));
    return Stacked([
      if (hard)
        Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
          Expanded(child: day),
          Expanded(child: Field(label: 'Days for delivery', child: TextBox(controller: delivery, keyboard: TextInputType.number, format: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(2)]))),
        ])
      else
        day,
      if (due case final d?) ListenableBuilder(listenable: delivery, builder: (_, _) => WorkTime(d, deliveryDays: daysOf(form, delivery.text))),
    ]);
  }
}
