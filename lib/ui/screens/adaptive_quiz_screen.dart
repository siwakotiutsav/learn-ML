import 'package:material_ui/material_ui.dart';

import '../../engine/adaptive_quiz_engine.dart';
import '../../models/lesson.dart';
import '../../models/user_progress.dart';
import '../../state/app_controller.dart';
import '../theme.dart';
import '../widgets/code_block_viewer.dart';
import '../widgets/latex_view.dart';

/// Progressive adaptive quiz UI escalating Beginner -> Intermediate -> Expert
/// as mastery rises, dropping back with targeted mini-explanations on misses,
/// and feeding SM-2 confidence ratings directly into SQLite.
class AdaptiveQuizScreen extends StatefulWidget {
  const AdaptiveQuizScreen({
    super.key,
    required this.controller,
    required this.lesson,
  });

  final AppController controller;
  final Lesson lesson;

  @override
  State<AdaptiveQuizScreen> createState() => _AdaptiveQuizScreenState();
}

class _AdaptiveQuizScreenState extends State<AdaptiveQuizScreen> {
  late AdaptiveQuizState _quizState;
  QuizQuestion? _currentQuestion;
  int? _selectedIndex;
  bool _submitted = false;
  bool _recordedToDb = false;

  @override
  void initState() {
    super.initState();
    final initialMastery =
        widget.controller.masteryForLesson(widget.lesson.slug);
    _quizState = AdaptiveQuizEngine.startSession(initialMastery);
    _currentQuestion =
        AdaptiveQuizEngine.nextQuestion(widget.lesson.quiz, _quizState);
  }

  Future<void> _submitAnswer(int idx) async {
    if (_submitted || _currentQuestion == null) return;
    final q = _currentQuestion!;
    final isCorrect = idx == q.correctIndex;
    final nextState = AdaptiveQuizEngine.recordAnswer(
      state: _quizState,
      question: q,
      selectedIndex: idx,
    );

    setState(() {
      _selectedIndex = idx;
      _submitted = true;
      _quizState = nextState;
      _recordedToDb = false;
    });

    if (!isCorrect) {
      await widget.controller.recordQuizAttempt(
        lesson: widget.lesson,
        question: q,
        selectedIndex: idx,
        confidenceRating: ReviewRating.again,
      );
      if (mounted) setState(() => _recordedToDb = true);
    }
  }

  Future<void> _rateAndContinue(ReviewRating rating) async {
    final q = _currentQuestion;
    if (q != null && !_recordedToDb && _selectedIndex != null) {
      await widget.controller.recordQuizAttempt(
        lesson: widget.lesson,
        question: q,
        selectedIndex: _selectedIndex!,
        confidenceRating: rating,
      );
    }
    if (!mounted) return;
    setState(() {
      _currentQuestion =
          AdaptiveQuizEngine.nextQuestion(widget.lesson.quiz, _quizState);
      _selectedIndex = null;
      _submitted = false;
      _recordedToDb = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final mastery = widget.controller.masteryForLesson(widget.lesson.slug);

    return Scaffold(
      appBar: AppBar(
        title: Text('Adaptive Quiz • ${widget.lesson.title}'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: Center(
              child: Text(
                'Mastery ${mastery.round()}%',
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  color: AppTheme.masteryColor(mastery),
                ),
              ),
            ),
          ),
        ],
      ),
      body: _currentQuestion == null
          ? _buildSummary(theme, mastery)
          : _buildQuestionView(theme, _currentQuestion!),
    );
  }

  Widget _buildQuestionView(ThemeData theme, QuizQuestion q) {
    final total = widget.lesson.quiz.length;
    final currentNum = _quizState.totalAnswered + (_submitted ? 0 : 1);
    final isCorrect = _submitted && _selectedIndex == q.correctIndex;
    final diffColor = switch (q.difficulty) {
      QuestionDifficulty.beginner => AppTheme.accentEmerald,
      QuestionDifficulty.intermediate => AppTheme.accentAmber,
      QuestionDifficulty.expert => AppTheme.accentRose,
    };

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 780),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Progress + Adaptive Difficulty Pill
              Row(
                children: [
                  Text(
                    'Question $currentNum of $total',
                    style: theme.textTheme.labelLarge,
                  ),
                  const Spacer(),
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: diffColor.withValues(alpha: 0.16),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: diffColor.withValues(alpha: 0.5)),
                    ),
                    child: Text(
                      '${q.difficulty.label.toUpperCase()} • ${q.type.toUpperCase()}',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: diffColor,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              ClipRRect(
                borderRadius: BorderRadius.circular(4),
                child: LinearProgressIndicator(
                  value: total == 0 ? 0 : currentNum / total,
                  minHeight: 6,
                ),
              ),
              const SizedBox(height: 18),

              // Question Prompt
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        q.question,
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                          height: 1.45,
                        ),
                      ),
                      if (q.latex != null && q.latex!.trim().isNotEmpty) ...[
                        const SizedBox(height: 14),
                        LatexView(latex: q.latex!, fontSize: 16),
                      ],
                      if (q.codeSnippet != null &&
                          q.codeSnippet!.trim().isNotEmpty) ...[
                        const SizedBox(height: 14),
                        CodeBlockViewer(
                          title: 'Predict Output / Spot the Bug',
                          code: q.codeSnippet!,
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),

              // Options
              for (var i = 0; i < q.options.length; i++) ...[
                _OptionTile(
                  index: i,
                  text: q.options[i],
                  submitted: _submitted,
                  selected: _selectedIndex == i,
                  isCorrectOption: i == q.correctIndex,
                  onTap: () => _submitAnswer(i),
                ),
                const SizedBox(height: 10),
              ],

              // Step-by-step feedback & adaptive transition
              if (_submitted) ...[
                const SizedBox(height: 8),
                Card(
                  color: (isCorrect ? AppTheme.accentEmerald : AppTheme.accentRose)
                      .withValues(alpha: 0.1),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              isCorrect
                                  ? Icons.check_circle_rounded
                                  : Icons.cancel_rounded,
                              color: isCorrect
                                  ? AppTheme.accentEmerald
                                  : AppTheme.accentRose,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                isCorrect
                                    ? 'Correct! Step-by-Step Breakdown'
                                    : 'Not Quite — Targeted Mini-Explanation',
                                style: theme.textTheme.titleSmall?.copyWith(
                                  fontWeight: FontWeight.w800,
                                  color: isCorrect
                                      ? AppTheme.accentEmerald
                                      : AppTheme.accentRose,
                                ),
                              ),
                            ),
                          ],
                        ),
                        if (_quizState.lastDifficultyChange != null) ...[
                          const SizedBox(height: 6),
                          Text(
                            _quizState.lastDifficultyChange!,
                            style: theme.textTheme.labelMedium?.copyWith(
                              color: AppTheme.accentCyan,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                        const SizedBox(height: 10),
                        Text(
                          'Why the correct answer works: ${q.explanation}',
                          style: theme.textTheme.bodyMedium?.copyWith(height: 1.5),
                        ),
                        if (q.wrongOptionExplanations.isNotEmpty) ...[
                          const SizedBox(height: 12),
                          Text(
                            'Why the other options fail:',
                            style: theme.textTheme.labelLarge
                                ?.copyWith(fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 6),
                          for (final entry in q.wrongOptionExplanations.entries)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 4),
                              child: Text(
                                '• Option ${String.fromCharCode(65 + entry.key)}: ${entry.value}',
                                style: theme.textTheme.bodySmall
                                    ?.copyWith(height: 1.45),
                              ),
                            ),
                        ],
                        const SizedBox(height: 16),
                        if (isCorrect) ...[
                          Text(
                            'Rate recall difficulty to schedule SM-2 next review:',
                            style: theme.textTheme.labelMedium,
                          ),
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              for (final r in [
                                ReviewRating.hard,
                                ReviewRating.good,
                                ReviewRating.easy,
                              ])
                                FilledButton.tonal(
                                  onPressed: () => _rateAndContinue(r),
                                  child: Text('${r.label} → Next'),
                                ),
                            ],
                          ),
                        ] else ...[
                          FilledButton.icon(
                            onPressed: () => _rateAndContinue(ReviewRating.again),
                            icon: const Icon(Icons.arrow_forward_rounded),
                            label: const Text(
                              'Got It — Continue Adaptive Drill',
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSummary(ThemeData theme, double mastery) {
    final pct = _quizState.totalAnswered == 0
        ? 0
        : ((_quizState.correctCount / _quizState.totalAnswered) * 100).round();
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 480),
        child: Card(
          margin: const EdgeInsets.all(20),
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.emoji_events_rounded,
                  size: 54,
                  color: AppTheme.masteryColor(mastery),
                ),
                const SizedBox(height: 12),
                Text(
                  'Adaptive Session Complete!',
                  style: theme.textTheme.headlineSmall
                      ?.copyWith(fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 8),
                Text(
                  'Score: ${_quizState.correctCount}/${_quizState.totalAnswered} ($pct%)',
                  style: theme.textTheme.titleMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  'Updated Lesson Mastery: ${mastery.round()}% • All missed & answered questions scheduled in SM-2.',
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodySmall,
                ),
                const SizedBox(height: 20),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    OutlinedButton(
                      onPressed: () {
                        setState(() {
                          _quizState = AdaptiveQuizEngine.startSession(mastery);
                          _currentQuestion = AdaptiveQuizEngine.nextQuestion(
                            widget.lesson.quiz,
                            _quizState,
                          );
                          _selectedIndex = null;
                          _submitted = false;
                        });
                      },
                      child: const Text('Retake Quiz'),
                    ),
                    const SizedBox(width: 12),
                    FilledButton(
                      onPressed: () => Navigator.of(context).pop(),
                      child: const Text('Back to Lesson'),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _OptionTile extends StatelessWidget {
  const _OptionTile({
    required this.index,
    required this.text,
    required this.submitted,
    required this.selected,
    required this.isCorrectOption,
    required this.onTap,
  });

  final int index;
  final String text;
  final bool submitted;
  final bool selected;
  final bool isCorrectOption;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    Color borderCol = theme.dividerColor;
    Color? fillCol;

    if (submitted) {
      if (isCorrectOption) {
        borderCol = AppTheme.accentEmerald;
        fillCol = AppTheme.accentEmerald.withValues(alpha: 0.14);
      } else if (selected && !isCorrectOption) {
        borderCol = AppTheme.accentRose;
        fillCol = AppTheme.accentRose.withValues(alpha: 0.14);
      }
    }

    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: submitted ? null : onTap,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: fillCol ?? theme.cardTheme.color,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: borderCol, width: submitted && (selected || isCorrectOption) ? 1.8 : 1),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CircleAvatar(
              radius: 13,
              backgroundColor: borderCol.withValues(alpha: 0.22),
              child: Text(
                String.fromCharCode(65 + index),
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: submitted && (selected || isCorrectOption)
                      ? borderCol
                      : theme.colorScheme.onSurface,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                text,
                style: theme.textTheme.bodyMedium?.copyWith(height: 1.45),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
