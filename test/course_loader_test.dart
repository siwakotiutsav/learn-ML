import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/data/course_repository.dart';

/// Disk-backed AssetBundle for fast, deterministic offline asset validation.
class DiskAssetBundle extends CachingAssetBundle {
  @override
  Future<ByteData> load(String key) async {
    final bytes = await File(key).readAsBytes();
    return ByteData.sublistView(bytes);
  }

  @override
  Future<String> loadString(String key, {bool cache = true}) {
    return File(key).readAsString();
  }
}

void main() {
  group('Offline Course Sitemap & Digitized Lessons Loader', () {
    late CourseRepository repo;

    setUp(() {
      repo = CourseRepository(bundle: DiskAssetBundle());
    });

    test('sitemap covers all 13 modules with nested depth-1 and depth-2 lessons', () async {
      final sitemap = await repo.loadSitemap();
      expect(sitemap.modules.length, 13);
      expect(sitemap.stats.moduleCount, 13);
      expect(sitemap.stats.depth1Topics, greaterThanOrEqualTo(100));
      expect(sitemap.stats.depth2SubArticles, greaterThanOrEqualTo(30));

      for (var i = 0; i < 13; i++) {
        expect(sitemap.modules[i].moduleNumber, i + 1);
        expect(sitemap.modules[i].allLessonNodes, isNotEmpty);
      }
    });

    test('every single leaf lesson JSON loads cleanly with formulas, NumPy + sklearn code, and 5-6 quizzes', () async {
      final sitemap = await repo.loadSitemap();
      final nodes = sitemap.allLessonNodes;
      expect(nodes.length, greaterThanOrEqualTo(150));

      for (final node in nodes) {
        final lesson = await repo.loadLesson(node.slug);
        expect(lesson.slug, node.slug);
        expect(lesson.title, isNotEmpty);
        expect(lesson.coreIntuition.summary, isNotEmpty);
        expect(lesson.coreIntuition.realWorldMotivation, isNotEmpty);
        expect(lesson.mathematicalFoundation.formulas, isNotEmpty);
        expect(lesson.workedExamples.numpyFromScratch.code, isNotEmpty);
        expect(lesson.workedExamples.scikitLearn.code, isNotEmpty);
        expect(lesson.practicalGuide.assumptions, isNotEmpty);
        expect(lesson.practicalGuide.whenToUse, isNotEmpty);
        expect(lesson.practicalGuide.whenToAvoid, isNotEmpty);
        expect(lesson.quiz.length, inInclusiveRange(5, 6));

        for (final q in lesson.quiz) {
          expect(q.options.length, 4);
          expect(q.correctIndex, inInclusiveRange(0, 3));
          expect(q.explanation, isNotEmpty);
          expect(q.wrongOptionExplanations, isNotEmpty);
        }
      }
    });

    test('offline full-text search and comparable algorithm matrix populate cleanly', () async {
      final hits = await repo.search('xgboost');
      expect(hits, isNotEmpty);
      expect(hits.first.lesson.title.toLowerCase(), contains('xgboost'));

      final formulaHits = await repo.search('sigmoid');
      expect(formulaHits, isNotEmpty);

      final comparable = await repo.getComparableAlgorithms();
      expect(comparable.length, greaterThanOrEqualTo(20));
    });

    test('bundled redesigned launcher icons exist for Android adaptive and Windows ICO', () async {
      expect(File('assets/icon/app_icon.png').existsSync(), isTrue);
      expect(File('windows/runner/resources/app_icon.ico').existsSync(), isTrue);
      expect(
        File('android/app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml')
            .existsSync(),
        isTrue,
      );
      expect(
        File('android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.png')
            .existsSync(),
        isTrue,
      );
    });

    test('v2.0.0 rebrand removes all GeeksforGeeks/GfG/crawled strings from UI, assets, and README', () async {
      final forbidden = RegExp(r'geeksforgeeks|\bgfg\b|\bcrawled\b', caseSensitive: false);
      final filesToCheck = <File>[
        File('README.md'),
        File('assets/data/sitemap.json'),
        ...Directory('assets/data/lessons')
            .listSync()
            .whereType<File>()
            .where((f) => f.path.endsWith('.json')),
        ...Directory('lib')
            .listSync(recursive: true)
            .whereType<File>()
            .where((f) => f.path.endsWith('.dart')),
      ];

      for (final file in filesToCheck) {
        final content = await file.readAsString();
        expect(
          forbidden.hasMatch(content),
          isFalse,
          reason: 'Forbidden reference found in ${file.path}',
        );
      }

      // Verify all 4 offline synthesized WAV sounds exist
      for (final name in const ['tap.wav', 'correct.wav', 'wrong.wav', 'celebrate.wav']) {
        final f = File('assets/sounds/$name');
        expect(f.existsSync(), isTrue, reason: 'Missing sound asset $name');
        expect(f.lengthSync(), greaterThan(1000));
      }
    });
  });
}
