import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:printing/printing.dart';

import '../../core/acting.dart';
import '../../core/providers.dart';
import '../../core/save_file.dart';
import '../../layout/page_body.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'data.dart';
import 'receipt_paper.dart';
import 'receipt_printer.dart';

class ReceiptPage extends ConsumerStatefulWidget {
  const ReceiptPage(this.kind, this.id, {super.key});
  final String kind, id;

  @override
  ConsumerState<ReceiptPage> createState() => _ReceiptPageState();
}

class _ReceiptPageState extends ConsumerState<ReceiptPage> with Acting {
  String get _path => '/receipts/${widget.kind}/${widget.id}';

  Future<void> _print() => act(() async {
        final pdf = await ref.read(apiProvider).bytes('$_path/pdf');
        await Printing.layoutPdf(name: 'Tulio receipt', onLayout: (_) => pdf);
      });

  @override
  Widget build(BuildContext context) => PageBody.of(
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const BackLink('Receipts', to: '/receipts'),
          const SizedBox(height: 16),
          Loaded(
            ref.watch(receiptProvider(_path)),
            loader: const Skeleton(Shape.sheet),
            retry: () => ref.invalidate(receiptProvider(_path)),
            builder: (Receipt r) => Stacked(gap: 8, [
              ReceiptPrinter(id: widget.id, child: ReceiptPaper(r)),
              Wrap(alignment: WrapAlignment.center, spacing: 8, runSpacing: 8, children: [
                Button('Save as PDF', icon: const Ico(TIcons.download, size: 18), onTap: () => download(ref, '$_path/pdf', fallback: 'tulio-receipt.pdf')),
                Button('Print', kind: Btn.soft, icon: const Ico(TIcons.printer, size: 18), busy: busy, onTap: _print),
              ]),
            ]),
          ),
        ]),
      );
}
