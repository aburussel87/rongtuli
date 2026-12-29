import 'package:material_ui/material_ui.dart';

import '../../core/format.dart';
import '../../widgets/ui/button.dart';
import '../artists/artist_link.dart';
import '../artists/follow_button.dart';
import 'models.dart';

/// Who made it: name, location, live follower count and a follow button.
class ArtistLine extends StatefulWidget {
  const ArtistLine(this.artist, {super.key, this.preview = false});
  final ArtistSummary artist;
  final bool preview;

  @override
  State<ArtistLine> createState() => _ArtistLineState();
}

class _ArtistLineState extends State<ArtistLine> {
  int? _followers;

  @override
  Widget build(BuildContext context) {
    final a = widget.artist;
    return Padding(
      padding: const EdgeInsets.only(top: 16),
      child: Row(spacing: 12, children: [
        Expanded(
          child: ArtistLink(
              username: a.username, name: a.displayName, avatarUrl: a.avatarUrl, note: '${a.location == null ? '' : '${a.location} · '}${compact(_followers ?? a.followerCount)} followers', size: 44, nameSize: 16),
        ),
        // Nobody can follow themselves, but visitors see the button.
        if (widget.preview) Button('Follow', kind: Btn.soft, small: true, onTap: () {}) else FollowButton(username: a.username, following: a.isFollowing, onChanged: (n) => setState(() => _followers = n)),
      ]),
    );
  }
}
