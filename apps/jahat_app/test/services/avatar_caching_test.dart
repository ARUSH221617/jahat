import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:jahat/main.dart';
import 'package:jahat/services/api.dart';
import 'package:jahat/services/avatar_service.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('AvatarService Caching & ImageProvider Tests', () {
    final avatarService = AvatarService();

    test(
      'resolveCanonicalAvatarUrl normalizes paths and preserves full URLs',
      () {
        expect(avatarService.resolveCanonicalAvatarUrl(null), isNull);
        expect(avatarService.resolveCanonicalAvatarUrl('   '), isNull);

        const httpUrl = 'https://example.com/avatar.jpg';
        expect(
          avatarService.resolveCanonicalAvatarUrl(httpUrl),
          equals(httpUrl),
        );

        final relativeApi = avatarService.resolveCanonicalAvatarUrl(
          '/api/v1/images/avatar.jpg',
        );
        expect(relativeApi, startsWith(ApiService.apiBaseUrl));
        expect(relativeApi, endsWith('api/v1/images/avatar.jpg'));

        final relativeImages = avatarService.resolveCanonicalAvatarUrl(
          '/images/pic.png',
        );
        expect(relativeImages, startsWith(ApiService.apiBaseUrl));
        expect(relativeImages, endsWith('images/pic.png'));
      },
    );

    test('getAvatarImageProvider returns CachedNetworkImageProvider for network URLs to ensure first-load disk caching', () {
      expect(avatarService.getAvatarImageProvider(null), isNull);
      expect(avatarService.getAvatarImageProvider(''), isNull);

      const url = 'https://jahat.ir/api/v1/images/user1.png';
      final provider = avatarService.getAvatarImageProvider(url);
      expect(provider, isA<CachedNetworkImageProvider>());

      final cachedProvider = provider as CachedNetworkImageProvider;
      expect(cachedProvider.url, equals(url));
    });

    test(
      'getAvatarImageProvider returns FileImage for existing local file paths',
      () {
        final tempDir = Directory.systemTemp.createTempSync('avatar_test');
        final tempFile = File('${tempDir.path}/test_avatar.jpg');
        tempFile.writeAsBytesSync([1, 2, 3]);

        try {
          final provider = avatarService.getAvatarImageProvider(tempFile.path);
          expect(provider, isA<FileImage>());
        } finally {
          tempDir.deleteSync(recursive: true);
        }
      },
    );

    test('StartupDependencies.production includes initializeAvatarCache', () {
      final deps = StartupDependencies.production();
      expect(deps.initializeAvatarCache, isNotNull);
    });

    test(
      'StartupDependencies default initializeAvatarCache does not throw',
      () async {
        final deps = StartupDependencies(
          loadEnv: () async {},
          initializeNotifications: () async {},
          initializeXorCipher: () async {},
          initializeDatabase: () async {},
          initializeScreenGuard: () async {},
          checkServerHealth: () async => true,
        );
        expect(deps.initializeAvatarCache, isNotNull);
        await expectLater(deps.initializeAvatarCache(), completes);
      },
    );
  });
}
