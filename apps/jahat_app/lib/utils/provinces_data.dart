import 'dart:convert';

import 'package:flutter/services.dart' show rootBundle;
import 'package:jahat/models/province.dart';

List<Province>? _cachedProvinces;

/// Lazy asynchronous loader for Iran's provinces and cities from JSON asset.
/// Uses in-memory caching to prevent duplicate JSON decode operations.
Future<List<Province>> loadProvinces({
  String assetPath = 'assets/data/provinces.json',
}) async {
  if (_cachedProvinces != null) {
    return _cachedProvinces!;
  }

  final rawJson = await rootBundle.loadString(assetPath);
  final List<dynamic> decoded = jsonDecode(rawJson) as List<dynamic>;
  _cachedProvinces = decoded
      .map((item) => Province.fromMap(item as Map<String, dynamic>))
      .toList(growable: false);

  return _cachedProvinces!;
}

/// Alias for [loadProvinces].
Future<List<Province>> getProvinces() => loadProvinces();

/// Backward-compatible synchronous getter for provinces.
/// Returns cached list if loaded, or an empty list if not yet loaded.
List<Province> get provinces => _cachedProvinces ?? const [];

/// Clears cached provinces (useful for testing or memory pressure).
void clearProvincesCache() {
  _cachedProvinces = null;
}
