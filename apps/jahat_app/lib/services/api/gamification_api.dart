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

  /// Retrieves skill tree curriculum graph for a specific course.
  Future<List<SkillTreeTopic>> getSkillTree(String courseId) async {
    final response = await _client.get(
      ApiEndpoints.gamificationSkillTree(courseId),
    );
    List<dynamic> items = [];
    if (response is Map && response['nodes'] is List) {
      items = response['nodes'] as List<dynamic>;
    } else if (response is Map && response['topics'] is List) {
      items = response['topics'] as List<dynamic>;
    } else if (response is Map && response['data'] is List) {
      items = response['data'] as List<dynamic>;
    } else if (response is List) {
      items = response;
    }
    return items
        .map(
          (e) => e is SkillTreeTopic
              ? e
              : SkillTreeTopic.fromJson(e as Map<String, dynamic>),
        )
        .toList();
  }

  /// Unlocks a skill tree node using earned coins or prerequisite completion.
  Future<Map<String, dynamic>> unlockSkillNode({
    required String courseId,
    required String nodeId,
  }) async {
    final response = await _client.post(
      ApiEndpoints.gamificationSkillTreeUnlock,
      data: {'courseId': courseId, 'nodeId': nodeId},
    );
    return response is Map<String, dynamic>
        ? response
        : (response is Map
              ? Map<String, dynamic>.from(response)
              : <String, dynamic>{});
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
