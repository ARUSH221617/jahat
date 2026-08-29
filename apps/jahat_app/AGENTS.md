# Repository Guidelines

## Project Structure & Module Organization

Jahat is a Flutter application. Application code is under `lib/`:

- `main.dart` starts the app; `config/` contains routes, theme, navigation, and providers.
- `pages/` contains feature screens, `widgets/` reusable UI, and `hooks/` hook helpers.
- `provider/` holds Riverpod state, `services/` contains API, database, sync, notifications, and downloads.
- `models/` defines API and domain data; `utils/` holds focused shared helpers.

Tests mirror this organization in `test/` (`test/services/`, `test/provider/`, `test/pages/`, and `test/models/`). Store fonts and images in `assets/`; platform projects are in `android/`, `web/`, and `windows/`. Architecture notes live in `docs/architecture/`:

- [01 Architecture Overview](docs/architecture/01_architecture_overview.md)
- [02 UI Structure & Navigation](docs/architecture/02_ui_structure_and_navigation.md)
- [03 API Client & Networking](docs/architecture/03_api_client_and_networking.md)
- [04 State Management](docs/architecture/04_state_management.md)
- [05 Local Database & Offline Sync](docs/architecture/05_local_database_and_offline_sync.md)
- [06 Push Notifications & Deep Links](docs/architecture/06_push_notifications_and_deep_links.md)
- [07 Replication Guide](docs/architecture/07_replication_guide.md)
- [08 Testing & Mocking Strategy](docs/architecture/08_testing_and_mocking.md)
- [09 Troubleshooting & Pitfalls](docs/architecture/09_troubleshooting_and_pitfalls.md)

## Build, Test, and Development Commands

Run these from the repository root:

```sh
flutter pub get
flutter run
dart format --output=none --set-exit-if-changed .
flutter analyze
flutter test
flutter build apk --release
```

`flutter run` launches a connected target. The formatting, analyzer, and test commands match CI checks. Create a local `.env` when needed for Flutter assets and runtime configuration; never commit secrets.

## Coding Style & Naming Conventions

Use Dart's standard two-space indentation and run `dart format` before submitting. Follow the `flutter_lints` rules in `analysis_options.yaml`. Use `PascalCase` for classes, widgets, and enums; `camelCase` for members and local variables; and `snake_case.dart` filenames. Keep UI in `pages/` or `widgets/`, state in `provider/`, and I/O behind `services/`.

## Testing Guidelines

Use `flutter_test` and name files `*_test.dart`. Place tests alongside the matching layer, such as `test/services/api_exception_mapping_test.dart`. Use `group()` for behavior areas, descriptive `test()` names, and `testWidgets()` for UI flows. Add regression coverage for changed behavior and run `flutter test` before opening a PR.

## Commit & Pull Request Guidelines

Recent history favors short, imperative subjects, sometimes with a conventional prefix such as `docs:` or `fix:`. Keep commits focused, for example `fix: handle offline sync conflict`. PRs should explain the user-visible change, link relevant issues, list validation commands, and include screenshots or recordings for UI changes.
