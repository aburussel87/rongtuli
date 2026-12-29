import 'dart:math' show max;

import 'package:flutter/widgets.dart';

import '../../core/site_settings.dart';
import '../../core/data/json.dart';
import '../../core/files.dart';
import '../../core/money.dart';
import '../address/data.dart';
import '../artworks/models.dart';
import '../artworks/picture_look.dart';
import '../commissions/quote_form.dart' show inTaka;

/// Something is missing or wrong in a form. `message` is written for people.
class FormProblem implements Exception {
  const FormProblem(this.message);
  final String message;

  @override
  String toString() => message;
}

String _taka(int? paisa) => paisa == null ? '' : inTaka(paisa);

/// One size of print.
class PrintDraft {
  PrintDraft([String name = 'Giclée print, A3'])
      : id = null,
        details = 'Cotton rag paper · signed',
        name = TextEditingController(text: name),
        price = TextEditingController(),
        shipping = TextEditingController(),
        edition = TextEditingController(text: '50');
  PrintDraft.of(Listing l)
      : id = l.id,
        details = l.details ?? '',
        name = TextEditingController(text: l.name),
        price = TextEditingController(text: _taka(l.priceCents)),
        shipping = TextEditingController(text: _taka(l.shippingCents)),
        edition = TextEditingController(text: '${l.editionSize ?? ''}');

  final String? id;
  final String details;
  final TextEditingController name, price, shipping, edition;

  void dispose() {
    for (final text in [name, price, shipping, edition]) {
      text.dispose();
    }
  }
}

/// Everything filled in on the upload page.
class ArtworkDraft extends ChangeNotifier {
  ArtworkDraft({this.look = PictureLook.usual}) {
    year.text = '${DateTime.now().year}';
    prints.add(PrintDraft());
  }

  ArtworkDraft.of(ArtworkDetail a) : look = a.look ?? PictureLook.usual {
    title.text = a.title;
    description.text = a.description ?? '';
    medium.text = a.medium;
    size.text = a.size ?? '';
    year.text = '${a.year ?? ''}';
    tags.text = a.tags.join(', ');
    shipsFrom = a.shipsFrom ?? '';
    shipsFromPlace = a.shipsFromPlace;
    category = a.category;
    byHand = a.byHand;
    ai = a.aiGenerated;
    checked = a.checked;
    reviewNote = a.reviewNote;
    licence = a.licence;
    shippingDays = a.shippingDays;
    allowComments = a.allowComments;
    isMature = a.isMature;
    freeDownload = a.freeDownload;
    images = a.images;
    hasDownloadFile = a.hasDownloadFile;
    hasOriginal = a.original != null;
    published = a.published;
    for (final l in a.listings) {
      switch (l.type) {
        case 'ORIGINAL':
          sellsOriginal = true;
          _originalId = l.id;
          originalPrice.text = _taka(l.priceCents);
          originalShipping.text = _taka(l.shippingCents);
          returnDays.text = '${l.returnDays ?? ''}';
        case 'DIGITAL':
          sellsDigital = true;
          _digitalId = l.id;
          digitalPrice.text = _taka(l.priceCents);
          commercial = l.commercialLicence;
        default:
          sellsPrints = true;
          prints.add(PrintDraft.of(l));
      }
    }
    if (prints.isEmpty) prints.add(PrintDraft());
  }

  final title = TextEditingController(), description = TextEditingController(), medium = TextEditingController(), size = TextEditingController();
  final year = TextEditingController(), tags = TextEditingController();
  final originalPrice = TextEditingController(), originalShipping = TextEditingController(), returnDays = TextEditingController(), digitalPrice = TextEditingController();
  final prints = <PrintDraft>[];

  String category = 'PAINTING', licence = 'PERSONAL';
  String? _originalId, _digitalId, shippingDays;
  /// `shipsFrom`: text from before the address was chosen in steps.
  String shipsFrom = '';
  Place? shipsFromPlace;
  bool byHand = true, ai = false, sellsOriginal = false, sellsPrints = false, sellsDigital = false, commercial = false;
  bool allowComments = true, isMature = false, freeDownload = false;
  PictureLook look;

  /// Whether it passed its check, and why our team turned it down.
  bool checked = false;
  String? reviewNote;

  /// Who looks at it before it is public. `usual`: the site's setting. AI-generated work is labelled
  /// instead, and whoever was turned down before is checked by our team.
  ArtworkCheck checkBy(ArtworkCheck usual) => (!byHand && ai) || (checked && files.isEmpty) ? ArtworkCheck.auto : (reviewNote == null ? usual : ArtworkCheck.staff);

  /// Pictures already on Tulio, and those chosen now.
  List<ArtImage> images = const [];
  List<PickedFile> files = const [];

  /// The full-size file of digital work. It is locked on this device before it is sent.
  PickedFile? artworkFile;
  bool hasDownloadFile = false, hasOriginal = false, published = false;

  /// Digital work has a locked original. What was published before there were any stays as it was.
  bool get locked => hasOriginal || artworkFile != null || (!byHand && !published);

  /// Visitors see a small copy with a watermark all over it.
  bool get paid => locked || sellsDigital;

  /// Of work whose original is locked, visitors see at most this many pixels, and Tulio gets no more.
  static const lockedSize = 1200;
  int get side => locked ? lockedSize : PictureLook.maxSize;

  /// Next to the main picture, which is the first one.
  static const mostSupporting = 4;

  /// How many more pictures fit. Older work can have more than fit now.
  int get room => max(0, 1 + mostSupporting - images.length - files.length);

  /// Puts a new picture first. Next to stored ones it gets its place when it is saved.
  void makeMain(PickedFile file) => set(() => files = [file, for (final f in files) if (f != file) f]);

  /// Changes something and shows it.
  void set(VoidCallback change) {
    change();
    notifyListeners();
  }

  bool _gone = false;
  @override
  void notifyListeners() {
    if (!_gone) super.notifyListeners();
  }

  @override
  void dispose() {
    _gone = true;
    for (final text in [title, description, medium, size, year, tags, originalPrice, originalShipping, returnDays, digitalPrice]) {
      text.dispose();
    }
    for (final p in prints) {
      p.dispose();
    }
    super.dispose();
  }

  /// Throws the first [FormProblem] found.
  void check({required bool publish}) {
    void unless(bool good, String message) => good ? null : throw FormProblem(message);
    final years = year.text.trim();
    if (publish) unless(files.isNotEmpty || images.isNotEmpty, 'Add at least one image before publishing.');
    unless(title.text.trim().length >= 2, 'Give your artwork a title');
    unless(medium.text.trim().length >= 2, 'Fill in the medium, e.g. “Gouache on panel”');
    unless(years.isEmpty || RegExp(r'^\d{4}$').hasMatch(years), 'Write the year with 4 digits');
    unless(look.validSize, 'The picture size must be between ${PictureLook.minSize} and ${PictureLook.maxSize} pixels.');
    unless(!publish || !paid || artworkFile != null || hasOriginal || hasDownloadFile, 'Add the original file under “Your original, locked”.');
  }

  static int _price(TextEditingController text, String what) {
    final paisa = toPaisa(text.text);
    return paisa == null || paisa < 1000 ? throw FormProblem('Enter a price of at least ৳10 for $what') : paisa;
  }

  static int _shipping(TextEditingController text, String what) =>
      text.text.trim().isEmpty ? 0 : (toPaisa(text.text) ?? (throw FormProblem('Enter the shipping for $what in taka, or leave it empty')));

  static int? _number(TextEditingController text, String what) {
    final written = text.text.trim();
    if (written.isEmpty) return null;
    final n = int.tryParse(written);
    return n == null || n < 1 ? throw FormProblem('$what must be a number, or empty') : n;
  }

  /// What is for sale. Throws a [FormProblem] when a price or name is missing.
  List<Json> listings() => [..._original(), ..._prints(), ..._digital()];

  /// The same, without the kinds that aren't filled in yet, and what is missing there.
  ({List<Json> listings, List<String> missing}) listingsSoFar() {
    final (ready, missing) = (<Json>[], <String>[]);
    for (final kind in [_original, _prints, _digital]) {
      try {
        ready.addAll(kind());
      } on FormProblem catch (e) {
        missing.add(e.message);
      }
    }
    return (listings: ready, missing: missing);
  }

  List<Json> _original() {
    final (measures, days) = (size.text.trim(), sellsOriginal ? _number(returnDays, 'Returns') : null);
    return [
      if (sellsOriginal)
        {
          'id': ?_originalId,
          'type': 'ORIGINAL',
          'name': 'Original, 1 of 1',
          'details': measures.isEmpty ? '1 of 1' : '$measures · 1 of 1',
          'priceCents': _price(originalPrice, 'the original'),
          'shippingCents': _shipping(originalShipping, 'the original'),
          'returnDays': ?days,
        },
    ];
  }

  List<Json> _prints() => [if (sellsPrints) for (final p in prints) _print(p)];

  List<Json> _digital() => [
        if (sellsDigital)
          {
            'id': ?_digitalId,
            'type': 'DIGITAL',
            'name': 'Digital original, 1 of 1',
            'details': commercial ? 'Ownership and full-size file · commercial licence' : 'Ownership and full-size file · personal use',
            'priceCents': _price(digitalPrice, 'the digital artwork'),
            'commercialLicence': commercial,
          },
      ];

  static Json _print(PrintDraft p) {
    final name = p.name.text.trim();
    if (name.isEmpty) throw const FormProblem('Give each print size a name, e.g. “Giclée print, A3”');
    return {
      'id': ?p.id,
      'type': 'PRINT',
      'name': name,
      if (p.details.trim().isNotEmpty) 'details': p.details.trim(),
      'priceCents': _price(p.price, name),
      'shippingCents': _shipping(p.shipping, name),
      'editionSize': ?_number(p.edition, 'The edition'),
    };
  }

  Json toJson() {
    String? some(TextEditingController text) => text.text.trim().isEmpty ? null : text.text.trim();
    return {
      'title': title.text.trim(),
      'description': ?some(description),
      'category': category,
      'medium': medium.text.trim(),
      'size': ?some(size),
      'year': ?int.tryParse(year.text.trim()),
      'tags': [for (final tag in tags.text.split(',')) if (tag.trim().isNotEmpty) tag.trim()],
      'madeHow': byHand ? 'BY_HAND' : 'DIGITAL_BY_ME',
      'aiGenerated': !byHand && ai,
      if (byHand || !ai) 'humanMadeConfirmed': true,
      'licence': licence,
      if (shipsFromPlace case final place?) 'shipsFromPlace': place.toJson() else if (shipsFrom.isNotEmpty) 'shipsFrom': shipsFrom,
      'shippingDays': ?shippingDays,
      'allowComments': allowComments,
      'isMature': isMature,
      ...look.toJson(),
      'freeDownload': freeDownload,
      'listings': listings(),
    };
  }
}
