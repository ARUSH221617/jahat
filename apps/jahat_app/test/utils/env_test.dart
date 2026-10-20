import "package:flutter_dotenv/flutter_dotenv.dart";
import "package:flutter_test/flutter_test.dart";
import "package:jahat/utils/env.dart";

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    dotenv.clean();
  });

  tearDown(() {
    dotenv.clean();
  });

  group("Env", () {
    test("returns default value when key is not found", () {
      expect(
        Env.get("NON_EXISTENT_KEY_123", defaultValue: "fallback"),
        "fallback",
      );
    });

    test("reads key from dotenv when present", () {
      dotenv.loadFromString(envString: "TEST_KEY=hello_world\n");
      expect(Env.get("TEST_KEY"), "hello_world");
    });

    group("getBool", () {
      test("returns fallback default when key is missing", () {
        expect(Env.getBool("MISSING_BOOL_KEY", defaultValue: true), isTrue);
        expect(Env.getBool("MISSING_BOOL_KEY", defaultValue: false), isFalse);
      });

      test("parses truthy values correctly", () {
        for (final val in [
          "true",
          "TRUE",
          "True",
          "1",
          "yes",
          "YES",
          "on",
          "ON",
        ]) {
          dotenv.loadFromString(envString: "BOOL_FLAG=$val\n");
          expect(Env.getBool("BOOL_FLAG"), isTrue, reason: "Failed for: $val");
        }
      });

      test("parses falsy values correctly", () {
        for (final val in [
          "false",
          "FALSE",
          "False",
          "0",
          "no",
          "NO",
          "off",
          "OFF",
        ]) {
          dotenv.loadFromString(envString: "BOOL_FLAG=$val\n");
          expect(
            Env.getBool("BOOL_FLAG", defaultValue: true),
            isFalse,
            reason: "Failed for: $val",
          );
        }
      });
    });

    group("isScreenGuardEnabled", () {
      test("defaults to true when unset", () {
        expect(Env.isScreenGuardEnabled, isTrue);
      });

      test("returns false when ENABLE_SCREEN_GUARD is false", () {
        dotenv.loadFromString(envString: "ENABLE_SCREEN_GUARD=false\n");
        expect(Env.isScreenGuardEnabled, isFalse);
      });

      test("returns false when ENABLE_SCREEN_GUARD is 0", () {
        dotenv.loadFromString(envString: "ENABLE_SCREEN_GUARD=0\n");
        expect(Env.isScreenGuardEnabled, isFalse);
      });

      test("returns true when ENABLE_SCREEN_GUARD is true", () {
        dotenv.loadFromString(envString: "ENABLE_SCREEN_GUARD=true\n");
        expect(Env.isScreenGuardEnabled, isTrue);
      });

      test("returns false when DISABLE_SCREEN_GUARD is true", () {
        dotenv.loadFromString(
          envString: "DISABLE_SCREEN_GUARD=true\nENABLE_SCREEN_GUARD=true\n",
        );
        expect(Env.isScreenGuardEnabled, isFalse);
      });

      test("returns false when SCREEN_GUARD_ENABLED alias is false", () {
        dotenv.loadFromString(envString: "SCREEN_GUARD_ENABLED=false\n");
        expect(Env.isScreenGuardEnabled, isFalse);
      });
    });
  });
}
