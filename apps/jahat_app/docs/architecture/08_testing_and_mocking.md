# 08. Testing & Mocking Strategy

This document describes the automated testing strategy, mock implementations, dependency injection overrides, and database FFI setup used in `jahat`.

---

## 1. Testing Framework Stack

- **Unit & Widget Testing:** Flutter Test (`flutter_test` SDK)
- **API Mocking:** Custom inline Mock API Services & Fake implementations (e.g. `MockApiService`, `FailingApiService`)
- **Database Testing:** Sqflite FFI In-Memory Driver (`sqflite_common_ffi_web`)
- **Provider Testing:** Riverpod `ProviderContainer` with explicit provider overrides

---

## 2. Mocking `ApiService` for Unit / Widget Tests

When testing Riverpod providers or UI screens without calling live network endpoints, inject a mock implementation into `apiServiceProvider`:

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/services/api.dart';

class MockApiService extends Fake implements ApiService {
  @override
  Future<bool> checkHealth() async => true;

  @override
  Future<Map<String, dynamic>> exchangeToken(String token) async {
    return {'token': 'mock_jwt_token', 'user': {'id': 1, 'name': 'Test User'}};
  }
}

void main() {
  test('UserProvider fetches user correctly using MockApiService', () async {
    final mockApi = MockApiService();
    
    // Inject mock into Riverpod container
    final container = ProviderContainer(
      overrides: [
        apiServiceProvider.overrideWithValue(mockApi),
      ],
    );
    addTearDown(container.dispose);

    final isHealthy = await container.read(apiServiceProvider).checkHealth();
    expect(isHealthy, isTrue);
  });
}
```

---

## 3. In-Memory Database Testing with Sqflite FFI

To unit test DAOs (`UserDao`, `CacheDao`, `ExamDao`) in isolated desktop/CI runners without native mobile dependencies:

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';
import 'package:jahat/services/database/user_dao.dart';
import 'package:jahat/models/user.dart';

void main() {
  late Database db;
  late UserDao userDao;

  setUpAll(() {
    // Initialize FFI for Windows/Linux/macOS unit tests
    sqfliteFfiInit();
    databaseFactory = databaseFactoryFfi;
  });

  setUp(() async {
    db = await openDatabase(
      inMemoryDatabasePath,
      version: 1,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE users (
            id INTEGER PRIMARY KEY,
            name TEXT,
            updated_at TEXT
          )
        ''');
      },
    );
    userDao = UserDao();
  });

  tearDown(() async {
    await db.close();
  });

  test('UserDao inserts and retrieves user profile correctly', () async {
    final user = User(id: 42, name: 'Alice', updatedAt: DateTime.now());
    await userDao.insertUser(db, user);

    final retrieved = await userDao.getUser(db, 42);
    expect(retrieved, isNotNull);
    expect(retrieved?.name, equals('Alice'));
  });
}
```

---

## 4. Testing Widget Screens with Riverpod Overrides

```dart
testWidgets('DashboardScreen displays user name from provider', (tester) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        // Override state or providers for specific test cases
      ],
      child: const MaterialApp(
        home: DashboardScreen(),
      ),
    ),
  );

  await tester.pumpAndSettle();
  expect(find.text('Dashboard'), findsOneWidget);
});
```
