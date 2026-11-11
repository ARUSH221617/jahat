import 'dart:io';

import 'package:dio/dio.dart';

/// Humanizes network and system errors into user-friendly Persian messages.
/// Strictly adheres to the zero-technical-jargon policy in §6.3.
class ErrorMessages {
  static String humanize(dynamic error) {
    if (error is DioException) {
      switch (error.type) {
        case DioExceptionType.connectionTimeout:
        case DioExceptionType.sendTimeout:
          return 'اتصال کند شد. دوباره امتحان کن.';
        case DioExceptionType.receiveTimeout:
          return 'سرور دیر جواب داد. دوباره بزن.';
        case DioExceptionType.badResponse:
          final statusCode = error.response?.statusCode;
          if (statusCode != null) {
            if (statusCode == 401) {
              return 'لطفاً دوباره وارد حساب کاربری خود شوید.';
            } else if (statusCode == 403) {
              return 'دسترسی به این بخش نداری.';
            } else if (statusCode == 404) {
              return 'این محتوا پیدا نشد.';
            } else if (statusCode == 429) {
              return 'کمی آرام‌تر! چند لحظه صبر کن.';
            } else if (statusCode >= 500 && statusCode < 600) {
              return 'مشکلی از طرف ما بود. داریم درستش می‌کنیم.';
            }
          }
          return 'پاسخ سرور نامعتبر است. دوباره امتحان کنید.';
        case DioExceptionType.connectionError:
          return 'اینترنت قطع است.';
        case DioExceptionType.cancel:
          return 'عملیات لغو شد.';
        default:
          if (error.error is SocketException) {
            return 'اینترنت قطع است.';
          }
          return 'مشکلی در برقراری ارتباط پیش آمد. دوباره تلاش کن.';
      }
    }

    if (error is SocketException) {
      return 'اینترنت قطع است.';
    }

    if (error is String && error.trim().isNotEmpty) {
      // Filter out raw system jargon
      if (error.toLowerCase().contains('socketexception') ||
          error.toLowerCase().contains('failed host lookup')) {
        return 'اینترنت قطع است.';
      }
      if (error.toLowerCase().contains('timeout')) {
        return 'اتصال کند شد. دوباره امتحان کن.';
      }
      return error;
    }

    return 'مشکلی در برقراری ارتباط پیش آمد. دوباره تلاش کن.';
  }
}
