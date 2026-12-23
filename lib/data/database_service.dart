import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import '../models/user_progress.dart';

/// 100% local SQLite persistence layer supporting Android (`sqflite`) and
/// Windows x64 / ARM64 (`sqflite_common_ffi`). Zero network or cloud sync.
class DatabaseService {
  DatabaseService({Database? overrideDb}) : _db = overrideDb;

  static const String _dbName = 'ml_mastery_v1.db';
  static const int _dbVersion = 2;

  Database? _db;
  static bool _ffiInitialized = false;

  static void ensureFfiInitialized() {
    if (_ffiInitialized) return;
    if (!kIsWeb && (Platform.isWindows || Platform.isLinux || Platform.isMacOS)) {
      sqfliteFfiInit();
      databaseFactory = databaseFactoryFfi;
    }
    _ffiInitialized = true;
  }

  /// Opens an in-memory SQLite database via FFI for fast, deterministic unit tests.
  static Future<DatabaseService> openInMemoryForTesting() async {
    sqfliteFfiInit();
    final db = await databaseFactoryFfi.openDatabase(
      inMemoryDatabasePath,
      options: OpenDatabaseOptions(
        version: _dbVersion,
        onCreate: _onCreate,
        onUpgrade: _onUpgrade,
      ),
    );
    return DatabaseService(overrideDb: db);
  }

  Future<Database> get database async {
    if (_db != null) return _db!;
    ensureFfiInitialized();

    String dbPath;
    if (!kIsWeb && (Platform.isWindows || Platform.isLinux || Platform.isMacOS)) {
      final supportDir = await getApplicationSupportDirectory();
      await supportDir.create(recursive: true);
      dbPath = p.join(supportDir.path, _dbName);
      _db = await databaseFactoryFfi.openDatabase(
        dbPath,
        options: OpenDatabaseOptions(
          version: _dbVersion,
          onCreate: _onCreate,
          onUpgrade: _onUpgrade,
        ),
      );
    } else {
      final basePath = await getDatabasesPath();
      dbPath = p.join(basePath, _dbName);
      _db = await openDatabase(
        dbPath,
        version: _dbVersion,
        onCreate: _onCreate,
        onUpgrade: _onUpgrade,
      );
    }
    return _db!;
  }

  static Future<void> _onCreate(Database db, int version) async {
    await db.execute('''
      CREATE TABLE lesson_progress (
        lesson_slug TEXT PRIMARY KEY,
        module_id TEXT NOT NULL,
        is_read INTEGER NOT NULL DEFAULT 0,
        mastery_score REAL NOT NULL DEFAULT 0.0,
        confidence_avg REAL NOT NULL DEFAULT 0.5,
        quiz_attempt_count INTEGER NOT NULL DEFAULT 0,
        quiz_correct_count INTEGER NOT NULL DEFAULT 0,
        last_studied_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE quiz_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lesson_slug TEXT NOT NULL,
        question_id TEXT NOT NULL,
        difficulty TEXT NOT NULL,
        selected_index INTEGER NOT NULL,
        is_correct INTEGER NOT NULL,
        confidence_quality INTEGER NOT NULL DEFAULT 4,
        attempted_at TEXT NOT NULL
      )
    ''');
    await db.execute(
      'CREATE INDEX idx_quiz_attempts_lesson ON quiz_attempts (lesson_slug)',
    );

    await db.execute('''
      CREATE TABLE sm2_cards (
        card_id TEXT PRIMARY KEY,
        lesson_slug TEXT NOT NULL,
        card_type TEXT NOT NULL,
        prompt TEXT NOT NULL,
        answer TEXT NOT NULL,
        latex TEXT,
        repetitions INTEGER NOT NULL DEFAULT 0,
        interval_days INTEGER NOT NULL DEFAULT 0,
        ease_factor REAL NOT NULL DEFAULT 2.5,
        next_review_at TEXT NOT NULL,
        last_reviewed_at TEXT,
        last_quality INTEGER NOT NULL DEFAULT 4
      )
    ''');
    await db.execute(
      'CREATE INDEX idx_sm2_cards_due ON sm2_cards (next_review_at)',
    );
    await db.execute(
      'CREATE INDEX idx_sm2_cards_lesson ON sm2_cards (lesson_slug)',
    );

    await db.execute('''
      CREATE TABLE lesson_notes (
        lesson_slug TEXT PRIMARY KEY,
        content TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    await db.execute('''
      CREATE TABLE study_days (
        day_key TEXT PRIMARY KEY,
        actions_count INTEGER NOT NULL DEFAULT 0
      )
    ''');

    await db.execute('''
      CREATE TABLE app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    ''');

    await _createActiveSessionsTable(db);
  }

  static Future<void> _onUpgrade(
    Database db,
    int oldVersion,
    int newVersion,
  ) async {
    if (oldVersion < 2) {
      await _createActiveSessionsTable(db);
    }
  }

  static Future<void> _createActiveSessionsTable(Database db) async {
    await db.execute('''
      CREATE TABLE IF NOT EXISTS active_lesson_sessions (
        lesson_id TEXT PRIMARY KEY,
        module_id TEXT NOT NULL,
        module_number INTEGER NOT NULL DEFAULT 1,
        lesson_title TEXT NOT NULL,
        phase TEXT NOT NULL,
        current_index INTEGER NOT NULL DEFAULT 0,
        total_steps INTEGER NOT NULL DEFAULT 1,
        missed_queue TEXT NOT NULL DEFAULT '',
        session_xp INTEGER NOT NULL DEFAULT 0,
        correct_count INTEGER NOT NULL DEFAULT 0,
        combo INTEGER NOT NULL DEFAULT 0,
        last_updated TEXT NOT NULL
      )
    ''');
  }

  // ---- Lesson Progress ----

  Future<Map<String, LessonProgress>> getAllLessonProgress() async {
    final db = await database;
    final rows = await db.query('lesson_progress');
    return {
      for (final row in rows)
        row['lesson_slug'] as String: LessonProgress.fromMap(row),
    };
  }

  Future<void> upsertLessonProgress(LessonProgress progress) async {
    final db = await database;
    await db.insert(
      'lesson_progress',
      progress.toMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  // ---- Quiz Attempts ----

  Future<List<QuizAttempt>> getAllQuizAttempts() async {
    final db = await database;
    final rows = await db.query('quiz_attempts', orderBy: 'attempted_at ASC');
    return rows.map(QuizAttempt.fromMap).toList();
  }

  Future<List<QuizAttempt>> getQuizAttemptsForLesson(String slug) async {
    final db = await database;
    final rows = await db.query(
      'quiz_attempts',
      where: 'lesson_slug = ?',
      whereArgs: [slug],
      orderBy: 'attempted_at ASC',
    );
    return rows.map(QuizAttempt.fromMap).toList();
  }

  Future<void> insertQuizAttempt(QuizAttempt attempt) async {
    final db = await database;
    await db.insert('quiz_attempts', attempt.toMap());
  }

  // ---- SM-2 Cards ----

  Future<List<Sm2Card>> getAllSm2Cards() async {
    final db = await database;
    final rows = await db.query('sm2_cards', orderBy: 'next_review_at ASC');
    return rows.map(Sm2Card.fromMap).toList();
  }

  Future<List<Sm2Card>> getSm2CardsForLesson(String slug) async {
    final db = await database;
    final rows = await db.query(
      'sm2_cards',
      where: 'lesson_slug = ?',
      whereArgs: [slug],
    );
    return rows.map(Sm2Card.fromMap).toList();
  }

  Future<void> upsertSm2Card(Sm2Card card) async {
    final db = await database;
    await db.insert(
      'sm2_cards',
      card.toMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<void> upsertSm2CardsBatch(List<Sm2Card> cards) async {
    if (cards.isEmpty) return;
    final db = await database;
    final batch = db.batch();
    for (final c in cards) {
      batch.insert(
        'sm2_cards',
        c.toMap(),
        conflictAlgorithm: ConflictAlgorithm.ignore,
      );
    }
    await batch.commit(noResult: true);
  }

  // ---- Notes ----

  Future<Map<String, LessonNote>> getAllNotes() async {
    final db = await database;
    final rows = await db.query('lesson_notes');
    return {
      for (final row in rows)
        row['lesson_slug'] as String: LessonNote.fromMap(row),
    };
  }

  Future<LessonNote?> getNote(String slug) async {
    final db = await database;
    final rows = await db.query(
      'lesson_notes',
      where: 'lesson_slug = ?',
      whereArgs: [slug],
      limit: 1,
    );
    if (rows.isEmpty) return null;
    return LessonNote.fromMap(rows.first);
  }

  Future<void> upsertNote(LessonNote note) async {
    final db = await database;
    await db.insert(
      'lesson_notes',
      note.toMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  // ---- Study Days (Streak) ----

  Future<List<StudyDayRecord>> getAllStudyDays() async {
    final db = await database;
    final rows = await db.query('study_days', orderBy: 'day_key ASC');
    return rows.map(StudyDayRecord.fromMap).toList();
  }

  Future<void> incrementStudyDay(String dayKey) async {
    final db = await database;
    await db.rawInsert(
      '''
      INSERT INTO study_days (day_key, actions_count) VALUES (?, 1)
      ON CONFLICT(day_key) DO UPDATE SET actions_count = actions_count + 1
      ''',
      [dayKey],
    );
  }

  // ---- Settings ----

  Future<Map<String, String>> getAllSettings() async {
    final db = await database;
    final rows = await db.query('app_settings');
    return {
      for (final row in rows) row['key'] as String: row['value'] as String,
    };
  }

  Future<void> setSetting(String key, String value) async {
    final db = await database;
    await db.insert(
      'app_settings',
      {'key': key, 'value': value},
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  // ---- Active Lesson Sessions (Mid-Lesson Checkpointing) ----

  Future<Map<String, ActiveLessonSession>> getAllActiveSessions() async {
    final db = await database;
    final rows = await db.query(
      'active_lesson_sessions',
      orderBy: 'last_updated DESC',
    );
    return {
      for (final row in rows)
        row['lesson_id'] as String: ActiveLessonSession.fromMap(row),
    };
  }

  Future<void> upsertActiveSession(ActiveLessonSession session) async {
    final db = await database;
    await db.insert(
      'active_lesson_sessions',
      session.toMap(),
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<void> deleteActiveSession(String lessonId) async {
    final db = await database;
    await db.delete(
      'active_lesson_sessions',
      where: 'lesson_id = ?',
      whereArgs: [lessonId],
    );
  }

  // ---- Full Export / Atomic Import ----

  Future<Map<String, dynamic>> exportPayload() async {
    final db = await database;
    final progress = await db.query('lesson_progress', orderBy: 'lesson_slug ASC');
    final attempts = await db.query('quiz_attempts', orderBy: 'id ASC');
    final cards = await db.query('sm2_cards', orderBy: 'card_id ASC');
    final notes = await db.query('lesson_notes', orderBy: 'lesson_slug ASC');
    final days = await db.query('study_days', orderBy: 'day_key ASC');
    final sessions = await db.query(
      'active_lesson_sessions',
      orderBy: 'lesson_id ASC',
    );
    final settings = await db.query(
      'app_settings',
      where: "key != 'github_pat'",
      orderBy: 'key ASC',
    );

    return {
      'lessonProgress': progress,
      'quizAttempts': attempts,
      'sm2Cards': cards,
      'lessonNotes': notes,
      'studyDays': days,
      'activeSessions': sessions,
      'settings': settings,
    };
  }

  Future<void> importPayloadAtomically(Map<String, dynamic> payload) async {
    final db = await database;
    await db.transaction((txn) async {
      await txn.delete('lesson_progress');
      await txn.delete('quiz_attempts');
      await txn.delete('sm2_cards');
      await txn.delete('lesson_notes');
      await txn.delete('study_days');
      await txn.delete('active_lesson_sessions');
      await txn.delete('app_settings');

      Future<void> insertRows(String table, String key) async {
        final raw = payload[key];
        if (raw is! List) return;
        for (final item in raw) {
          if (item is Map<String, dynamic>) {
            await txn.insert(
              table,
              item,
              conflictAlgorithm: ConflictAlgorithm.replace,
            );
          }
        }
      }

      await insertRows('lesson_progress', 'lessonProgress');
      await insertRows('quiz_attempts', 'quizAttempts');
      await insertRows('sm2_cards', 'sm2Cards');
      await insertRows('lesson_notes', 'lessonNotes');
      await insertRows('study_days', 'studyDays');
      await insertRows('active_lesson_sessions', 'activeSessions');
      await insertRows('app_settings', 'settings');
    });
  }

  Future<void> resetAllProgress() async {
    final db = await database;
    await db.transaction((txn) async {
      await txn.delete('lesson_progress');
      await txn.delete('quiz_attempts');
      await txn.delete('sm2_cards');
      await txn.delete('lesson_notes');
      await txn.delete('study_days');
      await txn.delete('active_lesson_sessions');
    });
  }

  Future<void> close() async {
    await _db?.close();
    _db = null;
  }
}
