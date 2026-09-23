import 'dart:ui' as ui;
import 'package:flutter/services.dart';
import 'package:jahat/models/world/biome.dart';

/// Pre-decodes and caches biome terrain images to keep frame times within the 3ms budget (§4 & §6).
class TerrainCache {
  static final Map<Biome, ui.Image> _cache = {};

  /// Decodes biome images at 320px height (2x tablet budget).
  static Future<void> warm([Biome? initialBiome]) async {
    final biomesToWarm = initialBiome != null ? [initialBiome] : Biome.values;
    await Future.wait(biomesToWarm.map((b) async {
      if (_cache.containsKey(b)) return;
      try {
        final data = await rootBundle.load(b.asset);
        final codec = await ui.instantiateImageCodec(
          data.buffer.asUint8List(),
          targetHeight: 320,
        );
        final frame = await codec.getNextFrame();
        _cache[b] = frame.image;
      } catch (_) {
        // Fallback handled gracefully in painter
      }
    }));
  }

  /// Lazy loads a single biome if not yet in cache.
  static Future<ui.Image?> load(Biome b) async {
    if (_cache.containsKey(b)) return _cache[b];
    try {
      final data = await rootBundle.load(b.asset);
      final codec = await ui.instantiateImageCodec(
        data.buffer.asUint8List(),
        targetHeight: 320,
      );
      final frame = await codec.getNextFrame();
      _cache[b] = frame.image;
      return frame.image;
    } catch (_) {
      return null;
    }
  }

  /// Synchronously returns pre-decoded ui.Image, or null if not yet cached.
  static ui.Image? get(Biome b) => _cache[b];

  /// Disposes GPU images and clears memory.
  static void dispose() {
    for (final img in _cache.values) {
      img.dispose();
    }
    _cache.clear();
  }
}
