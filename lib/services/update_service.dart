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
  authRequired,
  offline,
  error,
}

class ReleaseAssetInfo {
  const ReleaseAssetInfo({
    required this.name,
    required this.sizeBytes,
    required this.browserDownloadUrl,
    required this.apiUrl,
  });

  final String name;
  final int sizeBytes;
  final String browserDownloadUrl;
  final String apiUrl;

  factory ReleaseAssetInfo.fromJson(Map<String, dynamic> json) {
    return ReleaseAssetInfo(
      name: (json['name'] as String?) ?? '',
      sizeBytes: (json['size'] as num?)?.toInt() ?? 0,
      browserDownloadUrl: (json['browser_download_url'] as String?) ?? '',
      apiUrl: (json['url'] as String?) ?? '',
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

/// Strictly manual GitHub Releases update checker for `siwakotiutsav/learn-ML`.
/// Never runs automatically or in the background — only executes when the user
/// explicitly taps "Check for Updates" or "Update / Download" in Settings.
class UpdateService {
  const UpdateService._();

  static const String currentVersion = '2.1.0';
  static const String repoOwner = 'siwakotiutsav';
  static const String repoName = 'learn-ML';
  static const String latestReleaseEndpoint =
      'https://api.github.com/repos/$repoOwner/$repoName/releases/latest';

  /// Parses SemVer tags such as `v2.1.0`, `2.1.0+4`, `v2.2.0-rc1` into [major, minor, patch].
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
      final arch = (Platform.environment['PROCESSOR_ARCHITECTURE'] ?? '').toUpperCase();
      final isArm64 = arch.contains('ARM64') ||
          Platform.version.toLowerCase().contains('arm64');
      return isArm64
          ? 'ml-mastery-windows-arm64.zip'
          : 'ml-mastery-windows-x64.zip';
    }
    return 'ml-mastery-android-universal.apk';
  }

  /// Checks GitHub Releases manually when triggered by the user.
  static Future<UpdateCheckResult> checkForUpdates({
    String? githubPat,
    String installedVersion = currentVersion,
    http.Client? client,
  }) async {
    final httpClient = client ?? http.Client();
    final ownsClient = client == null;
    try {
      final headers = <String, String>{
        'Accept': 'application/vnd.github+json',
        'User-Agent': 'ML-Mastery/$installedVersion',
        if (githubPat != null && githubPat.trim().isNotEmpty)
          'Authorization': 'Bearer ${githubPat.trim()}',
      };

      final response = await httpClient
          .get(Uri.parse(latestReleaseEndpoint), headers: headers)
          .timeout(const Duration(seconds: 15));

      if (response.statusCode == 401 || response.statusCode == 403 || response.statusCode == 404) {
        final hasToken = githubPat != null && githubPat.trim().isNotEmpty;
        return UpdateCheckResult(
          status: UpdateStatus.authRequired,
          message: hasToken
              ? 'GitHub returned HTTP ${response.statusCode}. Verify your Personal Access Token has "repo" (or Contents read) access to $repoOwner/$repoName.'
              : 'Private repository ($repoOwner/$repoName) requires a GitHub Personal Access Token (PAT) to check releases. Add your token below and tap Check for Updates again.',
        );
      }

      if (response.statusCode != 200) {
        return UpdateCheckResult(
          status: UpdateStatus.error,
          message: 'GitHub API returned HTTP ${response.statusCode}. Please try again later.',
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
        message: 'No internet connection detected. Connect online to check for updates.',
      );
    } on http.ClientException {
      return const UpdateCheckResult(
        status: UpdateStatus.offline,
        message: 'Could not reach GitHub. Check your internet connection and retry.',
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

  /// Downloads a release asset with live progress reporting (supports both
  /// public and private PAT-authenticated GitHub releases).
  static Future<String> downloadReleaseAsset({
    required ReleaseAssetInfo asset,
    String? githubPat,
    required void Function(double progress, int received, int total) onProgress,
  }) async {
    final client = http.Client();
    try {
      final hasPat = githubPat != null && githubPat.trim().isNotEmpty;
      final downloadUri = Uri.parse(
        hasPat && asset.apiUrl.isNotEmpty
            ? asset.apiUrl
            : asset.browserDownloadUrl,
      );
      final req = http.Request('GET', downloadUri);
      req.headers['User-Agent'] = 'ML-Mastery/$currentVersion';
      if (hasPat) {
        req.headers['Authorization'] = 'Bearer ${githubPat.trim()}';
        req.headers['Accept'] = 'application/octet-stream';
      }

      final streamed = await client.send(req).timeout(const Duration(seconds: 30));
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
