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

  /// Retrieves the achievements catalog with the student's unlock status.
  Future<List<AchievementItem>> getAchievements() async {
    final response = await _client.get(ApiEndpoints.gamificationAchievements);
    final data = response is Map<String, dynamic>
        ? response
        : (response is Map
              ? Map<String, dynamic>.from(response)
              : <String, dynamic>{});
    final rawList = data['achievements'] is List
        ? data['achievements'] as List
        : (data['data'] is List ? data['data'] as List : const <dynamic>[]);
    return rawList
        .map(
          (e) => AchievementItem.fromJson(
            e is Map<String, dynamic> ? e : Map<String, dynamic>.from(e as Map),
          ),
        )
        .toList();
  }

  /// Retrieves student leaderboard rankings (`weekly` or `all_time`).
  Future<List<LeaderboardEntry>> getLeaderboard({
    String period = 'weekly',
    int limit = 20,
  }) async {
    final response = await _client.get(
      '${ApiEndpoints.corePrefix}/gamification/leaderboard',
      queryParameters: {'period': period, 'limit': limit},
    );
    final data = response is Map<String, dynamic>
        ? response
        : (response is Map
              ? Map<String, dynamic>.from(response)
              : <String, dynamic>{});
    final rawList = data['entries'] is List
        ? data['entries'] as List
        : (data['leaderboard'] is List
              ? data['leaderboard'] as List
              : (data['data'] is List
                    ? data['data'] as List
                    : const <dynamic>[]));
    return rawList
        .whereType<Map<dynamic, dynamic>>()
        .map(
          (e) => LeaderboardEntry.fromJson(
            e is Map<String, dynamic> ? e : Map<String, dynamic>.from(e),
          ),
        )
        .toList();
  }

  /// Evaluates and unlocks newly earned achievements on the backend.
  Future<Map<String, dynamic>> checkAchievements() async {
    final response = await _client.post(
      ApiEndpoints.gamificationAchievementsCheck,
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

  /// Interacts with virtual pet companion (feed, train, sleep, customize, rename).
  Future<Map<String, dynamic>> interactWithPet({
    required String action,
    int intensity = 1,
    String? name,
  }) async {
    final response = await _client.post(
      ApiEndpoints.gamificationPetInteract,
      data: {
        'action': action,
        'intensity': intensity,
        if (name != null && name.trim().isNotEmpty) 'name': name.trim(),
      },
    );
    return response is Map<String, dynamic>
        ? response
        : (response is Map
              ? Map<String, dynamic>.from(response)
              : <String, dynamic>{});
  }
}
