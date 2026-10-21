import 'package:jahat/models/certificate/certificate_model.dart';

import 'api_endpoints.dart';
import 'core_api_client.dart';

class CertificatesApi {
  final CoreApiClient _client;
  CertificatesApi(this._client);

  /// Retrieves all course completion certificates issued to the current student.
  Future<List<CertificateSummaryModel>> getMyCertificates() async {
    final response = await _client.get(ApiEndpoints.certificatesMe);
    List<dynamic> items = [];
    if (response is Map && response['certificates'] is List) {
      items = response['certificates'] as List<dynamic>;
    } else if (response is List) {
      items = response;
    }
    return items
        .map((c) => CertificateSummaryModel.fromJson(c as Map<String, dynamic>))
        .toList();
  }

  /// Cryptographically verifies a student certificate by its serial number.
  Future<Map<String, dynamic>> verifyCertificate(String certificateNo) async {
    final response = await _client.get(
      ApiEndpoints.certificateVerify(certificateNo),
    );
    return response as Map<String, dynamic>;
  }
}
