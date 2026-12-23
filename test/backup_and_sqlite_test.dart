import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/data/database_service.dart';
import 'package:ml_mastery/engine/backup_service.dart';
import 'package:ml_mastery/engine/sm2_scheduler.dart';
import 'package:ml_mastery/models/user_progress.dart';

void main() {
  group('SHA-256 BackupService, ActiveLessonSession & SQLite Round-Trip', () {
    late DatabaseService db;

    setUp(() async {
      db = await DatabaseService.openInMemoryForTesting();
    });

    tearDown(() async {
      await db.close();
    });

    test('persists, updates, and clears mid-lesson ActiveLessonSession checkpoints',
        () async {
      final now = DateTime.utc(2026, 12, 22, 18, 30);
      final session = ActiveLessonSession(
        moduleId: 'supervised-learning',
        moduleNumber: 6,
        lessonId: 'linear-regression',
        lessonTitle: 'Linear Regression',
        phase: 'quiz',
        currentIndex: 3,
        totalSteps: 9,
        missedQueue: const ['linear-regression::ex::1'],
        sessionXp: 25,
        correctCount: 2,
        combo: 1,
        lastUpdated: now,
      );

      await db.upsertActiveSession(session);
      final loaded = await db.getAllActiveSessions();
      expect(loaded['linear-regression'], isNotNull);
      expect(loaded['linear-regression']!.currentIndex, 3);
      expect(loaded['linear-regression']!.phase, 'quiz');
      expect(
        loaded['linear-regression']!.missedQueue,
        ['linear-regression::ex::1'],
      );
      expect(loaded['linear-regression']!.sessionXp, 25);

      await db.deleteActiveSession('linear-regression');
      expect((await db.getAllActiveSessions()), isEmpty);
    });

    test(
      'exports SHA-256 verified JSON and restores all SQLite tables atomically (including mid-lesson checkpoints)',
      () async {
        final now = DateTime.utc(2026, 12, 21, 15, 0);

        await db.upsertLessonProgress(
          LessonProgress(
            lessonSlug: 'linear-regression',
            moduleId: 'supervised-learning',
            isRead: true,
            masteryScore: 84.5,
            confidenceAvg: 0.9,
            quizAttemptCount: 4,
            quizCorrectCount: 4,
            lastStudiedAt: now,
          ),
        );
        await db.insertQuizAttempt(
          QuizAttempt(
            lessonSlug: 'linear-regression',
            questionId: 'q-1',
            difficulty: 'beginner',
            selectedIndex: 1,
            isCorrect: true,
            confidenceQuality: 5,
            attemptedAt: now,
          ),
        );
        final card = Sm2Scheduler.schedule(
          Sm2Scheduler.createInitialCard(
            cardId: 'linear-regression::fc::1',
            lessonSlug: 'linear-regression',
            cardType: 'flashcard',
            prompt: 'Normal Equation',
            answer: '(X^T X)^-1 X^T y',
            now: now,
          ),
          ReviewRating.easy,
          now: now,
        );
        await db.upsertSm2Card(card);
        await db.upsertNote(
          LessonNote(
            lessonSlug: 'linear-regression',
            content: 'Remember to standardize before Ridge/Lasso!',
            updatedAt: now,
          ),
        );
        await db.upsertActiveSession(
          ActiveLessonSession(
            moduleId: 'ml-fundamentals',
            moduleNumber: 1,
            lessonId: 'ml-introduction',
            lessonTitle: 'Introduction to Machine Learning',
            phase: 'quiz',
            currentIndex: 2,
            totalSteps: 8,
            missedQueue: const ['ml-introduction::ex::0'],
            sessionXp: 15,
            correctCount: 1,
            combo: 0,
            lastUpdated: now,
          ),
        );
        await db.incrementStudyDay('2026-12-21');
        await db.setSetting('theme_mode', 'light');

        final exported = BackupService.encodeBackup(
          await db.exportPayload(),
          exportedAt: now,
        );

        // Wipe database completely
        await db.resetAllProgress();
        await db.setSetting('theme_mode', 'dark');
        expect((await db.getAllLessonProgress()), isEmpty);
        expect((await db.getAllNotes()), isEmpty);
        expect((await db.getAllActiveSessions()), isEmpty);

        // Verify SHA-256 & restore
        final bundle = BackupService.decodeAndVerify(exported);
        expect(bundle.schemaVersion, 1);
        expect(bundle.appVersion, '3.0.0');
        expect(bundle.sha256Hex.length, 64);
        await db.importPayloadAtomically(bundle.payload);

        final restoredProgress = await db.getAllLessonProgress();
        final restoredCards = await db.getAllSm2Cards();
        final restoredNotes = await db.getAllNotes();
        final restoredSessions = await db.getAllActiveSessions();
        final restoredSettings = await db.getAllSettings();
        final restoredDays = await db.getAllStudyDays();

        expect(restoredProgress['linear-regression']?.masteryScore, 84.5);
        expect(restoredCards.single.intervalDays, 4);
        expect(
          restoredNotes['linear-regression']?.content,
          'Remember to standardize before Ridge/Lasso!',
        );
        expect(restoredSessions['ml-introduction']?.currentIndex, 2);
        expect(
          restoredSessions['ml-introduction']?.missedQueue,
          ['ml-introduction::ex::0'],
        );
        expect(restoredSettings['theme_mode'], 'light');
        expect(restoredDays.single.dayKey, '2026-12-21');
      },
    );

    test('rejects tampered backup payload with BackupVerificationException', () {
      final payload = {
        'lessonProgress': [
          {'lesson_slug': 'pca', 'mastery_score': 50.0},
        ],
      };
      final validJson = BackupService.encodeBackup(payload);
      final tamperedMap = jsonDecode(validJson) as Map<String, dynamic>;
      ((tamperedMap['payload'] as Map<String, dynamic>)['lessonProgress']
          as List)[0]['mastery_score'] = 100.0;

      expect(
        () => BackupService.decodeAndVerify(jsonEncode(tamperedMap)),
        throwsA(isA<BackupVerificationException>()),
      );
    });

    test('rejects invalid JSON and unsupported schema versions', () {
      expect(
        () => BackupService.decodeAndVerify('{not valid json'),
        throwsA(isA<BackupVerificationException>()),
      );

      final badSchema = jsonEncode({
        'schemaVersion': 999,
        'sha256': 'a' * 64,
        'payload': <String, dynamic>{},
      });
      expect(
        () => BackupService.decodeAndVerify(badSchema),
        throwsA(isA<BackupVerificationException>()),
      );
    });
  });
}
