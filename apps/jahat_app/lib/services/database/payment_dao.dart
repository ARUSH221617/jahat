import 'package:jahat/models/payment.dart';
import 'package:jahat/services/database/base_dao.dart';
import 'package:jahat/services/database/database_constants.dart';
import 'package:sqflite/sqflite.dart';

/// A DAO for accessing the `payments` table.
class PaymentDao extends BaseDao<Payment> {
  /// Creates a [PaymentDao].
  PaymentDao(Database db)
    : super(db: db, tableName: DatabaseSchema.payments.tableName);

  @override
  Payment fromMap(Map<String, dynamic> map) {
    return Payment.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(Payment entity) {
    return entity.toMap();
  }

  /// Inserts a payment into the database.
  Future<int> insertPayment(Payment payment) async {
    return await insert(payment);
  }

  /// Retrieves all payments for a given user.
  Future<List<Payment>> getPaymentsForUser(dynamic userId) async {
    return await findAll(
      where: '${DatabaseSchema.payments.userId} = ?',
      whereArgs: [userId],
    );
  }

  /// Updates a payment in the database.
  Future<void> updatePayment(Payment payment) async {
    await updateById(payment, id: payment.id);
  }

  /// Deletes a payment from the database.
  Future<void> deletePayment(int id) async {
    await deleteById(id);
  }
}
