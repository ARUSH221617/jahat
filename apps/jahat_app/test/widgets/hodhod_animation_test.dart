import 'dart:io';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/mood_provider.dart';
import 'package:jahat/pages/login.dart';
import 'package:jahat/pages/welcome.dart';
import 'package:jahat/services/mascot/mascot_priority.dart';
import 'package:jahat/widgets/duo_3d_action_button.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';
import 'package:jahat/widgets/mascot/mascot_dock.dart';
import 'package:jahat/widgets/mascot/mascot_view.dart';
import 'package:jahat/widgets/roadmap/global_pet_agent_overlay.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Hodhod Rive Binary Assets & Pose Metadata Tests', () {
    test('hodhod.riv and hodhod_welcome.riv exist with valid RIVE v7 binary header', () {
      for (final asset in [
        HodhodPose.defaultRiveAsset,
        HodhodPose.welcomeRiveAsset,
      ]) {
        final file = File(asset);
        expect(
          file.existsSync(),
          isTrue,
          reason: 'Rive file $asset must exist',
        );
        final bytes = file.readAsBytesSync();
        expect(bytes.length, greaterThan(10000));
        // "RIVE" magic bytes: 0x52, 0x49, 0x56, 0x45, major version 7
        expect(bytes[0], equals(0x52));
        expect(bytes[1], equals(0x49));
        expect(bytes[2], equals(0x56));
        expect(bytes[3], equals(0x45));
        expect(bytes[4], equals(0x07));
      }
    });

    test('contains all 10 canonical poses with Rive state machine inputs and aliases', () {
      expect(HodhodPose.values.length, 10);
      final ids = HodhodPose.values.map((p) => p.id).toSet();
      expect(
        ids,
        containsAll([
          'wave',
          'jump',
          'talk',
          'curious',
          'reading',
          'point',
          'thumbsup',
          'crest',
          'neutral',
          'guard',
        ]),
      );

      // Verify semantic aliases
      expect(HodhodPose.idle, equals(HodhodPose.neutral));
      expect(HodhodPose.happy, equals(HodhodPose.thumbsup));
      expect(HodhodPose.celebrating, equals(HodhodPose.jump));
      expect(HodhodPose.thinking, equals(HodhodPose.curious));
      expect(HodhodPose.greeting, equals(HodhodPose.wave));

      // Verify fromName lookup
      expect(HodhodPose.fromName('idle'), equals(HodhodPose.neutral));
      expect(HodhodPose.fromName('happy'), equals(HodhodPose.thumbsup));
      expect(HodhodPose.fromName('thinking'), equals(HodhodPose.curious));
      expect(HodhodPose.fromName('celebrating'), equals(HodhodPose.jump));

      // Verify Rive input naming convention
      expect(HodhodPose.wave.riveBoolInputName, equals('isWave'));
      expect(HodhodPose.jump.riveBoolInputName, equals('isJump'));
      expect(HodhodPose.thumbsup.riveBoolInputName, equals('isThumbsup'));
      expect(HodhodPose.neutral.riveBoolInputName, equals('isNeutral'));
    });

    test('correctly maps MascotState to HodhodPose', () {
      expect(HodhodPose.fromMascotState(MascotState.greeting), HodhodPose.wave);
      expect(
        HodhodPose.fromMascotState(MascotState.celebrating),
        HodhodPose.jump,
      );
      expect(HodhodPose.fromMascotState(MascotState.excited), HodhodPose.jump);
      expect(HodhodPose.fromMascotState(MascotState.evolving), HodhodPose.jump);
      expect(
        HodhodPose.fromMascotState(MascotState.happy),
        HodhodPose.thumbsup,
      );
      expect(
        HodhodPose.fromMascotState(MascotState.thinking),
        HodhodPose.curious,
      );
      expect(HodhodPose.fromMascotState(MascotState.worried), HodhodPose.crest);
      expect(HodhodPose.fromMascotState(MascotState.hurt), HodhodPose.crest);
      expect(
        HodhodPose.fromMascotState(MascotState.defeated),
        HodhodPose.crest,
      );
      expect(
        HodhodPose.fromMascotState(MascotState.sleeping),
        HodhodPose.reading,
      );
      expect(
        HodhodPose.fromMascotState(MascotState.idleTired),
        HodhodPose.reading,
      );
      expect(HodhodPose.fromMascotState(MascotState.idle), HodhodPose.neutral);
    });
  });

  group('HodhodController Tests', () {
    test('updates pose and triggers notifications', () {
      final controller = HodhodController(initialPose: HodhodPose.wave);
      expect(controller.pose, HodhodPose.wave);

      int notifyCount = 0;
      controller.addListener(() => notifyCount++);

      controller.setPose(HodhodPose.jump, speech: 'هورا!');
      expect(controller.pose, HodhodPose.jump);
      expect(controller.speechText, 'هورا!');
      expect(notifyCount, 1);

      controller.tickle(autoRevert: false);
      expect(controller.pose, HodhodPose.crest);
      expect(controller.tickleTrigger, 1);

      controller.celebrate(autoRevert: false);
      expect(controller.pose, HodhodPose.jump);
      expect(controller.burstTrigger, 2);

      controller.guard(autoRevert: false);
      expect(controller.pose, HodhodPose.guard);
      expect(controller.burstTrigger, 3);
    });

    testWidgets(
      'react and tickle auto-reset pose and speech back after duration',
      (tester) async {
        final controller = HodhodController(
          initialPose: HodhodPose.wave,
          initialSpeech: 'سلام اولیه',
        );

        controller.react(speech: 'پاسخ پرش');
        expect(controller.pose, HodhodPose.jump);
        expect(controller.speechText, 'پاسخ پرش');

        await tester.pump(const Duration(milliseconds: 2100));

        expect(controller.pose, HodhodPose.wave);
        expect(controller.speechText, 'سلام اولیه');
        controller.dispose();
      },
    );
  });

  group('HodhodAnimationWidget Widget Tests', () {
    for (final pose in HodhodPose.values) {
      testWidgets('renders pose: ${pose.id} without error', (tester) async {
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Center(
                child: HodhodAnimationWidget(
                  pose: pose,
                  size: 200,
                  showSpeechBubble: true,
                  speechText: 'تست ${pose.label}',
                ),
              ),
            ),
          ),
        );

        await tester.pump(const Duration(milliseconds: 100));
        expect(find.byType(HodhodAnimationWidget), findsOneWidget);
        expect(find.text('تست ${pose.label}'), findsOneWidget);
      });
    }

    testWidgets('tap triggers tickle reaction and particles when enabled', (
      tester,
    ) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: Center(
              child: HodhodAnimationWidget(
                pose: HodhodPose.wave,
                size: 240,
                enableTapToTickle: true,
              ),
            ),
          ),
        ),
      );

      await tester.pump(const Duration(milliseconds: 50));
      await tester.tap(find.byType(HodhodAnimationWidget));
      await tester.pump(const Duration(milliseconds: 100));

      expect(find.byType(HodhodAnimationWidget), findsOneWidget);
    });

    testWidgets('imperative controller changes pose and speaks', (
      tester,
    ) async {
      final controller = HodhodController(initialPose: HodhodPose.wave);

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(
              child: HodhodAnimationWidget(
                controller: controller,
                size: 240,
                showSpeechBubble: true,
              ),
            ),
          ),
        ),
      );

      await tester.pump(const Duration(milliseconds: 50));
      controller.setPose(HodhodPose.point, speech: 'اینجا را ببین!');
      await tester.pump(const Duration(milliseconds: 100));

      expect(find.text('اینجا را ببین!'), findsOneWidget);
    });
  });

  group('WelcomePage Integration Tests', () {
    testWidgets('renders WelcomePage with HodhodAnimationWidget', (
      tester,
    ) async {
      await tester.pumpWidget(const MaterialApp(home: WelcomePage()));

      await tester.pump(const Duration(milliseconds: 100));
      expect(find.byType(WelcomePage), findsOneWidget);
      expect(find.byType(HodhodAnimationWidget), findsOneWidget);
      expect(find.text('ورود'), findsOneWidget);
      expect(find.text('ثبت نام'), findsOneWidget);
      expect(find.text(HodhodPose.wave.defaultSpeech), findsOneWidget);

      // Tap mascot to trigger defensive guard animation without changing speech
      await tester.tap(find.byType(HodhodAnimationWidget));
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.text(HodhodPose.wave.defaultSpeech), findsOneWidget);

      // Verify that after timeout it resets back to the welcome speech
      await tester.pump(const Duration(milliseconds: 2100));
      expect(find.text(HodhodPose.wave.defaultSpeech), findsOneWidget);

      // Tap register button to open in-app OTP registration sheet
      await tester.ensureVisible(find.text('ثبت نام'));
      await tester.pump();
      await tester.tap(find.text('ثبت نام'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.text('ساخت حساب کاربری جدید'), findsOneWidget);
      expect(find.text('ثبت‌نام سریع با شماره موبایل'), findsOneWidget);
      expect(find.text('ثبت‌نام در وب‌سایت'), findsOneWidget);
    });
  });

  group('LoginPage Integration Tests', () {
    testWidgets(
      'renders LoginPage with interactive Hodhod mascot and Duo3DActionButtons',
      (tester) async {
        await tester.pumpWidget(
          const ProviderScope(child: MaterialApp(home: LoginPage())),
        );

        await tester.pump(const Duration(milliseconds: 100));
        expect(find.byType(LoginPage), findsOneWidget);
        expect(find.byType(HodhodAnimationWidget), findsOneWidget);
        expect(find.byType(Duo3DActionButton), findsNWidgets(2));
        expect(find.text('ورود به پنل کاربری'), findsOneWidget);
        expect(find.text('ارسال کد'), findsOneWidget);
        expect(find.text('بازگشت'), findsOneWidget);
        expect(
          find.text('سلام رفیق! شماره موبایلت رو وارد کن تا وارد بشیم 👋'),
          findsOneWidget,
        );

        // Tap mascot to trigger defensive guard animation without changing speech
        await tester.tap(find.byType(HodhodAnimationWidget));
        await tester.pump(const Duration(milliseconds: 100));
        expect(
          find.text('سلام رفیق! شماره موبایلت رو وارد کن تا وارد بشیم 👋'),
          findsOneWidget,
        );

        // Verify that after timeout it resets back to the initial login prompt
        await tester.pump(const Duration(milliseconds: 2100));
        expect(
          find.text('سلام رفیق! شماره موبایلت رو وارد کن تا وارد بشیم 👋'),
          findsOneWidget,
        );
      },
    );
  });

  group('GlobalPetAgentOverlay Route Gate Tests', () {
    testWidgets(
      'never renders Hodhod mascot on welcome (/) or login (/login)',
      (tester) async {
        late WidgetRef capturedRef;

        await tester.pumpWidget(
          ProviderScope(
            child: Consumer(
              builder: (context, ref, _) {
                capturedRef = ref;
                return const MaterialApp(
                  home: Scaffold(body: GlobalPetAgentOverlay()),
                );
              },
            ),
          ),
        );

        capturedRef.read(currentRoutePathProvider.notifier).state = '/';
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));
        expect(find.byType(MascotDock), findsNothing);

        capturedRef.read(currentRoutePathProvider.notifier).state = '/login';
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));
        expect(find.byType(MascotDock), findsNothing);
      },
    );
  });

  group('Duo3DActionButton Unit & Widget Tests', () {
    testWidgets('renders primary and outline 3D buttons and triggers onTap', (
      tester,
    ) async {
      bool tapped = false;

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Center(
              child: Column(
                children: [
                  Duo3DActionButton.primary(
                    label: 'ورود',
                    onTap: () => tapped = true,
                  ),
                  Duo3DActionButton.outline(label: 'ثبت نام', onTap: () {}),
                  Duo3DActionButton.primary(
                    label: 'در حال بارگذاری',
                    isLoading: true,
                    onTap: () {},
                  ),
                ],
              ),
            ),
          ),
        ),
      );

      await tester.pump(const Duration(milliseconds: 50));
      expect(find.text('ورود'), findsOneWidget);
      expect(find.text('ثبت نام'), findsOneWidget);
      expect(find.byType(CircularProgressIndicator), findsOneWidget);

      await tester.tap(find.text('ورود'));
      await tester.pump(const Duration(milliseconds: 100));
      expect(tapped, isTrue);
    });
  });

  group('MascotView / Roadmap Integration Tests', () {
    testWidgets(
      'MascotView embeds HodhodAnimationWidget mapped to MascotState',
      (tester) async {
        await tester.pumpWidget(
          const MaterialApp(
            home: Scaffold(
              body: Center(
                child: MascotView(state: MascotState.thinking, size: 96),
              ),
            ),
          ),
        );

        await tester.pump(const Duration(milliseconds: 100));
        expect(find.byType(MascotView), findsOneWidget);
        expect(find.byType(HodhodAnimationWidget), findsOneWidget);
        expect(find.text('💭'), findsOneWidget);
      },
    );
  });
}
