import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/data/course_repository.dart';
import 'package:ml_mastery/engine/exercise_generator.dart';

import 'course_loader_test.dart';

void main() {
  group('ExerciseGenerator v2.0.0 Mini-Games', () {
    late CourseRepository repo;

    setUp(() {
      repo = CourseRepository(bundle: DiskAssetBundle());
    });

    test('generates 6 varied interactive exercises covering all 5 mini-game types', () async {
      final lesson = await repo.loadLesson('linear-regression');
      final exercises = ExerciseGenerator.buildLessonExercises(lesson);

      expect(exercises.length, 6);
      final types = exercises.map((e) => e.type).toSet();
      expect(types, contains(ExerciseType.multipleChoice));
      expect(types, contains(ExerciseType.trueFalse));
      expect(types, contains(ExerciseType.matchPairs));
      expect(types, contains(ExerciseType.fillInBlank));
      expect(types, contains(ExerciseType.tapToBuild));

      // Verify Match Pairs has >= 3 clean pairs
      final mp = exercises.firstWhere((e) => e.type == ExerciseType.matchPairs);
      expect(mp.pairs.length, inInclusiveRange(3, 4));

      // Verify Fill-in-Blank has blank slot and valid correct index
      final fib = exercises.firstWhere((e) => e.type == ExerciseType.fillInBlank);
      expect(fib.blankTemplate, contains('_____'));
      expect(fib.correctIndex, inInclusiveRange(0, fib.options.length - 1));

      // Verify Tap-to-Build has matching token counts
      final ttb = exercises.firstWhere((e) => e.type == ExerciseType.tapToBuild);
      expect(ttb.targetTokens.length, greaterThanOrEqualTo(4));
      expect(ttb.shuffledTokens.length, ttb.targetTokens.length);
    });

    test('generates 3-5 bite-sized Learn cards with intuition, LaTeX, and Python for every lesson', () async {
      final sitemap = await repo.loadSitemap();
      for (final node in sitemap.allLessonNodes) {
        final lesson = await repo.loadLesson(node.slug);
        final cards = ExerciseGenerator.buildLearnCards(lesson);
        expect(cards.length, inInclusiveRange(3, 5), reason: 'Learn cards for ${node.slug}');
        expect(cards.first.kind, LearnCardKind.intuition);
        expect(cards.any((c) => c.latex != null && c.latex!.isNotEmpty), isTrue);
        expect(cards.any((c) => c.codeSnippet != null && c.codeSnippet!.isNotEmpty), isTrue);
      }
    });

    test('builds interleaved Micro-Teach -> Quick Check -> Final Mini-Quiz loop for every lesson', () async {
      final sitemap = await repo.loadSitemap();
      for (final node in sitemap.allLessonNodes) {
        final lesson = await repo.loadLesson(node.slug);
        final steps = ExerciseGenerator.buildInterleavedSteps(lesson);
        expect(steps.length, greaterThanOrEqualTo(7), reason: 'Interleaved steps for ${node.slug}');
        expect(steps.first.kind, LessonStepKind.teach);
        expect(steps[1].kind, LessonStepKind.practice);
        expect(steps.any((s) => s.isFinalMiniQuiz), isTrue);
      }
    });

    test('generates valid 6-step interactive sessions for every lesson in the curriculum', () async {
      final sitemap = await repo.loadSitemap();
      for (final node in sitemap.allLessonNodes) {
        final lesson = await repo.loadLesson(node.slug);
        final exercises = ExerciseGenerator.buildLessonExercises(lesson);
        expect(exercises.length, inInclusiveRange(5, 6), reason: 'Lesson ${node.slug}');
        for (final ex in exercises) {
          expect(ex.prompt, isNotEmpty);
          expect(ex.explanation, isNotEmpty);
        }
      }
    });
  });
}
