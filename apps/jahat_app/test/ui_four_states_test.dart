import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:jahat/widgets/states/empty_state.dart';
import 'package:jahat/widgets/states/error_state.dart';
import 'package:jahat/widgets/states/loading_state.dart';
import 'package:jahat/widgets/states/offline_banner.dart';

Widget _wrapRtl(Widget child) {
  return MaterialApp(
    home: Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(body: child),
    ),
  );
}

void main() {
  group('LoadingState (4-state UI: loading with JahatSkeleton)', () {
    final variants = <String, Widget Function()>{
      'dashboard': () => const LoadingState.dashboard(),
      'list': () => const LoadingState.list(),
      'grid': () => const LoadingState.grid(),
      'roadmap': () => const LoadingState.roadmap(),
      'exam': () => const LoadingState.exam(),
    };

    for (final entry in variants.entries) {
      testWidgets(
        '${entry.key} renders JahatSkeleton without bare spinner or overflow',
        (tester) async {
          await tester.pumpWidget(_wrapRtl(entry.value()));
          await tester.pump(const Duration(milliseconds: 100));

          expect(tester.takeException(), isNull);
          expect(find.byType(JahatSkeleton), findsWidgets);
          expect(find.byType(CircularProgressIndicator), findsNothing);
        },
      );
    }
  });

  group('EmptyState (4-state UI: empty)', () {
    testWidgets(
      'renders title, subtitle, fallback icon, and invokes onCtaPressed',
      (tester) async {
        var tapped = 0;

        await tester.pumpWidget(
          _wrapRtl(
            EmptyState(
              title: 'دوره‌ای یافت نشد',
              subtitle: 'برای شروع یک دوره انتخاب کنید',
              icon: Icons.school_outlined,
              ctaLabel: 'مشاهده دوره‌ها',
              onCtaPressed: () => tapped++,
            ),
          ),
        );
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 50));

        expect(find.text('دوره‌ای یافت نشد'), findsOneWidget);
        expect(find.text('برای شروع یک دوره انتخاب کنید'), findsOneWidget);
        expect(find.text('مشاهده دوره‌ها'), findsOneWidget);

        await tester.tap(find.text('مشاهده دوره‌ها'));
        await tester.pump();
        expect(tapped, 1);
      },
    );
  });

  group('ErrorState (4-state UI: error)', () {
    testWidgets('full variant humanizes network error and triggers onRetry', (
      tester,
    ) async {
      var retries = 0;
      final dioErr = DioException(
        requestOptions: RequestOptions(path: '/courses'),
        type: DioExceptionType.connectionError,
      );

      await tester.pumpWidget(
        _wrapRtl(ErrorState(error: dioErr, onRetry: () => retries++)),
      );
      await tester.pump();

      expect(find.text('اینترنت قطع است.'), findsOneWidget);
      expect(find.text('تلاش مجدد'), findsOneWidget);

      await tester.tap(find.text('تلاش مجدد'));
      await tester.pump();
      expect(retries, 1);
    });

    testWidgets('inline variant humanizes 403 error and triggers onRetry', (
      tester,
    ) async {
      var retries = 0;
      final req = RequestOptions(path: '/admin');
      final dioErr = DioException(
        requestOptions: req,
        type: DioExceptionType.badResponse,
        response: Response(requestOptions: req, statusCode: 403),
      );

      await tester.pumpWidget(
        _wrapRtl(
          ErrorState(error: dioErr, isInline: true, onRetry: () => retries++),
        ),
      );
      await tester.pump();

      expect(find.text('دسترسی به این بخش نداری.'), findsOneWidget);
      expect(find.text('تلاش دوباره'), findsOneWidget);

      await tester.tap(find.text('تلاش دوباره'));
      await tester.pump();
      expect(retries, 1);
    });
  });

  group('OfflineBanner (4-state UI: offline)', () {
    testWidgets(
      'renders offline label, formatted lastUpdatedTime, and invokes onRetry',
      (tester) async {
        var retries = 0;

        await tester.pumpWidget(
          _wrapRtl(
            OfflineBanner(lastUpdatedTime: '14:30', onRetry: () => retries++),
          ),
        );
        await tester.pump();

        expect(find.textContaining('حالت آفلاین'), findsOneWidget);
        expect(find.textContaining('14:30'), findsOneWidget);
        expect(find.text('تلاش دوباره'), findsOneWidget);

        await tester.tap(find.text('تلاش دوباره'));
        await tester.pump();
        expect(retries, 1);
      },
    );
  });
}
