# 04. State Management Architecture

This document describes the state management patterns used in `jahat`. The application utilizes Riverpod (`flutter_riverpod` / `hooks_riverpod`) combined with `flutter_hooks` for localized widget state.

---

## 1. State Management Principles

1. **Unidirectional Data Flow:** UI widgets consume Riverpod providers, dispatch user actions to providers/notifiers, and re-render when state updates.
2. **Provider Isolation:** Feature providers (`LearnProvider`, `DashboardProvider`, `UserProvider`) operate independently and coordinate data fetching via service singletons.
3. **Observability:** An `AppLoggerProviderObserver` logs provider lifecycle events (initialization, state changes, disposal) for audit trails and debugging.

---

## 2. Core Provider Types & Responsibilities

```mermaid
graph TD
    Scope[Root ProviderScope] --> Auth[authStateProvider<br/>Manages login & token state]
    Scope --> Theme[themeProvider<br/>Manages light/dark theme]
    Scope --> User[userProvider<br/>User profile & local DB state]
    Scope --> Dash[dashboardProvider<br/>Dashboard metrics & cards]
    Scope --> Learn[learnProvider<br/>Courses, exams, quizzes]
```

---

## 3. Standard Feature Provider Blueprint (Boilerplate)

Use this complete template when creating a new Riverpod feature provider:

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/services/api.dart';

class SampleState {
  final List<String> items;
  final bool isLoading;
  final String? errorMessage;

  const SampleState({
    this.items = const [],
    this.isLoading = false,
    this.errorMessage,
  });

  SampleState copyWith({
    List<String>? items,
    bool? isLoading,
    String? errorMessage,
  }) {
    return SampleState(
      items: items ?? this.items,
      isLoading: isLoading ?? this.isLoading,
      errorMessage: errorMessage,
    );
  }
}

class SampleNotifier extends StateNotifier<SampleState> {
  final ApiService _apiService;

  SampleNotifier(this._apiService) : super(const SampleState()) {
    loadData();
  }

  Future<void> loadData() async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    try {
      // Fetch remote or local data
      final result = await _apiService.checkHealth();
      state = state.copyWith(
        items: result ? ['Item 1', 'Item 2'] : [],
        isLoading: false,
      );
    } catch (e) {
      state = state.copyWith(isLoading: false, errorMessage: e.toString());
    }
  }
}

final sampleProvider = StateNotifierProvider<SampleNotifier, SampleState>((ref) {
  final apiService = ref.read(apiServiceProvider);
  return SampleNotifier(apiService);
});
```

---

## 4. Combining Riverpod with Flutter Hooks (`HookConsumerWidget`)

Using `HookConsumerWidget` simplifies widget code by allowing state consumption without verbose `StatefulWidget` boilerplate:

```dart
class ProfileScreen extends HookConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Read/watch Riverpod state
    final userState = ref.watch(userProvider);

    // Use Flutter Hooks for local animations/controllers
    final scrollController = useScrollController();
    final isEditing = useState(false);

    if (userState.isLoading) {
      return const Center(child: CircularProgressIndicator());
    }

    return Scaffold(
      body: ListView(
        controller: scrollController,
        children: [
          Text(userState.user?.name ?? 'Guest User'),
          // ... UI components ...
        ],
      ),
    );
  }
}
```
