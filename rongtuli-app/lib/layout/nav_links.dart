import '../core/theme/look.dart';
import '../widgets/icons.dart';

/// One of the navbar's pages.
class NavLink {
  const NavLink(this.path, this.label, this.icon, this.section, {this.open = false});
  final String path, label;
  final TulioIcon icon;
  final Section section;

  /// Works without logging in.
  final bool open;
}

const navLinks = [
  NavLink('/', 'Feed', TIcons.home, Section.feed, open: true),
  NavLink('/explore', 'Explore', TIcons.compass, Section.explore, open: true),
  NavLink('/jobs', 'Jobs', TIcons.briefcase, Section.jobs, open: true),
  NavLink('/following', 'Following', TIcons.palette, Section.following),
  NavLink('/saved', 'Saved', TIcons.bookmark, Section.saved),
  NavLink('/cart', 'Cart', TIcons.cart, Section.cart),
  NavLink('/orders', 'My orders', TIcons.box, Section.orders),
  NavLink('/commissions', 'My commissions', TIcons.brush, Section.commissions),
  NavLink('/messages', 'Messages', TIcons.bubble, Section.messages),
  NavLink('/studio', 'Seller studio', TIcons.easel, Section.studio),
  NavLink('/pricing', 'Pricing', TIcons.tag, Section.studio, open: true),
];

/// The section of the site a page belongs to, if it is one of the navbar's.
NavLink? sectionOf(String path) {
  for (final link in navLinks) {
    if (path == link.path || (link.path != '/' && path.startsWith('${link.path}/'))) return link;
  }
  return null;
}

/// Pages that replace what is open, instead of going on top of it.
bool isTop(String path) {
  final page = path.split('?').first;
  return navLinks.any((link) => link.path == page) || const ['/upload', '/settings', '/notifications', '/welcome'].contains(page);
}

String loginFor(String path) => '/login?next=${Uri.encodeComponent(path)}';
