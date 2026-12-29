import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../widgets/skeleton/skeleton.dart';
import 'page_body.dart';

const _studio = [Shape.header, Shape.tabs];

/// What each page is made of, the most exact address first. An address ending in "/" also stands for all
/// below it. The same as components/layout/page-skeleton.tsx on the website.
const _pages = <(String, List<Shape>)>[
  ('/following', [Shape.header, Shape.tiles]),
  ('/saved', [Shape.header, Shape.cards]),
  ('/notifications', [Shape.header, Shape.rows]),
  ('/settings', [Shape.header, Shape.panels]),
  ('/cart', [Shape.header, Shape.basket]),
  ('/orders/', [Shape.detail]),
  ('/orders', [Shape.header, Shape.rows]),
  ('/studio/orders/', [..._studio, Shape.detail]),
  ('/studio/orders', [..._studio, Shape.title, Shape.table]),
  ('/studio/artworks', [..._studio, Shape.title, Shape.tiles]),
  ('/studio/commissions', [..._studio, Shape.title, Shape.rows]),
  ('/studio/payouts', [..._studio, Shape.title, Shape.stats, Shape.table]),
  ('/studio/promote', [..._studio, Shape.title, Shape.order]),
  ('/studio/plan', [..._studio, Shape.title, Shape.panels]),
  ('/studio', [..._studio, Shape.title, Shape.stats, Shape.panels]),
  ('/disputes/', [Shape.detail]),
  ('/commissions/', [Shape.detail]),
  ('/commissions', [Shape.header, Shape.tabs, Shape.rows]),
  ('/commission/', [Shape.form]),
  ('/jobs/new', [Shape.form]),
  ('/upload/sent/', [Shape.sheet]),
  ('/upload', [Shape.header, Shape.question]),
  ('/receipts/', [Shape.sheet]),
  ('/receipts', [Shape.header, Shape.rows]),
  ('/checkout/success', [Shape.sheet]),
  ('/checkout', [Shape.order]),
  ('/welcome', [Shape.entry]),
];

/// While a whole page is waiting: until it is known who is signed in.
class PageSkeleton extends StatelessWidget {
  const PageSkeleton({super.key});

  @override
  Widget build(BuildContext context) {
    final path = GoRouterState.of(context).uri.path;
    if (path.startsWith('/messages')) return const FilledSkeleton(Shape.chats, padding: EdgeInsets.only(top: 24));
    var shapes = const [Shape.header, Shape.text];
    for (final (at, made) in _pages) {
      if (path == at || (at.endsWith('/') && path.startsWith(at))) {
        shapes = made;
        break;
      }
    }
    // These bring a frame of their own.
    if (path == '/welcome') return Skeleton.of(shapes);
    if (path.startsWith('/checkout')) return FilledSkeletonPage(shapes);
    return PageBody.of(child: Skeleton.of(shapes));
  }
}

/// A page outside the site's frame.
class FilledSkeletonPage extends StatelessWidget {
  const FilledSkeletonPage(this.shapes, {super.key});
  final List<Shape> shapes;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: SingleChildScrollView(
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(20, 88, 20, 20),
          child: Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 1024), child: Skeleton.of(shapes))),
        ),
      );
}
