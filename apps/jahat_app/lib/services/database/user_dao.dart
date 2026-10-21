import 'package:jahat/models/user.dart';
import 'package:jahat/services/database/base_dao.dart';
import 'package:jahat/services/database/database_constants.dart';
import 'package:sqflite/sqflite.dart';

/// A DAO for accessing the `users` table.
class UserDao extends BaseDao<User> {
  /// Creates a [UserDao].
  UserDao(Database db)
    : super(db: db, tableName: DatabaseSchema.users.tableName);

  @override
  User fromMap(Map<String, dynamic> map) {
    return User.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(User entity) {
    final map = entity.toMap();
    map.remove('password');
    return map;
  }

  /// Retrieves a user from the database.
  Future<User?> getUser({dynamic id}) async {
    if (id != null) {
      return await findById(id);
    }
    final all = await findAll(limit: 1);
    if (all.isNotEmpty) {
      return all.first;
    }
    return await findById(1);
  }

  /// Inserts a user into the database.
  Future<void> insertUser(User user) async {
    await insert(user);
  }

  /// Inserts or replaces a user by id.
  Future<void> upsert(User user) async {
    final targetId = user.id ?? 1;
    await insert(user.copyWith(id: targetId));
  }

  /// Inserts or keeps user data based on `updated_at` timestamp.
  ///
  /// Newer data wins. If remote payload is older than local row, local data
  /// is kept and the conflict is surfaced to the caller.
  Future<UserWriteResult> upsertWithTimestampPolicy(User incoming) async {
    final targetId = incoming.id ?? 1;
    final existing = await findById(targetId);

    if (existing == null) {
      await insertUser(incoming.copyWith(id: targetId));
      return UserWriteResult(
        user: incoming.copyWith(id: targetId),
        resolution: UserSyncConflict.noConflict,
      );
    }

    if (incoming.updatedAt.isAfter(existing.updatedAt)) {
      final next = incoming.copyWith(id: targetId);
      await updateById(next, id: targetId);
      return UserWriteResult(
        user: next,
        resolution: UserSyncConflict.staleLocalRecord,
      );
    }

    return UserWriteResult(
      user: existing,
      resolution: UserSyncConflict.localNewerKept,
    );
  }

  /// Updates a user in the database.
  Future<void> updateUser(User user) async {
    await updateById(user, id: user.id);
  }

  /// Deletes a user from the database.
  Future<void> deleteUser(dynamic id) async {
    await deleteById(id);
  }
}

class UserWriteResult {
  final User user;
  final UserSyncConflict resolution;

  const UserWriteResult({required this.user, required this.resolution});
}

enum UserSyncConflict { noConflict, staleLocalRecord, localNewerKept }
