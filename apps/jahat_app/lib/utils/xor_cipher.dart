import 'dart:io';
import 'dart:typed_data';
import 'dart:convert';
import 'dart:math' as math;

import 'package:cryptography/cryptography.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path_provider/path_provider.dart';

/// Hybrid AES-256-GCM and legacy XOR cipher implementation for file encryption/decryption.
///
/// Supports modern authenticated AES-256-GCM encryption with automatic backward-compatibility
/// decryption fallback for legacy XOR-encrypted files.
class XorCipher {
  final Uint8List _key;
  static const int _minKeyLength = 16;
  static const int _maxFileSize = 100 * 1024 * 1024; // 100MB
  static const String _fileExtension = '.enc';

  static XorCipher? _instance;
  static const String _defaultLegacyKey = 'jahat_secure_storage_xor_key_32c';
  static const String _secureStorageKeyName = 'jahat_aes_gcm_storage_key';
  static const FlutterSecureStorage _secureStorage = FlutterSecureStorage();
  static final _aesGcm = AesGcm.with256bits();

  /// Gets the shared singleton instance of [XorCipher].
  static XorCipher get instance {
    if (_instance != null) return _instance!;
    final cipher = XorCipher(_defaultLegacyKey);
    _instance = cipher;
    return cipher;
  }

  /// Sets the shared singleton instance of [XorCipher].
  static set instance(XorCipher cipher) {
    _instance = cipher;
  }

  /// Initializes the cipher using a secure key from secure storage, or generating a 256-bit secure random key.
  static Future<XorCipher> initialize([String? explicitKey]) async {
    if (explicitKey != null &&
        explicitKey.trim().isNotEmpty &&
        explicitKey.length >= _minKeyLength) {
      final cipher = XorCipher(explicitKey);
      _instance = cipher;
      return cipher;
    }

    try {
      final storedKey = await _secureStorage.read(key: _secureStorageKeyName);
      if (storedKey != null && storedKey.isNotEmpty) {
        final cipher = XorCipher(storedKey);
        _instance = cipher;
        return cipher;
      }
    } catch (_) {}

    // Generate cryptographically secure random 256-bit key
    final rnd = math.Random.secure();
    final randomBytes = Uint8List(32);
    for (int i = 0; i < 32; i++) {
      randomBytes[i] = rnd.nextInt(256);
    }
    final generatedKey = base64Url.encode(randomBytes);
    try {
      await _secureStorage.write(
        key: _secureStorageKeyName,
        value: generatedKey,
      );
    } catch (_) {}

    final cipher = XorCipher(generatedKey);
    _instance = cipher;
    return cipher;
  }

  /// Creates a cipher instance with the provided key or falls back to the singleton/secure key.
  XorCipher([String? key]) : _key = _resolveKey(key) {
    _instance ??= this;
  }

  static Uint8List _resolveKey(String? key) {
    if (key != null && key.isNotEmpty) {
      if (key.length < _minKeyLength) {
        throw ArgumentError(
          'Key must be at least $_minKeyLength characters long',
        );
      }
      return _deriveKey(key);
    }
    if (_instance != null) {
      return _instance!._key;
    }
    return _deriveKey(_defaultLegacyKey);
  }

  /// Derives a stronger key using simple hash (without crypto package)
  /// This is a basic implementation - for real production use crypto package
  static Uint8List _deriveKey(String key) {
    final bytes = utf8.encode(key);
    final derived = Uint8List(32); // 256-bit key

    // Simple hash derivation (better than plain text, but not cryptographic)
    for (int i = 0; i < derived.length; i++) {
      int val = i * 7;
      for (int j = 0; j < bytes.length; j++) {
        val ^= bytes[j] * (j + 1) * (i + 1);
        val = (val * 31 + bytes[j]) & 0xFF;
      }
      derived[i] = val;
    }

    return derived;
  }

  /// Applies XOR operation on data with additional mixing
  Uint8List _xor(Uint8List data) {
    if (data.isEmpty) {
      throw ArgumentError('Data cannot be empty');
    }

    final result = Uint8List(data.length);
    final keyLength = _key.length;

    for (int i = 0; i < data.length; i++) {
      // Simple position-dependent mixing for better security
      final keyIndex = i % keyLength;
      final positionMix = (i ~/ keyLength) & 0xFF;
      result[i] = data[i] ^ _key[keyIndex] ^ positionMix;
    }

    return result;
  }

  /// Encrypts plaintext data
  ///
  /// Throws [ArgumentError] if data is empty or too large
  Uint8List encrypt(Uint8List plain) {
    _validateData(plain);

    // Add simple header with magic bytes and data length for integrity check
    final header = _createHeader(plain.length);
    final encrypted = _xor(plain);

    // Combine header + encrypted data
    final result = Uint8List(header.length + encrypted.length);
    result.setRange(0, header.length, header);
    result.setRange(header.length, result.length, encrypted);

    return result;
  }

  /// Decrypts ciphertext data
  ///
  /// Throws [ArgumentError] if data is empty or too large
  /// Throws [FormatException] if data format is invalid
  Uint8List decrypt(Uint8List cipher) {
    _validateData(cipher);

    // Verify and remove header
    final headerSize = 8;
    if (cipher.length < headerSize) {
      throw FormatException('Invalid encrypted data: too short');
    }

    final header = cipher.sublist(0, headerSize);
    _validateHeader(header, cipher.length - headerSize);

    final encryptedData = cipher.sublist(headerSize);
    return _xor(encryptedData);
  }

  /// Encrypts data using AES-256-GCM with secure random nonce and authentication tag.
  Future<Uint8List> encryptAesGcm(Uint8List plain) async {
    _validateData(plain);
    final secretBox = await _aesGcm.encrypt(plain, secretKey: SecretKey(_key));

    final nonce = secretBox.nonce;
    final mac = secretBox.mac.bytes;
    final cipherText = secretBox.cipherText;
    final dataLen = plain.length;

    // Header (36 bytes): 'AG' (2) + Ver 2 (1) + Reserved 0 (1) + Len (4) + Nonce (12) + MAC (16)
    final header = Uint8List(36);
    header[0] = 65; // 'A'
    header[1] = 71; // 'G'
    header[2] = 2; // Version 2 (AES-GCM)
    header[3] = 0;
    header[4] = (dataLen >> 24) & 0xFF;
    header[5] = (dataLen >> 16) & 0xFF;
    header[6] = (dataLen >> 8) & 0xFF;
    header[7] = dataLen & 0xFF;
    header.setRange(8, 20, nonce);
    header.setRange(20, 36, mac);

    final result = Uint8List(header.length + cipherText.length);
    result.setRange(0, header.length, header);
    result.setRange(header.length, result.length, cipherText);
    return result;
  }

  /// Decrypts data, automatically detecting AES-256-GCM ('AG') or legacy XOR ('XC') format.
  Future<Uint8List> decryptAesGcm(Uint8List cipher) async {
    _validateData(cipher);

    // Backward compatibility: If legacy XOR cipher magic bytes ('XC'), decrypt via XOR fallback
    if (cipher.length >= 8 && cipher[0] == 88 && cipher[1] == 67) {
      return decrypt(cipher);
    }

    if (cipher.length < 36) {
      throw FormatException('Invalid encrypted data: too short for AES-GCM');
    }

    if (cipher[0] != 65 || cipher[1] != 71) {
      throw FormatException('Invalid encrypted data: unrecognized magic bytes');
    }

    final nonce = cipher.sublist(8, 20);
    final mac = cipher.sublist(20, 36);
    final cipherText = cipher.sublist(36);

    final secretBox = SecretBox(cipherText, nonce: nonce, mac: Mac(mac));

    final decrypted = await _aesGcm.decrypt(
      secretBox,
      secretKey: SecretKey(_key),
    );
    return Uint8List.fromList(decrypted);
  }

  /// Creates a simple header with magic bytes and length
  Uint8List _createHeader(int dataLength) {
    final header = Uint8List(8);
    // Magic bytes: 'XC' (88, 67)
    header[0] = 88;
    header[1] = 67;
    // Version
    header[2] = 1;
    // Reserved
    header[3] = 0;
    // Data length (4 bytes)
    header[4] = (dataLength >> 24) & 0xFF;
    header[5] = (dataLength >> 16) & 0xFF;
    header[6] = (dataLength >> 8) & 0xFF;
    header[7] = dataLength & 0xFF;

    return header;
  }

  /// Validates header format
  void _validateHeader(Uint8List header, int actualDataLength) {
    if (header[0] != 88 || header[1] != 67) {
      throw FormatException('Invalid encrypted data: bad magic bytes');
    }

    if (header[2] != 1) {
      throw FormatException('Unsupported encryption version: ${header[2]}');
    }

    final expectedLength =
        (header[4] << 24) | (header[5] << 16) | (header[6] << 8) | header[7];

    if (expectedLength != actualDataLength) {
      throw FormatException(
        'Data corruption detected: expected $expectedLength bytes, got $actualDataLength',
      );
    }
  }

  /// Validates input data
  void _validateData(Uint8List data) {
    if (data.isEmpty) {
      throw ArgumentError('Data cannot be empty');
    }
    if (data.length > _maxFileSize) {
      throw ArgumentError(
        'Data size (${data.length}) exceeds maximum allowed size ($_maxFileSize bytes)',
      );
    }
  }

  /// Saves encrypted image to local storage
  ///
  /// Returns the saved [File] object
  /// Throws [FileSystemException] if save fails
  /// Throws [ArgumentError] if fileName is invalid
  Future<File> saveEncryptedImage(
    Uint8List imageBytes,
    String fileName, {
    String? customPath,
    bool autoEncode = true,
  }) async {
    try {
      _validateFileName(fileName);
      _validateData(imageBytes);

      // Auto-encode filename if enabled
      final processedFileName = autoEncode
          ? encodeFileName(fileName)
          : fileName;

      final encrypted = await encryptAesGcm(imageBytes);
      final file = await _getFile(processedFileName, customPath);

      // Ensure directory exists
      await file.parent.create(recursive: true);

      // Write with atomic operation using temporary file
      final tempFile = File('${file.path}.tmp');
      await tempFile.writeAsBytes(encrypted, flush: true);

      // Verify write operation
      final fileSize = await tempFile.length();
      if (fileSize != encrypted.length) {
        await tempFile.delete();
        throw FileSystemException(
          'File write verification failed. Expected ${encrypted.length} bytes, got $fileSize bytes',
          file.path,
        );
      }

      // Atomic rename
      await tempFile.rename(file.path);

      return file;
    } on FileSystemException {
      rethrow;
    } on ArgumentError {
      rethrow;
    } catch (e) {
      throw FileSystemException('Failed to save encrypted image: $e', fileName);
    }
  }

  /// Loads and decrypts image from local storage
  ///
  /// Returns decrypted [Uint8List]
  /// Throws [FileSystemException] if file doesn't exist or read fails
  /// Throws [FormatException] if file is corrupted
  Future<Uint8List> loadDecryptedImage(
    String fileName, {
    String? customPath,
    bool autoEncode = true,
  }) async {
    try {
      _validateFileName(fileName);

      // Auto-encode filename if enabled
      final processedFileName = autoEncode
          ? encodeFileName(fileName)
          : fileName;

      final file = await _getFile(processedFileName, customPath);

      if (!await file.exists()) {
        throw FileSystemException('Encrypted file not found', file.path);
      }

      // Check file size before reading
      final fileSize = await file.length();
      if (fileSize == 0) {
        throw FileSystemException('File is empty', file.path);
      }
      if (fileSize > _maxFileSize) {
        throw FileSystemException(
          'File size ($fileSize) exceeds maximum allowed size ($_maxFileSize bytes)',
          file.path,
        );
      }

      final encrypted = await file.readAsBytes();
      return await decryptAesGcm(Uint8List.fromList(encrypted));
    } on FileSystemException {
      rethrow;
    } on FormatException {
      rethrow;
    } on ArgumentError {
      rethrow;
    } catch (e) {
      throw FileSystemException('Failed to load decrypted image: $e', fileName);
    }
  }

  /// Deletes encrypted file
  ///
  /// Returns true if file was deleted, false if it didn't exist
  Future<bool> deleteEncryptedImage(
    String fileName, {
    String? customPath,
  }) async {
    try {
      _validateFileName(fileName);

      final file = await _getFile(fileName, customPath);

      if (await file.exists()) {
        await file.delete();
        return true;
      }
      return false;
    } catch (e) {
      throw FileSystemException(
        'Failed to delete encrypted image: $e',
        fileName,
      );
    }
  }

  /// Checks if encrypted file exists
  Future<bool> encryptedImageExists(
    String fileName, {
    String? customPath,
  }) async {
    try {
      _validateFileName(fileName);
      final file = await _getFile(fileName, customPath);
      return await file.exists();
    } catch (e) {
      return false;
    }
  }

  /// Gets the size of encrypted file in bytes
  Future<int?> getEncryptedFileSize(
    String fileName, {
    String? customPath,
  }) async {
    try {
      _validateFileName(fileName);
      final file = await _getFile(fileName, customPath);
      if (await file.exists()) {
        return await file.length();
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  /// Lists all encrypted files in the directory
  Future<List<String>> listEncryptedFiles({String? customPath}) async {
    try {
      final String basePath;
      if (customPath != null) {
        basePath = customPath;
      } else {
        final dir = await getApplicationDocumentsDirectory();
        basePath = dir.path;
      }

      final directory = Directory(basePath);
      if (!await directory.exists()) {
        return [];
      }

      final files = await directory
          .list()
          .where(
            (entity) => entity is File && entity.path.endsWith(_fileExtension),
          )
          .map((entity) {
            final fileName = entity.path.split(Platform.pathSeparator).last;
            return fileName.replaceAll(_fileExtension, '');
          })
          .toList();

      return files;
    } catch (e) {
      return [];
    }
  }

  /// Gets file object for the given filename
  Future<File> _getFile(String fileName, String? customPath) async {
    final String basePath;

    if (customPath != null) {
      basePath = customPath;
    } else {
      final dir = await getApplicationDocumentsDirectory();
      basePath = dir.path;
    }

    final sanitizedFileName = _sanitizeFileName(fileName);
    return File(
      '$basePath${Platform.pathSeparator}$sanitizedFileName$_fileExtension',
    );
  }

  /// Encodes a filename to be filesystem-safe
  /// Converts any potentially problematic characters to URL-safe base64
  ///
  /// Examples:
  /// - "my image.jpg" -> "my_image_jpg"
  /// - "file/with:invalid*chars" -> "ZmlsZS93aXRoOmludmFsaWQqY2hhcnM"
  /// - "normal_file_123" -> "normal_file_123"
  String encodeFileName(String fileName) {
    if (fileName.isEmpty) {
      throw ArgumentError('Filename cannot be empty');
    }

    // Check if filename needs encoding
    final needsEncoding = _needsEncoding(fileName);

    if (!needsEncoding) {
      // Safe filename, just sanitize basic issues
      return _sanitizeSafeFileName(fileName);
    }

    // Encode using base64url (filesystem-safe)
    final bytes = utf8.encode(fileName);
    final encoded = base64Url.encode(bytes);

    // Add prefix to indicate it's encoded
    return 'b64_$encoded';
  }

  /// Decodes a filename that was encoded by encodeFileName
  String decodeFileName(String encodedFileName) {
    if (encodedFileName.isEmpty) {
      return encodedFileName;
    }

    // Check if it's an encoded filename
    if (encodedFileName.startsWith('b64_')) {
      try {
        final base64Part = encodedFileName.substring(4);
        final bytes = base64Url.decode(base64Part);
        return utf8.decode(bytes);
      } catch (e) {
        // If decoding fails, return as-is
        return encodedFileName;
      }
    }

    // Not encoded, return as-is
    return encodedFileName;
  }

  /// Checks if a filename needs encoding
  bool _needsEncoding(String fileName) {
    // Characters that are problematic in filenames
    final problematicChars = RegExp(r'[<>:"/\\|?*\x00-\x1F]');

    // Check for path traversal
    if (fileName.contains('..')) return true;

    // Check for problematic characters
    if (problematicChars.hasMatch(fileName)) return true;

    // Check for reserved names (Windows)
    final reservedNames = [
      'CON',
      'PRN',
      'AUX',
      'NUL',
      'COM1',
      'COM2',
      'COM3',
      'COM4',
      'COM5',
      'COM6',
      'COM7',
      'COM8',
      'COM9',
      'LPT1',
      'LPT2',
      'LPT3',
      'LPT4',
      'LPT5',
      'LPT6',
      'LPT7',
      'LPT8',
      'LPT9',
    ];
    final upperFileName = fileName.toUpperCase().split('.')[0];
    if (reservedNames.contains(upperFileName)) return true;

    // Check for leading/trailing spaces or dots
    if (fileName.startsWith(' ') ||
        fileName.endsWith(' ') ||
        fileName.startsWith('.') ||
        fileName.endsWith('.')) {
      return true;
    }

    // Check length
    if (fileName.length > 200) return true; // Conservative limit

    // Check for non-ASCII characters (optional, depends on filesystem)
    if (fileName.runes.any((rune) => rune > 127)) return true;

    return false;
  }

  /// Sanitizes a safe filename (one that doesn't need encoding)
  String _sanitizeSafeFileName(String fileName) {
    return fileName
        .trim()
        .replaceAll(RegExp(r'\s+'), '_') // Replace whitespace with underscore
        .replaceAll(RegExp(r'\.+'), '_') // Replace dots with underscore
        .replaceAll(_fileExtension, ''); // Remove extension if present
  }

  /// Sanitizes filename for filesystem (legacy method, now uses encoding)
  String _sanitizeFileName(String fileName) {
    // Always encode the filename to ensure it's safe
    return encodeFileName(fileName);
  }

  /// Validates that a filename is not empty (basic validation only)
  void _validateFileName(String fileName) {
    if (fileName.isEmpty) {
      throw ArgumentError('Filename cannot be empty');
    }
  }

  /// Verifies the integrity of an encrypted file without decrypting
  Future<bool> verifyEncryptedFile(
    String fileName, {
    String? customPath,
  }) async {
    try {
      _validateFileName(fileName);
      final file = await _getFile(fileName, customPath);

      if (!await file.exists()) {
        return false;
      }

      final data = await file.readAsBytes();

      // Check minimum size
      if (data.length < 8) {
        return false;
      }

      // Check for AES-GCM ('AG') format
      if (data.length >= 36 && data[0] == 65 && data[1] == 71) {
        if (data[2] != 2) return false;
        final expectedLength =
            (data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7];
        return data.length - 36 >= expectedLength;
      }

      // Verify legacy XOR magic bytes ('XC')
      if (data[0] != 88 || data[1] != 67) {
        return false;
      }

      // Verify version
      if (data[2] != 1) {
        return false;
      }

      // Verify data length
      final expectedLength =
          (data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7];

      final actualLength = data.length - 8;

      return expectedLength == actualLength;
    } catch (e) {
      return false;
    }
  }

  /// Copies an encrypted file to a new location
  Future<File> copyEncryptedFile(
    String sourceFileName,
    String destFileName, {
    String? sourcePath,
    String? destPath,
  }) async {
    try {
      _validateFileName(sourceFileName);
      _validateFileName(destFileName);

      final sourceFile = await _getFile(sourceFileName, sourcePath);
      final destFile = await _getFile(destFileName, destPath);

      if (!await sourceFile.exists()) {
        throw FileSystemException('Source file not found', sourceFile.path);
      }

      // Ensure destination directory exists
      await destFile.parent.create(recursive: true);

      // Copy file
      await sourceFile.copy(destFile.path);

      return destFile;
    } catch (e) {
      throw FileSystemException(
        'Failed to copy encrypted file: $e',
        sourceFileName,
      );
    }
  }

  /// Renames an encrypted file
  Future<File> renameEncryptedFile(
    String oldFileName,
    String newFileName, {
    String? customPath,
  }) async {
    try {
      _validateFileName(oldFileName);
      _validateFileName(newFileName);

      final oldFile = await _getFile(oldFileName, customPath);
      final newFile = await _getFile(newFileName, customPath);

      if (!await oldFile.exists()) {
        throw FileSystemException('Source file not found', oldFile.path);
      }

      if (await newFile.exists()) {
        throw FileSystemException(
          'Destination file already exists',
          newFile.path,
        );
      }

      await oldFile.rename(newFile.path);

      return newFile;
    } catch (e) {
      throw FileSystemException(
        'Failed to rename encrypted file: $e',
        oldFileName,
      );
    }
  }

  /// Gets metadata about an encrypted file
  Future<Map<String, dynamic>?> getFileMetadata(
    String fileName, {
    String? customPath,
  }) async {
    try {
      _validateFileName(fileName);
      final file = await _getFile(fileName, customPath);

      if (!await file.exists()) {
        return null;
      }

      final stat = await file.stat();
      final size = await file.length();

      // Read header to get original data size
      final headerBytes = await file.openRead(0, 8).first;
      int? originalSize;

      if (headerBytes.length >= 8 &&
          headerBytes[0] == 65 &&
          headerBytes[1] == 71) {
        originalSize =
            (headerBytes[4] << 24) |
            (headerBytes[5] << 16) |
            (headerBytes[6] << 8) |
            headerBytes[7];
      } else if (headerBytes.length >= 8 &&
          headerBytes[0] == 88 &&
          headerBytes[1] == 67) {
        originalSize =
            (headerBytes[4] << 24) |
            (headerBytes[5] << 16) |
            (headerBytes[6] << 8) |
            headerBytes[7];
      }

      return {
        'fileName': fileName,
        'path': file.path,
        'encryptedSize': size,
        'originalSize': originalSize,
        'modified': stat.modified.toIso8601String(),
        'accessed': stat.accessed.toIso8601String(),
        'created': stat.changed.toIso8601String(),
        'isValid': await verifyEncryptedFile(fileName, customPath: customPath),
      };
    } catch (e) {
      return null;
    }
  }

  /// Clears all encrypted files in the directory
  ///
  /// Returns the number of files deleted
  /// Use with caution!
  Future<int> clearAllEncryptedFiles({
    String? customPath,
    bool confirm = false,
  }) async {
    if (!confirm) {
      throw StateError(
        'clearAllEncryptedFiles requires confirm: true to execute',
      );
    }

    try {
      final files = await listEncryptedFiles(customPath: customPath);
      int deletedCount = 0;

      for (final fileName in files) {
        try {
          final deleted = await deleteEncryptedImage(
            fileName,
            customPath: customPath,
          );
          if (deleted) deletedCount++;
        } catch (e) {
          // Continue deleting other files
          continue;
        }
      }

      return deletedCount;
    } catch (e) {
      throw FileSystemException('Failed to clear encrypted files: $e');
    }
  }

  /// Calculates a simple checksum for data integrity
  // ignore: unused_element
  int _calculateChecksum(Uint8List data) {
    int checksum = 0;
    for (int i = 0; i < data.length; i++) {
      checksum = (checksum + data[i]) & 0xFFFFFFFF;
      checksum = ((checksum << 1) | (checksum >> 31)) & 0xFFFFFFFF;
    }
    return checksum;
  }

  /// Securely wipes a file by overwriting before deletion
  Future<bool> secureDeleteEncryptedFile(
    String fileName, {
    String? customPath,
    int passes = 3,
  }) async {
    try {
      _validateFileName(fileName);
      final file = await _getFile(fileName, customPath);

      if (!await file.exists()) {
        return false;
      }

      final fileSize = await file.length();

      // Overwrite file multiple times
      for (int pass = 0; pass < passes; pass++) {
        final randomData = Uint8List(fileSize);
        for (int i = 0; i < fileSize; i++) {
          randomData[i] = (i * 7 + pass * 13) & 0xFF; // Pseudo-random pattern
        }
        await file.writeAsBytes(randomData, flush: true);
      }

      // Finally delete
      await file.delete();
      return true;
    } catch (e) {
      throw FileSystemException(
        'Failed to securely delete encrypted file: $e',
        fileName,
      );
    }
  }
}
