import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:jahat/models/media/media_asset_model.dart';
import 'package:jahat/services/auth_service.dart';

import 'api_endpoints.dart';
import 'core_api_client.dart';

class MediaApi {
  final CoreApiClient _client;
  MediaApi(this._client);

  /// Requests a secure presigned S3 upload URL.
  Future<Map<String, dynamic>> getUploadUrl({
    required String filename,
    required String contentType,
    String folder = 'uploads',
    bool isPublic = true,
  }) async {
    final response = await _client.post(
      ApiEndpoints.mediaUploadUrl,
      data: {
        'filename': filename,
        'contentType': contentType,
        'folder': folder,
        'isPublic': isPublic,
      },
    );
    return response as Map<String, dynamic>;
  }

  /// Directly uploads file bytes to the presigned storage URL.
  Future<bool> uploadBytesToPresignedUrl({
    required String uploadUrl,
    required Uint8List fileBytes,
    required String contentType,
    void Function(int sent, int total)? onProgress,
  }) async {
    final standaloneDio = createAppDio();
    final headers = <String, String>{
      'Content-Type': contentType,
      'Content-Length': fileBytes.length.toString(),
    };

    try {
      final token = await AuthService.getToken();
      if (token != null && token.isNotEmpty) {
        final uri = Uri.tryParse(uploadUrl);
        final host = uri?.host.toLowerCase() ?? '';
        final isExternalS3 =
            host.contains('amazonaws.com') ||
            host.contains('storage.googleapis.com') ||
            host.contains('arvanstorage.ir');
        if (!isExternalS3) {
          headers['Authorization'] = 'Bearer $token';
        }
      }
    } catch (_) {}

    final response = await standaloneDio.put(
      uploadUrl,
      data: Stream.fromIterable([fileBytes]),
      options: Options(headers: headers),
      onSendProgress: onProgress,
    );
    return response.statusCode == 200 || response.statusCode == 201;
  }

  /// Retrieves list of user or institute media assets.
  Future<List<MediaAssetModel>> getAssets({
    String? folder,
    int page = 1,
    int limit = 20,
  }) async {
    final response = await _client.get(
      ApiEndpoints.mediaAssets,
      queryParameters: {'page': page, 'limit': limit, 'folder': ?folder},
    );
    List<dynamic> items = [];
    if (response is Map && response['assets'] is List) {
      items = response['assets'] as List<dynamic>;
    } else if (response is List) {
      items = response;
    }
    return items
        .map((a) => MediaAssetModel.fromJson(a as Map<String, dynamic>))
        .toList();
  }

  /// Retrieves detailed information for a single media asset.
  Future<MediaAssetModel> getAsset(String id) async {
    final response = await _client.get(ApiEndpoints.mediaAsset(id));
    final data = response is Map<String, dynamic>
        ? response
        : <String, dynamic>{};
    final assetMap = data['asset'] is Map<String, dynamic>
        ? data['asset'] as Map<String, dynamic>
        : data;
    return MediaAssetModel.fromJson(assetMap);
  }

  /// Fetches raw 16-byte AES-128 key for an encrypted media asset.
  Future<Uint8List> getMediaKey(String assetId) async {
    final response = await _client.coreDio.get<List<int>>(
      ApiEndpoints.mediaKey(assetId),
      options: Options(responseType: ResponseType.bytes),
    );
    if (response.data != null) {
      return Uint8List.fromList(response.data!);
    }
    throw Exception('Failed to retrieve media key: empty response');
  }
}
