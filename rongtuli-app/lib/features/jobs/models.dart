import '../../core/data/json.dart';
import '../artworks/models.dart';

class Job {
  Job.fromJson(Json j)
      : id = j['id'] as String,
        title = j['title'] as String,
        description = j['description'] as String,
        category = j['category'] as String,
        budgetMinCents = j['budgetMinCents'] as int,
        budgetMaxCents = j['budgetMaxCents'] as int,
        deadline = dateOf(j['deadline']),
        createdAt = dateOf(j['createdAt'])!,
        poster = authorOf(j['poster'] as Json),
        acceptsApplications = j['acceptsApplications'] as bool? ?? false;

  final String id, title, description, category;
  final int budgetMinCents, budgetMaxCents;
  final DateTime? deadline;
  final DateTime createdAt;
  final Author poster;
  final bool acceptsApplications;
}
