import 'dart:async';
import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/config/providers/auth_state_provider.dart';
import 'package:jahat/main.dart';
import 'package:jahat/models/chat/chat_message_model.dart';
import 'package:jahat/models/gamification/pet_model.dart';
import 'package:jahat/pages/chat/chat_room_page.dart';
import 'package:jahat/provider/chat_provider.dart';
import 'package:jahat/provider/chat_settings_provider.dart';
import 'package:jahat/provider/pet_provider.dart';
import 'package:jahat/provider/roadmap_provider.dart';
import 'package:jahat/provider/user_provider.dart';
import 'package:jahat/services/api/core_api_client.dart';
import 'package:jahat/services/api/gamification_api.dart';
import 'package:jahat/services/api/roadmap_api.dart';
import 'package:jahat/services/cache_service.dart';
import 'package:jahat/services/chat_realtime_service.dart';
import 'package:jahat/services/database/migrations.dart';
import 'package:jahat/services/database/roadmap_dao.dart';
import 'package:jahat/services/database_service.dart';
import 'package:jahat/services/logger/startup_audit_service.dart';
import 'package:jahat/widgets/hodhod/hodhod.dart';
import 'package:shared_preferences/shared_preferences.dart';
// ignore: depend_on_referenced_packages
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  group(
    'Gate 2 Challenger - RoadmapNotifier 3-way cancellation & error ordering',
    () {
      test('Late non-cancel failure from superseded load does not overwrite newer load', () async {
        sqfliteFfiInit();
        final db = await databaseFactoryFfi.openDatabase(inMemoryDatabasePath);
        await Migrations.createTables(db);
        await RoadmapDao.createTables(db);
        final dbService = DatabaseService.forTesting(db);

        final course2Gate = Completer<void>();
        final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1'));
        dio.httpClientAdapter = _MultiScenarioAdapter((
          options,
          cancelFuture,
        ) async {
          if (options.path.contains('course_1')) {
            await Future<void>.delayed(const Duration(milliseconds: 80));
            throw DioException(
              requestOptions: options,
              type: DioExceptionType.cancel,
            );
          }
          if (options.path.contains('course_2')) {
            await course2Gate.future;
            throw DioException(
              requestOptions: options,
              type: DioExceptionType.connectionError,
            );
          }
          if (options.path.endsWith('/progress')) {
            return {
              'progress': {
                'roadmapId': 'rm_3',
                'status': 'IN_PROGRESS',
                'currentOrder': 1,
                'nodesProgress': <dynamic>[],
              },
            };
          }
          return {
            'roadmap': {
              'id': 'rm_3',
              'courseId': 'course_3',
              'title': 'دوره سوم',
              'isPublished': true,
              'nodes': <dynamic>[],
            },
          };
        });

        final roadmapApi = RoadmapApi(
          CoreApiClient(
            customCoreDio: dio,
            customCacheService: CacheService(cacheDao: dbService.cacheDao),
          ),
        );
        final notifier = RoadmapNotifier(null, dbService, roadmapApi);

        final f1 = notifier.loadRoadmap('course_1', forceRefresh: true);
        final f2 = notifier.loadRoadmap('course_2', forceRefresh: true);
        final f3 = notifier.loadRoadmap('course_3', forceRefresh: true);
        await f3;
        course2Gate.complete();
        await Future.wait([f1, f2]);

        expect(notifier.state.roadmap?.courseId, equals('course_3'));
        expect(notifier.state.error, isNull);
        expect(notifier.state.isLoading, isFalse);
        await db.close();
      });
    },
  );

  group('Gate 2 Challenger - PetNotifier boundary transitions', () {
    test('PetNotifier transitions cleanly at 149->150, 599->600, 1499->1500 and keeps 0 XP on setMood', () async {
      int serverXp = 149;
      String stageFor(int xp) {
        if (xp >= 1500) return 'MASTER';
        if (xp >= 600) return 'TEEN';
        if (xp >= 150) return 'INFANT';
        return 'EGG';
      }

      int nextFor(int xp) {
        if (xp >= 1500) return 5000;
        if (xp >= 600) return 1500;
        if (xp >= 150) return 600;
        return 150;
      }

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1'));
      dio.httpClientAdapter = _MultiScenarioAdapter((options, _) async {
        if (options.method == 'POST') {
          final data = options.data is Map ? options.data as Map : {};
          final act = (data['action'] ?? '').toString().toUpperCase();
          if (act != 'MOOD' && act != 'CUSTOMIZE') {
            serverXp += 10;
          }
        }
        return {
          'pet': {
            'id': 'pet_1',
            'name': 'جهت‌یار',
            'stage': stageFor(serverXp),
            'mood': 'HAPPY',
            'level': (serverXp ~/ 150) + 1,
            'currentXp': serverXp,
            'requiredXpForNextStage': nextFor(serverXp),
          },
        };
      });

      final api = GamificationApi(CoreApiClient(customCoreDio: dio));
      final notifier = PetNotifier(null, api);
      await notifier.fetchPet();
      expect(notifier.state.stage, equals(PetEvolutionStage.egg));

      // 149 -> 159 => INFANT
      await notifier.interact(bonusXp: 10);
      expect(notifier.state.stage, equals(PetEvolutionStage.infant));

      // 599 -> 609 => TEEN
      serverXp = 599;
      await notifier.fetchPet();
      await notifier.interact(bonusXp: 10);
      expect(notifier.state.stage, equals(PetEvolutionStage.teen));

      // 1499 -> 1509 => MASTER
      serverXp = 1499;
      await notifier.fetchPet();
      await notifier.interact(bonusXp: 10);
      expect(notifier.state.stage, equals(PetEvolutionStage.master));

      final beforeMoodXp = notifier.state.currentXp;
      await notifier.setMood(PetMood.studying);
      expect(notifier.state.currentXp, equals(beforeMoodXp));
      expect(notifier.state.mood, equals(PetMood.studying));
    });
  });

  group('Gate 2 Challenger - StartupGate & routerProvider override', () {
    testWidgets(
      'Authenticated StartupGate provides overridden routerProvider with isLoggedIn=true',
      (tester) async {
        bool? resolvedLoggedIn;
        String? resolvedLocation;

        await tester.pumpWidget(
          ProviderScope(
            child: StartupGate(
              startupAudit: StartupAuditService(),
              initializeAppFn: (audit, {dependencies, ref}) async {
                return const StartupResult(errors: [], isAuthenticated: true);
              },
              appBuilder: (initialLink) {
                return Consumer(
                  builder: (context, ref, _) {
                    final auth = ref.watch(authStateProvider);
                    final router = ref.watch(routerProvider);
                    resolvedLoggedIn = auth.isLoggedIn;
                    resolvedLocation =
                        router.routeInformationProvider.value.uri.path;
                    return MaterialApp.router(routerConfig: router);
                  },
                );
              },
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        expect(resolvedLoggedIn, isTrue);
        expect(resolvedLocation, equals('/dashboard'));
      },
    );
  });

  group('Gate 2 Challenger - HodhodAnimationWidget rapid tap & dispose', () {
    testWidgets(
      'Rapid 10x multi-tap followed by immediate unmount throws no errors',
      (tester) async {
        final controller = HodhodController(
          initialPose: HodhodPose.wave,
          initialSpeech: 'سلام',
        );

        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: HodhodAnimationWidget(
                controller: controller,
                size: 200,
                showSpeechBubble: true,
                onTap: () => controller.react(speech: 'تپ!'),
              ),
            ),
          ),
        );

        for (int i = 0; i < 10; i++) {
          await tester.tap(find.byType(HodhodAnimationWidget));
          await tester.pump(const Duration(milliseconds: 30));
        }

        // Unmount immediately mid-animation & pending revert timer
        await tester.pumpWidget(
          const MaterialApp(home: Scaffold(body: SizedBox())),
        );
        await tester.pump(const Duration(milliseconds: 1600));
        expect(tester.takeException(), isNull);
        controller.dispose();
      },
    );
  });

  group(
    'Gate 2 Challenger - ChatRoomPage Enter vs Shift+Enter vs IME composing',
    () {
      testWidgets(
        'Enter sends when sendByEnter=true and Shift+Enter inserts newline without sending',
        (tester) async {
          final chatNotifier = _RecordingChatNotifier();

          await tester.pumpWidget(
            ProviderScope(
              overrides: [
                chatProvider.overrideWith(() => chatNotifier),
                chatSettingsProvider.overrideWith(
                  _AlwaysEnterChatSettingsNotifier.new,
                ),
                userProviderNotifier.overrideWith(_StaticUserNotifier.new),
                chatConnectionStateProvider.overrideWith(
                  (_) => Stream.value(ChatConnectionState.connected),
                ),
              ],
              child: const MaterialApp(home: ChatRoomPage(roomId: 'room_1')),
            ),
          );

          await tester.pump();
          await tester.pump(const Duration(milliseconds: 50));

          final textFieldFinder = find.byType(TextField);
          expect(textFieldFinder, findsOneWidget);
          await tester.tap(textFieldFinder);
          await tester.pump();

          // 1. Shift + Enter should NOT send
          await tester.enterText(textFieldFinder, 'خط اول');
          await tester.pump();
          await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
          await tester.sendKeyDownEvent(LogicalKeyboardKey.enter);
          await tester.sendKeyUpEvent(LogicalKeyboardKey.enter);
          await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
          await tester.pump();
          expect(chatNotifier.sentContents, isEmpty);

          // 2. Plain Enter (no Shift, no active IME composing) SHOULD send
          final textField = tester.widget<TextField>(textFieldFinder);
          textField.controller!.value = const TextEditingValue(
            text: 'پیام نهایی',
            selection: TextSelection.collapsed(offset: 10),
            composing: TextRange.empty,
          );
          await tester.pump();
          await tester.sendKeyDownEvent(LogicalKeyboardKey.enter);
          await tester.sendKeyUpEvent(LogicalKeyboardKey.enter);
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 200));
          expect(chatNotifier.sentContents, equals(['پیام نهایی']));
        },
      );

      testWidgets('IME composing Enter must not send uncommitted composition', (
        tester,
      ) async {
        final chatNotifier = _RecordingChatNotifier();

        await tester.pumpWidget(
          ProviderScope(
            overrides: [
              chatProvider.overrideWith(() => chatNotifier),
              chatSettingsProvider.overrideWith(
                _AlwaysEnterChatSettingsNotifier.new,
              ),
              userProviderNotifier.overrideWith(_StaticUserNotifier.new),
              chatConnectionStateProvider.overrideWith(
                (_) => Stream.value(ChatConnectionState.connected),
              ),
            ],
            child: const MaterialApp(home: ChatRoomPage(roomId: 'room_1')),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 50));

        final textFieldFinder = find.byType(TextField);
        await tester.tap(textFieldFinder);
        await tester.pump();

        final textField = tester.widget<TextField>(textFieldFinder);
        textField.controller!.value = const TextEditingValue(
          text: 'سلام',
          selection: TextSelection.collapsed(offset: 4),
          composing: TextRange(start: 0, end: 4),
        );
        await tester.pump();
        await tester.sendKeyDownEvent(LogicalKeyboardKey.enter);
        await tester.sendKeyUpEvent(LogicalKeyboardKey.enter);
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 200));
        expect(
          chatNotifier.sentContents,
          isEmpty,
          reason: 'Enter during active IME composition must not send uncommitted text',
        );
      });
    },
  );
}

class _MultiScenarioAdapter implements HttpClientAdapter {
  final Future<Map<String, dynamic>> Function(
    RequestOptions options,
    Future<void>? cancelFuture,
  )
  onFetch;

  _MultiScenarioAdapter(this.onFetch);

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    final payload = await onFetch(options, cancelFuture);
    return ResponseBody.fromString(
      jsonEncode(payload),
      200,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

class _RecordingChatNotifier extends ChatNotifier {
  final List<String> sentContents = [];

  _RecordingChatNotifier() : super(null, null, null, null);

  @override
  ChatState build() => const ChatState(activeRoomId: 'room_1');

  @override
  Future<void> initContactsOnFirstOpen() async {}

  @override
  Future<void> loadRooms() async {}

  @override
  Future<void> selectRoom(String roomId) async {
    state = state.copyWith(activeRoomId: roomId, isMessagesLoading: false);
  }

  @override
  Future<void> loadMessages(String roomId) async {}

  @override
  Future<void> sendMessage({
    required String content,
    MessageType type = MessageType.text,
    String? mediaUrl,
    String? fileName,
    int? fileSizeBytes,
    int? audioDurationSec,
    List<double>? waveformSamples,
    String? replyToId,
  }) async {
    sentContents.add(content);
  }
}

class _AlwaysEnterChatSettingsNotifier extends ChatSettingsNotifier {
  @override
  ChatSettingsState build() =>
      const ChatSettingsState(sendByEnter: true, isLoaded: true);
}

class _StaticUserNotifier extends UserProvider {
  @override
  UserState build() => const UserState(userRole: 'student');
}
