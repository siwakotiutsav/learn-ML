import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../engine/exercise_generator.dart';
import '../../models/lesson.dart';
import '../../state/app_controller.dart';
import '../theme.dart';
import '../widgets/code_block_viewer.dart';
import '../widgets/latex_view.dart';
import '../widgets/lesson_celebration_view.dart';
import '../widgets/ml_mascot.dart';
import '../widgets/tactile_button.dart';

/// True Duolingo-style "Teach Inside the Quiz" interleaved lesson runner:
///   Micro-Teach 1 (1 concept, plain English + MLMascot) -> Quick Check 1
///   Micro-Teach 2 (Core formula + LaTeX)                -> Quick Check 2
///   Micro-Teach 3 (Tiny Python snippet)                 -> Quick Check 3
///   Final Mini-Quiz (3-4 mixed questions tying the lesson together)
///
/// Includes a "Skip Teach Cards" toggle for already-known lessons, a "Cheat
/// Sheet" book icon in the top bar to peek back without losing progress,
/// gleaming progress bar, shake on mistake, sliding green/red drawer, sounds,
/// haptics, and Confetti Celebration!
class GamifiedLessonScreen extends StatefulWidget {
  const GamifiedLessonScreen({
    super.key,
    required this.controller,
    required this.lesson,
    required this.onOpenGuidebook,
  });

  final AppController controller;
  final Lesson lesson;
  final VoidCallback onOpenGuidebook;

  @override
  State<GamifiedLessonScreen> createState() => _GamifiedLessonScreenState();
}

class _GamifiedLessonScreenState extends State<GamifiedLessonScreen>
    with SingleTickerProviderStateMixin {
  late List<LearnCard> _allTeachCards;
  late List<LessonStep> _steps;

  int _stepIndex = 0;
  bool _skipTeachCards = false;

  int _practiceTotal = 0;
  int _correctCount = 0;
  int _combo = 0;
  int _xpEarned = 0;
  bool _completed = false;

  // Per-exercise state
  bool _checked = false;
  bool _lastWasCorrect = false;
  String _feedbackText = '';

  int? _selectedOptionIdx;
  bool? _selectedTrueFalse;
  final List<int> _chosenTokenIndices = [];

  List<String> _shuffledRight = [];
  int? _selectedLeftIdx;
  final Set<int> _matchedLeftIndices = {};
  final Set<String> _matchedRightValues = {};
  int _matchMistakes = 0;

  late AnimationController _shakeCtrl;

  @override
  void initState() {
    super.initState();
    _allTeachCards = ExerciseGenerator.buildLearnCards(widget.lesson);
    _steps = ExerciseGenerator.buildInterleavedSteps(widget.lesson);
    _practiceTotal =
        _steps.where((s) => s.kind == LessonStepKind.practice).length;
    _shakeCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 420),
    );
    _prepareCurrentStep();
  }

  @override
  void dispose() {
    _shakeCtrl.dispose();
    super.dispose();
  }

  LessonStep get _currentStep => _steps[_stepIndex];

  void _prepareCurrentStep() {
    _checked = false;
    _lastWasCorrect = false;
    _feedbackText = '';
    _selectedOptionIdx = null;
    _selectedTrueFalse = null;
    _chosenTokenIndices.clear();
    _selectedLeftIdx = null;
    _matchedLeftIndices.clear();
    _matchedRightValues.clear();
    _matchMistakes = 0;

    if (_stepIndex < _steps.length &&
        _steps[_stepIndex].kind == LessonStepKind.practice) {
      final ex = _steps[_stepIndex].exercise!;
      if (ex.type == ExerciseType.matchPairs) {
        _shuffledRight = ex.pairs.map((p) => p.right).toList()
          ..shuffle(math.Random(ex.id.hashCode));
      }
    }
  }

  void _toggleSkipTeachCards() {
    widget.controller.sound.playTap();
    setState(() {
      _skipTeachCards = !_skipTeachCards;
      if (_skipTeachCards &&
          _stepIndex < _steps.length &&
          _steps[_stepIndex].kind == LessonStepKind.teach) {
        _advanceToNextAllowedIndex(fromIndex: _stepIndex + 1);
      }
    });
  }

  void _advanceToNextAllowedIndex({required int fromIndex}) {
    var next = fromIndex;
    while (next < _steps.length &&
        _skipTeachCards &&
        _steps[next].kind == LessonStepKind.teach) {
      next++;
    }
    if (next < _steps.length) {
      _stepIndex = next;
      _prepareCurrentStep();
    } else {
      _finishLesson();
    }
  }

  void _advanceFromTeachCard() {
    widget.controller.sound.playTap();
    setState(() {
      _advanceToNextAllowedIndex(fromIndex: _stepIndex + 1);
    });
  }

  /// Opens the "Cheat Sheet" bottom sheet so the learner can peek back at all
  /// bite-sized concept cards anytime during a quiz without losing progress.
  void _showCheatSheet() {
    widget.controller.sound.playTap();
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Theme.of(context).cardTheme.color,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        final theme = Theme.of(ctx);
        return DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.72,
          maxChildSize: 0.92,
          minChildSize: 0.45,
          builder: (_, scrollCtrl) => Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 0, 14, 10),
                child: Row(
                  children: [
                    Icon(Icons.menu_book_rounded,
                        color: theme.colorScheme.secondary),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Lesson Cheat Sheet',
                            style: theme.textTheme.titleMedium
                                ?.copyWith(fontWeight: FontWeight.w900),
                          ),
                          Text(
                            '${widget.lesson.title} • Quiz progress preserved',
                            style: theme.textTheme.bodySmall,
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      tooltip: 'Close Cheat Sheet',
                      onPressed: () => Navigator.of(ctx).pop(),
                      icon: const Icon(Icons.close_rounded),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: ListView.separated(
                  controller: scrollCtrl,
                  padding: const EdgeInsets.all(16),
                  itemCount: _allTeachCards.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 12),
                  itemBuilder: (_, idx) =>
                      _MicroTeachCardView(card: _allTeachCards[idx], compact: true),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  bool get _canSubmitCurrent {
    if (_checked || _currentStep.kind != LessonStepKind.practice) return false;
    final ex = _currentStep.exercise!;
    switch (ex.type) {
      case ExerciseType.multipleChoice:
      case ExerciseType.fillInBlank:
        return _selectedOptionIdx != null;
      case ExerciseType.trueFalse:
        return _selectedTrueFalse != null;
      case ExerciseType.tapToBuild:
        return _chosenTokenIndices.length == ex.targetTokens.length;
      case ExerciseType.matchPairs:
        return _matchedLeftIndices.length == ex.pairs.length;
    }
  }

  Future<void> _handleMatchRightTap(String rightText) async {
    if (_checked ||
        _selectedLeftIdx == null ||
        _matchedRightValues.contains(rightText)) {
      return;
    }
    final ex = _currentStep.exercise!;
    final leftIdx = _selectedLeftIdx!;
    final expectedRight = ex.pairs[leftIdx].right;

    if (rightText == expectedRight) {
      widget.controller.sound.playCorrect();
      setState(() {
        _matchedLeftIndices.add(leftIdx);
        _matchedRightValues.add(rightText);
        _selectedLeftIdx = null;
      });
      if (_matchedLeftIndices.length == ex.pairs.length) {
        await _finalizeExercise(
          isCorrect: _matchMistakes <= 1,
          feedback: _matchMistakes == 0
              ? 'Clean sweep! ${ex.explanation}'
              : 'All paired up! ${ex.explanation}',
        );
      }
    } else {
      _matchMistakes++;
      widget.controller.sound.playWrong();
      _shakeCtrl.forward(from: 0);
      setState(() => _selectedLeftIdx = null);
    }
  }

  Future<void> _checkCurrentExercise() async {
    if (!_canSubmitCurrent) return;
    final ex = _currentStep.exercise!;
    bool isCorrect = false;
    String feedback = ex.explanation;

    switch (ex.type) {
      case ExerciseType.multipleChoice:
      case ExerciseType.fillInBlank:
        isCorrect = _selectedOptionIdx == ex.correctIndex;
        if (!isCorrect) {
          final specific = ex.wrongOptionExplanations[_selectedOptionIdx];
          feedback = specific != null
              ? '$specific — ${ex.explanation}'
              : (ex.wrongHint ?? ex.explanation);
        }
        break;
      case ExerciseType.trueFalse:
        isCorrect = _selectedTrueFalse == ex.expectedTrue;
        feedback = isCorrect ? ex.explanation : (ex.wrongHint ?? ex.explanation);
        break;
      case ExerciseType.tapToBuild:
        final assembled =
            _chosenTokenIndices.map((i) => ex.shuffledTokens[i]).toList();
        isCorrect = assembled.length == ex.targetTokens.length &&
            List.generate(
              assembled.length,
              (i) => assembled[i] == ex.targetTokens[i],
            ).every((v) => v);
        feedback = isCorrect ? ex.explanation : (ex.wrongHint ?? ex.explanation);
        break;
      case ExerciseType.matchPairs:
        isCorrect = _matchMistakes <= 1;
        break;
    }

    await _finalizeExercise(isCorrect: isCorrect, feedback: feedback);
  }

  Future<void> _finalizeExercise({
    required bool isCorrect,
    required String feedback,
  }) async {
    final ex = _currentStep.exercise!;
    int gainedXp = 0;

    if (isCorrect) {
      _correctCount++;
      _combo++;
      gainedXp = 10 + (_combo >= 3 ? 5 : 0);
      _xpEarned += gainedXp;
      widget.controller.sound.playCorrect();
    } else {
      _combo = 0;
      widget.controller.sound.playWrong();
      _shakeCtrl.forward(from: 0);
    }

    setState(() {
      _checked = true;
      _lastWasCorrect = isCorrect;
      _feedbackText = feedback;
    });

    await widget.controller.recordExerciseOutcome(
      lesson: widget.lesson,
      exerciseId: ex.id,
      difficulty: ex.difficulty.name,
      prompt: ex.prompt,
      correctAnswerSummary: ex.correctSummary,
      latex: ex.latex,
      isCorrect: isCorrect,
      selectedIndex: _selectedOptionIdx ?? 0,
      xpEarned: gainedXp,
    );
  }

  Future<void> _finishLesson() async {
    final acc = _practiceTotal == 0
        ? 100
        : ((_correctCount / _practiceTotal) * 100).round();
    final completionBonus = 25 + (acc >= 85 ? 15 : 0);
    _xpEarned += completionBonus;
    await widget.controller
        .markLessonStudied(widget.lesson, bonusXp: completionBonus);
    widget.controller.sound.playCelebrate();
    if (mounted) {
      setState(() => _completed = true);
    }
  }

  Future<void> _nextAfterPractice() async {
    widget.controller.sound.playTap();
    var next = _stepIndex + 1;
    while (next < _steps.length &&
        _skipTeachCards &&
        _steps[next].kind == LessonStepKind.teach) {
      next++;
    }
    if (next < _steps.length) {
      setState(() {
        _stepIndex = next;
        _prepareCurrentStep();
      });
    } else {
      await _finishLesson();
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (_completed) {
      final acc = _practiceTotal == 0
          ? 100
          : ((_correctCount / _practiceTotal) * 100).round();
      return Scaffold(
        body: SafeArea(
          child: LessonCelebrationView(
            lessonTitle: widget.lesson.title,
            xpEarned: _xpEarned,
            accuracyPercent: acc,
            streakDays: widget.controller.dashboard.studyStreakDays,
            updatedMastery:
                widget.controller.masteryForLesson(widget.lesson.slug),
            onContinue: () => Navigator.of(context).pop(),
            onOpenGuidebook: () {
              Navigator.of(context).pop();
              widget.onOpenGuidebook();
            },
          ),
        ),
      );
    }

    final step = _currentStep;
    final isTeach = step.kind == LessonStepKind.teach;
    final progress = (_stepIndex + (_checked ? 1 : 0.4)) / _steps.length;
    final soundOn = widget.controller.soundEnabled;

    return Scaffold(
      body: SafeArea(
        child: Stack(
          children: [
            Column(
              children: [
                // Unified Top Bar: Close + Gleaming Progress + Skip Teach Toggle + Cheat Sheet + Mute
                Padding(
                  padding: const EdgeInsets.fromLTRB(8, 10, 8, 6),
                  child: Row(
                    children: [
                      IconButton(
                        tooltip: 'Exit lesson',
                        visualDensity: VisualDensity.compact,
                        onPressed: () => Navigator.of(context).pop(),
                        icon: const Icon(Icons.close_rounded, size: 24),
                      ),
                      const SizedBox(width: 2),
                      Expanded(
                        child: _GleamingProgressBar(
                          progress: progress,
                          colors: isTeach
                              ? const [Color(0xFF6366F1), Color(0xFF38BDF8)]
                              : const [Color(0xFF10B981), Color(0xFF58CC02)],
                        ),
                      ),
                      const SizedBox(width: 6),
                      if (!isTeach && _combo >= 2)
                        Container(
                          margin: const EdgeInsets.only(right: 4),
                          padding: const EdgeInsets.symmetric(
                              horizontal: 7, vertical: 3),
                          decoration: BoxDecoration(
                            color: AppTheme.accentAmber.withValues(alpha: 0.18),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            '${_combo}x',
                            style: const TextStyle(
                              fontWeight: FontWeight.w900,
                              fontSize: 12,
                              color: AppTheme.accentAmber,
                            ),
                          ),
                        ),
                      // Skip Teach Cards toggle
                      Tooltip(
                        message: _skipTeachCards
                            ? 'Teach cards skipped (tap to show)'
                            : 'Skip Teach Cards (already know this topic)',
                        child: TextButton(
                          onPressed: _toggleSkipTeachCards,
                          style: TextButton.styleFrom(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 8, vertical: 5),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            backgroundColor: _skipTeachCards
                                ? theme.colorScheme.secondary
                                    .withValues(alpha: 0.18)
                                : null,
                          ),
                          child: Text(
                            _skipTeachCards ? 'Teach: Off' : 'Skip Teach',
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w800,
                              color: _skipTeachCards
                                  ? theme.colorScheme.secondary
                                  : theme.colorScheme.onSurface
                                      .withValues(alpha: 0.72),
                            ),
                          ),
                        ),
                      ),
                      // Cheat Sheet book icon button (peek anytime without losing progress)
                      IconButton(
                        tooltip: 'Cheat Sheet',
                        visualDensity: VisualDensity.compact,
                        onPressed: _showCheatSheet,
                        icon: Icon(
                          Icons.menu_book_rounded,
                          size: 21,
                          color: theme.colorScheme.secondary,
                        ),
                      ),
                      IconButton(
                        tooltip: soundOn ? 'Mute sounds' : 'Unmute sounds',
                        visualDensity: VisualDensity.compact,
                        onPressed: () {
                          widget.controller.toggleSound();
                          setState(() {});
                        },
                        icon: Icon(
                          soundOn
                              ? Icons.volume_up_rounded
                              : Icons.volume_off_rounded,
                          size: 20,
                        ),
                      ),
                    ],
                  ),
                ),

                // Animated Interleaved Body (Micro-Teach OR Practice Check / Final Mini-Quiz)
                Expanded(
                  child: AnimatedBuilder(
                    animation: _shakeCtrl,
                    builder: (_, child) {
                      final dx = math.sin(_shakeCtrl.value * math.pi * 6) *
                          10.0 *
                          (1.0 - _shakeCtrl.value);
                      return Transform.translate(
                        offset: Offset(dx, 0),
                        child: child,
                      );
                    },
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 260),
                      transitionBuilder: (child, anim) => SlideTransition(
                        position: Tween<Offset>(
                          begin: const Offset(0.12, 0),
                          end: Offset.zero,
                        ).animate(CurvedAnimation(
                          parent: anim,
                          curve: Curves.easeOutCubic,
                        )),
                        child: FadeTransition(opacity: anim, child: child),
                      ),
                      child: SingleChildScrollView(
                        key: ValueKey('step_$_stepIndex'),
                        padding: const EdgeInsets.fromLTRB(20, 8, 20, 175),
                        child: Center(
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 700),
                            child: isTeach
                                ? _buildMicroTeachStep(theme, step)
                                : _buildPracticeStep(theme, step),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),

            // Bottom Primary CTA (for Micro-Teach OR unchecked Practice)
            if (isTeach)
              Positioned(
                left: 0,
                right: 0,
                bottom: 0,
                child: Container(
                  padding: const EdgeInsets.fromLTRB(20, 12, 20, 18),
                  decoration: BoxDecoration(
                    color: theme.scaffoldBackgroundColor,
                    border: Border(top: BorderSide(color: theme.dividerColor)),
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 700),
                      child: TactileButton(
                        expand: true,
                        color: const Color(0xFF0EA5E9),
                        onPressed: _advanceFromTeachCard,
                        child: const Text('GOT IT — TRY IT NOW →'),
                      ),
                    ),
                  ),
                ),
              )
            else if (!_checked && step.exercise!.type != ExerciseType.matchPairs)
              Positioned(
                left: 0,
                right: 0,
                bottom: 0,
                child: Container(
                  padding: const EdgeInsets.fromLTRB(20, 12, 20, 18),
                  decoration: BoxDecoration(
                    color: theme.scaffoldBackgroundColor,
                    border: Border(top: BorderSide(color: theme.dividerColor)),
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 700),
                      child: TactileButton(
                        expand: true,
                        color: const Color(0xFF10B981),
                        onPressed:
                            _canSubmitCurrent ? _checkCurrentExercise : null,
                        child: const Text('CHECK ANSWER'),
                      ),
                    ),
                  ),
                ),
              ),

            // Sliding Green / Red Bottom Feedback Drawer (Practice steps)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: AnimatedSlide(
                duration: const Duration(milliseconds: 240),
                curve: Curves.easeOutCubic,
                offset: _checked ? Offset.zero : const Offset(0, 1.2),
                child: IgnorePointer(
                  ignoring: !_checked,
                  child: Container(
                    padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
                    decoration: BoxDecoration(
                      color: _lastWasCorrect
                          ? (theme.brightness == Brightness.dark
                              ? const Color(0xFF0D2E22)
                              : const Color(0xFFD1FAE5))
                          : (theme.brightness == Brightness.dark
                              ? const Color(0xFF33141E)
                              : const Color(0xFFFFE4E6)),
                      border: Border(
                        top: BorderSide(
                          color: _lastWasCorrect
                              ? AppTheme.accentEmerald
                              : AppTheme.accentRose,
                          width: 2.5,
                        ),
                      ),
                    ),
                    child: Center(
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 700),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                Icon(
                                  _lastWasCorrect
                                      ? Icons.check_circle_rounded
                                      : Icons.cancel_rounded,
                                  color: _lastWasCorrect
                                      ? AppTheme.accentEmerald
                                      : AppTheme.accentRose,
                                  size: 26,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    _lastWasCorrect
                                        ? (_combo >= 3
                                            ? 'On fire! ${_combo}x Streak (+15 XP)'
                                            : 'Nice! (+10 XP)')
                                        : 'Good try — here is the trick:',
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      fontSize: 17,
                                      fontWeight: FontWeight.w900,
                                      color: _lastWasCorrect
                                          ? AppTheme.accentEmerald
                                          : AppTheme.accentRose,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              _feedbackText,
                              style: theme.textTheme.bodyMedium
                                  ?.copyWith(height: 1.45),
                            ),
                            const SizedBox(height: 14),
                            TactileButton(
                              expand: true,
                              color: _lastWasCorrect
                                  ? AppTheme.accentEmerald
                                  : AppTheme.accentRose,
                              onPressed: _nextAfterPractice,
                              child: const Text('CONTINUE'),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMicroTeachStep(ThemeData theme, LessonStep step) {
    final card = step.teachCard!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Flexible(
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 11, vertical: 4),
                decoration: BoxDecoration(
                  color: const Color(0xFF38BDF8).withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  'MICRO-TEACH  •  ${step.stageLabel}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.6,
                    color: Color(0xFF38BDF8),
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        // Friendly Mascot speech intro
        Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            const MLMascot(mood: MascotMood.idle, size: 64),
            const SizedBox(width: 12),
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(13),
                decoration: BoxDecoration(
                  color: theme.cardTheme.color,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: const Color(0xFF38BDF8).withValues(alpha: 0.45),
                    width: 1.5,
                  ),
                ),
                child: Text(
                  _friendlyMascotLine(card.kind),
                  style: theme.textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                    height: 1.35,
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        _MicroTeachCardView(card: card),
      ],
    );
  }

  String _friendlyMascotLine(LearnCardKind kind) {
    return switch (kind) {
      LearnCardKind.intuition =>
        "New concept! Let's unpack ${widget.lesson.title} in plain English before we try a quick check.",
      LearnCardKind.formula =>
        'Here is the core math behind it — focus on what each piece means, then we will match it!',
      LearnCardKind.code =>
        "Here's how it looks in real Python. Spot the key function — you'll use it next!",
      LearnCardKind.keyIdeas =>
        'Keep these quick instincts in mind as we build your ML fluency.',
      LearnCardKind.proTips =>
        'Two quick pro-tips before you wrap up with the Final Mini-Quiz!',
    };
  }

  Widget _buildPracticeStep(ThemeData theme, LessonStep step) {
    final ex = step.exercise!;
    final badgeColor =
        step.isFinalMiniQuiz ? AppTheme.accentAmber : theme.colorScheme.primary;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Flexible(
              child: Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: badgeColor.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  '${step.stageLabel}  •  ${ex.type.badgeLabel}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.6,
                    color: badgeColor,
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            MLMascot(
              mood: !_checked
                  ? MascotMood.idle
                  : _lastWasCorrect
                      ? MascotMood.happy
                      : MascotMood.encouraging,
              size: 58,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: theme.cardTheme.color,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: theme.dividerColor, width: 1.5),
                ),
                child: Text(
                  ex.prompt,
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                    height: 1.35,
                  ),
                ),
              ),
            ),
          ],
        ),
        if (ex.latex != null && ex.latex!.trim().isNotEmpty) ...[
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: LatexView(latex: ex.latex!, fontSize: 16),
            ),
          ),
        ],
        if (ex.codeSnippet != null && ex.codeSnippet!.trim().isNotEmpty) ...[
          const SizedBox(height: 14),
          CodeBlockViewer(
            title: 'Python Snippet',
            code: ex.codeSnippet!,
          ),
        ],
        const SizedBox(height: 18),
        _buildMiniGameBody(theme, ex),
      ],
    );
  }

  Widget _buildMiniGameBody(ThemeData theme, InteractiveExercise ex) {
    switch (ex.type) {
      case ExerciseType.multipleChoice:
        return _buildMultipleChoice(theme, ex);
      case ExerciseType.trueFalse:
        return _buildTrueFalse(theme, ex);
      case ExerciseType.fillInBlank:
        return _buildFillInBlank(theme, ex);
      case ExerciseType.tapToBuild:
        return _buildTapToBuild(theme, ex);
      case ExerciseType.matchPairs:
        return _buildMatchPairs(theme, ex);
    }
  }

  Widget _buildMultipleChoice(ThemeData theme, InteractiveExercise ex) {
    return Column(
      children: [
        for (var i = 0; i < ex.options.length; i++) ...[
          TactileOptionCard(
            selected: !_checked && _selectedOptionIdx == i,
            correct: _checked && i == ex.correctIndex,
            wrong: _checked && _selectedOptionIdx == i && i != ex.correctIndex,
            disabled: _checked,
            onTap: () {
              widget.controller.sound.playTap();
              setState(() => _selectedOptionIdx = i);
            },
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                CircleAvatar(
                  radius: 13,
                  backgroundColor:
                      theme.colorScheme.primary.withValues(alpha: 0.16),
                  child: Text(
                    String.fromCharCode(65 + i),
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w900,
                      color: theme.colorScheme.primary,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    ex.options[i],
                    style: theme.textTheme.bodyMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                      height: 1.4,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
        ],
      ],
    );
  }

  Widget _buildTrueFalse(ThemeData theme, InteractiveExercise ex) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          color: theme.colorScheme.secondary.withValues(alpha: 0.08),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Text(
              '"${ex.statement ?? ''}"',
              style: theme.textTheme.titleMedium?.copyWith(
                fontStyle: FontStyle.italic,
                fontWeight: FontWeight.w700,
                height: 1.45,
              ),
            ),
          ),
        ),
        const SizedBox(height: 18),
        Row(
          children: [
            Expanded(
              child: TactileOptionCard(
                selected: !_checked && _selectedTrueFalse == true,
                correct: _checked && ex.expectedTrue == true,
                wrong: _checked &&
                    _selectedTrueFalse == true &&
                    ex.expectedTrue == false,
                disabled: _checked,
                onTap: () {
                  widget.controller.sound.playTap();
                  setState(() => _selectedTrueFalse = true);
                },
                child: const Column(
                  children: [
                    Icon(Icons.check_circle_outline_rounded,
                        size: 32, color: AppTheme.accentEmerald),
                    SizedBox(height: 6),
                    Text('TRUE',
                        style: TextStyle(
                            fontWeight: FontWeight.w900, fontSize: 16)),
                  ],
                ),
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: TactileOptionCard(
                selected: !_checked && _selectedTrueFalse == false,
                correct: _checked && ex.expectedTrue == false,
                wrong: _checked &&
                    _selectedTrueFalse == false &&
                    ex.expectedTrue == true,
                disabled: _checked,
                onTap: () {
                  widget.controller.sound.playTap();
                  setState(() => _selectedTrueFalse = false);
                },
                child: const Column(
                  children: [
                    Icon(Icons.cancel_outlined,
                        size: 32, color: AppTheme.accentRose),
                    SizedBox(height: 6),
                    Text('FALSE',
                        style: TextStyle(
                            fontWeight: FontWeight.w900, fontSize: 16)),
                  ],
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildFillInBlank(ThemeData theme, InteractiveExercise ex) {
    final chosenWord = _selectedOptionIdx != null
        ? ex.options[_selectedOptionIdx!]
        : '_____';
    final displayLine =
        (ex.blankTemplate ?? '_____').replaceFirst('_____', '[ $chosenWord ]');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: const Color(0xFF0A0F1D),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFF253252), width: 1.5),
          ),
          child: Text(
            displayLine,
            style: const TextStyle(
              fontFamily: 'monospace',
              fontSize: 14.5,
              height: 1.5,
              color: Color(0xFF38BDF8),
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        const SizedBox(height: 18),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            for (var i = 0; i < ex.options.length; i++)
              TactileOptionCard(
                selected: !_checked && _selectedOptionIdx == i,
                correct: _checked && i == ex.correctIndex,
                wrong:
                    _checked && _selectedOptionIdx == i && i != ex.correctIndex,
                disabled: _checked,
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                onTap: () {
                  widget.controller.sound.playTap();
                  setState(() => _selectedOptionIdx = i);
                },
                child: Text(
                  ex.options[i],
                  style: const TextStyle(
                    fontFamily: 'monospace',
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }

  Widget _buildTapToBuild(ThemeData theme, InteractiveExercise ex) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          constraints: const BoxConstraints(minHeight: 74),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: const Color(0xFF0A0F1D),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: _checked
                  ? (_lastWasCorrect
                      ? AppTheme.accentEmerald
                      : AppTheme.accentRose)
                  : const Color(0xFF38BDF8).withValues(alpha: 0.45),
              width: 1.8,
            ),
          ),
          child: _chosenTokenIndices.isEmpty
              ? Center(
                  child: Text(
                    'Tap tokens below in order...',
                    style: theme.textTheme.bodySmall
                        ?.copyWith(color: const Color(0xFF94A3B8)),
                  ),
                )
              : Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (var pos = 0; pos < _chosenTokenIndices.length; pos++)
                      ActionChip(
                        backgroundColor: const Color(0xFF1E293B),
                        label: Text(
                          ex.shuffledTokens[_chosenTokenIndices[pos]],
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontWeight: FontWeight.w800,
                            color: Color(0xFFE2E8F0),
                          ),
                        ),
                        onPressed: _checked
                            ? null
                            : () {
                                widget.controller.sound.playTap();
                                setState(
                                    () => _chosenTokenIndices.removeAt(pos));
                              },
                      ),
                  ],
                ),
        ),
        const SizedBox(height: 18),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            for (var i = 0; i < ex.shuffledTokens.length; i++)
              Opacity(
                opacity: _chosenTokenIndices.contains(i) ? 0.25 : 1.0,
                child: TactileOptionCard(
                  disabled: _checked || _chosenTokenIndices.contains(i),
                  padding:
                      const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  onTap: () {
                    widget.controller.sound.playTap();
                    setState(() => _chosenTokenIndices.add(i));
                  },
                  child: Text(
                    ex.shuffledTokens[i],
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontWeight: FontWeight.w800,
                      fontSize: 13.5,
                    ),
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }

  Widget _buildMatchPairs(ThemeData theme, InteractiveExercise ex) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            children: [
              for (var i = 0; i < ex.pairs.length; i++) ...[
                TactileOptionCard(
                  selected: _selectedLeftIdx == i,
                  correct: _matchedLeftIndices.contains(i),
                  disabled: _checked || _matchedLeftIndices.contains(i),
                  padding: const EdgeInsets.all(12),
                  onTap: () {
                    widget.controller.sound.playTap();
                    setState(() => _selectedLeftIdx = i);
                  },
                  child: Text(
                    ex.pairs[i].left,
                    textAlign: TextAlign.center,
                    style: theme.textTheme.bodyMedium
                        ?.copyWith(fontWeight: FontWeight.w800, fontSize: 13),
                  ),
                ),
                const SizedBox(height: 10),
              ],
            ],
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            children: [
              for (final rightVal in _shuffledRight) ...[
                TactileOptionCard(
                  correct: _matchedRightValues.contains(rightVal),
                  disabled: _checked ||
                      _matchedRightValues.contains(rightVal) ||
                      _selectedLeftIdx == null,
                  padding: const EdgeInsets.all(12),
                  onTap: () => _handleMatchRightTap(rightVal),
                  child: Text(
                    rightVal,
                    textAlign: TextAlign.center,
                    style: theme.textTheme.bodySmall
                        ?.copyWith(fontWeight: FontWeight.w600, height: 1.3),
                  ),
                ),
                const SizedBox(height: 10),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

/// Short, punchy, beginner-first Micro-Teach card (no walls of text).
class _MicroTeachCardView extends StatelessWidget {
  const _MicroTeachCardView({required this.card, this.compact = false});

  final LearnCard card;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final accent = switch (card.kind) {
      LearnCardKind.intuition => AppTheme.accentEmerald,
      LearnCardKind.keyIdeas => AppTheme.accentCyan,
      LearnCardKind.formula => AppTheme.accentIndigo,
      LearnCardKind.code => const Color(0xFF0EA5E9),
      LearnCardKind.proTips => AppTheme.accentAmber,
    };
    final icon = switch (card.kind) {
      LearnCardKind.intuition => Icons.lightbulb_rounded,
      LearnCardKind.keyIdeas => Icons.auto_awesome_rounded,
      LearnCardKind.formula => Icons.functions_rounded,
      LearnCardKind.code => Icons.code_rounded,
      LearnCardKind.proTips => Icons.tips_and_updates_rounded,
    };

    return Card(
      child: Padding(
        padding: EdgeInsets.all(compact ? 15 : 18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(7),
                  decoration: BoxDecoration(
                    color: accent.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(icon, size: 18, color: accent),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    card.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.titleMedium
                        ?.copyWith(fontWeight: FontWeight.w900),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Text(
              card.body,
              style: theme.textTheme.bodyMedium?.copyWith(height: 1.5),
            ),
            if (card.highlightText != null &&
                card.highlightText!.trim().isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: accent.withValues(alpha: 0.10),
                  borderRadius: BorderRadius.circular(12),
                  border: Border(left: BorderSide(color: accent, width: 3.5)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      (card.highlightTitle ?? 'Picture It').toUpperCase(),
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.7,
                        color: accent,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      card.highlightText!,
                      style: theme.textTheme.bodySmall?.copyWith(height: 1.45),
                    ),
                  ],
                ),
              ),
            ],
            if (card.latex != null && card.latex!.trim().isNotEmpty) ...[
              const SizedBox(height: 14),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppTheme.accentIndigo.withValues(alpha: 0.10),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: AppTheme.accentIndigo.withValues(alpha: 0.35),
                  ),
                ),
                child: Center(
                  child: LatexView(latex: card.latex!, fontSize: 17),
                ),
              ),
            ],
            if (card.codeSnippet != null &&
                card.codeSnippet!.trim().isNotEmpty) ...[
              const SizedBox(height: 12),
              CodeBlockViewer(
                title: card.codeTitle ?? 'Python Snippet',
                code: card.codeSnippet!,
                expectedOutput: card.codeOutput,
              ),
            ],
            if (card.bullets.isNotEmpty) ...[
              const SizedBox(height: 12),
              for (final b in card.bullets.take(3))
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Icon(Icons.check_circle_rounded, size: 16, color: accent),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          b,
                          style: theme.textTheme.bodySmall
                              ?.copyWith(height: 1.45),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
            if (card.warningText != null &&
                card.warningText!.trim().isNotEmpty) ...[
              const SizedBox(height: 8),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppTheme.accentRose.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Text(
                  'Watch out: ${card.warningText!}',
                  style: theme.textTheme.bodySmall?.copyWith(
                    height: 1.4,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _GleamingProgressBar extends StatelessWidget {
  const _GleamingProgressBar({
    required this.progress,
    this.colors = const [Color(0xFF10B981), Color(0xFF58CC02)],
  });

  final double progress;
  final List<Color> colors;

  @override
  Widget build(BuildContext context) {
    final trackColor = Theme.of(context).brightness == Brightness.dark
        ? const Color(0xFF1F2B47)
        : const Color(0xFFE2E8F0);
    return Container(
      height: 15,
      decoration: BoxDecoration(
        color: trackColor,
        borderRadius: BorderRadius.circular(10),
      ),
      clipBehavior: Clip.antiAlias,
      child: LayoutBuilder(
        builder: (_, constraints) {
          final targetW = constraints.maxWidth * progress.clamp(0.05, 1.0);
          return Stack(
            children: [
              AnimatedContainer(
                duration: const Duration(milliseconds: 350),
                curve: Curves.easeOutCubic,
                width: targetW,
                height: 15,
                decoration: BoxDecoration(
                  gradient: LinearGradient(colors: colors),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Align(
                  alignment: Alignment.topCenter,
                  child: Container(
                    height: 4,
                    margin:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.35),
                      borderRadius: BorderRadius.circular(4),
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
