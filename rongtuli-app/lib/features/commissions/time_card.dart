import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../disputes/dispute_form.dart';
import '../posting/days.dart';
import '../posting/time_bar.dart';
import '../posting/words.dart';
import 'commission_work.dart' show commissionStep;
import 'data.dart';
import 'more_time.dart';

/// How much time is left for the work, and asking for or giving more of it.
class TimeCard extends ConsumerStatefulWidget {
  const TimeCard(this.c, {super.key});
  final CommissionDetail c;

  static bool shows(CommissionDetail c) => c.workDue != null && const ['ACCEPTED', 'IN_PROGRESS', 'SKETCH_REVIEW', 'COLOUR_PASS'].contains(c.status);

  @override
  ConsumerState<TimeCard> createState() => _TimeCardState();
}

class _TimeCardState extends ConsumerState<TimeCard> with Acting {
  CommissionDetail get c => widget.c;

  void _answer({required bool grant}) =>
      act(what: '$grant', () => commissionStep(ref, c.id, 'more-time/answer', grant ? 'The artist has more time now.' : 'The artist knows the date stays.', body: {'grant': grant}));
  void _more() => showModal<void>(context,
      title: c.isArtist ? 'Ask for more time' : 'Give more time', builder: (_) => MoreTimeForm(c, send: (Json body) => commissionStep(ref, c.id, 'more-time', c.isArtist ? 'Asked. The buyer decides.' : 'The artist has more time now.', body: body)));

  static String _left(int left) => switch (left) { -1 => 'The last day was yesterday', < 0 => 'The last day was ${-left} days ago', 0 => 'Today is the last day', _ => '${count(left, 'day')} left' };

  @override
  Widget build(BuildContext context) {
    final (ink, due, left) = (context.c, c.workDue!, daysTo(c.workDue!));
    final (over, urgent) = (c.isIncomplete, c.isIncomplete || left < 2);
    final used = c.startedAt == null ? 0 : -daysTo(c.startedAt!);
    final stretches = <Stretch>[
      if (used > 0) (label: 'So far', days: used, paint: 2),
      if (left > 0) (label: 'Left', days: left, paint: 1),
      if (c.deliveryDays > 0) (label: 'Delivery', days: c.deliveryDays, paint: 3),
    ];
    final until = dateText(c.caseUntil);
    final buttons = [
      if (c.can('askForTime') || c.can('giveTime')) Button(c.can('askForTime') ? 'Ask for more time' : 'Give more time', small: true, kind: over ? Btn.primary : Btn.soft, onTap: _more),
      if (over && c.can('dispute')) Button('Open a case', small: true, kind: Btn.ghost, onTap: () => openCase(context, selling: !c.isBuyer, about: {'commissionId': c.id})),
    ];
    return Container(
      foregroundDecoration: over ? BoxDecoration(borderRadius: BorderRadius.circular(cardRadius), border: Border.all(color: ink.bad.withValues(alpha: 0.4), width: 2)) : null,
      child: Panel(children: [
        Wrap(alignment: WrapAlignment.spaceBetween, crossAxisAlignment: WrapCrossAlignment.center, spacing: 16, runSpacing: 4, children: [
          Row(mainAxisSize: MainAxisSize.min, spacing: 8, children: [
            Ico(TIcons.clock, size: 20, colour: urgent ? ink.badText : ink.primaryText),
            Text(over ? 'Not finished in time' : 'Time for the work', style: context.text(16, weight: 700)),
          ]),
          if (!over) Text(_left(left), style: context.title(18, colour: left < 2 ? ink.badText : null)),
        ]),
        if (over)
          Semantics(
            liveRegion: true,
            child: Prose(
              '${c.isArtist ? 'The buyer gets their money back on $until, and you lose 50 points. Until then they can give you more time. If you think this is unfair, open a case and show what you have.' : 'You get your money back on $until. You don’t have to do anything. Until then you can give the artist more time, or open a case.'} [Learn more](/learn/jobs)',
              colour: ink.ink2,
            ),
          )
        else ...[
          TimeBar(stretches, end: c.form == WorkForm.hardCopy ? 'Sent by ${dateText(due)}, there by ${dateText(c.dueDate)}' : 'Finished by ${dateText(due)}'),
          if (c.status == 'SKETCH_REVIEW') Text('The time stands still while ${c.isArtist ? 'the buyer looks' : 'you look'} at the sketch.', style: context.text(14, colour: ink.muted)),
        ],
        if (c.asked case final asked?)
          Semantics(
            liveRegion: true,
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(color: ink.warnSoft, borderRadius: BorderRadius.circular(16)),
              child: Stacked(gap: 6, [
                Text(c.isArtist ? 'You asked for ${count(asked.days, 'more day')}.' : '${c.artist?.displayName ?? 'The artist'} asks for ${count(asked.days, 'more day')}.', style: context.text(14, weight: 700, colour: ink.warnText)),
                if (asked.reason case final why?) Text('“$why”', style: context.text(14)),
                Text(c.isArtist ? 'Without an answer the date stays as it is, so keep going.' : 'If you say no, the date stays. If it isn’t finished by then, you can get your money back.', style: context.text(14, colour: ink.ink2)),
                if (c.can('answerTime'))
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Wrap(spacing: 8, runSpacing: 8, children: [
                      Button('Agree', small: true, kind: Btn.good, busy: doing('true'), onTap: busy ? null : () => _answer(grant: true)),
                      Button('Keep the date', small: true, kind: Btn.ghost, busy: doing('false'), onTap: busy ? null : () => _answer(grant: false)),
                    ]),
                  ),
              ]),
            ),
          ),
        if (buttons.isNotEmpty) Wrap(spacing: 8, runSpacing: 8, children: buttons),
      ]),
    );
  }
}
