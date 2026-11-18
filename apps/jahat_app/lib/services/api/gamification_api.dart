import 'package:jahat/models/gamification/gamification_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';

import 'api_endpoints.dart';
import 'core_api_client.dart';

class GamificationApi {
  final CoreApiClient _client;
  GamificationApi(this._client);

  /// Retrieves student level, XP, daily streak, league tier, coins, and achievements.
  Future<GamificationSummary> getProfile() async {
    final response = await _client.get(ApiEndpoints.gamificationProfile);
    final data = response is Map<String, dynamic>
        ? response
        : (response is Map
              ? Map<String, dynamic>.from(response)
              : <String, dynamic>{});
    return GamificationSummary.fromJson(data);
  }

  /// Retrieves student virtual pet companion state.
  Future<PetModel> getPet() async {
    final response = await _client.get(ApiEndpoints.gamificationPet);
    final data = response is Map<String, dynamic>
        ? response
        : (response is Map
              ? Map<String, dynamic>.from(response)
              : <String, dynamic>{});
    final petMap = data['pet'] is Map<String, dynamic>
        ? data['pet'] as Map<String, dynamic>
        : (data['pet'] is Map
              ? Map<String, dynamic>.from(data['pet'] as Map)
              : (data['data'] is Map
                    ? Map<String, dynamic>.from(data['data'] as Map)
                    : data));
    return PetModel.fromJson(petMap);
  }

  /// Interacts with virtual pet companion (feed, train, sleep, customize).
  Future<Map<String, dynamic>> interactWithPet({
    required String action,
    int intensity = 1,
  }) async {
    final response = await _client.post(
      ApiEndpoints.gamificationPetInteract,
      data: {'action': action, 'intensity': intensity},
    );
    return response is Map<String, dynamic>
        ? response
        : (response is Map
              ? Map<String, dynamic>.from(response)
              : <String, dynamic>{});
  }
}
