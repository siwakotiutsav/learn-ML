import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

enum MascotMood {
  idle,
  happy,
  encouraging,
  celebrating,
}

/// Original lightweight vector ML robot-owl companion ("Byte") rendered
/// natively via CustomPainter with smooth idle bounce, happy jumps, and
/// encouraging head tilts. Zero external images or network calls.
class MlMascot extends StatefulWidget {
  const MlMascot({
    super.key,
    this.mood = MascotMood.idle,
    this.size = 76,
    this.animate = true,
  });

  final MascotMood mood;
  final double size;
  final bool animate;

  @override
  State<MlMascot> createState() => _MlMascotState();
}

class _MlMascotState extends State<MlMascot> with SingleTickerProviderStateMixin {
  late AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1600),
    );
    if (widget.animate) {
      _ctrl.repeat();
    }
  }

  @override
  void didUpdateWidget(covariant MlMascot oldWidget) {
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
              dy = math.sin(t) * 3.0;
              break;
            case MascotMood.happy:
              dy = -math.sin(t * 2).abs() * 7.0;
              scale = 1.0 + math.sin(t * 2).abs() * 0.05;
              break;
            case MascotMood.encouraging:
              dy = math.sin(t) * 1.5;
              tilt = -0.09 + math.sin(t) * 0.03;
              break;
            case MascotMood.celebrating:
              dy = -math.sin(t * 2).abs() * 9.0;
              tilt = math.sin(t * 2) * 0.09;
              scale = 1.03 + math.sin(t * 2).abs() * 0.06;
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
                  painter: _ByteMascotPainter(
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

class _ByteMascotPainter extends CustomPainter {
  const _ByteMascotPainter({required this.mood, required this.phase});

  final MascotMood mood;
  final double phase;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final cx = w * 0.5;

    final bodyPrimary = switch (mood) {
      MascotMood.happy || MascotMood.celebrating => const Color(0xFF10B981),
      MascotMood.encouraging => const Color(0xFF6366F1),
      MascotMood.idle => const Color(0xFF22C55E),
    };
    final bodyShadow = switch (mood) {
      MascotMood.happy || MascotMood.celebrating => const Color(0xFF059669),
      MascotMood.encouraging => const Color(0xFF4F46E5),
      MascotMood.idle => const Color(0xFF16A34A),
    };
    final accentGold = const Color(0xFFFBBF24);
    final visorDark = const Color(0xFF0F172A);
    final eyeGlow = switch (mood) {
      MascotMood.encouraging => const Color(0xFFFDE047),
      _ => const Color(0xFF38BDF8),
    };

    // Neural node antenna on top
    final stemPaint = Paint()
      ..color = bodyShadow
      ..strokeWidth = w * 0.045
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(Offset(cx, h * 0.14), Offset(cx, h * 0.24), stemPaint);
    canvas.drawCircle(
      Offset(cx, h * 0.11),
      w * 0.065,
      Paint()..color = accentGold,
    );

    // Side wings (flap slightly when happy/celebrating)
    final wingLift =
        (mood == MascotMood.happy || mood == MascotMood.celebrating)
            ? -h * 0.08 * math.sin(phase * 4 * math.pi).abs()
            : 0.0;
    final wingPaint = Paint()..color = bodyShadow;
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.15, h * 0.58 + wingLift),
        width: w * 0.18,
        height: h * 0.30,
      ),
      wingPaint,
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.85, h * 0.58 + wingLift),
        width: w * 0.18,
        height: h * 0.30,
      ),
      wingPaint,
    );

    // Rounded owl-bot torso shadow + main body
    final bodyRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(w * 0.18, h * 0.22, w * 0.64, h * 0.64),
      Radius.circular(w * 0.28),
    );
    canvas.drawRRect(
      bodyRect.shift(Offset(0, h * 0.04)),
      Paint()..color = bodyShadow,
    );
    canvas.drawRRect(bodyRect, Paint()..color = bodyPrimary);

    // Cute ear tufts (owl silhouette)
    final leftEar = Path()
      ..moveTo(w * 0.23, h * 0.31)
      ..lineTo(w * 0.20, h * 0.17)
      ..lineTo(w * 0.35, h * 0.25)
      ..close();
    final rightEar = Path()
      ..moveTo(w * 0.77, h * 0.31)
      ..lineTo(w * 0.80, h * 0.17)
      ..lineTo(w * 0.65, h * 0.25)
      ..close();
    canvas.drawPath(leftEar, Paint()..color = bodyPrimary);
    canvas.drawPath(rightEar, Paint()..color = bodyPrimary);

    // Face visor
    final visorRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(w * 0.25, h * 0.33, w * 0.50, h * 0.26),
      Radius.circular(w * 0.12),
    );
    canvas.drawRRect(visorRect, Paint()..color = visorDark);

    // Expressive eyes
    final blinking = mood == MascotMood.idle && phase > 0.92;
    final leftEye = Offset(w * 0.39, h * 0.45);
    final rightEye = Offset(w * 0.61, h * 0.45);
    final eyeR = w * 0.068;

    if (mood == MascotMood.happy || mood == MascotMood.celebrating) {
      // Happy upward arcs ^_^
      final arcPaint = Paint()
        ..color = eyeGlow
        ..style = PaintingStyle.stroke
        ..strokeWidth = w * 0.045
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
        ..strokeWidth = w * 0.035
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
      // Pupils / sparkle highlight
      canvas.drawCircle(
        leftEye.translate(-eyeR * 0.28, -eyeR * 0.28),
        eyeR * 0.34,
        Paint()..color = Colors.white,
      );
      canvas.drawCircle(
        rightEye.translate(-eyeR * 0.28, -eyeR * 0.28),
        eyeR * 0.34,
        Paint()..color = Colors.white,
      );
    }

    // Golden owl beak
    final beak = Path()
      ..moveTo(cx - w * 0.055, h * 0.54)
      ..lineTo(cx + w * 0.055, h * 0.54)
      ..lineTo(cx, h * 0.62)
      ..close();
    canvas.drawPath(beak, Paint()..color = accentGold);

    // Belly chest plate with tiny neural nodes
    final bellyRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(w * 0.33, h * 0.65, w * 0.34, h * 0.16),
      Radius.circular(w * 0.08),
    );
    canvas.drawRRect(
      bellyRect,
      Paint()..color = Colors.white.withValues(alpha: 0.20),
    );
    final nodePaint = Paint()..color = Colors.white.withValues(alpha: 0.85);
    canvas.drawCircle(Offset(w * 0.42, h * 0.73), w * 0.025, nodePaint);
    canvas.drawCircle(Offset(cx, h * 0.73), w * 0.025, nodePaint);
    canvas.drawCircle(Offset(w * 0.58, h * 0.73), w * 0.025, nodePaint);

    // Feet
    final footPaint = Paint()..color = accentGold;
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

    // Celebration sparkles
    if (mood == MascotMood.happy || mood == MascotMood.celebrating) {
      final sparkPaint = Paint()..color = accentGold;
      canvas.drawCircle(Offset(w * 0.12, h * 0.22), w * 0.032, sparkPaint);
      canvas.drawCircle(Offset(w * 0.88, h * 0.20), w * 0.026, sparkPaint);
      canvas.drawCircle(Offset(w * 0.90, h * 0.35), w * 0.020, Paint()..color = eyeGlow);
    }
  }

  @override
  bool shouldRepaint(covariant _ByteMascotPainter oldDelegate) =>
      oldDelegate.mood != mood || oldDelegate.phase != phase;
}
