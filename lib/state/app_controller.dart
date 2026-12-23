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
import '../services/sound_service.dart';

/// Central application controller uniting the offline asset repository,
/// local SQLite store, SM-2 scheduler, mastery engine, XP/Daily Goal tracker,
/// offline sound effects, and theme state.
class AppController extends ChangeNotifier {
  AppController({
    required this.repository,
    required this.database,
    SoundService? soundService,
  }) : sound = soundService ?? SoundService();

  final CourseRepository repository;
  final DatabaseService database;
  final SoundService sound;

  bool _isReady = false;
  bool get isReady => _isReady;

  String? _loadError;
  String? get loadError => _loadError;

  CourseSitemap? _sitemap;
  CourseSitemap get sitemap => _sitemap!;

  ThemeMode _themeMode = ThemeMode.dark;
  ThemeMode get themeMode => _themeMode;

  bool _soundEnabled = true;
  bool get soundEnabled => _soundEnabled;

  int _totalXp = 0;
  int get totalXp => _totalXp;

  int _dailyXpGoal = 100;
  int get dailyXpGoal => _dailyXpGoal;

  int _dailyXpEarned = 0;
  int get dailyXpEarned => _dailyXpEarned;

  int _lastActiveModuleNumber = 1;
  int get lastActiveModuleNumber => _lastActiveModuleNumber;

  bool _autoCheckUpdatesOnLaunch = false;
  bool get autoCheckUpdatesOnLaunch => _autoCheckUpdatesOnLaunch;

  Map<String, ActiveLessonSession> _activeSessions = {};
  Map<String, ActiveLessonSession> get activeSessions => _activeSessions;

  ActiveLessonSession? get mostRecentActiveSession {
    if (_activeSessions.isEmpty) return null;
    final list = _activeSessions.values.toList()
      ..sort((a, b) => b.lastUpdated.compareTo(a.lastUpdated));
    return list.first;
  }

  ActiveLessonSession? activeSessionFor(String lessonSlug) =>
      _activeSessions[lessonSlug];

  double get dailyGoalProgress =>
      _dailyXpGoal <= 0 ? 1.0 : (_dailyXpEarned / _dailyXpGoal).clamp(0.0, 1.0);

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
      await _loadSettingsFromDb();
      await _reloadStateFromDb();
      _comparableAlgorithms = await repository.getComparableAlgorithms();
      _isReady = true;
      _loadError = null;
    } catch (e) {
      _loadError = e.toString();
    }
    notifyListeners();
  }

  Future<void> _loadSettingsFromDb() async {
    final settings = await database.getAllSettings();
    _themeMode =
        settings['theme_mode'] == 'light' ? ThemeMode.light : ThemeMode.dark;
    _soundEnabled = settings['sound_enabled'] != 'false';
    sound.setEnabled(_soundEnabled);

    _totalXp = int.tryParse(settings['total_xp'] ?? '') ?? 0;
    _dailyXpGoal = int.tryParse(settings['daily_xp_goal'] ?? '') ?? 100;
    _lastActiveModuleNumber =
        int.tryParse(settings['last_active_module'] ?? '') ?? 1;
    _autoCheckUpdatesOnLaunch = settings['auto_check_updates'] == 'true';

    final todayKey = RecommendationEngine.formatDayKey(DateTime.now());
    if (settings['daily_xp_date'] == todayKey) {
      _dailyXpEarned = int.tryParse(settings['daily_xp_earned'] ?? '') ?? 0;
    } else {
      _dailyXpEarned = 0;
    }
  }

  Future<void> _reloadStateFromDb() async {
    _progressBySlug = await database.getAllLessonProgress();
    _allAttempts = await database.getAllQuizAttempts();
    _allCards = await database.getAllSm2Cards();
    _notesBySlug = await database.getAllNotes();
    _studyDays = await database.getAllStudyDays();
    _activeSessions = await database.getAllActiveSessions();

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

  Future<void> setSoundEnabled(bool enabled) async {
    _soundEnabled = enabled;
    sound.setEnabled(enabled);
    await database.setSetting('sound_enabled', enabled ? 'true' : 'false');
    if (enabled) {
      sound.playTap();
    }
    notifyListeners();
  }

  Future<void> toggleSound() => setSoundEnabled(!_soundEnabled);

  Future<void> setDailyXpGoal(int goal) async {
    _dailyXpGoal = goal.clamp(20, 500);
    await database.setSetting('daily_xp_goal', '$_dailyXpGoal');
    notifyListeners();
  }

  Future<void> setLastActiveModule(int moduleNumber) async {
    if (moduleNumber < 1 || moduleNumber > 13) return;
    _lastActiveModuleNumber = moduleNumber;
    if (_disposed) return;
    await database.setSetting('last_active_module', '$moduleNumber');
    _safeNotify();
  }

  Future<void> setAutoCheckUpdatesOnLaunch(bool enabled) async {
    _autoCheckUpdatesOnLaunch = enabled;
    if (_disposed) return;
    await database.setSetting('auto_check_updates', enabled ? 'true' : 'false');
    _safeNotify();
  }

  Future<void> saveActiveLessonSession(ActiveLessonSession session) async {
    _activeSessions[session.lessonId] = session;
    _lastActiveModuleNumber = session.moduleNumber;
    _safeNotify();
    if (_disposed) return;
    await database.upsertActiveSession(session);
    if (_disposed) return;
    await database.setSetting('last_active_module', '${session.moduleNumber}');
  }

  Future<void> clearActiveLessonSession(String lessonId) async {
    _activeSessions.remove(lessonId);
    if (_disposed) return;
    await database.deleteActiveSession(lessonId);
    _safeNotify();
  }

  /// Persists earned XP into SQLite (total + today's daily goal progress).
  Future<void> awardXp(int amount) async {
    if (amount <= 0) return;
    final todayKey = RecommendationEngine.formatDayKey(DateTime.now());
    final settings = await database.getAllSettings();
    final currentDayEarned = settings['daily_xp_date'] == todayKey
        ? (int.tryParse(settings['daily_xp_earned'] ?? '') ?? 0)
        : 0;

    _totalXp += amount;
    _dailyXpEarned = currentDayEarned + amount;

    await database.setSetting('total_xp', '$_totalXp');
    await database.setSetting('daily_xp_date', todayKey);
    await database.setSetting('daily_xp_earned', '$_dailyXpEarned');
    notifyListeners();
  }

  /// Marks a lesson read and seeds its flashcards/formulas into the SM-2 deck.
  Future<void> markLessonStudied(Lesson lesson, {int bonusXp = 0}) async {
    final now = DateTime.now().toUtc();
    final existing = _progressBySlug[lesson.slug];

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
    if (bonusXp > 0) {
      await awardXp(bonusXp);
    }
    await _reloadStateFromDb();
    notifyListeners();
  }

  /// Records an interactive exercise / quiz outcome, updates SM-2 schedule,
  /// awards XP, and recalculates dynamic mastery.
  Future<void> recordExerciseOutcome({
    required Lesson lesson,
    required String exerciseId,
    required String difficulty,
    required String prompt,
    required String correctAnswerSummary,
    String? latex,
    required bool isCorrect,
    int selectedIndex = 0,
    ReviewRating confidenceRating = ReviewRating.good,
    int xpEarned = 0,
  }) async {
    final now = DateTime.now().toUtc();

    final attempt = QuizAttempt(
      lessonSlug: lesson.slug,
      questionId: exerciseId,
      difficulty: difficulty,
      selectedIndex: selectedIndex,
      isCorrect: isCorrect,
      confidenceQuality:
          isCorrect ? confidenceRating.quality : ReviewRating.again.quality,
      attemptedAt: now,
    );
    await database.insertQuizAttempt(attempt);

    final cardId = '${lesson.slug}::quiz::$exerciseId';
    final existingCard = _allCards.where((c) => c.cardId == cardId).firstOrNull ??
        Sm2Scheduler.createInitialCard(
          cardId: cardId,
          lessonSlug: lesson.slug,
          cardType: 'quiz',
          prompt: prompt,
          answer: correctAnswerSummary,
          latex: latex,
          now: now,
        );
    final effectiveRating = isCorrect ? confidenceRating : ReviewRating.again;
    final updatedCard =
        Sm2Scheduler.schedule(existingCard, effectiveRating, now: now);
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
                .map((a) =>
                    ReviewRating.fromQuality(a.confidenceQuality).confidenceScore)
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
    if (xpEarned > 0) {
      await awardXp(xpEarned);
    }
    await _reloadStateFromDb();
    notifyListeners();
  }

  /// Compatibility helper for recording a standard [QuizQuestion] attempt.
  Future<void> recordQuizAttempt({
    required Lesson lesson,
    required QuizQuestion question,
    required int selectedIndex,
    required ReviewRating confidenceRating,
  }) async {
    final isCorrect = selectedIndex == question.correctIndex;
    await recordExerciseOutcome(
      lesson: lesson,
      exerciseId: question.id,
      difficulty: question.difficulty.name,
      prompt: question.question,
      correctAnswerSummary:
          '${question.options[question.correctIndex]}\n\n${question.explanation}',
      latex: question.latex,
      isCorrect: isCorrect,
      selectedIndex: selectedIndex,
      confidenceRating: confidenceRating,
      xpEarned: isCorrect ? 10 : 0,
    );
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
    await awardXp(rating == ReviewRating.again ? 2 : 5);
    await _reloadStateFromDb();
    notifyListeners();
    return updated;
  }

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

  Future<String> exportProgressJson() async {
    final payload = await database.exportPayload();
    return BackupService.encodeBackup(payload);
  }

  Future<BackupBundle> importProgressJson(String rawJson) async {
    final bundle = BackupService.decodeAndVerify(rawJson);
    await database.importPayloadAtomically(bundle.payload);
    await _loadSettingsFromDb();
    await _reloadStateFromDb();
    notifyListeners();
    return bundle;
  }

  Future<void> resetAllProgress() async {
    await database.resetAllProgress();
    _totalXp = 0;
    _dailyXpEarned = 0;
    await database.setSetting('total_xp', '0');
    await database.setSetting('daily_xp_earned', '0');
    await _reloadStateFromDb();
    notifyListeners();
  }

  bool _disposed = false;

  void _safeNotify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    sound.dispose();
    super.dispose();
  }
}
