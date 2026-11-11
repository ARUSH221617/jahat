import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/services/api.dart';

void main() {
  group('RemedialApi Unit Tests', () {
    test('getDashboard dispatches GET to /api/v1/remedial/dashboard', () async {
      RequestOptions? recordedOptions;
      final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            recordedOptions = options;
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'masteryLevel': 0.82,
                  'weaknessHeatmap': [
                    {'topicId': 'top_1', 'weaknessScore': 0.65},
                  ],
                  'activeInterventions': [
                    {'id': 'int_1', 'type': 'VIDEO_REVIEW'},
                  ],
                },
              ),
            );
          },
        ),
      );

      final client = CoreApiClient(customCoreDio: dio);
      final remedialApi = RemedialApi(client);

      final result = await remedialApi.getDashboard();

      expect(recordedOptions?.method, equals('GET'));
      expect(recordedOptions?.path, equals(ApiEndpoints.remedialDashboard));
      expect(result['masteryLevel'], equals(0.82));
      expect(result['weaknessHeatmap'], isList);
      expect(
        (result['weaknessHeatmap'] as List).first['topicId'],
        equals('top_1'),
      );
    });

    test('requestReassessment dispatches POST to /api/v1/remedial/reassess with payload', () async {
      RequestOptions? recordedOptions;
      final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            recordedOptions = options;
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'reassessmentId': 'reassess_99',
                  'status': 'SCHEDULED',
                  'estimatedMinutes': 10,
                },
              ),
            );
          },
        ),
      );

      final client = CoreApiClient(customCoreDio: dio);
      final remedialApi = RemedialApi(client);

      final result = await remedialApi.requestReassessment(
        conceptId: 'concept_calculus_01',
        targetConcept: 'integration_by_parts',
      );

      expect(recordedOptions?.method, equals('POST'));
      expect(recordedOptions?.path, equals(ApiEndpoints.remedialReassess));
      expect(recordedOptions?.data['conceptId'], equals('concept_calculus_01'));
      expect(
        recordedOptions?.data['targetConcept'],
        equals('integration_by_parts'),
      );
      expect(result['reassessmentId'], equals('reassess_99'));
      expect(result['status'], equals('SCHEDULED'));
    });
  });

  group('ChatApi Unit Tests', () {
    test(
      'getRooms dispatches GET to /api/v1/chat/rooms and parses List<ChatRoom>',
      () async {
        RequestOptions? recordedOptions;
        final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
        dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (options, handler) {
              recordedOptions = options;
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: {
                    'rooms': [
                      {
                        'id': 'room_math_101',
                        'title': 'گفتگوی کلاس ریاضی',
                        'type': 'GROUP',
                        'unreadCount': 4,
                        'updatedAt': '2026-03-30T10:00:00Z',
                      },
                      {
                        'id': 'room_support_01',
                        'title': 'پشتیبانی دوره',
                        'type': 'DIRECT',
                        'unreadCount': 0,
                        'updatedAt': '2026-03-30T11:00:00Z',
                      },
                    ],
                  },
                ),
              );
            },
          ),
        );

        final client = CoreApiClient(customCoreDio: dio);
        final chatApi = ChatApi(client);

        final rooms = await chatApi.getRooms(limit: 15, offset: 5);

        expect(recordedOptions?.method, equals('GET'));
        expect(recordedOptions?.path, equals(ApiEndpoints.chatRooms));
        expect(recordedOptions?.queryParameters['limit'], equals(15));
        expect(recordedOptions?.queryParameters['offset'], equals(5));
        expect(rooms.length, equals(2));
        expect(rooms[0].id, equals('room_math_101'));
        expect(rooms[0].title, equals('گفتگوی کلاس ریاضی'));
        expect(rooms[0].type, equals(ChatRoomType.group));
        expect(rooms[0].unreadCount, equals(4));
      },
    );

    test(
      'getMessages dispatches GET to /api/v1/chat/rooms/{roomId}/messages',
      () async {
        RequestOptions? recordedOptions;
        final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
        dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (options, handler) {
              recordedOptions = options;
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: {
                    'messages': [
                      {
                        'id': 'msg_01',
                        'roomId': 'room_101',
                        'senderId': 'user_reza',
                        'senderName': 'رضا',
                        'content': 'سلام، سوال اول آزمون چگونه حل می‌شود؟',
                        'type': 'TEXT',
                        'status': 'DELIVERED',
                        'createdAt': '2026-03-30T10:05:00Z',
                      },
                    ],
                  },
                ),
              );
            },
          ),
        );

        final client = CoreApiClient(customCoreDio: dio);
        final chatApi = ChatApi(client);

        final messages = await chatApi.getMessages(
          'room_101',
          limit: 25,
          before: 'msg_00',
        );

        expect(recordedOptions?.method, equals('GET'));
        expect(
          recordedOptions?.path,
          equals(ApiEndpoints.chatRoomMessages('room_101')),
        );
        expect(recordedOptions?.queryParameters['limit'], equals(25));
        expect(recordedOptions?.queryParameters['before'], equals('msg_00'));
        expect(messages.length, equals(1));
        expect(messages.first.id, equals('msg_01'));
        expect(messages.first.content, contains('سوال اول'));
      },
    );

    test(
      'sendMessage dispatches POST with text, media, voice and replyToId',
      () async {
        RequestOptions? recordedOptions;
        final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
        dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (options, handler) {
              recordedOptions = options;
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 201,
                  data: {
                    'message': {
                      'id': 'msg_voice_01',
                      'roomId': 'room_101',
                      'senderId': 'user_me',
                      'senderName': 'علی',
                      'content': 'پاسخ صوتی ارسال شد',
                      'type': 'VOICE',
                      'mediaUrl': 'https://cdn.jahat.ir/audio/v1.m4a',
                      'audioDurationSec': 42,
                      'waveformSamples': [0.1, 0.4, 0.9, 0.2],
                      'replyToMessageId': 'msg_01',
                      'status': 'SENT',
                      'createdAt': '2026-03-30T10:10:00Z',
                    },
                  },
                ),
              );
            },
          ),
        );

        final client = CoreApiClient(customCoreDio: dio);
        final chatApi = ChatApi(client);

        final sentMessage = await chatApi.sendMessage(
          'room_101',
          text: 'پاسخ صوتی ارسال شد',
          type: 'voice',
          mediaUrl: 'https://cdn.jahat.ir/audio/v1.m4a',
          audioDurationSec: 42,
          waveformSamples: [0.1, 0.4, 0.9, 0.2],
          replyToId: 'msg_01',
        );

        expect(recordedOptions?.method, equals('POST'));
        expect(
          recordedOptions?.path,
          equals(ApiEndpoints.chatRoomMessages('room_101')),
        );
        expect(recordedOptions?.data['content'], equals('پاسخ صوتی ارسال شد'));
        expect(recordedOptions?.data['type'], equals('voice'));
        expect(recordedOptions?.data['audioDurationSec'], equals(42));
        expect(recordedOptions?.data['replyToMessageId'], equals('msg_01'));
        expect(sentMessage.id, equals('msg_voice_01'));
        expect(sentMessage.isVoice, isTrue);
        expect(sentMessage.audioDurationSec, equals(42));
      },
    );

    test(
      'markAsRead dispatches POST to /api/v1/chat/messages/{messageId}/read',
      () async {
        RequestOptions? recordedOptions;
        final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
        dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (options, handler) {
              recordedOptions = options;
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: {'success': true, 'readAt': '2026-03-30T10:15:00Z'},
                ),
              );
            },
          ),
        );

        final client = CoreApiClient(customCoreDio: dio);
        final chatApi = ChatApi(client);

        final response = await chatApi.markAsRead('msg_read_test_01');

        expect(recordedOptions?.method, equals('POST'));
        expect(
          recordedOptions?.path,
          equals(ApiEndpoints.chatMessageRead('msg_read_test_01')),
        );
        expect(response['success'], isTrue);
      },
    );
  });

  group('GamificationApi Unit Tests', () {
    test('getProfile dispatches GET to /api/v1/gamification/profile and returns GamificationSummary', () async {
      RequestOptions? recordedOptions;
      final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            recordedOptions = options;
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'totalXp': 1250,
                  'currentLevel': 4,
                  'levelMinXp': 1000,
                  'levelMaxXp': 1500,
                  'streakDays': 14,
                  'isStreakActiveToday': true,
                  'gems': 85,
                  'coins': 340,
                  'totalCompletedLessons': 18,
                  'totalDefeatedBosses': 3,
                  'achievements': ['STREAK_7', 'FIRST_BOSS'],
                },
              ),
            );
          },
        ),
      );

      final client = CoreApiClient(customCoreDio: dio);
      final gamificationApi = GamificationApi(client);

      final profile = await gamificationApi.getProfile();

      expect(recordedOptions?.method, equals('GET'));
      expect(recordedOptions?.path, equals(ApiEndpoints.gamificationProfile));
      expect(profile.totalXp, equals(1250));
      expect(profile.currentLevel, equals(4));
      expect(profile.streakDays, equals(14));
      expect(profile.coins, equals(340));
      expect(profile.unlockedAchievements, contains('FIRST_BOSS'));
    });

    test('getSkillTree dispatches GET to /api/v1/gamification/skill-tree/{courseId}', () async {
      RequestOptions? recordedOptions;
      final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            recordedOptions = options;
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'nodes': [
                    {
                      'id': 'skill_node_01',
                      'title': 'مثلثات مقدماتی',
                      'category': 'MATH',
                      'isUnlocked': true,
                      'isCompleted': true,
                      'dependencies': <String>[],
                      'x': 100.0,
                      'y': 50.0,
                      'xpReward': 150,
                      'completedLessons': 3,
                      'totalLessons': 3,
                    },
                    {
                      'id': 'skill_node_02',
                      'title': 'دایره مثلثاتی پیشرفته',
                      'category': 'MATH',
                      'isUnlocked': false,
                      'isCompleted': false,
                      'dependencies': ['skill_node_01'],
                      'x': 180.0,
                      'y': 120.0,
                      'xpReward': 250,
                      'completedLessons': 0,
                      'totalLessons': 5,
                    },
                  ],
                },
              ),
            );
          },
        ),
      );

      final client = CoreApiClient(customCoreDio: dio);
      final gamificationApi = GamificationApi(client);

      final skillTree = await gamificationApi.getSkillTree('course_math_pro');

      expect(recordedOptions?.method, equals('GET'));
      expect(
        recordedOptions?.path,
        equals(ApiEndpoints.gamificationSkillTree('course_math_pro')),
      );
      expect(skillTree.length, equals(2));
      expect(skillTree[0].id, equals('skill_node_01'));
      expect(skillTree[0].isUnlocked, isTrue);
      expect(skillTree[1].dependencies, contains('skill_node_01'));
    });

    test('unlockSkillNode dispatches POST with courseId and nodeId', () async {
      RequestOptions? recordedOptions;
      final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            recordedOptions = options;
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'success': true,
                  'unlockedNodeId': 'skill_node_02',
                  'remainingCoins': 290,
                },
              ),
            );
          },
        ),
      );

      final client = CoreApiClient(customCoreDio: dio);
      final gamificationApi = GamificationApi(client);

      final result = await gamificationApi.unlockSkillNode(
        courseId: 'course_math_pro',
        nodeId: 'skill_node_02',
      );

      expect(recordedOptions?.method, equals('POST'));
      expect(
        recordedOptions?.path,
        equals(ApiEndpoints.gamificationSkillTreeUnlock),
      );
      expect(recordedOptions?.data['courseId'], equals('course_math_pro'));
      expect(recordedOptions?.data['nodeId'], equals('skill_node_02'));
      expect(result['success'], isTrue);
      expect(result['remainingCoins'], equals(290));
    });

    test(
      'getPet dispatches GET to /api/v1/gamification/pet and returns PetModel',
      () async {
        RequestOptions? recordedOptions;
        final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
        dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (options, handler) {
              recordedOptions = options;
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: {
                    'pet': {
                      'id': 'pet_jahatyar',
                      'name': 'جهت‌یار',
                      'stage': 'TEEN',
                      'mood': 'HAPPY',
                      'level': 5,
                      'currentXp': 850,
                      'requiredXpForNextStage': 1500,
                      'activeSkin': 'golden_feather',
                      'activeHat': 'scholar_cap',
                      'lastInteractedAt': '2026-03-30T09:00:00Z',
                    },
                  },
                ),
              );
            },
          ),
        );

        final client = CoreApiClient(customCoreDio: dio);
        final gamificationApi = GamificationApi(client);

        final pet = await gamificationApi.getPet();

        expect(recordedOptions?.method, equals('GET'));
        expect(recordedOptions?.path, equals(ApiEndpoints.gamificationPet));
        expect(pet.id, equals('pet_jahatyar'));
        expect(pet.stage, equals(PetEvolutionStage.teen));
        expect(pet.mood, equals(PetMood.happy));
        expect(pet.activeSkin, equals('golden_feather'));
        expect(pet.activeHat, equals('scholar_cap'));
      },
    );

    test(
      'interactWithPet dispatches POST to /api/v1/gamification/pet/interact',
      () async {
        RequestOptions? recordedOptions;
        final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
        dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (options, handler) {
              recordedOptions = options;
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: {
                    'success': true,
                    'action': 'FEED',
                    'xpGained': 20,
                    'newEnergy': 90,
                  },
                ),
              );
            },
          ),
        );

        final client = CoreApiClient(customCoreDio: dio);
        final gamificationApi = GamificationApi(client);

        final result = await gamificationApi.interactWithPet(
          action: 'FEED',
          intensity: 2,
        );

        expect(recordedOptions?.method, equals('POST'));
        expect(
          recordedOptions?.path,
          equals(ApiEndpoints.gamificationPetInteract),
        );
        expect(recordedOptions?.data['action'], equals('FEED'));
        expect(recordedOptions?.data['intensity'], equals(2));
        expect(result['xpGained'], equals(20));
        expect(result['newEnergy'], equals(90));
      },
    );
  });

  group('SyncApi Unit Tests', () {
    test(
      'syncBatch dispatches POST to /api/v1/sync/batch with batch payload',
      () async {
        RequestOptions? recordedOptions;
        final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
        dio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (options, handler) {
              recordedOptions = options;
              handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: {
                    'processedItems': 5,
                    'conflicts': [],
                    'serverTimestamp': '2026-03-30T10:20:00Z',
                  },
                ),
              );
            },
          ),
        );

        final client = CoreApiClient(customCoreDio: dio);
        final syncApi = SyncApi(client);

        final payload = {
          'submissions': [
            {
              'examId': 'exam_offline_1',
              'answers': [1, 3, 2],
            },
          ],
          'events': [
            {'type': 'VIDEO_WATCH', 'duration': 120},
          ],
        };

        final result = await syncApi.syncBatch(payload);

        expect(recordedOptions?.method, equals('POST'));
        expect(recordedOptions?.path, equals(ApiEndpoints.syncBatch));
        expect(recordedOptions?.data, equals(payload));
        expect(result['processedItems'], equals(5));
        expect(result['conflicts'], isEmpty);
      },
    );

    test('getSyncStatus dispatches GET to /api/v1/sync/status', () async {
      RequestOptions? recordedOptions;
      final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            recordedOptions = options;
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'status': 'SYNCED',
                  'pendingChanges': 0,
                  'lastSyncedAt': '2026-03-30T10:00:00Z',
                },
              ),
            );
          },
        ),
      );

      final client = CoreApiClient(customCoreDio: dio);
      final syncApi = SyncApi(client);

      final status = await syncApi.getSyncStatus();

      expect(recordedOptions?.method, equals('GET'));
      expect(recordedOptions?.path, equals(ApiEndpoints.syncStatus));
      expect(status['status'], equals('SYNCED'));
      expect(status['pendingChanges'], equals(0));
    });
  });

  group('ApiService Integration & Riverpod Providers Test Suite', () {
    test(
      'ApiService.forTesting initializes and wires all 4 new API clients',
      () {
        final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
        final apiService = ApiService.forTesting(dio: dio);

        expect(apiService.remedial, isA<RemedialApi>());
        expect(apiService.chat, isA<ChatApi>());
        expect(apiService.gamification, isA<GamificationApi>());
        expect(apiService.sync, isA<SyncApi>());
      },
    );

    test('Riverpod providers resolve respective API clients from apiServiceProvider', () {
      final dio = Dio(BaseOptions(baseUrl: ApiEndpoints.coreBaseUrl));
      final testApiService = ApiService.forTesting(dio: dio);

      final container = ProviderContainer(
        overrides: [apiServiceProvider.overrideWithValue(testApiService)],
      );
      addTearDown(container.dispose);

      final remedial = container.read(remedialApiProvider);
      final chat = container.read(chatApiProvider);
      final gamification = container.read(gamificationApiProvider);
      final sync = container.read(syncApiProvider);

      expect(remedial, equals(testApiService.remedial));
      expect(chat, equals(testApiService.chat));
      expect(gamification, equals(testApiService.gamification));
      expect(sync, equals(testApiService.sync));
    });
  });
}
