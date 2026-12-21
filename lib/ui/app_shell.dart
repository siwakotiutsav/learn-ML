import 'package:material_ui/material_ui.dart';

import '../state/app_controller.dart';
import 'screens/algorithm_comparison_screen.dart';
import 'screens/curriculum_screen.dart';
import 'screens/home_dashboard_screen.dart';
import 'screens/lesson_detail_screen.dart';
import 'screens/review_deck_screen.dart';
import 'screens/settings_screen.dart';
import 'widgets/curriculum_sidebar.dart';

/// Responsive application shell adapting cleanly between:
///  - Android Phones (< 720dp): Touch-friendly bottom NavigationBar
///  - Tablets & Windows Desktop x64/ARM64 (>= 720dp): Split-view layout with
///    NavigationRail + persistent, collapsible Curriculum Sidebar.
class AppShell extends StatefulWidget {
  const AppShell({super.key, required this.controller});

  final AppController controller;

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  int _tabIndex = 0; // 0: Home, 1: Learn, 2: Review, 3: Compare, 4: Settings
  String? _activeLessonSlug;
  int? _expandedModuleNum;
  bool _sidebarVisible = true;

  void _openLesson(String slug) {
    setState(() {
      _activeLessonSlug = slug;
      _tabIndex = 1;
    });
  }

  void _openModule(int moduleNumber) {
    final mod = widget.controller.sitemap.modules
        .where((m) => m.moduleNumber == moduleNumber)
        .firstOrNull;
    final firstSlug = mod?.allLessonNodes.firstOrNull?.slug;
    setState(() {
      _expandedModuleNum = moduleNumber;
      _tabIndex = 1;
      if (MediaQuery.sizeOf(context).width >= 720 && firstSlug != null) {
        _activeLessonSlug = firstSlug;
      } else {
        _activeLessonSlug = null;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    final isDesktopOrTablet = width >= 720;
    final dueCount = widget.controller.dashboard.dueCards.length;

    if (isDesktopOrTablet) {
      return _buildSplitDesktopLayout(dueCount);
    }
    return _buildPhoneLayout(dueCount);
  }

  Widget _buildSplitDesktopLayout(int dueCount) {
    final theme = Theme.of(context);
    final showSidebar = _sidebarVisible && (_tabIndex == 0 || _tabIndex == 1);

    return Scaffold(
      body: SafeArea(
        child: Row(
          children: [
            NavigationRail(
              selectedIndex: _tabIndex,
              onDestinationSelected: (idx) => setState(() => _tabIndex = idx),
              labelType: NavigationRailLabelType.all,
              leading: Padding(
                padding: const EdgeInsets.only(top: 10, bottom: 12),
                child: Column(
                  children: [
                    CircleAvatar(
                      radius: 20,
                      backgroundColor:
                          theme.colorScheme.primary.withValues(alpha: 0.18),
                      child: Icon(
                        Icons.hub_rounded,
                        color: theme.colorScheme.secondary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    if (_tabIndex == 0 || _tabIndex == 1)
                      IconButton(
                        tooltip: _sidebarVisible
                            ? 'Hide curriculum sidebar'
                            : 'Show curriculum sidebar',
                        icon: Icon(
                          _sidebarVisible
                              ? Icons.menu_open_rounded
                              : Icons.menu_rounded,
                          size: 20,
                        ),
                        onPressed: () =>
                            setState(() => _sidebarVisible = !_sidebarVisible),
                      ),
                  ],
                ),
              ),
              destinations: [
                const NavigationRailDestination(
                  icon: Icon(Icons.dashboard_outlined),
                  selectedIcon: Icon(Icons.dashboard_rounded),
                  label: Text('Home'),
                ),
                const NavigationRailDestination(
                  icon: Icon(Icons.auto_stories_outlined),
                  selectedIcon: Icon(Icons.auto_stories_rounded),
                  label: Text('Learn'),
                ),
                NavigationRailDestination(
                  icon: Badge(
                    isLabelVisible: dueCount > 0,
                    label: Text('$dueCount'),
                    child: const Icon(Icons.psychology_alt_outlined),
                  ),
                  selectedIcon: Badge(
                    isLabelVisible: dueCount > 0,
                    label: Text('$dueCount'),
                    child: const Icon(Icons.psychology_alt_rounded),
                  ),
                  label: const Text('Review'),
                ),
                const NavigationRailDestination(
                  icon: Icon(Icons.compare_arrows_rounded),
                  selectedIcon: Icon(Icons.compare_arrows_rounded),
                  label: Text('Compare'),
                ),
                const NavigationRailDestination(
                  icon: Icon(Icons.settings_outlined),
                  selectedIcon: Icon(Icons.settings_rounded),
                  label: Text('Settings'),
                ),
              ],
            ),
            const VerticalDivider(width: 1),
            if (showSidebar)
              SizedBox(
                width: 300,
                child: CurriculumSidebar(
                  controller: widget.controller,
                  selectedLessonSlug: _activeLessonSlug,
                  onSelectLesson: _openLesson,
                  onCollapse: () => setState(() => _sidebarVisible = false),
                ),
              ),
            Expanded(
              child: _buildMainWorkspace(isDesktopOrTablet: true),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPhoneLayout(int dueCount) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          switch (_tabIndex) {
            0 => 'ML Mastery',
            1 => _activeLessonSlug != null ? 'Lesson' : 'Curriculum',
            2 => 'SM-2 Review',
            3 => 'Algorithm Matrix',
            _ => 'Settings',
          },
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
      ),
      body: _buildMainWorkspace(isDesktopOrTablet: false),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (idx) => setState(() {
          _tabIndex = idx;
          if (idx == 1 && _activeLessonSlug != null) {
            // Keep active lesson open unless user taps back
          }
        }),
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.dashboard_outlined),
            selectedIcon: Icon(Icons.dashboard_rounded),
            label: 'Home',
          ),
          const NavigationDestination(
            icon: Icon(Icons.auto_stories_outlined),
            selectedIcon: Icon(Icons.auto_stories_rounded),
            label: 'Learn',
          ),
          NavigationDestination(
            icon: Badge(
              isLabelVisible: dueCount > 0,
              label: Text('$dueCount'),
              child: const Icon(Icons.psychology_alt_outlined),
            ),
            selectedIcon: Badge(
              isLabelVisible: dueCount > 0,
              label: Text('$dueCount'),
              child: const Icon(Icons.psychology_alt_rounded),
            ),
            label: 'Review',
          ),
          const NavigationDestination(
            icon: Icon(Icons.compare_arrows_rounded),
            label: 'Compare',
          ),
          const NavigationDestination(
            icon: Icon(Icons.settings_outlined),
            selectedIcon: Icon(Icons.settings_rounded),
            label: 'Settings',
          ),
        ],
      ),
    );
  }

  Widget _buildMainWorkspace({required bool isDesktopOrTablet}) {
    switch (_tabIndex) {
      case 0:
        return HomeDashboardScreen(
          controller: widget.controller,
          onOpenLesson: _openLesson,
          onOpenReview: () => setState(() => _tabIndex = 2),
          onOpenModule: _openModule,
        );
      case 1:
        if (_activeLessonSlug != null) {
          return LessonDetailScreen(
            controller: widget.controller,
            lessonSlug: _activeLessonSlug!,
            onOpenLesson: _openLesson,
            onBack: isDesktopOrTablet
                ? null
                : () => setState(() => _activeLessonSlug = null),
          );
        }
        return CurriculumScreen(
          controller: widget.controller,
          initialExpandedModule: _expandedModuleNum,
          onSelectLesson: _openLesson,
        );
      case 2:
        return ReviewDeckScreen(
          controller: widget.controller,
          onOpenLesson: _openLesson,
        );
      case 3:
        return AlgorithmComparisonScreen(
          controller: widget.controller,
          onOpenLesson: _openLesson,
        );
      default:
        return SettingsScreen(controller: widget.controller);
    }
  }
}
