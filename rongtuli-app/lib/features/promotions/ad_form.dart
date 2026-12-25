import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/files.dart';
import '../../core/pricing.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../widgets/files/pick_files.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../auth/gate.dart';
import 'days_picker.dart';

/// An ad for a company, such as an art supplier. It links outside Tulio, so staff check it first.
class AdForm extends ConsumerStatefulWidget {
  const AdForm(this.pricing, {super.key});
  final Pricing pricing;

  @override
  ConsumerState<AdForm> createState() => _AdFormState();
}

class _AdFormState extends ConsumerState<AdForm> with Acting {
  late final _company = input(), _link = input('https://'), _headline = input(), _body = input();
  PickedFile? _picture;
  int _days = 7;

  Future<void> _pick() async {
    final picked = (await pickPictures(ref)).firstOrNull;
    if (picked != null && mounted) setState(() => _picture = picked);
  }

  Future<void> _send() async {
    final link = Uri.tryParse(_link.text.trim());
    final problems = [
      need('Company', _company.text, min: 2),
      if (link == null || link.scheme != 'https' || !link.host.contains('.')) 'The link must start with https://',
      need('Headline', _headline.text, min: 5),
      if (_picture == null) 'Choose a picture for the ad',
    ];
    if (wrong(problems)) return;
    await requireAdult(context, ref, () async {
      final body = _body.text.trim();
      final sent = await act(done: 'Sent. We look at every ad before it runs.', changes: ['promotions'], () async {
        await ref.read(apiProvider).form<Object?>(
          '/promotions/ads',
          fields: {'company': _company.text.trim(), 'linkUrl': '$link', 'headline': _headline.text.trim(), if (body.isNotEmpty) 'body': body, 'days': '$_days'},
          files: [partOf('image', _picture!)],
        );
      });
      if (!sent || !mounted) return;
      for (final text in [_company, _headline, _body]) {
        text.clear();
      }
      _link.text = 'https://';
      setState(() => _picture = null);
    });
  }

  @override
  Widget build(BuildContext context) => Stacked([
        Text('For art shops, galleries, schools and events. The picture must be made by people, like everything on Tulio. Its days start once we approve it.', style: context.text(14, colour: context.c.ink2)),
        Grid(columns: context.isWide ? 2 : 1, children: [
          Field(label: 'Company', child: TextBox(controller: _company, maxLength: 80, capitals: TextCapitalization.words)),
          Field(label: 'Link', child: TextBox(controller: _link, maxLength: 500, keyboard: TextInputType.url)),
        ]),
        Field(label: 'Headline', child: TextBox(controller: _headline, maxLength: 90, capitals: TextCapitalization.sentences)),
        Field(label: 'Text (optional)', child: TextBox(controller: _body, lines: 2, maxLines: 4, maxLength: 200, capitals: TextCapitalization.sentences)),
        Field(
          group: true,
          label: 'Picture',
          hint: 'Shown 4 wide by 3 high.',
          child: Stacked(gap: 12, [
            if (_picture case final p?)
              Align(
                alignment: Alignment.centerLeft,
                child: SizedBox(width: 208, height: 156, child: ClipRRect(borderRadius: BorderRadius.circular(16), child: Image.memory(p.bytes, cacheWidth: 600, fit: BoxFit.cover, semanticLabel: 'Your ad’s picture'))),
              ),
            Align(alignment: Alignment.centerLeft, child: Button(_picture == null ? 'Choose a picture' : 'Another picture', small: true, kind: Btn.soft, icon: const Ico(TIcons.upload, size: 16), onTap: _pick)),
          ]),
        ),
        DaysPicker(days: _days, day: widget.pricing.cost(Charge.adDay), onChanged: (d) => setState(() => _days = d)),
        Align(alignment: Alignment.centerLeft, child: Button('Send for review', busy: busy, onTap: _send)),
      ]);
}
