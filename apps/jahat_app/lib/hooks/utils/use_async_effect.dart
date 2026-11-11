import 'dart:async';

import 'package:flutter_hooks/flutter_hooks.dart';

/// A hook that runs an async effect.
///
/// - [effect]: The async effect to run.
/// - [cleanup]: The cleanup function to run when the effect is disposed.
/// - [keys]: The keys to watch for changes.
void useAsyncEffect(
  FutureOr<dynamic> Function() effect, [
  FutureOr<dynamic> Function()? cleanup,
  List<Object>? keys,
]) {
  useEffect(() {
    Future.microtask(effect);
    return () {
      if (cleanup != null) {
        Future.microtask(cleanup);
      }
    };
  }, keys);
}
