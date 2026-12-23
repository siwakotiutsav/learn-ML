import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:ml_mastery/services/update_service.dart';

void main() {
  group('UpdateService Zero-Token Public Releases Checker', () {
    test('targets public siwakotiutsav/ml-mastery-releases endpoint', () {
      expect(UpdateService.currentVersion, '3.0.0');
      expect(UpdateService.repoOwner, 'siwakotiutsav');
      expect(UpdateService.repoName, 'ml-mastery-releases');
      expect(
        UpdateService.latestReleaseEndpoint,
        'https://api.github.com/repos/siwakotiutsav/ml-mastery-releases/releases/latest',
      );
    });

    test('compares semantic versions accurately', () {
      expect(UpdateService.isNewerVersion('v3.1.0', '3.0.0'), isTrue);
      expect(UpdateService.isNewerVersion('v3.0.1', '3.0.0'), isTrue);
      expect(UpdateService.isNewerVersion('v4.0.0', '3.9.9'), isTrue);
      expect(UpdateService.isNewerVersion('v3.0.0', '3.0.0'), isFalse);
      expect(UpdateService.isNewerVersion('v2.9.9', '3.0.0'), isFalse);
    });

    test('reports up-to-date anonymously with zero Authorization header', () async {
      final client = MockClient((req) async {
        expect(req.url.toString(), UpdateService.latestReleaseEndpoint);
        expect(req.headers.containsKey('Authorization'), isFalse);
        return http.Response(
          jsonEncode({
            'tag_name': 'v3.0.0',
            'body': 'Current release notes',
            'html_url':
                'https://github.com/siwakotiutsav/ml-mastery-releases/releases/tag/v3.0.0',
            'assets': [
              {
                'name': 'ml-mastery-android-universal.apk',
                'size': 60000000,
                'browser_download_url':
                    'https://github.com/siwakotiutsav/ml-mastery-releases/releases/download/v3.0.0/ml-mastery-android-universal.apk',
              },
            ],
          }),
          200,
        );
      });

      final res = await UpdateService.checkForUpdates(
        installedVersion: '3.0.0',
        client: client,
      );
      expect(res.status, UpdateStatus.upToDate);
      expect(res.message, contains('latest version'));
    });

    test('detects newer public version and extracts browser_download_url', () async {
      final client = MockClient((req) async {
        expect(req.headers.containsKey('Authorization'), isFalse);
        return http.Response(
          jsonEncode({
            'tag_name': 'v3.1.0',
            'body': 'Even more interactive ML drills!',
            'html_url':
                'https://github.com/siwakotiutsav/ml-mastery-releases/releases/tag/v3.1.0',
            'assets': [
              {
                'name': 'ml-mastery-android-universal.apk',
                'size': 62000000,
                'browser_download_url':
                    'https://github.com/siwakotiutsav/ml-mastery-releases/releases/download/v3.1.0/ml-mastery-android-universal.apk',
              },
              {
                'name': 'ml-mastery-windows-arm64.zip',
                'size': 38000000,
                'browser_download_url':
                    'https://github.com/siwakotiutsav/ml-mastery-releases/releases/download/v3.1.0/ml-mastery-windows-arm64.zip',
              },
              {
                'name': 'ml-mastery-windows-x64.zip',
                'size': 39000000,
                'browser_download_url':
                    'https://github.com/siwakotiutsav/ml-mastery-releases/releases/download/v3.1.0/ml-mastery-windows-x64.zip',
              },
            ],
          }),
          200,
        );
      });

      final res = await UpdateService.checkForUpdates(
        installedVersion: '3.0.0',
        client: client,
      );
      expect(res.status, UpdateStatus.updateAvailable);
      expect(res.latestTag, 'v3.1.0');
      expect(res.releaseNotes, contains('interactive ML drills'));
      expect(res.matchingAsset, isNotNull);
      expect(
        res.matchingAsset!.browserDownloadUrl,
        contains('siwakotiutsav/ml-mastery-releases'),
      );
    });

    test('handles 404 (no public release yet) and offline exceptions gracefully',
        () async {
      final client404 =
          MockClient((_) async => http.Response('{"message":"Not Found"}', 404));
      final res404 = await UpdateService.checkForUpdates(
        installedVersion: '3.0.0',
        client: client404,
      );
      expect(res404.status, UpdateStatus.noReleaseYet);
      expect(res404.message, contains('No public release'));

      final offlineClient = MockClient(
        (_) async => throw http.ClientException('Offline'),
      );
      final resOffline = await UpdateService.checkForUpdates(
        installedVersion: '3.0.0',
        client: offlineClient,
      );
      expect(resOffline.status, UpdateStatus.offline);
    });
  });
}
