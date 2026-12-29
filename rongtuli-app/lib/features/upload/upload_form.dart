import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/files.dart';
import '../../core/format.dart';
import '../../core/providers.dart';
import '../../core/site_settings.dart';
import '../../core/theme/screen.dart';
import '../../core/toasts.dart';
import '../../core/vault/account_keys.dart';
import '../../widgets/painted/step_trail.dart';
import '../../widgets/ui/ui.dart';
import '../address/data.dart' show myPlaces;
import '../artworks/data.dart';
import '../artworks/models.dart';
import '../auth/gate.dart';
import '../keys/send_original.dart';
import '../keys/key_gate.dart';
import '../keys/written_key_card.dart';
import 'detail_fields.dart';
import 'display_options.dart';
import 'draft.dart';
import 'image_panel.dart';
import 'ownership/original_file.dart';
import 'ownership/ownership_intro.dart';
import 'last_look.dart';
import 'publish_options.dart';
import 'sale_options.dart';
import 'sent_copy.dart';
import 'steps/check_words.dart';
import 'steps/how_made.dart';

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

  /// Public, or on its way there.
  bool get _sent => (widget.existing?.public ?? false) || (widget.existing?.waiting ?? false);

  /// New work starts with the questions about how it was made.
  late bool _asking = widget.existing == null, _answered = widget.existing != null;

  @override
  void initState() {
    super.initState();
    if (widget.existing == null) _lastPlace();
  }

  /// New work is sent from where the last one was. Without it the form is simply empty.
  Future<void> _lastPlace() async {
    final d = widget.d;
    final from = await myPlaces(ref).then((m) => m.from, onError: (_) => null);
    if (mounted && from != null && d.shipsFromPlace == null) d.set(() => d.shipsFromPlace = from);
  }

  void _say(String step) {
    if (mounted) setState(() => _step = step);
  }

  /// The key of the original that was just locked, until its artist has written it down.
  String? _artworkKey;

  /// Where to go once everything is stored.
  String? _next;

  /// Locks the original here and sends it.
  Future<void> _sendOriginal(String id, AccountKeys? keys) async {
    final (d, file) = (widget.d, widget.d.artworkFile);
    if (file == null || keys == null) return;
    // Also when something goes wrong after this: the original is stored with this key.
    _artworkKey = await sendOriginal(ref.read(apiProvider), id, keys, file, _say);
    d.set(() {
      d.artworkFile = null;
      d.hasOriginal = true;
    });
  }

  Future<void> _send(Json body, AccountKeys? keys, {required bool publish}) async {
    final (d, api) = (widget.d, ref.read(apiProvider));
    // Before the change is saved: a published work can't be for sale without its file.
    if (_id case final id?) await _sendOriginal(id, keys);
    _say('Saving…');
    var art = _id == null ? await api.post<Json>('/artworks', body) : await api.patch<Json>('/artworks/$_id', body);
    final id = _id = art['id'] as String;
    // Before the pictures: those of locked work are kept smaller. Nothing happens when it was sent already.
    await _sendOriginal(id, keys);
    if (d.files.isNotEmpty) {
      _say('Uploading ${count(d.files.length, 'image')}…');
      final parts = [for (final f in d.files) partOf('images', (await copyToSend(f, asIs: d.look.asIs, side: d.side)).file)];
      art = await api.form<Json>('/artworks/$id/images', files: parts, onProgress: (done) => _say('Uploading ${count(parts.length, 'image')}… ${(done * 100).round()}%'));
      d.set(() {
        d.files = const [];
        d.images = _imagesOf(art);
      });
    }
    if (publish && art['status'] == 'DRAFT') {
      _say('Publishing…');
      art = await api.post<Json>('/artworks/$id/publish');
    }
    if (!d.look.asIs) await rememberLook(ref.read(prefsProvider), d.look);
    final status = art['status'] as String;
    // Published now, or sent for a check: a page of its own shows how it goes.
    final sent = publish && status != widget.existing?.status;
    if (!sent) ref.read(toastsProvider.notifier).good('Saved');
    ref.invalidate(artworkProvider);
    _next = '${sent ? '/upload/sent' : '/art'}/${art['slug']}';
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
      final keys = d.artworkFile == null ? null : await requireKeys(context, ref);
      if (!mounted || (d.artworkFile != null && keys == null)) return;
      widget.onSaving(true);
      final saved = await act(what: publish ? 'publish' : 'draft', changes: ['artworks', 'plan'], () => _send(body, keys, publish: publish));
      if (!mounted) return;
      if (!saved) widget.onSaving(false);
      if (_artworkKey case final key?) {
        _artworkKey = null;
        await showArtworkKey(context, key, title: d.title.text.trim());
      }
      if (saved && mounted) context.pushReplacement(_next!);
    }

    return (body['listings'] as List).isEmpty ? run() : requireAdult(context, ref, run);
  }

  /// What owning digital work means here. The recovery key comes now, not when everybody is in a hurry to publish.
  Future<void> _explain() async {
    final understood = await showOwnership(context);
    if (understood && mounted) await requireKeys(context, ref);
  }

  Future<void> _remove(String imageId) => act(what: 'remove', changes: ['artworks'], () async {
        final d = widget.d;
        await ref.read(apiProvider).delete<Object?>('/artworks/$_id/images/$imageId');
        d.set(() => d.images = [for (final i in d.images) if (i.id != imageId) i]);
      });

  Future<void> _makeMain(String imageId) => act(what: 'main', changes: ['artworks'], () async {
        final art = await ref.read(apiProvider).post<Json>('/artworks/$_id/images/$imageId/cover');
        widget.d.set(() => widget.d.images = _imagesOf(art));
      });

  static List<ArtImage> _imagesOf(Json art) => listOf(art['images'], ArtImage.fromJson);

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: widget.d,
        builder: (context, _) {
          final d = widget.d;
          final usual = ref.watch(siteSettingsProvider).value?.artworkCheck ?? ArtworkCheck.auto;
          final check = d.checkBy(usual);
          if (_asking) {
            return HowMade(
              check: usual,
              onCancel: _answered ? () => setState(() => _asking = false) : null,
              onDone: ({required byHand, required ai}) {
                d.set(() {
                  // Prints are only for digital work: a piece made by hand is sold as the original.
                  if (byHand && !d.byHand) d.sellsPrints = false;
                  d.byHand = byHand;
                  d.ai = ai;
                  byHand ? d.sellsDigital = false : d.sellsOriginal = false;
                });
                setState(() {
                  _asking = false;
                  _answered = true;
                });
                if (!byHand && widget.existing == null) _explain();
              },
            );
          }
          final pictures = ImagePanel(d, onRemove: busy ? null : _remove, onMain: busy ? null : _makeMain);
          final fields = Stacked([
            DetailFields(d),
            if (d.locked) OriginalFile(d, onExplain: () => showOwnership(context)),
            SaleOptions(d),
            DisplayOptions(d, existing: widget.existing),
            PublishOptions(d),
            Row(spacing: 12, children: [
              Expanded(child: Button(doing('publish') ? (_step ?? 'Saving…') : (_sent ? 'Save changes' : check.button), height: 48, wide: true, busy: doing('publish'), onTap: busy ? null : () => _save(publish: true))),
              if (!_sent) Button('Save draft', kind: Btn.soft, height: 48, busy: doing('draft'), onTap: busy ? null : () => _save(publish: false)),
            ]),
          ]);
          final form = context.isLaptop
              ? Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 32, children: [Expanded(flex: 9, child: pictures), Expanded(flex: 11, child: fields)])
              : Stacked(gap: 32, [pictures, fields]);
          return Stacked(gap: 20, [
            if (widget.existing == null) const Padding(padding: EdgeInsets.only(bottom: 8), child: StepTrail(2)),
            if (d.reviewNote case final why?) Note(why, title: 'Not approved', tone: Tone.bad),
            OriginBar(d, check: check, onChange: () => setState(() => _asking = true)),
            form,
          ]);
        },
      );
}
