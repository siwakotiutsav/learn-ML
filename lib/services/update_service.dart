import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:open_filex/open_filex.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:url_launcher/url_launcher.dart';

enum UpdateStatus {
  upToDate,
  updateAvailable,
  noReleaseYet,
  offline,
  error,
}

class ReleaseAssetInfo {
  const ReleaseAssetInfo({
    required this.name,
    required this.sizeBytes,
    required this.browserDownloadUrl,
  });

  final String name;
  final int sizeBytes;
  final String browserDownloadUrl;

  factory ReleaseAssetInfo.fromJson(Map<String, dynamic> json) {
    return ReleaseAssetInfo(
      name: (json['name'] as String?) ?? '',
      sizeBytes: (json['size'] as num?)?.toInt() ?? 0,
      browserDownloadUrl: (json['browser_download_url'] as String?) ?? '',
    );
  }
}

class UpdateCheckResult {
  const UpdateCheckResult({
    required this.status,
    required this.message,
    this.latestTag,
    this.releaseNotes,
    this.releaseUrl,
    this.matchingAsset,
  });

  final UpdateStatus status;
  final String message;
  final String? latestTag;
  final String? releaseNotes;
  final String? releaseUrl;
  final ReleaseAssetInfo? matchingAsset;
}

/// Zero-token GitHub Releases update checker pointing at the public
/// releases-only repository `siwakotiutsav/ml-mastery-releases`.
/// Runs manually when tapped (or optionally on launch if explicitly enabled in
/// Settings; defaults to off/manual).
class UpdateService {
  const UpdateService._();

  static const String currentVersion = '3.0.0';
  static const String repoOwner = 'siwakotiutsav';
  static const String repoName = 'ml-mastery-releases';
  static const String latestReleaseEndpoint =
      'https://api.github.com/repos/$repoOwner/$repoName/releases/latest';

  /// Parses SemVer tags such as `v3.0.0`, `3.0.0+5`, `v3.1.0-rc1` into [major, minor, patch].
  static List<int> parseSemVer(String raw) {
    final cleaned = raw.trim().replaceFirst(RegExp(r'^[vV]'), '');
    final core = cleaned.split(RegExp(r'[+-]')).first;
    final parts = core.split('.');
    return List<int>.generate(
      3,
      (i) => i < parts.length ? (int.tryParse(parts[i]) ?? 0) : 0,
    );
  }

  /// Returns `true` strictly when [remoteTag] represents a newer semantic
  /// version than [installedVersion].
  static bool isNewerVersion(String remoteTag, String installedVersion) {
    final remote = parseSemVer(remoteTag);
    final local = parseSemVer(installedVersion);
    for (var i = 0; i < 3; i++) {
      if (remote[i] > local[i]) return true;
      if (remote[i] < local[i]) return false;
    }
    return false;
  }

  /// Returns the target release asset filename for the current OS & CPU arch.
  static String expectedAssetNameForCurrentPlatform() {
    if (kIsWeb) return 'ml-mastery-android-universal.apk';
    if (Platform.isAndroid) return 'ml-mastery-android-universal.apk';
    if (Platform.isWindows) {
      final arch =
          (Platform.environment['PROCESSOR_ARCHITECTURE'] ?? '').toUpperCase();
      final isArm64 = arch.contains('ARM64') ||
          Platform.version.toLowerCase().contains('arm64');
      return isArm64
          ? 'ml-mastery-windows-arm64.zip'
          : 'ml-mastery-windows-x64.zip';
    }
    return 'ml-mastery-android-universal.apk';
  }

  /// Checks public GitHub Releases anonymously with zero tokens.
  static Future<UpdateCheckResult> checkForUpdates({
    String installedVersion = currentVersion,
    http.Client? client,
  }) async {
    final httpClient = client ?? http.Client();
    final ownsClient = client == null;
    try {
      final headers = <String, String>{
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'ML-Mastery/$installedVersion',
      };

      final response = await httpClient
          .get(Uri.parse(latestReleaseEndpoint), headers: headers)
          .timeout(const Duration(seconds: 15));

      if (response.statusCode == 404) {
        return const UpdateCheckResult(
          status: UpdateStatus.noReleaseYet,
          message:
              'No public release is published yet on $repoOwner/$repoName. Check back soon!',
        );
      }

      if (response.statusCode == 403) {
        return const UpdateCheckResult(
          status: UpdateStatus.error,
          message:
              'GitHub API rate limit reached (HTTP 403). Please wait a few minutes and try again.',
        );
      }

      if (response.statusCode != 200) {
        return UpdateCheckResult(
          status: UpdateStatus.error,
          message:
              'GitHub API returned HTTP ${response.statusCode}. Please try again later.',
        );
      }

      final data = jsonDecode(response.body) as Map<String, dynamic>;
      final tagName = (data['tag_name'] as String?) ?? '';
      final body = (data['body'] as String?) ?? '';
      final htmlUrl = (data['html_url'] as String?) ??
          'https://github.com/$repoOwner/$repoName/releases/latest';
      final rawAssets = (data['assets'] as List<dynamic>?) ?? const [];
      final assets = rawAssets
          .whereType<Map<String, dynamic>>()
          .map(ReleaseAssetInfo.fromJson)
          .toList();

      final targetName = expectedAssetNameForCurrentPlatform();
      final match = assets.where((a) => a.name == targetName).firstOrNull ??
          assets.firstOrNull;

      if (!isNewerVersion(tagName, installedVersion)) {
        return UpdateCheckResult(
          status: UpdateStatus.upToDate,
          message: "You're on the latest version! (v$installedVersion)",
          latestTag: tagName,
          releaseNotes: body,
          releaseUrl: htmlUrl,
          matchingAsset: match,
        );
      }

      return UpdateCheckResult(
        status: UpdateStatus.updateAvailable,
        message: 'New version $tagName is available! (Current: v$installedVersion)',
        latestTag: tagName,
        releaseNotes: body,
        releaseUrl: htmlUrl,
        matchingAsset: match,
      );
    } on SocketException {
      return const UpdateCheckResult(
        status: UpdateStatus.offline,
        message:
            'No internet connection detected. Connect online to check for updates.',
      );
    } on http.ClientException {
      return const UpdateCheckResult(
        status: UpdateStatus.offline,
        message:
            'Could not reach GitHub. Check your internet connection and retry.',
      );
    } catch (e) {
      return UpdateCheckResult(
        status: UpdateStatus.error,
        message: 'Update check failed: $e',
      );
    } finally {
      if (ownsClient) httpClient.close();
    }
  }

  /// Downloads a public release asset directly from its `browser_download_url`
  /// with live progress reporting (zero tokens required).
  static Future<String> downloadReleaseAsset({
    required ReleaseAssetInfo asset,
    required void Function(double progress, int received, int total) onProgress,
  }) async {
    final client = http.Client();
    try {
      final downloadUri = Uri.parse(asset.browserDownloadUrl);
      final req = http.Request('GET', downloadUri);
      req.headers['User-Agent'] = 'ML-Mastery/$currentVersion';

      final streamed =
          await client.send(req).timeout(const Duration(seconds: 30));
      if (streamed.statusCode != 200) {
        throw HttpException(
          'Download failed with HTTP ${streamed.statusCode}',
          uri: downloadUri,
        );
      }

      final targetDir = Platform.isAndroid
          ? await getTemporaryDirectory()
          : (await getDownloadsDirectory() ??
              await getApplicationDocumentsDirectory());
      await targetDir.create(recursive: true);
      final outPath = p.join(targetDir.path, asset.name);
      final outFile = File(outPath);
      final sink = outFile.openWrite();

      final total = streamed.contentLength ?? asset.sizeBytes;
      int received = 0;

      await for (final chunk in streamed.stream) {
        sink.add(chunk);
        received += chunk.length;
        final frac = total > 0 ? (received / total).clamp(0.0, 1.0) : 0.0;
        onProgress(frac, received, total);
      }
      await sink.flush();
      await sink.close();
      return outPath;
    } finally {
      client.close();
    }
  }

  /// Opens the downloaded update file: launches the Android APK package
  /// installer intent via `open_filex` (with `url_launcher` fallback) or opens
  /// Windows Explorer highlighting the downloaded ZIP bundle.
  static Future<void> openDownloadedUpdate(
    String filePath, {
    String? fallbackUrl,
  }) async {
    if (Platform.isAndroid) {
      final res = await OpenFilex.open(
        filePath,
        type: 'application/vnd.android.package-archive',
      );
      if (res.type != ResultType.done && fallbackUrl != null) {
        await launchExternalUrl(fallbackUrl);
      }
      return;
    }

    if (Platform.isWindows) {
      await Process.run('explorer.exe', ['/select,', filePath]);
      return;
    }

    if (fallbackUrl != null) {
      await launchExternalUrl(fallbackUrl);
    }
  }

  static Future<bool> launchExternalUrl(String url) async {
    final uri = Uri.tryParse(url);
    if (uri == null) return false;
    return launchUrl(uri, mode: LaunchMode.externalApplication);
  }
}
