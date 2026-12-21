import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';

/// 100% offline Python syntax-highlighted code block with one-tap copy and
/// optional expected console output panel.
class CodeBlockViewer extends StatefulWidget {
  const CodeBlockViewer({
    super.key,
    required this.code,
    this.title,
    this.expectedOutput,
    this.explanation,
  });

  final String code;
  final String? title;
  final String? expectedOutput;
  final String? explanation;

  @override
  State<CodeBlockViewer> createState() => _CodeBlockViewerState();
}

class _CodeBlockViewerState extends State<CodeBlockViewer> {
  bool _copied = false;

  static final RegExp _tokenPattern = RegExp(
    r'(#[^\n]*)' // 1: comment
    r'|("""[\s\S]*?"""|'
    r"'''[\s\S]*?'''|"
    r'"(?:\\.|[^"\\])*"|'
    r"'(?:\\.|[^'\\])*')" // 2: string
    r'|(@[A-Za-z_]\w*)' // 3: decorator
    r'|\b(def|class|return|import|from|as|if|elif|else|for|while|in|not|and|or|is|None|True|False|try|except|with|yield|lambda|pass|break|continue|raise)\b' // 4: keyword
    r'|\b(np|pd|plt|sns|sklearn|self|range|len|print|zip|enumerate|sum|min|max|abs|float|int|list|dict|set|tuple|super|isinstance)\b' // 5: builtin/ml alias
    r'|\b(\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b', // 6: number
  );

  List<TextSpan> _highlightPython(String source) {
    final spans = <TextSpan>[];
    int lastEnd = 0;

    for (final m in _tokenPattern.allMatches(source)) {
      if (m.start > lastEnd) {
        spans.add(TextSpan(text: source.substring(lastEnd, m.start)));
      }
      final text = m.group(0)!;
      Color color;
      FontWeight weight = FontWeight.normal;
      FontStyle style = FontStyle.normal;

      if (m.group(1) != null) {
        color = const Color(0xFF6B7C93);
        style = FontStyle.italic;
      } else if (m.group(2) != null) {
        color = const Color(0xFF86EFAC);
      } else if (m.group(3) != null) {
        color = const Color(0xFFFDE047);
      } else if (m.group(4) != null) {
        color = const Color(0xFFC084FC);
        weight = FontWeight.w600;
      } else if (m.group(5) != null) {
        color = const Color(0xFF38BDF8);
      } else {
        color = const Color(0xFFFDBA74);
      }

      spans.add(
        TextSpan(
          text: text,
          style: TextStyle(color: color, fontWeight: weight, fontStyle: style),
        ),
      );
      lastEnd = m.end;
    }

    if (lastEnd < source.length) {
      spans.add(TextSpan(text: source.substring(lastEnd)));
    }
    return spans;
  }

  Future<void> _copyCode() async {
    await Clipboard.setData(ClipboardData(text: widget.code));
    if (!mounted) return;
    setState(() => _copied = true);
    Future.delayed(const Duration(seconds: 2), () {
      if (mounted) setState(() => _copied = false);
    });
  }

  @override
  Widget build(BuildContext context) {
    final codeBg = const Color(0xFF0A0F1D);
    final headerBg = const Color(0xFF141D33);
    final border = const Color(0xFF253252);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          decoration: BoxDecoration(
            color: codeBg,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: border),
          ),
          clipBehavior: Clip.antiAlias,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                color: headerBg,
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                child: Row(
                  children: [
                    const Icon(Icons.code, size: 16, color: Color(0xFF38BDF8)),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        widget.title ?? 'Python',
                        style: const TextStyle(
                          color: Color(0xFFE2E8F0),
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    TextButton.icon(
                      onPressed: _copyCode,
                      style: TextButton.styleFrom(
                        foregroundColor: _copied
                            ? const Color(0xFF34D399)
                            : const Color(0xFF94A3B8),
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 4),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                      icon: Icon(_copied ? Icons.check : Icons.copy, size: 15),
                      label: Text(_copied ? 'Copied' : 'Copy',
                          style: const TextStyle(fontSize: 12)),
                    ),
                  ],
                ),
              ),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.all(14),
                child: SelectableText.rich(
                  TextSpan(
                    style: const TextStyle(
                      fontFamily: 'monospace',
                      fontSize: 13,
                      height: 1.5,
                      color: Color(0xFFE2E8F0),
                    ),
                    children: _highlightPython(widget.code),
                  ),
                ),
              ),
              if (widget.expectedOutput != null &&
                  widget.expectedOutput!.trim().isNotEmpty) ...[
                Container(
                  color: const Color(0xFF0E1729),
                  padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'EXPECTED OUTPUT',
                        style: TextStyle(
                          fontSize: 10,
                          letterSpacing: 1.1,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF34D399),
                        ),
                      ),
                      const SizedBox(height: 6),
                      SelectableText(
                        widget.expectedOutput!,
                        style: const TextStyle(
                          fontFamily: 'monospace',
                          fontSize: 12.5,
                          height: 1.45,
                          color: Color(0xFFCBD5E1),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
        if (widget.explanation != null &&
            widget.explanation!.trim().isNotEmpty) ...[
          const SizedBox(height: 10),
          Text(
            widget.explanation!,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(height: 1.55),
          ),
        ],
      ],
    );
  }
}
