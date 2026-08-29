import 'dart:async';

import 'package:jahat/models/exam_details.dart';
import 'package:jahat/models/exam_result.dart';
import 'package:jahat/models/exam_submission.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/exam_service.dart';
import 'package:flutter/foundation.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

final examProviderNotifier = ChangeNotifierProvider<ExamProvider>((ref) {
  final service = ref.watch(examServiceProvider);
  return ExamProvider(service);
});

class ExamProvider extends ChangeNotifier {
  final ExamService _examService;

  ExamProvider(this._examService);

  bool _isLoading = false;
  bool _isSubmitting = false;
  bool _isLoadingResult = false;
  String? _error;

  ExamDetails? _examDetails;
  ExamSession? _activeSession;
  final Map<int, String> _selectedAnswers = {};
  ExamSubmission? _submission;
  ExamResult? _result;
  Duration? _remainingTime;
  Timer? _ticker;
  String? _submitToken;

  bool get isLoading => _isLoading;
  bool get isSubmitting => _isSubmitting;
  bool get isLoadingResult => _isLoadingResult;
  String? get error => _error;
  ExamDetails? get examDetails => _examDetails;
  ExamSession? get activeSession => _activeSession;
  Map<int, String> get selectedAnswers => Map.unmodifiable(_selectedAnswers);
  ExamSubmission? get submission => _submission;
  ExamResult? get result => _result;
  Duration? get remainingTime => _remainingTime;

  bool get canSubmit =>
      _examDetails != null &&
      _selectedAnswers.length == _examDetails!.questions.length &&
      !_isSubmitting;

  Future<void> loadExamDetails(int examId) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _examDetails = await _examService.getExamDetails(examId);
    } catch (e) {
      _error = e.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> startExamSession(int examId) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      _activeSession = await _examService.startExamSession(examId);
      _startTicker();
    } catch (e) {
      _error = e.toString();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  void selectAnswer(int questionId, String answer) {
    if (answer.trim().isEmpty) {
      _selectedAnswers.remove(questionId);
    } else {
      _selectedAnswers[questionId] = answer;
    }
    notifyListeners();
  }

  Future<ExamResult?> submitExamAnswersAndAwaitResult() async {
    if (_activeSession == null || _isSubmitting) {
      return _result;
    }

    _isSubmitting = true;
    _error = null;
    notifyListeners();

    try {
      _submitToken ??= _buildSubmitToken();
      final answers = _selectedAnswers.entries
          .map((entry) =>
              ExamAnswerSubmission(questionId: entry.key, answer: entry.value))
          .toList();

      _submission = await _examService.submitExamAnswers(
        _activeSession!.examSessionId,
        answers,
        submissionToken: _submitToken,
      );

      if (_submission!.result != null) {
        _result = _submission!.result;
        return _result;
      }

      _result = await _examService.waitForExamResult(_submission!.submissionId);
      return _result;
    } on ApiException catch (e) {
      _error = _mapSubmissionError(e);
      return null;
    } catch (e) {
      _error = e.toString();
      return null;
    } finally {
      _isSubmitting = false;
      notifyListeners();
    }
  }

  Future<void> fetchExamResult(String submissionId) async {
    _isLoadingResult = true;
    _error = null;
    notifyListeners();

    try {
      _result = await _examService.getExamResult(submissionId);
    } catch (e) {
      _error = e.toString();
    } finally {
      _isLoadingResult = false;
      notifyListeners();
    }
  }

  void reset() {
    _ticker?.cancel();
    _ticker = null;
    _isLoading = false;
    _isSubmitting = false;
    _isLoadingResult = false;
    _error = null;
    _examDetails = null;
    _activeSession = null;
    _selectedAnswers.clear();
    _submission = null;
    _result = null;
    _remainingTime = null;
    _submitToken = null;
    notifyListeners();
  }

  void _startTicker() {
    _ticker?.cancel();
    _updateRemainingTime();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
      _updateRemainingTime();
    });
  }

  void _updateRemainingTime() {
    final end = _activeSession?.endTime;
    if (end == null) {
      _remainingTime = null;
      return;
    }
    final remaining = end.difference(DateTime.now());
    _remainingTime = remaining.isNegative ? Duration.zero : remaining;
    notifyListeners();
  }

  String _buildSubmitToken() {
    final examIdPart = _examDetails?.id.toString() ?? 'unknown';
    final sessionPart = _activeSession?.examSessionId ?? 'no-session';
    return '$examIdPart:$sessionPart';
  }

  String _mapSubmissionError(ApiException error) {
    switch (error.statusCode) {
      case 408:
      case 504:
        return 'Submission timed out. Please retry safely.';
      case 409:
        return 'This exam was already submitted. Fetching latest result is recommended.';
      case 422:
        return 'Partial upload detected. Please retry to complete your submission.';
      default:
        return error.message;
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }
}
