import 'api_endpoints.dart';
import 'core_api_client.dart';

class CoursesApi {
  final CoreApiClient _client;
  CoursesApi(this._client);

  /// Lists published courses with optional filtering and pagination.
  Future<Map<String, dynamic>> getCourses({
    int page = 1,
    int limit = 20,
    String? search,
    String? categoryId,
    String? gradeId,
    bool useCache = true,
  }) async {
    final queryParams = {
      'page': page,
      'limit': limit,
      if (search != null && search.isNotEmpty) 'search': search,
      if (categoryId != null && categoryId.isNotEmpty) 'categoryId': categoryId,
      if (gradeId != null && gradeId.isNotEmpty) 'gradeId': gradeId,
    };

    final response = await _client.get(
      ApiEndpoints.courses,
      queryParameters: queryParams,
      useCache: useCache,
    );
    return response as Map<String, dynamic>;
  }

  /// Retrieves comprehensive course details including curriculum chapters.
  Future<Map<String, dynamic>> getCourse(
    String idOrSlug, {
    bool useCache = true,
  }) async {
    final response = await _client.get(
      ApiEndpoints.courseDetail(idOrSlug),
      useCache: useCache,
    );
    return response as Map<String, dynamic>;
  }

  /// Enrolls the authenticated student into a course.
  Future<Map<String, dynamic>> enroll(String courseId) async {
    final response = await _client.post(ApiEndpoints.courseEnroll(courseId));
    return response as Map<String, dynamic>;
  }

  /// Retrieves courses enrolled / purchased by the authenticated user.
  Future<List<dynamic>> getEnrolledCourses({bool useCache = false}) async {
    final response = await _client.get(
      '${ApiEndpoints.courses}/enrolled',
      useCache: useCache,
    );
    if (response is Map && response['courses'] is List) {
      return response['courses'] as List<dynamic>;
    }
    return (response as List<dynamic>?) ?? [];
  }

  /// Resolves authenticated video stream URL, chapters, and in-video quizzes for a lesson.
  Future<Map<String, dynamic>> getLessonStream(String lessonId) async {
    final response = await _client.get(
      ApiEndpoints.lessonStream(lessonId),
      useCache: false,
    );
    if (response is Map<String, dynamic>) {
      if (response['data'] is Map<String, dynamic>) {
        return response['data'] as Map<String, dynamic>;
      }
      return response;
    }
    return {};
  }
}
