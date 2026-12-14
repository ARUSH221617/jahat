import 'dart:async' show unawaited;
import 'dart:ui' as ui;

import 'package:flutter/services.dart';
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:jahat/models/world/biome.dart';

/// Pre-decodes and caches biome terrain images (both bundled assets and
/// remote pre-rasterized WebP URLs) to keep frame times within the 3ms budget
/// (§4 & §6). Uses a unified LRU eviction policy capped at [maxBiomes] total
/// decoded `ui.Image` entries to protect GPU memory on low-end devices.
class TerrainCache {
  /// Maximum number of active terrain images retained in GPU memory.
  static const int maxBiomes = 3;

  static final Map<String, ui.Image> _cache = {};
  static final List<String> _lruOrder = [];
  static final Map<String, Future<ui.Image?>> _inFlightUrls = {};
  static int _generation = 0;

  static String _biomeKey(Biome b) => 'biome:${b.name}';
  static String _urlKey(String url) => 'url:$url';

  /// Inserts or replaces an image under [key], evicting the least recently used
  /// entries if total GPU cache size exceeds [maxBiomes].
  static void _put(String key, ui.Image img) {
    if (_cache.containsKey(key)) {
      _cache[key]?.dispose();
    }
    _cache[key] = img;
    _touch(key);

    while (_cache.length > maxBiomes) {
      final evictedKey = _lruOrder.removeAt(0);
      final evictedImage = _cache.remove(evictedKey);
      evictedImage?.dispose();
    }
  }

  /// Updates access position for LRU tracking.
  static void _touch(String key) {
    _lruOrder.remove(key);
    _lruOrder.add(key);
  }

  /// Decodes bundled biome images at natural resolution.
  static Future<void> warm([Biome? initialBiome]) async {
    final biomesToWarm = initialBiome != null
        ? [initialBiome]
        : Biome.values.take(maxBiomes).toList();

    for (final b in biomesToWarm) {
      final key = _biomeKey(b);
      if (_cache.containsKey(key)) {
        _touch(key);
        continue;
      }
      final gen = _generation;
      try {
        final data = await rootBundle.load(b.asset);
        final codec = await ui.instantiateImageCodec(data.buffer.asUint8List());
        try {
          final frame = await codec.getNextFrame();
          if (gen != _generation) {
            frame.image.dispose();
            continue;
          }
          _put(key, frame.image);
        } finally {
          codec.dispose();
        }
      } catch (_) {
        // Fallback handled gracefully in painter
      }
    }
  }

  /// Lazy loads a single bundled biome if not yet in cache.
  static Future<ui.Image?> load(Biome b) async {
    final existing = get(b);
    if (existing != null) return existing;

    final gen = _generation;
    try {
      final data = await rootBundle.load(b.asset);
      final codec = await ui.instantiateImageCodec(data.buffer.asUint8List());
      try {
        final frame = await codec.getNextFrame();
        if (gen != _generation) {
          frame.image.dispose();
          return null;
        }
        _put(_biomeKey(b), frame.image);
        return frame.image;
      } finally {
        codec.dispose();
      }
    } catch (_) {
      return null;
    }
  }

  /// Synchronously returns pre-decoded ui.Image for a bundled [Biome],
  /// or null if not yet cached.
  static ui.Image? get(Biome b) {
    final key = _biomeKey(b);
    final img = _cache[key];
    if (img != null) {
      _touch(key);
    }
    return img;
  }

  /// Synchronously returns pre-decoded ui.Image for a remote [url],
  /// or null if not yet cached.
  static ui.Image? getByUrl(String url) {
    final trimmed = url.trim();
    if (trimmed.isEmpty) return null;
    final key = _urlKey(trimmed);
    final img = _cache[key];
    if (img != null) {
      _touch(key);
    }
    return img;
  }

  /// Fetches a remote WebP terrain image through [DefaultCacheManager] for
  /// offline disk resilience, decodes it to a GPU [ui.Image], and stores it in
  /// the unified LRU cache capped at [maxBiomes].
  ///
  /// Returns `null` on empty URL, network failure, or decode error so callers
  /// fall back gracefully to bundled [Biome] assets.
  static Future<ui.Image?> loadUrl(String url) async {
    final trimmed = url.trim();
    if (trimmed.isEmpty) return null;

    final existing = getByUrl(trimmed);
    if (existing != null) return existing;

    final inFlight = _inFlightUrls[trimmed];
    if (inFlight != null) return inFlight;

    final gen = _generation;
    final future = () async {
      try {
        final file = await DefaultCacheManager().getSingleFile(trimmed);
        final bytes = await file.readAsBytes();
        if (bytes.isEmpty) return null;
        final codec = await ui.instantiateImageCodec(bytes);
        try {
          final frame = await codec.getNextFrame();
          if (gen != _generation) {
            frame.image.dispose();
            return null;
          }
          _put(_urlKey(trimmed), frame.image);
          return frame.image;
        } finally {
          codec.dispose();
        }
      } catch (_) {
        return null;
      } finally {
        unawaited(_inFlightUrls.remove(trimmed));
      }
    }();

    _inFlightUrls[trimmed] = future;
    return future;
  }

  /// Disposes GPU images and clears memory.
  static void dispose() {
    _generation++;
    for (final img in _cache.values) {
      img.dispose();
    }
    _cache.clear();
    _lruOrder.clear();
    _inFlightUrls.clear();
  }
}
