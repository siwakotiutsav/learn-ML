import 'dart:math' as math;

import '../models/lesson.dart';
import '../models/sitemap.dart';
import '../models/user_progress.dart';

/// Computes dynamic 0-100% mastery scores per lesson and per module using:
///  - Difficulty-weighted, recency-weighted quiz accuracy (60%)
///  - Self-rated SM-2 confidence signal (20%)
///  - Lesson completion & Ebbinghaus retention decay (20%)
class MasteryEngine {
  const MasteryEngine._();

  /// Calculates the dynamic mastery score (0.0 to 100.0) for a single lesson.
  static double computeLessonMastery({
    required bool isRead,
    required List<QuizAttempt> attempts,
    required List<Sm2Card> cards,
    DateTime? lastStudiedAt,
    DateTime? now,
  }) {
    final current = (now ?? DateTime.now()).toUtc();

    if (!isRead && attempts.isEmpty && cards.every((c) => c.lastReviewedAt == null)) {
      return 0.0;
    }

    // 1. Difficulty + recency weighted quiz accuracy (0..1)
    double quizComponent = 0.0;
    if (attempts.isNotEmpty) {
      // Sort oldest -> newest so newer attempts get stronger exponential weight
      final sorted = [...attempts]
        ..sort((a, b) => a.attemptedAt.compareTo(b.attemptedAt));
      double weightedSum = 0.0;
      double totalWeight = 0.0;
      final n = sorted.length;
      for (var i = 0; i < n; i++) {
        final attempt = sorted[i];
        final diffWeight = QuestionDifficulty.fromString(attempt.difficulty).masteryWeight;
        // Exponential recency boost favoring latest attempts
        final recencyWeight = math.pow(0.85, (n - 1 - i)).toDouble();
        final w = diffWeight * recencyWeight;
        totalWeight += w;
        if (attempt.isCorrect) {
          weightedSum += w;
        }
      }
      final rawAccuracy = totalWeight > 0 ? weightedSum / totalWeight : 0.0;
      // Scale slightly if fewer than 3 attempts so 1 lucky beginner answer != 100%
      final volumeFactor = math.min(1.0, 0.55 + 0.15 * sorted.length);
      quizComponent = rawAccuracy * volumeFactor;
    }

    // 2. Confidence signal from SM-2 ratings & quiz self-ratings (0..1)
    final reviewedCards = cards.where((c) => c.lastReviewedAt != null).toList();
    double confidenceComponent = 0.0;
    if (reviewedCards.isNotEmpty || attempts.isNotEmpty) {
      final scores = <double>[
        ...reviewedCards.map(
          (c) => ReviewRating.fromQuality(c.lastQuality).confidenceScore,
        ),
        ...attempts.map(
          (a) => ReviewRating.fromQuality(a.confidenceQuality).confidenceScore,
        ),
      ];
      confidenceComponent =
          scores.reduce((a, b) => a + b) / scores.length;
    } else if (isRead) {
      confidenceComponent = 0.4;
    }

    // 3. Base mastery before forgetting decay
    final readingBase = isRead ? 20.0 : 0.0;
    final rawScore =
        readingBase + (quizComponent * 60.0) + (confidenceComponent * 20.0);

    // 4. Retention decay based on time since last study & SM-2 stability
    final latestActivity = _latestTimestamp(
      lastStudiedAt: lastStudiedAt,
      attempts: attempts,
      cards: reviewedCards,
    );
    if (latestActivity == null) {
      return rawScore.clamp(0.0, 100.0);
    }

    final daysSince = math.max(
      0.0,
      current.difference(latestActivity).inHours / 24.0,
    );

    // Average SM-2 stability (days) grows as cards are reviewed well
    final avgInterval = reviewedCards.isEmpty
        ? 10.0
        : reviewedCards.map((c) => math.max(3, c.intervalDays)).reduce((a, b) => a + b) /
            reviewedCards.length;
    final stabilityDays = math.max(14.0, avgInterval * 3.5);

    // Gentle Ebbinghaus forgetting curve (floor at 0.45 so mastered topics don't zero out overnight)
    final retentionFactor =
        0.45 + 0.55 * math.exp(-daysSince / stabilityDays);

    return (rawScore * retentionFactor).clamp(0.0, 100.0);
  }

  /// Computes average mastery (0..100) for a single module across all its lessons.
  static double computeModuleMastery(
    CourseModule module,
    Map<String, double> lessonMasteryBySlug,
  ) {
    final nodes = module.allLessonNodes;
    if (nodes.isEmpty) return 0.0;
    double sum = 0.0;
    for (final node in nodes) {
      sum += lessonMasteryBySlug[node.slug] ?? 0.0;
    }
    return (sum / nodes.length).clamp(0.0, 100.0);
  }

  /// Computes overall curriculum mastery across all 13 modules.
  static double computeOverallMastery(
    CourseSitemap sitemap,
    Map<String, double> lessonMasteryBySlug,
  ) {
    final allNodes = sitemap.allLessonNodes;
    if (allNodes.isEmpty) return 0.0;
    double sum = 0.0;
    for (final node in allNodes) {
      sum += lessonMasteryBySlug[node.slug] ?? 0.0;
    }
    return (sum / allNodes.length).clamp(0.0, 100.0);
  }

  static DateTime? _latestTimestamp({
    DateTime? lastStudiedAt,
    required List<QuizAttempt> attempts,
    required List<Sm2Card> cards,
  }) {
    DateTime? latest = lastStudiedAt;
    for (final a in attempts) {
      if (latest == null || a.attemptedAt.isAfter(latest)) {
        latest = a.attemptedAt;
      }
    }
    for (final c in cards) {
      final ts = c.lastReviewedAt;
      if (ts != null && (latest == null || ts.isAfter(latest))) {
        latest = ts;
      }
    }
    return latest;
  }
}
