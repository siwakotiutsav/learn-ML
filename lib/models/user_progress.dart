enum ReviewRating {
  again(1, 'Again', 0.15),
  hard(3, 'Hard', 0.55),
  good(4, 'Good', 0.85),
  easy(5, 'Easy', 1.0);

  const ReviewRating(this.quality, this.label, this.confidenceScore);

  final int quality;
  final String label;
  final double confidenceScore;

  static ReviewRating fromQuality(int q) {
    switch (q) {
      case 1:
      case 2:
        return ReviewRating.again;
      case 3:
        return ReviewRating.hard;
      case 5:
        return ReviewRating.easy;
      default:
        return ReviewRating.good;
    }
  }
}

class Sm2Card {
  const Sm2Card({
    required this.cardId,
    required this.lessonSlug,
    required this.cardType,
    required this.prompt,
    required this.answer,
    this.latex,
    required this.repetitions,
    required this.intervalDays,
    required this.easeFactor,
    required this.nextReviewAt,
    this.lastReviewedAt,
    required this.lastQuality,
  });

  final String cardId;
  final String lessonSlug;
  final String cardType; // 'flashcard' | 'formula' | 'quiz'
  final String prompt;
  final String answer;
  final String? latex;
  final int repetitions;
  final int intervalDays;
  final double easeFactor;
  final DateTime nextReviewAt;
  final DateTime? lastReviewedAt;
  final int lastQuality;

  bool isDueAt(DateTime now) => !nextReviewAt.isAfter(now);

  Sm2Card copyWith({
    int? repetitions,
    int? intervalDays,
    double? easeFactor,
    DateTime? nextReviewAt,
    DateTime? lastReviewedAt,
    int? lastQuality,
  }) {
    return Sm2Card(
      cardId: cardId,
      lessonSlug: lessonSlug,
      cardType: cardType,
      prompt: prompt,
      answer: answer,
      latex: latex,
      repetitions: repetitions ?? this.repetitions,
      intervalDays: intervalDays ?? this.intervalDays,
      easeFactor: easeFactor ?? this.easeFactor,
      nextReviewAt: nextReviewAt ?? this.nextReviewAt,
      lastReviewedAt: lastReviewedAt ?? this.lastReviewedAt,
      lastQuality: lastQuality ?? this.lastQuality,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'card_id': cardId,
      'lesson_slug': lessonSlug,
      'card_type': cardType,
      'prompt': prompt,
      'answer': answer,
      'latex': latex,
      'repetitions': repetitions,
      'interval_days': intervalDays,
      'ease_factor': easeFactor,
      'next_review_at': nextReviewAt.toUtc().toIso8601String(),
      'last_reviewed_at': lastReviewedAt?.toUtc().toIso8601String(),
      'last_quality': lastQuality,
    };
  }

  factory Sm2Card.fromMap(Map<String, dynamic> map) {
    return Sm2Card(
      cardId: map['card_id'] as String,
      lessonSlug: map['lesson_slug'] as String,
      cardType: map['card_type'] as String,
      prompt: map['prompt'] as String,
      answer: map['answer'] as String,
      latex: map['latex'] as String?,
      repetitions: (map['repetitions'] as num).toInt(),
      intervalDays: (map['interval_days'] as num).toInt(),
      easeFactor: (map['ease_factor'] as num).toDouble(),
      nextReviewAt: DateTime.parse(map['next_review_at'] as String).toUtc(),
      lastReviewedAt: map['last_reviewed_at'] != null
          ? DateTime.parse(map['last_reviewed_at'] as String).toUtc()
          : null,
      lastQuality: (map['last_quality'] as num?)?.toInt() ?? 4,
    );
  }
}

class LessonProgress {
  const LessonProgress({
    required this.lessonSlug,
    required this.moduleId,
    required this.isRead,
    required this.masteryScore,
    required this.confidenceAvg,
    required this.quizAttemptCount,
    required this.quizCorrectCount,
    required this.lastStudiedAt,
  });

  final String lessonSlug;
  final String moduleId;
  final bool isRead;
  final double masteryScore; // 0.0 to 100.0
  final double confidenceAvg; // 0.0 to 1.0
  final int quizAttemptCount;
  final int quizCorrectCount;
  final DateTime lastStudiedAt;

  Map<String, dynamic> toMap() {
    return {
      'lesson_slug': lessonSlug,
      'module_id': moduleId,
      'is_read': isRead ? 1 : 0,
      'mastery_score': masteryScore,
      'confidence_avg': confidenceAvg,
      'quiz_attempt_count': quizAttemptCount,
      'quiz_correct_count': quizCorrectCount,
      'last_studied_at': lastStudiedAt.toUtc().toIso8601String(),
    };
  }

  factory LessonProgress.fromMap(Map<String, dynamic> map) {
    return LessonProgress(
      lessonSlug: map['lesson_slug'] as String,
      moduleId: map['module_id'] as String,
      isRead: (map['is_read'] as num?)?.toInt() == 1,
      masteryScore: (map['mastery_score'] as num?)?.toDouble() ?? 0.0,
      confidenceAvg: (map['confidence_avg'] as num?)?.toDouble() ?? 0.5,
      quizAttemptCount: (map['quiz_attempt_count'] as num?)?.toInt() ?? 0,
      quizCorrectCount: (map['quiz_correct_count'] as num?)?.toInt() ?? 0,
      lastStudiedAt: DateTime.parse(map['last_studied_at'] as String).toUtc(),
    );
  }
}

class QuizAttempt {
  const QuizAttempt({
    this.id,
    required this.lessonSlug,
    required this.questionId,
    required this.difficulty,
    required this.selectedIndex,
    required this.isCorrect,
    required this.confidenceQuality,
    required this.attemptedAt,
  });

  final int? id;
  final String lessonSlug;
  final String questionId;
  final String difficulty;
  final int selectedIndex;
  final bool isCorrect;
  final int confidenceQuality;
  final DateTime attemptedAt;

  Map<String, dynamic> toMap() {
    return {
      if (id != null) 'id': id,
      'lesson_slug': lessonSlug,
      'question_id': questionId,
      'difficulty': difficulty,
      'selected_index': selectedIndex,
      'is_correct': isCorrect ? 1 : 0,
      'confidence_quality': confidenceQuality,
      'attempted_at': attemptedAt.toUtc().toIso8601String(),
    };
  }

  factory QuizAttempt.fromMap(Map<String, dynamic> map) {
    return QuizAttempt(
      id: (map['id'] as num?)?.toInt(),
      lessonSlug: map['lesson_slug'] as String,
      questionId: map['question_id'] as String,
      difficulty: map['difficulty'] as String,
      selectedIndex: (map['selected_index'] as num).toInt(),
      isCorrect: (map['is_correct'] as num).toInt() == 1,
      confidenceQuality: (map['confidence_quality'] as num?)?.toInt() ?? 4,
      attemptedAt: DateTime.parse(map['attempted_at'] as String).toUtc(),
    );
  }
}

class LessonNote {
  const LessonNote({
    required this.lessonSlug,
    required this.content,
    required this.updatedAt,
  });

  final String lessonSlug;
  final String content;
  final DateTime updatedAt;

  Map<String, dynamic> toMap() {
    return {
      'lesson_slug': lessonSlug,
      'content': content,
      'updated_at': updatedAt.toUtc().toIso8601String(),
    };
  }

  factory LessonNote.fromMap(Map<String, dynamic> map) {
    return LessonNote(
      lessonSlug: map['lesson_slug'] as String,
      content: map['content'] as String,
      updatedAt: DateTime.parse(map['updated_at'] as String).toUtc(),
    );
  }
}

class StudyDayRecord {
  const StudyDayRecord({
    required this.dayKey, // YYYY-MM-DD (local date)
    required this.actionsCount,
  });

  final String dayKey;
  final int actionsCount;

  Map<String, dynamic> toMap() {
    return {
      'day_key': dayKey,
      'actions_count': actionsCount,
    };
  }

  factory StudyDayRecord.fromMap(Map<String, dynamic> map) {
    return StudyDayRecord(
      dayKey: map['day_key'] as String,
      actionsCount: (map['actions_count'] as num).toInt(),
    );
  }
}
