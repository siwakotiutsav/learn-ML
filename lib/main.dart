import 'package:material_ui/material_ui.dart';

import 'data/course_repository.dart';
import 'data/database_service.dart';
import 'state/app_controller.dart';
import 'ui/app_shell.dart';
import 'ui/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  DatabaseService.ensureFfiInitialized();

  final controller = AppController(
    repository: CourseRepository(),
    database: DatabaseService(),
  );
  await controller.initialize();

  runApp(MlMasteryApp(controller: controller));
}

class MlMasteryApp extends StatelessWidget {
  const MlMasteryApp({super.key, required this.controller});

  final AppController controller;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        return MaterialApp(
          title: 'ML Mastery',
          debugShowCheckedModeBanner: false,
          theme: AppTheme.lightTheme,
          darkTheme: AppTheme.darkTheme,
          themeMode: controller.themeMode,
          home: controller.loadError != null
              ? Scaffold(
                  body: Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(
                        'Failed to initialize offline ML Mastery database:\n${controller.loadError}',
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
                )
              : !controller.isReady
                  ? const Scaffold(
                      body: Center(child: CircularProgressIndicator()),
                    )
                  : AppShell(controller: controller),
        );
      },
    );
  }
}
