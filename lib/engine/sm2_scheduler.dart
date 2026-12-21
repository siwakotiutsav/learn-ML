import 'dart:math' as math;

import '../models/user_progress.dart';

/// Pure-Dart implementation of the SuperMemo SM-2 spaced repetition algorithm,
/// enhanced with distinct Again / Hard / Good / Easy interval scaling.
class Sm2Scheduler {
  const Sm2Scheduler._();

  static const double defaultEaseFactor = 2.5;
  static const double minEaseFactor = 1.3;

  /// Creates an initial card scheduled immediately due for first review.
  static Sm2Card createInitialCard({
    required String cardId,
    required String lessonSlug,
    required String cardType,
    required String prompt,
    required String answer,
    String? latex,
    DateTime? now,
  }) {
    final ts = (now ?? DateTime.now()).toUtc();
    return Sm2Card(
      cardId: cardId,
      lessonSlug: lessonSlug,
      cardType: cardType,
      prompt: prompt,
      answer: answer,
      latex: latex,
      repetitions: 0,
      intervalDays: 0,
      easeFactor: defaultEaseFactor,
      nextReviewAt: ts,
      lastReviewedAt: null,
      lastQuality: 4,
    );
  }

  /// Applies a user's self-rated difficulty ([ReviewRating]) and returns the
  /// updated [Sm2Card] with recalculated ease factor, repetitions, and due date.
  static Sm2Card schedule(
    Sm2Card card,
    ReviewRating rating, {
    DateTime? now,
  }) {
    final ts = (now ?? DateTime.now()).toUtc();
    final q = rating.quality;

    // Classic SM-2 ease factor update clamped to >= 1.3
    final delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
    final nextEase = math.max(minEaseFactor, card.easeFactor + delta);

    int nextReps;
    int nextIntervalDays;

    if (rating == ReviewRating.again) {
      // Lapse: reset repetition streak, schedule next day (and re-queue in UI)
      nextReps = 0;
      nextIntervalDays = 1;
    } else {
      nextReps = card.repetitions + 1;
      if (card.repetitions == 0) {
        nextIntervalDays = switch (rating) {
          ReviewRating.hard => 1,
          ReviewRating.good => 1,
          ReviewRating.easy => 4,
          ReviewRating.again => 1,
        };
      } else if (card.repetitions == 1) {
        nextIntervalDays = switch (rating) {
          ReviewRating.hard => 4,
          ReviewRating.good => 6,
          ReviewRating.easy => 8,
          ReviewRating.again => 1,
        };
      } else {
        final raw = card.intervalDays * nextEase;
        final scaled = switch (rating) {
          ReviewRating.hard => raw * 0.8,
          ReviewRating.good => raw,
          ReviewRating.easy => raw * 1.3,
          ReviewRating.again => 1.0,
        };
        nextIntervalDays = math.max(1, scaled.round());
      }
    }

    return card.copyWith(
      repetitions: nextReps,
      intervalDays: nextIntervalDays,
      easeFactor: double.parse(nextEase.toStringAsFixed(4)),
      nextReviewAt: ts.add(Duration(days: nextIntervalDays)),
      lastReviewedAt: ts,
      lastQuality: q,
    );
  }

  /// Returns a human-readable interval preview for each rating button.
  static String previewIntervalLabel(Sm2Card card, ReviewRating rating) {
    final preview = schedule(card, rating, now: DateTime.utc(2026, 1, 1));
    if (rating == ReviewRating.again) {
      return '1d (re-queue)';
    }
    final d = preview.intervalDays;
    if (d < 30) return '${d}d';
    final months = (d / 30).toStringAsFixed(1);
    return '${months}mo';
  }
}
