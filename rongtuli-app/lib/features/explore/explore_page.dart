import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api/api.dart';
import '../../core/data/paged.dart';
import '../../core/theme/screen.dart';
import '../../core/theme/theme.dart';
import '../../layout/page_body.dart';
import '../../layout/page_header.dart';
import '../../widgets/skeleton/skeleton.dart';
import '../../widgets/ui/ui.dart';
import '../artworks/masonry.dart';
import '../artworks/models.dart';
import '../promotions/placements.dart';
import '../promotions/promoted_card.dart';
import 'people_found.dart';

/// `query`: the page's own "?type=…&sort=…", which the API takes as it is.
final _resultsProvider = AsyncNotifierProvider.autoDispose
    .family<PagedNotifier<ArtworkCard>, Paged<ArtworkCard>, String>((query) => PagedNotifier('/artworks', {...Uri(query: query).queryParameters, 'limit': 24}, ArtworkCard.fromJson, (a) => a.id));

const _filters = ['type', 'maxPriceCents', 'category', 'commissionsOpen'];

const _chips = <(String, Map<String, String>)>[
  ('All', {}),
  ('Originals', {'type': 'ORIGINAL'}),
  ('Prints', {'type': 'PRINT'}),
  ('Digital', {'type': 'DIGITAL'}),
  ('Under ৳5,000', {'maxPriceCents': '500000'}),
  ('Illustration', {'category': 'ILLUSTRATION'}),
  ('Painting', {'category': 'PAINTING'}),
  ('Pixel art', {'category': 'PIXEL_ART'}),
  ('Printmaking', {'category': 'PRINTMAKING'}),
  ('Artists open for commissions', {'commissionsOpen': 'true'}),
];

/// The filters live in the address, so a search can be shared and the back button undoes it.
class ExplorePage extends ConsumerWidget {
  const ExplorePage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final params = GoRouterState.of(context).uri.queryParameters;
    final q = params['q'] ?? '';
    final usual = q.isEmpty ? 'trending' : 'relevance';
    final sort = params['sort'] ?? usual;
    final query = qs({for (final f in _filters) f: params[f], 'q': q, 'sort': sort});
    final provider = _resultsProvider(query.substring(1));
    final results = ref.watch(provider);

    void set(Map<String, String?> change) => context.go('/explore${qs({...params, ...change})}');
    bool isOn(Map<String, String> chip) => chip.isEmpty ? _filters.every((f) => params[f] == null) : chip.entries.every((e) => params[e.key] == e.value);

    // Promotions fit a search and a category; other filters could show one that doesn't match, so not there.
    final plain = const ['type', 'maxPriceCents', 'commissionsOpen'].every((f) => params[f] == null);
    final promoted = plain ? ref.watch(placementsProvider((placement: 'explore', q: q, category: params['category']))).value ?? const <Placement>[] : const <Placement>[];
    // A name search. The filters are about artworks, so people only show without them.
    final people = q.isNotEmpty && plain && params['category'] == null ? ref.watch(peopleFoundProvider(q)).value ?? const <Person>[] : const <Person>[];
    final shown = {for (final p in promoted) p.artwork?.id};
    final items = [...?results.value?.items.where((a) => !shown.contains(a.id))];
    final total = results.value?.total;

    return PageBody(
      onRefresh: () => ref.refresh(provider.future),
      slivers: [
        SliverToBoxAdapter(
          child: PageHeader(
            title: q.isEmpty ? 'Explore' : '“$q”',
            note: q.isEmpty ? 'Original work from independent artists. Buy it, save it, or ask for something made for you.' : '${total ?? '…'} artwork${total == 1 ? '' : 's'}',
            action: SizedBox(
              width: context.isWide ? 236 : double.infinity,
              child: Row(spacing: 8, children: [
                Text('Sort', style: context.text(14, colour: context.c.ink2)),
                Expanded(
                  child: Select<String>(
                    label: 'Sort',
                    height: 40,
                    value: sort,
                    options: {if (q.isNotEmpty) 'relevance': 'Best match', 'trending': 'Trending', 'newest': 'Newest', 'price_asc': 'Price: low to high', 'price_desc': 'Price: high to low'},
                    onChanged: (v) => set({'sort': v == usual ? null : v}),
                  ),
                ),
              ]),
            ),
          ),
        ),
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.only(bottom: 24),
            child: Wrap(spacing: 8, runSpacing: 8, children: [
              for (final (label, chip) in _chips)
                FilterChoice(label, on: isOn(chip), tone: chip.containsKey('commissionsOpen') ? Tone.good : null, onTap: () => set({for (final f in _filters) f: null, if (!isOn(chip)) ...chip})),
              if (q.isNotEmpty) FilterChoice('Clear search ✕', on: false, onTap: () => set({'q': null, 'sort': null})),
            ]),
          ),
        ),
        if (people.isNotEmpty) SliverToBoxAdapter(child: PeopleFound(people)),
        if (!results.hasValue)
          SliverToBoxAdapter(child: Loaded(results, loader: const Skeleton(Shape.cards), builder: (_) => const SizedBox(), retry: () => ref.invalidate(provider)))
        else if (items.isEmpty && promoted.isEmpty)
          SliverToBoxAdapter(child: Empty(title: people.isEmpty ? 'No work matches' : 'No artworks match', body: people.isEmpty ? 'Try another filter or search term.' : 'Only people were found for this search.'))
        else
          Masonry(items: items, lead: [for (final p in promoted) PromotedCard(p, key: ValueKey(p.id))]),
        LoadMore(list: results.value, onMore: ref.read(provider.notifier).loadMore),
      ],
    );
  }
}
