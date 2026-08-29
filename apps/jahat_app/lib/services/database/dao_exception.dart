import 'package:sqflite/sqflite.dart';

/// Custom exception for DAO-related errors.
class DaoException implements Exception {
  final String message;
  final DatabaseException? cause;

  DaoException(this.message, [this.cause]);

  @override
  String toString() {
    if (cause != null) {
      return 'DaoException: $message, caused by: $cause';
    }
    return 'DaoException: $message';
  }
}
