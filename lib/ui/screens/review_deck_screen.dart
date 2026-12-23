import 'package:material_ui/material_ui.dart';

import '../../engine/sm2_scheduler.dart';
import '../../models/user_progress.dart';
import '../../state/app_controller.dart';
import '../theme.dart';
import '../widgets/latex_view.dart';

/// Spaced Repetition (SM-2) review queue for flashcards, formulas, and missed
/// quiz questions. Supports Again / Hard / Good / Easy ratings with live
/// interval previews.
class ReviewDeckScreen extends StatefulWidget {
  const ReviewDeckScreen({
    super.key,
    required this.controller,
    required this.onOpenLesson,
  });

  final AppController controller;
  final ValueChanged<String> onOpenLesson;

  @override
  State<ReviewDeckScreen> createState() => _ReviewDeckScreenState();
}

class _ReviewDeckScreenState extends State<ReviewDeckScreen> {
  final List<Sm2Card> _requeued = [];
  bool _revealed = false;
  int _reviewedThisSession = 0;

  Sm2Card? _currentCard() {
    if (_requeued.isNotEmpty) return _requeued.first;
    final due = widget.controller.dueCardsNow();
    return due.isEmpty ? null : due.first;
  }

  Future<void> _applyRating(Sm2Card card, ReviewRating rating) async {
    if (rating == ReviewRating.again) {
      widget.controller.sound.playWrong();
    } else {
      widget.controller.sound.playCorrect();
    }
    final wasRequeued = _requeued.isNotEmpty && _requeued.first.cardId == card.cardId;
    if (wasRequeued) {
      _requeued.removeAt(0);
    }
    final updated = await widget.controller.reviewCard(card, rating);
    if (rating == ReviewRating.again) {
      _requeued.add(updated);
    }
    if (mounted) {
      setState(() {
        _revealed = false;
        _reviewedThisSession++;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dueNow = widget.controller.dueCardsNow();
    final totalScheduled = widget.controller.allCards.length;
    final current = _currentCard();

    if (current == null) {
      return Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 500),
          child: Card(
            margin: const EdgeInsets.all(20),
            child: Padding(
              padding: const EdgeInsets.all(26),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.verified_rounded,
                    size: 56,
                    color: AppTheme.accentEmerald,
                  ),
                  const SizedBox(height: 14),
                  Text(
                    totalScheduled == 0
                        ? 'Your SM-2 Deck Is Empty'
                        : 'All Caught Up for Now!',
                    style: theme.textTheme.headlineSmall
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    totalScheduled == 0
                        ? 'Open any lesson and tap "Mark Studied" or take an Adaptive Quiz to automatically enroll its key concepts, formulas, and questions into SM-2 spaced repetition.'
                        : 'Reviewed $_reviewedThisSession cards this session. $totalScheduled cards are scheduled in SQLite for future optimal recall intervals.',
                    textAlign: TextAlign.center,
                    style: theme.textTheme.bodyMedium?.copyWith(height: 1.5),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    final remainingCount = dueNow.length + _requeued.length;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 740),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Icon(Icons.psychology_alt_rounded,
                      color: theme.colorScheme.secondary),
                  const SizedBox(width: 8),
                  Text(
                    'SM-2 Spaced Repetition',
                    style: theme.textTheme.titleLarge
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                  const Spacer(),
                  Chip(
                    label: Text('$remainingCount due • $_reviewedThisSession done'),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Card Front / Back
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(22),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: theme.colorScheme.primary
                                  .withValues(alpha: 0.16),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Text(
                              current.cardType.toUpperCase(),
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                color: theme.colorScheme.primary,
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Text(
                            'EF ${current.easeFactor.toStringAsFixed(2)} • Rep ${current.repetitions}',
                            style: theme.textTheme.bodySmall,
                          ),
                          const Spacer(),
                          TextButton(
                            onPressed: () =>
                                widget.onOpenLesson(current.lessonSlug),
                            child: const Text('Open Lesson'),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),
                      Text(
                        current.prompt,
                        style: theme.textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.w700,
                          height: 1.4,
                        ),
                      ),
                      if (_revealed) ...[
                        const SizedBox(height: 20),
                        const Divider(),
                        const SizedBox(height: 16),
                        if (current.latex != null &&
                            current.latex!.trim().isNotEmpty) ...[
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(14),
                            margin: const EdgeInsets.only(bottom: 14),
                            decoration: BoxDecoration(
                              color: theme.colorScheme.secondary
                                  .withValues(alpha: 0.08),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: LatexView(latex: current.latex!, fontSize: 17),
                          ),
                        ],
                        Text(
                          current.answer,
                          style: theme.textTheme.bodyLarge
                              ?.copyWith(height: 1.55),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),

              if (!_revealed)
                FilledButton.icon(
                  onPressed: () {
                    widget.controller.sound.playTap();
                    setState(() => _revealed = true);
                  },
                  style: FilledButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                  ),
                  icon: const Icon(Icons.visibility_outlined),
                  label: const Text('Show Answer & Formula'),
                )
              else
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'How well did you recall this?',
                      textAlign: TextAlign.center,
                      style: theme.textTheme.labelLarge,
                    ),
                    const SizedBox(height: 12),
                    LayoutBuilder(
                      builder: (ctx, c) {
                        final buttons = [
                          (ReviewRating.again, AppTheme.accentRose),
                          (ReviewRating.hard, AppTheme.accentAmber),
                          (ReviewRating.good, AppTheme.accentCyan),
                          (ReviewRating.easy, AppTheme.accentEmerald),
                        ];
                        return Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          alignment: WrapAlignment.center,
                          children: [
                            for (final (rating, col) in buttons)
                              SizedBox(
                                width: c.maxWidth >= 560 ? 155 : (c.maxWidth - 10) / 2,
                                child: FilledButton.tonal(
                                  onPressed: () => _applyRating(current, rating),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: col.withValues(alpha: 0.16),
                                    foregroundColor: col,
                                    padding: const EdgeInsets.symmetric(
                                      vertical: 14,
                                      horizontal: 10,
                                    ),
                                  ),
                                  child: Column(
                                    children: [
                                      Text(
                                        rating.label,
                                        style: const TextStyle(
                                          fontWeight: FontWeight.w800,
                                          fontSize: 14,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        Sm2Scheduler.previewIntervalLabel(
                                          current,
                                          rating,
                                        ),
                                        style: const TextStyle(fontSize: 11),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                          ],
                        );
                      },
                    ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }
}
