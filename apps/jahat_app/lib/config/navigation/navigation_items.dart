import 'package:flutter/material.dart';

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
const List<NavigationItem> bottomNavigationItems = [
  NavigationItem(
    icon: Icons.home_rounded,
    routePath: '/dashboard',
    label: 'خانه',
    childRoutes: ['/dashboard'],
  ),
  NavigationItem(
    icon: Icons.map_rounded,
    routePath: '/roadmap',
    label: 'نقشه راه',
    childRoutes: ['/roadmap', '/learn'],
  ),
  NavigationItem(
    icon: Icons.forum_rounded,
    routePath: '/chat',
    label: 'گفتگو',
    childRoutes: ['/chat', '/chat/'],
  ),
  NavigationItem(
    icon: Icons.auto_awesome_rounded,
    routePath: '/gamification',
    label: 'مهارت‌ها',
    childRoutes: [
      '/gamification',
      '/gamification/skill-tree',
      '/gamification/leaderboard',
      '/gamification/pet',
    ],
  ),
  NavigationItem(
    icon: Icons.person_rounded,
    routePath: '/profile',
    label: 'پروفایل',
    childRoutes: ['/profile', '/settings', '/setting/chat', '/settings/chat'],
  ),
];
