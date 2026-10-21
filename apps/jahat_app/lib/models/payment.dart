/// Represents a payment.
class Payment {
  /// The unique identifier of the payment.
  int? id;

  /// The identifier of the user who made the payment.
  dynamic userId;

  /// The amount of the payment.
  double amount;

  /// The status of the payment.
  String status;

  /// The URL of the receipt for the payment.
  String? receiptUrl;

  /// The creation date of the payment.
  DateTime createdAt;

  /// The last update date of the payment.
  DateTime updatedAt;

  /// Creates a [Payment].
  Payment({
    this.id,
    required this.userId,
    required this.amount,
    required this.status,
    this.receiptUrl,
    required this.createdAt,
    required this.updatedAt,
  });

  /// Converts the [Payment] to a map.
  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'user_id': userId,
      'amount': amount,
      'status': status,
      'receipt_url': receiptUrl,
      'created_at': createdAt.toIso8601String(),
      'updated_at': updatedAt.toIso8601String(),
    };
  }

  factory Payment.fromMap(Map<String, dynamic> map) {
    return Payment(
      id: map['id'] as int?,
      userId: map['user_id'],
      amount: (map['amount'] is num)
          ? (map['amount'] as num).toDouble()
          : double.parse(map['amount'].toString()),
      status: map['status']?.toString() ?? '',
      receiptUrl: map['receipt_url']?.toString(),
      createdAt: DateTime.parse(map['created_at'] as String),
      updatedAt: DateTime.parse(map['updated_at'] as String),
    );
  }
}
