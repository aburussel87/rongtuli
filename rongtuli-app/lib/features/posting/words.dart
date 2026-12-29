import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/data/json.dart';
import '../../widgets/icons.dart';

/// What the buyer ends up with.
enum WorkForm {
  hardCopy('HARD_COPY', 'Hard copy', TIcons.box),
  digital('DIGITAL', 'Digital original', TIcons.keyIcon);

  const WorkForm(this.code, this.label, this.icon);
  final String code, label;
  final TulioIcon icon;

  static WorkForm? of(Object? code) => values.where((f) => f.code == code).firstOrNull;
}

typedef FormWords = ({String label, String note, String means, String toMake});

/// The website's words for posting a job or asking for a commission: `node tool/sync_content.mjs` copies them.
class PostingWords {
  PostingWords.fromJson(Json j)
      : title = (j['forms'] as Json)['title'] as String,
        note = (j['forms'] as Json)['note'] as String,
        forms = {for (final f in WorkForm.values) f: _form((j['forms'] as Json)[f.code] as Json)},
        jobSteps = ((j['steps'] as Json)['job'] as List).cast(),
        commissionSteps = ((j['steps'] as Json)['commission'] as List).cast(),
        tips = {for (final f in WorkForm.values) f: [for (final t in ((j['tips'] as Json)[f.code] as List).cast<List<Object?>>()) (name: t[0]! as String, line: t[1]! as String)]},
        clear = (j['clear'] as List).cast();

  static FormWords _form(Json f) => (label: f['label'] as String, note: f['note'] as String, means: f['means'] as String, toMake: f['toMake'] as String);

  final String title, note;
  final Map<WorkForm, FormWords> forms;
  final List<String> jobSteps, commissionSteps, clear;

  /// Things to add to a description at a tap.
  final Map<WorkForm, List<({String name, String line})>> tips;
}

final postingProvider = FutureProvider<PostingWords>((_) async => PostingWords.fromJson(jsonDecode(await rootBundle.loadString('assets/content/posting.json')) as Json));
