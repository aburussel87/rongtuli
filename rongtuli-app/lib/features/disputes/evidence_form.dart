import 'package:file_picker/file_picker.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/acting.dart';
import '../../core/data/json.dart';
import '../../core/files.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/files/pick_files.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import '../messages/compose/picked_files.dart';

const _most = 5, _mostMb = 15;

class EvidenceForm extends ConsumerStatefulWidget {
  const EvidenceForm(this.id, {super.key});
  final String id;

  @override
  ConsumerState<EvidenceForm> createState() => _EvidenceFormState();
}

class _EvidenceFormState extends ConsumerState<EvidenceForm> with Acting {
  late final _body = input();
  var _files = const <PickedFile>[];

  Future<void> _add() async {
    final toasts = ref.read(toastsProvider.notifier);
    final picked = await readPicked(await FilePicker.pickFiles(), most: _most, mostMb: _mostMb);
    if (!mounted) return;
    if (picked.tooBig != null) toasts.bad('“${picked.tooBig}” is larger than $_mostMb MB');
    final all = [..._files, ...picked.files];
    if (all.length > _most) toasts.bad('Up to $_most files at a time');
    setState(() => _files = [...all.take(_most)]);
  }

  Future<void> _send() async {
    final sent = await act(done: 'Added to the case', changes: ['disputes'], () async {
      await ref.read(apiProvider).form<Json>('/disputes/${widget.id}/evidence', fields: {'body': _body.text}, files: [for (final f in _files) partOf('files', f)]);
    });
    if (!sent || !mounted) return;
    _body.clear();
    setState(() => _files = const []);
  }

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.only(top: 20),
        decoration: BoxDecoration(border: Border(top: BorderSide(color: context.c.line))),
        child: Stacked(gap: 12, [
          Field(label: 'Add your evidence', child: TextBox(controller: _body, lines: 3, maxLines: 8, maxLength: 3000, capitals: TextCapitalization.sentences, hint: 'What it shows: work in progress, proof of delivery, photos of the problem…')),
          PickedFiles(_files, onRemove: (i) => setState(() => _files = [..._files]..removeAt(i))),
          Wrap(alignment: WrapAlignment.spaceBetween, spacing: 8, runSpacing: 8, children: [
            Button('Photos or files', kind: Btn.soft, icon: const Ico(TIcons.attach, size: 18), onTap: _add),
            ListenableBuilder(listenable: _body, builder: (_, _) => Button('Add to the case', busy: busy, onTap: _body.text.trim().isEmpty && _files.isEmpty ? null : _send)),
          ]),
        ]),
      );
}
