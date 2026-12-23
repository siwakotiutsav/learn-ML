import 'package:material_ui/material_ui.dart';

import '../../models/lesson.dart';
import '../../state/app_controller.dart';
import '../theme.dart';
import '../widgets/code_block_viewer.dart';
import '../widgets/latex_view.dart';
import '../widgets/scratchpad_drawer.dart';
import '../widgets/tactile_button.dart';
import 'adaptive_quiz_screen.dart';
import 'gamified_lesson_screen.dart';

class LessonDetailScreen extends StatefulWidget {
  const LessonDetailScreen({
    super.key,
    required this.controller,
    required this.lessonSlug,
    this.onOpenLesson,
    this.onPlayInteractiveLesson,
    this.onBack,
  });

  final AppController controller;
  final String lessonSlug;
  final ValueChanged<String>? onOpenLesson;
  final VoidCallback? onPlayInteractiveLesson;
  final VoidCallback? onBack;

  @override
  State<LessonDetailScreen> createState() => _LessonDetailScreenState();
}

class _LessonDetailScreenState extends State<LessonDetailScreen> {
  Lesson? _lesson;
  bool _loading = true;
  String? _error;
  int _codeTab = 0; // 0 = NumPy From-Scratch, 1 = Scikit-Learn
  bool _scratchpadOpen = false;

  @override
  void initState() {
    super.initState();
    _loadLesson();
  }

  @override
  void didUpdateWidget(covariant LessonDetailScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.lessonSlug != widget.lessonSlug) {
      _loadLesson();
    }
  }

  Future<void> _loadLesson() async {
    setState(() {
      _loading = true;
      _error = null;
      _codeTab = 0;
    });
    try {
      final lesson = await widget.controller.repository.loadLesson(widget.lessonSlug);
      if (mounted) {
        setState(() {
          _lesson = lesson;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = 'Failed to load offline lesson: $e';
          _loading = false;
        });
      }
    }
  }

  void _openScratchpadModal(Lesson lesson) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (ctx) => SizedBox(
        height: MediaQuery.sizeOf(ctx).height * 0.72,
        child: ScratchpadDrawer(
          controller: widget.controller,
          lessonSlug: lesson.slug,
          lessonTitle: lesson.title,
          onClose: () => Navigator.of(ctx).pop(),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null || _lesson == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(_error ?? 'Lesson unavailable'),
        ),
      );
    }

    final lesson = _lesson!;
    final mastery = widget.controller.masteryForLesson(lesson.slug);
    final isRead = widget.controller.progressBySlug[lesson.slug]?.isRead ?? false;
    final hasNote =
        (widget.controller.noteForLesson(lesson.slug)?.content.trim().isNotEmpty ??
            false);
    final wideForInlineDrawer = MediaQuery.sizeOf(context).width >= 1060;

    final bodyContent = SingleChildScrollView(
      padding: EdgeInsets.all(wideForInlineDrawer ? 28 : 16),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 880),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Breadcrumb & top toolbar
              Row(
                children: [
                  if (widget.onBack != null) ...[
                    IconButton(
                      onPressed: widget.onBack,
                      icon: const Icon(Icons.arrow_back_rounded),
                      tooltip: 'Back',
                    ),
                    const SizedBox(width: 4),
                  ],
                  Expanded(
                    child: Text(
                      'Module ${lesson.moduleNumber}: ${lesson.moduleTitle}'
                      '${lesson.parentTopic != null ? '  ›  ${lesson.parentTopic}' : ''}',
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: theme.colorScheme.secondary,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  FilledButton.tonalIcon(
                    onPressed: () {
                      if (wideForInlineDrawer) {
                        setState(() => _scratchpadOpen = !_scratchpadOpen);
                      } else {
                        _openScratchpadModal(lesson);
                      }
                    },
                    icon: Icon(
                      hasNote ? Icons.edit_note_rounded : Icons.note_add_outlined,
                      size: 18,
                    ),
                    label: Text(hasNote ? 'Notes' : 'Scratchpad'),
                  ),
                ],
              ),
              const SizedBox(height: 10),

              // Title & metadata
              Text(
                lesson.title,
                style: theme.textTheme.headlineMedium?.copyWith(
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.5,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                lesson.subtitle,
                style: theme.textTheme.bodyLarge?.copyWith(
                  color: theme.colorScheme.onSurface.withValues(alpha: 0.78),
                  height: 1.45,
                ),
              ),
              const SizedBox(height: 14),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  _MetaChip(
                    icon: Icons.auto_graph,
                    label: 'Mastery ${mastery.round()}%',
                    color: AppTheme.masteryColor(mastery),
                  ),
                  _MetaChip(
                    icon: Icons.schedule,
                    label: '${lesson.estimatedMinutes} min read',
                    color: theme.colorScheme.secondary,
                  ),
                  _MetaChip(
                    icon: Icons.signal_cellular_alt_rounded,
                    label: lesson.difficulty.toUpperCase(),
                    color: AppTheme.accentIndigo,
                  ),
                  if (isRead)
                    const _MetaChip(
                      icon: Icons.check_circle_outline,
                      label: 'Studied • SM-2 Active',
                      color: AppTheme.accentEmerald,
                    ),
                ],
              ),
              const SizedBox(height: 24),

              // 1. Core Intuition & Real-World Motivation
              _SectionCard(
                icon: Icons.lightbulb_outline_rounded,
                title: '1. Core Intuition & Real-World Motivation',
                accent: AppTheme.accentAmber,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      lesson.coreIntuition.summary,
                      style: theme.textTheme.bodyLarge?.copyWith(height: 1.6),
                    ),
                    const SizedBox(height: 14),
                    _CalloutBox(
                      title: 'Why It Matters in Practice',
                      text: lesson.coreIntuition.realWorldMotivation,
                      color: AppTheme.accentCyan,
                    ),
                    const SizedBox(height: 12),
                    _CalloutBox(
                      title: 'Mental Model',
                      text: lesson.coreIntuition.mentalModel,
                      color: AppTheme.accentIndigo,
                    ),
                    if (lesson.coreIntuition.keyPoints.isNotEmpty) ...[
                      const SizedBox(height: 14),
                      Text('Key Takeaways',
                          style: theme.textTheme.titleSmall
                              ?.copyWith(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 6),
                      for (final kp in lesson.coreIntuition.keyPoints)
                        _BulletLine(text: kp),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // 2. Mathematical Foundation & Formulas (Offline LaTeX)
              _SectionCard(
                icon: Icons.functions_rounded,
                title: '2. Mathematical Derivation & Key Formulas',
                accent: AppTheme.accentIndigo,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      lesson.mathematicalFoundation.derivation,
                      style: theme.textTheme.bodyMedium?.copyWith(height: 1.6),
                    ),
                    const SizedBox(height: 16),
                    for (final f in lesson.mathematicalFoundation.formulas) ...[
                      Container(
                        width: double.infinity,
                        margin: const EdgeInsets.only(bottom: 12),
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: theme.colorScheme.primary
                              .withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: theme.colorScheme.primary
                                .withValues(alpha: 0.25),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              f.label,
                              style: theme.textTheme.labelLarge?.copyWith(
                                fontWeight: FontWeight.w700,
                                color: theme.colorScheme.primary,
                              ),
                            ),
                            const SizedBox(height: 10),
                            LatexView(latex: f.latex, fontSize: 17),
                            const SizedBox(height: 8),
                            Text(
                              f.explanation,
                              style: theme.textTheme.bodySmall
                                  ?.copyWith(height: 1.45),
                            ),
                          ],
                        ),
                      ),
                    ],
                    if (lesson.mathematicalFoundation.notation.isNotEmpty) ...[
                      const SizedBox(height: 4),
                      Text('Notation Guide',
                          style: theme.textTheme.titleSmall
                              ?.copyWith(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 8),
                      for (final n in lesson.mathematicalFoundation.notation)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 6),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.center,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 8, vertical: 4),
                                decoration: BoxDecoration(
                                  color: theme.colorScheme.onSurface
                                      .withValues(alpha: 0.07),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: LatexView(
                                  latex: n.symbol,
                                  fontSize: 13.5,
                                  displayMode: false,
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(n.meaning,
                                    style: theme.textTheme.bodySmall),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // 3. Worked Examples (NumPy From-Scratch + Scikit-Learn)
              _SectionCard(
                icon: Icons.terminal_rounded,
                title: '3. Concrete Worked Examples',
                accent: AppTheme.accentCyan,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      lesson.workedExamples.walkthrough,
                      style: theme.textTheme.bodyMedium?.copyWith(height: 1.55),
                    ),
                    const SizedBox(height: 14),
                    SegmentedButton<int>(
                      segments: const [
                        ButtonSegment(
                          value: 0,
                          icon: Icon(Icons.memory_rounded, size: 17),
                          label: Text('From-Scratch NumPy'),
                        ),
                        ButtonSegment(
                          value: 1,
                          icon: Icon(Icons.science_outlined, size: 17),
                          label: Text('Scikit-Learn'),
                        ),
                      ],
                      selected: {_codeTab},
                      onSelectionChanged: (s) =>
                          setState(() => _codeTab = s.first),
                    ),
                    const SizedBox(height: 14),
                    if (_codeTab == 0)
                      CodeBlockViewer(
                        title: lesson.workedExamples.numpyFromScratch.title,
                        code: lesson.workedExamples.numpyFromScratch.code,
                        expectedOutput: lesson
                            .workedExamples.numpyFromScratch.expectedOutput,
                        explanation:
                            lesson.workedExamples.numpyFromScratch.explanation,
                      )
                    else
                      CodeBlockViewer(
                        title: lesson.workedExamples.scikitLearn.title,
                        code: lesson.workedExamples.scikitLearn.code,
                        expectedOutput:
                            lesson.workedExamples.scikitLearn.expectedOutput,
                        explanation:
                            lesson.workedExamples.scikitLearn.explanation,
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // 4. Assumptions, Edge Cases, Pitfalls, Hyperparameters, When to Use vs Avoid
              _SectionCard(
                icon: Icons.engineering_rounded,
                title: '4. Practical Engineering & Tuning Guide',
                accent: AppTheme.accentEmerald,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _SubList(
                      title: 'Assumptions',
                      items: lesson.practicalGuide.assumptions,
                      icon: Icons.rule_rounded,
                      color: AppTheme.accentCyan,
                    ),
                    _SubList(
                      title: 'Edge Cases',
                      items: lesson.practicalGuide.edgeCases,
                      icon: Icons.warning_amber_rounded,
                      color: AppTheme.accentAmber,
                    ),
                    _SubList(
                      title: 'Common Pitfalls',
                      items: lesson.practicalGuide.commonPitfalls,
                      icon: Icons.bug_report_outlined,
                      color: AppTheme.accentRose,
                    ),
                    if (lesson.practicalGuide.hyperparameters.isNotEmpty) ...[
                      const SizedBox(height: 10),
                      Text(
                        'Hyperparameter Tuning Guide',
                        style: theme.textTheme.titleSmall
                            ?.copyWith(fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 8),
                      for (final hp in lesson.practicalGuide.hyperparameters)
                        Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: theme.colorScheme.onSurface
                                .withValues(alpha: 0.04),
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: theme.dividerColor),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Text(
                                    hp.name,
                                    style: TextStyle(
                                      fontFamily: 'monospace',
                                      fontWeight: FontWeight.w800,
                                      color: theme.colorScheme.secondary,
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      '• ${hp.role}',
                                      style: theme.textTheme.bodySmall,
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 4),
                              Text('Typical: ${hp.typicalValues}',
                                  style: theme.textTheme.bodySmall
                                      ?.copyWith(fontWeight: FontWeight.w600)),
                              Text('Tip: ${hp.tuningTip}',
                                  style: theme.textTheme.bodySmall),
                            ],
                          ),
                        ),
                    ],
                    const SizedBox(height: 10),
                    LayoutBuilder(
                      builder: (ctx, c) {
                        final sideBySide = c.maxWidth >= 560;
                        final useBox = _UseAvoidBox(
                          title: 'When to Use',
                          items: lesson.practicalGuide.whenToUse,
                          color: AppTheme.accentEmerald,
                          icon: Icons.check_circle_outline,
                        );
                        final avoidBox = _UseAvoidBox(
                          title: 'When to Avoid',
                          items: lesson.practicalGuide.whenToAvoid,
                          color: AppTheme.accentRose,
                          icon: Icons.cancel_outlined,
                        );
                        if (sideBySide) {
                          return Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(child: useBox),
                              const SizedBox(width: 12),
                              Expanded(child: avoidBox),
                            ],
                          );
                        }
                        return Column(
                          children: [
                            useBox,
                            const SizedBox(height: 10),
                            avoidBox,
                          ],
                        );
                      },
                    ),
                  ],
                ),
              ),

              // 5. Deep Reference Notes
              if (lesson.extractedSections.isNotEmpty) ...[
                const SizedBox(height: 18),
                Card(
                  clipBehavior: Clip.antiAlias,
                  child: ExpansionTile(
                    leading: Icon(Icons.library_books_outlined,
                        color: theme.colorScheme.secondary),
                    title: const Text(
                      'Deep Reference Notes',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      '${lesson.extractedSections.length} structured study notes • 100% offline',
                      style: theme.textTheme.bodySmall,
                    ),
                    childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                    children: [
                      for (final sec in lesson.extractedSections) ...[
                        Align(
                          alignment: Alignment.centerLeft,
                          child: Text(
                            sec.heading,
                            style: theme.textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.w700,
                              color: theme.colorScheme.primary,
                            ),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Align(
                          alignment: Alignment.centerLeft,
                          child: Text(
                            sec.summary,
                            style: theme.textTheme.bodySmall
                                ?.copyWith(height: 1.5),
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                    ],
                  ),
                ),
              ],

              const SizedBox(height: 22),

              // Bottom Action Bar: Mark Studied (Seeds SM-2) + Start Adaptive Quiz
              Card(
                color: theme.colorScheme.primary.withValues(alpha: 0.12),
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Ready to Lock In Mastery?',
                            style: theme.textTheme.titleMedium
                                ?.copyWith(fontWeight: FontWeight.w800),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${lesson.quiz.length} progressive questions (Beginner → Expert) + ${lesson.flashcards.length} SM-2 cards',
                            style: theme.textTheme.bodySmall,
                          ),
                        ],
                      ),
                      Wrap(
                        spacing: 10,
                        runSpacing: 8,
                        children: [
                          OutlinedButton.icon(
                            onPressed: () async {
                              await widget.controller.markLessonStudied(lesson);
                              if (!context.mounted) return;
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text(
                                    'Marked studied & added flashcards/formulas to SM-2 deck!',
                                  ),
                                ),
                              );
                            },
                            icon: Icon(
                              isRead
                                  ? Icons.check_circle
                                  : Icons.bookmark_added_outlined,
                            ),
                            label: Text(
                              isRead ? 'Studied (Sync SM-2)' : 'Mark Studied',
                            ),
                          ),
                          TactileButton(
                            height: 44,
                            color: const Color(0xFF10B981),
                            onPressed: () async {
                              widget.controller.sound.playTap();
                              if (widget.onPlayInteractiveLesson != null) {
                                widget.onPlayInteractiveLesson!();
                              } else {
                                await Navigator.of(context).push(
                                  MaterialPageRoute<void>(
                                    builder: (_) => GamifiedLessonScreen(
                                      controller: widget.controller,
                                      lesson: lesson,
                                      onOpenGuidebook: () {},
                                    ),
                                  ),
                                );
                              }
                            },
                            child: const Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.play_arrow_rounded, size: 20),
                                SizedBox(width: 5),
                                Text('Play Interactive Lesson'),
                              ],
                            ),
                          ),
                          FilledButton.tonalIcon(
                            onPressed: () async {
                              widget.controller.sound.playTap();
                              if (!isRead) {
                                await widget.controller
                                    .markLessonStudied(lesson);
                              }
                              if (!context.mounted) return;
                              await Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => AdaptiveQuizScreen(
                                    controller: widget.controller,
                                    lesson: lesson,
                                  ),
                                ),
                              );
                            },
                            icon: const Icon(Icons.quiz_rounded),
                            label: const Text('Classic Quiz'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 36),
            ],
          ),
        ),
      ),
    );

    if (wideForInlineDrawer && _scratchpadOpen) {
      return Row(
        children: [
          Expanded(child: bodyContent),
          SizedBox(
            width: 340,
            child: ScratchpadDrawer(
              controller: widget.controller,
              lessonSlug: lesson.slug,
              lessonTitle: lesson.title,
              onClose: () => setState(() => _scratchpadOpen = false),
            ),
          ),
        ],
      );
    }

    return bodyContent;
  }
}

class _SectionCard extends StatelessWidget {
  const _SectionCard({
    required this.icon,
    required this.title,
    required this.accent,
    required this.child,
  });

  final IconData icon;
  final String title;
  final Color accent;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(icon, size: 20, color: accent),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    title,
                    style: theme.textTheme.titleMedium
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            child,
          ],
        ),
      ),
    );
  }
}

class _CalloutBox extends StatelessWidget {
  const _CalloutBox({
    required this.title,
    required this.text,
    required this.color,
  });

  final String title;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(10),
        border: Border(left: BorderSide(color: color, width: 3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w800,
              color: color,
            ),
          ),
          const SizedBox(height: 4),
          Text(text, style: theme.textTheme.bodyMedium?.copyWith(height: 1.5)),
        ],
      ),
    );
  }
}

class _BulletLine extends StatelessWidget {
  const _BulletLine({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('•  ', style: TextStyle(fontWeight: FontWeight.w800)),
          Expanded(
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(height: 1.45),
            ),
          ),
        ],
      ),
    );
  }
}

class _SubList extends StatelessWidget {
  const _SubList({
    required this.title,
    required this.items,
    required this.icon,
    required this.color,
  });

  final String title;
  final List<String> items;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 16, color: color),
              const SizedBox(width: 6),
              Text(title,
                  style: Theme.of(context)
                      .textTheme
                      .titleSmall
                      ?.copyWith(fontWeight: FontWeight.w700)),
            ],
          ),
          const SizedBox(height: 6),
          for (final item in items) _BulletLine(text: item),
        ],
      ),
    );
  }
}

class _UseAvoidBox extends StatelessWidget {
  const _UseAvoidBox({
    required this.title,
    required this.items,
    required this.color,
    required this.icon,
  });

  final String title;
  final List<String> items;
  final Color color;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 17, color: color),
              const SizedBox(width: 6),
              Text(
                title,
                style: TextStyle(fontWeight: FontWeight.w800, color: color),
              ),
            ],
          ),
          const SizedBox(height: 8),
          for (final it in items) _BulletLine(text: it),
        ],
      ),
    );
  }
}

class _MetaChip extends StatelessWidget {
  const _MetaChip({
    required this.icon,
    required this.label,
    required this.color,
  });

  final IconData icon;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: color),
          const SizedBox(width: 5),
          Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}
