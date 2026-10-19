import "package:flutter/services.dart";
import "package:flutter_test/flutter_test.dart";
import "package:jahat/services/screen_guard_service.dart";

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  const channel = MethodChannel("jahat/screen_guard");
  final log = <MethodCall>[];

  setUp(() {
    log.clear();
    ScreenGuardService.instance.resetForTesting();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (MethodCall methodCall) async {
          log.add(methodCall);
          switch (methodCall.method) {
            case "enable":
            case "disable":
              return null;
            default:
              return null;
          }
        });
  });

  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null);
    log.clear();
  });

  group("ScreenGuardService", () {
    test("singleton instance returns the same object", () {
      final s1 = ScreenGuardService.instance;
      final s2 = ScreenGuardService.instance;
      expect(identical(s1, s2), isTrue);
    });

    test("enable invokes channel method and sets isEnabled to true", () async {
      final service = ScreenGuardService.instance;
      await service.enable();

      expect(service.isEnabled, isTrue);
      expect(log.any((call) => call.method == "enable"), isTrue);
    });

    test(
      "disable invokes channel method and sets isEnabled to false",
      () async {
        final service = ScreenGuardService.instance;
        await service.enable();
        expect(service.isEnabled, isTrue);

        await service.disable();
        expect(service.isEnabled, isFalse);
        expect(log.any((call) => call.method == "disable"), isTrue);
      },
    );

    test("set({enabled}) delegates to enable/disable correctly", () async {
      final service = ScreenGuardService.instance;

      await service.set(enabled: true);
      expect(service.isEnabled, isTrue);

      await service.set(enabled: false);
      expect(service.isEnabled, isFalse);
    });

    test(
      "handles MissingPluginException gracefully without throwing",
      () async {
        TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
            .setMockMethodCallHandler(channel, (MethodCall methodCall) async {
              throw MissingPluginException();
            });

        final service = ScreenGuardService.instance;
        expect(() async => await service.enable(), returnsNormally);
        expect(() async => await service.disable(), returnsNormally);
      },
    );

    test("rethrows unexpected platform exceptions", () async {
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(channel, (MethodCall methodCall) async {
            throw PlatformException(code: "SET_AFFINITY_FAILED");
          });

      final service = ScreenGuardService.instance;
      expect(
        () async => await service.enable(),
        throwsA(isA<PlatformException>()),
      );
    });

    test(
      "triggers onScreenshot callback when receiving onScreenshot method call",
      () async {
        final service = ScreenGuardService.instance;
        await service.initialize(autoEnable: false);

        var screenshotDetected = false;
        service.onScreenshot = () {
          screenshotDetected = true;
        };

        // Simulate native platform sending onScreenshot
        final messenger =
            TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
        final message = const StandardMethodCodec().encodeMethodCall(
          const MethodCall("onScreenshot"),
        );
        await messenger.handlePlatformMessage(
          "jahat/screen_guard",
          message,
          (_) {},
        );

        expect(screenshotDetected, isTrue);
        service.onScreenshot = null;
      },
    );

    test("triggers onScreenRecording callback when receiving onScreenRecording method call", () async {
      final service = ScreenGuardService.instance;
      await service.initialize(autoEnable: false);

      bool? recordingActive;
      service.onScreenRecording = (active) {
        recordingActive = active;
      };

      // Simulate native platform sending onScreenRecording with true
      final messenger =
          TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
      final message = const StandardMethodCodec().encodeMethodCall(
        const MethodCall("onScreenRecording", true),
      );
      await messenger.handlePlatformMessage(
        "jahat/screen_guard",
        message,
        (_) {},
      );

      expect(recordingActive, isTrue);
      service.onScreenRecording = null;
    });

    test(
      "initialize with autoEnable: false invokes disable and keeps isEnabled false",
      () async {
        final service = ScreenGuardService.instance;
        await service.initialize(autoEnable: false);

        expect(service.isEnabled, isFalse);
        expect(log.any((call) => call.method == "disable"), isTrue);
      },
    );

    test(
      "initialize with autoEnable: true invokes enable and sets isEnabled true",
      () async {
        final service = ScreenGuardService.instance;
        await service.initialize(autoEnable: true);

        expect(service.isEnabled, isTrue);
        expect(log.any((call) => call.method == "enable"), isTrue);
      },
    );
  });
}
