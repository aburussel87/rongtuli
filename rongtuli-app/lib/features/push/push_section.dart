import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/data/json.dart';
import '../../core/providers.dart';
import '../../core/push/push.dart';
import '../../core/theme/theme.dart';
import '../../core/toasts.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../settings/settings_section.dart';
import 'push_action.dart';

const _kinds = [
  ('messages', 'Messages', 'New chat messages'),
  ('orders', 'Orders & commissions', 'Sales, shipping, payments, commission steps and cases'),
  ('social', 'Comments, reviews & followers', 'Activity on your art and profile'),
];

/// Which kinds of notification the member wants, on all their devices.
class PushKinds extends AsyncNotifier<Json> {
  @override
  Future<Json> build() => ref.fetch<Json>('/push/settings');

  Future<void> change(String kind, bool on) async {
    final before = state.requireValue;
    state = AsyncData({...before, kind: on});
    try {
      state = AsyncData(await ref.read(apiProvider).patch<Json>('/push/settings', {kind: on}));
    } catch (e) {
      state = AsyncData(before);
      ref.read(toastsProvider.notifier).bad(e);
    }
  }
}

final _kindsProvider = AsyncNotifierProvider.autoDispose<PushKinds, Json>(PushKinds.new);

/// Settings → Notifications: this device, plus which kinds to push.
class PushSection extends ConsumerWidget {
  const PushSection({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.c;
    final kinds = ref.watch(_kindsProvider);
    return SettingsSection(
      title: 'Notifications',
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const _ThisDevice(),
        Loaded(
          kinds,
          loader: const Skeleton(Shape.lines, label: 'Loading notifications'),
          retry: () => ref.invalidate(_kindsProvider),
          builder: (on) => Column(children: [
            for (final (i, (key, label, hint)) in _kinds.indexed)
              Container(
                padding: const EdgeInsets.symmetric(vertical: 12),
                decoration: i == 0 ? null : BoxDecoration(border: Border(top: BorderSide(color: c.line))),
                child: Row(spacing: 16, children: [
                  Expanded(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(label, style: context.text(14, weight: 600)), Text(hint, style: context.text(12, colour: c.muted))]),
                  ),
                  Toggle(label: label, on: on[key] == true, onChanged: (v) => ref.read(_kindsProvider.notifier).change(key, v)),
                ]),
              ),
          ]),
        ),
        const SizedBox(height: 12),
        Text('These choices apply to all your devices. Notices from moderators are only shown inside Tulio.', style: context.text(12, colour: c.muted)),
      ]),
    );
  }
}

class _ThisDevice extends ConsumerStatefulWidget {
  const _ThisDevice();

  @override
  ConsumerState<_ThisDevice> createState() => _ThisDeviceState();
}

class _ThisDeviceState extends ConsumerState<_ThisDevice> {
  bool _busy = false;

  Future<void> _run(Future<void> Function() action) async {
    setState(() => _busy = true);
    await action();
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(pushProvider);
    if (state == PushState.hidden) return const SizedBox.shrink();
    final c = context.c;
    void on() => _run(() => turnOnPush(context, ref));
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: c.surface2.withValues(alpha: 0.7), borderRadius: BorderRadius.circular(16)),
      child: switch (state) {
        PushState.blocked => Column(crossAxisAlignment: CrossAxisAlignment.start, spacing: 16, children: [const BlockedSteps(), Button("I've allowed it, try again", kind: Btn.soft, small: true, busy: _busy, onTap: on)]),
        _ => Row(spacing: 12, children: [
            Expanded(
              child: Text.rich(TextSpan(children: [
                TextSpan(text: state == PushState.on ? 'On' : 'Off', style: context.text(14, weight: 700, colour: state == PushState.on ? c.goodText : null)),
                TextSpan(text: state == PushState.on ? ' for this device.' : ' for this device. Get notified about messages and orders, even when Tulio is closed.', style: context.text(14)),
              ])),
            ),
            if (state == PushState.on)
              Button('Turn off here', kind: Btn.soft, small: true, busy: _busy, onTap: () => _run(ref.read(pushProvider.notifier).disable))
            else
              Button('Notify me', small: true, busy: _busy, onTap: on),
          ]),
      },
    );
  }
}
