import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/save_file.dart';
import 'data/models.dart';
import 'widgets.dart';

/// Saves a chat's photo or file.
Future<void> saveAttachment(WidgetRef ref, String chat, Attachment a) => saveFile(ref, attachmentPath(chat, a), name: a.name, large: a.size > 1024 * 1024);
