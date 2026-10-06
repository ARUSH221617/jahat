import 'package:jahat/models/order.dart';
import 'package:jahat/services/database/base_dao.dart';
import 'package:jahat/services/database/database_constants.dart';
import 'package:sqflite/sqflite.dart';

/// A DAO for accessing the `orders` table.
class OrderDao extends BaseDao<Order> {
  /// Creates an [OrderDao].
  OrderDao(Database db)
    : super(db: db, tableName: DatabaseSchema.orders.tableName);

  @override
  Order fromMap(Map<String, dynamic> map) {
    return Order.fromMap(map);
  }

  @override
  Map<String, dynamic> toMap(Order entity) {
    return entity.toMap();
  }

  /// Inserts an order into the database.
  Future<int> insertOrder(Order order) async {
    return await insert(order);
  }

  /// Retrieves all orders for a given user.
  Future<List<Order>> getOrdersForUser(dynamic userId) async {
    return await findAll(
      where: '${DatabaseSchema.orders.userId} = ?',
      whereArgs: [userId],
    );
  }

  /// Retrieves an order by its order ID.
  Future<Order?> getOrderByOrderId(String orderId) async {
    return await findOne(
      where: '${DatabaseSchema.orders.orderId} = ?',
      whereArgs: [orderId],
    );
  }

  /// Updates an order in the database.
  Future<void> updateOrder(Order order) async {
    await updateById(order, id: order.id);
  }

  /// Deletes an order from the database.
  Future<void> deleteOrder(int id) async {
    await deleteById(id);
  }
}
