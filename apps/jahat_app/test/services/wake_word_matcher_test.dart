import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/services/voice/wake_word_matcher.dart';

void main() {
  group('WakeWordMatcher Unit Tests ("جهت بیدار" / "jahat")', () {
    test('normalizes Persian variations correctly', () {
      expect(
        WakeWordMatcher.normalizePersian('جهت، بیدار شو!'),
        equals('جهت بیدار شو'),
      );
      expect(
        WakeWordMatcher.normalizePersian('جهت‌ بیدار'), // with ZWNJ
        equals('جهت بیدار'),
      );
      expect(
        WakeWordMatcher.normalizePersian('جَهَتْ بَيْدَار'), // with tashkeel
        equals('جهت بیدار'),
      );
    });

    test('matches standard Persian "جهت بیدار" variations', () {
      expect(WakeWordMatcher.isWakeWord('جهت بیدار'), isTrue);
      expect(WakeWordMatcher.isWakeWord('جهت بیدار شو'), isTrue);
      expect(WakeWordMatcher.isWakeWord('جهت بیدارشو'), isTrue);
      expect(WakeWordMatcher.isWakeWord('سلام جهت بیدار شو'), isTrue);
      expect(WakeWordMatcher.isWakeWord('هی جهت بیدار'), isTrue);
      expect(WakeWordMatcher.isWakeWord('جهت بیدار باش'), isTrue);
      expect(WakeWordMatcher.isWakeWord('جهت، بیدار شو لطفا'), isTrue);
    });

    test('matches standalone Persian "جهت"', () {
      expect(WakeWordMatcher.isWakeWord('جهت'), isTrue);
      expect(WakeWordMatcher.isWakeWord('سلام جهت'), isTrue);
      expect(WakeWordMatcher.isWakeWord('هی جهت'), isTrue);
    });

    test('matches English recognized words for "jahat" and "jahat bidar"', () {
      expect(WakeWordMatcher.isWakeWord('jahat'), isTrue);
      expect(WakeWordMatcher.isWakeWord('Jahat'), isTrue);
      expect(WakeWordMatcher.isWakeWord('hey jahat'), isTrue);
      expect(WakeWordMatcher.isWakeWord('hello jahat'), isTrue);
      expect(
        WakeWordMatcher.isWakeWord('that a'),
        isTrue,
      ); // Windows SAPI phonetic output for "جهت"
      expect(WakeWordMatcher.isWakeWord('that a bidar'), isTrue);
      expect(WakeWordMatcher.isWakeWord('that a be dark'), isTrue);
      expect(WakeWordMatcher.isWakeWord('that a be there'), isTrue);
      expect(WakeWordMatcher.isWakeWord('data'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jahat bidar'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jahat bedar'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jahat wake up'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jahat be dark'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jahat be there'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jehat'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jehat bidar'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jahed'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jacket'), isTrue);
      expect(WakeWordMatcher.isWakeWord('jacket wake up'), isTrue);
    });

    test(
      'matches legacy "رامی بیدار" variations as backward compatible alias',
      () {
        expect(WakeWordMatcher.isWakeWord('رامی بیدار'), isTrue);
        expect(WakeWordMatcher.isWakeWord('رامی بیدار شو'), isTrue);
        expect(WakeWordMatcher.isWakeWord('سلام رامی بیدار'), isTrue);
        expect(WakeWordMatcher.isWakeWord('rami'), isTrue);
      },
    );

    test('extracts remainder text when prompt follows wake word in Persian and English', () {
      final resPersian = WakeWordMatcher.match('جهت بیدار سوال ریاضی دارم');
      expect(resPersian.isMatched, isTrue);
      expect(resPersian.remainderText, equals('سوال ریاضی دارم'));

      final resEnglish = WakeWordMatcher.match('jahat what is the schedule');
      expect(resEnglish.isMatched, isTrue);
      expect(resEnglish.remainderText, equals('what is the schedule'));
    });

    test('rejects irrelevant phrases', () {
      expect(WakeWordMatcher.isWakeWord('bیدار شو'), isFalse);
      expect(WakeWordMatcher.isWakeWord('yesterday afternoon'), isFalse);
      expect(WakeWordMatcher.isWakeWord('mathematics exam'), isFalse);
      expect(WakeWordMatcher.isWakeWord('آزمون ریاضی فردا'), isFalse);
    });

    test('supports allowShortName toggle', () {
      expect(WakeWordMatcher.isWakeWord('جهت', allowShortName: false), isFalse);
      expect(WakeWordMatcher.isWakeWord('جهت', allowShortName: true), isTrue);
      expect(
        WakeWordMatcher.isWakeWord('jahat', allowShortName: false),
        isFalse,
      );
      expect(WakeWordMatcher.isWakeWord('jahat', allowShortName: true), isTrue);
    });
  });
}
