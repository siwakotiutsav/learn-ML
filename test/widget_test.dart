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
  group('ML Mastery v2.1.0 Offline Launch, MLMascot, Interleaved Teach->Quiz & Settings Updates', () {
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
      'Windows Desktop / Tablet split-view renders Winding Skill-Tree, MLMascot, Guidebook, and Manual Updates in Settings',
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

        expect(find.text('1. Core Intuition & Real-World Motivation'), findsOneWidget);
        expect(find.text('2. Mathematical Derivation & Key Formulas'), findsOneWidget);
        expect(find.text('3. Concrete Worked Examples'), findsOneWidget);

        // Navigate to Settings & verify v2.1.0 Manual App Updates + Sound + SHA-256 Backup
        await tester.tap(find.text('Settings'));
        await tester.pump(const Duration(milliseconds: 300));
        expect(find.text('App Updates'), findsOneWidget);
        expect(find.text('Check for Updates'), findsOneWidget);
        expect(find.textContaining('v2.1.0'), findsWidgets);
        expect(find.text('Sound Effects'), findsOneWidget);
        expect(find.text('Export Progress (.json)'), findsOneWidget);
      },
    );

    testWidgets(
      'Android Phone layout runs interleaved Micro-Teach -> Quick Check loop, Skip Teach toggle, and Cheat Sheet peek',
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

        // Launch interleaved lesson -> Micro-Teach 1 appears first!
        await tester.tap(find.text('Continue Path'));
        await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 100)));
        await tester.pump(const Duration(milliseconds: 450));
        await tester.pump(const Duration(milliseconds: 250));

        expect(find.textContaining('MICRO-TEACH'), findsOneWidget);
        expect(find.text('GOT IT — TRY IT NOW →'), findsOneWidget);
        expect(find.text('Skip Teach'), findsOneWidget);
        expect(find.byTooltip('Cheat Sheet'), findsOneWidget);

        // Tap "GOT IT — TRY IT NOW →" -> immediately transitions into Quick Check 1!
        await tester.tap(find.text('GOT IT — TRY IT NOW →'));
        await tester.pump(const Duration(milliseconds: 350));
        expect(find.textContaining('QUICK CHECK'), findsOneWidget);
        expect(find.text('CHECK ANSWER'), findsOneWidget);

        // Tap Cheat Sheet book icon mid-quiz -> opens Lesson Cheat Sheet without losing quiz progress
        await tester.tap(find.byTooltip('Cheat Sheet'));
        await tester.pump(const Duration(milliseconds: 250));
        await tester.pump(const Duration(milliseconds: 400));
        expect(find.text('Lesson Cheat Sheet'), findsOneWidget);

        // Close Cheat Sheet -> still on the exact same Quick Check!
        await tester.tap(find.byTooltip('Close Cheat Sheet'));
        await tester.pump(const Duration(milliseconds: 400));
        expect(find.text('CHECK ANSWER'), findsOneWidget);
      },
    );
  });
}
