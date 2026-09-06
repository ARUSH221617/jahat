import 'package:flutter/foundation.dart';

@immutable
class CertificateSummaryModel {
  final String id;
  final String certificateNo;
  final String courseId;
  final String courseTitle;
  final String studentName;
  final double score;
  final String? verificationUrl;
  final DateTime issuedAt;

  const CertificateSummaryModel({
    required this.id,
    required this.certificateNo,
    required this.courseId,
    required this.courseTitle,
    required this.studentName,
    required this.score,
    this.verificationUrl,
    required this.issuedAt,
  });

  factory CertificateSummaryModel.fromJson(Map<String, dynamic> json) {
    return CertificateSummaryModel(
      id: json['id']?.toString() ?? '',
      certificateNo: json['certificateNo']?.toString() ?? '',
      courseId: json['courseId']?.toString() ?? '',
      courseTitle: json['courseTitle'] ?? '',
      studentName: json['studentName'] ?? '',
      score: (json['score'] is num) ? (json['score'] as num).toDouble() : 0.0,
      verificationUrl: json['verificationUrl'],
      issuedAt: json['issuedAt'] != null
          ? (DateTime.tryParse(json['issuedAt']) ?? DateTime.now())
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'certificateNo': certificateNo,
      'courseId': courseId,
      'courseTitle': courseTitle,
      'studentName': studentName,
      'score': score,
      if (verificationUrl != null) 'verificationUrl': verificationUrl,
      'issuedAt': issuedAt.toIso8601String(),
    };
  }
}
