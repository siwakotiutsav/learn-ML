import '../models/lesson.dart';

class AdaptiveQuizState {
  const AdaptiveQuizState({
    required this.targetDifficulty,
    required this.consecutiveCorrect,
    required this.answeredQuestionIds,
    required this.correctCount,
    required this.totalAnswered,
    this.lastMissedExplanation,
    this.lastDifficultyChange,
  });

  final QuestionDifficulty targetDifficulty;
  final int consecutiveCorrect;
  final Set<String> answeredQuestionIds;
  final int correctCount;
  final int totalAnswered;
  final String? lastMissedExplanation;
  final String? lastDifficultyChange;
}

/// Manages progressive difficulty escalation (Beginner -> Intermediate -> Expert)
/// and automatic fallback with targeted remediation on missed answers.
class AdaptiveQuizEngine {
  const AdaptiveQuizEngine._();

  static QuestionDifficulty initialDifficultyForMastery(double masteryScore) {
    if (masteryScore >= 72.0) return QuestionDifficulty.expert;
    if (masteryScore >= 35.0) return QuestionDifficulty.intermediate;
    return QuestionDifficulty.beginner;
  }

  static AdaptiveQuizState startSession(double currentMastery) {
    return AdaptiveQuizState(
      targetDifficulty: initialDifficultyForMastery(currentMastery),
      consecutiveCorrect: 0,
      answeredQuestionIds: const {},
      correctCount: 0,
      totalAnswered: 0,
    );
  }

  /// Picks the next unanswered question closest to [state.targetDifficulty].
  static QuizQuestion? nextQuestion(
    List<QuizQuestion> pool,
    AdaptiveQuizState state,
  ) {
    final remaining = pool
        .where((q) => !state.answeredQuestionIds.contains(q.id))
        .toList();
    if (remaining.isEmpty) return null;

    // 1. Exact difficulty match
    final exact = remaining
        .where((q) => q.difficulty == state.targetDifficulty)
        .toList();
    if (exact.isNotEmpty) return exact.first;

    // 2. Closest difficulty tier
    remaining.sort((a, b) {
      final distA = (a.difficulty.index - state.targetDifficulty.index).abs();
      final distB = (b.difficulty.index - state.targetDifficulty.index).abs();
      return distA.compareTo(distB);
    });
    return remaining.first;
  }

  /// Updates adaptive difficulty state after the user answers a question.
  static AdaptiveQuizState recordAnswer({
    required AdaptiveQuizState state,
    required QuizQuestion question,
    required int selectedIndex,
  }) {
    final isCorrect = selectedIndex == question.correctIndex;
    final nextAnswered = {...state.answeredQuestionIds, question.id};

    if (isCorrect) {
      final streak = state.consecutiveCorrect + 1;
      var nextDiff = state.targetDifficulty;
      String? changeNote;

      // Escalate difficulty after 2 consecutive correct answers (or 1 if already on higher tier)
      if (streak >= 2 && nextDiff != QuestionDifficulty.expert) {
        nextDiff = QuestionDifficulty.values[nextDiff.index + 1];
        changeNote = 'Level Up! Escalated to ${nextDiff.label} difficulty.';
      }

      return AdaptiveQuizState(
        targetDifficulty: nextDiff,
        consecutiveCorrect: changeNote != null ? 0 : streak,
        answeredQuestionIds: nextAnswered,
        correctCount: state.correctCount + 1,
        totalAnswered: state.totalAnswered + 1,
        lastMissedExplanation: null,
        lastDifficultyChange: changeNote,
      );
    } else {
      // Drop back one tier when missing a question and prepare targeted mini-explanation
      var nextDiff = state.targetDifficulty;
      String? changeNote;
      if (nextDiff != QuestionDifficulty.beginner) {
        nextDiff = QuestionDifficulty.values[nextDiff.index - 1];
        changeNote =
            'Dropping to ${nextDiff.label} to reinforce fundamentals.';
      }
      final wrongDetail = question.wrongOptionExplanations[selectedIndex] ??
          'Review why the selected option does not hold for this scenario.';
      final miniExplanation =
          'Why your choice missed: $wrongDetail\n\nKey takeaway: ${question.explanation}';

      return AdaptiveQuizState(
        targetDifficulty: nextDiff,
        consecutiveCorrect: 0,
        answeredQuestionIds: nextAnswered,
        correctCount: state.correctCount,
        totalAnswered: state.totalAnswered + 1,
        lastMissedExplanation: miniExplanation,
        lastDifficultyChange: changeNote,
      );
    }
  }
}
