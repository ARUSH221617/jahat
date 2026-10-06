import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:jahat/pages/roadmap/widgets/roadmap_node_button.dart';

void main() {
  group('Rive Roadmap Button Assets & Configuration Tests', () {
    test(
      'All 4 Rive .riv button assets exist on disk with valid binary content',
      () {
        final assets = [
          'assets/world/buttons/play.riv',
          'assets/world/buttons/locked.riv',
          'assets/world/buttons/boss-batle.riv',
          'assets/world/buttons/boss-battle-locked.riv',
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

    test('All 4 PNG fallback button assets exist on disk', () {
      final assets = [
        'assets/world/buttons/play.png',
        'assets/world/buttons/locked.png',
        'assets/world/buttons/boss-batle.png',
        'assets/world/buttons/boss-battle-locked.png',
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
  });
}
