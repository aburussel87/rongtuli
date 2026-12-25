import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/pricing.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';

const _email = '[support@tulio.bd](mailto:support@tulio.bd)';

List<(String, String)> _answers(Pricing p) => [
      ('What is Tulio?', 'Tulio is an online marketplace and community for independent artists, based in Bangladesh and open to artists and art lovers everywhere. Artists share their work, sell originals, prints and digital downloads, and take commissions. Only human-made art is allowed. [More about Tulio](/about).'),
      ('Is AI-generated art allowed on Tulio?', 'No. Every piece on Tulio must be made by the artist who posts it. If you find AI-generated art, report it with the flag button on the artwork.'),
      ('How much does Tulio charge artists?', 'The artist plan is ${p.planPrice}. ${p.feeSentence} See [all prices](/pricing).'),
      ('Who owns the copyright to art posted on Tulio?', 'The artist does. Posting or selling on Tulio never transfers copyright, and Tulio never trains AI on your work.'),
      ('How do I sell my art?', 'Your first ${p.freeArtworks} artworks are free; for more you need the [artist plan](/pricing). Tap [Upload](/upload), add your images and details, and switch on “Original”, “Prints” or “Digital download” under Offer for sale. You’ll be asked once to confirm you’re 18 or older.'),
      ('How do commissions work?', 'Send a request from an artist’s profile. They reply with a price and date. Accept and pay, approve the sketch, then confirm the finished piece to get the full file. Tulio holds your payment until you confirm. See the [commission rules](/legal/commissions).'),
      ('When do I get paid?', 'When the buyer confirms, or ${count(p.autoConfirmDays, 'day')} after delivery if they say nothing. Follow it in [Studio → Payouts](/studio/payouts).'),
      ('What is Tulio Protect?', 'When you buy, Tulio holds your payment and releases it to the artist only when you confirm that everything is as agreed. If it isn’t, open a case and we decide. [How it works](/legal/protect).'),
      ('Can I pay or agree a deal outside Tulio?', 'It is at your own risk. Tulio can’t hold the money, look at evidence or refund you, and repeated attempts can close an account. [Read why](/legal/protect#off-platform).'),
      ('How does the jobs board work?', 'Post what you need for free on [Jobs](/jobs). Artists apply with a price and a date, and the one you choose starts a normal commission, protected like any other.'),
      ('Where is my download?', 'Open the order in [My orders](/orders) and tap “Download full-size file”.'),
      ('My order hasn’t arrived or is damaged', 'Message the artist first from the order page. If you can’t agree, open a case before you confirm the order. Read the [refund policy](/legal/refunds).'),
      ('I found AI art or stolen work', 'Use the flag button on the artwork, comment or profile. Copyright owners can also follow the [takedown process](/legal/copyright).'),
      ('How do I sign in? Is there a password?', 'No passwords. On the sign-in page, choose Continue with Google, or enter your email and we send you a one-time code. The first time, this creates your account.'),
      ('How do I contact Tulio support?', 'Email $_email. A person reads every message. For a problem with an order, message the artist first from the order page.'),
      ('How do I close my account?', 'Go to [Settings](/settings) and choose Close account.'),
    ];

class HelpPage extends ConsumerWidget {
  const HelpPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => PageBody.of(
        child: Stacked([
          const PageHeader(title: 'Help', note: 'Quick answers to common questions.'),
          Prose('Still stuck? Email $_email.', colour: context.c.muted),
          Loaded(
            ref.watch(pricingProvider),
            retry: () => ref.invalidate(pricingProvider),
            builder: (Pricing p) => Stacked(gap: 12, [for (final (question, answer) in _answers(p)) _Answer(question, answer)]),
          ),
        ]),
      );
}

class _Answer extends StatefulWidget {
  const _Answer(this.question, this.answer);
  final String question, answer;

  @override
  State<_Answer> createState() => _AnswerState();
}

class _AnswerState extends State<_Answer> {
  bool _open = false;

  @override
  Widget build(BuildContext context) => TulioCard(
        padding: EdgeInsets.zero,
        child: Stacked(gap: 0, [
          Semantics(
            expanded: _open,
            child: Tap(
              radius: cardRadius,
              onTap: () => setState(() => _open = !_open),
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Row(spacing: 12, children: [
                  Expanded(child: Text(widget.question, style: context.text(16, weight: 700))),
                  AnimatedRotation(turns: _open ? 0.125 : 0, duration: const Duration(milliseconds: 150), child: Ico(TIcons.plus, size: 16, colour: context.c.muted)),
                ]),
              ),
            ),
          ),
          if (_open) Padding(padding: const EdgeInsets.fromLTRB(20, 0, 20, 20), child: Prose(widget.answer, size: 16, colour: context.c.ink2)),
        ]),
      );
}
