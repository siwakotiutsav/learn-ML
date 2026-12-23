import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/data/course_repository.dart';
import 'package:ml_mastery/data/database_service.dart';
import 'package:ml_mastery/main.dart';
import 'package:ml_mastery/services/sound_service.dart';
import 'package:ml_mastery/state/app_controller.dart';
import 'package:ml_mastery/ui/widgets/curriculum_sidebar.dart';
import 'package:ml_mastery/ui/widgets/duolingo_top_bar.dart';
import 'package:ml_mastery/ui/widgets/ml_mascot.dart';

import 'course_loader_test.dart';

void main() {
  group('ML Mastery v2.0.0 Offline Launch & Responsive Duolingo-Style UI', () {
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
      'Windows Desktop / Tablet split-view renders Winding Skill-Tree, Top Bar, Mascot, Guidebook, and Settings',
      (tester) async {
        tester.view.physicalSize = const Size(1366, 900);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);

        await tester.pumpWidget(MlMasteryApp(controller: controller));
        await tester.pump(const Duration(milliseconds: 300));

        // Sticky Top Bar, Winding Skill-Tree Home, Mascot, and Persistent Sidebar
        expect(find.byType(DuolingoTopBar), findsOneWidget);
        expect(find.byType(MlMascot), findsWidgets);
        expect(find.text('ML Mastery Path'), findsOneWidget);
        expect(find.text('13-Module Curriculum'), findsOneWidget);
        expect(find.text('START'), findsOneWidget);
        expect(find.text('GUIDEBOOK'), findsWidgets);

        // Search offline for Linear Regression in persistent sidebar & open Guidebook
        await tester.enterText(
          find.widgetWithText(TextField, 'Instant offline search...'),
          'linear regression',
        );
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 120)));
        await tester.pump(const Duration(milliseconds: 300));
        final sidebarHit = find.descendant(
          of: find.byType(CurriculumSidebar),
          matching: find.text('Linear Regression'),
        );
        expect(sidebarHit, findsWidgets);
        await tester.tap(sidebarHit.first);
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 120)));
        await tester.pump(const Duration(milliseconds: 350));
        await tester.pump(const Duration(milliseconds: 250));

        // Verify Guidebook sections, offline LaTeX formulas, NumPy/Sklearn toggle, and inline Scratchpad
        expect(find.text('1. Core Intuition & Real-World Motivation'), findsOneWidget);
        expect(find.text('2. Mathematical Derivation & Key Formulas'), findsOneWidget);
        expect(find.text('3. Concrete Worked Examples'), findsOneWidget);
        expect(find.text('From-Scratch NumPy'), findsOneWidget);
        expect(find.text('Scikit-Learn'), findsOneWidget);

        await tester.ensureVisible(find.text('Scikit-Learn'));
        await tester.pump(const Duration(milliseconds: 150));
        await tester.tap(find.text('Scikit-Learn'));
        await tester.pump(const Duration(milliseconds: 200));
        expect(find.textContaining('LinearRegression'), findsWidgets);

        // Open collapsible per-lesson scratchpad drawer
        await tester.ensureVisible(find.text('Scratchpad'));
        await tester.pump(const Duration(milliseconds: 150));
        await tester.tap(find.text('Scratchpad'));
        await tester.pump(const Duration(milliseconds: 200));
        expect(find.text('Lesson Scratchpad'), findsOneWidget);

        // Navigate to Algorithm Comparison Matrix
        await tester.tap(find.text('Compare'));
        await tester.pump(const Duration(milliseconds: 250));
        expect(find.text('Algorithm Comparison Matrix'), findsOneWidget);

        // Navigate to Settings & verify v2.0.0 Sound Effects, Daily XP Goal, and SHA-256 backup
        await tester.tap(find.text('Settings'));
        await tester.pump(const Duration(milliseconds: 250));
        expect(find.text('Sound Effects'), findsOneWidget);
        expect(find.text('Daily XP Goal'), findsOneWidget);
        expect(find.text('Export Progress (.json)'), findsOneWidget);
        expect(find.text('Import Progress (.json)'), findsOneWidget);
        expect(find.textContaining('v2.0.1'), findsOneWidget);
      },
    );

    testWidgets(
      'Android Phone layout renders Bottom NavigationBar, Sticky Top Bar, and launches Gamified Lesson Runner',
      (tester) async {
        tester.view.physicalSize = const Size(412, 915);
        tester.view.devicePixelRatio = 1.0;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);

        await tester.pumpWidget(MlMasteryApp(controller: controller));
        await tester.pump(const Duration(milliseconds: 300));

        // Bottom NavigationBar active on phones (no NavigationRail)
        expect(find.byType(NavigationBar), findsOneWidget);
        expect(find.byType(NavigationRail), findsNothing);
        expect(find.byType(DuolingoTopBar), findsOneWidget);
        expect(find.text('ML Mastery Path'), findsOneWidget);

        // Launch the active interactive lesson via Continue Path -> Phase 1 (Learn) first!
        await tester.tap(find.text('Continue Path'));
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 80)));
        await tester.pump(const Duration(milliseconds: 450));
        await tester.pump(const Duration(milliseconds: 300));

        // Verify Phase 1 Learn cards appear BEFORE the quiz
        expect(find.textContaining('LEARN  •  CARD 1 OF'), findsOneWidget);
        expect(find.text('GOT IT → NEXT'), findsOneWidget);
        expect(find.text('Skip to Quiz'), findsOneWidget);
        expect(find.text('CHECK ANSWER'), findsNothing);

        // Advance one Learn card via tactile button
        await tester.tap(find.text('GOT IT → NEXT'));
        await tester.pump(const Duration(milliseconds: 200));
        await tester.pump(const Duration(milliseconds: 250));
        expect(find.textContaining('CARD 2 OF'), findsOneWidget);

        // Skip to Phase 2 Practice Quiz
        await tester.tap(find.text('Skip to Quiz'));
        await tester.pump(const Duration(milliseconds: 350));
        expect(find.text('CHECK ANSWER'), findsOneWidget);
        expect(find.byTooltip('Review Notes'), findsOneWidget);
        expect(find.byType(MlMascot), findsWidgets);

        // Tap Review Notes book icon to peek at Learn cards mid-quiz
        await tester.tap(find.byTooltip('Review Notes'));
        await tester.pump(const Duration(milliseconds: 350));
        expect(find.text('Quick Review Notes'), findsOneWidget);
      },
    );
  });
}
