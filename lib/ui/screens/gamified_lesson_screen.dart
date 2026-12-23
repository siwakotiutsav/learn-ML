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

/// Duolingo-style interactive lesson runner powering all 5 mini-games:
///  1) Scenario & Conceptual Multiple Choice
///  2) Match Pairs
///  3) Fill-in-the-Blank
///  4) Tap-to-Build Formula / Code
///  5) Quick True/False Speed Checks
/// Includes gleaming top progress bar, slide transitions, shake on mistake,
/// sliding green/red bottom feedback drawer, synthesized sounds, and celebration!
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
  late List<InteractiveExercise> _exercises;
  int _index = 0;
  int _correctCount = 0;
  int _combo = 0;
  int _xpEarned = 0;
  bool _completed = false;

  // Per-exercise state
  bool _checked = false;
  bool _lastWasCorrect = false;
  String _feedbackText = '';

  // Multiple choice / Fill-in-blank / True-False selection
  int? _selectedOptionIdx;
  bool? _selectedTrueFalse;

  // Tap-to-Build token indices chosen from shuffledTokens
  final List<int> _chosenTokenIndices = [];

  // Match Pairs state
  List<String> _shuffledRight = [];
  int? _selectedLeftIdx;
  final Set<int> _matchedLeftIndices = {};
  final Set<String> _matchedRightValues = {};
  int _matchMistakes = 0;

  // Shake animation on wrong answer
  late AnimationController _shakeCtrl;

  @override
  void initState() {
    super.initState();
    _exercises = ExerciseGenerator.buildLessonExercises(widget.lesson);
    _shakeCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 420),
    );
    _prepareExerciseState();
  }

  @override
  void dispose() {
    _shakeCtrl.dispose();
    super.dispose();
  }

  InteractiveExercise get _current => _exercises[_index];

  void _prepareExerciseState() {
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

    if (_index < _exercises.length &&
        _exercises[_index].type == ExerciseType.matchPairs) {
      final ex = _exercises[_index];
      _shuffledRight = ex.pairs.map((p) => p.right).toList()
        ..shuffle(math.Random(ex.id.hashCode));
    }
  }

  bool get _canSubmitCurrent {
    if (_checked) return false;
    final ex = _current;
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
    if (_checked || _selectedLeftIdx == null || _matchedRightValues.contains(rightText)) {
      return;
    }
    final ex = _current;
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
              ? 'Flawless match! ${ex.explanation}'
              : 'All pairs matched! ${ex.explanation}',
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
    final ex = _current;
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
            List.generate(assembled.length, (i) => assembled[i] == ex.targetTokens[i])
                .every((v) => v);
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
    final ex = _current;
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

  Future<void> _nextStep() async {
    widget.controller.sound.playTap();
    if (_index + 1 < _exercises.length) {
      setState(() {
        _index++;
        _prepareExerciseState();
      });
    } else {
      final acc = _exercises.isEmpty
          ? 100
          : ((_correctCount / _exercises.length) * 100).round();
      final completionBonus = 25 + (acc >= 85 ? 15 : 0);
      _xpEarned += completionBonus;
      await widget.controller
          .markLessonStudied(widget.lesson, bonusXp: completionBonus);
      widget.controller.sound.playCelebrate();
      if (mounted) {
        setState(() => _completed = true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (_completed) {
      final acc = _exercises.isEmpty
          ? 100
          : ((_correctCount / _exercises.length) * 100).round();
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

    final ex = _current;
    final progress = (_index + (_checked ? 1 : 0)) / _exercises.length;
    final soundOn = widget.controller.soundEnabled;

    return Scaffold(
      body: SafeArea(
        child: Stack(
          children: [
            Column(
              children: [
                // Top gleaming progress bar header
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, 12, 12, 8),
                  child: Row(
                    children: [
                      IconButton(
                        tooltip: 'Exit lesson',
                        onPressed: () => Navigator.of(context).pop(),
                        icon: const Icon(Icons.close_rounded, size: 26),
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: _GleamingProgressBar(progress: progress),
                      ),
                      const SizedBox(width: 10),
                      if (_combo >= 2)
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: AppTheme.accentAmber.withValues(alpha: 0.18),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: Text(
                            '${_combo}x',
                            style: const TextStyle(
                              fontWeight: FontWeight.w900,
                              fontSize: 12.5,
                              color: AppTheme.accentAmber,
                            ),
                          ),
                        ),
                      IconButton(
                        tooltip: soundOn ? 'Mute sounds' : 'Unmute sounds',
                        onPressed: () {
                          widget.controller.toggleSound();
                          setState(() {});
                        },
                        icon: Icon(
                          soundOn
                              ? Icons.volume_up_rounded
                              : Icons.volume_off_rounded,
                          size: 21,
                        ),
                      ),
                    ],
                  ),
                ),

                // Animated exercise body with horizontal shake on mistake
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
                        key: ValueKey('ex_${_index}_${ex.id}'),
                        padding: const EdgeInsets.fromLTRB(20, 8, 20, 175),
                        child: Center(
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 700),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                // Exercise Type Badge + Mascot prompt bubble
                                Row(
                                  children: [
                                    Flexible(
                                      child: Container(
                                        padding: const EdgeInsets.symmetric(
                                            horizontal: 10, vertical: 4),
                                        decoration: BoxDecoration(
                                          color: theme.colorScheme.primary
                                              .withValues(alpha: 0.16),
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        child: Text(
                                          '${ex.type.badgeLabel}  •  ${_index + 1}/${_exercises.length}',
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w900,
                                            letterSpacing: 0.6,
                                            color: theme.colorScheme.primary,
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
                                    MlMascot(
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
                                          borderRadius:
                                              BorderRadius.circular(16),
                                          border: Border.all(
                                              color: theme.dividerColor,
                                              width: 1.5),
                                        ),
                                        child: Text(
                                          ex.prompt,
                                          style: theme.textTheme.titleMedium
                                              ?.copyWith(
                                            fontWeight: FontWeight.w800,
                                            height: 1.35,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                if (ex.latex != null &&
                                    ex.latex!.trim().isNotEmpty) ...[
                                  const SizedBox(height: 14),
                                  Card(
                                    child: Padding(
                                      padding: const EdgeInsets.all(14),
                                      child: LatexView(
                                          latex: ex.latex!, fontSize: 16),
                                    ),
                                  ),
                                ],
                                if (ex.codeSnippet != null &&
                                    ex.codeSnippet!.trim().isNotEmpty) ...[
                                  const SizedBox(height: 14),
                                  CodeBlockViewer(
                                    title: 'Python Snippet',
                                    code: ex.codeSnippet!,
                                  ),
                                ],
                                const SizedBox(height: 18),
                                _buildMiniGameBody(theme, ex),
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

            // Bottom Check Button (when not yet checked and not auto-completing MatchPairs)
            if (!_checked && ex.type != ExerciseType.matchPairs)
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

            // Sliding Green / Red Bottom Feedback Drawer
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
                                            ? 'Amazing! ${_combo}x Combo (+15 XP)'
                                            : 'Correct! (+10 XP)')
                                        : 'Not quite — keep going!',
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
                              onPressed: _nextStep,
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
        // Answer Tray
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

        // Shuffled Token Bank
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
        // Left column (Terms)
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
        // Right column (Definitions / Roles)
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

class _GleamingProgressBar extends StatelessWidget {
  const _GleamingProgressBar({required this.progress});

  final double progress;

  @override
  Widget build(BuildContext context) {
    final trackColor = Theme.of(context).brightness == Brightness.dark
        ? const Color(0xFF1F2B47)
        : const Color(0xFFE2E8F0);
    return Container(
      height: 16,
      decoration: BoxDecoration(
        color: trackColor,
        borderRadius: BorderRadius.circular(10),
      ),
      clipBehavior: Clip.antiAlias,
      child: LayoutBuilder(
        builder: (_, constraints) {
          final targetW =
              constraints.maxWidth * progress.clamp(0.05, 1.0);
          return Stack(
            children: [
              AnimatedContainer(
                duration: const Duration(milliseconds: 380),
                curve: Curves.easeOutCubic,
                width: targetW,
                height: 16,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF10B981), Color(0xFF58CC02)],
                  ),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Align(
                  alignment: Alignment.topCenter,
                  child: Container(
                    height: 4,
                    margin: const EdgeInsets.symmetric(
                        horizontal: 8, vertical: 3),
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
