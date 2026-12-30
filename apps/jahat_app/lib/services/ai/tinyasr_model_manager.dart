import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:cryptography/cryptography.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:jahat/services/api/api_endpoints.dart';
import 'package:jahat/services/dio/dio.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Formats a byte count into a human-readable MiB string (e.g. `'34.2 MiB'`).
String formatBytesMiB(int bytes) {
  if (bytes <= 0) return '0.0 MiB';
  final mib = bytes / (1024 * 1024);
  return '${mib.toStringAsFixed(1)} MiB';
}

/// Base exception thrown during TinyASR model download, decompression, or
/// verification operations.
class TinyAsrModelDownloadException implements Exception {
  const TinyAsrModelDownloadException(this.message, {this.cause});

  final String message;
  final Object? cause;

  @override
  String toString() {
    if (cause == null) return 'TinyAsrModelDownloadException: $message';
    return 'TinyAsrModelDownloadException: $message (cause: $cause)';
  }
}

/// Thrown when a downloaded TinyASR artifact's SHA-256 digest does not match
/// the digest declared in the manifest.
class TinyAsrChecksumMismatchException extends TinyAsrModelDownloadException {
  const TinyAsrChecksumMismatchException({
    required this.artifactId,
    required this.expectedSha256,
    required this.actualSha256,
  }) : super(
         'SHA-256 checksum mismatch for "$artifactId": '
         'expected $expectedSha256, got $actualSha256',
       );

  final String artifactId;
  final String expectedSha256;
  final String actualSha256;
}

/// Metadata for an auxiliary TinyASR artifact (`tinylid`, `silero_vad`, or
/// optional `tinypar`) returned by `GET /api/v1/ai/stt/models`.
@immutable
class TinyAsrLidModelInfo {
  const TinyAsrLidModelInfo({
    required this.id,
    required this.version,
    required this.sizeBytes,
    required this.sha256,
    required this.url,
    required this.compression,
  });

  factory TinyAsrLidModelInfo.fromJson(Map<String, dynamic> json) {
    final compression = json['compression']?.toString() ?? 'gzip';
    return TinyAsrLidModelInfo(
      id: json['id']?.toString() ?? '',
      version: json['version']?.toString() ?? '1',
      sizeBytes: (json['sizeBytes'] as num?)?.toInt() ?? 0,
      sha256: json['sha256']?.toString().toLowerCase() ?? '',
      url: json['url']?.toString() ?? '',
      compression: compression == 'none' ? 'none' : 'gzip',
    );
  }

  final String id;
  final String version;
  final int sizeBytes;
  final String sha256;
  final String url;

  /// `'gzip'` or `'none'`.
  final String compression;

  Map<String, dynamic> toJson() => <String, dynamic>{
    'id': id,
    'version': version,
    'sizeBytes': sizeBytes,
    'sha256': sha256,
    'url': url,
    'compression': compression,
  };
}

/// Metadata for a single downloadable TinyASR language entry returned by
/// `GET /api/v1/ai/stt/models`.
///
/// Multiple languages may share the same [packId] (for example `en`, `ru`, and
/// `uk` sharing `en-ru-uk`).
@immutable
class TinyAsrLanguageModelInfo {
  const TinyAsrLanguageModelInfo({
    required this.code,
    required this.packId,
    required this.nameEn,
    required this.nameNative,
    required this.script,
    required this.isRtl,
    required this.version,
    required this.sizeBytes,
    required this.sha256,
    required this.url,
    required this.compression,
    this.werFleurs,
    this.cerFleurs,
  });

  factory TinyAsrLanguageModelInfo.fromJson(Map<String, dynamic> json) {
    final compression = json['compression']?.toString() ?? 'gzip';
    return TinyAsrLanguageModelInfo(
      code: json['code']?.toString() ?? '',
      packId: json['packId']?.toString() ?? '',
      nameEn: json['nameEn']?.toString() ?? '',
      nameNative: json['nameNative']?.toString() ?? '',
      script: json['script']?.toString() ?? '',
      isRtl: json['isRtl'] == true,
      version: json['version']?.toString() ?? '1',
      sizeBytes: (json['sizeBytes'] as num?)?.toInt() ?? 0,
      sha256: json['sha256']?.toString().toLowerCase() ?? '',
      url: json['url']?.toString() ?? '',
      compression: compression == 'none' ? 'none' : 'gzip',
      werFleurs: (json['werFleurs'] as num?)?.toDouble(),
      cerFleurs: (json['cerFleurs'] as num?)?.toDouble(),
    );
  }

  final String code;
  final String packId;
  final String nameEn;
  final String nameNative;
  final String script;
  final bool isRtl;
  final String version;
  final int sizeBytes;
  final String sha256;
  final String url;

  /// `'gzip'` or `'none'`.
  final String compression;

  final double? werFleurs;
  final double? cerFleurs;

  Map<String, dynamic> toJson() => <String, dynamic>{
    'code': code,
    'packId': packId,
    'nameEn': nameEn,
    'nameNative': nameNative,
    'script': script,
    'isRtl': isRtl,
    'version': version,
    'sizeBytes': sizeBytes,
    'sha256': sha256,
    'url': url,
    'compression': compression,
    if (werFleurs != null) 'werFleurs': werFleurs,
    if (cerFleurs != null) 'cerFleurs': cerFleurs,
  };
}

/// Versioned TinyASR model catalog returned by `GET /api/v1/ai/stt/models`.
@immutable
class TinyAsrManifest {
  const TinyAsrManifest({
    required this.manifestVersion,
    required this.engineVersion,
    required this.updatedAt,
    required this.lidModel,
    this.vadModel,
    this.paraModel,
    required this.models,
  });

  factory TinyAsrManifest.fromJson(Map<String, dynamic> json) {
    final lidJson = json['lidModel'];
    final vadJson = json['vadModel'];
    final paraJson = json['paraModel'];
    final modelsRaw = json['models'];

    return TinyAsrManifest(
      manifestVersion: json['manifestVersion']?.toString() ?? '0',
      engineVersion: json['engineVersion']?.toString() ?? '',
      updatedAt: json['updatedAt']?.toString() ?? '',
      lidModel: lidJson is Map<String, dynamic>
          ? TinyAsrLidModelInfo.fromJson(lidJson)
          : const TinyAsrLidModelInfo(
              id: 'tinylid',
              version: '1',
              sizeBytes: 0,
              sha256: '',
              url: '',
              compression: 'gzip',
            ),
      vadModel: vadJson is Map<String, dynamic>
          ? TinyAsrLidModelInfo.fromJson(vadJson)
          : null,
      paraModel: paraJson is Map<String, dynamic>
          ? TinyAsrLidModelInfo.fromJson(paraJson)
          : null,
      models: modelsRaw is List
          ? modelsRaw
                .whereType<Map<String, dynamic>>()
                .map(TinyAsrLanguageModelInfo.fromJson)
                .toList(growable: false)
          : const <TinyAsrLanguageModelInfo>[],
    );
  }

  final String manifestVersion;
  final String engineVersion;
  final String updatedAt;
  final TinyAsrLidModelInfo lidModel;
  final TinyAsrLidModelInfo? vadModel;
  final TinyAsrLidModelInfo? paraModel;
  final List<TinyAsrLanguageModelInfo> models;

  TinyAsrLanguageModelInfo? findByCode(String code) {
    for (final m in models) {
      if (m.code == code) return m;
    }
    return null;
  }

  TinyAsrLanguageModelInfo? findByPackId(String packId) {
    for (final m in models) {
      if (m.packId == packId) return m;
    }
    return null;
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'manifestVersion': manifestVersion,
    'engineVersion': engineVersion,
    'updatedAt': updatedAt,
    'lidModel': lidModel.toJson(),
    if (vadModel != null) 'vadModel': vadModel!.toJson(),
    if (paraModel != null) 'paraModel': paraModel!.toJson(),
    'models': models.map((m) => m.toJson()).toList(growable: false),
  };
}

/// Result returned from [TinyAsrModelManager.fetchManifest], exposing whether
/// the manager fell back to a cached on-disk manifest while offline.
@immutable
class TinyAsrManifestResult {
  const TinyAsrManifestResult({
    required this.manifest,
    required this.isOfflineFallback,
    this.etag,
  });

  final TinyAsrManifest manifest;
  final bool isOfflineFallback;
  final String? etag;
}

/// Metadata persisted in `SharedPreferences` (`tinyasr_downloaded_packs`) for
/// each locally installed pack file.
@immutable
class TinyAsrInstalledPack {
  const TinyAsrInstalledPack({
    required this.packId,
    required this.version,
    required this.fileName,
    required this.languages,
    required this.sizeBytes,
    required this.sha256,
    required this.installedAt,
  });

  factory TinyAsrInstalledPack.fromJson(Map<String, dynamic> json) {
    final langsRaw = json['languages'];
    final languages = langsRaw is List
        ? langsRaw.map((e) => e.toString()).where((e) => e.isNotEmpty).toList()
        : <String>[];
    return TinyAsrInstalledPack(
      packId: json['packId']?.toString() ?? '',
      version: json['version']?.toString() ?? '1',
      fileName:
          json['fileName']?.toString() ??
          '${json['packId']?.toString() ?? ''}.bin',
      languages: List.unmodifiable(languages),
      sizeBytes: (json['sizeBytes'] as num?)?.toInt() ?? 0,
      sha256: json['sha256']?.toString().toLowerCase() ?? '',
      installedAt: json['installedAt']?.toString() ?? '',
    );
  }

  final String packId;
  final String version;
  final String fileName;
  final List<String> languages;
  final int sizeBytes;
  final String sha256;
  final String installedAt;

  TinyAsrInstalledPack copyWith({
    String? packId,
    String? version,
    String? fileName,
    List<String>? languages,
    int? sizeBytes,
    String? sha256,
    String? installedAt,
  }) {
    return TinyAsrInstalledPack(
      packId: packId ?? this.packId,
      version: version ?? this.version,
      fileName: fileName ?? this.fileName,
      languages: List.unmodifiable(languages ?? this.languages),
      sizeBytes: sizeBytes ?? this.sizeBytes,
      sha256: sha256 ?? this.sha256,
      installedAt: installedAt ?? this.installedAt,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
    'packId': packId,
    'version': version,
    'fileName': fileName,
    'languages': languages,
    'sizeBytes': sizeBytes,
    'sha256': sha256,
    'installedAt': installedAt,
  };
}

/// Immutable snapshot of local TinyASR model state for UI & providers.
@immutable
class TinyAsrModelState {
  const TinyAsrModelState({
    this.manifest,
    this.installedPacks = const <String, TinyAsrInstalledPack>{},
    this.lidInstalled = false,
    this.vadInstalled = false,
    this.paraInstalled = false,
    this.activeLanguage,
    this.autoDetectEnabled = false,
    this.isOfflineFallback = false,
    this.isLoading = false,
    this.error,
  });

  final TinyAsrManifest? manifest;
  final Map<String, TinyAsrInstalledPack> installedPacks;
  final bool lidInstalled;
  final bool vadInstalled;
  final bool paraInstalled;
  final String? activeLanguage;
  final bool autoDetectEnabled;
  final bool isOfflineFallback;
  final bool isLoading;
  final Object? error;

  bool get hasDownloadedModel => installedPacks.isNotEmpty;

  int get totalInstalledBytes {
    var total = 0;
    for (final pack in installedPacks.values) {
      total += pack.sizeBytes;
    }
    if (lidInstalled && manifest != null) {
      total += manifest!.lidModel.sizeBytes;
    }
    if (vadInstalled && manifest?.vadModel != null) {
      total += manifest!.vadModel!.sizeBytes;
    }
    if (paraInstalled && manifest?.paraModel != null) {
      total += manifest!.paraModel!.sizeBytes;
    }
    return total;
  }

  TinyAsrModelState copyWith({
    TinyAsrManifest? manifest,
    bool clearManifest = false,
    Map<String, TinyAsrInstalledPack>? installedPacks,
    bool? lidInstalled,
    bool? vadInstalled,
    bool? paraInstalled,
    String? activeLanguage,
    bool clearActiveLanguage = false,
    bool? autoDetectEnabled,
    bool? isOfflineFallback,
    bool? isLoading,
    Object? error,
    bool clearError = false,
  }) {
    return TinyAsrModelState(
      manifest: clearManifest ? null : (manifest ?? this.manifest),
      installedPacks: installedPacks ?? this.installedPacks,
      lidInstalled: lidInstalled ?? this.lidInstalled,
      vadInstalled: vadInstalled ?? this.vadInstalled,
      paraInstalled: paraInstalled ?? this.paraInstalled,
      activeLanguage: clearActiveLanguage
          ? null
          : (activeLanguage ?? this.activeLanguage),
      autoDetectEnabled: autoDetectEnabled ?? this.autoDetectEnabled,
      isOfflineFallback: isOfflineFallback ?? this.isOfflineFallback,
      isLoading: isLoading ?? this.isLoading,
      error: clearError ? null : (error ?? this.error),
    );
  }
}

/// Manages TinyASR manifest caching, downloads, strict SHA-256 verification,
/// gzip decompression, atomic cache storage, `SharedPreferences` metadata, and
/// Settings "Clear Cache" recovery.
///
/// Storage layout under `<cacheDir>/tinyasr/`:
/// - `manifest.json`
/// - `manifest.etag`
/// - `models/<packId>.bin`
/// - `tinylid.bin`
/// - `silero_vad.onnx`
/// - `tinypar.tpar`
/// - `downloads/<id>.part`
class TinyAsrModelManager {
  TinyAsrModelManager({
    Dio? dio,
    Future<Directory> Function()? cacheDirectoryProvider,
    Future<SharedPreferences> Function()? prefsProvider,
  }) : _dio = dio ?? createAppDio(),
       _cacheDirectoryProvider =
           cacheDirectoryProvider ?? getTemporaryDirectory,
       _prefsProvider = prefsProvider ?? SharedPreferences.getInstance;

  static const String prefsActiveLangKey = 'tinyasr_active_lang';
  static const String prefsAutoDetectEnabledKey = 'tinyasr_auto_detect_enabled';
  static const String prefsDownloadedPacksKey = 'tinyasr_downloaded_packs';

  static const String rootDirName = 'tinyasr';
  static const String modelsDirName = 'models';
  static const String downloadsDirName = 'downloads';
  static const String manifestFileName = 'manifest.json';
  static const String manifestEtagFileName = 'manifest.etag';
  static const String lidFileName = 'tinylid.bin';
  static const String vadFileName = 'silero_vad.onnx';
  static const String paraFileName = 'tinypar.tpar';

  final Dio _dio;
  final Future<Directory> Function() _cacheDirectoryProvider;
  final Future<SharedPreferences> Function() _prefsProvider;
  final Sha256 _sha256 = Sha256();

  final ValueNotifier<TinyAsrModelState> _state = ValueNotifier(
    const TinyAsrModelState(),
  );

  bool _initialized = false;
  TinyAsrManifest? _manifest;
  String? _cachedEtag;
  bool _isOfflineFallback = false;
  Map<String, TinyAsrInstalledPack> _installedPacks =
      <String, TinyAsrInstalledPack>{};
  String? _activeLanguage;
  bool _autoDetectEnabled = false;
  bool _lidInstalled = false;
  bool _vadInstalled = false;
  bool _paraInstalled = false;
  final Set<String> _inFlightArtifacts = <String>{};

  static final RegExp _safeSegmentPattern = RegExp(
    r'^[A-Za-z0-9][A-Za-z0-9._-]*$',
  );
  static const String _placeholderSha256 =
      '0000000000000000000000000000000000000000000000000000000000000000';

  String _validateSafeSegment(String value, String label) {
    final trimmed = value.trim();
    if (trimmed.isEmpty ||
        trimmed.contains('..') ||
        !_safeSegmentPattern.hasMatch(trimmed)) {
      throw TinyAsrModelDownloadException(
        'Invalid $label segment "$value".',
      );
    }
    return trimmed;
  }

  File _resolveSafeFile(Directory baseDir, String fileName, String label) {
    final safeName = _validateSafeSegment(fileName, label);
    final basePath = p.canonicalize(baseDir.path);
    final resolvedPath = p.canonicalize(p.join(basePath, safeName));
    if (!p.isWithin(basePath, resolvedPath)) {
      throw TinyAsrModelDownloadException(
        'Path traversal detected for $label "$fileName".',
      );
    }
    return File(resolvedPath);
  }

  ValueListenable<TinyAsrModelState> get state => _state;

  TinyAsrManifest? get manifest => _manifest;
  bool get isOfflineFallback => _isOfflineFallback;
  Map<String, TinyAsrInstalledPack> get installedPacks =>
      Map.unmodifiable(_installedPacks);
  String? get activeLanguage => _activeLanguage;
  bool get autoDetectEnabled => _autoDetectEnabled;
  bool get isLidInstalled => _lidInstalled;
  bool get isVadInstalled => _vadInstalled;
  bool get isParaInstalled => _paraInstalled;
  bool get hasDownloadedModel => _installedPacks.isNotEmpty;

  /// All unique language codes currently provided by installed packs.
  List<String> get downloadedLanguageCodes {
    final codes = <String>{};
    for (final pack in _installedPacks.values) {
      codes.addAll(pack.languages);
    }
    return List.unmodifiable(codes);
  }

  /// Resolves the root `<cacheDir>/tinyasr` directory.
  Future<Directory> getRootDirectory() async {
    final cacheDir = await _cacheDirectoryProvider();
    return Directory(p.join(cacheDir.path, rootDirName));
  }

  Future<File> _manifestFile() async =>
      File(p.join((await getRootDirectory()).path, manifestFileName));

  Future<File> _manifestEtagFile() async =>
      File(p.join((await getRootDirectory()).path, manifestEtagFileName));

  Future<Directory> _modelsDir() async =>
      Directory(p.join((await getRootDirectory()).path, modelsDirName));

  Future<Directory> _downloadsDir() async =>
      Directory(p.join((await getRootDirectory()).path, downloadsDirName));

  Future<File> _packFile(String packId, {String? fileName}) async {
    final safePackId = _validateSafeSegment(packId, 'packId');
    final targetName = fileName == null
        ? '$safePackId.bin'
        : _validateSafeSegment(fileName, 'fileName');
    final modelsDir = await _modelsDir();
    return _resolveSafeFile(modelsDir, targetName, 'pack file');
  }

  Future<File> _lidFile() async =>
      File(p.join((await getRootDirectory()).path, lidFileName));

  Future<File> _vadFile() async =>
      File(p.join((await getRootDirectory()).path, vadFileName));

  Future<File> _paraFile() async =>
      File(p.join((await getRootDirectory()).path, paraFileName));

  void _emitState({bool? isLoading, Object? error, bool clearError = false}) {
    _state.value = TinyAsrModelState(
      manifest: _manifest,
      installedPacks: Map.unmodifiable(_installedPacks),
      lidInstalled: _lidInstalled,
      vadInstalled: _vadInstalled,
      paraInstalled: _paraInstalled,
      activeLanguage: _activeLanguage,
      autoDetectEnabled: _autoDetectEnabled,
      isOfflineFallback: _isOfflineFallback,
      isLoading: isLoading ?? _state.value.isLoading,
      error: clearError ? null : (error ?? _state.value.error),
    );
  }

  /// Loads `SharedPreferences` and reconciles recorded packs against disk once.
  Future<void> ensureInitialized() async {
    if (_initialized) return;
    await reconcileWithDisk();
    _initialized = true;
  }

  /// Checks whether every pack and auxiliary artifact recorded in
  /// `SharedPreferences` still exists on disk.
  ///
  /// Safely recovers from OS cache eviction or Settings "Clear Cache".
  Future<void> reconcileWithDisk() async {
    final prefs = await _prefsProvider();
    _autoDetectEnabled = prefs.getBool(prefsAutoDetectEnabledKey) ?? false;
    _activeLanguage = prefs.getString(prefsActiveLangKey);
    if (_activeLanguage != null && _activeLanguage!.trim().isEmpty) {
      _activeLanguage = null;
    }

    final rawPacks = prefs.getString(prefsDownloadedPacksKey);
    final loadedPacks = <String, TinyAsrInstalledPack>{};
    if (rawPacks != null && rawPacks.isNotEmpty) {
      try {
        final decoded = jsonDecode(rawPacks);
        if (decoded is Map<String, dynamic>) {
          for (final entry in decoded.entries) {
            if (entry.value is Map<String, dynamic>) {
              final pack = TinyAsrInstalledPack.fromJson(
                entry.value as Map<String, dynamic>,
              );
              if (pack.packId.isNotEmpty) {
                loadedPacks[entry.key] = pack;
              }
            }
          }
        }
      } catch (e) {
        debugPrint('[TinyAsrModelManager] Failed to parse saved packs: $e');
      }
    }

    final surviving = <String, TinyAsrInstalledPack>{};
    var changed = false;
    for (final entry in loadedPacks.entries) {
      try {
        final file = await _packFile(
          entry.value.packId,
          fileName: entry.value.fileName,
        );
        if (await file.exists()) {
          surviving[entry.key] = entry.value;
        } else {
          changed = true;
        }
      } on TinyAsrModelDownloadException catch (e) {
        debugPrint(
          '[TinyAsrModelManager] Dropping invalid saved pack entry "${entry.key}": $e',
        );
        changed = true;
      }
    }

    _installedPacks = surviving;
    if (changed) {
      await _persistInstalledPacks(prefs);
    }

    // Ensure activeLanguage still references an installed language.
    final availableCodes = downloadedLanguageCodes;
    if (_activeLanguage != null && !availableCodes.contains(_activeLanguage)) {
      _activeLanguage = availableCodes.isNotEmpty ? availableCodes.first : null;
      await _persistActiveLanguage(prefs, _activeLanguage);
    } else if (_activeLanguage == null && availableCodes.isNotEmpty) {
      _activeLanguage = availableCodes.first;
      await _persistActiveLanguage(prefs, _activeLanguage);
    }

    _lidInstalled = await (await _lidFile()).exists();
    _vadInstalled = await (await _vadFile()).exists();
    _paraInstalled = await (await _paraFile()).exists();

    // Load cached manifest if not yet in memory.
    if (_manifest == null) {
      final cached = await _readCachedManifest();
      if (cached != null) {
        _manifest = cached;
      }
    }
    _cachedEtag ??= await _readCachedEtag();

    _initialized = true;
    _emitState();
  }

  /// Fetches the TinyASR model manifest from `GET /api/v1/ai/stt/models`,
  /// sending `If-None-Match` when a cached ETag is available and falling back
  /// to the cached on-disk `manifest.json` when offline.
  Future<TinyAsrManifestResult> fetchManifest({
    bool forceRefresh = false,
  }) async {
    await ensureInitialized();
    _emitState(isLoading: true, clearError: true);

    final cachedManifest = _manifest ?? await _readCachedManifest();
    final cachedEtag = forceRefresh
        ? null
        : (_cachedEtag ?? await _readCachedEtag());

    final endpoint = _dio.options.baseUrl.isNotEmpty
        ? ApiEndpoints.aiSttModels
        : '${ApiEndpoints.coreBaseUrl}${ApiEndpoints.aiSttModels}';

    try {
      final response = await _dio.get<dynamic>(
        endpoint,
        options: Options(
          headers: <String, dynamic>{
            if (cachedEtag != null &&
                cachedEtag.isNotEmpty &&
                cachedManifest != null)
              'If-None-Match': cachedEtag,
          },
          validateStatus: (status) =>
              status != null && ((status >= 200 && status < 300) || status == 304),
        ),
      );

      if (response.statusCode == 304 && cachedManifest != null) {
        _manifest = cachedManifest;
        _isOfflineFallback = false;
        _emitState(isLoading: false, clearError: true);
        return TinyAsrManifestResult(
          manifest: cachedManifest,
          isOfflineFallback: false,
          etag: cachedEtag,
        );
      }

      final payload = response.data is Map<String, dynamic>
          ? response.data as Map<String, dynamic>
          : (response.data is String
                ? jsonDecode(response.data as String) as Map<String, dynamic>
                : throw const TinyAsrModelDownloadException(
                    'Invalid TinyASR manifest payload.',
                  ));

      final parsed = TinyAsrManifest.fromJson(payload);
      final etag = response.headers.value('etag');

      await _writeCachedManifest(payload, etag: etag);

      _manifest = parsed;
      _cachedEtag = etag ?? _cachedEtag;
      _isOfflineFallback = false;
      _emitState(isLoading: false, clearError: true);
      return TinyAsrManifestResult(
        manifest: parsed,
        isOfflineFallback: false,
        etag: _cachedEtag,
      );
    } catch (e) {
      if (cachedManifest != null) {
        debugPrint(
          '[TinyAsrModelManager] Using cached manifest (offline fallback): $e',
        );
        _manifest = cachedManifest;
        _isOfflineFallback = true;
        _emitState(isLoading: false, error: e);
        return TinyAsrManifestResult(
          manifest: cachedManifest,
          isOfflineFallback: true,
          etag: _cachedEtag,
        );
      }
      _emitState(isLoading: false, error: e);
      rethrow;
    }
  }

  /// Downloads, strictly SHA-256 verifies, decompresses, and atomically
  /// installs a language pack into `<cacheDir>/tinyasr/models/<packId>.bin`.
  ///
  /// When the loaded manifest declares a `vadModel` and `silero_vad.onnx` is
  /// missing locally, the VAD model is also downloaded and verified.
  Future<File> downloadPack(
    TinyAsrLanguageModelInfo pack, {
    void Function(int received, int total)? onProgress,
    CancelToken? cancelToken,
  }) async {
    await ensureInitialized();
    if (pack.packId.trim().isEmpty || pack.url.trim().isEmpty) {
      throw const TinyAsrModelDownloadException(
        'Language pack metadata is missing packId or download URL.',
      );
    }

    final targetFile = await _packFile(pack.packId);
    await _downloadAndVerifyArtifact(
      artifactId: pack.packId,
      url: pack.url,
      expectedSha256: pack.sha256,
      compression: pack.compression,
      destinationFile: targetFile,
      onProgress: onProgress,
      cancelToken: cancelToken,
    );

    // Ensure runtime Silero VAD model is present if declared in manifest.
    final vadModel = _manifest?.vadModel;
    if (vadModel != null && vadModel.url.isNotEmpty) {
      final vadFile = await _vadFile();
      if (!await vadFile.exists()) {
        await _downloadAndVerifyArtifact(
          artifactId: vadModel.id.isNotEmpty ? vadModel.id : 'silero_vad',
          url: vadModel.url,
          expectedSha256: vadModel.sha256,
          compression: vadModel.compression,
          destinationFile: vadFile,
          cancelToken: cancelToken,
        );
        _vadInstalled = true;
      }
    }

    final existing = _installedPacks[pack.packId];
    final mergedLanguages = <String>{
      ...?existing?.languages,
      if (pack.code.isNotEmpty) pack.code,
    }.toList(growable: false);

    final installed = TinyAsrInstalledPack(
      packId: pack.packId,
      version: pack.version,
      fileName: p.basename(targetFile.path),
      languages: mergedLanguages,
      sizeBytes: pack.sizeBytes,
      sha256: pack.sha256.toLowerCase(),
      installedAt: DateTime.now().toUtc().toIso8601String(),
    );

    _installedPacks = <String, TinyAsrInstalledPack>{
      ..._installedPacks,
      pack.packId: installed,
    };

    final prefs = await _prefsProvider();
    await _persistInstalledPacks(prefs);

    if (_activeLanguage == null ||
        _activeLanguage!.isEmpty ||
        !downloadedLanguageCodes.contains(_activeLanguage)) {
      _activeLanguage = pack.code;
      await _persistActiveLanguage(prefs, _activeLanguage);
    }

    _emitState(clearError: true);
    return targetFile;
  }

  /// Downloads, verifies, and installs the optional TinyLID model (`tinylid.bin`).
  Future<File> downloadLidModel({
    void Function(int received, int total)? onProgress,
    CancelToken? cancelToken,
  }) async {
    await ensureInitialized();
    final activeManifest = _manifest ?? (await fetchManifest()).manifest;
    final lid = activeManifest.lidModel;
    if (lid.url.trim().isEmpty) {
      throw const TinyAsrModelDownloadException(
        'TinyLID model URL is missing from manifest.',
      );
    }

    final targetFile = await _lidFile();
    await _downloadAndVerifyArtifact(
      artifactId: lid.id.isNotEmpty ? lid.id : 'tinylid',
      url: lid.url,
      expectedSha256: lid.sha256,
      compression: lid.compression,
      destinationFile: targetFile,
      onProgress: onProgress,
      cancelToken: cancelToken,
    );

    _lidInstalled = true;
    _emitState(clearError: true);
    return targetFile;
  }

  /// Deletes the installed TinyLID model (`tinylid.bin`) if present.
  Future<void> deleteLidModel() async {
    await ensureInitialized();
    final file = await _lidFile();
    if (await file.exists()) {
      await file.delete();
    }
    _lidInstalled = false;
    _emitState();
  }

  /// Downloads, verifies, and installs the runtime Silero VAD model
  /// (`silero_vad.onnx`).
  Future<File> downloadVadModel({
    void Function(int received, int total)? onProgress,
    CancelToken? cancelToken,
  }) async {
    await ensureInitialized();
    final activeManifest = _manifest ?? (await fetchManifest()).manifest;
    final vad = activeManifest.vadModel;
    if (vad == null || vad.url.trim().isEmpty) {
      throw const TinyAsrModelDownloadException(
        'Silero VAD model metadata is missing from manifest.',
      );
    }

    final targetFile = await _vadFile();
    await _downloadAndVerifyArtifact(
      artifactId: vad.id.isNotEmpty ? vad.id : 'silero_vad',
      url: vad.url,
      expectedSha256: vad.sha256,
      compression: vad.compression,
      destinationFile: targetFile,
      onProgress: onProgress,
      cancelToken: cancelToken,
    );

    _vadInstalled = true;
    _emitState(clearError: true);
    return targetFile;
  }

  /// Downloads, verifies, and installs the optional paragraph model
  /// (`tinypar.tpar`).
  Future<File> downloadParaModel({
    void Function(int received, int total)? onProgress,
    CancelToken? cancelToken,
  }) async {
    await ensureInitialized();
    final activeManifest = _manifest ?? (await fetchManifest()).manifest;
    final para = activeManifest.paraModel;
    if (para == null || para.url.trim().isEmpty) {
      throw const TinyAsrModelDownloadException(
        'Paragraph model metadata is missing from manifest.',
      );
    }

    final targetFile = await _paraFile();
    await _downloadAndVerifyArtifact(
      artifactId: para.id.isNotEmpty ? para.id : 'tinypar',
      url: para.url,
      expectedSha256: para.sha256,
      compression: para.compression,
      destinationFile: targetFile,
      onProgress: onProgress,
      cancelToken: cancelToken,
    );

    _paraInstalled = true;
    _emitState(clearError: true);
    return targetFile;
  }

  /// Deletes a single language registration from its owning pack.
  ///
  /// If other languages share that pack (e.g. `en-ru-uk`), the underlying
  /// `.bin` file is kept on disk until the last referencing language is removed.
  Future<void> deleteLanguage(String code) async {
    await ensureInitialized();
    String? owningKey;
    TinyAsrInstalledPack? owningPack;
    for (final entry in _installedPacks.entries) {
      if (entry.value.languages.contains(code)) {
        owningKey = entry.key;
        owningPack = entry.value;
        break;
      }
    }
    if (owningKey == null || owningPack == null) return;

    final remainingLanguages = owningPack.languages
        .where((lang) => lang != code)
        .toList(growable: false);

    if (remainingLanguages.isEmpty) {
      await deletePack(owningKey);
      return;
    }

    _installedPacks = <String, TinyAsrInstalledPack>{
      ..._installedPacks,
      owningKey: owningPack.copyWith(languages: remainingLanguages),
    };

    final prefs = await _prefsProvider();
    await _persistInstalledPacks(prefs);

    if (_activeLanguage == code) {
      final codes = downloadedLanguageCodes;
      _activeLanguage = codes.isNotEmpty ? codes.first : null;
      await _persistActiveLanguage(prefs, _activeLanguage);
    }

    _emitState();
  }

  /// Deletes an installed pack entry and removes `models/<packId>.bin` from
  /// disk if no other installed entry references the same pack file.
  Future<void> deletePack(String packId) async {
    await ensureInitialized();
    final safePackId = _validateSafeSegment(packId, 'packId');
    final target = _installedPacks[safePackId];
    final targetFileName = _validateSafeSegment(
      target?.fileName ?? '$safePackId.bin',
      'fileName',
    );

    final updated = Map<String, TinyAsrInstalledPack>.of(_installedPacks)
      ..remove(safePackId);

    final stillReferenced = updated.values.any(
      (other) => other.packId == safePackId || other.fileName == targetFileName,
    );

    if (!stillReferenced) {
      final file = await _packFile(safePackId, fileName: targetFileName);
      if (await file.exists()) {
        await file.delete();
      }
    }

    _installedPacks = updated;
    final prefs = await _prefsProvider();
    await _persistInstalledPacks(prefs);

    final remainingCodes = downloadedLanguageCodes;
    if (_activeLanguage == null || !remainingCodes.contains(_activeLanguage)) {
      _activeLanguage = remainingCodes.isNotEmpty ? remainingCodes.first : null;
      await _persistActiveLanguage(prefs, _activeLanguage);
    }

    _emitState();
  }

  /// Removes `<cacheDir>/tinyasr/` recursively and clears persisted pack and
  /// active-language preferences. Called by Settings "Clear Cache".
  Future<void> clearAllModels() async {
    final rootDir = await getRootDirectory();
    if (await rootDir.exists()) {
      await rootDir.delete(recursive: true);
    }

    final prefs = await _prefsProvider();
    await prefs.remove(prefsDownloadedPacksKey);
    await prefs.remove(prefsActiveLangKey);

    _installedPacks = <String, TinyAsrInstalledPack>{};
    _activeLanguage = null;
    _manifest = null;
    _cachedEtag = null;
    _isOfflineFallback = false;
    _lidInstalled = false;
    _vadInstalled = false;
    _paraInstalled = false;
    _initialized = true;

    _emitState(clearError: true);
  }

  /// Persists the preferred active recognition language code.
  Future<void> setActiveLanguage(String? code) async {
    await ensureInitialized();
    final normalized = (code != null && code.trim().isNotEmpty)
        ? code.trim()
        : null;
    _activeLanguage = normalized;
    final prefs = await _prefsProvider();
    await _persistActiveLanguage(prefs, normalized);
    _emitState();
  }

  /// Persists whether optional TinyLID auto language detection is enabled.
  Future<void> setAutoDetectEnabled(bool enabled) async {
    await ensureInitialized();
    _autoDetectEnabled = enabled;
    final prefs = await _prefsProvider();
    await prefs.setBool(prefsAutoDetectEnabledKey, enabled);
    _emitState();
  }

  /// Returns the local file path of the installed pack covering [code], or
  /// `null` if no installed pack covers [code] or its file is missing on disk.
  Future<String?> getInstalledPackPath(String code) async {
    await ensureInitialized();
    for (final pack in _installedPacks.values) {
      if (pack.languages.contains(code) || pack.packId == code) {
        final file = await _packFile(pack.packId, fileName: pack.fileName);
        if (await file.exists()) {
          return file.path;
        }
      }
    }
    return null;
  }

  /// Returns the local path to `silero_vad.onnx` if installed on disk.
  Future<String?> getVadModelPath() async {
    final file = await _vadFile();
    if (await file.exists()) return file.path;
    return null;
  }

  /// Returns the local path to `tinylid.bin` if installed on disk.
  Future<String?> getLidModelPath() async {
    final file = await _lidFile();
    if (await file.exists()) return file.path;
    return null;
  }

  /// Returns the local path to `tinypar.tpar` if installed on disk.
  Future<String?> getParaModelPath() async {
    final file = await _paraFile();
    if (await file.exists()) return file.path;
    return null;
  }

  /// Downloads [url] to `<cacheDir>/tinyasr/downloads/<artifactId>.part`,
  /// strictly verifies its SHA-256 digest, optionally decompresses gzip, and
  /// atomically renames the verified output to [destinationFile].
  Future<void> _downloadAndVerifyArtifact({
    required String artifactId,
    required String url,
    required String expectedSha256,
    required String compression,
    required File destinationFile,
    void Function(int received, int total)? onProgress,
    CancelToken? cancelToken,
  }) async {
    final safeArtifactId = _validateSafeSegment(artifactId, 'artifactId');
    final normalizedExpected = expectedSha256.trim().toLowerCase();
    if (normalizedExpected.isEmpty ||
        !RegExp(r'^[0-9a-f]{64}$').hasMatch(normalizedExpected)) {
      throw TinyAsrModelDownloadException(
        'Invalid expected SHA-256 digest for "$safeArtifactId".',
      );
    }
    if (normalizedExpected == _placeholderSha256) {
      throw TinyAsrChecksumMismatchException(
        artifactId: safeArtifactId,
        expectedSha256: normalizedExpected,
        actualSha256: '',
      );
    }

    if (!_inFlightArtifacts.add(safeArtifactId)) {
      throw TinyAsrModelDownloadException(
        'Download already in progress for "$safeArtifactId".',
      );
    }

    final rootDir = await getRootDirectory();
    final rootPath = p.canonicalize(rootDir.path);
    final resolvedDestPath = p.canonicalize(destinationFile.path);
    if (!p.isWithin(rootPath, resolvedDestPath)) {
      _inFlightArtifacts.remove(safeArtifactId);
      throw TinyAsrModelDownloadException(
        'Destination path for "$safeArtifactId" escapes the TinyASR cache directory.',
      );
    }

    final downloadsDir = await _downloadsDir();
    final partFile = _resolveSafeFile(
      downloadsDir,
      '$safeArtifactId.part',
      'part file',
    );
    final tmpOutputFile = _resolveSafeFile(
      downloadsDir,
      '$safeArtifactId.out.tmp',
      'temp output file',
    );

    try {
      await downloadsDir.create(recursive: true);
      await destinationFile.parent.create(recursive: true);
      await _safeDelete(partFile);
      await _safeDelete(tmpOutputFile);

      await _dio.download(
        url,
        partFile.path,
        onReceiveProgress: onProgress,
        cancelToken: cancelToken,
        deleteOnError: true,
      );

      if (!await partFile.exists()) {
        throw TinyAsrModelDownloadException(
          'Downloaded file missing for "$artifactId".',
        );
      }

      // Compute SHA-256 over the downloaded archive bytes (matching
      // scripts/sync-tinyasr-models.ts). Never skip verification.
      final actualSha256 = await _computeFileSha256Hex(partFile);
      if (actualSha256 != normalizedExpected) {
        await _safeDelete(partFile);
        await _safeDelete(tmpOutputFile);
        throw TinyAsrChecksumMismatchException(
          artifactId: artifactId,
          expectedSha256: normalizedExpected,
          actualSha256: actualSha256,
        );
      }

      if (compression == 'gzip') {
        final sink = tmpOutputFile.openWrite();
        try {
          await partFile
              .openRead()
              .transform(gzip.decoder)
              .pipe(sink);
        } catch (e) {
          await _safeDelete(tmpOutputFile);
          throw TinyAsrModelDownloadException(
            'Failed to decompress gzip artifact "$artifactId".',
            cause: e,
          );
        }
        await _safeDelete(partFile);
        await _atomicReplace(tmpOutputFile, destinationFile);
      } else {
        await _atomicReplace(partFile, destinationFile);
      }
    } catch (_) {
      await _safeDelete(partFile);
      await _safeDelete(tmpOutputFile);
      rethrow;
    } finally {
      _inFlightArtifacts.remove(safeArtifactId);
    }
  }

  Future<String> _computeFileSha256Hex(File file) async {
    final sink = _sha256.newHashSink();
    await for (final chunk in file.openRead()) {
      sink.add(chunk);
    }
    sink.close();
    final hash = await sink.hash();
    final buffer = StringBuffer();
    for (final byte in hash.bytes) {
      buffer.write(byte.toRadixString(16).padLeft(2, '0'));
    }
    return buffer.toString();
  }

  Future<void> _atomicReplace(File source, File destination) async {
    if (await destination.exists()) {
      await destination.delete();
    }
    await source.rename(destination.path);
  }

  Future<void> _safeDelete(File file) async {
    try {
      if (await file.exists()) {
        await file.delete();
      }
    } catch (_) {}
  }

  Future<TinyAsrManifest?> _readCachedManifest() async {
    try {
      final file = await _manifestFile();
      if (!await file.exists()) return null;
      final content = await file.readAsString();
      final decoded = jsonDecode(content);
      if (decoded is Map<String, dynamic>) {
        return TinyAsrManifest.fromJson(decoded);
      }
    } catch (e) {
      debugPrint('[TinyAsrModelManager] Failed to read cached manifest: $e');
    }
    return null;
  }

  Future<String?> _readCachedEtag() async {
    try {
      final file = await _manifestEtagFile();
      if (!await file.exists()) return null;
      final etag = (await file.readAsString()).trim();
      return etag.isNotEmpty ? etag : null;
    } catch (_) {
      return null;
    }
  }

  Future<void> _writeCachedManifest(
    Map<String, dynamic> payload, {
    String? etag,
  }) async {
    final rootDir = await getRootDirectory();
    await rootDir.create(recursive: true);

    final manifestFile = await _manifestFile();
    await manifestFile.writeAsString(jsonEncode(payload), flush: true);

    if (etag != null && etag.trim().isNotEmpty) {
      final etagFile = await _manifestEtagFile();
      await etagFile.writeAsString(etag.trim(), flush: true);
    }
  }

  Future<void> _persistInstalledPacks(SharedPreferences prefs) async {
    final encoded = jsonEncode(<String, dynamic>{
      for (final entry in _installedPacks.entries)
        entry.key: entry.value.toJson(),
    });
    await prefs.setString(prefsDownloadedPacksKey, encoded);
  }

  Future<void> _persistActiveLanguage(
    SharedPreferences prefs,
    String? code,
  ) async {
    if (code == null || code.isEmpty) {
      await prefs.remove(prefsActiveLangKey);
    } else {
      await prefs.setString(prefsActiveLangKey, code);
    }
  }

  /// Disposes the state notifier.
  void dispose() {
    _state.dispose();
  }
}

/// Riverpod provider exposing the singleton [TinyAsrModelManager].
final tinyAsrModelManagerProvider = Provider<TinyAsrModelManager>((ref) {
  final manager = TinyAsrModelManager();
  ref.onDispose(manager.dispose);
  return manager;
});
