/// Represents an order.
class Order {
  /// The unique identifier of the order.
  int? id;

  /// The identifier of the order.
  String orderId;

  /// The identifier of the user who placed the order.
  dynamic userId;

  /// The items in the cart.
  String cartItems;

  /// The shipping information for the order.
  String shippingInfo;

  /// The payment method for the order.
  String paymentMethod;

  /// The total amount of the order.
  String total;

  /// The status of the order.
  String status;

  /// The URL of the receipt for the order.
  String? receiptUrl;

  /// The creation date of the order.
  DateTime createdAt;

  /// The last update date of the order.
  DateTime updatedAt;

  /// Creates an [Order].
  Order({
    this.id,
    required this.orderId,
    required this.userId,
    required this.cartItems,
    required this.shippingInfo,
    required this.paymentMethod,
    required this.total,
    required this.status,
    this.receiptUrl,
    required this.createdAt,
    required this.updatedAt,
  });

  /// Converts the [Order] to a map.
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'order_id': orderId,
      'user_id': userId,
      'cart_items': cartItems,
      'shipping_info': shippingInfo,
      'payment_method': paymentMethod,
      'total': total,
      'status': status,
      'receipt_url': receiptUrl,
      'created_at': createdAt.toIso8601String(),
      'updated_at': updatedAt.toIso8601String(),
    };
  }

  factory Order.fromMap(Map<String, dynamic> map) {
    return Order(
      id: map['id'],
      orderId: map['order_id'] ?? '',
      userId: map['user_id'],
      cartItems: map['cart_items'] ?? '[]',
      shippingInfo: map['shipping_info'] ?? '{}',
      paymentMethod: map['payment_method'] ?? '',
      total: map['total']?.toString() ?? '0',
      status: map['status'] ?? '',
      receiptUrl: map['receipt_url'],
      createdAt: DateTime.parse(map['created_at']),
      updatedAt: DateTime.parse(map['updated_at']),
    );
  }
}
