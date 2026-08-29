# 05. Local Database & Offline Sync Strategy

This document details the local persistence architecture, Sqflite database design, DAO (Data Access Object) patterns, cache policies, and offline synchronization mechanisms in `jahat`.

---

## 1. Database Architecture & DAO Pattern

`jahat` uses Sqflite for structured local data persistence. Database operations are isolated behind specialized DAO classes inheriting from `BaseDao`.

```mermaid
graph TD
    DBService[DatabaseService Singleton] --> UserDao[UserDao]
    DBService --> CacheDao[CacheDao]
    DBService --> ExamDao[ExamDao]
    UserDao --> UserTable[(users table)]
    CacheDao --> CacheTable[(cache table)]
    ExamDao --> ExamTable[(exams table)]
```

---

## 2. Table Schemas & Storage Design

### Core Database Tables

1. **`users`**: Stores user profile, authentication ID, level, points, and timestamps.
2. **`settings`**: Key-value pair configuration table for app options, flags, and local user preferences.
3. **`documents`**: Cached user documents, upload statuses, and local file paths.
4. **`cache`**: Generic HTTP response cache store supporting expiration and policy-based conflict resolution.

---

## 3. Offline Conflict Resolution Policy (`CacheDao`)

To handle concurrent offline modifications and server responses, `CacheDao` enforces a **`timestamp_newest_wins`** strategy and specialized data-merging routines.

```mermaid
flowchart TD
    Remote[Remote Server Data Received] --> Check{Does Local Record Exist?}
    Check -- No --> Insert[Insert Remote Record directly]
    Check -- Yes --> Compare[Compare updated_at Timestamps]
    
    Compare --> Verdict{Is Remote Newer?}
    Verdict -- Yes --> Update[Update Local Record]
    Verdict -- No --> Keep[Keep Local Payload / Merge Progress]
```

### Conflict Strategies (`lib/services/database/cache_dao.dart`)

- **`timestamp_newest_wins`**: Compare ISO-8601 timestamps (`updated_at`). The payload with the higher timestamp takes precedence.
- **Monotonic Field Merging**: For progress trackers (e.g. course completion percentage, quiz scores), field values are merged by picking the maximum score so local progress is never lost during offline use.

---

## 4. Generic DAO Implementation Blueprint (Boilerplate)

Use this template when creating a new Sqflite DAO:

```dart
import 'package:sqflite/sqflite.dart';
import 'package:jahat/services/database/base_dao.dart';

class SampleItem {
  final int id;
  final String title;
  final DateTime updatedAt;

  SampleItem({required this.id, required this.title, required this.updatedAt});

  Map<String, dynamic> toMap() => {
        'id': id,
        'title': title,
        'updated_at': updatedAt.toIso8601String(),
      };

  factory SampleItem.fromMap(Map<String, dynamic> map) => SampleItem(
        id: map['id'] as int,
        title: map['title'] as String,
        updatedAt: DateTime.parse(map['updated_at'] as String),
      );
}

class SampleDao extends BaseDao {
  static const String tableName = 'samples';

  Future<void> insertItem(Database db, SampleItem item) async {
    await db.insert(
      tableName,
      item.toMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<SampleItem?> getItem(Database db, int id) async {
    final results = await db.query(
      tableName,
      where: 'id = ?',
      whereArgs: [id],
      limit: 1,
    );
    if (results.isEmpty) return null;
    return SampleItem.fromMap(results.first);
  }
}
```
