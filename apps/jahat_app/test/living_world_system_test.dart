import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/config/theme/jahat_mood.dart';
import 'package:jahat/config/theme/mood_presets.dart';
import 'package:jahat/models/world/biome.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/utils/bidi.dart';
import 'package:jahat/utils/error_messages.dart';
import 'package:jahat/utils/numeral_formatter.dart';
import 'package:jahat/widgets/mascot/mascot_sprite.dart';
import 'package:jahat/widgets/mood/mood_scope.dart';
import 'package:jahat/widgets/roadmap/biome_tile.dart';

void main() {
  group('Living World - Mood System (§2)', () {
    test('Mood presets exist with correct surfaces and elevation', () {
      expect(moodStudyLight.mood, JahatMood.study);
      expect(moodStudyLight.elevation, JahatElevation.hairline);
      expect(moodStudyLight.ambientOpacity, 0.0);

      expect(moodArenaDark.mood, JahatMood.arena);
      expect(moodArenaDark.elevation, JahatElevation.emissive);
      expect(moodArenaDark.ambientOpacity, 0.08);

      expect(moodWorldLight.mood, JahatMood.world);
      expect(moodWorldLight.elevation, JahatElevation.tactile);
      expect(moodWorldLight.ambientOpacity, 0.06);
    });

    test('JahatMoodTheme lerp smoothly interpolates properties', () {
      final lerped = moodStudyLight.lerp(moodArenaDark, 0.5);
      expect(lerped.mood, JahatMood.arena);
      expect(lerped.ambientOpacity, closeTo(0.04, 0.001));
      expect(lerped.motionScale, closeTo(0.775, 0.001));
    });
  });

  group('Living World - Tokens & Geometry (§3)', () {
    test('Tokens and dimensions match specification', () {
      expect(AppDimensions.radiusNode, 999.0);
      expect(AppDimensions.radiusArenaPanel, 14.0);
      expect(AppDimensions.touchMin, 48.0);
      expect(AppDimensions.strokeHairline, 1.0);
      expect(AppDimensions.strokeBold, 2.5);

      expect(JahatWorldColors.xp, const Color(0xFFFFCB00));
      expect(JahatWorldColors.masteryMastered, isNotNull); // Scoped token
      expect(JahatWorldColors.bossHpStart, const Color(0xFFC53637));
      expect(JahatWorldColors.arenaFloor, const Color(0xFF0A1218));
    });
  });

  group('Living World - Numerals & Bidi (§3.5 & §8.3)', () {
    test('Persian numerals format digits 0-9 to Persian digits', () {
      expect(
        NumeralFormatter.format(1234, script: NumeralScript.persian),
        '۱۲۳۴',
      );
      expect(NumeralFormatter.format(0, script: NumeralScript.persian), '۰');
      expect(
        NumeralFormatter.format(2026, script: NumeralScript.latin),
        '2026',
      );
    });

    test('Persian commas formatted properly', () {
      expect(
        NumeralFormatter.format(
          1240,
          script: NumeralScript.persian,
          showCommas: true,
        ),
        '۱٬۲۴۰',
      );
    });

    test('Bidi isolates wrap Latin text in LRI/PDI', () {
      final timecode = JahatBidi.formatTimecode('04:12');
      expect(timecode, '\u206604:12\u2069');
    });
  });

  group('Living World - Mascot Priority & Conflict (§4.4)', () {
    test('Mascot priority order adheres strictly to §4.4', () {
      expect(
        MascotState.evolving.hasHigherPriorityThan(MascotState.defeated),
        isTrue,
      );
      expect(
        MascotState.defeated.hasHigherPriorityThan(MascotState.celebrating),
        isTrue,
      );
      expect(
        MascotState.celebrating.hasHigherPriorityThan(MascotState.hurt),
        isTrue,
      );
      expect(
        MascotState.hurt.hasHigherPriorityThan(MascotState.worried),
        isTrue,
      );
      expect(
        MascotState.worried.hasHigherPriorityThan(MascotState.excited),
        isTrue,
      );
      expect(
        MascotState.excited.hasHigherPriorityThan(MascotState.happy),
        isTrue,
      );
      expect(MascotState.happy.hasHigherPriorityThan(MascotState.idle), isTrue);
    });
  });

  group('Living World - Error Humanization (§6.3)', () {
    test('Zero jargon error messages', () {
      final msgTimeout = ErrorMessages.humanize('Connection timeout');
      expect(msgTimeout.contains('اتصال کند شد'), isTrue);

      final msgSocket = ErrorMessages.humanize(
        'SocketException: Failed host lookup',
      );
      expect(msgSocket.contains('اینترنت قطع است'), isTrue);
    });
  });

  group('Living World - Biome Presets (§5.1)', () {
    test('6 biomes defined with ambient opacity <= 0.14', () {
      expect(BiomeData.presets.length, 6);
      for (final biome in BiomeData.presets) {
        expect(biome.ambientOpacity, lessThanOrEqualTo(0.14));
      }
    });
  });

  group('Living World - MoodScope Widget Lifecycle', () {
    testWidgets('MoodScope mounts and disposes cleanly without ref error', (
      tester,
    ) async {
      await tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            home: MoodScope(
              mood: JahatMood.arena,
              child: const Text('Arena Content'),
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();
      expect(find.text('Arena Content'), findsOneWidget);

      // Unmount widget to trigger dispose
      await tester.pumpWidget(
        const ProviderScope(child: MaterialApp(home: SizedBox.shrink())),
      );

      await tester.pumpAndSettle();
      expect(find.text('Arena Content'), findsNothing);
    });
  });

  group('Living World - Multi-Pose Sprite & Multi-Biome Slicing', () {
    test('MascotSprite maps 12 canonical states to exact 3x2 grid cells', () {
      expect(MascotSprite.getGridPosition(MascotState.idle), (0, 0));
      expect(MascotSprite.getGridPosition(MascotState.greeting), (0, 0));
      expect(MascotSprite.getGridPosition(MascotState.happy), (1, 0));
      expect(MascotSprite.getGridPosition(MascotState.excited), (1, 0));
      expect(MascotSprite.getGridPosition(MascotState.celebrating), (2, 0));
      expect(MascotSprite.getGridPosition(MascotState.evolving), (2, 0));
      expect(MascotSprite.getGridPosition(MascotState.worried), (0, 1));
      expect(MascotSprite.getGridPosition(MascotState.thinking), (0, 1));
      expect(MascotSprite.getGridPosition(MascotState.hurt), (1, 1));
      expect(MascotSprite.getGridPosition(MascotState.defeated), (1, 1));
      expect(MascotSprite.getGridPosition(MascotState.sleeping), (2, 1));
      expect(MascotSprite.getGridPosition(MascotState.idleTired), (2, 1));
    });

    test('BiomeTile maps biome indexes to 2x2 grid tiles', () {
      expect(BiomeTile.getGridPosition(0), (0, 0)); // Valley
      expect(BiomeTile.getGridPosition(1), (1, 0)); // Coast
      expect(BiomeTile.getGridPosition(2), (0, 1)); // Desert
      expect(BiomeTile.getGridPosition(3), (1, 1)); // Highland
      expect(BiomeTile.getGridPosition(4), (0, 0)); // Ruins wraps modulo 4
    });
  });
}
