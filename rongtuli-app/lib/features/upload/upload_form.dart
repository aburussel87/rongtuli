import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/files.dart';
import '../../core/format.dart';
import '../../core/providers.dart';
import '../../core/theme/screen.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/data.dart';
import '../artworks/models.dart';
import '../auth/gate.dart';
import 'detail_fields.dart';
import 'display_options.dart';
import 'draft.dart';
import 'image_panel.dart';
import 'last_look.dart';
import 'publish_options.dart';
import 'sale_options.dart';
import 'sent_copy.dart';

/// The form and saving it.
class UploadForm extends ConsumerStatefulWidget {
  const UploadForm(this.d, {super.key, required this.existing, required this.onSaving});
  final ArtworkDraft d;

  /// The artwork being edited. Null: a new one.
  final ArtworkDetail? existing;
  final ValueChanged<bool> onSaving;

  @override
  ConsumerState<UploadForm> createState() => _UploadFormState();
}

class _UploadFormState extends ConsumerState<UploadForm> with Acting {
  /// What is happening now, for the button.
  String? _step;

  /// Set as soon as a new artwork is stored: trying again after a failed picture must not make a second one.
  late String? _id = widget.existing?.id;
  bool get _published => widget.existing?.status == 'PUBLISHED';

  void _say(String step) {
    if (mounted) setState(() => _step = step);
  }

  Future<void> _sendArtworkFile(String id) async {
    final (d, file) = (widget.d, widget.d.artworkFile);
    if (file == null || !d.sellsDigital) return;
    _say('Uploading the artwork file…');
    await ref.read(apiProvider).form<Object?>('/artworks/$id/download-file', files: [partOf('file', file)]);
    d.set(() {
      d.artworkFile = null;
      d.hasDownloadFile = true;
    });
  }

  Future<void> _send(Json body, {required bool publish}) async {
    final (d, api) = (widget.d, ref.read(apiProvider));
    // Before the change is saved: a published work can't be for download without its file.
    if (_id case final id?) await _sendArtworkFile(id);
    _say('Saving…');
    final art = _id == null ? await api.post<Json>('/artworks', body) : await api.patch<Json>('/artworks/$_id', body);
    final id = _id = art['id'] as String;
    if (d.files.isNotEmpty) {
      _say('Uploading ${count(d.files.length, 'image')}…');
      final parts = [for (final f in d.files) partOf('images', (await copyToSend(f, asIs: d.look.asIs)).file)];
      await api.form<Object?>('/artworks/$id/images', files: parts, onProgress: (done) => _say('Uploading ${count(parts.length, 'image')}… ${(done * 100).round()}%'));
      d.set(() => d.files = const []);
    }
    await _sendArtworkFile(id);
    if (publish && art['status'] != 'PUBLISHED') {
      _say('Publishing…');
      await api.post<Object?>('/artworks/$id/publish');
    }
    if (!d.look.asIs) await rememberLook(ref.read(prefsProvider), d.look);
    ref.invalidate(artworkProvider);
    if (mounted) context.pushReplacement('/art/${art['slug']}');
  }

  Future<void> _save({required bool publish}) async {
    final d = widget.d;
    final Json body;
    try {
      d.check(publish: publish);
      body = d.toJson();
    } on FormProblem catch (e) {
      wrong([e.message]);
      return;
    }
    Future<void> run() async {
      widget.onSaving(true);
      final saved = await act(what: publish ? 'publish' : 'draft', done: publish && !_published ? 'Published! Your followers can see it now.' : 'Saved', changes: ['artworks', 'plan'], () => _send(body, publish: publish));
      if (mounted && !saved) widget.onSaving(false);
    }

    return (body['listings'] as List).isEmpty ? run() : requireAdult(context, ref, run);
  }

  Future<void> _remove(String imageId) => act(what: 'remove', changes: ['artworks'], () async {
        final d = widget.d;
        await ref.read(apiProvider).delete<Object?>('/artworks/$_id/images/$imageId');
        d.set(() => d.images = [for (final i in d.images) if (i.id != imageId) i]);
      });

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: widget.d,
        builder: (context, _) {
          final d = widget.d;
          final pictures = ImagePanel(d, onRemove: _remove);
          final fields = Stacked([
            DetailFields(d),
            SaleOptions(d),
            DisplayOptions(d),
            PublishOptions(d),
            Row(spacing: 12, children: [
              Expanded(child: Button(doing('publish') ? (_step ?? 'Saving…') : (_published ? 'Save changes' : 'Publish'), height: 48, wide: true, busy: doing('publish'), onTap: busy ? null : () => _save(publish: true))),
              if (!_published) Button('Save draft', kind: Btn.soft, height: 48, busy: doing('draft'), onTap: busy ? null : () => _save(publish: false)),
            ]),
          ]);
          return context.isLaptop
              ? Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 32, children: [Expanded(flex: 9, child: pictures), Expanded(flex: 11, child: fields)])
              : Stacked(gap: 32, [pictures, fields]);
        },
      );
}
