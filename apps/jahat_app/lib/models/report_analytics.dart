import 'package:jahat/utils/jdf.dart';

/// Supported analytics range filters.
enum AnalyticsRange { weekly, monthly, term }

extension AnalyticsRangeX on AnalyticsRange {
  String get apiValue {
    switch (this) {
      case AnalyticsRange.weekly:
        return 'weekly';
      case AnalyticsRange.monthly:
        return 'monthly';
      case AnalyticsRange.term:
        return 'term';
    }
  }

  String get label {
    switch (this) {
      case AnalyticsRange.weekly:
        return 'هفتگی';
      case AnalyticsRange.monthly:
        return 'ماهانه';
      case AnalyticsRange.term:
        return 'ترم';
    }
  }
}

class PerformanceTrendPoint {
  final DateTime bucketDate;
  final double averageScore;

  const PerformanceTrendPoint({
    required this.bucketDate,
    required this.averageScore,
  });

  factory PerformanceTrendPoint.fromJson(Map<String, dynamic> json) {
    return PerformanceTrendPoint(
      bucketDate: _parseDate(json),
      averageScore: ((json['average_score'] ?? json['score'] ?? 0) as num)
          .toDouble(),
    );
  }
}

class AttendanceTrendPoint {
  final DateTime bucketDate;
  final double attendanceRate;

  const AttendanceTrendPoint({
    required this.bucketDate,
    required this.attendanceRate,
  });

  factory AttendanceTrendPoint.fromJson(Map<String, dynamic> json) {
    return AttendanceTrendPoint(
      bucketDate: _parseDate(json),
      attendanceRate:
          ((json['attendance_rate'] ?? json['attendance'] ?? 0) as num)
              .toDouble(),
    );
  }
}

class ExamTrendPoint {
  final DateTime bucketDate;
  final double averageScore;
  final int examsCount;

  const ExamTrendPoint({
    required this.bucketDate,
    required this.averageScore,
    required this.examsCount,
  });

  factory ExamTrendPoint.fromJson(Map<String, dynamic> json) {
    return ExamTrendPoint(
      bucketDate: _parseDate(json),
      averageScore: ((json['average_score'] ?? json['score'] ?? 0) as num)
          .toDouble(),
      examsCount: ((json['exams_count'] ?? json['count'] ?? 0) as num).toInt(),
    );
  }
}

DateTime _parseDate(Map<String, dynamic> json) {
  final raw = (json['bucket_date'] ?? json['date'] ?? json['bucket_start'])
      ?.toString();
  if (raw == null || raw.isEmpty) {
    return DateTime.now();
  }
  return DateTime.tryParse(raw)?.toLocal() ?? DateTime.now();
}

String toPersianDigits(String input) {
  const latin = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  var result = input;
  for (var i = 0; i < latin.length; i++) {
    result = result.replaceAll(latin[i], persian[i]);
  }
  return result;
}

String formatJalaliBucketLabel(DateTime date) {
  final jalali = gregorianToJalali(date.year, date.month, date.day);
  final month = jalali[1].toString().padLeft(2, '0');
  final day = jalali[2].toString().padLeft(2, '0');
  return toPersianDigits('$month/$day');
}
