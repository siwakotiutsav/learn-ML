import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:ml_mastery/data/course_repository.dart';
import 'package:ml_mastery/data/database_service.dart';
import 'package:ml_mastery/main.dart';
import 'package:ml_mastery/state/app_controller.dart';

import 'course_loader_test.dart';

void main() {
  group('Offline App Launch & Responsive Phone / Desktop UI Verification', () {
    late DatabaseService db;
    late AppController controller;

    setUp(() async {
      db = await DatabaseService.openInMemoryForTesting();
      controller = AppController(
        repository: CourseRepository(bundle: DiskAssetBundle()),
        database: db,
      );
      await controller.initialize();
    });

    tearDown(() async {
      await db.close();
    });

    testWidgets('Windows Desktop / Tablet split-view renders sidebar, dashboard, LaTeX, code, and scratchpad', (tester) async {
      tester.view.physicalSize = const Size(1366, 900);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      await tester.pumpWidget(MlMasteryApp(controller: controller));
      await tester.pumpAndSettle();

      // Smart Home Dashboard & persistent sidebar
      expect(find.text('ML Mastery Studio'), findsOneWidget);
      expect(find.text('13-Module Curriculum'), findsOneWidget);
      expect(find.text('NEXT BEST LESSON'), findsOneWidget);
      expect(find.text('DUE FOR REVIEW (SM-2)'), findsOneWidget);
      expect(find.text('WEAKEST TOPIC DRILL'), findsOneWidget);
      expect(find.text('13-Module Mastery Heatmap'), findsOneWidget);

      // Search offline for Linear Regression in persistent sidebar & open it
      await tester.enterText(
        find.widgetWithText(TextField, 'Instant offline search...'),
        'linear regression',
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Linear Regression').first);
      await tester.pumpAndSettle();

      // Verify Lesson sections, offline LaTeX formulas, NumPy/Sklearn toggle, and inline Scratchpad
      expect(find.text('1. Core Intuition & Real-World Motivation'), findsOneWidget);
      expect(find.text('2. Mathematical Derivation & Key Formulas'), findsOneWidget);
      expect(find.text('3. Concrete Worked Examples'), findsOneWidget);
      expect(find.text('From-Scratch NumPy'), findsOneWidget);
      expect(find.text('Scikit-Learn'), findsOneWidget);

      // Scroll to Worked Examples and toggle Scikit-Learn tab
      await tester.ensureVisible(find.text('Scikit-Learn'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Scikit-Learn'));
      await tester.pumpAndSettle();
      expect(find.textContaining('LinearRegression'), findsWidgets);

      // Scroll back up to top bar and open collapsible per-lesson scratchpad drawer
      await tester.ensureVisible(find.text('Scratchpad'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Scratchpad'));
      await tester.pumpAndSettle();
      expect(find.text('Lesson Scratchpad'), findsOneWidget);

      // Navigate to Algorithm Comparison Matrix
      await tester.tap(find.text('Compare'));
      await tester.pumpAndSettle();
      expect(find.text('Algorithm Comparison Matrix'), findsOneWidget);

      // Navigate to Settings & verify offline SHA-256 export/import buttons
      await tester.tap(find.text('Settings'));
      await tester.pumpAndSettle();
      expect(find.text('Export Progress (.json)'), findsOneWidget);
      expect(find.text('Import Progress (.json)'), findsOneWidget);
    });

    testWidgets('Android Phone layout renders touch-friendly Bottom NavigationBar', (tester) async {
      tester.view.physicalSize = const Size(412, 915);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      await tester.pumpWidget(MlMasteryApp(controller: controller));
      await tester.pumpAndSettle();

      // Bottom NavigationBar active on phones (no NavigationRail)
      expect(find.byType(NavigationBar), findsOneWidget);
      expect(find.byType(NavigationRail), findsNothing);
      expect(find.text('ML Mastery Studio'), findsOneWidget);

      // Tap Learn tab -> full Curriculum view
      await tester.tap(find.text('Learn'));
      await tester.pumpAndSettle();
      expect(find.text('ML Fundamentals'), findsOneWidget);
    });
  });
}
