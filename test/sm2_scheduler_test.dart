import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/engine/sm2_scheduler.dart';
import 'package:ml_mastery/models/user_progress.dart';

void main() {
  group('Sm2Scheduler', () {
    final baseTime = DateTime.utc(2026, 12, 1, 12, 0);

    test('creates initial card due immediately with EF 2.5 and 0 reps', () {
      final card = Sm2Scheduler.createInitialCard(
        cardId: 'linreg::fc::1',
        lessonSlug: 'linear-regression',
        cardType: 'flashcard',
        prompt: 'What does OLS minimize?',
        answer: 'Sum of squared residuals',
        now: baseTime,
      );

      expect(card.repetitions, 0);
      expect(card.intervalDays, 0);
      expect(card.easeFactor, 2.5);
      expect(card.isDueAt(baseTime), isTrue);
    });

    test('Good ratings advance intervals 1d -> 6d -> round(6 * EF)', () {
      var card = Sm2Scheduler.createInitialCard(
        cardId: 'c1',
        lessonSlug: 'linear-regression',
        cardType: 'formula',
        prompt: 'MSE',
        answer: 'Mean squared error',
        now: baseTime,
      );

      card = Sm2Scheduler.schedule(card, ReviewRating.good, now: baseTime);
      expect(card.repetitions, 1);
      expect(card.intervalDays, 1);
      expect(card.nextReviewAt, baseTime.add(const Duration(days: 1)));

      final day1 = baseTime.add(const Duration(days: 1));
      card = Sm2Scheduler.schedule(card, ReviewRating.good, now: day1);
      expect(card.repetitions, 2);
      expect(card.intervalDays, 6);

      final day7 = day1.add(const Duration(days: 6));
      card = Sm2Scheduler.schedule(card, ReviewRating.good, now: day7);
      expect(card.repetitions, 3);
      expect(card.intervalDays, greaterThanOrEqualTo(14));
      expect(card.isDueAt(day7.add(const Duration(days: 1))), isFalse);
    });

    test('Again rating resets repetitions to 0 and interval to 1 day', () {
      var card = Sm2Scheduler.createInitialCard(
        cardId: 'c2',
        lessonSlug: 'svm',
        cardType: 'flashcard',
        prompt: 'Margin width',
        answer: '2 / ||w||',
        now: baseTime,
      );

      card = Sm2Scheduler.schedule(card, ReviewRating.easy, now: baseTime);
      card = Sm2Scheduler.schedule(card, ReviewRating.easy, now: baseTime);
      expect(card.repetitions, 2);
      expect(card.intervalDays, 8);

      final lapsed = Sm2Scheduler.schedule(card, ReviewRating.again, now: baseTime);
      expect(lapsed.repetitions, 0);
      expect(lapsed.intervalDays, 1);
      expect(lapsed.easeFactor, lessThan(card.easeFactor));
    });

    test('ease factor never drops below 1.3 floor after repeated lapses', () {
      var card = Sm2Scheduler.createInitialCard(
        cardId: 'c3',
        lessonSlug: 'pca',
        cardType: 'quiz',
        prompt: 'SVD',
        answer: 'Singular Value Decomposition',
        now: baseTime,
      );

      for (var i = 0; i < 15; i++) {
        card = Sm2Scheduler.schedule(card, ReviewRating.again, now: baseTime);
      }
      expect(card.easeFactor, closeTo(1.3, 1e-6));
    });

    test('Easy yields longer interval than Hard on identical card state', () {
      final base = Sm2Scheduler.createInitialCard(
        cardId: 'c4',
        lessonSlug: 'kmeans',
        cardType: 'flashcard',
        prompt: 'Inertia',
        answer: 'WCSS',
        now: baseTime,
      );
      final after2Good = Sm2Scheduler.schedule(
        Sm2Scheduler.schedule(base, ReviewRating.good, now: baseTime),
        ReviewRating.good,
        now: baseTime,
      );

      final hard = Sm2Scheduler.schedule(after2Good, ReviewRating.hard, now: baseTime);
      final easy = Sm2Scheduler.schedule(after2Good, ReviewRating.easy, now: baseTime);
      expect(easy.intervalDays, greaterThan(hard.intervalDays));
      expect(easy.easeFactor, greaterThan(hard.easeFactor));
    });
  });
}
