import '../../core/data/json.dart';
import 'picture_look.dart';

class ArtistSummary {
  ArtistSummary.fromJson(Json j)
      : id = j['id'] as String,
        username = j['username'] as String,
        displayName = j['displayName'] as String,
        avatarUrl = j['avatarUrl'] as String?,
        location = j['location'] as String?,
        commissionsOpen = j['commissionsOpen'] as bool? ?? false,
        bio = j['bio'] as String?,
        followerCount = j['followerCount'] as int? ?? 0,
        isFollowing = j['isFollowing'] as bool? ?? false,
        commissionFromCents = j['commissionFromCents'] as int?;

  final String id, username, displayName;
  final String? avatarUrl, location, bio;
  final bool commissionsOpen, isFollowing;
  final int followerCount;
  final int? commissionFromCents;
}

class ArtImage {
  ArtImage.fromJson(Json j)
      : id = j['id'] as String?,
        url = j['url'] as String,
        width = j['width'] as int,
        height = j['height'] as int,
        adjustable = j['adjustable'] as bool? ?? true;

  /// Only for the artist. False: saved with its mark long ago, so the mark can't be changed.
  final bool adjustable;
  final String? id;
  final String url;
  final int width, height;
}

class ArtworkCard {
  ArtworkCard.fromJson(Json j)
      : id = j['id'] as String,
        slug = j['slug'] as String,
        title = j['title'] as String,
        description = j['description'] as String?,
        medium = j['medium'] as String,
        status = j['status'] as String,
        hiddenByPlan = j['hiddenByPlan'] as bool? ?? false,
        isMature = j['isMature'] as bool? ?? false,
        publishedAt = dateOf(j['publishedAt']),
        artist = ArtistSummary.fromJson(j['artist'] as Json),
        image = maybe(j['image'], ArtImage.fromJson),
        priceFromCents = j['priceFromCents'] as int?,
        badge = j['badge'] as String,
        primaryListing = maybe(j['primaryListing'], (l) => (type: l['type'] as String, priceCents: l['priceCents'] as int, editionSize: l['editionSize'] as int?)),
        likeCount = j['likeCount'] as int,
        commentCount = j['commentCount'] as int,
        liked = j['liked'] as bool? ?? false,
        saved = j['saved'] as bool? ?? false,
        suggested = j['suggested'] as bool? ?? false;

  final String id, slug, title, medium, status, badge;
  final String? description;
  final bool hiddenByPlan, isMature, liked, saved;

  /// Only in the feed: from an artist the member doesn't follow.
  final bool suggested;
  final DateTime? publishedAt;
  final ArtistSummary artist;
  final ArtImage? image;
  final int? priceFromCents;
  final ({String type, int priceCents, int? editionSize})? primaryListing;
  final int likeCount, commentCount;

  /// Height for its width: the picture's own, within limits.
  double get tileRatio => image == null ? 1 : (image!.height / image!.width).clamp(0.6, 1.6);

  String get listingLabel => switch (primaryListing!) {
        (type: 'ORIGINAL', priceCents: _, editionSize: _) => 'Original',
        (type: 'DIGITAL', priceCents: _, editionSize: _) => 'Digital download',
        (type: _, priceCents: _, :final editionSize) => 'Print${editionSize == null ? '' : ', edition of $editionSize'}',
      };
}

class Listing {
  Listing.fromJson(Json j)
      : id = j['id'] as String,
        type = j['type'] as String,
        name = j['name'] as String,
        details = j['details'] as String?,
        priceCents = j['priceCents'] as int,
        shippingCents = j['shippingCents'] as int? ?? 0,
        remaining = j['remaining'] as int?,
        available = j['available'] as bool,
        editionSize = j['editionSize'] as int?,
        commercialLicence = j['commercialLicence'] as bool? ?? false,
        returnDays = j['returnDays'] as int?;

  final String id, type, name;
  final String? details;
  final int priceCents, shippingCents;
  final int? remaining, editionSize, returnDays;
  final bool available, commercialLicence;
}

class ArtworkDetail {
  ArtworkDetail.fromJson(Json j)
      : id = j['id'] as String,
        slug = j['slug'] as String,
        title = j['title'] as String,
        description = j['description'] as String?,
        category = j['category'] as String,
        medium = j['medium'] as String,
        size = j['size'] as String?,
        year = j['year'] as int?,
        tags = (j['tags'] as List).cast<String>(),
        byHand = j['madeHow'] == 'BY_HAND',
        licence = j['licence'] as String,
        shipsFrom = j['shipsFrom'] as String?,
        shippingDays = j['shippingDays'] as String?,
        allowComments = j['allowComments'] as bool,
        isMature = j['isMature'] as bool,
        status = j['status'] as String,
        hiddenByPlan = j['hiddenByPlan'] as bool? ?? false,
        freeDownload = j['freeDownload'] as bool? ?? false,
        isOwner = j['isOwner'] as bool? ?? false,
        hasDownloadFile = j['hasDownloadFile'] as bool? ?? false,
        look = maybe(j['displaySize'] == null ? null : j, PictureLook.fromJson),
        images = listOf(j['images'], ArtImage.fromJson),
        artist = ArtistSummary.fromJson(j['artist'] as Json),
        listings = listOf(j['listings'], Listing.fromJson),
        likeCount = j['likeCount'] as int,
        commentCount = j['commentCount'] as int,
        liked = j['liked'] as bool? ?? false,
        saved = j['saved'] as bool? ?? false,
        moreFromArtist = listOf(j['moreFromArtist'], ArtworkCard.fromJson);

  final String id, slug, title, category, medium, licence, status;
  final String? description, size, shipsFrom, shippingDays;
  final int? year;
  final List<String> tags;
  final bool byHand, allowComments, isMature, hiddenByPlan, freeDownload, isOwner, hasDownloadFile, liked, saved;

  /// How its pictures are shown.
  final PictureLook? look;
  final List<ArtImage> images;
  final ArtistSummary artist;
  final List<Listing> listings;
  final int likeCount, commentCount;
  final List<ArtworkCard> moreFromArtist;
}

typedef Author = ({String id, String username, String displayName, String? avatarUrl});

/// Some lists leave the id out: then it is empty.
Author authorOf(Json j) => (id: j['id'] as String? ?? '', username: j['username'] as String, displayName: j['displayName'] as String, avatarUrl: j['avatarUrl'] as String?);

class Comment {
  Comment.fromJson(Json j)
      : id = j['id'] as String,
        body = j['body'] as String,
        createdAt = dateOf(j['createdAt'])!,
        author = authorOf(j['author'] as Json);

  final String id, body;
  final DateTime createdAt;
  final Author author;
}
