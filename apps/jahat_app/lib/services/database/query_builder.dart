/// A fluent API for building SQL queries.
class QueryBuilder {
  final String _tableName;
  List<String> _columns = ['*'];
  String? _where;
  List<dynamic> _whereArgs = [];
  String? _orderBy;
  int? _limit;
  int? _offset;

  QueryBuilder(this._tableName);

  /// Sets the columns to be selected.
  QueryBuilder select(List<String> columns) {
    _columns = columns;
    return this;
  }

  /// Sets the WHERE clause.
  QueryBuilder where(String where, List<dynamic> whereArgs) {
    _where = where;
    _whereArgs = whereArgs;
    return this;
  }

  /// Sets the ORDER BY clause.
  QueryBuilder orderBy(String orderBy) {
    _orderBy = orderBy;
    return this;
  }

  /// Sets the LIMIT clause.
  QueryBuilder limit(int limit) {
    _limit = limit;
    return this;
  }

  /// Sets the OFFSET clause.
  QueryBuilder offset(int offset) {
    _offset = offset;
    return this;
  }

  /// Builds the SQL query string.
  String build() {
    final buffer = StringBuffer();
    buffer.write('SELECT ${_columns.join(', ')} FROM $_tableName');

    if (_where != null) {
      buffer.write(' WHERE $_where');
    }

    if (_orderBy != null) {
      buffer.write(' ORDER BY $_orderBy');
    }

    if (_limit != null) {
      buffer.write(' LIMIT $_limit');
    }

    if (_offset != null) {
      buffer.write(' OFFSET $_offset');
    }

    return buffer.toString();
  }

  /// Returns the arguments for the WHERE clause.
  List<dynamic> getArgs() {
    return _whereArgs;
  }
}
