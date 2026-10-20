import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_node_button.dart';

void main() {
  group('Rive Roadmap Button Assets & Configuration Tests', () {
    test(
      'All 6 Rive .riv button assets exist on disk with valid binary content',
      () {
        final assets = [
          'assets/world/buttons/play.riv',
          'assets/world/buttons/checked.riv',
          'assets/world/buttons/locked.riv',
          'assets/world/buttons/boss-batle.riv',
          'assets/world/buttons/boss-battle-locked.riv',
          'assets/world/buttons/boss-battle-completed.riv',
        ];

        for (final asset in assets) {
          final file = File(asset);
          expect(file.existsSync(), isTrue, reason: 'File $asset must exist');
          final bytes = file.readAsBytesSync();
          expect(
            bytes.length,
            greaterThan(100),
            reason: 'File $asset must be non-empty',
          );
          // RIVE header magic: 0x52 0x49 0x56 0x45 ("RIVE")
          expect(bytes[0], equals(0x52));
          expect(bytes[1], equals(0x49));
          expect(bytes[2], equals(0x56));
          expect(bytes[3], equals(0x45));
        }
      },
    );

    test('All 6 PNG fallback button assets exist on disk', () {
      final assets = [
        'assets/world/buttons/play.png',
        'assets/world/buttons/checked.png',
        'assets/world/buttons/locked.png',
        'assets/world/buttons/boss-batle.png',
        'assets/world/buttons/boss-battle-locked.png',
        'assets/world/buttons/boss-battle-completed.png',
      ];

      for (final asset in assets) {
        final file = File(asset);
        expect(
          file.existsSync(),
          isTrue,
          reason: 'Fallback PNG $asset must exist',
        );
        expect(file.lengthSync(), greaterThan(0));
      }
    });

    testWidgets('Renders standard unlocked node button graphic', (
      tester,
    ) async {
      const node = RoadmapNode(
        id: 'n_play',
        roadmapId: 'rm1',
        title: 'درس اول',
        type: RoadmapNodeType.videoLesson,
        order: 1,
        positionX: 0,
        positionY: 0,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: node,
              status: NodeProgressStatus.available,
              onTap: () {},
            ),
          ),
        ),
      );

      final imageFinder = find.byType(Image);
      expect(imageFinder, findsOneWidget);
      final imageWidget = tester.widget<Image>(imageFinder);
      final assetImage = imageWidget.image as AssetImage;
      expect(assetImage.assetName, equals('assets/world/buttons/play.png'));
    });

    testWidgets('Renders standard locked node button graphic', (tester) async {
      const node = RoadmapNode(
        id: 'n_locked',
        roadmapId: 'rm1',
        title: 'درس دوم',
        type: RoadmapNodeType.readingLesson,
        order: 2,
        positionX: 0,
        positionY: 0,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: node,
              status: NodeProgressStatus.locked,
              onTap: () {},
            ),
          ),
        ),
      );

      final imageFinder = find.byType(Image);
      expect(imageFinder, findsOneWidget);
      final imageWidget = tester.widget<Image>(imageFinder);
      final assetImage = imageWidget.image as AssetImage;
      expect(assetImage.assetName, equals('assets/world/buttons/locked.png'));
    });

    testWidgets('Renders active boss battle button graphic', (tester) async {
      const node = RoadmapNode(
        id: 'n_boss',
        roadmapId: 'rm1',
        title: 'غول مرحله',
        type: RoadmapNodeType.bossBattle,
        order: 5,
        positionX: 0,
        positionY: 0,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: node,
              status: NodeProgressStatus.available,
              onTap: () {},
            ),
          ),
        ),
      );

      final imageFinder = find.byType(Image);
      expect(imageFinder, findsOneWidget);
      final imageWidget = tester.widget<Image>(imageFinder);
      final assetImage = imageWidget.image as AssetImage;
      expect(
        assetImage.assetName,
        equals('assets/world/buttons/boss-batle.png'),
      );
    });

    testWidgets('Renders locked boss battle button graphic', (tester) async {
      const node = RoadmapNode(
        id: 'n_boss_locked',
        roadmapId: 'rm1',
        title: 'غول نهایی',
        type: RoadmapNodeType.bossBattle,
        order: 10,
        positionX: 0,
        positionY: 0,
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: RoadmapNodeButton(
              node: node,
              status: NodeProgressStatus.locked,
              onTap: () {},
            ),
          ),
        ),
      );

      final imageFinder = find.byType(Image);
      expect(imageFinder, findsOneWidget);
      final imageWidget = tester.widget<Image>(imageFinder);
      final assetImage = imageWidget.image as AssetImage;
      expect(
        assetImage.assetName,
        equals('assets/world/buttons/boss-battle-locked.png'),
      );
    });

    testWidgets(
      'Boss battle node does not have pulse animation even when active',
      (tester) async {
        const node = RoadmapNode(
          id: 'n_boss_active',
          roadmapId: 'rm1',
          title: 'غول مرحله',
          type: RoadmapNodeType.bossBattle,
          order: 5,
          positionX: 0,
          positionY: 0,
        );

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: RoadmapNodeButton(
                node: node,
                status: NodeProgressStatus.available,
                isCurrentTarget: true,
                onTap: () {},
              ),
            ),
          ),
        );

        // Boss battle should not have ScaleTransition pulse animation within RoadmapNodeButton
        expect(
          find.descendant(
            of: find.byType(RoadmapNodeButton),
            matching: find.byType(ScaleTransition),
          ),
          findsNothing,
        );

        // In contrast, reading lesson or mini exam when active DOES pulse
        const activeLessonNode = RoadmapNode(
          id: 'n_reading_active',
          roadmapId: 'rm1',
          title: 'درس تئوری',
          type: RoadmapNodeType.readingLesson,
          order: 6,
          positionX: 0,
          positionY: 0,
        );

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: RoadmapNodeButton(
                node: activeLessonNode,
                status: NodeProgressStatus.available,
                isCurrentTarget: true,
                onTap: () {},
              ),
            ),
          ),
        );

        expect(
          find.descendant(
            of: find.byType(RoadmapNodeButton),
            matching: find.byType(ScaleTransition),
          ),
          findsOneWidget,
        );
      },
    );

    testWidgets(
      'Renders completed node with checked button and no corner badge',
      (tester) async {
        const node = RoadmapNode(
          id: 'n_completed',
          roadmapId: 'rm1',
          title: 'درس کامل شده',
          type: RoadmapNodeType.videoLesson,
          order: 1,
          positionX: 0,
          positionY: 0,
        );

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: RoadmapNodeButton(
                node: node,
                status: NodeProgressStatus.completed,
                stars: 3,
                onTap: () {},
              ),
            ),
          ),
        );

        // Verify it renders the checked fallback button graphic
        final imageFinder = find.byType(Image);
        expect(imageFinder, findsOneWidget);
        final imageWidget = tester.widget<Image>(imageFinder);
        final assetImage = imageWidget.image as AssetImage;
        expect(
          assetImage.assetName,
          equals('assets/world/buttons/checked.png'),
        );

        // Verify no corner badge icon exists
        expect(find.byIcon(Icons.check_rounded), findsNothing);

        // Verify no star rating icons exist under the button
        expect(find.byIcon(Icons.star_rounded), findsNothing);
      },
    );

    testWidgets(
      'Renders completed boss battle node distinct from regular lesson node',
      (tester) async {
        const bossNode = RoadmapNode(
          id: 'n_boss_completed',
          roadmapId: 'rm1',
          title: 'غول نهایی',
          type: RoadmapNodeType.bossBattle,
          order: 10,
          positionX: 0,
          positionY: 0,
        );

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: RoadmapNodeButton(
                node: bossNode,
                status: NodeProgressStatus.completed,
                onTap: () {},
              ),
            ),
          ),
        );

        // Verify it renders the boss battle completed graphic
        final imageFinder = find.byType(Image);
        expect(imageFinder, findsOneWidget);
        final imageWidget = tester.widget<Image>(imageFinder);
        final assetImage = imageWidget.image as AssetImage;
        expect(
          assetImage.assetName,
          equals('assets/world/buttons/boss-battle-completed.png'),
        );
        // Verify size is 86.0 (boss medal scale), distinct from regular lesson (68.0)
        expect(imageWidget.width, equals(86.0));
        expect(imageWidget.height, equals(86.0));

        // Verify no corner badge icon exists
        expect(find.byIcon(Icons.check_rounded), findsNothing);
      },
    );
  });
}
