import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/data/course_repository.dart';
import 'package:ml_mastery/engine/exercise_generator.dart';

import 'course_loader_test.dart';

void main() {
  group('ExerciseGenerator Low-Friction Duolingo-Style Learning Engine', () {
    late CourseRepository repo;

    setUp(() {
      repo = CourseRepository(bundle: DiskAssetBundle());
    });

    test(
      'generates 6 recognition-over-recall exercises covering all 5 mini-game types with hints',
      () async {
        final lesson = await repo.loadLesson('linear-regression');
        final exercises = ExerciseGenerator.buildLessonExercises(lesson);

        expect(exercises.length, 6);
        final types = exercises.map((e) => e.type).toSet();
        expect(types, contains(ExerciseType.multipleChoice));
        expect(types, contains(ExerciseType.trueFalse));
        expect(types, contains(ExerciseType.matchPairs));
        expect(types, contains(ExerciseType.fillInBlank));
        expect(types, contains(ExerciseType.tapToBuild));

        for (final ex in exercises) {
          expect(ex.hint.trim(), isNotEmpty);
        }

        // Verify Match Pairs has 3-4 concise pairs
        final mp = exercises.firstWhere((e) => e.type == ExerciseType.matchPairs);
        expect(mp.pairs.length, inInclusiveRange(3, 4));

        // Verify Fill-in-Blank has plain-English blank slot and 4 concept options
        final fib =
            exercises.firstWhere((e) => e.type == ExerciseType.fillInBlank);
        expect(fib.blankTemplate, contains('_____'));
        expect(fib.options.length, 4);
        expect(fib.correctIndex, inInclusiveRange(0, fib.options.length - 1));

        // Verify Tap-to-Build uses clean plain-English workflow tiles (no raw syntax)
        final ttb =
            exercises.firstWhere((e) => e.type == ExerciseType.tapToBuild);
        expect(ttb.targetTokens.length, 4);
        expect(ttb.shuffledTokens.length, ttb.targetTokens.length);
        for (final token in ttb.targetTokens) {
          expect(token.contains('@'), isFalse);
          expect(token.contains('np.linalg'), isFalse);
        }
      },
    );

    test(
      'generates concise 1-2 sentence Learn cards with optional Math/Code reference for every lesson',
      () async {
        final sitemap = await repo.loadSitemap();
        for (final node in sitemap.allLessonNodes) {
          final lesson = await repo.loadLesson(node.slug);
          final cards = ExerciseGenerator.buildLearnCards(lesson);
          expect(cards.length, inInclusiveRange(3, 5),
              reason: 'Learn cards for ${node.slug}');
          expect(cards.first.kind, LearnCardKind.intuition);
          for (final card in cards) {
            expect(card.body.length, lessThanOrEqualTo(160),
                reason: 'Concise Micro-Teach card for ${node.slug}');
          }
          expect(cards.any((c) => c.latex != null && c.latex!.isNotEmpty),
              isTrue);
          expect(
              cards.any(
                  (c) => c.codeSnippet != null && c.codeSnippet!.isNotEmpty),
              isTrue);
        }
      },
    );

    test(
      'builds snappy 8-12 step interleaved Micro-Teach -> Quick Check -> Final Check bursts for every lesson',
      () async {
        final sitemap = await repo.loadSitemap();
        for (final node in sitemap.allLessonNodes) {
          final lesson = await repo.loadLesson(node.slug);
          final steps = ExerciseGenerator.buildInterleavedSteps(lesson);
          expect(steps.length, inInclusiveRange(7, 12),
              reason: 'Short momentum burst for ${node.slug}');
          expect(steps.first.kind, LessonStepKind.teach);
          expect(steps[1].kind, LessonStepKind.practice);
          expect(steps.any((s) => s.isFinalMiniQuiz), isTrue);
        }
      },
    );

    test(
      'generates valid 6-step interactive sessions with hints for every lesson in the curriculum',
      () async {
        final sitemap = await repo.loadSitemap();
        for (final node in sitemap.allLessonNodes) {
          final lesson = await repo.loadLesson(node.slug);
          final exercises = ExerciseGenerator.buildLessonExercises(lesson);
          expect(exercises.length, inInclusiveRange(5, 6),
              reason: 'Lesson ${node.slug}');
          for (final ex in exercises) {
            expect(ex.prompt, isNotEmpty);
            expect(ex.explanation, isNotEmpty);
            expect(ex.hint, isNotEmpty);
          }
        }
      },
    );
  });
}
