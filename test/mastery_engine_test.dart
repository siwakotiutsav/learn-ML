import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/engine/adaptive_quiz_engine.dart';
import 'package:ml_mastery/engine/mastery_engine.dart';
import 'package:ml_mastery/engine/recommendation_engine.dart';
import 'package:ml_mastery/engine/sm2_scheduler.dart';
import 'package:ml_mastery/models/lesson.dart';
import 'package:ml_mastery/models/user_progress.dart';

void main() {
  group('MasteryEngine', () {
    final now = DateTime.utc(2026, 12, 20, 12, 0);

    test('returns 0.0 for completely unstarted lesson', () {
      final score = MasteryEngine.computeLessonMastery(
        isRead: false,
        attempts: const [],
        cards: const [],
        now: now,
      );
      expect(score, 0.0);
    });

    test('rises with reading + accurate progressive quizzes and high confidence', () {
      final attempts = [
        QuizAttempt(
          lessonSlug: 'linear-regression',
          questionId: 'q-1',
          difficulty: 'beginner',
          selectedIndex: 1,
          isCorrect: true,
          confidenceQuality: 4,
          attemptedAt: now.subtract(const Duration(minutes: 10)),
        ),
        QuizAttempt(
          lessonSlug: 'linear-regression',
          questionId: 'q-3',
          difficulty: 'intermediate',
          selectedIndex: 1,
          isCorrect: true,
          confidenceQuality: 5,
          attemptedAt: now.subtract(const Duration(minutes: 5)),
        ),
        QuizAttempt(
          lessonSlug: 'linear-regression',
          questionId: 'q-5',
          difficulty: 'expert',
          selectedIndex: 1,
          isCorrect: true,
          confidenceQuality: 5,
          attemptedAt: now.subtract(const Duration(minutes: 1)),
        ),
      ];

      final score = MasteryEngine.computeLessonMastery(
        isRead: true,
        attempts: attempts,
        cards: const [],
        lastStudiedAt: now,
        now: now,
      );
      expect(score, greaterThan(90.0));
      expect(score, lessThanOrEqualTo(100.0));
    });

    test('forgetting decay lowers mastery over elapsed weeks when unreviewed', () {
      final studiedAt = now.subtract(const Duration(days: 45));
      final attempts = [
        QuizAttempt(
          lessonSlug: 'svm',
          questionId: 'q-1',
          difficulty: 'intermediate',
          selectedIndex: 1,
          isCorrect: true,
          confidenceQuality: 4,
          attemptedAt: studiedAt,
        ),
        QuizAttempt(
          lessonSlug: 'svm',
          questionId: 'q-2',
          difficulty: 'expert',
          selectedIndex: 1,
          isCorrect: true,
          confidenceQuality: 4,
          attemptedAt: studiedAt,
        ),
        QuizAttempt(
          lessonSlug: 'svm',
          questionId: 'q-3',
          difficulty: 'expert',
          selectedIndex: 1,
          isCorrect: true,
          confidenceQuality: 4,
          attemptedAt: studiedAt,
        ),
      ];
      final freshCard = Sm2Scheduler.schedule(
        Sm2Scheduler.createInitialCard(
          cardId: 'svm::1',
          lessonSlug: 'svm',
          cardType: 'flashcard',
          prompt: 'p',
          answer: 'a',
          now: studiedAt,
        ),
        ReviewRating.good,
        now: studiedAt,
      );

      final freshScore = MasteryEngine.computeLessonMastery(
        isRead: true,
        attempts: attempts,
        cards: [freshCard],
        lastStudiedAt: studiedAt,
        now: studiedAt,
      );
      final decayedScore = MasteryEngine.computeLessonMastery(
        isRead: true,
        attempts: attempts,
        cards: [freshCard],
        lastStudiedAt: studiedAt,
        now: now,
      );

      expect(decayedScore, lessThan(freshScore - 15.0));
      expect(decayedScore, greaterThan(30.0));
    });
  });

  group('AdaptiveQuizEngine', () {
    final pool = [
      const QuizQuestion(
        id: 'q-b1',
        difficulty: QuestionDifficulty.beginner,
        type: 'conceptual',
        question: 'B1',
        options: ['A', 'B'],
        correctIndex: 0,
        explanation: 'A works',
        wrongOptionExplanations: {1: 'B fails'},
      ),
      const QuizQuestion(
        id: 'q-b2',
        difficulty: QuestionDifficulty.beginner,
        type: 'conceptual',
        question: 'B2',
        options: ['A', 'B'],
        correctIndex: 0,
        explanation: 'A works',
        wrongOptionExplanations: {1: 'B fails'},
      ),
      const QuizQuestion(
        id: 'q-i1',
        difficulty: QuestionDifficulty.intermediate,
        type: 'math',
        question: 'I1',
        options: ['A', 'B'],
        correctIndex: 1,
        explanation: 'B works',
        wrongOptionExplanations: {0: 'A fails'},
      ),
      const QuizQuestion(
        id: 'q-e1',
        difficulty: QuestionDifficulty.expert,
        type: 'code',
        question: 'E1',
        options: ['A', 'B'],
        correctIndex: 1,
        explanation: 'B works',
        wrongOptionExplanations: {0: 'A fails'},
      ),
    ];

    test('escalates difficulty after 2 consecutive correct and drops on miss', () {
      var state = AdaptiveQuizEngine.startSession(10.0);
      expect(state.targetDifficulty, QuestionDifficulty.beginner);

      final q1 = AdaptiveQuizEngine.nextQuestion(pool, state)!;
      expect(q1.difficulty, QuestionDifficulty.beginner);
      state = AdaptiveQuizEngine.recordAnswer(state: state, question: q1, selectedIndex: 0);

      final q2 = AdaptiveQuizEngine.nextQuestion(pool, state)!;
      state = AdaptiveQuizEngine.recordAnswer(state: state, question: q2, selectedIndex: 0);
      expect(state.targetDifficulty, QuestionDifficulty.intermediate);
      expect(state.lastDifficultyChange, contains('Intermediate'));

      // Miss intermediate question -> drops back to beginner with explanation
      final q3 = AdaptiveQuizEngine.nextQuestion(pool, state)!;
      expect(q3.difficulty, QuestionDifficulty.intermediate);
      state = AdaptiveQuizEngine.recordAnswer(state: state, question: q3, selectedIndex: 0);
      expect(state.targetDifficulty, QuestionDifficulty.beginner);
      expect(state.lastMissedExplanation, contains('A fails'));
    });
  });

  group('RecommendationEngine study streak', () {
    test('computes consecutive study streak ending today', () {
      final today = DateTime(2026, 12, 21, 10, 0);
      final records = [
        StudyDayRecord(dayKey: '2026-12-19', actionsCount: 2),
        StudyDayRecord(dayKey: '2026-12-20', actionsCount: 1),
        StudyDayRecord(dayKey: '2026-12-21', actionsCount: 4),
      ];
      expect(RecommendationEngine.computeStudyStreak(records, now: today), 3);
    });
  });
}
