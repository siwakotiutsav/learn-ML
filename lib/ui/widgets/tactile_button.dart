import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// Duolingo-style 3D raised tactile button that physically depresses on tap
/// with a darker bottom ledge and crisp haptic feedback.
class TactileButton extends StatefulWidget {
  const TactileButton({
    super.key,
    required this.onPressed,
    required this.child,
    this.color = const Color(0xFF22C55E),
    this.shadowColor,
    this.foregroundColor = Colors.white,
    this.borderColor,
    this.height = 52,
    this.borderRadius = 18,
    this.ledgeHeight = 5.0,
    this.padding = const EdgeInsets.symmetric(horizontal: 20),
    this.expand = false,
  });

  final VoidCallback? onPressed;
  final Widget child;
  final Color color;
  final Color? shadowColor;
  final Color foregroundColor;
  final Color? borderColor;
  final double height;
  final double borderRadius;
  final double ledgeHeight;
  final EdgeInsetsGeometry padding;
  final bool expand;

  static Color darken(Color c, [double amount = 0.22]) {
    final hsl = HSLColor.fromColor(c);
    return hsl
        .withLightness((hsl.lightness - amount).clamp(0.0, 1.0))
        .toColor();
  }

  @override
  State<TactileButton> createState() => _TactileButtonState();
}

class _TactileButtonState extends State<TactileButton> {
  bool _pressed = false;

  void _handleDown(TapDownDetails _) {
    if (widget.onPressed == null) return;
    setState(() => _pressed = true);
    HapticFeedback.lightImpact();
  }

  void _handleUp(TapUpDetails _) {
    if (_pressed) setState(() => _pressed = false);
  }

  void _handleCancel() {
    if (_pressed) setState(() => _pressed = false);
  }

  @override
  Widget build(BuildContext context) {
    final disabled = widget.onPressed == null;
    final fill = disabled ? widget.color.withValues(alpha: 0.45) : widget.color;
    final ledge = widget.shadowColor ?? TactileButton.darken(fill, 0.18);
    final dy = _pressed ? widget.ledgeHeight : 0.0;

    return GestureDetector(
      onTapDown: _handleDown,
      onTapUp: _handleUp,
      onTapCancel: _handleCancel,
      onTap: widget.onPressed,
      child: Padding(
        padding: EdgeInsets.only(bottom: widget.ledgeHeight),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 70),
          curve: Curves.easeOut,
          width: widget.expand ? double.infinity : null,
          height: widget.height,
          transform: Matrix4.translationValues(0, dy, 0),
          padding: widget.padding,
          decoration: BoxDecoration(
            color: fill,
            borderRadius: BorderRadius.circular(widget.borderRadius),
            border: widget.borderColor != null
                ? Border.all(color: widget.borderColor!, width: 1.5)
                : null,
            boxShadow: _pressed
                ? const []
                : [
                    BoxShadow(
                      color: ledge,
                      offset: Offset(0, widget.ledgeHeight),
                      blurRadius: 0,
                    ),
                  ],
          ),
          child: Row(
            mainAxisSize: widget.expand ? MainAxisSize.max : MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: DefaultTextStyle.merge(
                    style: TextStyle(
                      color: widget.foregroundColor,
                      fontWeight: FontWeight.w800,
                      fontSize: 15,
                      letterSpacing: 0.4,
                    ),
                    child: IconTheme(
                      data: IconThemeData(
                        color: widget.foregroundColor,
                        size: 20,
                      ),
                      child: widget.child,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// 3D raised answer option tile used across multiple choice, true/false,
/// and match-pair exercises.
class TactileOptionCard extends StatefulWidget {
  const TactileOptionCard({
    super.key,
    required this.onTap,
    required this.child,
    this.selected = false,
    this.correct = false,
    this.wrong = false,
    this.disabled = false,
    this.padding = const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
  });

  final VoidCallback? onTap;
  final Widget child;
  final bool selected;
  final bool correct;
  final bool wrong;
  final bool disabled;
  final EdgeInsetsGeometry padding;

  @override
  State<TactileOptionCard> createState() => _TactileOptionCardState();
}

class _TactileOptionCardState extends State<TactileOptionCard> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    Color borderCol =
        isDark ? const Color(0xFF2B3A5C) : const Color(0xFFCBD5E1);
    Color faceCol = theme.cardTheme.color ??
        (isDark ? const Color(0xFF131B2E) : Colors.white);

    if (widget.correct) {
      borderCol = const Color(0xFF22C55E);
      faceCol = const Color(0xFF22C55E).withValues(alpha: isDark ? 0.22 : 0.14);
    } else if (widget.wrong) {
      borderCol = const Color(0xFFEF4444);
      faceCol = const Color(0xFFEF4444).withValues(alpha: isDark ? 0.22 : 0.14);
    } else if (widget.selected) {
      borderCol = const Color(0xFF0EA5E9);
      faceCol = const Color(0xFF0EA5E9).withValues(alpha: isDark ? 0.20 : 0.14);
    }

    final ledgeCol = widget.correct || widget.wrong || widget.selected
        ? TactileButton.darken(borderCol, 0.12)
        : (isDark ? const Color(0xFF1D2842) : const Color(0xFFCBD5E1));
    final offset = _pressed ? 3.5 : 0.0;

    return GestureDetector(
      onTapDown: (_) {
        if (widget.disabled || widget.onTap == null) return;
        setState(() => _pressed = true);
        HapticFeedback.lightImpact();
      },
      onTapUp: (_) {
        if (_pressed) setState(() => _pressed = false);
      },
      onTapCancel: () {
        if (_pressed) setState(() => _pressed = false);
      },
      onTap: widget.disabled ? null : widget.onTap,
      child: Padding(
        padding: const EdgeInsets.only(bottom: 4),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 80),
          transform: Matrix4.translationValues(0, offset, 0),
          decoration: BoxDecoration(
            color: faceCol,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: borderCol, width: 2.2),
            boxShadow: _pressed
                ? const []
                : [
                    BoxShadow(
                      color: ledgeCol,
                      offset: const Offset(0, 4.5),
                      blurRadius: 0,
                    ),
                  ],
          ),
          padding: widget.padding,
          child: widget.child,
        ),
      ),
    );
  }
}
