import '../../../core/data/json.dart';
import '../../../core/session.dart';
import '../../artists/data.dart';
import '../../artworks/models.dart';
import '../draft.dart';

/// The artwork page as somebody else would get it, made from the form. `missing`: what keeps a part of it
/// from being for sale.
({ArtworkDetail art, List<String> missing}) asVisitorsSee(ArtworkDraft d, {required Me me, Profile? profile, ArtworkDetail? stored}) {
  final (:listings, :missing) = d.listingsSoFar();
  String? some(String text) => text.trim().isEmpty ? null : text.trim();
  Json listing(int i, Json l) {
    final before = stored?.listings.where((s) => s.id == l['id']).firstOrNull;
    final edition = l['type'] == 'PRINT' ? l['editionSize'] as int? : 1;
    return {
      ...l,
      'id': l['id'] ?? 'new-$i',
      'editionSize': edition,
      // What was sold before stays sold, also with another edition.
      'remaining': edition == null ? null : (edition - _sold(before)).clamp(0, edition),
      'available': before?.available ?? true,
    };
  }

  final art = ArtworkDetail.fromJson({
    'id': stored?.id ?? 'preview',
    'slug': stored?.slug ?? 'preview',
    'title': some(d.title.text) ?? 'Your title',
    'description': some(d.description.text),
    'category': d.category,
    'medium': some(d.medium.text) ?? '—',
    'size': some(d.size.text),
    'year': int.tryParse(d.year.text.trim()),
    'tags': [
      for (final tag in d.tags.text.split(','))
        if (some(tag.trim().replaceFirst('#', '')) case final tag?) tag.toLowerCase(),
    ],
    'madeHow': d.byHand ? 'BY_HAND' : 'DIGITAL_BY_ME',
    'aiGenerated': !d.byHand && d.ai,
    'licence': d.licence,
    'shipsFrom': d.shipsFromPlace?.areaText ?? some(d.shipsFrom),
    'shippingDays': d.shippingDays,
    'allowComments': d.allowComments,
    'isMature': d.isMature,
    'status': 'PUBLISHED',
    'freeDownload': d.freeDownload && !d.locked,
    'hasDownloadFile': d.hasDownloadFile,
    'original': d.locked ? {'size': stored?.original?.size ?? 0, 'isMine': false, 'sold': stored?.original?.sold ?? false} : null,
    'images': const [],
    'artist': {
      'id': me.id,
      'username': me.username,
      'displayName': me.displayName,
      'avatarUrl': me.avatarUrl,
      'location': profile?.location,
      'commissionsOpen': me.commissionsOpen,
      'followerCount': profile?.followers ?? 0,
      'commissionFromCents': profile?.packages.firstOrNull?.priceCents,
    },
    'listings': [for (final (i, l) in listings.indexed) listing(i, l)],
    'likeCount': stored?.likeCount ?? 0,
    'commentCount': stored?.commentCount ?? 0,
    'moreFromArtist': const [],
  });
  return (art: art, missing: missing);
}

int _sold(Listing? l) => l == null || l.editionSize == null ? 0 : l.editionSize! - (l.remaining ?? l.editionSize!);
