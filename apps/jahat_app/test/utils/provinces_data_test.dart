import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/utils/provinces_data.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    clearProvincesCache();
  });

  group('Provinces Lazy Loader Tests', () {
    test('provinces JSON asset exists on disk', () {
      final file = File('assets/data/provinces.json');
      expect(file.existsSync(), isTrue);
      expect(file.lengthSync(), greaterThan(1000));
    });

    test('loadProvinces parses all 31 Iranian provinces with cities and caches them', () async {
      expect(provinces, isEmpty);

      final loaded = await loadProvinces();
      expect(loaded.length, equals(31));

      // Test Markazi province (id: 1) and cities
      final markazi = loaded.firstWhere((p) => p.id == 1);
      expect(markazi.title, equals('مرکزی'));
      expect(markazi.cities, isNotEmpty);
      expect(markazi.cities.any((c) => c.title == 'اراک'), isTrue);

      // Verify in-memory caching and synchronous getter
      expect(provinces.length, equals(31));

      // Verify subsequent load returns cached instance
      final second = await getProvinces();
      expect(identical(loaded, second), isTrue);

      clearProvincesCache();
      expect(provinces, isEmpty);
    });
  });
}
