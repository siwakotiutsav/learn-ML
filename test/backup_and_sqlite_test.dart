import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/data/database_service.dart';
import 'package:ml_mastery/engine/backup_service.dart';
import 'package:ml_mastery/engine/sm2_scheduler.dart';
import 'package:ml_mastery/models/user_progress.dart';

void main() {
  group('SHA-256 BackupService & SQLite Round-Trip', () {
    late DatabaseService db;

    setUp(() async {
      db = await DatabaseService.openInMemoryForTesting();
    });

    tearDown(() async {
      await db.close();
    });

    test('exports SHA-256 verified JSON and restores all SQLite tables atomically', () async {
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

      // Verify SHA-256 & restore
      final bundle = BackupService.decodeAndVerify(exported);
      expect(bundle.schemaVersion, 1);
      expect(bundle.sha256Hex.length, 64);
      await db.importPayloadAtomically(bundle.payload);

      final restoredProgress = await db.getAllLessonProgress();
      final restoredCards = await db.getAllSm2Cards();
      final restoredNotes = await db.getAllNotes();
      final restoredSettings = await db.getAllSettings();
      final restoredDays = await db.getAllStudyDays();

      expect(restoredProgress['linear-regression']?.masteryScore, 84.5);
      expect(restoredCards.single.intervalDays, 4);
      expect(
        restoredNotes['linear-regression']?.content,
        'Remember to standardize before Ridge/Lasso!',
      );
      expect(restoredSettings['theme_mode'], 'light');
      expect(restoredDays.single.dayKey, '2026-12-21');
    });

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
