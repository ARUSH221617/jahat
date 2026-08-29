/// Database schema constants for the application.
///
/// This class provides a centralized location for all database table names
/// and column definitions to ensure consistency across the application.
abstract final class DatabaseSchema {
  // Private constructor to prevent instantiation
  DatabaseSchema._();

  /// Common columns shared across multiple tables
  static const common = CommonColumns._();

  /// User management tables
  static const users = UsersTable._();
  static const settings = SettingsTable._();
  static const documents = DocumentsTable._();
  static const cachedResponses = CachedResponsesTable._();

  /// Examination system tables
  static const exams = ExamsTable._();
  static const examQuestions = ExamQuestionsTable._();
  static const examQuestionOptions = ExamQuestionOptionsTable._();
  static const examResults = ExamResultsTable._();

  /// Commerce tables
  static const orders = OrdersTable._();
  static const payments = PaymentsTable._();
}

/// Common columns used across multiple tables
final class CommonColumns {
  const CommonColumns._();

  final String id = 'id';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Users table schema definition
final class UsersTable {
  const UsersTable._();

  final String tableName = 'users';

  // Column definitions
  final String id = 'id';
  final String name = 'name';
  final String role = 'role';
  final String mobile = 'mobile';
  final String password = 'password';
  final String rememberToken = 'remember_token';
  final String avatar = 'avatar'; // Added avatar field
  final String grade = 'grade';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Settings table schema definition
final class SettingsTable {
  const SettingsTable._();

  final String tableName = 'settings';

  // Column definitions
  final String id = 'id';
  final String key = 'key';
  final String value = 'value';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Documents table schema definition
final class DocumentsTable {
  const DocumentsTable._();

  final String tableName = 'documents';

  // Column definitions
  final String id = 'id';
  final String userId = 'user_id';
  final String photoIndividualPath = 'photo_individual_path';
  final String photoIdCardPath = 'photo_id_card_path';
  final String fullName = 'full_name';
  final String birthDate = 'birth_date';
  final String gender = 'gender';
  final String city = 'city';
  final String address = 'address';
  final String phoneNumber = 'phone_number';
  final String studentSignature = 'student_signature';
  final String parentSignature = 'parent_signature';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Cached responses table schema definition
final class CachedResponsesTable {
  const CachedResponsesTable._();

  final String tableName = 'cached_responses';

  final String cacheKey = 'cache_key';
  final String userId = 'user_id';
  final String endpoint = 'endpoint';
  final String method = 'method';
  final String queryJson = 'query_json';
  final String responseJson = 'response_json';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
  final String expiresAt = 'expires_at';
}

/// Exams table schema definition
final class ExamsTable {
  const ExamsTable._();

  final String tableName = 'exams';

  // Column definitions
  final String id = 'id';
  final String title = 'title';
  final String description = 'description';
  final String date = 'date';
  final String startDate = 'start_date';
  final String endDate = 'end_date';
  final String duration = 'duration';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Exam questions table schema definition
final class ExamQuestionsTable {
  const ExamQuestionsTable._();

  final String tableName = 'exam_questions';

  // Column definitions
  final String id = 'id';
  final String examId = 'exam_id';
  final String questionText = 'question_text';
  final String questionType = 'question_type';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Exam question options table schema definition
final class ExamQuestionOptionsTable {
  const ExamQuestionOptionsTable._();

  final String tableName = 'exam_question_options';

  // Column definitions
  final String id = 'id';
  final String examQuestionId = 'exam_question_id';
  final String options = 'options';
  final String correctOption = 'correct_option';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Exam results table schema definition
final class ExamResultsTable {
  const ExamResultsTable._();

  final String tableName = 'exam_results';

  // Column definitions
  final String id = 'id';
  final String examId = 'exam_id';
  final String studentId = 'student_id';
  final String score = 'score';
  final String answers = 'answers';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Orders table schema definition
final class OrdersTable {
  const OrdersTable._();

  final String tableName = 'orders';

  // Column definitions
  final String id = 'id';
  final String orderId = 'order_id';
  final String userId = 'user_id';
  final String cartItems = 'cart_items';
  final String shippingInfo = 'shipping_info';
  final String paymentMethod = 'payment_method';
  final String total = 'total';
  final String status = 'status';
  final String receiptUrl = 'receipt_url';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Payments table schema definition
final class PaymentsTable {
  const PaymentsTable._();

  final String tableName = 'payments';

  // Column definitions
  final String id = 'id';
  final String userId = 'user_id';
  final String amount = 'amount';
  final String status = 'status';
  final String receiptUrl = 'receipt_url';
  final String createdAt = 'created_at';
  final String updatedAt = 'updated_at';
}

/// Enum definitions for database field values
enum UserRole {
  admin('admin'),
  student('student'),
  teacher('teacher');

  final String value;
  const UserRole(this.value);
}

enum Gender {
  male('male'),
  female('female'),
  other('other');

  final String value;
  const Gender(this.value);
}

enum OrderStatus {
  pending('pending'),
  processing('processing'),
  completed('completed'),
  cancelled('cancelled');

  final String value;
  const OrderStatus(this.value);
}

enum PaymentStatus {
  pending('pending'),
  success('success'),
  failed('failed'),
  refunded('refunded');

  final String value;
  const PaymentStatus(this.value);
}

enum QuestionType {
  multipleChoice('multiple_choice'),
  trueFalse('true_false'),
  shortAnswer('short_answer'),
  essay('essay');

  final String value;
  const QuestionType(this.value);
}
