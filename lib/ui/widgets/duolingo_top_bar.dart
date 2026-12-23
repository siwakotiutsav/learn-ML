import 'package:material_ui/material_ui.dart';

import '../../state/app_controller.dart';
import '../theme.dart';

/// Sticky Duolingo-style top bar showing animated Streak Flame, Total XP,
/// Daily Goal Ring, and quick Sound Mute Toggle.
class DuolingoTopBar extends StatefulWidget {
  const DuolingoTopBar({
    super.key,
    required this.controller,
    this.title,
    this.leading,
  });

  final AppController controller;
  final String? title;
  final Widget? leading;

  @override
  State<DuolingoTopBar> createState() => _DuolingoTopBarState();
}

class _DuolingoTopBarState extends State<DuolingoTopBar>
    with SingleTickerProviderStateMixin {
  late AnimationController _flameCtrl;

  @override
  void initState() {
    super.initState();
    _flameCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _flameCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final streak = widget.controller.dashboard.studyStreakDays;
    final xp = widget.controller.totalXp;
    final dailyEarned = widget.controller.dailyXpEarned;
    final dailyGoal = widget.controller.dailyXpGoal;
    final progress = widget.controller.dailyGoalProgress;
    final soundOn = widget.controller.soundEnabled;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: theme.scaffoldBackgroundColor,
        border: Border(bottom: BorderSide(color: theme.dividerColor)),
      ),
      child: Row(
        children: [
          if (widget.leading != null) ...[
            widget.leading!,
            const SizedBox(width: 6),
          ],
          if (widget.title != null)
            Expanded(
              child: Text(
                widget.title!,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.titleMedium?.copyWith(
                  fontWeight: FontWeight.w900,
                  letterSpacing: -0.3,
                ),
              ),
            )
          else
            const Spacer(),

          // Animated Streak Flame
          Tooltip(
            message: '$streak day study streak',
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: AppTheme.accentAmber.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  AnimatedBuilder(
                    animation: _flameCtrl,
                    builder: (_, child) => Transform.scale(
                      scale: 0.94 + (_flameCtrl.value * 0.14),
                      child: child,
                    ),
                    child: Icon(
                      Icons.local_fire_department_rounded,
                      size: 19,
                      color: streak > 0
                          ? const Color(0xFFFF9600)
                          : AppTheme.accentAmber.withValues(alpha: 0.7),
                    ),
                  ),
                  const SizedBox(width: 4),
                  Text(
                    '$streak',
                    style: const TextStyle(
                      fontWeight: FontWeight.w900,
                      fontSize: 13.5,
                      color: Color(0xFFFF9600),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 8),

          // Total XP Badge
          Tooltip(
            message: 'Total XP earned locally',
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: const Color(0xFF38BDF8).withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.bolt_rounded,
                    size: 18,
                    color: Color(0xFF38BDF8),
                  ),
                  const SizedBox(width: 3),
                  Text(
                    '$xp XP',
                    style: const TextStyle(
                      fontWeight: FontWeight.w900,
                      fontSize: 13,
                      color: Color(0xFF38BDF8),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 8),

          // Daily Goal Ring
          Tooltip(
            message: 'Daily Goal: $dailyEarned / $dailyGoal XP',
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
              decoration: BoxDecoration(
                color: AppTheme.accentEmerald.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SizedBox(
                    width: 20,
                    height: 20,
                    child: TweenAnimationBuilder<double>(
                      tween: Tween<double>(begin: 0, end: progress),
                      duration: const Duration(milliseconds: 500),
                      builder: (_, val, _) => CircularProgressIndicator(
                        value: val,
                        strokeWidth: 3.2,
                        backgroundColor:
                            AppTheme.accentEmerald.withValues(alpha: 0.25),
                        valueColor: const AlwaysStoppedAnimation(
                          AppTheme.accentEmerald,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 6),
                  Text(
                    '$dailyEarned/$dailyGoal',
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 12,
                      color: AppTheme.accentEmerald,
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 4),

          // Quick Sound Mute Toggle
          IconButton(
            tooltip: soundOn ? 'Mute sound effects' : 'Enable sound effects',
            visualDensity: VisualDensity.compact,
            onPressed: () => widget.controller.toggleSound(),
            icon: Icon(
              soundOn ? Icons.volume_up_rounded : Icons.volume_off_rounded,
              size: 21,
              color: soundOn
                  ? theme.colorScheme.secondary
                  : theme.colorScheme.onSurface.withValues(alpha: 0.45),
            ),
          ),
        ],
      ),
    );
  }
}
