import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:jahat/services/dio/network_monitor.dart';

void main() {
  final monitor = NetworkMonitor.instance;
  late Dio client;
  setUp(() {
    client = createAppDio(BaseOptions(baseUrl: 'https://example.test'));
    monitor.setEnabled(true);
  });
  tearDown(() {
    client.close();
    monitor.setEnabled(false);
  });

  test('redacts sensitive fields without modifying the exchange', () async {
    client.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          handler.resolve(
            Response(
              requestOptions: request,
              statusCode: 201,
              headers: Headers.fromMap({
                'set-cookie': ['private'],
                'content-length': ['98'],
              }),
              data: {
                'result': [
                  {'refresh_token': 'private', 'name': 'Course'},
                ],
              },
            ),
            true,
          );
        },
      ),
    );
    final response = await client.post(
      '/courses?token=private&page=2',
      options: Options(headers: {'Authorization': 'Bearer private'}),
      data: {'password': 'private', 'count': 2},
    );
    expect(response.data['result'][0]['refresh_token'], 'private');
    final entry = monitor.entries.single;
    expect(entry.status, 201);
    expect(entry.contentLength, '98');
    expect(entry.url, contains('page=2'));
    expect(entry.responseBody, contains('Course'));
    expect(entry.payload, contains('count'));
    for (final field in [
      entry.url,
      entry.requestHeaders,
      entry.payload,
      entry.responseHeaders,
      entry.responseBody,
    ]) {
      expect(field, isNot(contains('private')));
    }
    await client.post('/auth/verify-otp', data: {'value': '123456'});
    expect(monitor.entries.first.payload, '[redacted]');
    expect(monitor.entries.first.responseBody, '[redacted]');
  });

  test(
    'tracks pending calls, errors, pause, clear and session boundaries',
    () async {
      final started = Completer<void>();
      final release = Completer<void>();
      client.interceptors.add(
        InterceptorsWrapper(
          onRequest: (request, handler) async {
            if (request.path == '/slow') {
              started.complete();
              await release.future;
              handler.resolve(
                Response(requestOptions: request, statusCode: 200),
                true,
              );
            } else {
              handler.reject(
                DioException(
                  requestOptions: request,
                  type: DioExceptionType.badResponse,
                  response: Response(
                    requestOptions: request,
                    statusCode: 503,
                    data: {'detail': 'offline'},
                  ),
                ),
                true,
              );
            }
          },
        ),
      );
      final slow = client.get('/slow');
      await started.future;
      expect(monitor.entries.single.pending, isTrue);
      Future<void> failRequest() =>
          expectLater(client.get('/error'), throwsA(isA<DioException>()));
      await failRequest();
      expect(monitor.entries.first.failed, isTrue);
      expect(monitor.entries.first.responseBody, contains('offline'));
      expect(monitor.entries.last.pending, isTrue);
      monitor.togglePause();
      await failRequest();
      expect(monitor.entries, hasLength(2));
      monitor.clear();
      release.complete();
      await slow;
      expect(monitor.entries, isEmpty);
      monitor.togglePause();
      await failRequest();
      expect(monitor.entries.single.status, 503);
      monitor.setEnabled(false);
      await failRequest();
      expect(monitor.entries, isEmpty);
    },
  );

  test('bounds history and leaves response streams untouched', () async {
    monitor.attach(client);
    client.interceptors.add(
      InterceptorsWrapper(
        onRequest: (request, handler) {
          handler.resolve(
            Response(
              requestOptions: request,
              statusCode: 200,
              data: ResponseBody.fromString('sample', 200),
            ),
            true,
          );
        },
      ),
    );
    for (var i = 0; i < NetworkMonitor.capacity; i++) {
      await client.get('/file/$i');
    }
    final last = await client.get('/last');
    expect(monitor.entries, hasLength(NetworkMonitor.capacity));
    expect(monitor.entries.last.url, endsWith('/file/1'));
    expect(monitor.entries.first.responseBody, '[stream]');
    final body = last.data as ResponseBody;
    expect(String.fromCharCodes(await body.stream.first), 'sample');
  });

  test('captures real HTTP responses and connection failures', () async {
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    addTearDown(() => server.close(force: true));
    final url = 'http://127.0.0.1:${server.port}/health';
    server.listen((request) async {
      request.response.headers.contentType = ContentType.json;
      request.response.write('{"healthy":true}');
      await request.response.close();
    });
    final result = await client.get(url);
    expect(result.data['healthy'], true);
    expect(monitor.entries.single.url, url);
    expect(monitor.entries.single.responseBody, contains('"healthy": true'));
    await server.close(force: true);
    await expectLater(client.get(url), throwsA(isA<DioException>()));
    expect(monitor.entries.first.failed, isTrue);
    expect(monitor.entries.first.pending, isFalse);
    expect(monitor.entries.first.status, isNull);
  });
}
