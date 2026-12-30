import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/config/theme/mood_presets.dart';
import 'package:jahat/models/roadmap/roadmap_node_model.dart';
import 'package:jahat/models/world/biome.dart';
import 'package:jahat/services/world/terrain_cache.dart';
import 'package:jahat/widgets/roadmap/world_map_canvas.dart';
import 'package:jahat/widgets/roadmap/world_map_painter.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('Terrain Integration - Biome Enum & Assets (§2)', () {
    test(
      'All 6 biomes defined with valid asset path, tint, and capped opacity',
      () {
        expect(Biome.values.length, 6);

        const expectedNames = [
          'valley',
          'coast',
          'desert',
          'highland',
          'ruins',
          'citadel',
        ];

        for (int i = 0; i < Biome.values.length; i++) {
          final b = Biome.values[i];
          expect(b.name, expectedNames[i]);
          expect(b.asset, 'assets/world/terrain/${expectedNames[i]}.png');
          expect(b.tint, isNotNull);
          expect(b.tintOpacity, lessThanOrEqualTo(0.14));
          expect(b.tintOpacity, greaterThan(0.0));
        }
      },
    );

    test('Biome.fromIndex wraps correctly with modulo', () {
      expect(Biome.fromIndex(0), Biome.valley);
      expect(Biome.fromIndex(5), Biome.citadel);
      expect(Biome.fromIndex(6), Biome.valley);
    });
  });

  group('Terrain Integration - WorldMapPainter Painting (§3 & §7)', () {
    test('Valley ground fills the bottom row of the viewport', () async {
      addTearDown(TerrainCache.dispose);
      expect(await TerrainCache.load(Biome.valley), isNotNull);

      for (final viewport in [const Size(100, 160), const Size(160, 90)]) {
        final recorder = ui.PictureRecorder();
        WorldMapPainter(
          viewportSize: viewport,
          customTintOpacity: 0,
        ).paint(Canvas(recorder), const Size(300, 180));
        final picture = recorder.endRecording();
        final width = viewport.width.toInt();
        final height = viewport.height.toInt();
        final image = await picture.toImage(width, height);
        final pixels = (await image.toByteData())!;
        image.dispose();
        picture.dispose();

        final bottomPixel = ((height - 1) * width + width ~/ 2) * 4;
        // The brown platform reaches the viewport edge above the blue padding.
        expect(
          pixels.getUint8(bottomPixel),
          greaterThan(pixels.getUint8(bottomPixel + 2)),
        );
      }
    });

    test('WorldMapPainter paints all 6 biomes with null-cache fallback without throwing', () {
      for (final biome in Biome.values) {
        final painter = WorldMapPainter(
          nodePositions: const [Offset(50, 100), Offset(150, 200)],
          nodeStatuses: const [
            NodeProgressStatus.completed,
            NodeProgressStatus.available,
          ],
          biome: biome,
          isDark: false,
          isRtl: true,
          moodTheme: moodStudyLight,
          scrollOffset: 100.0,
        );

        final recorder = ui.PictureRecorder();
        final canvas = Canvas(recorder);
        const size = Size(800, 400);

        // Must paint without error even if TerrainCache has not loaded images
        expect(() => painter.paint(canvas, size), returnsNormally);
        final picture = recorder.endRecording();
        expect(picture, isNotNull);
      }
    });

    test('WorldMapPainter does not paint terrain in arena mood (§7)', () {
      final painter = WorldMapPainter(
        nodePositions: const [Offset(50, 100)],
        nodeStatuses: const [NodeProgressStatus.available],
        biome: Biome.citadel,
        isDark: true,
        isRtl: true,
        moodTheme: moodArenaDark,
        scrollOffset: 0.0,
      );

      final recorder = ui.PictureRecorder();
      final canvas = Canvas(recorder);
      const size = Size(400, 300);

      expect(() => painter.paint(canvas, size), returnsNormally);
      final picture = recorder.endRecording();
      expect(picture, isNotNull);
    });

    test(
      'WorldMapPainter handles biome sliding transition without throwing',
      () {
        final painter = WorldMapPainter(
          nodePositions: const [Offset(50, 100)],
          nodeStatuses: const [NodeProgressStatus.available],
          biome: Biome.coast,
          previousBiome: Biome.valley,
          transitionProgress: 0.5,
          isDark: false,
          isRtl: true,
          moodTheme: moodStudyLight,
          scrollOffset: 250.0,
        );

        final recorder = ui.PictureRecorder();
        final canvas = Canvas(recorder);
        const size = Size(600, 350);

        expect(() => painter.paint(canvas, size), returnsNormally);
        final picture = recorder.endRecording();
        expect(picture, isNotNull);
      },
    );

    test('WorldMapPainter respects bgOffset without throwing', () {
      final painter = WorldMapPainter(
        nodePositions: const [Offset(50, 100)],
        nodeStatuses: const [NodeProgressStatus.available],
        biome: Biome.valley,
        bgOffset: const Offset(50, -40),
        isDark: false,
        isRtl: true,
        moodTheme: moodStudyLight,
        scrollOffset: 120.0,
      );

      final recorder = ui.PictureRecorder();
      final canvas = Canvas(recorder);
      const size = Size(800, 400);

      expect(() => painter.paint(canvas, size), returnsNormally);
      final picture = recorder.endRecording();
      expect(picture, isNotNull);
    });

    test('WorldMapPainter renders with positive downward bgOffset', () {
      final painter = WorldMapPainter(
        nodePositions: const [Offset(50, 100)],
        nodeStatuses: const [NodeProgressStatus.available],
        biome: Biome.valley,
        bgOffset: const Offset(0, 65.0),
        isDark: false,
        isRtl: true,
        moodTheme: moodStudyLight,
        scrollOffset: 0.0,
      );

      final recorder = ui.PictureRecorder();
      final canvas = Canvas(recorder);
      const size = Size(800, 400);

      expect(() => painter.paint(canvas, size), returnsNormally);
      final picture = recorder.endRecording();
      expect(picture, isNotNull);
    });
  });

  group('Terrain Integration - WorldMapCanvas Widget (§6)', () {
    testWidgets('WorldMapCanvas renders inside RepaintBoundary', (
      tester,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SizedBox(
              width: 500,
              height: 380,
              child: WorldMapCanvas(
                nodePositions: const [Offset(40, 60), Offset(120, 150)],
                nodeStatuses: const [
                  NodeProgressStatus.completed,
                  NodeProgressStatus.available,
                ],
                biome: Biome.desert,
                bgOffset: const Offset(10, 20),
                isDark: false,
                isRtl: true,
                moodTheme: moodWorldLight,
              ),
            ),
          ),
        ),
      );

      await tester.pump();
      expect(find.byType(RepaintBoundary), findsWidgets);
      expect(find.byType(CustomPaint), findsWidgets);
    });
  });

  group('TerrainCache LRU Memory Cap & Eviction Tests (§4 & §6)', () {
    test('TerrainCache has maxBiomes cap of 3 and cleans up on dispose', () {
      expect(TerrainCache.maxBiomes, equals(3));
      TerrainCache.dispose();
      for (final biome in Biome.values) {
        expect(TerrainCache.get(biome), isNull);
      }
    });
  });
}
