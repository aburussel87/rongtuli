import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api.dart';
import '../../core/api/api_error.dart';
import '../../core/config.dart';
import '../../core/nav.dart';
import '../../core/theme/theme.dart';
import '../../widgets/icons.dart';
import '../../widgets/ui/ui.dart';
import 'auth_heading.dart';
import 'auth_layout.dart';
import 'otp_input.dart';
import 'sign_in.dart';

/// Only pages inside Tulio, so a link can't send someone elsewhere after signing in.
String safeNext(String? next) => next != null && next.startsWith('/') && !next.startsWith('//') && !next.startsWith(r'/\') ? next : '/';

enum _Step { email, code, done }

/// Members sign in (or join) with Google or with a one-time code sent to their email. There are no
/// passwords. A new account is made on the first sign-in.
class SignInPage extends ConsumerStatefulWidget {
  const SignInPage({super.key, required this.joining});
  final bool joining;

  @override
  ConsumerState<SignInPage> createState() => _SignInPageState();
}

class _SignInPageState extends ConsumerState<SignInPage> {
  static const _resend = 30;
  static final _looksRight = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]{2,}$');

  late final _signIn = SignIn(ref);
  final _email = TextEditingController(), _code = TextEditingController();
  late final _terms = TapGestureRecognizer()..onTap = () => context.open('/legal/terms');
  late final _privacy = TapGestureRecognizer()..onTap = () => context.open('/legal/privacy');
  Timer? _timer;
  _Step _step = _Step.email;
  bool _trust = false, _busy = false;
  int _wait = 0, _wrong = 0;
  Object? _error;

  String get _next => safeNext(GoRouterState.of(context).uri.queryParameters['next']);

  @override
  void dispose() {
    _timer?.cancel();
    _email.dispose();
    _code.dispose();
    _terms.dispose();
    _privacy.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
    } catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _send() => _run(() async {
        await _signIn.sendCode(_email.text.trim());
        if (!mounted) return;
        _code.clear();
        setState(() {
          _step = _Step.code;
          _wait = _resend;
        });
        _timer?.cancel();
        _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
          setState(() => _wait--);
          if (_wait <= 0) timer.cancel();
        });
      });

  void _verify(String code) => _run(() async {
        try {
          await _finish(await _signIn.withCode(_email.text.trim(), code, trust: _trust));
        } on ApiError catch (e) {
          if (e.status == 401 && mounted) {
            _code.clear();
            setState(() => _wrong++);
          }
          rethrow;
        }
      });

  void _google() {
    if (kIsWeb) {
      // The whole page goes to Google and comes back signed in.
      launchHere('${Config.siteUrl}/api/auth/google${qs({'next': _next == '/' ? null : _next, 'trust': _trust ? 'true' : null})}');
      return;
    }
    _run(() async {
      final isNew = await _signIn.withGoogle(trust: _trust);
      if (isNew != null) await _finish(isNew);
    });
  }

  /// A short beat on the success tick, then on.
  Future<void> _finish(bool isNew) async {
    if (!mounted) return;
    final next = _next;
    setState(() => _step = _Step.done);
    await Future<void>.delayed(const Duration(milliseconds: 450));
    if (mounted) context.go(isNew ? '/welcome?next=${Uri.encodeComponent(next)}' : next);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final legal = context.text(12, weight: 600, colour: c.ink2).copyWith(decoration: TextDecoration.underline, decorationColor: c.line);
    Widget bar(bool on, bool past) => AnimatedContainer(
          duration: const Duration(milliseconds: 300),
          width: on ? 32 : 16,
          height: 6,
          decoration: BoxDecoration(color: on ? c.main : (past ? c.main.withValues(alpha: 0.4) : c.line), borderRadius: BorderRadius.circular(99)),
        );
    return AuthLayout(
      child: _step == _Step.done
          ? const _SignedIn()
          : AutofillGroup(
              child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Row(spacing: 8, children: [bar(_step == _Step.email, true), bar(_step == _Step.code, false)]),
                const SizedBox(height: 24),
                if (_step == _Step.email) ..._emailStep(context) else ..._codeStep(context),
                Container(
                  margin: const EdgeInsets.only(top: 32),
                  padding: const EdgeInsets.only(top: 20),
                  decoration: BoxDecoration(border: Border(top: BorderSide(color: c.line))),
                  child: Text.rich(
                    TextSpan(children: [
                      const TextSpan(text: 'By continuing, you agree to our '),
                      TextSpan(text: 'Terms', style: legal, recognizer: _terms),
                      const TextSpan(text: ' and '),
                      TextSpan(text: 'Privacy Policy', style: legal, recognizer: _privacy),
                      const TextSpan(text: ' and confirm you are 13 or older.'),
                    ]),
                    textAlign: TextAlign.center,
                    style: context.text(12, colour: c.muted, height: 1.6),
                  ),
                ),
              ]),
            ),
    );
  }

  List<Widget> _emailStep(BuildContext context) {
    final c = context.c;
    final google = ref.watch(signInWaysProvider);
    final shown = _error ?? GoRouterState.of(context).uri.queryParameters['error'];
    Widget line(bool left) => Expanded(child: Container(height: 1, decoration: BoxDecoration(gradient: LinearGradient(colors: left ? [c.line.withValues(alpha: 0), c.line] : [c.line, c.line.withValues(alpha: 0)]))));
    return [
      AuthHeading(widget.joining ? 'Join Tulio' : 'Welcome back',
          widget.joining ? 'Share your work, sell prints and take commissions. No password needed.' : 'Sign in or create an account in seconds. No password needed.'),
      if (shown != null) Padding(padding: const EdgeInsets.only(top: 20), child: ErrorBox(shown)),
      const SizedBox(height: 24),
      // Above both ways in, since it applies to either.
      _TrustDevice(on: _trust, onChanged: (v) => setState(() => _trust = v)),
      const SizedBox(height: 16),
      if (google.isLoading && !google.hasValue) const SizedBox(height: 48, child: Center(child: Spinner())),
      if (google.value?.google ?? false) ...[
        _GoogleButton(onTap: _busy ? null : _google),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 24),
          child: Row(spacing: 12, children: [line(true), Text('OR WITH EMAIL', style: context.text(12, weight: 600, colour: c.muted, spacing: 0.14)), line(false)]),
        ),
      ],
      ListenableBuilder(
        listenable: _email,
        builder: (context, _) {
          final ok = _looksRight.hasMatch(_email.text.trim());
          return Column(spacing: 16, children: [
            TextBox(
              controller: _email,
              label: 'Email address',
              hint: 'you@example.com',
              outlined: true,
              maxLength: 254,
              keyboard: TextInputType.emailAddress,
              autofill: const [AutofillHints.email],
              action: TextInputAction.go,
              lead: Padding(padding: const EdgeInsets.only(left: 16, right: 12), child: Ico(TIcons.mail, colour: c.muted)),
              onSubmitted: (_) => ok ? _send() : null,
            ),
            Button('Send me a sign-in code', wide: true, height: 48, radius: 16, busy: _busy, onTap: ok ? _send : null, after: const Ico(TIcons.chevronRight, size: 18)),
          ]);
        },
      ),
    ];
  }

  List<Widget> _codeStep(BuildContext context) {
    final c = context.c;
    final length = ref.watch(signInWaysProvider).value?.codeLength ?? 6;
    return [
      Align(
        alignment: Alignment.centerLeft,
        child: Container(width: 48, height: 48, decoration: BoxDecoration(color: c.primarySoft, borderRadius: BorderRadius.circular(16)), child: Center(child: Ico(TIcons.mail, colour: c.primaryText))),
      ),
      const SizedBox(height: 16),
      const AuthHeading('Check your email', null),
      const SizedBox(height: 8),
      Wrap(crossAxisAlignment: WrapCrossAlignment.center, spacing: 4, runSpacing: 4, children: [
        Text('Enter the $length-digit code we sent to', style: context.text(15, colour: c.muted)),
        Tap(
          label: 'Use a different email',
          radius: 99,
          onTap: () => setState(() {
            _step = _Step.email;
            _error = null;
          }),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
            decoration: BoxDecoration(color: c.surface2, borderRadius: BorderRadius.circular(99)),
            child: Row(mainAxisSize: MainAxisSize.min, spacing: 4, children: [Flexible(child: Text(maskEmail(_email.text.trim()), style: context.text(15, weight: 600))), const Ico(TIcons.pencil, size: 13)]),
          ),
        ),
      ]),
      const SizedBox(height: 28),
      OtpInput(length: length, controller: _code, wrong: _wrong, enabled: !_busy, onDone: _verify),
      const SizedBox(height: 16),
      ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 20),
        child: Center(child: _error == null ? null : Semantics(liveRegion: true, child: Text('$_error', textAlign: TextAlign.center, style: context.text(14, weight: 600, colour: c.badText)))),
      ),
      const SizedBox(height: 16),
      ListenableBuilder(
        listenable: _code,
        builder: (_, _) => Button(widget.joining ? 'Create my account' : 'Sign in', wide: true, height: 48, radius: 16, busy: _busy, onTap: _code.text.length == length ? () => _verify(_code.text) : null),
      ),
      const SizedBox(height: 20),
      Center(
        child: _wait > 0
            ? Row(mainAxisSize: MainAxisSize.min, spacing: 8, children: [
                SizedBox.square(
                  dimension: 16,
                  child: CircularProgressIndicator(value: _wait / _resend, strokeWidth: 2.5, strokeCap: StrokeCap.round, color: c.muted, backgroundColor: c.muted.withValues(alpha: 0.2)),
                ),
                Text('Resend code in ${_wait}s', style: context.text(14, colour: c.muted)),
              ])
            : TextLink("↻ Didn't get it? Send a new code", onTap: _busy ? null : _send),
      ),
      const SizedBox(height: 16),
      Text("Can't find it? Check your spam or promotions folder.", textAlign: TextAlign.center, style: context.text(12, colour: c.muted)),
    ];
  }
}

/// "ab•••@gmail.com": enough to recognise, not enough to read over a shoulder.
String maskEmail(String email) {
  final at = email.indexOf('@');
  if (at < 0) return email;
  return at > 2 ? '${email.substring(0, 2)}•••${email.substring(at)}' : email;
}

/// Off unless ticked, so a borrowed or shared device isn't remembered for long.
class _TrustDevice extends StatelessWidget {
  const _TrustDevice({required this.on, required this.onChanged});
  final bool on;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Semantics(
      checked: on,
      child: Tap(
        radius: 16,
        onTap: () => onChanged(!on),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: BoxDecoration(color: c.surface2.withValues(alpha: 0.7), borderRadius: BorderRadius.circular(16)),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, spacing: 12, children: [
            Container(
              width: 16,
              height: 16,
              margin: const EdgeInsets.only(top: 2),
              decoration: BoxDecoration(color: on ? c.main : c.surface, borderRadius: BorderRadius.circular(4), border: Border.all(color: on ? c.main : c.muted)),
              child: on ? const Ico(TIcons.check, size: 12, colour: Colors.white, stroke: 3) : null,
            ),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Trust this device', style: context.text(14, weight: 600)),
                Text("Stay logged in for longer. Only for a device that's yours.", style: context.text(12, colour: c.muted)),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}

class _GoogleButton extends StatelessWidget {
  const _GoogleButton({required this.onTap});
  final VoidCallback? onTap;

  static const _logo = '<svg viewBox="0 0 48 48">'
      '<path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/>'
      '<path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>'
      '<path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/>'
      '<path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  @override
  Widget build(BuildContext context) => Button('Continue with Google', wide: true, height: 48, radius: 16, kind: Btn.soft, onTap: onTap, icon: SvgPicture.string(_logo, width: 20, height: 20));
}

/// The short success beat between a correct code and the next page.
class _SignedIn extends StatelessWidget {
  const _SignedIn();

  @override
  Widget build(BuildContext context) => Semantics(
        liveRegion: true,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 40),
          child: Column(children: [
            TweenAnimationBuilder(
              tween: Tween<double>(begin: 0.4, end: 1),
              duration: const Duration(milliseconds: 450),
              curve: Curves.easeOutBack,
              builder: (_, v, child) => Transform.scale(scale: v, child: child),
              child: Container(width: 64, height: 64, decoration: BoxDecoration(color: context.c.good, shape: BoxShape.circle), child: const Center(child: Ico(TIcons.check, size: 30, colour: Colors.white, stroke: 3))),
            ),
            const SizedBox(height: 16),
            Text("You're signed in", style: context.text(18, weight: 800)),
            Text('Taking you there…', style: context.text(14, colour: context.c.muted)),
          ]),
        ),
      );
}
