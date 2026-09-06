import 'api_endpoints.dart';
import 'core_api_client.dart';

class OrdersApi {
  final CoreApiClient _client;
  OrdersApi(this._client);

  /// Creates a new checkout order for courses.
  Future<Map<String, dynamic>> createOrder({
    required List<String> courseIds,
    String? couponCode,
  }) async {
    final response = await _client.post(
      ApiEndpoints.orders,
      data: {
        'items': courseIds.map((id) => {'courseId': id}).toList(),
        if (couponCode != null) 'couponCode': couponCode,
      },
    );
    return response as Map<String, dynamic>;
  }

  /// Retrieves an order by its unique ID.
  Future<Map<String, dynamic>> getOrder(String id) async {
    final response = await _client.get(ApiEndpoints.orderDetail(id));
    return response as Map<String, dynamic>;
  }

  /// Validates a promotional discount coupon code.
  Future<Map<String, dynamic>> validateCoupon({
    required String code,
    required List<String> courseIds,
  }) async {
    final response = await _client.post(
      ApiEndpoints.couponsValidate,
      data: {
        'code': code,
        'courseIds': courseIds,
      },
    );
    return response as Map<String, dynamic>;
  }

  /// Verifies a ZarinPal online payment transaction.
  Future<Map<String, dynamic>> verifyPayment({
    required String authority,
    required int amount,
  }) async {
    final response = await _client.post(
      ApiEndpoints.zarinpalVerify,
      data: {
        'authority': authority,
        'amount': amount,
      },
    );
    return response as Map<String, dynamic>;
  }
}
