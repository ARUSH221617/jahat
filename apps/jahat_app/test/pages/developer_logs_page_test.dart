import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/pages/developer/logs_page.dart';
import 'package:jahat/provider/logs/logs_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/logger/app_log_buffer.dart';
import 'package:material_ui/material_ui.dart';

class _TestUserProvider extends UserProvider {
  @override
  UserState build() => const UserState();
}

void main() {
  testWidgets('developer can search, filter, and clear live logs', (
    tester,
  ) async {
    final auth = AuthStateNotifier(initialAuthStatus: true)
      ..setLocalDeveloperBadge(true);
    final buffer = AppLogBuffer()
      ..record(AppLogSource.startup, 'Database ready');
    addTearDown(buffer.dispose);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authStateProvider.overrideWith((ref) => auth),
          userProviderNotifier.overrideWith(_TestUserProvider.new),
          logsProvider.overrideWithValue(buffer),
        ],
        child: const MaterialApp(home: DeveloperLogsPage()),
      ),
    );
    await tester.pumpAndSettle();

    buffer.record(AppLogSource.network, 'HTTP 503', level: AppLogLevel.warning);
    await tester.pumpAndSettle();
    expect(find.text('HTTP 503'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'DATABASE');
    await tester.pumpAndSettle();
    expect(find.text('Database ready'), findsOneWidget);
    expect(find.text('HTTP 503'), findsNothing);

    await tester.enterText(find.byType(TextField), '');
    await tester.tap(find.text('همه سطوح'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('warning').last);
    await tester.pumpAndSettle();
    expect(find.text('HTTP 503'), findsOneWidget);
    expect(find.text('Database ready'), findsNothing);

    String? clipboard;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') {
          clipboard = (call.arguments as Map)['text'] as String;
        }
        return null;
      },
    );
    addTearDown(() {
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      );
    });
    await tester.tap(find.text('کپی نتایج'));
    await tester.pumpAndSettle();
    final snapshot = jsonDecode(clipboard!) as Map<String, dynamic>;
    expect(snapshot['format'], 'jahat-diagnostics-v1');
    final entries = snapshot['entries'] as List;
    expect(entries.single['message'], 'HTTP 503');

    await tester.tap(find.text('پاک کردن همه'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('پاک کردن'));
    await tester.pumpAndSettle();
    expect(buffer.entries, isEmpty);
    expect(find.text('هنوز گزارشی ثبت نشده است.'), findsOneWidget);
  });
}
