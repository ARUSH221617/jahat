import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/pages/gamification/pet_sanctuary_page.dart';
import 'package:jahat/provider/connectivity_provider.dart';
import 'package:jahat/provider/gamification_provider.dart';
import 'package:jahat/provider/pet_provider.dart';
import 'package:jahat/widgets/gamification/sanctuary_chrome.dart';
import 'package:jahat/widgets/gamification/sanctuary_widgets.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';
import 'package:jahat/widgets/states/offline_banner.dart';

class _FakePetNotifier extends PetNotifier {
  _FakePetNotifier(this.pet);

  final PetModel pet;

  @override
  PetModel build() => pet;

  @override
  Future<void> loadPet() async {}

  @override
  Future<void> fetchPet() async {}

  @override
  Future<void> feed() async {}

  @override
  Future<void> train() async {}

  @override
  Future<void> sleep() async {}

  @override
  Future<void> setMood(PetMood mood) async {}
}

class _FakeGamificationNotifier extends GamificationNotifier {
  @override
  GamificationSummary build() =>
      const GamificationSummary(currentLevel: 3, gems: 12, streakDays: 5);

  @override
  Future<void> fetchProfile() async {}
}

class _FakeConnectivity extends ConnectivityNotifier {
  @override
  bool build() => true;
}

class _OfflineConnectivity extends ConnectivityNotifier {
  @override
  bool build() => false;
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  Widget harness(PetModel pet, {bool online = true}) {
    final router = GoRouter(
      initialLocation: '/gamification/pet',
      routes: [
        GoRoute(
          path: '/gamification/pet',
          builder: (context, state) => const PetSanctuaryPage(),
        ),
      ],
    );

    return ProviderScope(
      overrides: [
        petProvider.overrideWith(() => _FakePetNotifier(pet)),
        gamificationProvider.overrideWith(_FakeGamificationNotifier.new),
        connectivityProvider.overrideWith(
          () => online ? _FakeConnectivity() : _OfflineConnectivity(),
        ),
      ],
      child: MaterialApp.router(
        theme: ThemeData(),
        routerConfig: router,
      ),
    );
  }

  testWidgets('renders living stage, vitals and action tiles', (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      harness(
        PetModel(
          name: 'جهت‌یار',
          stage: PetEvolutionStage.teen,
          mood: PetMood.happy,
          currentXp: 700,
          requiredXpForNextStage: 1500,
          lastInteractedAt: DateTime(2026),
          isLoaded: true,
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 900));

    expect(find.byType(HodhodAnimationWidget), findsOneWidget);
    expect(find.byType(SanctuarySpeechBubble), findsOneWidget);
    expect(find.byType(SanctuaryActionTile), findsNWidgets(4));
    expect(find.byType(SanctuaryTrail), findsOneWidget);

    // Vital bars: energy, bond, evolution.
    expect(find.byType(SanctuaryGlossyBar), findsNWidgets(3));

    // XP + level surfaced in Persian numerals.
    expect(find.text('۷۰۰ / ۱۵۰۰'), findsOneWidget);
  });

  testWidgets('tapping an action tile earns XP and updates the bubble',
      (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      harness(
        PetModel(
          stage: PetEvolutionStage.teen,
          currentXp: 700,
          requiredXpForNextStage: 1500,
          lastInteractedAt: DateTime(2026),
          isLoaded: true,
        ),
      ),
    );
    await tester.pump(const Duration(milliseconds: 900));

    await tester.tap(find.text('تغذیه دانایی'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 900));

    expect(
      find.text('به‌به! انرژی مضاعف گرفتم. بزن بریم درس بخونیم!'),
      findsOneWidget,
    );
    expect(find.text('+15 XP'), findsOneWidget);
  });

  testWidgets('offline hides no content and shows the offline banner',
      (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(
      harness(
        PetModel(
          stage: PetEvolutionStage.teen,
          currentXp: 700,
          requiredXpForNextStage: 1500,
          lastInteractedAt: DateTime(2026),
          isLoaded: true,
        ),
        online: false,
      ),
    );
    await tester.pump(const Duration(milliseconds: 900));

    expect(find.byType(OfflineBanner), findsOneWidget);
    expect(find.byType(HodhodAnimationWidget), findsOneWidget);
    expect(find.byType(SanctuaryActionTile), findsNWidgets(4));
  });
}
