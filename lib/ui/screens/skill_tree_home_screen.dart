import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../../models/sitemap.dart';
import '../../state/app_controller.dart';
import '../widgets/ml_mascot.dart';
import '../widgets/tactile_button.dart';

/// Duolingo-style Winding Skill-Tree Home Screen grouping all 13 ML Modules
/// into colorful unit banners with Guidebook buttons and circular 3D lesson
/// nodes along a smooth S-curve path. Zero paywalls, zero hearts/lives!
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

  static const List<Color> _unitPalette = [
    Color(0xFF10B981), // Emerald Green
    Color(0xFF0EA5E9), // Sky Blue
    Color(0xFFF59E0B), // Amber / Gold
    Color(0xFF8B5CF6), // Purple
    Color(0xFFF43F5E), // Coral
  ];

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _pulseCtrl.dispose();
    super.dispose();
  }

  Color _colorForUnit(int moduleNumber) =>
      _unitPalette[(moduleNumber - 1) % _unitPalette.length];

  void _showLessonActionPopover(
    BuildContext context, {
    required TopicNode node,
    required CourseModule module,
    required Color unitColor,
  }) {
    widget.controller.sound.playTap();
    final mastery = widget.controller.masteryForLesson(node.slug);
    final isMastered = mastery >= 70.0;

    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      backgroundColor: Theme.of(context).cardTheme.color,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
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
                    MlMascot(
                      mood: isMastered ? MascotMood.happy : MascotMood.idle,
                      size: 56,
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
                              fontWeight: FontWeight.w800,
                              letterSpacing: 0.7,
                              color: unitColor,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            node.title,
                            style: theme.textTheme.titleLarge
                                ?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            isMastered
                                ? 'Crowned Mastery (${mastery.round()}%) • Replay for bonus XP'
                                : 'Mastery ${mastery.round()}% • 6 interactive mini-games',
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
                      Text(isMastered ? 'PRACTICE +25 XP' : 'START LESSON +60 XP'),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                TactileButton(
                  expand: true,
                  color: theme.brightness == Brightness.dark
                      ? const Color(0xFF1F2B47)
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
    final nodes = module.allLessonNodes;
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Theme.of(context).cardTheme.color,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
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
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      module.description,
                      style: theme.textTheme.bodySmall,
                    ),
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
                        borderRadius: BorderRadius.circular(12),
                        side: BorderSide(color: theme.dividerColor),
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

    return CustomScrollView(
      slivers: [
        // Adaptive Quick-Action Strip + Unit Filter Pills
        SliverToBoxAdapter(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 720),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Hero Welcome + Mascot + Quick Adaptive Actions
                    Card(
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                const MlMascot(
                                  mood: MascotMood.idle,
                                  size: 64,
                                ),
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
                                          letterSpacing: -0.3,
                                        ),
                                      ),
                                      const SizedBox(height: 3),
                                      Text(
                                        '13 Units • ${dash.totalLessons} Offline Lessons • All Unlocked • No Lives Limit',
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
                                    height: 42,
                                    color: const Color(0xFF10B981),
                                    onPressed: () {
                                      widget.controller.sound.playTap();
                                      widget.onPlayLesson(
                                        dash.nextBestLesson!.slug,
                                      );
                                    },
                                    child: const Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.play_arrow_rounded, size: 19),
                                        SizedBox(width: 4),
                                        Text('Continue Path'),
                                      ],
                                    ),
                                  ),
                                TactileButton(
                                  height: 42,
                                  color: const Color(0xFF0EA5E9),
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
                                if (dash.weakestTopicDrill != null)
                                  TactileButton(
                                    height: 42,
                                    color: const Color(0xFFF43F5E),
                                    onPressed: () {
                                      widget.controller.sound.playTap();
                                      widget.onPlayLesson(
                                        dash.weakestTopicDrill!.slug,
                                      );
                                    },
                                    child: const Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.track_changes_rounded,
                                            size: 18),
                                        SizedBox(width: 5),
                                        Text('Weakest Drill'),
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

                    // Unit Jump Chips (All 13 Modules)
                    SizedBox(
                      height: 38,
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
                          final col = _colorForUnit(mod.moduleNumber);
                          return ChoiceChip(
                            label: Text('U${mod.moduleNumber}: ${mod.title}'),
                            selected: _selectedModuleFilter == mod.moduleNumber,
                            selectedColor: col.withValues(alpha: 0.25),
                            onSelected: (_) {
                              widget.controller.sound.playTap();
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
              module: mod,
              color: _colorForUnit(mod.moduleNumber),
              masteryPercent: _unitMastery(mod),
              onGuidebook: () => _showUnitGuidebookPicker(
                context,
                mod,
                _colorForUnit(mod.moduleNumber),
              ),
            ),
          ),
          SliverList(
            delegate: SliverChildBuilderDelegate(
              (context, nodeIdx) {
                final nodes = mod.allLessonNodes;
                final node = nodes[nodeIdx];
                final unitColor = _colorForUnit(mod.moduleNumber);
                final mastery = widget.controller.masteryForLesson(node.slug);
                final isActive = node.slug == activeSlug;
                final isMastered = mastery >= 70.0;
                // Winding S-curve offset (-78px .. +78px)
                final sinOffset = math.sin(nodeIdx * 0.92) * 78.0;
                final showMascotBeside = nodeIdx == 1 || isActive;

                return Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 520),
                    child: Padding(
                      padding: EdgeInsets.only(
                        top: isActive ? 28 : 14,
                        bottom: nodeIdx == nodes.length - 1 ? 26 : 12,
                      ),
                      child: SizedBox(
                        height: isActive ? 144 : 126,
                        child: Stack(
                          alignment: Alignment.center,
                          clipBehavior: Clip.none,
                          children: [
                            // Mascot companion peeking along the path
                            if (showMascotBeside)
                              Positioned(
                                left: sinOffset >= 0 ? 34 : null,
                                right: sinOffset < 0 ? 34 : null,
                                child: MlMascot(
                                  mood: isMastered
                                      ? MascotMood.happy
                                      : MascotMood.idle,
                                  size: 64,
                                  animate: isActive,
                                ),
                              ),

                            // Winding Circular 3D Lesson Node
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
                                    width: 170,
                                    child: Text(
                                      node.title,
                                      maxLines: 2,
                                      textAlign: TextAlign.center,
                                      overflow: TextOverflow.ellipsis,
                                      style: theme.textTheme.labelMedium
                                          ?.copyWith(
                                        fontWeight: isActive
                                            ? FontWeight.w800
                                            : FontWeight.w600,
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

class _UnitHeaderBanner extends StatelessWidget {
  const _UnitHeaderBanner({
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
          margin: const EdgeInsets.fromLTRB(16, 16, 16, 10),
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(18),
            boxShadow: [
              BoxShadow(
                color: darker,
                offset: const Offset(0, 5),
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
                        color: Colors.white.withValues(alpha: 0.9),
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
                        fontSize: 19,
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
                borderColor: Colors.white.withValues(alpha: 0.35),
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
    required this.isMastered,
    required this.pulseAnimation,
    required this.onTap,
  });

  final String title;
  final Color unitColor;
  final double mastery;
  final bool isActive;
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
    final gold = const Color(0xFFF59E0B);
    final baseColor = widget.isMastered ? gold : widget.unitColor;
    final ledgeColor = TactileButton.darken(baseColor, 0.2);

    return Stack(
      alignment: Alignment.center,
      clipBehavior: Clip.none,
      children: [
        // Floating bouncing "START" bubble above the active node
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
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: baseColor, width: 2),
                boxShadow: [
                  BoxShadow(
                    color: baseColor.withValues(alpha: 0.3),
                    blurRadius: 8,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: Text(
                'START',
                style: TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w900,
                  letterSpacing: 1.0,
                  color: baseColor,
                ),
              ),
            ),
          ),

        // Pulsing outer progress ring on active or started node
        SizedBox(
          width: 78,
          height: 78,
          child: AnimatedBuilder(
            animation: widget.pulseAnimation,
            builder: (_, _) {
              final ringAlpha = widget.isActive
                  ? 0.45 + widget.pulseAnimation.value * 0.55
                  : 0.65;
              return CircularProgressIndicator(
                value: widget.isActive
                    ? math.max(0.22, widget.mastery / 100.0)
                    : (widget.mastery / 100.0).clamp(0.0, 1.0),
                strokeWidth: widget.isActive ? 5.0 : 3.5,
                backgroundColor: baseColor.withValues(alpha: 0.18),
                valueColor: AlwaysStoppedAnimation(
                  baseColor.withValues(alpha: ringAlpha),
                ),
              );
            },
          ),
        ),

        // Tactile 3D circular button
        GestureDetector(
          onTapDown: (_) => setState(() => _pressed = true),
          onTapUp: (_) => setState(() => _pressed = false),
          onTapCancel: () => setState(() => _pressed = false),
          onTap: widget.onTap,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 70),
            width: 62,
            height: 62,
            transform: Matrix4.translationValues(0, _pressed ? 4 : 0, 0),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: baseColor,
              boxShadow: _pressed
                  ? const []
                  : [
                      BoxShadow(
                        color: ledgeColor,
                        offset: const Offset(0, 5),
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
              size: 30,
            ),
          ),
        ),

        // Gold crown badge on mastered nodes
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
