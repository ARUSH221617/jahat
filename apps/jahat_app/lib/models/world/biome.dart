import 'package:material_ui/material_ui.dart';

enum Biome {
  valley(
    asset: 'assets/world/terrain/valley.png',
    tint: Color(0xFF2D38C8),
    tintOpacity: 0.06,
    titleFa: 'دره آغاز',
    icon: Icons.landscape_rounded,
    terrainHueShift: 0.0,
  ),
  coast(
    asset: 'assets/world/terrain/coast.png',
    tint: Color(0xFF1F9D6B),
    tintOpacity: 0.07,
    titleFa: 'ساحل آرامش',
    icon: Icons.waves_rounded,
    terrainHueShift: 40.0,
  ),
  desert(
    asset: 'assets/world/terrain/desert.png',
    tint: Color(0xFFFF8A3D),
    tintOpacity: 0.06,
    titleFa: 'کویر چالش',
    icon: Icons.wb_sunny_rounded,
    terrainHueShift: -30.0,
  ),
  highland(
    asset: 'assets/world/terrain/highland.png',
    tint: Color(0xFF4B9DD9),
    tintOpacity: 0.06,
    titleFa: 'ارتفاعات بینش',
    icon: Icons.filter_hdr_rounded,
    terrainHueShift: 15.0,
  ),
  ruins(
    asset: 'assets/world/terrain/ruins.png',
    tint: Color(0xFF7A5BD9),
    tintOpacity: 0.07,
    titleFa: 'خرابه‌های باستانی',
    icon: Icons.account_balance_rounded,
    terrainHueShift: 65.0,
  ),
  citadel(
    asset: 'assets/world/terrain/citadel.png',
    tint: Color(0xFFC53637),
    tintOpacity: 0.05,
    titleFa: 'قلعه تسلط',
    icon: Icons.fort_rounded,
    terrainHueShift: -55.0,
  );

  const Biome({
    required this.asset,
    required this.tint,
    required this.tintOpacity,
    this.titleFa = '',
    this.icon = Icons.landscape_rounded,
    this.terrainHueShift = 0.0,
  });

  final String asset;
  final Color tint;
  final double tintOpacity;
  final String titleFa;
  final IconData icon;
  final double terrainHueShift;

  Color get ambientColor => tint;
  double get ambientOpacity => tintOpacity;

  static Biome fromIndex(int index) =>
      Biome.values[index % Biome.values.length];
}

typedef BiomeType = Biome;

class BiomeData {
  final int index;
  final Biome type;
  final String titleFa;
  final IconData icon;
  final Color ambientColor;
  final double ambientOpacity;
  final double terrainHueShift;

  const BiomeData({
    required this.index,
    required this.type,
    required this.titleFa,
    required this.icon,
    required this.ambientColor,
    required this.ambientOpacity,
    required this.terrainHueShift,
  });

  static List<BiomeData> get presets => [
    for (int i = 0; i < Biome.values.length; i++)
      BiomeData(
        index: i,
        type: Biome.values[i],
        titleFa: Biome.values[i].titleFa,
        icon: Biome.values[i].icon,
        ambientColor: Biome.values[i].tint,
        ambientOpacity: Biome.values[i].tintOpacity,
        terrainHueShift: Biome.values[i].terrainHueShift,
      ),
  ];

  static BiomeData forUnitIndex(int unitIndex) {
    return presets[unitIndex % presets.length];
  }
}
