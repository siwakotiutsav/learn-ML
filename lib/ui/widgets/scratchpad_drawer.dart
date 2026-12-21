import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';

import '../../state/app_controller.dart';

/// Collapsible local scratchpad drawer persisting personal formulas, code notes,
/// and reminders directly to SQLite.
class ScratchpadDrawer extends StatefulWidget {
  const ScratchpadDrawer({
    super.key,
    required this.controller,
    required this.lessonSlug,
    required this.lessonTitle,
    this.onClose,
  });

  final AppController controller;
  final String lessonSlug;
  final String lessonTitle;
  final VoidCallback? onClose;

  @override
  State<ScratchpadDrawer> createState() => _ScratchpadDrawerState();
}

class _ScratchpadDrawerState extends State<ScratchpadDrawer> {
  late TextEditingController _textController;
  Timer? _debounce;
  bool _saving = false;
  DateTime? _lastSaved;

  @override
  void initState() {
    super.initState();
    final existing = widget.controller.noteForLesson(widget.lessonSlug);
    _textController = TextEditingController(text: existing?.content ?? '');
    _lastSaved = existing?.updatedAt;
  }

  @override
  void didUpdateWidget(covariant ScratchpadDrawer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.lessonSlug != widget.lessonSlug) {
      _debounce?.cancel();
      final existing = widget.controller.noteForLesson(widget.lessonSlug);
      _textController.text = existing?.content ?? '';
      _lastSaved = existing?.updatedAt;
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _textController.dispose();
    super.dispose();
  }

  void _onChanged(String value) {
    _debounce?.cancel();
    setState(() => _saving = true);
    _debounce = Timer(const Duration(milliseconds: 450), () async {
      await widget.controller.saveLessonNote(widget.lessonSlug, value);
      if (mounted) {
        setState(() {
          _saving = false;
          _lastSaved = DateTime.now();
        });
      }
    });
  }

  Future<void> _saveNow() async {
    _debounce?.cancel();
    setState(() => _saving = true);
    await widget.controller
        .saveLessonNote(widget.lessonSlug, _textController.text);
    if (mounted) {
      setState(() {
        _saving = false;
        _lastSaved = DateTime.now();
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final savedText = _saving
        ? 'Saving locally...'
        : _lastSaved != null
            ? 'Saved offline at ${DateFormat('HH:mm:ss').format(_lastSaved!.toLocal())}'
            : 'Stored locally in SQLite';

    return Container(
      decoration: BoxDecoration(
        color: theme.cardTheme.color,
        border: Border(
          left: BorderSide(color: theme.dividerColor),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 10, 10),
            child: Row(
              children: [
                Icon(Icons.edit_note_rounded,
                    color: theme.colorScheme.secondary),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Lesson Scratchpad',
                          style: theme.textTheme.titleSmall
                              ?.copyWith(fontWeight: FontWeight.w700)),
                      Text(
                        widget.lessonTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Save now',
                  onPressed: _saveNow,
                  icon: const Icon(Icons.save_outlined, size: 20),
                ),
                if (widget.onClose != null)
                  IconButton(
                    tooltip: 'Collapse scratchpad',
                    onPressed: widget.onClose,
                    icon: const Icon(Icons.close, size: 20),
                  ),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: TextField(
                controller: _textController,
                onChanged: _onChanged,
                maxLines: null,
                expands: true,
                textAlignVertical: TextAlignVertical.top,
                style: const TextStyle(
                  fontFamily: 'monospace',
                  fontSize: 13.5,
                  height: 1.5,
                ),
                decoration: const InputDecoration(
                  hintText:
                      'Jot down derivations, intuition, hyperparameter reminders, or code snippets...\n\nAuto-saved locally to SQLite.',
                  alignLabelWithHint: true,
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Row(
              children: [
                Icon(
                  _saving ? Icons.sync : Icons.offline_pin_outlined,
                  size: 15,
                  color: theme.colorScheme.tertiary,
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    savedText,
                    style: theme.textTheme.bodySmall,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
