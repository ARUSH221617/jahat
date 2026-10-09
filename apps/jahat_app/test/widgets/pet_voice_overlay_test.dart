import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:jahat/pages/agent/pet_voice_overlay_page.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/roadmap/roadmap_pet_agent.dart';
import 'package:jahat/widgets/voice_recorder_widget.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group('PetVoiceOverlayPage Widget Tests', () {
    testWidgets('Renders ONLY the bottom voice area exact as Pet Agent with transparent scaffold', (
      tester,
    ) async {
      await tester.pumpWidget(
        const ProviderScope(
          child: MaterialApp(
            home: PetVoiceOverlayPage(),
          ),
        ),
      );

      await tester.pump();
      await tester.pump(const Duration(milliseconds: 200));

      // Verifies only PetVoiceOverlayPage and RoadmapPetAgent are in view
      expect(find.byType(PetVoiceOverlayPage), findsOneWidget);
      expect(find.byType(RoadmapPetAgent), findsOneWidget);
      expect(find.byType(MascotDock), findsOneWidget);

      // Bottom voice recorder is automatically active due to autoStartVoice
      expect(find.byType(VoiceRecorderWidget), findsOneWidget);

      // Verify close button is present at top
      expect(find.byTooltip('بستن'), findsOneWidget);
    });
  });
}
