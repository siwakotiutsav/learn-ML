import '../models/sitemap.dart';
import '../models/user_progress.dart';

class TopicRecommendation {
  const TopicRecommendation({
    required this.slug,
    required this.title,
    required this.moduleTitle,
    required this.moduleNumber,
    required this.masteryScore,
    required this.reason,
  });

  final String slug;
  final String title;
  final String moduleTitle;
  final int moduleNumber;
  final double masteryScore;
  final String reason;
}

class ModuleHeatmapEntry {
  const ModuleHeatmapEntry({
    required this.moduleNumber,
    required this.moduleId,
    required this.title,
    required this.masteryScore,
    required this.lessonCount,
    required this.completedCount,
    required this.dueCount,
  });

  final int moduleNumber;
  final String moduleId;
  final String title;
  final double masteryScore;
  final int lessonCount;
  final int completedCount;
  final int dueCount;
}

class DashboardSnapshot {
  const DashboardSnapshot({
    required this.overallMastery,
    required this.studyStreakDays,
    required this.totalLessons,
    required this.completedLessons,
    required this.dueCards,
    required this.nextBestLesson,
    required this.weakestTopicDrill,
    required this.moduleHeatmap,
  });

  final double overallMastery;
  final int studyStreakDays;
  final int totalLessons;
  final int completedLessons;
  final List<Sm2Card> dueCards;
  final TopicRecommendation? nextBestLesson;
  final TopicRecommendation? weakestTopicDrill;
  final List<ModuleHeatmapEntry> moduleHeatmap;
}

class RecommendationEngine {
  const RecommendationEngine._();

  static DashboardSnapshot buildDashboard({
    required CourseSitemap sitemap,
    required Map<String, LessonProgress> progressBySlug,
    required Map<String, double> liveMasteryBySlug,
    required List<Sm2Card> allCards,
    required List<StudyDayRecord> studyDays,
    DateTime? now,
  }) {
    final current = (now ?? DateTime.now()).toUtc();
    final dueCards = allCards.where((c) => c.isDueAt(current)).toList()
      ..sort((a, b) => a.nextReviewAt.compareTo(b.nextReviewAt));

    final dueByLesson = <String, int>{};
    for (final card in dueCards) {
      dueByLesson[card.lessonSlug] = (dueByLesson[card.lessonSlug] ?? 0) + 1;
    }

    TopicRecommendation? nextBest;
    TopicRecommendation? weakest;
    double weakestScore = double.infinity;

    int totalLessons = 0;
    int completedLessons = 0;
    double masterySum = 0.0;
    final heatmap = <ModuleHeatmapEntry>[];

    for (final mod in sitemap.modules) {
      final nodes = mod.allLessonNodes;
      double modSum = 0.0;
      int modCompleted = 0;
      int modDue = 0;

      for (final node in nodes) {
        totalLessons++;
        final mastery = liveMasteryBySlug[node.slug] ?? 0.0;
        final prog = progressBySlug[node.slug];
        final isCompleted = (prog?.isRead ?? false) && mastery >= 60.0;
        if (isCompleted) {
          completedLessons++;
          modCompleted++;
        }
        modSum += mastery;
        masterySum += mastery;
        modDue += dueByLesson[node.slug] ?? 0;

        // Next Best Lesson: first lesson in curriculum order under 70% mastery
        if (nextBest == null && mastery < 70.0) {
          nextBest = TopicRecommendation(
            slug: node.slug,
            title: node.title,
            moduleTitle: mod.title,
            moduleNumber: mod.moduleNumber,
            masteryScore: mastery,
            reason: prog == null
                ? 'Next sequential lesson in Module ${mod.moduleNumber}'
                : 'In progress (${mastery.round()}% mastery) — finish to lock it in',
          );
        }

        // Weakest Topic Drill: lowest mastery among started lessons (or lowest overall if none started)
        if (prog != null && mastery < weakestScore) {
          weakestScore = mastery;
          weakest = TopicRecommendation(
            slug: node.slug,
            title: node.title,
            moduleTitle: mod.title,
            moduleNumber: mod.moduleNumber,
            masteryScore: mastery,
            reason: mastery < 40
                ? 'Needs reinforcement — low quiz accuracy or fading recall'
                : 'Lowest mastery among studied topics (${mastery.round()}%)',
          );
        }
      }

      heatmap.add(
        ModuleHeatmapEntry(
          moduleNumber: mod.moduleNumber,
          moduleId: mod.id,
          title: mod.title,
          masteryScore: nodes.isEmpty ? 0.0 : modSum / nodes.length,
          lessonCount: nodes.length,
          completedCount: modCompleted,
          dueCount: modDue,
        ),
      );
    }

    // Fallback weakest drill if user hasn't started any lesson yet
    if (weakest == null && sitemap.modules.isNotEmpty) {
      final firstMod = sitemap.modules.first;
      final firstNode = firstMod.allLessonNodes.firstOrNull;
      if (firstNode != null) {
        weakest = TopicRecommendation(
          slug: firstNode.slug,
          title: firstNode.title,
          moduleTitle: firstMod.title,
          moduleNumber: firstMod.moduleNumber,
          masteryScore: 0.0,
          reason: 'Take your first diagnostic quiz to seed adaptive mastery',
        );
      }
    }

    return DashboardSnapshot(
      overallMastery: totalLessons == 0 ? 0.0 : masterySum / totalLessons,
      studyStreakDays: computeStudyStreak(studyDays, now: current),
      totalLessons: totalLessons,
      completedLessons: completedLessons,
      dueCards: dueCards,
      nextBestLesson: nextBest,
      weakestTopicDrill: weakest,
      moduleHeatmap: heatmap,
    );
  }

  /// Calculates consecutive study days ending today or yesterday.
  static int computeStudyStreak(
    List<StudyDayRecord> studyDays, {
    DateTime? now,
  }) {
    if (studyDays.isEmpty) return 0;
    final daySet = studyDays
        .where((d) => d.actionsCount > 0)
        .map((d) => d.dayKey)
        .toSet();
    if (daySet.isEmpty) return 0;

    final localNow = (now ?? DateTime.now()).toLocal();
    var cursor = DateTime(localNow.year, localNow.month, localNow.day);

    // Allow streak to continue if user studied yesterday even if not yet today
    if (!daySet.contains(formatDayKey(cursor))) {
      cursor = cursor.subtract(const Duration(days: 1));
      if (!daySet.contains(formatDayKey(cursor))) {
        return 0;
      }
    }

    int streak = 0;
    while (daySet.contains(formatDayKey(cursor))) {
      streak++;
      cursor = cursor.subtract(const Duration(days: 1));
    }
    return streak;
  }

  static String formatDayKey(DateTime dt) {
    final y = dt.year.toString().padLeft(4, '0');
    final m = dt.month.toString().padLeft(2, '0');
    final d = dt.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }
}
