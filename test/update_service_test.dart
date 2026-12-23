import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:ml_mastery/data/database_service.dart';
import 'package:ml_mastery/services/update_service.dart';

void main() {
  group('UpdateService Manual GitHub Releases Checker', () {
    test('compares semantic versions accurately', () {
      expect(UpdateService.isNewerVersion('v2.2.0', '2.1.0'), isTrue);
      expect(UpdateService.isNewerVersion('v2.1.1', '2.1.0'), isTrue);
      expect(UpdateService.isNewerVersion('v3.0.0', '2.9.9'), isTrue);
      expect(UpdateService.isNewerVersion('v2.1.0', '2.1.0'), isFalse);
      expect(UpdateService.isNewerVersion('v2.0.1', '2.1.0'), isFalse);
    });

    test('reports up-to-date when remote release matches current version', () async {
      final client = MockClient((req) async {
        return http.Response(
          jsonEncode({
            'tag_name': 'v2.1.0',
            'body': 'Current release notes',
            'html_url': 'https://github.com/siwakotiutsav/learn-ML/releases/tag/v2.1.0',
            'assets': [
              {
                'name': 'ml-mastery-android-universal.apk',
                'size': 60000000,
                'browser_download_url': 'https://example.com/app.apk',
                'url': 'https://api.github.com/asset/1',
              },
            ],
          }),
          200,
        );
      });

      final res = await UpdateService.checkForUpdates(
        installedVersion: '2.1.0',
        client: client,
      );
      expect(res.status, UpdateStatus.upToDate);
      expect(res.message, contains('latest version'));
    });

    test('detects newer version and extracts release notes & asset', () async {
      final client = MockClient((req) async {
        expect(req.headers['Authorization'], 'Bearer test_pat_123');
        return http.Response(
          jsonEncode({
            'tag_name': 'v2.2.0',
            'body': 'New neural exercises!',
            'html_url': 'https://github.com/siwakotiutsav/learn-ML/releases/tag/v2.2.0',
            'assets': [
              {
                'name': 'ml-mastery-android-universal.apk',
                'size': 62000000,
                'browser_download_url': 'https://example.com/v2.2.0.apk',
                'url': 'https://api.github.com/asset/22',
              },
            ],
          }),
          200,
        );
      });

      final res = await UpdateService.checkForUpdates(
        githubPat: 'test_pat_123',
        installedVersion: '2.1.0',
        client: client,
      );
      expect(res.status, UpdateStatus.updateAvailable);
      expect(res.latestTag, 'v2.2.0');
      expect(res.releaseNotes, contains('New neural exercises'));
      expect(res.matchingAsset, isNotNull);
    });

    test('handles private repo 404 gracefully by prompting for optional PAT', () async {
      final client = MockClient((_) async => http.Response('{"message":"Not Found"}', 404));
      final res = await UpdateService.checkForUpdates(
        installedVersion: '2.1.0',
        client: client,
      );
      expect(res.status, UpdateStatus.authRequired);
      expect(res.message, contains('Personal Access Token'));
    });

    test('excludes locally saved github_pat from exported SQLite backups', () async {
      final db = await DatabaseService.openInMemoryForTesting();
      addTearDown(db.close);

      await db.setSetting('theme_mode', 'dark');
      await db.setSetting('github_pat', 'secret_token_do_not_export');

      final payload = await db.exportPayload();
      final exportedSettings = (payload['settings'] as List<dynamic>)
          .cast<Map<String, dynamic>>();
      expect(exportedSettings.any((r) => r['key'] == 'github_pat'), isFalse);
      expect(exportedSettings.any((r) => r['key'] == 'theme_mode'), isTrue);
    });
  });
}
