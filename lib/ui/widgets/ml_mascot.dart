import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

enum MascotMood {
  idle,
  happy,
  encouraging,
  celebrating,
}

/// Backward-compatible alias so both `MLMascot` and `MlMascot` work cleanly.
typedef MlMascot = MLMascot;

/// Cute, minimalist animated ML robot-owl / neural-spark companion ("Byte")
/// drawn natively in emerald green, sky blue, and warm amber with 4 dynamic
/// emotional states: `idle`, `happy`, `encouraging`, and `celebrating`.
class MLMascot extends StatefulWidget {
  const MLMascot({
    super.key,
    this.mood = MascotMood.idle,
    this.size = 76,
    this.animate = true,
  });

  final MascotMood mood;
  final double size;
  final bool animate;

  @override
  State<MLMascot> createState() => _MLMascotState();
}

class _MLMascotState extends State<MLMascot> with SingleTickerProviderStateMixin {
  late AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1650),
    );
    if (widget.animate) {
      _ctrl.repeat();
    }
  }

  @override
  void didUpdateWidget(covariant MLMascot oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.animate && !_ctrl.isAnimating) {
      _ctrl.repeat();
    } else if (!widget.animate && _ctrl.isAnimating) {
      _ctrl.stop();
    }
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: AnimatedBuilder(
        animation: _ctrl,
        builder: (context, _) {
          final t = _ctrl.value * 2 * math.pi;
          double dy = 0;
          double tilt = 0;
          double scale = 1.0;

          switch (widget.mood) {
            case MascotMood.idle:
              // Gentle floating / breathing bounce
              dy = math.sin(t) * 3.0;
              scale = 1.0 + math.sin(t) * 0.018;
              break;
            case MascotMood.happy:
              // Excited jump + sparkle on correct answers & streaks
              dy = -math.sin(t * 2).abs() * 8.0;
              scale = 1.0 + math.sin(t * 2).abs() * 0.055;
              break;
            case MascotMood.encouraging:
              // Supportive, thoughtful tilt on mistakes (warm & never harsh)
              dy = math.sin(t) * 1.5;
              tilt = -0.10 + math.sin(t) * 0.03;
              break;
            case MascotMood.celebrating:
              // Cheerful celebratory bounce
              dy = -math.sin(t * 2).abs() * 9.5;
              tilt = math.sin(t * 2) * 0.10;
              scale = 1.03 + math.sin(t * 2).abs() * 0.065;
              break;
          }

          return Transform.translate(
            offset: Offset(0, dy),
            child: Transform.rotate(
              angle: tilt,
              child: Transform.scale(
                scale: scale,
                child: CustomPaint(
                  size: Size.square(widget.size),
                  painter: _NeuralSparkMascotPainter(
                    mood: widget.mood,
                    phase: _ctrl.value,
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _NeuralSparkMascotPainter extends CustomPainter {
  const _NeuralSparkMascotPainter({required this.mood, required this.phase});

  final MascotMood mood;
  final double phase;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final cx = w * 0.5;

    final bodyPrimary = switch (mood) {
      MascotMood.happy || MascotMood.celebrating => const Color(0xFF10B981),
      MascotMood.encouraging => const Color(0xFF14B8A6),
      MascotMood.idle => const Color(0xFF10B981),
    };
    final bodyShadow = switch (mood) {
      MascotMood.encouraging => const Color(0xFF0F766E),
      _ => const Color(0xFF059669),
    };
    const skyBlue = Color(0xFF38BDF8);
    const skyBlueDeep = Color(0xFF0EA5E9);
    const warmAmber = Color(0xFFF59E0B);
    const brightAmber = Color(0xFFFBBF24);
    const visorDark = Color(0xFF0F172A);

    final eyeGlow =
        mood == MascotMood.encouraging ? brightAmber : skyBlue;

    // 1. Pulsing neural spark antenna on top
    final pulse = 0.55 + 0.45 * math.sin(phase * 2 * math.pi).abs();
    canvas.drawLine(
      Offset(cx, h * 0.15),
      Offset(cx, h * 0.25),
      Paint()
        ..color = bodyShadow
        ..strokeWidth = w * 0.042
        ..strokeCap = StrokeCap.round,
    );
    // Soft glowing aura around neural spark star
    canvas.drawCircle(
      Offset(cx, h * 0.115),
      w * (0.085 + 0.02 * pulse),
      Paint()..color = brightAmber.withValues(alpha: 0.28 * pulse),
    );
    // 4-point neural spark diamond
    final sy = h * 0.115;
    final rOuter = w * 0.082;
    final rInner = w * 0.028;
    final sparkPath = Path()
      ..moveTo(cx, sy - rOuter)
      ..lineTo(cx + rInner, sy - rInner)
      ..lineTo(cx + rOuter, sy)
      ..lineTo(cx + rInner, sy + rInner)
      ..lineTo(cx, sy + rOuter)
      ..lineTo(cx - rInner, sy + rInner)
      ..lineTo(cx - rOuter, sy)
      ..lineTo(cx - rInner, sy - rInner)
      ..close();
    canvas.drawPath(sparkPath, Paint()..color = brightAmber);
    canvas.drawCircle(Offset(cx, sy), w * 0.022, Paint()..color = Colors.white);

    // 2. Side wings in sky blue + emerald shadow (flap when happy/celebrating)
    final wingLift =
        (mood == MascotMood.happy || mood == MascotMood.celebrating)
            ? -h * 0.085 * math.sin(phase * 4 * math.pi).abs()
            : 0.0;
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.15, h * 0.58 + wingLift),
        width: w * 0.18,
        height: h * 0.30,
      ),
      Paint()..color = skyBlueDeep,
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.85, h * 0.58 + wingLift),
        width: w * 0.18,
        height: h * 0.30,
      ),
      Paint()..color = skyBlueDeep,
    );

    // 3. Cute owl ear tufts
    final leftEar = Path()
      ..moveTo(w * 0.23, h * 0.32)
      ..lineTo(w * 0.19, h * 0.18)
      ..lineTo(w * 0.36, h * 0.26)
      ..close();
    final rightEar = Path()
      ..moveTo(w * 0.77, h * 0.32)
      ..lineTo(w * 0.81, h * 0.18)
      ..lineTo(w * 0.64, h * 0.26)
      ..close();
    canvas.drawPath(leftEar, Paint()..color = bodyPrimary);
    canvas.drawPath(rightEar, Paint()..color = bodyPrimary);

    // 4. Rounded owl-bot torso with 3D lower ledge
    final bodyRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(w * 0.18, h * 0.23, w * 0.64, h * 0.62),
      Radius.circular(w * 0.26),
    );
    canvas.drawRRect(
      bodyRect.shift(Offset(0, h * 0.045)),
      Paint()..color = bodyShadow,
    );
    canvas.drawRRect(bodyRect, Paint()..color = bodyPrimary);

    // 5. Sleek dark slate visor with electric-blue rim
    final visorRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(w * 0.24, h * 0.33, w * 0.52, h * 0.26),
      Radius.circular(w * 0.12),
    );
    canvas.drawRRect(visorRect, Paint()..color = visorDark);
    canvas.drawRRect(
      visorRect,
      Paint()
        ..color = skyBlue.withValues(alpha: 0.5)
        ..style = PaintingStyle.stroke
        ..strokeWidth = w * 0.016,
    );

    // 6. Expressive Eyes
    final blinking = mood == MascotMood.idle && phase > 0.92;
    final leftEye = Offset(w * 0.39, h * 0.45);
    final rightEye = Offset(w * 0.61, h * 0.45);
    final eyeR = w * 0.070;

    if (mood == MascotMood.happy || mood == MascotMood.celebrating) {
      // Excited smiling arcs ^_^
      final arcPaint = Paint()
        ..color = eyeGlow
        ..style = PaintingStyle.stroke
        ..strokeWidth = w * 0.048
        ..strokeCap = StrokeCap.round;
      canvas.drawArc(
        Rect.fromCircle(center: leftEye.translate(0, 2), radius: eyeR),
        math.pi * 1.12,
        math.pi * 0.76,
        false,
        arcPaint,
      );
      canvas.drawArc(
        Rect.fromCircle(center: rightEye.translate(0, 2), radius: eyeR),
        math.pi * 1.12,
        math.pi * 0.76,
        false,
        arcPaint,
      );
    } else if (blinking) {
      final linePaint = Paint()
        ..color = eyeGlow
        ..strokeWidth = w * 0.036
        ..strokeCap = StrokeCap.round;
      canvas.drawLine(
        leftEye.translate(-eyeR, 0),
        leftEye.translate(eyeR, 0),
        linePaint,
      );
      canvas.drawLine(
        rightEye.translate(-eyeR, 0),
        rightEye.translate(eyeR, 0),
        linePaint,
      );
    } else {
      canvas.drawCircle(leftEye, eyeR, Paint()..color = eyeGlow);
      canvas.drawCircle(rightEye, eyeR, Paint()..color = eyeGlow);
      canvas.drawCircle(
        leftEye.translate(-eyeR * 0.28, -eyeR * 0.28),
        eyeR * 0.36,
        Paint()..color = Colors.white,
      );
      canvas.drawCircle(
        rightEye.translate(-eyeR * 0.28, -eyeR * 0.28),
        eyeR * 0.36,
        Paint()..color = Colors.white,
      );
    }

    // 7. Warm amber owl beak
    final beak = Path()
      ..moveTo(cx - w * 0.054, h * 0.54)
      ..lineTo(cx + w * 0.054, h * 0.54)
      ..lineTo(cx, h * 0.62)
      ..close();
    canvas.drawPath(beak, Paint()..color = brightAmber);

    // 8. Connected 3-node neural triad on chest
    final n1 = Offset(w * 0.39, h * 0.74);
    final n2 = Offset(cx, h * 0.69);
    final n3 = Offset(w * 0.61, h * 0.74);
    final edgePaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.85)
      ..strokeWidth = w * 0.022;
    canvas.drawLine(n1, n2, edgePaint);
    canvas.drawLine(n2, n3, edgePaint);
    canvas.drawLine(n1, n3, edgePaint..color = Colors.white.withValues(alpha: 0.45));
    final nodePaint = Paint()..color = Colors.white;
    canvas.drawCircle(n1, w * 0.028, nodePaint);
    canvas.drawCircle(n2, w * 0.028, nodePaint);
    canvas.drawCircle(n3, w * 0.028, nodePaint);

    // 9. Warm amber feet
    final footPaint = Paint()..color = warmAmber;
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.32, h * 0.86, w * 0.13, h * 0.08),
        Radius.circular(w * 0.04),
      ),
      footPaint,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.55, h * 0.86, w * 0.13, h * 0.08),
        Radius.circular(w * 0.04),
      ),
      footPaint,
    );

    // 10. Sparkles for happy / celebrating moods
    if (mood == MascotMood.happy || mood == MascotMood.celebrating) {
      canvas.drawCircle(
        Offset(w * 0.11, h * 0.22),
        w * 0.036,
        Paint()..color = brightAmber,
      );
      canvas.drawCircle(
        Offset(w * 0.89, h * 0.20),
        w * 0.030,
        Paint()..color = skyBlue,
      );
      canvas.drawCircle(
        Offset(w * 0.90, h * 0.36),
        w * 0.024,
        Paint()..color = brightAmber,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _NeuralSparkMascotPainter oldDelegate) =>
      oldDelegate.mood != mood || oldDelegate.phase != phase;
}
