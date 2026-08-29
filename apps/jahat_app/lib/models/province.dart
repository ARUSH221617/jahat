library;

import 'package:flutter/foundation.dart';

/// شهری که داخل یک استان قرار دارد
@immutable
class City {
  final int id;
  final String title;
  final String slug;
  final int provinceId;
  final double latitude;
  final double longitude;

  const City({
    required this.id,
    required this.title,
    required this.slug,
    required this.provinceId,
    required this.latitude,
    required this.longitude,
  });

  /// ساختن شیء از Map (که برای JSON یا دیگر منابع راحت است)
  factory City.fromMap(Map<String, dynamic> map) => City(
        id: map['id'] as int,
        title: map['title'] as String,
        slug: map['slug'] as String,
        provinceId: map['province_id'] as int,
        latitude: (map['latitude'] as num).toDouble(),
        longitude: (map['longitude'] as num).toDouble(),
      );
}

/// استان (شامل لیست شهرهای آن)
@immutable
class Province {
  final int id;
  final String title;
  final String slug;
  final double latitude;
  final double longitude;
  final List<City> cities;

  const Province({
    required this.id,
    required this.title,
    required this.slug,
    required this.latitude,
    required this.longitude,
    required this.cities,
  });

  factory Province.fromMap(Map<String, dynamic> map) => Province(
        id: map['id'] as int,
        title: map['title'] as String,
        slug: map['slug'] as String,
        latitude: (map['latitude'] as num).toDouble(),
        longitude: (map['longitude'] as num).toDouble(),
        cities: (map['cities'] as List<dynamic>)
            .map((e) => City.fromMap(e as Map<String, dynamic>))
            .toList(),
      );
}
