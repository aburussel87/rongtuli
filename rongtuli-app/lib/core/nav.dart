import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../layout/nav_links.dart';

extension Nav on BuildContext {
  /// Opens a page by its address on the website. The navbar's own pages replace what is open; anything
  /// deeper goes on top, so going back returns to the same place in the list.
  void open(String path) => isTop(path) ? go(path) : push(path);

  void back([String or = '/']) => canPop() ? pop() : go(or);
}

/// Another website, in the browser.
Future<void> openOutside(String url) => launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);

/// Another address in the same browser tab.
Future<void> launchHere(String url) => launchUrl(Uri.parse(url), webOnlyWindowName: '_self');
