import 'package:material_ui/material_ui.dart';
import 'package:flutter_math_fork/flutter_math.dart';

/// Offline LaTeX renderer powered by `flutter_math_fork` with graceful scroll
/// and error fallback so formulas render reliably across all screen sizes.
class LatexView extends StatelessWidget {
  const LatexView({
    super.key,
    required this.latex,
    this.fontSize = 17,
    this.displayMode = true,
  });

  final String latex;
  final double fontSize;
  final bool displayMode;

  @override
  Widget build(BuildContext context) {
    final textColor = Theme.of(context).colorScheme.onSurface;
    final clean = latex.trim();
    if (clean.isEmpty) return const SizedBox.shrink();

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Math.tex(
        clean,
        mathStyle: displayMode ? MathStyle.display : MathStyle.text,
        textStyle: TextStyle(fontSize: fontSize, color: textColor),
        onErrorFallback: (err) => SelectableText(
          clean,
          style: TextStyle(
            fontFamily: 'monospace',
            fontSize: fontSize * 0.85,
            color: textColor,
          ),
        ),
      ),
    );
  }
}
