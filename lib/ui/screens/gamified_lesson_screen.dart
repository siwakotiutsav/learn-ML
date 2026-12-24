import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../engine/exercise_generator.dart';
import '../../models/lesson.dart';
import '../../models/user_progress.dart';
import '../../state/app_controller.dart';
import '../theme.dart';
import '../widgets/code_block_viewer.dart';
import '../widgets/latex_view.dart';
import '../widgets/lesson_celebration_view.dart';
import '../widgets/ml_mascot.dart';
import '../widgets/tactile_button.dart';

/// Duolingo-style "Teach Inside the Quiz" interleaved lesson runner with:
///  - Interleaved Micro-Teach bubbles -> immediate playful checks -> Final Mini-Quiz
///  - Mistake Review Loop: any missed question is re-queued at the end until nailed!
///  - Mid-lesson SQLite Checkpointing on EVERY step + app backgrounding (`WidgetsBindingObserver`)
///  - Auto-resume at exact step with `"Resumed at Step X of Y"` chip + `"Restart Lesson"` menu
///  - Quick `"Cheat Sheet"` book icon + `"Skip Teach"` toggle + sounds, haptics & confetti!
class GamifiedLessonScreen extends StatefulWidget {
  const GamifiedLessonScreen({
    super.key,
    required this.controller,
    required this.lesson,
    required this.onOpenGuidebook,
    this.forceRestart = false,
  });

  final AppController controller;
  final Lesson lesson;
  final VoidCallback onOpenGuidebook;
  final bool forceRestart;

  @override
  State<GamifiedLessonScreen> createState() => _GamifiedLessonScreenState();
}

class _GamifiedLessonScreenState extends State<GamifiedLessonScreen>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  late List<LearnCard> _allTeachCards;
  late List<LessonStep> _steps;
  late Map<String, InteractiveExercise> _exercisesById;

  int _stepIndex = 0;
  bool _skipTeachCards = false;
  bool _checkpointSavedOnExit = false;
  String? _resumedBannerText;

  // Mistake Review Loop queue (exercise IDs missed during the lesson)
  final List<String> _missedQueue = [];
  bool _inMistakeReview = false;
  int _mistakeReviewTotal = 0;
  int _mistakeReviewDone = 0;

  int _practiceTotal = 0;
  int _correctCount = 0;
  int _combo = 0;
  int _xpEarned = 0;
  bool _completed = false;

  // Per-exercise state
  bool _checked = false;
  bool _lastWasCorrect = false;
  String _feedbackText = '';
  bool _showHint = false;
  bool _showMathCode = false;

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
    WidgetsBinding.instance.addObserver(this);

    _allTeachCards = ExerciseGenerator.buildLearnCards(widget.lesson);
    _steps = ExerciseGenerator.buildInterleavedSteps(widget.lesson);
    _exercisesById = {
      for (final s in _steps)
        if (s.exercise != null) s.exercise!.id: s.exercise!,
    };
    _practiceTotal =
        _steps.where((s) => s.kind == LessonStepKind.practice).length;

    _shakeCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 420),
    );

    _restoreOrStartFresh();
  }

  void _restoreOrStartFresh() {
    final saved = widget.forceRestart
        ? null
        : widget.controller.activeSessionFor(widget.lesson.slug);
    if (saved != null && saved.currentIndex > 0) {
      _xpEarned = saved.sessionXp;
      _correctCount = saved.correctCount;
      _combo = saved.combo;
      _missedQueue
        ..clear()
        ..addAll(saved.missedQueue.where(_exercisesById.containsKey));

      if (saved.currentIndex >= _steps.length && _missedQueue.isNotEmpty) {
        _stepIndex = _steps.length;
        _inMistakeReview = true;
        _mistakeReviewTotal = _missedQueue.length;
        _mistakeReviewDone = 0;
        _resumedBannerText = 'Resumed Mistake Review (${_missedQueue.length} left)';
      } else {
        _stepIndex = saved.currentIndex.clamp(0, _steps.length - 1);
        _inMistakeReview = false;
        _resumedBannerText =
            'Resumed at Step ${_stepIndex + 1} of ${_steps.length}';
      }
    } else {
      _stepIndex = 0;
      _inMistakeReview = false;
      _missedQueue.clear();
      _resumedBannerText = null;
      _xpEarned = 0;
      _correctCount = 0;
      _combo = 0;
    }

    _prepareCurrentStep();
    // Record last active module immediately
    widget.controller.setLastActiveModule(widget.lesson.moduleNumber);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!_completed &&
        (state == AppLifecycleState.paused ||
            state == AppLifecycleState.inactive ||
            state == AppLifecycleState.detached)) {
      _persistCheckpoint();
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _shakeCtrl.dispose();
    super.dispose();
  }

  LessonStep? get _activeMainStep =>
      (!_inMistakeReview && _stepIndex < _steps.length)
          ? _steps[_stepIndex]
          : null;

  InteractiveExercise? get _activeExercise {
    if (_inMistakeReview) {
      if (_missedQueue.isEmpty) return null;
      return _exercisesById[_missedQueue.first];
    }
    return _activeMainStep?.exercise;
  }

  bool get _isTeachStep =>
      !_inMistakeReview && _activeMainStep?.kind == LessonStepKind.teach;

  Future<void> _persistCheckpoint() async {
    if (_completed) return;
    final phase = _isTeachStep ? 'teach' : 'quiz';
    final session = ActiveLessonSession(
      moduleId: widget.lesson.moduleId,
      moduleNumber: widget.lesson.moduleNumber,
      lessonId: widget.lesson.slug,
      lessonTitle: widget.lesson.title,
      phase: phase,
      currentIndex: _inMistakeReview ? _steps.length : _stepIndex,
      totalSteps: _steps.length,
      missedQueue: List<String>.from(_missedQueue),
      sessionXp: _xpEarned,
      correctCount: _correctCount,
      combo: _combo,
      lastUpdated: DateTime.now().toUtc(),
    );
    await widget.controller.saveActiveLessonSession(session);
  }

  Future<void> _restartLesson() async {
    widget.controller.sound.playTap();
    await widget.controller.clearActiveLessonSession(widget.lesson.slug);
    if (!mounted) return;
    setState(() {
      _stepIndex = 0;
      _inMistakeReview = false;
      _missedQueue.clear();
      _mistakeReviewTotal = 0;
      _mistakeReviewDone = 0;
      _xpEarned = 0;
      _correctCount = 0;
      _combo = 0;
      _resumedBannerText = null;
      _prepareCurrentStep();
    });
  }

  void _prepareCurrentStep() {
    _checked = false;
    _lastWasCorrect = false;
    _feedbackText = '';
    _showHint = false;
    _showMathCode = false;
    _selectedOptionIdx = null;
    _selectedTrueFalse = null;
    _chosenTokenIndices.clear();
    _selectedLeftIdx = null;
    _matchedLeftIndices.clear();
    _matchedRightValues.clear();
    _matchMistakes = 0;

    final ex = _activeExercise;
    if (ex != null && ex.type == ExerciseType.matchPairs) {
      _shuffledRight = ex.pairs.map((p) => p.right).toList()
        ..shuffle(math.Random(ex.id.hashCode));
    }
  }

  void _toggleSkipTeachCards() {
    widget.controller.sound.playTap();
    setState(() {
      _skipTeachCards = !_skipTeachCards;
      if (_skipTeachCards && _isTeachStep) {
        _advanceIndexInternal(fromIndex: _stepIndex + 1);
      }
    });
    _persistCheckpoint();
  }

  void _advanceIndexInternal({required int fromIndex}) {
    var next = fromIndex;
    while (next < _steps.length &&
        _skipTeachCards &&
        _steps[next].kind == LessonStepKind.teach) {
      next++;
    }
    if (next < _steps.length) {
      _stepIndex = next;
      _resumedBannerText = null;
      _prepareCurrentStep();
    } else if (_missedQueue.isNotEmpty) {
      _stepIndex = _steps.length;
      _inMistakeReview = true;
      _mistakeReviewTotal = _missedQueue.length;
      _mistakeReviewDone = 0;
      _resumedBannerText = null;
      _prepareCurrentStep();
    } else {
      _finishLesson();
    }
  }

  void _advanceFromTeachCard() {
    widget.controller.sound.playTap();
    setState(() {
      _advanceIndexInternal(fromIndex: _stepIndex + 1);
    });
    _persistCheckpoint();
  }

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
                            '${widget.lesson.title} • Progress safely saved',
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
                  itemBuilder: (_, idx) => _MicroTeachCardView(
                    card: _allTeachCards[idx],
                    compact: true,
                    expandMathAndCode: true,
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  bool get _canSubmitCurrent {
    final ex = _activeExercise;
    if (_checked || ex == null) return false;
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
    final ex = _activeExercise;
    if (_checked ||
        ex == null ||
        _selectedLeftIdx == null ||
        _matchedRightValues.contains(rightText)) {
      return;
    }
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
    final ex = _activeExercise;
    if (!_canSubmitCurrent || ex == null) return;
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
    final ex = _activeExercise!;
    int gainedXp = 0;

    if (isCorrect) {
      if (!_inMistakeReview) {
        _correctCount++;
      } else {
        // Mastered a previously missed question! Remove from mistake queue.
        if (_missedQueue.isNotEmpty && _missedQueue.first == ex.id) {
          _missedQueue.removeAt(0);
          _mistakeReviewDone++;
        }
      }
      _combo++;
      gainedXp = _inMistakeReview ? 5 : (10 + (_combo >= 3 ? 5 : 0));
      _xpEarned += gainedXp;
      HapticFeedback.mediumImpact();
      widget.controller.sound.playCorrect();
    } else {
      _combo = 0;
      HapticFeedback.heavyImpact();
      widget.controller.sound.playWrong();
      _shakeCtrl.forward(from: 0);
      // Queue for Mistake Review Loop at the end!
      if (_inMistakeReview) {
        // Move to back of mistake queue so user tries again
        if (_missedQueue.isNotEmpty && _missedQueue.first == ex.id) {
          _missedQueue.removeAt(0);
          _missedQueue.add(ex.id);
        }
      } else if (!_missedQueue.contains(ex.id)) {
        _missedQueue.add(ex.id);
      }
    }

    setState(() {
      _checked = true;
      _lastWasCorrect = isCorrect;
      _feedbackText = feedback;
      _resumedBannerText = null;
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
    await _persistCheckpoint();
  }

  Future<void> _finishLesson() async {
    final acc = _practiceTotal == 0
        ? 100
        : ((_correctCount / _practiceTotal) * 100).round().clamp(0, 100);
    final completionBonus = 25 + (acc >= 85 ? 15 : 0);
    _xpEarned += completionBonus;
    await widget.controller.clearActiveLessonSession(widget.lesson.slug);
    await widget.controller
        .markLessonStudied(widget.lesson, bonusXp: completionBonus);
    widget.controller.sound.playCelebrate();
    if (mounted) {
      setState(() => _completed = true);
    }
  }

  Future<void> _nextAfterPractice() async {
    widget.controller.sound.playTap();
    if (_inMistakeReview) {
      if (_missedQueue.isEmpty) {
        await _finishLesson();
      } else {
        setState(() => _prepareCurrentStep());
        await _persistCheckpoint();
      }
      return;
    }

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
      await _persistCheckpoint();
    } else if (_missedQueue.isNotEmpty) {
      setState(() {
        _stepIndex = _steps.length;
        _inMistakeReview = true;
        _mistakeReviewTotal = _missedQueue.length;
        _mistakeReviewDone = 0;
        _prepareCurrentStep();
      });
      await _persistCheckpoint();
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
          : ((_correctCount / _practiceTotal) * 100).round().clamp(0, 100);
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

    final totalWithMistakes = _steps.length + _mistakeReviewTotal;
    final completedSoFar = _inMistakeReview
        ? (_steps.length + _mistakeReviewDone + (_checked && _lastWasCorrect ? 1 : 0))
        : (_stepIndex + (_checked ? 1 : 0.35));
    final progress = totalWithMistakes <= 0
        ? 1.0
        : (completedSoFar / totalWithMistakes).clamp(0.05, 1.0);
    final soundOn = widget.controller.soundEnabled;

    return PopScope(
      onPopInvokedWithResult: (didPop, _) {
        if (didPop && !_completed && !_checkpointSavedOnExit) {
          _persistCheckpoint();
        }
      },
      child: Scaffold(
        body: SafeArea(
          child: Stack(
            children: [
              Column(
                children: [
                  // Unified Top Bar: Close + Progress + Skip Teach + Cheat Sheet + Restart Menu + Mute
                  Padding(
                    padding: const EdgeInsets.fromLTRB(8, 10, 8, 6),
                    child: Row(
                      children: [
                        IconButton(
                          tooltip: 'Save & exit lesson',
                          visualDensity: VisualDensity.compact,
                          onPressed: () {
                            _checkpointSavedOnExit = true;
                            _persistCheckpoint();
                            Navigator.of(context).pop();
                          },
                          icon: const Icon(Icons.close_rounded, size: 24),
                        ),
                        const SizedBox(width: 2),
                        Expanded(
                          child: _GleamingProgressBar(
                            progress: progress,
                            colors: _inMistakeReview
                                ? const [Color(0xFFF59E0B), Color(0xFFEF4444)]
                                : _isTeachStep
                                    ? const [Color(0xFF0EA5E9), Color(0xFF8B5CF6)]
                                    : const [Color(0xFF22C55E), Color(0xFF14B8A6)],
                          ),
                        ),
                        const SizedBox(width: 6),
                        if (!_isTeachStep && _combo >= 2)
                          Container(
                            margin: const EdgeInsets.only(right: 4),
                            padding: const EdgeInsets.symmetric(
                                horizontal: 7, vertical: 3),
                            decoration: BoxDecoration(
                              color:
                                  AppTheme.accentAmber.withValues(alpha: 0.18),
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
                        if (!_inMistakeReview)
                          Tooltip(
                            message: _skipTeachCards
                                ? 'Teach cards skipped (tap to show)'
                                : 'Skip Teach Cards',
                            child: TextButton(
                              onPressed: _toggleSkipTeachCards,
                              style: TextButton.styleFrom(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 7, vertical: 4),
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
                        PopupMenuButton<String>(
                          tooltip: 'Lesson options',
                          padding: EdgeInsets.zero,
                          icon: const Icon(Icons.more_vert_rounded, size: 21),
                          onSelected: (val) {
                            if (val == 'restart') {
                              _restartLesson();
                            } else if (val == 'sound') {
                              widget.controller.toggleSound();
                              setState(() {});
                            }
                          },
                          itemBuilder: (_) => [
                            const PopupMenuItem(
                              value: 'restart',
                              child: Row(
                                children: [
                                  Icon(Icons.restart_alt_rounded, size: 19),
                                  SizedBox(width: 8),
                                  Text('Restart Lesson'),
                                ],
                              ),
                            ),
                            PopupMenuItem(
                              value: 'sound',
                              child: Row(
                                children: [
                                  Icon(
                                    soundOn
                                        ? Icons.volume_off_rounded
                                        : Icons.volume_up_rounded,
                                    size: 19,
                                  ),
                                  const SizedBox(width: 8),
                                  Text(soundOn
                                      ? 'Mute Sound Effects'
                                      : 'Enable Sound Effects'),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),

                  // Subtle "Resumed at Step X of Y" chip when auto-resuming
                  if (_resumedBannerText != null)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(12, 0, 12, 6),
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 12, vertical: 5),
                        decoration: BoxDecoration(
                          color: AppTheme.accentSky.withValues(alpha: 0.16),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: AppTheme.accentSky.withValues(alpha: 0.45),
                          ),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.bookmark_added_rounded,
                                size: 15, color: AppTheme.accentSky),
                            const SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                _resumedBannerText!,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  color: AppTheme.accentSky,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),

                  // Animated Interleaved Body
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
                        duration: const Duration(milliseconds: 220),
                        transitionBuilder: (child, anim) => SlideTransition(
                          position: Tween<Offset>(
                            begin: const Offset(0.10, 0),
                            end: Offset.zero,
                          ).animate(CurvedAnimation(
                            parent: anim,
                            curve: Curves.easeOutCubic,
                          )),
                          child: FadeTransition(opacity: anim, child: child),
                        ),
                        child: SingleChildScrollView(
                          key: ValueKey(
                            _inMistakeReview
                                ? 'mistake_${_missedQueue.firstOrNull}_$_mistakeReviewDone'
                                : 'step_$_stepIndex',
                          ),
                          padding: const EdgeInsets.fromLTRB(20, 8, 20, 175),
                          child: Center(
                            child: ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 700),
                              child: _isTeachStep
                                  ? _buildMicroTeachStep(
                                      theme, _activeMainStep!)
                                  : _buildPracticeStep(theme),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),

              // Bottom CTA for Micro-Teach OR unchecked Practice
              if (_isTeachStep)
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
                          color: AppTheme.accentSky,
                          onPressed: _advanceFromTeachCard,
                          child: const Text('GOT IT — TRY IT NOW →'),
                        ),
                      ),
                    ),
                  ),
                )
              else if (!_checked &&
                  _activeExercise != null &&
                  _activeExercise!.type != ExerciseType.matchPairs)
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
                          color: AppTheme.primaryEmerald,
                          shadowColor: AppTheme.primaryEmeraldShadow,
                          onPressed:
                              _canSubmitCurrent ? _checkCurrentExercise : null,
                          child: const Text('CHECK ANSWER'),
                        ),
                      ),
                    ),
                  ),
                ),

              // Sliding Green / Coral-Red Bottom Feedback Drawer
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
                                ? const Color(0xFF0E2F1F)
                                : const Color(0xFFDCFCE7))
                            : (theme.brightness == Brightness.dark
                                ? const Color(0xFF341418)
                                : const Color(0xFFFEE2E2)),
                        border: Border(
                          top: BorderSide(
                            color: _lastWasCorrect
                                ? AppTheme.primaryEmerald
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
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  MLMascot(
                                    mood: _lastWasCorrect
                                        ? MascotMood.happy
                                        : MascotMood.encouraging,
                                    size: 46,
                                    animate: false,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Row(
                                          children: [
                                            Icon(
                                              _lastWasCorrect
                                                  ? Icons.check_circle_rounded
                                                  : Icons.tips_and_updates_rounded,
                                              color: _lastWasCorrect
                                                  ? AppTheme.primaryEmerald
                                                  : AppTheme.accentRose,
                                              size: 20,
                                            ),
                                            const SizedBox(width: 6),
                                            Expanded(
                                              child: Text(
                                                _lastWasCorrect
                                                    ? (_inMistakeReview
                                                        ? 'Nailed that retry! (+5 XP)'
                                                        : _combo >= 3
                                                            ? 'On fire! ${_combo}x Streak (+15 XP)'
                                                            : 'Spot on! (+10 XP)')
                                                    : 'Good try — we will retry this at the end!',
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: TextStyle(
                                                  fontSize: 15.5,
                                                  fontWeight: FontWeight.w900,
                                                  color: _lastWasCorrect
                                                      ? AppTheme.primaryEmerald
                                                      : AppTheme.accentRose,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          _feedbackText,
                                          maxLines: 3,
                                          overflow: TextOverflow.ellipsis,
                                          style: theme.textTheme.bodyMedium
                                              ?.copyWith(
                                            height: 1.38,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              TactileButton(
                                expand: true,
                                color: _lastWasCorrect
                                    ? AppTheme.primaryEmerald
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
                  color: AppTheme.accentSky.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  'MICRO-TEACH  •  ${step.stageLabel}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.6,
                    color: AppTheme.accentSky,
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            const MLMascot(mood: MascotMood.idle, size: 60),
            const SizedBox(width: 12),
            Expanded(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(
                  color: theme.cardTheme.color,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: AppTheme.accentSky.withValues(alpha: 0.5),
                    width: 1.8,
                  ),
                ),
                child: Text(
                  _friendlyMascotLine(card.kind),
                  style: theme.textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                    height: 1.32,
                  ),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        _MicroTeachCardView(
          card: card,
          expandMathAndCode: _showMathCode,
          onToggleMathAndCode: card.hasMathOrCode
              ? () {
                  HapticFeedback.lightImpact();
                  widget.controller.sound.playTap();
                  setState(() => _showMathCode = !_showMathCode);
                }
              : null,
        ),
      ],
    );
  }

  String _friendlyMascotLine(LearnCardKind kind) {
    return switch (kind) {
      LearnCardKind.intuition =>
        'Quick 10-second idea for ${widget.lesson.title}:',
      LearnCardKind.formula =>
        'How it works in plain English (tap the chip if you want the math!):',
      LearnCardKind.code =>
        'Where you use this in real life (Python is optional below!):',
      LearnCardKind.keyIdeas => 'One quick mental shortcut to keep handy:',
      LearnCardKind.proTips => 'Quick pro tip before the final check:',
    };
  }

  Widget _buildPracticeStep(ThemeData theme) {
    final ex = _activeExercise;
    if (ex == null) return const SizedBox.shrink();

    final stageLabel = _inMistakeReview
        ? 'MISTAKE REVIEW  •  ${_missedQueue.length} LEFT'
        : (_activeMainStep?.stageLabel ?? 'PRACTICE');
    final badgeColor = _inMistakeReview
        ? AppTheme.accentRose
        : (_activeMainStep?.isFinalMiniQuiz == true
            ? AppTheme.accentAmber
            : AppTheme.accentPurple);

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
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  '$stageLabel  •  ${ex.type.badgeLabel}',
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
        const SizedBox(height: 12),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            MLMascot(
              mood: !_checked
                  ? (_inMistakeReview
                      ? MascotMood.encouraging
                      : MascotMood.idle)
                  : _lastWasCorrect
                      ? MascotMood.happy
                      : MascotMood.encouraging,
              size: 56,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: theme.cardTheme.color,
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: _inMistakeReview
                        ? AppTheme.accentAmber.withValues(alpha: 0.6)
                        : theme.dividerColor,
                    width: 1.8,
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (_inMistakeReview) ...[
                      const Text(
                        "LET'S NAIL THIS PREVIOUS MISTAKE!",
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w900,
                          letterSpacing: 0.7,
                          color: AppTheme.accentAmber,
                        ),
                      ),
                      const SizedBox(height: 4),
                    ],
                    Text(
                      ex.prompt,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w800,
                        height: 1.35,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        // Zero-penalty Hint chip + Optional collapsible "See the Math / Code" chip
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            if (!_checked)
              ActionChip(
                avatar: Icon(
                  _showHint
                      ? Icons.lightbulb_rounded
                      : Icons.lightbulb_outline_rounded,
                  size: 16,
                  color: AppTheme.accentAmber,
                ),
                label: Text(
                  _showHint ? 'Hide Hint' : 'Hint',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 12.5,
                    color: AppTheme.accentAmber,
                  ),
                ),
                backgroundColor: AppTheme.accentAmber.withValues(alpha: 0.14),
                side: BorderSide(
                  color: AppTheme.accentAmber.withValues(alpha: 0.45),
                ),
                onPressed: () {
                  HapticFeedback.lightImpact();
                  widget.controller.sound.playTap();
                  setState(() => _showHint = !_showHint);
                },
              ),
            if (ex.hasMathOrCode)
              ActionChip(
                avatar: Icon(
                  _showMathCode
                      ? Icons.expand_less_rounded
                      : Icons.functions_rounded,
                  size: 16,
                  color: AppTheme.accentPurple,
                ),
                label: Text(
                  _showMathCode ? 'Hide Math / Code' : 'See the Math / Code',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 12.5,
                    color: AppTheme.accentPurple,
                  ),
                ),
                backgroundColor: AppTheme.accentPurple.withValues(alpha: 0.14),
                side: BorderSide(
                  color: AppTheme.accentPurple.withValues(alpha: 0.45),
                ),
                onPressed: () {
                  HapticFeedback.lightImpact();
                  widget.controller.sound.playTap();
                  setState(() => _showMathCode = !_showMathCode);
                },
              ),
          ],
        ),
        AnimatedCrossFade(
          duration: const Duration(milliseconds: 200),
          crossFadeState: _showHint && !_checked
              ? CrossFadeState.showSecond
              : CrossFadeState.showFirst,
          firstChild: const SizedBox.shrink(),
          secondChild: Container(
            width: double.infinity,
            margin: const EdgeInsets.only(top: 10),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
            decoration: BoxDecoration(
              color: AppTheme.accentAmber.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: AppTheme.accentAmber.withValues(alpha: 0.45),
              ),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(
                  Icons.lightbulb_rounded,
                  size: 18,
                  color: AppTheme.accentAmber,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    ex.hint,
                    style: theme.textTheme.bodySmall?.copyWith(
                      fontWeight: FontWeight.w700,
                      height: 1.4,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        if (ex.hasMathOrCode)
          AnimatedCrossFade(
            duration: const Duration(milliseconds: 220),
            crossFadeState: _showMathCode
                ? CrossFadeState.showSecond
                : CrossFadeState.showFirst,
            firstChild: const SizedBox.shrink(),
            secondChild: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (ex.latex != null && ex.latex!.trim().isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: LatexView(latex: ex.latex!, fontSize: 16),
                    ),
                  ),
                ],
                if (ex.codeSnippet != null &&
                    ex.codeSnippet!.trim().isNotEmpty) ...[
                  const SizedBox(height: 10),
                  CodeBlockViewer(
                    title: 'Python Snippet',
                    code: ex.codeSnippet!,
                  ),
                ],
              ],
            ),
          ),
        const SizedBox(height: 16),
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
                      AppTheme.accentSky.withValues(alpha: 0.16),
                  child: Text(
                    String.fromCharCode(65 + i),
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w900,
                      color: AppTheme.accentSky,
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
          color: AppTheme.accentSky.withValues(alpha: 0.08),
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
                        size: 32, color: AppTheme.primaryEmerald),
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
        : '  _____  ';
    final template = ex.blankTemplate ?? '_____';
    final parts = template.split('_____');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Card(
          color: AppTheme.accentSky.withValues(alpha: 0.08),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Text.rich(
              TextSpan(
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                  height: 1.55,
                ),
                children: [
                  TextSpan(text: parts.first),
                  WidgetSpan(
                    alignment: PlaceholderAlignment.middle,
                    child: Container(
                      margin: const EdgeInsets.symmetric(horizontal: 4),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: _selectedOptionIdx != null
                            ? AppTheme.accentSky.withValues(alpha: 0.22)
                            : theme.dividerColor.withValues(alpha: 0.35),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: AppTheme.accentSky,
                          width: 1.6,
                        ),
                      ),
                      child: Text(
                        chosenWord,
                        style: const TextStyle(
                          fontWeight: FontWeight.w900,
                          color: AppTheme.accentSky,
                          fontSize: 14.5,
                        ),
                      ),
                    ),
                  ),
                  if (parts.length > 1) TextSpan(text: parts.sublist(1).join('')),
                ],
              ),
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
                    const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
                onTap: () {
                  widget.controller.sound.playTap();
                  setState(() => _selectedOptionIdx = i);
                },
                child: Text(
                  ex.options[i],
                  style: theme.textTheme.bodyMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                    fontSize: 14.5,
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
          constraints: const BoxConstraints(minHeight: 82),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: theme.cardTheme.color,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: _checked
                  ? (_lastWasCorrect
                      ? AppTheme.primaryEmerald
                      : AppTheme.accentRose)
                  : AppTheme.accentSky.withValues(alpha: 0.55),
              width: 2,
            ),
          ),
          child: _chosenTokenIndices.isEmpty
              ? Center(
                  child: Text(
                    'Tap the concept tiles below in order...',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: theme.colorScheme.onSurface.withValues(alpha: 0.55),
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                )
              : Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    for (var pos = 0; pos < _chosenTokenIndices.length; pos++)
                      ActionChip(
                        avatar: CircleAvatar(
                          radius: 10,
                          backgroundColor: AppTheme.accentSky,
                          child: Text(
                            '${pos + 1}',
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                            ),
                          ),
                        ),
                        backgroundColor:
                            AppTheme.accentSky.withValues(alpha: 0.16),
                        side: BorderSide(
                          color: AppTheme.accentSky.withValues(alpha: 0.5),
                        ),
                        label: Text(
                          ex.shuffledTokens[_chosenTokenIndices[pos]],
                          style: theme.textTheme.bodyMedium?.copyWith(
                            fontWeight: FontWeight.w800,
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
                      const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
                  onTap: () {
                    widget.controller.sound.playTap();
                    setState(() => _chosenTokenIndices.add(i));
                  },
                  child: Text(
                    ex.shuffledTokens[i],
                    style: theme.textTheme.bodyMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                      fontSize: 14,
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

class _MicroTeachCardView extends StatelessWidget {
  const _MicroTeachCardView({
    required this.card,
    this.compact = false,
    this.expandMathAndCode = false,
    this.onToggleMathAndCode,
  });

  final LearnCard card;
  final bool compact;
  final bool expandMathAndCode;
  final VoidCallback? onToggleMathAndCode;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final accent = switch (card.kind) {
      LearnCardKind.intuition => AppTheme.primaryEmerald,
      LearnCardKind.keyIdeas => AppTheme.accentTeal,
      LearnCardKind.formula => AppTheme.accentPurple,
      LearnCardKind.code => AppTheme.accentSky,
      LearnCardKind.proTips => AppTheme.accentAmber,
    };
    final icon = switch (card.kind) {
      LearnCardKind.intuition => Icons.lightbulb_rounded,
      LearnCardKind.keyIdeas => Icons.auto_awesome_rounded,
      LearnCardKind.formula => Icons.functions_rounded,
      LearnCardKind.code => Icons.rocket_launch_rounded,
      LearnCardKind.proTips => Icons.tips_and_updates_rounded,
    };

    return Card(
      child: Padding(
        padding: EdgeInsets.all(compact ? 16 : 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: accent.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(icon, size: 19, color: accent),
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
              style: theme.textTheme.bodyLarge?.copyWith(
                height: 1.45,
                fontWeight: FontWeight.w600,
              ),
            ),
            if (card.highlightText != null &&
                card.highlightText!.trim().isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(13),
                decoration: BoxDecoration(
                  color: accent.withValues(alpha: 0.11),
                  borderRadius: BorderRadius.circular(14),
                  border: Border(left: BorderSide(color: accent, width: 4)),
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
                      style: theme.textTheme.bodySmall?.copyWith(
                        height: 1.45,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ],
            // Heavy LaTeX / Python code tucked behind optional collapsible chip
            // in the main lesson flow (always expanded in Cheat Sheet!).
            if (card.hasMathOrCode && !compact) ...[
              const SizedBox(height: 12),
              ActionChip(
                avatar: Icon(
                  expandMathAndCode
                      ? Icons.expand_less_rounded
                      : Icons.code_rounded,
                  size: 16,
                  color: accent,
                ),
                label: Text(
                  expandMathAndCode
                      ? 'Hide Math / Code'
                      : 'See the Math / Code',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 12.5,
                    color: accent,
                  ),
                ),
                backgroundColor: accent.withValues(alpha: 0.13),
                side: BorderSide(color: accent.withValues(alpha: 0.42)),
                onPressed: onToggleMathAndCode,
              ),
            ],
            if (expandMathAndCode &&
                card.latex != null &&
                card.latex!.trim().isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppTheme.accentPurple.withValues(alpha: 0.10),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: AppTheme.accentPurple.withValues(alpha: 0.35),
                  ),
                ),
                child: Center(
                  child: LatexView(latex: card.latex!, fontSize: 17),
                ),
              ),
            ],
            if (expandMathAndCode &&
                card.codeSnippet != null &&
                card.codeSnippet!.trim().isNotEmpty) ...[
              const SizedBox(height: 12),
              CodeBlockViewer(
                title: card.codeTitle ?? 'Python Snippet',
                code: card.codeSnippet!,
                expectedOutput: card.codeOutput,
              ),
            ],
            if ((compact || expandMathAndCode || !card.hasMathOrCode) &&
                card.bullets.isNotEmpty) ...[
              const SizedBox(height: 12),
              for (final b in card.bullets.take(2))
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
                              ?.copyWith(height: 1.42),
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
                padding: const EdgeInsets.all(11),
                decoration: BoxDecoration(
                  color: AppTheme.accentRose.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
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
    this.colors = const [Color(0xFF22C55E), Color(0xFF14B8A6)],
  });

  final double progress;
  final List<Color> colors;

  @override
  Widget build(BuildContext context) {
    final trackColor = Theme.of(context).brightness == Brightness.dark
        ? const Color(0xFF1E2D4A)
        : const Color(0xFFE2E8F0);
    return Container(
      height: 16,
      decoration: BoxDecoration(
        color: trackColor,
        borderRadius: BorderRadius.circular(12),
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
                height: 16,
                decoration: BoxDecoration(
                  gradient: LinearGradient(colors: colors),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Align(
                  alignment: Alignment.topCenter,
                  child: Container(
                    height: 4,
                    margin:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.38),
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
