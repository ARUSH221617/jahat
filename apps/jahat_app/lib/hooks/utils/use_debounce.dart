import 'dart:async';

import 'package:flutter_hooks/flutter_hooks.dart';

/// A hook that debounces a value.
///
/// - [value]: The value to debounce.
/// - [delay]: The duration to wait before updating the value.
///
/// Returns the debounced value.
T useDebounce<T>(
  T value, [
  Duration delay = const Duration(milliseconds: 500),
]) {
  final state = useState<T>(value);

  useEffect(() {
    final timer = Timer(delay, () => state.value = value);
    return timer.cancel;
  }, [value, delay]);

  return state.value;
}
