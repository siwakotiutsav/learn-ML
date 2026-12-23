import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/data/course_repository.dart';
import 'package:ml_mastery/data/database_service.dart';
import 'package:ml_mastery/engine/exercise_generator.dart';
import 'package:ml_mastery/main.dart';
import 'package:ml_mastery/models/user_progress.dart';
import 'package:ml_mastery/services/sound_service.dart';
import 'package:ml_mastery/state/app_controller.dart';
import 'package:ml_mastery/ui/widgets/curriculum_sidebar.dart';
import 'package:ml_mastery/ui/widgets/duolingo_top_bar.dart';
import 'package:ml_mastery/ui/widgets/ml_mascot.dart';

import 'course_loader_test.dart';

void main() {
  group(
    'ML Mastery v3.0.0 Theme, MLMascot, Mid-Lesson Resume, Mistake Loop & Zero-Token Updates',
    () {
      late DatabaseService db;
      late AppController controller;

      setUp(() async {
        db = await DatabaseService.openInMemoryForTesting();
        controller = AppController(
          repository: CourseRepository(bundle: DiskAssetBundle()),
          database: db,
          soundService: SoundService(enabled: true, headlessMode: true),
        );
        await controller.initialize();
      });

      tearDown(() async {
        controller.dispose();
        await db.close();
      });

      testWidgets(
        'Windows Desktop / Tablet split-view renders Game-Map Skill Tree, MLMascot, Guidebook, and Zero-Token Settings Updates',
        (tester) async {
          tester.view.physicalSize = const Size(1366, 900);
          tester.view.devicePixelRatio = 1.0;
          addTearDown(tester.view.resetPhysicalSize);
          addTearDown(tester.view.resetDevicePixelRatio);

          await tester.pumpWidget(MlMasteryApp(controller: controller));
          await tester.pump(const Duration(milliseconds: 300));

          // Sticky Top Bar, Winding Skill-Tree Home, MLMascot, and Persistent Sidebar
          expect(find.byType(DuolingoTopBar), findsOneWidget);
          expect(find.byType(MLMascot), findsWidgets);
          expect(find.text('ML Mastery Path'), findsOneWidget);
          expect(find.text('Practice Weak Concepts'), findsOneWidget);
          expect(find.text('13-Module Curriculum'), findsOneWidget);
          expect(find.text('START'), findsOneWidget);
          expect(find.text('GUIDEBOOK'), findsWidgets);

          // Search offline for Linear Regression in persistent sidebar & open Guidebook
          await tester.enterText(
            find.widgetWithText(TextField, 'Instant offline search...'),
            'linear regression',
          );
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 120)),
          );
          await tester.pump(const Duration(milliseconds: 300));
          final sidebarHit = find.descendant(
            of: find.byType(CurriculumSidebar),
            matching: find.text('Linear Regression'),
          );
          expect(sidebarHit, findsWidgets);
          await tester.tap(sidebarHit.first);
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 120)),
          );
          await tester.pump(const Duration(milliseconds: 350));
          await tester.pump(const Duration(milliseconds: 250));

          expect(
            find.text('1. Core Intuition & Real-World Motivation'),
            findsOneWidget,
          );
          expect(
            find.text('2. Mathematical Derivation & Key Formulas'),
            findsOneWidget,
          );
          expect(find.text('3. Concrete Worked Examples'), findsOneWidget);

          // Navigate to Settings & verify v3.0.0 Zero-Token Public Updates (NO PAT field!)
          await tester.tap(find.text('Settings'));
          await tester.pump(const Duration(milliseconds: 300));
          expect(find.text('App Updates'), findsOneWidget);
          expect(find.text('Check for Updates'), findsOneWidget);
          expect(
            find.text('Check for updates on launch (when online)'),
            findsOneWidget,
          );
          expect(find.textContaining('v3.0.0'), findsWidgets);
          expect(
            find.textContaining('siwakotiutsav/ml-mastery-releases'),
            findsOneWidget,
          );
          expect(find.textContaining('Personal Access Token'), findsNothing);
          expect(find.textContaining('github_pat'), findsNothing);
          expect(find.text('Sound Effects'), findsOneWidget);
          expect(find.text('Export Progress (.json)'), findsOneWidget);
        },
      );

      testWidgets(
        'Android Phone runs interleaved Teach -> Check loop, checkpoints mid-lesson to SQLite, shows Continue banner & resumes at exact step',
        (tester) async {
          tester.view.physicalSize = const Size(412, 915);
          tester.view.devicePixelRatio = 1.0;
          addTearDown(tester.view.resetPhysicalSize);
          addTearDown(tester.view.resetDevicePixelRatio);

          await tester.pumpWidget(MlMasteryApp(controller: controller));
          await tester.pump(const Duration(milliseconds: 300));

          expect(find.byType(NavigationBar), findsOneWidget);
          expect(find.byType(NavigationRail), findsNothing);
          expect(find.byType(MLMascot), findsWidgets);

          // Launch interleaved lesson -> Micro-Teach 1 appears first
          await tester.tap(find.text('Continue Path'));
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 120)),
          );
          await tester.pump(const Duration(milliseconds: 450));
          await tester.pump(const Duration(milliseconds: 250));

          expect(find.textContaining('MICRO-TEACH'), findsOneWidget);
          expect(find.text('GOT IT — TRY IT NOW →'), findsOneWidget);
          expect(find.text('Skip Teach'), findsOneWidget);
          expect(find.byTooltip('Cheat Sheet'), findsOneWidget);

          // Tap "GOT IT — TRY IT NOW →" -> moves to Step 2 (Quick Check 1) & saves SQLite checkpoint!
          await tester.tap(find.text('GOT IT — TRY IT NOW →'));
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 100)),
          );
          await tester.pump(const Duration(milliseconds: 350));
          expect(find.textContaining('QUICK CHECK'), findsOneWidget);
          expect(find.text('CHECK ANSWER'), findsOneWidget);
          expect(controller.mostRecentActiveSession, isNotNull);
          expect(controller.mostRecentActiveSession!.currentIndex, 1);

          // Tap Cheat Sheet book icon mid-quiz -> opens Lesson Cheat Sheet without losing progress
          await tester.tap(find.byTooltip('Cheat Sheet'));
          await tester.pump(const Duration(milliseconds: 250));
          await tester.pump(const Duration(milliseconds: 400));
          expect(find.text('Lesson Cheat Sheet'), findsOneWidget);

          // Close Cheat Sheet -> still on the exact same Quick Check!
          await tester.tap(find.byTooltip('Close Cheat Sheet'));
          await tester.pump(const Duration(milliseconds: 400));
          expect(find.text('CHECK ANSWER'), findsOneWidget);

          // Leave lesson mid-way -> Home Skill Tree displays "Continue where you left off"!
          await tester.tap(find.byTooltip('Save & exit lesson'));
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 250)),
          );
          await tester.pump(const Duration(milliseconds: 450));
          await tester.pump(const Duration(milliseconds: 250));
          expect(find.text('CONTINUE WHERE YOU LEFT OFF'), findsOneWidget);

          // Tap Resume on the banner -> automatically resumes at Step 2 with resume chip!
          await tester.tap(find.text('RESUME').first);
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 200)),
          );
          await tester.pump(const Duration(milliseconds: 450));
          await tester.pump(const Duration(milliseconds: 250));
          expect(find.textContaining('Resumed at Step 2 of'), findsOneWidget);
          expect(find.text('CHECK ANSWER'), findsOneWidget);
        },
      );

      testWidgets(
        'Mistake Review Loop resumes directly into Mistake Review when missed questions are queued',
        (tester) async {
          tester.view.physicalSize = const Size(412, 915);
          tester.view.devicePixelRatio = 1.0;
          addTearDown(tester.view.resetPhysicalSize);
          addTearDown(tester.view.resetDevicePixelRatio);

          final firstNode =
              controller.sitemap.modules.first.allLessonNodes.first;
          final lesson = await tester.runAsync(
            () => controller.repository.loadLesson(firstNode.slug),
          );
          final steps = ExerciseGenerator.buildInterleavedSteps(lesson!);
          final firstPracticeId = steps
              .firstWhere((s) => s.exercise != null)
              .exercise!
              .id;
          // Seed a checkpoint right at the end with 1 missed exercise queued
          await tester.runAsync(
            () => controller.saveActiveLessonSession(
              ActiveLessonSession(
                moduleId: lesson.moduleId,
                moduleNumber: lesson.moduleNumber,
                lessonId: lesson.slug,
                lessonTitle: lesson.title,
                phase: 'quiz',
                currentIndex: steps.length,
                totalSteps: steps.length,
                missedQueue: [firstPracticeId],
                sessionXp: 40,
                correctCount: 5,
                combo: 0,
                lastUpdated: DateTime.now().toUtc(),
              ),
            ),
          );

          await tester.pumpWidget(MlMasteryApp(controller: controller));
          await tester.pump(const Duration(milliseconds: 300));
          expect(find.text('CONTINUE WHERE YOU LEFT OFF'), findsOneWidget);

          await tester.tap(find.text('RESUME').first);
          await tester.runAsync(
            () => Future<void>.delayed(const Duration(milliseconds: 120)),
          );
          await tester.pump(const Duration(milliseconds: 450));
          await tester.pump(const Duration(milliseconds: 250));

          expect(find.textContaining('MISTAKE REVIEW'), findsWidgets);
        },
      );
    },
  );
}
