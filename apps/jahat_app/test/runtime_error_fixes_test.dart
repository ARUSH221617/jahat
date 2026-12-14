import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';
import 'package:jahat/models/chat/chat_room_model.dart';
import 'package:jahat/models/exam.dart';
import 'package:jahat/models/exam_api_model.dart';
import 'package:jahat/models/exam_details.dart';
import 'package:jahat/models/exam_submission.dart';
import 'package:jahat/models/notification.dart';
import 'package:jahat/models/quiz_api_model.dart';
import 'package:jahat/models/user.dart';
import 'package:jahat/models/user_activity.dart';
import 'package:jahat/models/user_grade.dart';
import 'package:jahat/models/user_progress.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/database_service.dart';

void main() {
  group(
    'Runtime Error Fixes - Error 1: User ID parsing (CUID String vs int)',
    () {
      test('User.fromMap parses Prisma cuid string id without TypeError', () {
        const cuid = 'cmtjyy51a0000d0h6xj7kfjwc';
        final map = {
          'id': cuid,
          'name': 'Test User',
          'mobile': '09123456789',
          'role': 'USER',
          'createdAt': '2026-03-30T10:00:00.000Z',
          'updatedAt': '2026-03-30T11:00:00.000Z',
        };

        final user = User.fromMap(map);
        expect(user.id, equals(cuid));
        expect(user.name, equals('Test User'));
        expect(user.createdAt.year, equals(2026));
        expect(user.updatedAt.year, equals(2026));

        final outMap = user.toMap();
        expect(outMap['id'], equals(cuid));

        final updated = user.copyWith(name: 'Updated Name');
        expect(updated.id, equals(cuid));
        expect(updated.name, equals('Updated Name'));
      });

      test('User.fromMap continues to parse legacy integer id', () {
        final map = {
          'id': 42,
          'name': 'Int User',
          'mobile': '09121111111',
          'role': 'USER',
        };

        final user = User.fromMap(map);
        expect(user.id, equals(42));
        expect(user.toMap()['id'], equals(42));
      });

      test(
        'Notification parses cuid string id, read boolean, and timestamps',
        () {
          const notifCuid = 'notif_cmtjyy51a0000d0h6xj7';
          final json = {
            'id': notifCuid,
            'title': 'Test Notice',
            'body': 'Message content',
            'read': true,
            'createdAt': '2026-03-30T12:00:00.000Z',
          };

          final notification = Notification.fromJson(json);
          expect(notification.id, equals(notifCuid));
          expect(notification.title, equals('Test Notice'));
          expect(notification.message, equals('Message content'));
          expect(notification.isRead, isTrue);

          final map = notification.toMap();
          expect(map['id'], equals(notifCuid));
          expect(map['is_read'], isTrue);
        },
      );
    },
  );

  group('Runtime Error Fixes - Error 2: Dashboard progress, grades, activity FormatException', () {
    test('UserProgress, UserGrade, and UserActivity parse safely from various backend shapes', () {
      final progress = UserProgress.fromJson({
        'lastWatchedAt': '2026-03-30T10:00:00Z',
        'progress': 88,
      });
      expect(progress.score, equals(88.0));
      expect(progress.timestamp.year, equals(2026));

      final grade = UserGrade.fromJson({
        'title': 'Computer Science',
        'score': 19.5,
      });
      expect(grade.subject, equals('Computer Science'));
      expect(grade.grade, equals(19.5));

      final activity = UserActivity.fromJson({
        'action': 'watched_lesson',
        'name': 'Lesson 1: Intro',
        'completed': true,
        'lastWatchedAt': '2026-03-30T11:00:00Z',
        'percentage': 100,
      });
      expect(activity.type, equals('watched_lesson'));
      expect(activity.title, equals('Lesson 1: Intro'));
      expect(activity.status, equals('completed'));
      expect(activity.progress, equals(1.0));
    });

    test('ApiService does not throw FormatException when backend returns map for progress/grades/activity', () async {
      final dio = Dio(BaseOptions(baseUrl: ApiService.baseUrl));
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'metrics': {'totalScore': 100},
                  'recentOrders': [],
                  'user': {
                    'id': 'cmtjyy51a0000d0h6xj7kfjwc',
                    'name': 'Test User',
                  },
                },
              ),
            );
          },
        ),
      );

      final container = ProviderContainer(
        overrides: [
          apiServiceProvider.overrideWith(
            (ref) => ApiService(ref: ref, dio: dio),
          ),
        ],
      );
      addTearDown(container.dispose);

      final api = container.read(apiServiceProvider);

      final progress = await api.getUserProgress();
      expect(progress, isA<List<dynamic>>());

      final grades = await api.getUserGrades();
      expect(grades, isA<List<dynamic>>());

      final activity = await api.getUserActivity();
      expect(activity, isA<List<dynamic>>());

      final notifications = await api.getNotifications();
      expect(notifications, isA<List<dynamic>>());
    });

    test('ExamResult supports cuid string studentId', () {
      const cuid = 'cmtjyy51a0000d0h6xj7kfjwc';
      final result = ExamResult(
        id: 1,
        examId: 2,
        studentId: cuid,
        score: 18.5,
        grade: 'A',
      );
      expect(result.studentId, equals(cuid));
      final map = result.toMap();
      expect(map['student_id'], equals(cuid));
      final fromMapResult = ExamResult.fromMap(map);
      expect(fromMapResult.studentId, equals(cuid));
    });

    test('ChatRoom.fromJson parses dynamic map lastMessage safely', () {
      final dynamicRawMap = <dynamic, dynamic>{
        'id': 'room_1',
        'title': 'Test Room',
        'type': 'DIRECT',
        'unreadCount': 2,
        'isOnline': true,
        'lastMessage': <dynamic, dynamic>{
          'id': 'msg_1',
          'roomId': 'room_1',
          'senderId': 'cmtjyy51a0000d0h6xj7kfjwc',
          'senderName': 'Tester',
          'content': 'Hello world',
        },
      };

      final room = ChatRoom.fromJson(Map<String, dynamic>.from(dynamicRawMap));
      expect(room.id, equals('room_1'));
      expect(room.lastMessage, isNotNull);
      expect(room.lastMessage?.content, equals('Hello world'));
      expect(room.lastMessage?.senderId, equals('cmtjyy51a0000d0h6xj7kfjwc'));
    });
  });

  group('Runtime Error Fixes - Error 3: Roadmap API and URL normalization', () {
    test(
      'CoreApiClient normalizes path to prevent duplicate /api/v1/api/v1',
      () async {
        final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1/'));
        final client = CoreApiClient(customCoreDio: dio);

        client.coreDio.interceptors.add(
          InterceptorsWrapper(
            onRequest: (options, handler) {
              // Verify normalized path without duplicate /api/v1 prefix
              expect(options.path, equals('courses/course_default/roadmap'));
              return handler.resolve(
                Response(
                  requestOptions: options,
                  statusCode: 200,
                  data: {
                    'course': {'id': 'course_default'},
                    'roadmap': {
                      'id': 'roadmap_1',
                      'courseId': 'course_default',
                      'title': 'Test Roadmap',
                      'isPublished': true,
                      'nodes': [
                        {
                          'id': 'node_1',
                          'roadmapId': 'roadmap_1',
                          'title': 'Intro Node',
                          'type': 'VIDEO_LESSON',
                          'order': 1,
                          'positionX': 100.0,
                          'positionY': 100.0,
                          'xpReward': 50,
                          'gemsReward': 5,
                          'isRequired': true,
                          'unlockType': 'PREVIOUS_COMPLETED',
                        },
                      ],
                    },
                  },
                ),
              );
            },
          ),
        );

        final roadmapApi = RoadmapApi(client);
        final roadmap = await roadmapApi.getCourseRoadmap(
          'course_default',
          useCache: false,
        );

        expect(roadmap.id, equals('roadmap_1'));
        expect(roadmap.courseId, equals('course_default'));
        expect(roadmap.nodes.length, equals(1));
        expect(roadmap.nodes.first.title, equals('Intro Node'));
      },
    );

    test('RoadmapApi handles roadmap progress response cleanly', () async {
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3001/api/v1/'));
      final client = CoreApiClient(customCoreDio: dio);

      client.coreDio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            expect(
              options.path,
              equals('courses/course_default/roadmap/progress'),
            );
            return handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'progress': {
                    'roadmapId': 'roadmap_1',
                    'status': 'IN_PROGRESS',
                    'currentOrder': 1,
                    'nodesProgress': [
                      {
                        'nodeId': 'node_1',
                        'userId': 'user_1',
                        'status': 'AVAILABLE',
                        'score': null,
                        'stars': 0,
                        'attempts': 0,
                      },
                    ],
                  },
                },
              ),
            );
          },
        ),
      );

      final roadmapApi = RoadmapApi(client);
      final progress = await roadmapApi.getCourseRoadmapProgress(
        'course_default',
      );

      expect(progress.roadmapId, equals('roadmap_1'));
      expect(progress.nodesProgress.length, equals(1));
      expect(progress.nodesProgress.first.isAvailable, isTrue);
      expect(progress.nodesProgress.first.isLocked, isFalse);
    });
  });

  group('Runtime Error Fixes - Error 4: DatabaseService initialization on desktop/Windows', () {
    test('DatabaseService._initDatabase sets up databaseFactory without StateError', () async {
      final db = await DatabaseService().database;
      expect(db.isOpen, isTrue);
      expect(DatabaseService().userDao, isNotNull);
      expect(DatabaseService().chatDao, isNotNull);
      expect(DatabaseService().gamificationDao, isNotNull);
      expect(DatabaseService().roadmapDao, isNotNull);
      expect(DatabaseService().remedialDao, isNotNull);
      expect(DatabaseService().examDao, isNotNull);
    });
  });

  group('QA Remediation - Exam CUID Models & Single-Fetch /exams', () {
    test('ExamApiModel, QuizApiModel, ExamDetails, and ExamSession parse Prisma cuid strings', () {
      final exam = ExamApiModel.fromJson({
        'id': 'cmexam123cuid',
        'courseId': 'cmcourse456cuid',
        'title': 'آزمون فصل اول',
        'durationMin': 25,
        'createdAt': '2026-12-01T10:00:00.000Z',
      });
      expect(exam.id, equals('cmexam123cuid'));
      expect(exam.courseId, equals('cmcourse456cuid'));
      expect(exam.durationMinutes, equals(25));

      final quiz = QuizApiModel.fromJson({
        'id': 'cmquiz789cuid',
        'courseId': 'cmcourse456cuid',
        'lessonId': 'cmlesson111cuid',
        'question': 'حاصل ۲+۲ چیست؟',
        'createdAt': '2026-12-01T10:00:00.000Z',
      });
      expect(quiz.id, equals('cmquiz789cuid'));
      expect(quiz.courseId, equals('cmcourse456cuid'));
      expect(quiz.title, equals('حاصل ۲+۲ چیست؟'));

      final details = ExamDetails.fromJson({
        'exam': {
          'id': 'cmexam123cuid',
          'title': 'آزمون فصل اول',
          'durationMin': 25,
          'questions': [
            {
              'id': 'cmq1cuid',
              'questionText': 'سوال ۱',
              'type': 'MULTIPLE_CHOICE',
              'options': [
                {'id': 'o1', 'text': 'گزینه ۱'},
                {'id': 'o2', 'text': 'گزینه ۲'},
              ],
            },
          ],
        },
      });
      expect(details.id, equals('cmexam123cuid'));
      expect(details.questions.single.id, equals('cmq1cuid'));
      expect(details.questions.single.options, equals(['گزینه ۱', 'گزینه ۲']));

      final session = ExamSession.fromJson({
        'submissionId': 'cmsub001',
        'examId': 'cmexam123cuid',
        'startedAt': '2026-12-01T10:00:00.000Z',
        'durationMin': 25,
      });
      expect(session.examSessionId, equals('cmsub001'));
      expect(
        session.endTime.difference(session.startTime).inMinutes,
        equals(25),
      );
    });

    test('ApiService.refreshExamsAndQuizzes fetches /exams once and splits exams & quizzes', () async {
      int examsRequests = 0;
      final dio = Dio(BaseOptions(baseUrl: ApiService.baseUrl));
      dio.interceptors.add(
        InterceptorsWrapper(
          onRequest: (options, handler) {
            if (options.path == '/exams') {
              examsRequests++;
            }
            handler.resolve(
              Response(
                requestOptions: options,
                statusCode: 200,
                data: {
                  'exams': [
                    {
                      'id': 'cmexam1',
                      'courseId': 'cmcourse1',
                      'title': 'آزمون اول',
                      'durationMin': 30,
                      'createdAt': '2026-12-01T10:00:00.000Z',
                    },
                  ],
                  'quizzes': [
                    {
                      'id': 'cmquiz1',
                      'courseId': 'cmcourse1',
                      'lessonId': 'cmlesson1',
                      'title': 'کوییز ۱',
                      'createdAt': '2026-12-01T10:00:00.000Z',
                    },
                  ],
                },
              ),
            );
          },
        ),
      );

      final container = ProviderContainer(
        overrides: [
          apiServiceProvider.overrideWith(
            (ref) => ApiService(ref: ref, dio: dio),
          ),
        ],
      );
      addTearDown(container.dispose);

      final api = container.read(apiServiceProvider);
      final res = await api.refreshExamsAndQuizzes();
      expect(examsRequests, equals(1));
      expect((res['exams'] as List).length, equals(1));
      expect((res['quizzes'] as List).length, equals(1));
      expect((res['quizzes'] as List).first['id'], equals('cmquiz1'));
    });
  });
}
