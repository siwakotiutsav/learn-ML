import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'ml_mascot.dart';
import 'tactile_button.dart';

/// Duolingo-style Lesson Complete Celebration Screen with animated confetti
/// burst, bouncing mascot, XP count-up animation, pulsing streak flame, and
/// accuracy/mastery summary cards.
class LessonCelebrationView extends StatefulWidget {
  const LessonCelebrationView({
    super.key,
    required this.lessonTitle,
    required this.xpEarned,
    required this.accuracyPercent,
    required this.streakDays,
    required this.updatedMastery,
    required this.onContinue,
    required this.onOpenGuidebook,
  });

  final String lessonTitle;
  final int xpEarned;
  final int accuracyPercent;
  final int streakDays;
  final double updatedMastery;
  final VoidCallback onContinue;
  final VoidCallback onOpenGuidebook;

  @override
  State<LessonCelebrationView> createState() => _LessonCelebrationViewState();
}

class _LessonCelebrationViewState extends State<LessonCelebrationView>
    with SingleTickerProviderStateMixin {
  late AnimationController _confettiCtrl;
  late List<_ConfettiPiece> _pieces;

  @override
  void initState() {
    super.initState();
    final rng = math.Random(42);
    const palette = [
      Color(0xFF10B981),
      Color(0xFF38BDF8),
      Color(0xFFF59E0B),
      Color(0xFF8B5CF6),
      Color(0xFFF43F5E),
      Color(0xFFFFD700),
    ];
    _pieces = List.generate(
      46,
      (i) => _ConfettiPiece(
        x: rng.nextDouble(),
        startY: -0.15 - rng.nextDouble() * 0.4,
        speed: 0.55 + rng.nextDouble() * 0.8,
        drift: (rng.nextDouble() - 0.5) * 0.25,
        size: 6 + rng.nextDouble() * 7,
        spin: (rng.nextDouble() - 0.5) * 8,
        color: palette[i % palette.length],
      ),
    );
    _confettiCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2800),
    )..repeat();
  }

  @override
  void dispose() {
    _confettiCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Stack(
      children: [
        // Confetti burst layer
        Positioned.fill(
          child: IgnorePointer(
            child: AnimatedBuilder(
              animation: _confettiCtrl,
              builder: (_, _) => CustomPaint(
                painter: _ConfettiPainter(
                  pieces: _pieces,
                  progress: _confettiCtrl.value,
                ),
              ),
            ),
          ),
        ),

        // Main celebration content
        Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 480),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Center(
                    child: MlMascot(
                      mood: MascotMood.celebrating,
                      size: 118,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Lesson Complete!',
                    textAlign: TextAlign.center,
                    style: theme.textTheme.headlineMedium?.copyWith(
                      fontWeight: FontWeight.w900,
                      color: const Color(0xFFF59E0B),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    widget.lessonTitle,
                    textAlign: TextAlign.center,
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 22),

                  // Animated XP + Accuracy + Streak cards
                  Row(
                    children: [
                      Expanded(
                        child: _CelebrationStatCard(
                          label: 'TOTAL XP',
                          color: const Color(0xFFF59E0B),
                          icon: Icons.bolt_rounded,
                          valueBuilder: () => TweenAnimationBuilder<int>(
                            tween: IntTween(begin: 0, end: widget.xpEarned),
                            duration: const Duration(milliseconds: 950),
                            builder: (_, val, _) => Text(
                              '+$val',
                              style: const TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.w900,
                                color: Color(0xFFF59E0B),
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _CelebrationStatCard(
                          label: 'ACCURACY',
                          color: AppTheme.accentEmerald,
                          icon: Icons.track_changes_rounded,
                          valueBuilder: () => Text(
                            '${widget.accuracyPercent}%',
                            style: const TextStyle(
                              fontSize: 22,
                              fontWeight: FontWeight.w900,
                              color: AppTheme.accentEmerald,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _CelebrationStatCard(
                          label: 'STREAK',
                          color: const Color(0xFFFF9600),
                          icon: Icons.local_fire_department_rounded,
                          valueBuilder: () => Text(
                            '${widget.streakDays}d',
                            style: const TextStyle(
                              fontSize: 22,
                              fontWeight: FontWeight.w900,
                              color: Color(0xFFFF9600),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        children: [
                          Icon(
                            Icons.workspace_premium_rounded,
                            color: AppTheme.masteryColor(widget.updatedMastery),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Topic Mastery updated to ${widget.updatedMastery.round()}% • Cards queued in SM-2',
                              style: theme.textTheme.bodySmall?.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 24),
                  TactileButton(
                    expand: true,
                    color: const Color(0xFF10B981),
                    onPressed: widget.onContinue,
                    child: const Text('CONTINUE SKILL PATH'),
                  ),
                  const SizedBox(height: 12),
                  TactileButton(
                    expand: true,
                    color: theme.brightness == Brightness.dark
                        ? const Color(0xFF1E293B)
                        : const Color(0xFFE2E8F0),
                    foregroundColor: theme.colorScheme.onSurface,
                    onPressed: widget.onOpenGuidebook,
                    child: const Text('OPEN LESSON GUIDEBOOK'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _CelebrationStatCard extends StatelessWidget {
  const _CelebrationStatCard({
    required this.label,
    required this.color,
    required this.icon,
    required this.valueBuilder,
  });

  final String label;
  final Color color;
  final IconData icon;
  final Widget Function() valueBuilder;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color, width: 2),
      ),
      child: Column(
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w900,
              letterSpacing: 0.6,
              color: color,
            ),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 19, color: color),
              const SizedBox(width: 4),
              valueBuilder(),
            ],
          ),
        ],
      ),
    );
  }
}

class _ConfettiPiece {
  const _ConfettiPiece({
    required this.x,
    required this.startY,
    required this.speed,
    required this.drift,
    required this.size,
    required this.spin,
    required this.color,
  });

  final double x;
  final double startY;
  final double speed;
  final double drift;
  final double size;
  final double spin;
  final Color color;
}

class _ConfettiPainter extends CustomPainter {
  const _ConfettiPainter({required this.pieces, required this.progress});

  final List<_ConfettiPiece> pieces;
  final double progress;

  @override
  void paint(Canvas canvas, Size size) {
    for (final p in pieces) {
      final yNorm = (p.startY + progress * p.speed * 1.45) % 1.25 - 0.1;
      final xNorm = (p.x + math.sin(progress * math.pi * 2 + p.spin) * p.drift)
          .clamp(0.0, 1.0);
      final dx = xNorm * size.width;
      final dy = yNorm * size.height;

      canvas.save();
      canvas.translate(dx, dy);
      canvas.rotate(progress * p.spin * math.pi);
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(center: Offset.zero, width: p.size, height: p.size * 0.55),
          const Radius.circular(2),
        ),
        Paint()..color = p.color.withValues(alpha: 0.85),
      );
      canvas.restore();
    }
  }

  @override
  bool shouldRepaint(covariant _ConfettiPainter oldDelegate) =>
      oldDelegate.progress != progress;
}
