import '../../core/pricing.dart';

/// One part of a policy's text. All text understands [Prose]'s links, bold and "==still to decide==".
sealed class Block {
  const Block();
}

class Words extends Block {
  const Words(this.text);
  final String text;
}

class Heading extends Block {
  const Heading(this.text, [this.anchor]);
  final String text;

  /// The name links lead to: "/legal/selling#promoted".
  final String? anchor;
}

class Points extends Block {
  const Points(this.items, {this.numbered = false});
  final List<String> items;
  final bool numbered;
}

/// A cell is text, or a [Cost] for one day.
class Rows extends Block {
  const Rows(this.head, this.rows);
  final List<String> head;
  final List<List<Object>> rows;
}

/// A policy page. Pages about money are written from the current prices (`priced`), so they can't disagree
/// with checkout.
class Policy {
  const Policy(this.title, this.summary, this.body) : priced = null;
  const Policy.priced(this.title, this.summary, this.priced) : body = const [];
  final String title, summary;
  final List<Block> body;
  final List<Block> Function(Pricing)? priced;
}
