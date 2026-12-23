import 'dart:convert';

import 'package:crypto/crypto.dart';

class BackupVerificationException implements Exception {
  const BackupVerificationException(this.message);

  final String message;

  @override
  String toString() => 'BackupVerificationException: $message';
}

class BackupBundle {
  const BackupBundle({
    required this.schemaVersion,
    required this.appVersion,
    required this.exportedAt,
    required this.sha256Hex,
    required this.payload,
  });

  final int schemaVersion;
  final String appVersion;
  final DateTime exportedAt;
  final String sha256Hex;
  final Map<String, dynamic> payload;
}

/// SHA-256 verified JSON export/import serializer for 100% offline progress
/// portability across Windows PC, Android tablet, and Android phone.
class BackupService {
  const BackupService._();

  static const int currentSchemaVersion = 1;
  static const String currentAppVersion = '3.0.0';

  /// Produces canonical JSON with recursively sorted map keys so the SHA-256
  /// digest is deterministic across platforms and Dart versions.
  static String canonicalJsonEncode(Object? value) {
    return jsonEncode(_normalize(value));
  }

  static Object? _normalize(Object? value) {
    if (value is Map) {
      final sortedKeys = value.keys.map((k) => k.toString()).toList()..sort();
      return {
        for (final key in sortedKeys) key: _normalize(value[key]),
      };
    }
    if (value is List) {
      return value.map(_normalize).toList();
    }
    return value;
  }

  static String computePayloadSha256(Map<String, dynamic> payload) {
    final canonical = canonicalJsonEncode(payload);
    return sha256.convert(utf8.encode(canonical)).toString();
  }

  /// Creates a pretty-printed `.json` backup envelope containing an embedded
  /// SHA-256 checksum over the canonical payload.
  static String encodeBackup(
    Map<String, dynamic> payload, {
    DateTime? exportedAt,
  }) {
    final ts = (exportedAt ?? DateTime.now()).toUtc();
    final digest = computePayloadSha256(payload);
    final envelope = <String, dynamic>{
      'schemaVersion': currentSchemaVersion,
      'appVersion': currentAppVersion,
      'exportedAt': ts.toIso8601String(),
      'sha256': digest,
      'payload': payload,
    };
    return const JsonEncoder.withIndent('  ').convert(envelope);
  }

  /// Parses and verifies a backup `.json` string. Throws
  /// [BackupVerificationException] if the file is malformed, unsupported, or
  /// fails SHA-256 integrity verification.
  static BackupBundle decodeAndVerify(String rawJson) {
    final Object? decoded;
    try {
      decoded = jsonDecode(rawJson);
    } on FormatException catch (e) {
      throw BackupVerificationException('Invalid JSON syntax: ${e.message}');
    }

    if (decoded is! Map<String, dynamic>) {
      throw const BackupVerificationException(
        'Backup root must be a JSON object.',
      );
    }

    final schemaVersion = (decoded['schemaVersion'] as num?)?.toInt();
    if (schemaVersion == null || schemaVersion > currentSchemaVersion) {
      throw BackupVerificationException(
        'Unsupported backup schema version: $schemaVersion',
      );
    }

    final expectedHash = decoded['sha256'] as String?;
    final payload = decoded['payload'];
    if (expectedHash == null || expectedHash.length != 64) {
      throw const BackupVerificationException(
        'Missing or malformed SHA-256 checksum.',
      );
    }
    if (payload is! Map<String, dynamic>) {
      throw const BackupVerificationException('Missing backup payload object.');
    }

    final actualHash = computePayloadSha256(payload);
    if (actualHash.toLowerCase() != expectedHash.toLowerCase()) {
      throw const BackupVerificationException(
        'SHA-256 integrity check failed! Backup file was modified or corrupted.',
      );
    }

    final exportedAtRaw = decoded['exportedAt'] as String?;
    final exportedAt = exportedAtRaw != null
        ? DateTime.tryParse(exportedAtRaw)?.toUtc() ?? DateTime.now().toUtc()
        : DateTime.now().toUtc();

    return BackupBundle(
      schemaVersion: schemaVersion,
      appVersion: (decoded['appVersion'] as String?) ?? 'unknown',
      exportedAt: exportedAt,
      sha256Hex: actualHash,
      payload: payload,
    );
  }
}
