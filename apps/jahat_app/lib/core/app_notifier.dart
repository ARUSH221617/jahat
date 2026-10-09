import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Base Notifier providing seamless standalone testing fallback
/// alongside standard Riverpod container lifecycle management.
abstract class AppNotifier<T> extends Notifier<T> {
  T? _localState;

  Ref? get refOrNull {
    try {
      return ref;
    } catch (_) {
      return null;
    }
  }

  /// Whether the notifier is currently mounted in a container.
  bool get mounted => refOrNull?.mounted ?? true;

  @override
  T get state {
    try {
      return super.state;
    } catch (_) {
      // ignore: invalid_use_of_visible_for_overriding_member
      return _localState ??= build();
    }
  }

  @override
  set state(T value) {
    try {
      super.state = value;
    } catch (_) {
      _localState = value;
    }
  }
}
