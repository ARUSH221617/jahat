import 'package:jahat/models/setting.dart';
import 'package:jahat/services/database/base_dao.dart';
import 'package:jahat/services/database/database_constants.dart';
import 'package:sqflite/sqflite.dart';

/// A DAO for accessing the `settings` table.
class SettingDao extends BaseDao<Setting> {
  /// Creates a [SettingDao].
  SettingDao(Database db)
    : super(db: db, tableName: DatabaseSchema.settings.tableName);

  @override
  Setting fromMap(Map<String, dynamic> map) {
    return Setting.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(Setting entity) {
    return entity.toMap();
  }

  /// Retrieves a setting by its key.
  Future<Setting?> getSetting(String key) async {
    return await findOne(
      where: '${DatabaseSchema.settings.key} = ?',
      whereArgs: [key],
    );
  }

  /// Inserts a setting into the database.
  Future<void> insertSetting(Setting setting) async {
    await insert(setting);
  }

  /// Deletes a setting from the database.
  Future<void> deleteSetting(String key) async {
    await delete(where: '${DatabaseSchema.settings.key} = ?', whereArgs: [key]);
  }
}
