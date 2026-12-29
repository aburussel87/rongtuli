import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../core/data/paged.dart';
import '../../core/providers.dart';
import 'models.dart';

typedef JobQuery = ({String q, String category, String form, String sort});

final jobBoardProvider = AsyncNotifierProvider.autoDispose
    .family<PagedNotifier<Job>, Paged<Job>, JobQuery>((query) => PagedNotifier('/jobs', {'q': query.q, 'category': query.category, 'form': query.form, 'sort': query.sort, 'limit': 20}, Job.fromJson, (j) => j.id, topics: const ['jobs']));

final myJobsProvider = FutureProvider.autoDispose<({List<Job> posted, List<Application> applied})>((ref) async {
  final j = await ref.fetch<Json>('/jobs/mine', topics: ['jobs']);
  return (posted: listOf(j['posted'], Job.fromJson), applied: listOf(j['applied'], Application.fromJson));
});

final jobProvider = FutureProvider.autoDispose.family<JobDetail, String>((ref, id) async => JobDetail.fromJson(await ref.fetch('/jobs/$id', topics: ['jobs', 'plan', 'prices'])));
