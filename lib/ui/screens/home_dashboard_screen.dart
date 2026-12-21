import 'package:material_ui/material_ui.dart';

import '../../engine/recommendation_engine.dart';
import '../../state/app_controller.dart';
import '../theme.dart';

class HomeDashboardScreen extends StatelessWidget {
  const HomeDashboardScreen({
    super.key,
    required this.controller,
    required this.onOpenLesson,
    required this.onOpenReview,
    required this.onOpenModule,
  });

  final AppController controller;
  final ValueChanged<String> onOpenLesson;
  final VoidCallback onOpenReview;
  final ValueChanged<int> onOpenModule;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dash = controller.dashboard;
    final width = MediaQuery.sizeOf(context).width;
    final isWide = width >= 880;

    return SingleChildScrollView(
      padding: EdgeInsets.all(isWide ? 24 : 16),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1120),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header + Offline badge + Streak pill
              Wrap(
                spacing: 12,
                runSpacing: 12,
                alignment: WrapAlignment.spaceBetween,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'ML Mastery Studio',
                        style: theme.textTheme.headlineSmall?.copyWith(
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.4,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '100% Offline Adaptive Machine Learning Trainer • 13 Modules • ${dash.totalLessons} Lessons',
                        style: theme.textTheme.bodySmall,
                      ),
                    ],
                  ),
                  Wrap(
                    spacing: 10,
                    runSpacing: 8,
                    children: [
                      _StatPill(
                        icon: Icons.local_fire_department_rounded,
                        color: AppTheme.accentAmber,
                        label: '${dash.studyStreakDays}d Streak',
                      ),
                      _StatPill(
                        icon: Icons.auto_graph_rounded,
                        color: AppTheme.masteryColor(dash.overallMastery),
                        label: '${dash.overallMastery.round()}% Overall',
                      ),
                      _StatPill(
                        icon: Icons.offline_bolt_rounded,
                        color: AppTheme.accentEmerald,
                        label: 'Offline Ready',
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 20),

              // 3 Smart Recommendation Cards: Next Best Lesson, Due for Review, Weakest Topic Drill
              LayoutBuilder(
                builder: (context, constraints) {
                  final cols = constraints.maxWidth >= 820 ? 3 : 1;
                  final cards = [
                    _ActionCard(
                      badge: 'NEXT BEST LESSON',
                      badgeColor: AppTheme.accentIndigo,
                      icon: Icons.play_circle_fill_rounded,
                      title: dash.nextBestLesson?.title ?? 'All Lessons Mastered!',
                      subtitle: dash.nextBestLesson != null
                          ? 'Module ${dash.nextBestLesson!.moduleNumber}: ${dash.nextBestLesson!.moduleTitle}\n${dash.nextBestLesson!.reason}'
                          : 'You have mastered all lessons across the curriculum.',
                      buttonLabel: 'Study Now',
                      onPressed: dash.nextBestLesson != null
                          ? () => onOpenLesson(dash.nextBestLesson!.slug)
                          : null,
                    ),
                    _ActionCard(
                      badge: 'DUE FOR REVIEW (SM-2)',
                      badgeColor: AppTheme.accentCyan,
                      icon: Icons.schedule_rounded,
                      title: dash.dueCards.isEmpty
                          ? 'Review Queue Clear'
                          : '${dash.dueCards.length} Cards Due Now',
                      subtitle: dash.dueCards.isEmpty
                          ? 'Study a lesson or complete a quiz to schedule spaced repetition flashcards & formulas.'
                          : 'Spaced repetition intervals are ready. Review now before forgetting decay accelerates.',
                      buttonLabel: dash.dueCards.isEmpty
                          ? 'Open Review Deck'
                          : 'Start Review (${dash.dueCards.length})',
                      onPressed: onOpenReview,
                    ),
                    _ActionCard(
                      badge: 'WEAKEST TOPIC DRILL',
                      badgeColor: AppTheme.accentRose,
                      icon: Icons.track_changes_rounded,
                      title: dash.weakestTopicDrill?.title ?? 'Start Diagnostic',
                      subtitle: dash.weakestTopicDrill != null
                          ? 'Mastery: ${dash.weakestTopicDrill!.masteryScore.round()}% • ${dash.weakestTopicDrill!.reason}'
                          : 'Complete your first quiz to identify weak concepts.',
                      buttonLabel: 'Drill Topic',
                      onPressed: dash.weakestTopicDrill != null
                          ? () => onOpenLesson(dash.weakestTopicDrill!.slug)
                          : null,
                    ),
                  ];

                  if (cols == 3) {
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (var i = 0; i < cards.length; i++) ...[
                          Expanded(child: cards[i]),
                          if (i < cards.length - 1) const SizedBox(width: 14),
                        ],
                      ],
                    );
                  }
                  return Column(
                    children: [
                      for (var i = 0; i < cards.length; i++) ...[
                        cards[i],
                        if (i < cards.length - 1) const SizedBox(height: 12),
                      ],
                    ],
                  );
                },
              ),
              const SizedBox(height: 24),

              // 13-Module Mastery Heatmap
              Row(
                children: [
                  Icon(Icons.grid_view_rounded,
                      size: 20, color: theme.colorScheme.secondary),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      '13-Module Mastery Heatmap',
                      style: theme.textTheme.titleMedium
                          ?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                  Text(
                    '${dash.completedLessons}/${dash.totalLessons} mastered',
                    style: theme.textTheme.bodySmall,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _ModuleHeatmapGrid(
                entries: dash.moduleHeatmap,
                onTapModule: onOpenModule,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatPill extends StatelessWidget {
  const _StatPill({
    required this.icon,
    required this.color,
    required this.label,
  });

  final IconData icon;
  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: color),
          const SizedBox(width: 6),
          Text(
            label,
            style: TextStyle(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class _ActionCard extends StatelessWidget {
  const _ActionCard({
    required this.badge,
    required this.badgeColor,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.buttonLabel,
    required this.onPressed,
  });

  final String badge;
  final Color badgeColor;
  final IconData icon;
  final String title;
  final String subtitle;
  final String buttonLabel;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(icon, size: 18, color: badgeColor),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    badge,
                    style: TextStyle(
                      fontSize: 11,
                      letterSpacing: 0.8,
                      fontWeight: FontWeight.w800,
                      color: badgeColor,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              title,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.titleMedium
                  ?.copyWith(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            Text(
              subtitle,
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.bodySmall?.copyWith(height: 1.45),
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: FilledButton.tonal(
                onPressed: onPressed,
                style: FilledButton.styleFrom(
                  backgroundColor: badgeColor.withValues(alpha: 0.16),
                  foregroundColor: badgeColor,
                  padding: const EdgeInsets.symmetric(vertical: 12),
                ),
                child: Text(
                  buttonLabel,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ModuleHeatmapGrid extends StatelessWidget {
  const _ModuleHeatmapGrid({
    required this.entries,
    required this.onTapModule,
  });

  final List<ModuleHeatmapEntry> entries;
  final ValueChanged<int> onTapModule;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final width = constraints.maxWidth;
        final crossAxisCount = width >= 960
            ? 4
            : width >= 620
                ? 3
                : width >= 380
                    ? 2
                    : 1;
        return GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: entries.length,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: crossAxisCount,
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            mainAxisExtent: 132,
          ),
          itemBuilder: (context, idx) {
            final e = entries[idx];
            final col = AppTheme.masteryColor(e.masteryScore);
            final intensity = (e.masteryScore / 100.0).clamp(0.06, 0.30);

            return InkWell(
              borderRadius: BorderRadius.circular(14),
              onTap: () => onTapModule(e.moduleNumber),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: col.withValues(alpha: intensity * 0.55),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: col.withValues(alpha: e.masteryScore > 0 ? 0.55 : 0.25),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'MODULE ${e.moduleNumber.toString().padLeft(2, '0')}',
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.7,
                            color: col,
                          ),
                        ),
                        if (e.dueCount > 0)
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: AppTheme.accentAmber.withValues(alpha: 0.2),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              '${e.dueCount} due',
                              style: const TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                color: AppTheme.accentAmber,
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Expanded(
                      child: Text(
                        e.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w700,
                          height: 1.25,
                        ),
                      ),
                    ),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: (e.masteryScore / 100.0).clamp(0.0, 1.0),
                        minHeight: 6,
                        backgroundColor:
                            theme.colorScheme.onSurface.withValues(alpha: 0.1),
                        valueColor: AlwaysStoppedAnimation(col),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          '${e.lessonCount} lessons',
                          style: theme.textTheme.bodySmall?.copyWith(fontSize: 11),
                        ),
                        Text(
                          '${e.masteryScore.round()}%',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                            color: col,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }
}
