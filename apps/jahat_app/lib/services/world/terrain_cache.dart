import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:jahat/models/world/biome.dart';

/// Pre-decodes and caches biome terrain images to keep frame times within the 3ms budget (§4 & §6).
/// Uses an LRU eviction policy capped at 3 active biomes to protect GPU memory on low-end devices.
class TerrainCache {
  /// Maximum number of active biomes retained in GPU memory.
  static const int maxBiomes = 3;

  static final Map<Biome, ui.Image> _cache = {};
  static final List<Biome> _lruOrder = [];

  /// Inserts or replaces a biome image, evicting the least recently used if over capacity.
  static void _put(Biome b, ui.Image img) {
    if (_cache.containsKey(b)) {
      _cache[b]?.dispose();
    }
    _cache[b] = img;
    _touch(b);

    while (_cache.length > maxBiomes) {
      final evictedBiome = _lruOrder.removeAt(0);
      final evictedImage = _cache.remove(evictedBiome);
      evictedImage?.dispose();
    }
  }

  /// Updates access position for LRU tracking.
  static void _touch(Biome b) {
    _lruOrder.remove(b);
    _lruOrder.add(b);
  }

  /// Decodes biome images at natural resolution.
  static Future<void> warm([Biome? initialBiome]) async {
    final biomesToWarm = initialBiome != null
        ? [initialBiome]
        : Biome.values.take(maxBiomes).toList();

    for (final b in biomesToWarm) {
      if (_cache.containsKey(b)) {
        _touch(b);
        continue;
      }
      try {
        final data = await rootBundle.load(b.asset);
        final codec = await ui.instantiateImageCodec(data.buffer.asUint8List());
        try {
          final frame = await codec.getNextFrame();
          _put(b, frame.image);
        } finally {
          codec.dispose();
        }
      } catch (_) {
        // Fallback handled gracefully in painter
      }
    }
  }

  /// Lazy loads a single biome if not yet in cache.
  static Future<ui.Image?> load(Biome b) async {
    final existing = get(b);
    if (existing != null) return existing;

    try {
      final data = await rootBundle.load(b.asset);
      final codec = await ui.instantiateImageCodec(data.buffer.asUint8List());
      try {
        final frame = await codec.getNextFrame();
        _put(b, frame.image);
        return frame.image;
      } finally {
        codec.dispose();
      }
    } catch (_) {
      return null;
    }
  }

  /// Synchronously returns pre-decoded ui.Image, or null if not yet cached.
  static ui.Image? get(Biome b) {
    final img = _cache[b];
    if (img != null) {
      _touch(b);
    }
    return img;
  }

  /// Disposes GPU images and clears memory.
  static void dispose() {
    for (final img in _cache.values) {
      img.dispose();
    }
    _cache.clear();
    _lruOrder.clear();
  }
}
