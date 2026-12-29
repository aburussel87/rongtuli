import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../core/pricing.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/questions.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';

const _email = '[support@tulio.bd](mailto:support@tulio.bd)';

List<(String, String)> _answers(Pricing p) => [
      ('What is Tulio?', 'Tulio is an online marketplace and community for independent artists, based in Bangladesh and open to artists and art lovers everywhere. Artists share their work, sell paintings, prints and digital originals, and take commissions. AI-generated art is always labelled. [More about Tulio](/about).'),
      ('Is AI-generated art allowed on Tulio?', 'Yes, if the artist says so when uploading. It then carries an “AI-generated” label. Other uploads can be checked, by an AI tool and by our team, before they go public. If you find AI art without the label, report it with the flag button on the artwork.'),
      ('How much does Tulio charge artists?', 'The artist plan is ${p.planPrice}. ${p.feeSentence} See [all prices](/pricing).'),
      ('Who owns the copyright to art posted on Tulio?', 'The artist does. Posting or selling on Tulio never transfers copyright, and Tulio never trains AI on your work.'),
      ('How do I sell my art?', 'Your first ${p.freeArtworks} artworks are free; for more you need the [artist plan](/pricing). Tap [Upload](/upload), add your images and details, and choose what to offer for sale: the original if you made it by hand, or the digital artwork and prints of it. You’ll be asked once to confirm you’re 18 or older.'),
      ('How do commissions work?', 'Send a request from an artist’s profile. They reply with a price and date. Accept and pay, approve the sketch, then confirm the finished piece: a hard copy sent to you, or a digital original you become the owner of. Tulio holds your payment until you confirm. [How it works, step by step](/learn/jobs).'),
      ('When do I get paid?', 'When the buyer confirms, or ${count(p.autoConfirmDays, 'day')} after delivery if they say nothing. Follow it in [Studio → Payouts](/studio/payouts).'),
      ('What is Tulio Protect?', 'When you buy, Tulio holds your payment and releases it to the artist only when you confirm that everything is as agreed. If it isn’t, open a case and we decide. [How it works](/legal/protect).'),
      ('Can I pay or agree a deal outside Tulio?', 'It is at your own risk. Tulio can’t hold the money, look at evidence or refund you, and repeated attempts can close an account. [Read why](/legal/protect#off-platform).'),
      ('How does the jobs board work?', 'Post what you need for free on [Jobs](/jobs). Artists apply with a price and a date, and the one you choose starts a normal commission, protected like any other. [How it works](/learn/jobs).'),
      ('What if a commission isn’t finished in time?', 'The artist can ask you for more time, and you decide. If the time runs out, you get your money back after 3 days, unless you give more time or one of you opens a case. [How the time is counted](/learn/jobs).'),
      ('How do I get a painting or a print I bought?', 'The artist sends it with tracking and you confirm when it has arrived. Until then we hold your payment. [How delivery works](/learn/delivery).'),
      ('What do I get when I buy a digital artwork?', 'You become its only owner. The seller transfers the locked original to you and you get your own key; theirs stops working. [How it changes owner](/learn/ownership).'),
      ('I lost my key. Can Tulio open my original?', 'No, nobody at Tulio can. A device that already has your keys goes on working, and there you can make a new recovery key in [Settings](/settings). [More about keys](/learn/ownership).'),
      ('Where is a file I bought before?', 'Open the order in [My orders](/orders). If it has a “Download full-size file” button, it still works.'),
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
            loader: const Skeleton(Shape.rows),
            retry: () => ref.invalidate(pricingProvider),
            builder: (Pricing p) => Questions(_answers(p)),
          ),
        ]),
      );
}
