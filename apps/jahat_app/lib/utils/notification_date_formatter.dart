import 'package:jahat/utils/jdf.dart';

/// Formats notification dates consistently across the app.
class NotificationDateFormatter {
  static const String _unknownFallback = 'نامشخص';

  /// Parses a server-provided timestamp into local [DateTime].
  static DateTime? parse(String? rawDate) {
    if (rawDate == null || rawDate.trim().isEmpty) {
      return null;
    }

    final value = rawDate.trim();

    final parsed = DateTime.tryParse(value);
    if (parsed != null) {
      return parsed.isUtc ? parsed.toLocal() : parsed;
    }

    final epoch = int.tryParse(value);
    if (epoch != null) {
      final isMilliseconds = value.length > 10;
      final date = DateTime.fromMillisecondsSinceEpoch(
        isMilliseconds ? epoch : epoch * 1000,
        isUtc: true,
      );
      return date.toLocal();
    }

    return null;
  }

  /// Returns relative time for recent dates and Jalali date for older values.
  static String format(String? rawDate, {DateTime? now}) {
    final date = parse(rawDate);
    if (date == null) {
      return _unknownFallback;
    }

    final current = now ?? DateTime.now();
    final diff = current.difference(date);

    if (diff.isNegative) {
      return _formatJalaliDate(date);
    }

    if (diff.inMinutes < 1) {
      return 'لحظاتی پیش';
    }
    if (diff.inHours < 1) {
      return '${_toPersianDigits(diff.inMinutes.toString())} دقیقه پیش';
    }
    if (diff.inDays < 1) {
      return '${_toPersianDigits(diff.inHours.toString())} ساعت پیش';
    }
    if (diff.inDays < 7) {
      return '${_toPersianDigits(diff.inDays.toString())} روز پیش';
    }

    return _formatJalaliDate(date);
  }

  static String _formatJalaliDate(DateTime date) {
    final jalali = gregorianToJalali(date.year, date.month, date.day);
    final year = _toPersianDigits(jalali[0].toString());
    final month = _toPersianDigits(jalali[1].toString().padLeft(2, '0'));
    final day = _toPersianDigits(jalali[2].toString().padLeft(2, '0'));
    return '$year/$month/$day';
  }

  static String _toPersianDigits(String input) {
    const latin = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    const persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

    var result = input;
    for (var i = 0; i < latin.length; i++) {
      result = result.replaceAll(latin[i], persian[i]);
    }
    return result;
  }
}
