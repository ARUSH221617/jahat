import 'package:flutter/foundation.dart';

/// Represents the active learning lesson that the student can resume
/// or start next directly from their dashboard hero card.
@immutable
class ResumeLessonModel {
  final String lessonId;
  final String title;
  final String courseId;
  final String courseTitle;
  final String chapterTitle;
  final int chapterOrder;
  final int lessonOrder;
  final int currentTime; // in seconds
  final int duration; // in minutes or seconds
  final double progressPercent; // 0.0 - 100.0
  final bool isCompleted;
  final bool isResume; // true = continuing in-progress lesson; false = starting next lesson
  final String actionLabel; // e.g. "ادامه یادگیری", "شروع درس بعدی"
  final String badgeText; // e.g. "در حال یادگیری", "درس بعدی در مسیر"
  final bool hasActiveLesson;

  const ResumeLessonModel({
    required this.lessonId,
    required this.title,
    required this.courseId,
    required this.courseTitle,
    this.chapterTitle = '',
    this.chapterOrder = 1,
    this.lessonOrder = 1,
    this.currentTime = 0,
    this.duration = 0,
    this.progressPercent = 0.0,
    this.isCompleted = false,
    this.isResume = true,
    this.actionLabel = 'ادامه یادگیری',
    this.badgeText = 'در حال یادگیری',
    this.hasActiveLesson = true,
  });

  factory ResumeLessonModel.fromJson(Map<String, dynamic> json) {
    final rawProgress = json['progressPercent'] ?? json['progress'] ?? 0;
    final progress = (rawProgress is num) ? rawProgress.toDouble() : 0.0;
    final isResumeVal = json['isResume'] is bool
        ? json['isResume'] as bool
        : (progress > 0);
    final hasActive = json['hasActiveLesson'] is bool
        ? json['hasActiveLesson'] as bool
        : true;

    return ResumeLessonModel(
      lessonId: json['lessonId']?.toString() ?? '',
      title: json['title']?.toString() ?? 'درس فعال',
      courseId: json['courseId']?.toString() ?? '',
      courseTitle: json['courseTitle']?.toString() ?? 'مسیر یادگیری',
      chapterTitle: json['chapterTitle']?.toString() ?? '',
      chapterOrder: (json['chapterOrder'] is num)
          ? (json['chapterOrder'] as num).toInt()
          : 1,
      lessonOrder: (json['lessonOrder'] is num)
          ? (json['lessonOrder'] as num).toInt()
          : 1,
      currentTime: (json['currentTime'] is num)
          ? (json['currentTime'] as num).toInt()
          : 0,
      duration: (json['duration'] is num)
          ? (json['duration'] as num).toInt()
          : 0,
      progressPercent: progress.clamp(0.0, 100.0),
      isCompleted: json['isCompleted'] is bool
          ? json['isCompleted'] as bool
          : false,
      isResume: isResumeVal,
      actionLabel:
          json['actionLabel']?.toString() ??
          (isResumeVal ? 'ادامه یادگیری' : 'شروع درس بعدی'),
      badgeText:
          json['badgeText']?.toString() ??
          (isResumeVal ? 'در حال یادگیری' : 'درس بعدی در مسیر'),
      hasActiveLesson: hasActive,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'lessonId': lessonId,
      'title': title,
      'courseId': courseId,
      'courseTitle': courseTitle,
      'chapterTitle': chapterTitle,
      'chapterOrder': chapterOrder,
      'lessonOrder': lessonOrder,
      'currentTime': currentTime,
      'duration': duration,
      'progressPercent': progressPercent,
      'isCompleted': isCompleted,
      'isResume': isResume,
      'actionLabel': actionLabel,
      'badgeText': badgeText,
      'hasActiveLesson': hasActiveLesson,
    };
  }
}
