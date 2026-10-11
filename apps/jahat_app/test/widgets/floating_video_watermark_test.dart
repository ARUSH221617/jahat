import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/widgets/player/floating_video_watermark.dart';

void main() {
  testWidgets(
    'FloatingVideoWatermark displays user ID and IP with IgnorePointer',
    (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SizedBox(
              width: 400,
              height: 300,
              child: FloatingVideoWatermark(
                userId: 'student_9901',
                clientIp: '192.168.1.100',
                opacity: 0.3,
              ),
            ),
          ),
        ),
      );

      // Initial frame
      expect(find.text('student_9901'), findsOneWidget);
      expect(find.text('192.168.1.100'), findsOneWidget);

      // Verify IgnorePointer wrapper to allow tap throughs
      final ignorePointerFinder = find.descendant(
        of: find.byType(FloatingVideoWatermark),
        matching: find.byType(IgnorePointer),
      );
      expect(ignorePointerFinder, findsOneWidget);
      final ignorePointer = tester.widget<IgnorePointer>(ignorePointerFinder);
      expect(ignorePointer.ignoring, isTrue);

      // Advance animation time and check stability
      await tester.pump(const Duration(seconds: 2));
      expect(find.text('student_9901'), findsOneWidget);

      await tester.pump(const Duration(seconds: 5));
      expect(find.text('student_9901'), findsOneWidget);
    },
  );
}
