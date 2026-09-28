import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/config/theme/mood_presets.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';

void main() {
  group('Mood Theme System Unit & Widget Tests (T023)', () {
    test('Mood preset definitions match design specification', () {
      // Study mood has hairline elevation and calm surface
      expect(moodStudyLight.mood, equals(JahatMood.study));
      expect(moodStudyLight.elevation, equals(JahatElevation.hairline));

      // Arena mood has dark surface and emissive neon glow
      expect(moodArenaDark.mood, equals(JahatMood.arena));
      expect(moodArenaDark.elevation, equals(JahatElevation.emissive));
      expect(moodArenaDark.surface, equals(const Color(0xFF01070B)));

      // World mood has tactile elevation for game-like elements
      expect(moodWorldLight.mood, equals(JahatMood.world));
      expect(moodWorldLight.elevation, equals(JahatElevation.tactile));
    });

    testWidgets('MoodScope provides correct JahatMoodTheme in widget tree',
        (tester) async {
      JahatMoodTheme? resolvedMood;

      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            theme: ThemeData(
              extensions: const [moodArenaDark],
            ),
            home: MoodScope(
              mood: JahatMood.arena,
              child: Builder(
                builder: (context) {
                  resolvedMood = Theme.of(context).extension<JahatMoodTheme>();
                  return Container();
                },
              ),
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();

      expect(resolvedMood, isNotNull);
      expect(resolvedMood!.mood, equals(JahatMood.arena));
      expect(resolvedMood!.elevation, equals(JahatElevation.emissive));
    });
  });
}
