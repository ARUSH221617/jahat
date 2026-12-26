import 'package:dio/dio.dart';

import 'network_monitor.dart';

Dio createAppDio([BaseOptions? options]) {
  final client = Dio(options);
  NetworkMonitor.instance.attach(client);
  return client;
}

final globalDio = createAppDio();
