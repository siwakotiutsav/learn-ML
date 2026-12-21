import 'package:material_ui/material_ui.dart';

import '../data/course_repository.dart';
import '../data/database_service.dart';
import '../engine/backup_service.dart';
import '../engine/mastery_engine.dart';
import '../engine/recommendation_engine.dart';
import '../engine/sm2_scheduler.dart';
import '../models/lesson.dart';
import '../models/sitemap.dart';
import '../models/user_progress.dart';

/// Central application controller uniting the offline asset repository,
/// local SQLite store, SM-2 scheduler, mastery engine, and theme state.
class AppController extends ChangeNotifier {
  AppController({
    required this.repository,
    required this.database,
  });

  final CourseRepository repository;
  final DatabaseService database;

  bool _isReady = false;
  bool get isReady => _isReady;

  String? _loadError;
  String? get loadError => _loadError;

  CourseSitemap? _sitemap;
  CourseSitemap get sitemap => _sitemap!;

  ThemeMode _themeMode = ThemeMode.dark;
  ThemeMode get themeMode => _themeMode;

  Map<String, LessonProgress> _progressBySlug = {};
  Map<String, LessonProgress> get progressBySlug => _progressBySlug;

  Map<String, double> _liveMasteryBySlug = {};
  Map<String, double> get liveMasteryBySlug => _liveMasteryBySlug;

  List<QuizAttempt> _allAttempts = [];
  List<Sm2Card> _allCards = [];
  List<Sm2Card> get allCards => _allCards;

  Map<String, LessonNote> _notesBySlug = {};
  List<StudyDayRecord> _studyDays = [];

  DashboardSnapshot? _dashboard;
  DashboardSnapshot get dashboard => _dashboard!;

  List<Lesson> _comparableAlgorithms = [];
  List<Lesson> get comparableAlgorithms => _comparableAlgorithms;

  Future<void> initialize() async {
    try {
      _sitemap = await repository.loadSitemap();
      final settings = await database.getAllSettings();
      _themeMode = settings['theme_mode'] == 'light'
          ? ThemeMode.light
          : ThemeMode.dark;

      await _reloadStateFromDb();
      // Preload comparable algorithms and search index asynchronously in memory
      _comparableAlgorithms = await repository.getComparableAlgorithms();
      _isReady = true;
      _loadError = null;
    } catch (e) {
      _loadError = e.toString();
    }
    notifyListeners();
  }

  Future<void> _reloadStateFromDb() async {
    _progressBySlug = await database.getAllLessonProgress();
    _allAttempts = await database.getAllQuizAttempts();
    _allCards = await database.getAllSm2Cards();
    _notesBySlug = await database.getAllNotes();
    _studyDays = await database.getAllStudyDays();

    _recomputeLiveMasteryAndDashboard();
  }

  void _recomputeLiveMasteryAndDashboard() {
    final now = DateTime.now().toUtc();
    final attemptsByLesson = <String, List<QuizAttempt>>{};
    for (final a in _allAttempts) {
      attemptsByLesson.putIfAbsent(a.lessonSlug, () => []).add(a);
    }
    final cardsByLesson = <String, List<Sm2Card>>{};
    for (final c in _allCards) {
      cardsByLesson.putIfAbsent(c.lessonSlug, () => []).add(c);
    }

    final liveMastery = <String, double>{};
    for (final node in sitemap.allLessonNodes) {
      final prog = _progressBySlug[node.slug];
      final score = MasteryEngine.computeLessonMastery(
        isRead: prog?.isRead ?? false,
        attempts: attemptsByLesson[node.slug] ?? const [],
        cards: cardsByLesson[node.slug] ?? const [],
        lastStudiedAt: prog?.lastStudiedAt,
        now: now,
      );
      liveMastery[node.slug] = score;
    }
    _liveMasteryBySlug = liveMastery;

    _dashboard = RecommendationEngine.buildDashboard(
      sitemap: sitemap,
      progressBySlug: _progressBySlug,
      liveMasteryBySlug: _liveMasteryBySlug,
      allCards: _allCards,
      studyDays: _studyDays,
      now: now,
    );
  }

  double masteryForLesson(String slug) => _liveMasteryBySlug[slug] ?? 0.0;

  LessonNote? noteForLesson(String slug) => _notesBySlug[slug];

  List<Sm2Card> dueCardsNow() {
    final now = DateTime.now().toUtc();
    return _allCards.where((c) => c.isDueAt(now)).toList()
      ..sort((a, b) => a.nextReviewAt.compareTo(b.nextReviewAt));
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    _themeMode = mode;
    await database.setSetting(
      'theme_mode',
      mode == ThemeMode.light ? 'light' : 'dark',
    );
    notifyListeners();
  }

  /// Marks a lesson read and seeds its flashcards/formulas into the SM-2 deck.
  Future<void> markLessonStudied(Lesson lesson) async {
    final now = DateTime.now().toUtc();
    final existing = _progressBySlug[lesson.slug];

    // Seed SM-2 flashcards and key formulas for spaced repetition
    final cardsToSeed = <Sm2Card>[
      for (final fc in lesson.flashcards)
        Sm2Scheduler.createInitialCard(
          cardId: '${lesson.slug}::fc::${fc.id}',
          lessonSlug: lesson.slug,
          cardType: 'flashcard',
          prompt: fc.front,
          answer: fc.back,
          latex: fc.latex,
          now: now,
        ),
      for (var i = 0; i < lesson.mathematicalFoundation.formulas.length; i++)
        Sm2Scheduler.createInitialCard(
          cardId: '${lesson.slug}::formula::$i',
          lessonSlug: lesson.slug,
          cardType: 'formula',
          prompt:
              'State the formula for ${lesson.mathematicalFoundation.formulas[i].label} (${lesson.title})',
          answer: lesson.mathematicalFoundation.formulas[i].explanation,
          latex: lesson.mathematicalFoundation.formulas[i].latex,
          now: now,
        ),
    ];
    await database.upsertSm2CardsBatch(cardsToSeed);

    final attempts = await database.getQuizAttemptsForLesson(lesson.slug);
    final cards = await database.getSm2CardsForLesson(lesson.slug);
    final mastery = MasteryEngine.computeLessonMastery(
      isRead: true,
      attempts: attempts,
      cards: cards,
      lastStudiedAt: now,
      now: now,
    );

    await database.upsertLessonProgress(
      LessonProgress(
        lessonSlug: lesson.slug,
        moduleId: lesson.moduleId,
        isRead: true,
        masteryScore: mastery,
        confidenceAvg: existing?.confidenceAvg ?? 0.6,
        quizAttemptCount: existing?.quizAttemptCount ?? attempts.length,
        quizCorrectCount: existing?.quizCorrectCount ??
            attempts.where((a) => a.isCorrect).length,
        lastStudiedAt: now,
      ),
    );
    await database.incrementStudyDay(
      RecommendationEngine.formatDayKey(DateTime.now()),
    );
    await _reloadStateFromDb();
    notifyListeners();
  }

  /// Records a quiz answer, updates SM-2 review card for that question, and
  /// recalculates dynamic mastery.
  Future<void> recordQuizAttempt({
    required Lesson lesson,
    required QuizQuestion question,
    required int selectedIndex,
    required ReviewRating confidenceRating,
  }) async {
    final now = DateTime.now().toUtc();
    final isCorrect = selectedIndex == question.correctIndex;

    final attempt = QuizAttempt(
      lessonSlug: lesson.slug,
      questionId: question.id,
      difficulty: question.difficulty.name,
      selectedIndex: selectedIndex,
      isCorrect: isCorrect,
      confidenceQuality: isCorrect ? confidenceRating.quality : ReviewRating.again.quality,
      attemptedAt: now,
    );
    await database.insertQuizAttempt(attempt);

    // Update or create an SM-2 card for this quiz question
    final cardId = '${lesson.slug}::quiz::${question.id}';
    final existingCard = _allCards.where((c) => c.cardId == cardId).firstOrNull ??
        Sm2Scheduler.createInitialCard(
          cardId: cardId,
          lessonSlug: lesson.slug,
          cardType: 'quiz',
          prompt: question.question,
          answer:
              '${question.options[question.correctIndex]}\n\n${question.explanation}',
          latex: question.latex,
          now: now,
        );
    final effectiveRating = isCorrect ? confidenceRating : ReviewRating.again;
    final updatedCard = Sm2Scheduler.schedule(existingCard, effectiveRating, now: now);
    await database.upsertSm2Card(updatedCard);

    final attempts = await database.getQuizAttemptsForLesson(lesson.slug);
    final cards = await database.getSm2CardsForLesson(lesson.slug);
    final existingProg = _progressBySlug[lesson.slug];
    final isRead = existingProg?.isRead ?? true;
    final mastery = MasteryEngine.computeLessonMastery(
      isRead: isRead,
      attempts: attempts,
      cards: cards,
      lastStudiedAt: now,
      now: now,
    );

    final avgConf = attempts.isEmpty
        ? 0.5
        : attempts
                .map((a) => ReviewRating.fromQuality(a.confidenceQuality).confidenceScore)
                .reduce((a, b) => a + b) /
            attempts.length;

    await database.upsertLessonProgress(
      LessonProgress(
        lessonSlug: lesson.slug,
        moduleId: lesson.moduleId,
        isRead: isRead,
        masteryScore: mastery,
        confidenceAvg: avgConf,
        quizAttemptCount: attempts.length,
        quizCorrectCount: attempts.where((a) => a.isCorrect).length,
        lastStudiedAt: now,
      ),
    );
    await database.incrementStudyDay(
      RecommendationEngine.formatDayKey(DateTime.now()),
    );
    await _reloadStateFromDb();
    notifyListeners();
  }

  /// Applies an SM-2 review rating to a flashcard, formula, or quiz card.
  Future<Sm2Card> reviewCard(Sm2Card card, ReviewRating rating) async {
    final now = DateTime.now().toUtc();
    final updated = Sm2Scheduler.schedule(card, rating, now: now);
    await database.upsertSm2Card(updated);

    final attempts = await database.getQuizAttemptsForLesson(card.lessonSlug);
    final cards = await database.getSm2CardsForLesson(card.lessonSlug);
    final existingProg = _progressBySlug[card.lessonSlug];
    final mastery = MasteryEngine.computeLessonMastery(
      isRead: existingProg?.isRead ?? true,
      attempts: attempts,
      cards: cards,
      lastStudiedAt: now,
      now: now,
    );

    await database.upsertLessonProgress(
      LessonProgress(
        lessonSlug: card.lessonSlug,
        moduleId: existingProg?.moduleId ?? '',
        isRead: existingProg?.isRead ?? true,
        masteryScore: mastery,
        confidenceAvg: rating.confidenceScore,
        quizAttemptCount: existingProg?.quizAttemptCount ?? attempts.length,
        quizCorrectCount: existingProg?.quizCorrectCount ??
            attempts.where((a) => a.isCorrect).length,
        lastStudiedAt: now,
      ),
    );
    await database.incrementStudyDay(
      RecommendationEngine.formatDayKey(DateTime.now()),
    );
    await _reloadStateFromDb();
    notifyListeners();
    return updated;
  }

  /// Saves a per-lesson personal scratchpad note locally to SQLite.
  Future<void> saveLessonNote(String slug, String content) async {
    final note = LessonNote(
      lessonSlug: slug,
      content: content,
      updatedAt: DateTime.now().toUtc(),
    );
    await database.upsertNote(note);
    _notesBySlug[slug] = note;
    notifyListeners();
  }

  /// Exports all user progress, quizzes, SM-2 schedules, and notes into a
  /// SHA-256 verified JSON string.
  Future<String> exportProgressJson() async {
    final payload = await database.exportPayload();
    return BackupService.encodeBackup(payload);
  }

  /// Verifies SHA-256 checksum and atomically restores all SQLite state.
  Future<BackupBundle> importProgressJson(String rawJson) async {
    final bundle = BackupService.decodeAndVerify(rawJson);
    await database.importPayloadAtomically(bundle.payload);
    final settings = await database.getAllSettings();
    _themeMode =
        settings['theme_mode'] == 'light' ? ThemeMode.light : ThemeMode.dark;
    await _reloadStateFromDb();
    notifyListeners();
    return bundle;
  }

  Future<void> resetAllProgress() async {
    await database.resetAllProgress();
    await _reloadStateFromDb();
    notifyListeners();
  }
}
