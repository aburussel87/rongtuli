import '../../../core/site_settings.dart';

const _rule = 'Saying no about AI-generated work breaks our rules and can lead to legal action.';

/// What happens to an upload before it is public, in words. The same as the website's check-words.ts.
extension CheckWords on ArtworkCheck {
  String get warning => switch (this) {
        ArtworkCheck.auto => _rule,
        ArtworkCheck.staff => 'If you say no, our team checks the artwork before it goes public. $_rule',
        ArtworkCheck.ai => 'If you say no, an AI check looks at the artwork before it goes public, and our team when it isn’t sure. $_rule',
      };
  String get answer => switch (this) {
        ArtworkCheck.auto => 'Public right away',
        ArtworkCheck.staff => 'Our team checks it first',
        ArtworkCheck.ai => 'A quick AI check comes first',
      };
  String get bar => switch (this) {
        ArtworkCheck.auto => 'Public right away.',
        ArtworkCheck.staff => 'Our team checks it before it goes public.',
        ArtworkCheck.ai => 'A quick AI check comes before it goes public.',
      };
  String get button => switch (this) {
        ArtworkCheck.auto => 'Publish',
        ArtworkCheck.staff => 'Send for a check',
        ArtworkCheck.ai => 'Check and publish',
      };
}
