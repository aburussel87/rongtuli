import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api/api.dart';
import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/providers.dart';
import '../artworks/models.dart';
import 'experience_badge.dart';

class CommissionPackage {
  CommissionPackage.fromJson(Json j)
      : id = j['id'] as String,
        name = j['name'] as String,
        description = j['description'] as String?,
        priceCents = j['priceCents'] as int,
        turnaroundDays = j['turnaroundDays'] as int;

  final String id, name;
  final String? description;
  final int priceCents, turnaroundDays;
}

class Profile {
  Profile.fromJson(Json j)
      : id = j['id'] as String,
        username = j['username'] as String,
        displayName = j['displayName'] as String,
        bio = j['bio'] as String?,
        location = j['location'] as String?,
        avatarUrl = j['avatarUrl'] as String?,
        bannerUrl = j['bannerUrl'] as String?,
        joinedAt = dateOf(j['joinedAt'])!,
        isMe = j['isMe'] as bool,
        isFollowing = j['isFollowing'] as bool,
        works = (j['stats'] as Json)['works'] as int,
        followers = (j['stats'] as Json)['followers'] as int,
        following = (j['stats'] as Json)['following'] as int,
        sales = (j['stats'] as Json)['sales'] as int,
        rating = (j['stats'] as Json)['rating'] as num?,
        reviewCount = (j['stats'] as Json)['reviewCount'] as int,
        experience = maybe(j['experience'], experienceOf),
        commissionsOpen = (j['commissions'] as Json)['open'] as bool,
        slotsLeft = (j['commissions'] as Json)['slotsLeft'] as int,
        replyDays = (j['commissions'] as Json)['replyDays'] as int,
        packages = listOf((j['commissions'] as Json)['packages'], CommissionPackage.fromJson);

  final String id, username, displayName;
  final String? bio, location, avatarUrl, bannerUrl;
  final DateTime joinedAt;
  final bool isMe, isFollowing, commissionsOpen;
  final int works, followers, following, sales, reviewCount, slotsLeft, replyDays;
  final num? rating;
  final Experience? experience;
  final List<CommissionPackage> packages;
}

class Review {
  Review.fromJson(Json j)
      : rating = j['rating'] as num,
        body = j['body'] as String,
        kind = j['kind'] as String,
        author = (j['author'] as Json?)?['displayName'] as String?;

  final num rating;
  final String body, kind;
  final String? author;
}

final profileProvider = FutureProvider.autoDispose.family<Profile, String>((ref, username) async => Profile.fromJson(await ref.fetch('/artists/$username')));

final reviewsProvider = FutureProvider.autoDispose
    .family<List<Review>, ({String username, int limit})>((ref, q) async => listOf((await ref.fetch<Json>('/artists/${q.username}/reviews${qs({'limit': q.limit})}'))['data'], Review.fromJson));

/// `tab`: works or for-sale.
final profileWorksProvider = AsyncNotifierProvider.autoDispose.family<PagedNotifier<ArtworkCard>, Paged<ArtworkCard>, ({String username, String tab})>(
    (q) => PagedNotifier('/artists/${q.username}/artworks', {'tab': q.tab, 'limit': 18}, ArtworkCard.fromJson, (a) => a.id));

final openArtistsProvider =
    FutureProvider.autoDispose<List<ArtistSummary>>((ref) async => listOf((await ref.fetch<Json>('/artists?commissionsOpen=true&limit=12'))['data'], ArtistSummary.fromJson));

final suggestionsProvider = FutureProvider.autoDispose<List<ArtistSummary>>((ref) async => listOf(await ref.fetch<List>('/artists/suggestions'), ArtistSummary.fromJson));

/// Asked again on every visit: following happens all over the app.
final followingProvider = FutureProvider.autoDispose<List<ArtistSummary>>((ref) async => listOf(await ref.watch(apiProvider).get<List>('/me/following'), ArtistSummary.fromJson));
