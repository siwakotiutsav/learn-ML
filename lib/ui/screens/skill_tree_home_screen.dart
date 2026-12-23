import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../models/sitemap.dart';
import '../../models/user_progress.dart';
import '../../state/app_controller.dart';
import '../theme.dart';
import '../widgets/ml_mascot.dart';
import '../widgets/tactile_button.dart';

/// Game-Map Winding Skill-Tree Home Screen featuring:
///  - Compact "Continue where you left off" banner when an unfinished lesson exists
///  - "Practice Weak Concepts" quick-drill pill & SM-2 Review shortcut
///  - Vibrant Duolingo-inspired Unit Banners cycling Emerald, Sky Blue, Purple,
///    Warm Amber, and Teal — each with a compact Guidebook pill button
///  - Curving left-to-right 3D circular lesson nodes with pulsing START bubble,
///    in-progress resume ring, and gold/crowned completed states
///  - Automatically restores/scrolls to your last active module!
class SkillTreeHomeScreen extends StatefulWidget {
  const SkillTreeHomeScreen({
    super.key,
    required this.controller,
    required this.onPlayLesson,
    required this.onOpenGuidebookLesson,
    required this.onOpenReview,
  });

  final AppController controller;
  final ValueChanged<String> onPlayLesson;
  final ValueChanged<String> onOpenGuidebookLesson;
  final VoidCallback onOpenReview;

  @override
  State<SkillTreeHomeScreen> createState() => _SkillTreeHomeScreenState();
}

class _SkillTreeHomeScreenState extends State<SkillTreeHomeScreen>
    with SingleTickerProviderStateMixin {
  late AnimationController _pulseCtrl;
  int _selectedModuleFilter = 0; // 0 = All 13 units, 1..13 = focus unit
  final Map<int, GlobalKey> _unitHeaderKeys = {};

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..repeat(reverse: true);

    for (var i = 1; i <= 13; i++) {
      _unitHeaderKeys[i] = GlobalKey();
    }

    // Smoothly scroll to the last active module if > 1
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final lastMod = widget.controller.lastActiveModuleNumber;
      if (lastMod > 1) {
        final ctx = _unitHeaderKeys[lastMod]?.currentContext;
        if (ctx != null) {
          Scrollable.ensureVisible(
            ctx,
            duration: const Duration(milliseconds: 450),
            curve: Curves.easeOutCubic,
          );
        }
      }
    });
  }

  @override
  void dispose() {
    _pulseCtrl.dispose();
    super.dispose();
  }

  void _showLessonActionPopover(
    BuildContext context, {
    required TopicNode node,
    required CourseModule module,
    required Color unitColor,
  }) {
    widget.controller.sound.playTap();
    widget.controller.setLastActiveModule(module.moduleNumber);
    final mastery = widget.controller.masteryForLesson(node.slug);
    final isMastered = mastery >= 70.0;
    final activeSession = widget.controller.activeSessionFor(node.slug);

    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      backgroundColor: Theme.of(context).cardTheme.color,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
      ),
      builder: (ctx) {
        final theme = Theme.of(ctx);
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(22, 4, 22, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    MLMascot(
                      mood: isMastered ? MascotMood.happy : MascotMood.idle,
                      size: 58,
                      animate: false,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'UNIT ${module.moduleNumber} • ${module.title.toUpperCase()}',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w900,
                              letterSpacing: 0.7,
                              color: unitColor,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            node.title,
                            style: theme.textTheme.titleLarge
                                ?.copyWith(fontWeight: FontWeight.w900),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            activeSession != null
                                ? 'In Progress: Step ${activeSession.currentIndex + 1} of ${activeSession.totalSteps} • +${activeSession.sessionXp} XP'
                                : isMastered
                                    ? 'Crowned Mastery (${mastery.round()}%) • Replay for bonus XP'
                                    : 'Mastery ${mastery.round()}% • Bite-sized teach + checks',
                            style: theme.textTheme.bodySmall,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),
                TactileButton(
                  expand: true,
                  color: unitColor,
                  onPressed: () {
                    Navigator.of(ctx).pop();
                    widget.onPlayLesson(node.slug);
                  },
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.play_arrow_rounded, size: 22),
                      const SizedBox(width: 6),
                      Text(
                        activeSession != null
                            ? 'RESUME AT STEP ${activeSession.currentIndex + 1}'
                            : isMastered
                                ? 'PRACTICE +25 XP'
                                : 'START LESSON +60 XP',
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                TactileButton(
                  expand: true,
                  color: theme.brightness == Brightness.dark
                      ? const Color(0xFF1E2D4A)
                      : const Color(0xFFE2E8F0),
                  foregroundColor: theme.colorScheme.onSurface,
                  onPressed: () {
                    Navigator.of(ctx).pop();
                    widget.onOpenGuidebookLesson(node.slug);
                  },
                  child: const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.menu_book_rounded, size: 19),
                      SizedBox(width: 8),
                      Text('OPEN GUIDEBOOK (MATH & CODE)'),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  void _showUnitGuidebookPicker(
    BuildContext context,
    CourseModule module,
    Color unitColor,
  ) {
    widget.controller.sound.playTap();
    widget.controller.setLastActiveModule(module.moduleNumber);
    final nodes = module.allLessonNodes;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Theme.of(context).cardTheme.color,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(26)),
      ),
      builder: (ctx) {
        final theme = Theme.of(ctx);
        return DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.65,
          maxChildSize: 0.9,
          minChildSize: 0.4,
          builder: (_, scrollCtrl) => Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'UNIT ${module.moduleNumber} GUIDEBOOK',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.8,
                        color: unitColor,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      module.title,
                      style: theme.textTheme.titleLarge
                          ?.copyWith(fontWeight: FontWeight.w900),
                    ),
                    const SizedBox(height: 4),
                    Text(module.description, style: theme.textTheme.bodySmall),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: ListView.separated(
                  controller: scrollCtrl,
                  padding: const EdgeInsets.all(14),
                  itemCount: nodes.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (_, idx) {
                    final n = nodes[idx];
                    final m = widget.controller.masteryForLesson(n.slug);
                    return ListTile(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                        side: BorderSide(color: theme.dividerColor, width: 1.4),
                      ),
                      leading: CircleAvatar(
                        backgroundColor: unitColor.withValues(alpha: 0.16),
                        child: Text(
                          '${idx + 1}',
                          style: TextStyle(
                            fontWeight: FontWeight.w800,
                            color: unitColor,
                          ),
                        ),
                      ),
                      title: Text(
                        n.title,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: Text(
                        'Intuition • LaTeX Formulas • NumPy & Scikit-Learn • ${m.round()}%',
                        style: theme.textTheme.bodySmall,
                      ),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () {
                        Navigator.of(ctx).pop();
                        widget.onOpenGuidebookLesson(n.slug);
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final dash = widget.controller.dashboard;
    final allModules = widget.controller.sitemap.modules;
    final visibleModules = _selectedModuleFilter == 0
        ? allModules
        : allModules
            .where((m) => m.moduleNumber == _selectedModuleFilter)
            .toList();
    final activeSlug = dash.nextBestLesson?.slug;
    final resumeSession = widget.controller.mostRecentActiveSession;

    return CustomScrollView(
      slivers: [
        // Top Hub: Continue Banner + Quick Pills + Unit Jump Chips
        SliverToBoxAdapter(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 720),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Compact "Continue where you left off" banner when an unfinished lesson exists!
                    if (resumeSession != null) ...[
                      _ContinueWhereYouLeftOffBanner(
                        session: resumeSession,
                        onResume: () {
                          widget.controller.sound.playTap();
                          widget.onPlayLesson(resumeSession.lessonId);
                        },
                      ),
                      const SizedBox(height: 12),
                    ],

                    // Warm Game-Map Hero Card
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                const MLMascot(mood: MascotMood.idle, size: 68),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'ML Mastery Path',
                                        style: theme.textTheme.titleLarge
                                            ?.copyWith(
                                          fontWeight: FontWeight.w900,
                                        ),
                                      ),
                                      const SizedBox(height: 3),
                                      Text(
                                        'Learn ML like a new language • 13 Units • ${dash.totalLessons} Lessons • No Lives Limit',
                                        style: theme.textTheme.bodySmall,
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 14),
                            Wrap(
                              spacing: 10,
                              runSpacing: 10,
                              children: [
                                if (dash.nextBestLesson != null)
                                  TactileButton(
                                    height: 44,
                                    color: AppTheme.primaryEmerald,
                                    shadowColor: AppTheme.primaryEmeraldShadow,
                                    onPressed: () {
                                      widget.controller.sound.playTap();
                                      widget.onPlayLesson(
                                        dash.nextBestLesson!.slug,
                                      );
                                    },
                                    child: const Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.play_arrow_rounded, size: 20),
                                        SizedBox(width: 4),
                                        Text('Continue Path'),
                                      ],
                                    ),
                                  ),
                                if (dash.weakestTopicDrill != null)
                                  TactileButton(
                                    height: 44,
                                    color: AppTheme.accentPurple,
                                    onPressed: () {
                                      widget.controller.sound.playTap();
                                      widget.onPlayLesson(
                                        dash.weakestTopicDrill!.slug,
                                      );
                                    },
                                    child: const Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.fitness_center_rounded,
                                            size: 18),
                                        SizedBox(width: 6),
                                        Text('Practice Weak Concepts'),
                                      ],
                                    ),
                                  ),
                                TactileButton(
                                  height: 44,
                                  color: AppTheme.accentSky,
                                  onPressed: () {
                                    widget.controller.sound.playTap();
                                    widget.onOpenReview();
                                  },
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(Icons.psychology_alt_rounded,
                                          size: 18),
                                      const SizedBox(width: 5),
                                      Text(
                                        dash.dueCards.isEmpty
                                            ? 'SM-2 Deck'
                                            : 'Review (${dash.dueCards.length})',
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Unit Filter Pills
                    SizedBox(
                      height: 40,
                      child: ListView.separated(
                        scrollDirection: Axis.horizontal,
                        itemCount: allModules.length + 1,
                        separatorBuilder: (_, _) => const SizedBox(width: 8),
                        itemBuilder: (_, idx) {
                          if (idx == 0) {
                            return ChoiceChip(
                              label: const Text('All 13 Units'),
                              selected: _selectedModuleFilter == 0,
                              onSelected: (_) {
                                widget.controller.sound.playTap();
                                setState(() => _selectedModuleFilter = 0);
                              },
                            );
                          }
                          final mod = allModules[idx - 1];
                          final col = AppTheme.unitColorFor(mod.moduleNumber);
                          return ChoiceChip(
                            label: Text('U${mod.moduleNumber}: ${mod.title}'),
                            selected: _selectedModuleFilter == mod.moduleNumber,
                            selectedColor: col.withValues(alpha: 0.25),
                            onSelected: (_) {
                              widget.controller.sound.playTap();
                              widget.controller
                                  .setLastActiveModule(mod.moduleNumber);
                              setState(
                                () => _selectedModuleFilter = mod.moduleNumber,
                              );
                            },
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),

        // Winding Skill-Tree Units & Lesson Nodes
        for (final mod in visibleModules) ...[
          SliverToBoxAdapter(
            child: _UnitHeaderBanner(
              key: _unitHeaderKeys[mod.moduleNumber],
              module: mod,
              color: AppTheme.unitColorFor(mod.moduleNumber),
              masteryPercent: _unitMastery(mod),
              onGuidebook: () => _showUnitGuidebookPicker(
                context,
                mod,
                AppTheme.unitColorFor(mod.moduleNumber),
              ),
            ),
          ),
          SliverList(
            delegate: SliverChildBuilderDelegate(
              (context, nodeIdx) {
                final nodes = mod.allLessonNodes;
                final node = nodes[nodeIdx];
                final unitColor = AppTheme.unitColorFor(mod.moduleNumber);
                final mastery = widget.controller.masteryForLesson(node.slug);
                final inProgressSession =
                    widget.controller.activeSessionFor(node.slug);
                final isActive =
                    node.slug == activeSlug || inProgressSession != null;
                final isMastered = mastery >= 70.0;
                final sinOffset = math.sin(nodeIdx * 0.92) * 80.0;
                final showMascotBeside = nodeIdx == 1 || isActive;

                return Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 520),
                    child: Padding(
                      padding: EdgeInsets.only(
                        top: isActive ? 30 : 14,
                        bottom: nodeIdx == nodes.length - 1 ? 28 : 12,
                      ),
                      child: SizedBox(
                        height: isActive ? 148 : 128,
                        child: Stack(
                          alignment: Alignment.center,
                          clipBehavior: Clip.none,
                          children: [
                            if (showMascotBeside)
                              Positioned(
                                left: sinOffset >= 0 ? 32 : null,
                                right: sinOffset < 0 ? 32 : null,
                                child: MLMascot(
                                  mood: isMastered
                                      ? MascotMood.happy
                                      : MascotMood.idle,
                                  size: 64,
                                  animate: isActive,
                                ),
                              ),
                            Transform.translate(
                              offset: Offset(sinOffset, 0),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  _WindingLessonNode(
                                    title: node.title,
                                    unitColor: unitColor,
                                    mastery: mastery,
                                    isActive: isActive,
                                    isResumable: inProgressSession != null,
                                    isMastered: isMastered,
                                    pulseAnimation: _pulseCtrl,
                                    onTap: () => _showLessonActionPopover(
                                      context,
                                      node: node,
                                      module: mod,
                                      unitColor: unitColor,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  SizedBox(
                                    width: 174,
                                    child: Text(
                                      node.title,
                                      maxLines: 2,
                                      textAlign: TextAlign.center,
                                      overflow: TextOverflow.ellipsis,
                                      style: theme.textTheme.labelMedium
                                          ?.copyWith(
                                        fontWeight: isActive
                                            ? FontWeight.w900
                                            : FontWeight.w700,
                                        height: 1.2,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
              childCount: mod.allLessonNodes.length,
            ),
          ),
        ],

        const SliverToBoxAdapter(child: SizedBox(height: 64)),
      ],
    );
  }

  double _unitMastery(CourseModule mod) {
    final nodes = mod.allLessonNodes;
    if (nodes.isEmpty) return 0;
    final sum = nodes
        .map((n) => widget.controller.masteryForLesson(n.slug))
        .reduce((a, b) => a + b);
    return sum / nodes.length;
  }
}

class _ContinueWhereYouLeftOffBanner extends StatelessWidget {
  const _ContinueWhereYouLeftOffBanner({
    required this.session,
    required this.onResume,
  });

  final ActiveLessonSession session;
  final VoidCallback onResume;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final stepNum = (session.currentIndex + 1).clamp(1, session.totalSteps);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.primaryEmerald.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: AppTheme.primaryEmerald.withValues(alpha: 0.55),
          width: 2,
        ),
      ),
      child: Row(
        children: [
          const MLMascot(mood: MascotMood.happy, size: 52, animate: false),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'CONTINUE WHERE YOU LEFT OFF',
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w900,
                    letterSpacing: 0.8,
                    color: AppTheme.primaryEmerald,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  session.lessonTitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.titleMedium
                      ?.copyWith(fontWeight: FontWeight.w900),
                ),
                Text(
                  'Unit ${session.moduleNumber} • Step $stepNum of ${session.totalSteps} • +${session.sessionXp} XP',
                  style: theme.textTheme.bodySmall,
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          TactileButton(
            height: 42,
            color: AppTheme.primaryEmerald,
            shadowColor: AppTheme.primaryEmeraldShadow,
            padding: const EdgeInsets.symmetric(horizontal: 14),
            onPressed: onResume,
            child: const Text('RESUME', style: TextStyle(fontSize: 13)),
          ),
        ],
      ),
    );
  }
}

class _UnitHeaderBanner extends StatelessWidget {
  const _UnitHeaderBanner({
    super.key,
    required this.module,
    required this.color,
    required this.masteryPercent,
    required this.onGuidebook,
  });

  final CourseModule module;
  final Color color;
  final double masteryPercent;
  final VoidCallback onGuidebook;

  @override
  Widget build(BuildContext context) {
    final darker = TactileButton.darken(color, 0.16);
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 700),
        child: Container(
          margin: const EdgeInsets.fromLTRB(16, 18, 16, 10),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(22),
            boxShadow: [
              BoxShadow(
                color: darker,
                offset: const Offset(0, 5.5),
                blurRadius: 0,
              ),
            ],
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'UNIT ${module.moduleNumber} • ${module.allLessonNodes.length} LESSONS • ${masteryPercent.round()}%',
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.92),
                        fontSize: 11,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 0.8,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      module.title,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 19.5,
                        fontWeight: FontWeight.w900,
                        letterSpacing: -0.3,
                      ),
                    ),
                    const SizedBox(height: 8),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(6),
                      child: LinearProgressIndicator(
                        value: (masteryPercent / 100.0).clamp(0.0, 1.0),
                        minHeight: 7,
                        backgroundColor: Colors.black.withValues(alpha: 0.2),
                        valueColor: const AlwaysStoppedAnimation(Colors.white),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 14),
              TactileButton(
                height: 42,
                color: darker,
                shadowColor: TactileButton.darken(darker, 0.12),
                borderColor: Colors.white.withValues(alpha: 0.4),
                borderRadius: 14,
                padding: const EdgeInsets.symmetric(horizontal: 14),
                onPressed: onGuidebook,
                child: const Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.menu_book_rounded, size: 17),
                    SizedBox(width: 6),
                    Text('GUIDEBOOK', style: TextStyle(fontSize: 12.5)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _WindingLessonNode extends StatefulWidget {
  const _WindingLessonNode({
    required this.title,
    required this.unitColor,
    required this.mastery,
    required this.isActive,
    required this.isResumable,
    required this.isMastered,
    required this.pulseAnimation,
    required this.onTap,
  });

  final String title;
  final Color unitColor;
  final double mastery;
  final bool isActive;
  final bool isResumable;
  final bool isMastered;
  final Animation<double> pulseAnimation;
  final VoidCallback onTap;

  @override
  State<_WindingLessonNode> createState() => _WindingLessonNodeState();
}

class _WindingLessonNodeState extends State<_WindingLessonNode> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final gold = AppTheme.accentAmber;
    final baseColor = widget.isMastered ? gold : widget.unitColor;
    final ledgeColor = TactileButton.darken(baseColor, 0.2);

    return Stack(
      alignment: Alignment.center,
      clipBehavior: Clip.none,
      children: [
        if (widget.isActive)
          AnimatedBuilder(
            animation: widget.pulseAnimation,
            builder: (_, child) => Positioned(
              top: -34 - (widget.pulseAnimation.value * 5),
              child: child!,
            ),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
              decoration: BoxDecoration(
                color: Theme.of(context).cardTheme.color,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: baseColor, width: 2.2),
                boxShadow: [
                  BoxShadow(
                    color: baseColor.withValues(alpha: 0.32),
                    blurRadius: 8,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: Text(
                widget.isResumable ? 'RESUME' : 'START',
                style: TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w900,
                  letterSpacing: 1.0,
                  color: baseColor,
                ),
              ),
            ),
          ),
        SizedBox(
          width: 80,
          height: 80,
          child: AnimatedBuilder(
            animation: widget.pulseAnimation,
            builder: (_, _) {
              final ringAlpha = widget.isActive
                  ? 0.45 + widget.pulseAnimation.value * 0.55
                  : 0.65;
              return CircularProgressIndicator(
                value: widget.isActive
                    ? math.max(0.24, widget.mastery / 100.0)
                    : (widget.mastery / 100.0).clamp(0.0, 1.0),
                strokeWidth: widget.isActive ? 5.2 : 3.5,
                backgroundColor: baseColor.withValues(alpha: 0.18),
                valueColor: AlwaysStoppedAnimation(
                  baseColor.withValues(alpha: ringAlpha),
                ),
              );
            },
          ),
        ),
        GestureDetector(
          onTapDown: (_) => setState(() => _pressed = true),
          onTapUp: (_) => setState(() => _pressed = false),
          onTapCancel: () => setState(() => _pressed = false),
          onTap: widget.onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 70),
            width: 64,
            height: 64,
            transform: Matrix4.translationValues(0, _pressed ? 4.5 : 0, 0),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: baseColor,
              boxShadow: _pressed
                  ? const []
                  : [
                      BoxShadow(
                        color: ledgeColor,
                        offset: const Offset(0, 5.5),
                        blurRadius: 0,
                      ),
                    ],
            ),
            child: Icon(
              widget.isMastered
                  ? Icons.workspace_premium_rounded
                  : widget.isActive
                      ? Icons.star_rounded
                      : Icons.auto_awesome_rounded,
              color: Colors.white,
              size: 31,
            ),
          ),
        ),
        if (widget.isMastered)
          Positioned(
            right: 2,
            bottom: 4,
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: const Color(0xFFFFD700),
                shape: BoxShape.circle,
                border: Border.all(
                  color: Theme.of(context).scaffoldBackgroundColor,
                  width: 2,
                ),
              ),
              child: const Icon(
                Icons.check_rounded,
                size: 12,
                color: Color(0xFF0F172A),
              ),
            ),
          ),
      ],
    );
  }
}
