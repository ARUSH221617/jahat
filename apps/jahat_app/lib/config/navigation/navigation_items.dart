import 'package:flutter/material.dart';

/// Represents a single item in the main navigation, such as a bottom navigation bar item.
///
/// Each [NavigationItem] has an [icon], a [routePath] for navigation, and an optional [label].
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

/// List of navigation items for the main bottom navigation bar.
const List<NavigationItem> bottomNavigationItems = [
  NavigationItem(
    icon: Icons.home_filled,
    routePath: '/dashboard',
    label: 'Dashboard',
  ), // Index 0
  NavigationItem(
    icon: Icons.school_outlined,
    routePath: '/learn',
    label: 'Learn',
  ), // Index 1
  NavigationItem(
    icon: Icons.chat_bubble_outline,
    routePath: '/chat',
    label: 'Chat',
  ), // Index 2
  NavigationItem(
    icon: Icons.person_outline,
    routePath: '/profile',
    label: 'Profile',
    
  ), // Index 3
];
