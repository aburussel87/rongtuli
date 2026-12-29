import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api.dart';
import '../../core/data/json.dart';
import '../../core/format.dart';
import '../../core/providers.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/icons.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import 'settings_section.dart';

/// A place the account is signed in.
class Device {
  Device.fromJson(Json j)
      : id = j['id'] as String,
        name = '${(j['device'] as Json)['browser'] ?? 'Browser'}${(j['device'] as Json)['os'] == null ? '' : ' on ${(j['device'] as Json)['os']}'}',
        computer = (j['device'] as Json)['type'] == 'computer',
        current = j['current'] as bool,
        trusted = j['trusted'] as bool,
        createdAt = dateOf(j['createdAt'])!,
        lastSeenAt = dateOf(j['lastSeenAt'])!,
        expiresAt = dateOf(j['expiresAt'])!;

  final String id, name;
  final bool computer;

  /// This one.
  final bool current;
  final bool trusted;
  final DateTime createdAt, lastSeenAt, expiresAt;

  /// The API notes activity every few minutes, so anything this recent counts as now.
  String get lastActive {
    if (current || DateTime.now().difference(lastSeenAt) < const Duration(minutes: 10)) return 'Active now';
    final ago = timeAgo(lastSeenAt);
    return RegExp(r'^\d+[mhd]$').hasMatch(ago) ? 'Active $ago ago' : 'Active $ago';
  }
}

/// Where the member is signed in. Every change answers with the new list.
class Devices extends AsyncNotifier<List<Device>> {
  @override
  Future<List<Device>> build() async => listOf(await ref.fetch<List>('/auth/sessions'), Device.fromJson);

  Future<void> change(Future<List> Function(Api api) request) async => state = AsyncData(listOf(await request(ref.read(apiProvider)), Device.fromJson));
}

final _devicesProvider = AsyncNotifierProvider.autoDispose<Devices, List<Device>>(Devices.new);

/// Only ever shown to the member themselves.
class DeviceList extends ConsumerStatefulWidget {
  const DeviceList({super.key});

  @override
  ConsumerState<DeviceList> createState() => _DeviceListState();
}

class _DeviceListState extends ConsumerState<DeviceList> {
  /// Whose button is working: a device's id, or "all".
  String? _busy;

  Future<void> _change(String who, Future<List> Function(Api) request) async {
    setState(() => _busy = who);
    try {
      await ref.read(_devicesProvider.notifier).change(request);
    } catch (e) {
      ref.read(toastsProvider.notifier).bad(e);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  @override
  Widget build(BuildContext context) => SettingsSection(
        title: "Where you're logged in",
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text("Only you can see this. Don't recognise a device? Sign it out.", style: context.text(14, colour: context.c.muted)),
          Loaded(
            ref.watch(_devicesProvider),
            loader: const Skeleton(Shape.lines, label: 'Loading devices'),
            retry: () => ref.invalidate(_devicesProvider),
            builder: (devices) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (devices.length > 1)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Button('Sign out all others', kind: Btn.soft, small: true, busy: _busy == 'all', onTap: () => _change('all', (api) => api.post('/auth/sessions/sign-out-others'))),
                ),
              for (final (i, d) in devices.indexed) _row(context, d, i == 0),
            ]),
          ),
        ]),
      );

  Widget _row(BuildContext context, Device d, bool first) {
    final c = context.c;
    final button = d.current
        ? Button(d.trusted ? 'Stop trusting' : 'Trust this device', kind: Btn.ghost, small: true, busy: _busy == d.id, onTap: () => _change(d.id, (api) => api.patch('/auth/sessions/current', {'trusted': !d.trusted})))
        : Button('Sign out', kind: Btn.soft, small: true, busy: _busy == d.id, onTap: () => _change(d.id, (api) => api.delete('/auth/sessions/${d.id}')));
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 16),
      decoration: first ? null : BoxDecoration(border: Border(top: BorderSide(color: c.line))),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [
        Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(color: c.primarySoft, borderRadius: BorderRadius.circular(16)),
          child: Center(child: Ico(d.computer ? TIcons.laptop : TIcons.phone, colour: c.primaryText)),
        ),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 4, children: [
            Wrap(spacing: 8, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [
              Text(d.name, style: context.text(14, weight: 700)),
              if (d.current) const Pill('This device', tone: Tone.good),
              if (d.trusted) const Pill('Trusted', tone: Tone.info),
            ]),
            Text('${d.lastActive} · Logged in ${dateText(d.createdAt)} · Stays logged in until ${dateText(d.expiresAt)}', style: context.text(12, colour: c.muted)),
            const SizedBox(height: 4),
            button,
          ]),
        ),
      ]),
    );
  }
}
