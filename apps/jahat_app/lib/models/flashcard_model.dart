/// Represents a flashcard.
class Flashcard {
  /// The text on the front of the flashcard.
  final String frontText;

  /// The text on the back of the flashcard.
  final String backText;

  /// Creates a [Flashcard].
  const Flashcard({
    required this.frontText,
    required this.backText,
  });
}
