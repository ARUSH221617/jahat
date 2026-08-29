import 'package:flutter/foundation.dart';
import 'package:sqflite/sqflite.dart';
import 'package:jahat/services/database/dao_exception.dart';

/// Generic Data Access Object providing CRUD operations for database entities.
///
/// Type parameter [T] represents the entity type this DAO manages.
/// Subclasses should implement [fromMap] and [toMap] for entity conversion.
abstract class BaseDao<T> {
  @protected
  final Database db;

  @protected
  final String tableName;

  const BaseDao({
    required this.db,
    required this.tableName,
  });

  /// Converts a database row to an entity instance.
  @protected
  T fromMap(Map<String, dynamic> map);

  /// Converts an entity instance to a database row.
  @protected
  Map<String, dynamic> toMap(T entity);

  /// Inserts an entity into the table.
  ///
  /// Returns the row ID of the inserted entity.
  /// Throws [DatabaseException] if the operation fails.
  Future<int> insert(
    T entity, {
    ConflictAlgorithm conflictAlgorithm = ConflictAlgorithm.replace,
  }) async {
    try {
      return await db.insert(
        tableName,
        toMap(entity),
        conflictAlgorithm: conflictAlgorithm,
      );
    } on DatabaseException catch (e) {
      throw DaoException('Failed to insert entity', e);
    }
  }

  /// Inserts a raw map into the table. This is a protected method and should only be used by subclasses.
  @protected
  Future<int> insertMap(
    Map<String, dynamic> row, {
    ConflictAlgorithm conflictAlgorithm = ConflictAlgorithm.replace,
  }) async {
    try {
      return await db.insert(
        tableName,
        row,
        conflictAlgorithm: conflictAlgorithm,
      );
    } on DatabaseException catch (e) {
      throw DaoException('Failed to insert row', e);
    }
  }

  /// Updates entities matching the specified criteria.
  ///
  /// Returns the number of affected rows.
  Future<int> update(
    T entity, {
    required String where,
    required List<Object?> whereArgs,
  }) async {
    try {
      return await db.update(
        tableName,
        toMap(entity),
        where: where,
        whereArgs: whereArgs,
      );
    } on DatabaseException catch (e) {
      throw DaoException('Failed to update entity', e);
    }
  }

  /// Updates an entity by its ID.
  Future<int> updateById(
    T entity, {
    required dynamic id,
    String idColumn = 'id',
  }) async {
    return update(
      entity,
      where: '$idColumn = ?',
      whereArgs: [id],
    );
  }

  /// Deletes entities matching the specified criteria.
  ///
  /// Returns the number of deleted rows.
  Future<int> delete({
    required String where,
    required List<Object?> whereArgs,
  }) async {
    try {
      return await db.delete(
        tableName,
        where: where,
        whereArgs: whereArgs,
      );
    } on DatabaseException catch (e) {
      throw DaoException('Failed to delete entities', e);
    }
  }

  /// Deletes an entity by its ID.
  Future<int> deleteById(
    dynamic id, {
    String idColumn = 'id',
  }) async {
    return delete(
      where: '$idColumn = ?',
      whereArgs: [id],
    );
  }

  /// Deletes all entities from the table.
  Future<int> deleteAll() async {
    try {
      return await db.delete(tableName);
    } on DatabaseException catch (e) {
      throw DaoException('Failed to delete all entities', e);
    }
  }

  /// Finds a single entity matching the specified criteria.
  ///
  /// Returns null if no matching entity is found.
  Future<T?> findOne({
    required String where,
    required List<Object?> whereArgs,
    String? orderBy,
  }) async {
    try {
      final results = await db.query(
        tableName,
        where: where,
        whereArgs: whereArgs,
        orderBy: orderBy,
        limit: 1,
      );

      if (results.isEmpty) return null;
      return fromMap(results.first);
    } on DatabaseException catch (e) {
      throw DaoException('Failed to find entity', e);
    }
  }

  /// Finds an entity by its ID.
  Future<T?> findById(
    dynamic id, {
    String idColumn = 'id',
  }) async {
    return findOne(
      where: '$idColumn = ?',
      whereArgs: [id],
    );
  }

  /// Finds all entities matching the specified criteria.
  Future<List<T>> findAll({
    String? where,
    List<Object?>? whereArgs,
    String? orderBy,
    int? limit,
    int? offset,
    String? groupBy,
    String? having,
  }) async {
    try {
      final results = await db.query(
        tableName,
        where: where,
        whereArgs: whereArgs,
        orderBy: orderBy,
        limit: limit,
        offset: offset,
        groupBy: groupBy,
        having: having,
      );

      return results.map(fromMap).toList();
    } on DatabaseException catch (e) {
      throw DaoException('Failed to find entities', e);
    }
  }

  /// Counts entities matching the specified criteria.
  Future<int> count({
    String? where,
    List<Object?>? whereArgs,
  }) async {
    try {
      final result = await db.rawQuery(
        'SELECT COUNT(*) as count FROM $tableName'
        '${where != null ? ' WHERE $where' : ''}',
        whereArgs,
      );

      return Sqflite.firstIntValue(result) ?? 0;
    } on DatabaseException catch (e) {
      throw DaoException('Failed to count entities', e);
    }
  }

  /// Checks if an entity exists matching the specified criteria.
  Future<bool> exists({
    required String where,
    required List<Object?> whereArgs,
  }) async {
    final count = await this.count(where: where, whereArgs: whereArgs);
    return count > 0;
  }

  /// Inserts multiple entities in a batch operation.
  ///
  /// More efficient than inserting entities one by one.
  Future<void> batchInsert(
    List<T> entities, {
    ConflictAlgorithm conflictAlgorithm = ConflictAlgorithm.replace,
    bool continueOnError = false,
  }) async {
    if (entities.isEmpty) return;

    final batch = db.batch();
    for (final entity in entities) {
      batch.insert(
        tableName,
        toMap(entity),
        conflictAlgorithm: conflictAlgorithm,
      );
    }

    try {
      await batch.commit(
        noResult: true,
        continueOnError: continueOnError,
      );
    } on DatabaseException catch (e) {
      throw DaoException('Failed to batch insert entities', e);
    }
  }

  /// Updates multiple entities in a batch operation.
  ///
  /// [idColumn] specifies which column to use for the WHERE clause.
  Future<void> batchUpdate(
    List<T> entities, {
    required String idColumn,
    bool continueOnError = false,
  }) async {
    if (entities.isEmpty) return;

    final batch = db.batch();
    for (final entity in entities) {
      final entityMap = toMap(entity);
      final id = entityMap[idColumn];
      batch.update(
        tableName,
        entityMap,
        where: '$idColumn = ?',
        whereArgs: [id],
      );
    }

    try {
      await batch.commit(
        noResult: true,
        continueOnError: continueOnError,
      );
    } on DatabaseException catch (e) {
      throw DaoException('Failed to batch update entities', e);
    }
  }
}
