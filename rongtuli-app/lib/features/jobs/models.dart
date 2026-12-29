import '../../core/data/json.dart';
import '../../widgets/ui/pill.dart';
import '../artists/experience_badge.dart';
import '../artworks/models.dart';
import '../posting/words.dart';

class Job {
  Job.fromJson(Json j)
      : id = j['id'] as String,
        title = j['title'] as String,
        description = j['description'] as String,
        category = j['category'] as String,
        budgetMinCents = j['budgetMinCents'] as int,
        budgetMaxCents = j['budgetMaxCents'] as int,
        deadline = dayIn(j['deadline'])!,
        form = WorkForm.of(j['form']),
        neededBy = dayIn(j['neededBy']),
        createdAt = dateOf(j['createdAt'])!,
        poster = authorOf(j['poster'] as Json),
        status = j['status'] as String? ?? 'OPEN',
        applicationCount = j['applicationCount'] as int? ?? 0,
        openSpots = j['openSpots'] as int? ?? 0,
        acceptsApplications = j['acceptsApplications'] as bool? ?? false;

  final String id, title, description, category, status;
  final int budgetMinCents, budgetMaxCents, applicationCount, openSpots;

  /// Last day to apply.
  final DateTime deadline;
  final DateTime? neededBy;
  final DateTime createdAt;

  /// Null: posted before there was a difference.
  final WorkForm? form;
  final Author poster;
  final bool acceptsApplications;

  /// Whole days until the last day to apply, counting today as 0.
  int get daysLeft {
    final now = DateTime.now();
    return DateTime.utc(deadline.year, deadline.month, deadline.day).difference(DateTime.utc(now.year, now.month, now.day)).inDays;
  }

  Pill get pill => switch (status) {
        'REMOVED' => const Pill('Removed', tone: Tone.bad),
        'FILLED' => const Pill('Artist chosen', tone: Tone.info),
        'OPEN' when acceptsApplications => const Pill('Open', tone: Tone.good),
        'OPEN' when openSpots == 0 => const Pill('Spots taken'),
        _ => const Pill('Closed'),
      };
}

/// An artist's offer.
class Application {
  Application.fromJson(Json j)
      : id = j['id'] as String,
        message = j['message'] as String,
        priceCents = j['priceCents'] as int,
        dueDate = dayIn(j['dueDate']),
        deliveryDays = j['deliveryDays'] as int? ?? 0,
        experience = maybe(j['experience'], experienceOf),
        status = j['status'] as String,
        commissionId = j['commissionId'] as String?,
        artist = maybe(j['artist'], authorOf),
        rating = j['rating'] as num?,
        reviewCount = j['reviewCount'] as int? ?? 0,
        job = maybe(j['job'], Job.fromJson);

  final String id, message, status;
  final int priceCents, reviewCount, deliveryDays;
  final DateTime? dueDate;
  final String? commissionId;

  /// Only for the poster.
  final Author? artist;
  final num? rating;
  final Experience? experience;

  /// Only among my own applications.
  final Job? job;

  Pill get pill => switch (status) {
        'CHOSEN' => const Pill('You were chosen', tone: Tone.good),
        'WITHDRAWN' => const Pill('Withdrawn'),
        _ => const Pill('Applied', tone: Tone.info),
      };
}

class JobDetail extends Job {
  JobDetail.fromJson(super.j)
      : isPoster = j['isPoster'] as bool,
        removedNote = j['removedNote'] as String?,
        creditsNeeded = j['creditsPerApplication'] as int,
        myApplication = maybe(j['myApplication'], Application.fromJson),
        myCredits = j['myCredits'] as int? ?? 0,
        applications = listOf(j['applications'], Application.fromJson),
        canReopen = j['canReopen'] as bool? ?? false,
        super.fromJson();

  final bool isPoster, canReopen;
  final String? removedNote;
  final int creditsNeeded, myCredits;
  final Application? myApplication;
  final List<Application> applications;
}
