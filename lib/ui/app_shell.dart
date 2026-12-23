import 'package:material_ui/material_ui.dart';

import '../services/update_service.dart';
import '../state/app_controller.dart';
import 'screens/algorithm_comparison_screen.dart';
import 'screens/curriculum_screen.dart';
import 'screens/gamified_lesson_screen.dart';
import 'screens/lesson_detail_screen.dart';
import 'screens/review_deck_screen.dart';
import 'screens/settings_screen.dart';
import 'screens/skill_tree_home_screen.dart';
import 'widgets/curriculum_sidebar.dart';
import 'widgets/duolingo_top_bar.dart';

/// Responsive v3.0.0 application shell uniting:
///  - Sticky DuolingoTopBar (Streak Flame, Total XP, Daily Goal Ring, Mute)
///  - Game-Map Winding Skill-Tree Home Screen across all 13 freely unlocked ML Units
///  - Android Phones (< 720dp): Touch-friendly Bottom NavigationBar
///  - Tablets & Windows Desktop (>= 720dp): Split-view with collapsible
///    Curriculum Sidebar and instant offline full-text search.
class AppShell extends StatefulWidget {
  const AppShell({super.key, required this.controller});

  final AppController controller;

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  int _tabIndex = 0; // 0: Path, 1: Guidebook, 2: Review, 3: Compare, 4: Settings
  String? _activeLessonSlug;
  bool _sidebarVisible = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _maybeCheckUpdatesOnLaunch();
    });
  }

  Future<void> _maybeCheckUpdatesOnLaunch() async {
    if (!widget.controller.autoCheckUpdatesOnLaunch) return;
    final res = await UpdateService.checkForUpdates();
    if (!mounted) return;
    if (res.status == UpdateStatus.updateAvailable && res.latestTag != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('ML Mastery ${res.latestTag} is available!'),
          duration: const Duration(seconds: 6),
          action: SnackBarAction(
            label: 'Update',
            onPressed: () {
              if (mounted) setState(() => _tabIndex = 4);
            },
          ),
        ),
      );
    }
  }

  void _openGuidebookLesson(String slug) {
    setState(() {
      _activeLessonSlug = slug;
      _tabIndex = 1;
    });
  }

  Future<void> _playInteractiveLesson(String slug) async {
    final lesson = await widget.controller.repository.loadLesson(slug);
    if (!mounted) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => GamifiedLessonScreen(
          controller: widget.controller,
          lesson: lesson,
          onOpenGuidebook: () => _openGuidebookLesson(slug),
        ),
      ),
    );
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
              onDestinationSelected: (idx) {
                widget.controller.sound.playTap();
                setState(() => _tabIndex = idx);
              },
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
                  icon: Icon(Icons.route_outlined),
                  selectedIcon: Icon(Icons.route_rounded),
                  label: Text('Path'),
                ),
                const NavigationRailDestination(
                  icon: Icon(Icons.menu_book_outlined),
                  selectedIcon: Icon(Icons.menu_book_rounded),
                  label: Text('Guide'),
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
                width: 292,
                child: CurriculumSidebar(
                  controller: widget.controller,
                  selectedLessonSlug: _activeLessonSlug,
                  onSelectLesson: _openGuidebookLesson,
                  onCollapse: () => setState(() => _sidebarVisible = false),
                ),
              ),
            Expanded(
              child: Column(
                children: [
                  DuolingoTopBar(
                    controller: widget.controller,
                    title: _sectionTitle(),
                  ),
                  Expanded(
                    child: _buildMainWorkspace(isDesktopOrTablet: true),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPhoneLayout(int dueCount) {
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            DuolingoTopBar(
              controller: widget.controller,
              title: _tabIndex == 0 ? 'ML Mastery' : _sectionTitle(),
            ),
            Expanded(
              child: _buildMainWorkspace(isDesktopOrTablet: false),
            ),
          ],
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (idx) {
          widget.controller.sound.playTap();
          setState(() => _tabIndex = idx);
        },
        destinations: [
          const NavigationDestination(
            icon: Icon(Icons.route_outlined),
            selectedIcon: Icon(Icons.route_rounded),
            label: 'Path',
          ),
          const NavigationDestination(
            icon: Icon(Icons.menu_book_outlined),
            selectedIcon: Icon(Icons.menu_book_rounded),
            label: 'Guide',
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

  String _sectionTitle() {
    return switch (_tabIndex) {
      0 => 'ML Mastery',
      1 => _activeLessonSlug != null ? 'Guidebook' : 'Curriculum',
      2 => 'SM-2 Review',
      3 => 'Algorithm Matrix',
      _ => 'Settings',
    };
  }

  Widget _buildMainWorkspace({required bool isDesktopOrTablet}) {
    switch (_tabIndex) {
      case 0:
        return SkillTreeHomeScreen(
          controller: widget.controller,
          onPlayLesson: _playInteractiveLesson,
          onOpenGuidebookLesson: _openGuidebookLesson,
          onOpenReview: () => setState(() => _tabIndex = 2),
        );
      case 1:
        if (_activeLessonSlug != null) {
          return LessonDetailScreen(
            controller: widget.controller,
            lessonSlug: _activeLessonSlug!,
            onOpenLesson: _openGuidebookLesson,
            onPlayInteractiveLesson: () =>
                _playInteractiveLesson(_activeLessonSlug!),
            onBack: isDesktopOrTablet
                ? null
                : () => setState(() => _activeLessonSlug = null),
          );
        }
        return CurriculumScreen(
          controller: widget.controller,
          onSelectLesson: _openGuidebookLesson,
        );
      case 2:
        return ReviewDeckScreen(
          controller: widget.controller,
          onOpenLesson: _openGuidebookLesson,
        );
      case 3:
        return AlgorithmComparisonScreen(
          controller: widget.controller,
          onOpenLesson: _openGuidebookLesson,
        );
      default:
        return SettingsScreen(controller: widget.controller);
    }
  }
}
