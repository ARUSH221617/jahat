import 'package:material_ui/material_ui.dart';

/// Represents a single item in the main navigation, such as a bottom navigation bar item.
class NavigationItem {
  final IconData icon;
  final String routePath;
  final String? label;
  final List<String> childRoutes;

  const NavigationItem({
    required this.icon,
    required this.routePath,
    this.label,
    this.childRoutes = const [],
  });
}

/// List of navigation items for the main bottom navigation bar in Jahat App.
///
/// Order: roadmap, pet, home (exact center of the 5 slots), chat, profile.
const List<NavigationItem> bottomNavigationItems = [
  NavigationItem(
    icon: Icons.map_rounded,
    routePath: '/roadmap',
    label: 'نقشه راه',
    childRoutes: ['/roadmap', '/learn'],
  ),
  NavigationItem(
    icon: Icons.pets_rounded,
    routePath: '/gamification',
    label: 'جهت‌یار',
    childRoutes: [
      '/gamification',
      '/gamification/leaderboard',
      '/gamification/pet',
    ],
  ),
  NavigationItem(
    icon: Icons.home_rounded,
    routePath: '/dashboard',
    label: 'خانه',
    childRoutes: ['/dashboard'],
  ),
  NavigationItem(
    icon: Icons.forum_rounded,
    routePath: '/chat',
    label: 'گفتگو',
    childRoutes: ['/chat', '/chat/'],
  ),
  NavigationItem(
    icon: Icons.person_rounded,
    routePath: '/profile',
    label: 'پروفایل',
    childRoutes: ['/profile', '/settings', '/setting/chat', '/settings/chat'],
  ),
];

/// Index of the pet mascot dock inside [bottomNavigationItems]. Holding it
/// reveals the live Pet Agent without navigating away.
const int petNavigationIndex = 1;

/// Index of the home item; sits in the center of the bar.
const int homeNavigationIndex = 2;
