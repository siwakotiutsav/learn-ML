import 'package:material_ui/material_ui.dart';

import '../../data/course_repository.dart';
import '../../state/app_controller.dart';
import '../theme.dart';

/// Persistent, collapsible curriculum sidebar with instant offline full-text
/// search across all 13 modules and nested depth-2 sub-articles.
class CurriculumSidebar extends StatefulWidget {
  const CurriculumSidebar({
    super.key,
    required this.controller,
    required this.selectedLessonSlug,
    required this.onSelectLesson,
    this.onCollapse,
  });

  final AppController controller;
  final String? selectedLessonSlug;
  final ValueChanged<String> onSelectLesson;
  final VoidCallback? onCollapse;

  @override
  State<CurriculumSidebar> createState() => _CurriculumSidebarState();
}

class _CurriculumSidebarState extends State<CurriculumSidebar> {
  final TextEditingController _searchCtrl = TextEditingController();
  List<SearchHit> _searchHits = const [];
  bool _searching = false;

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _onSearchChanged(String q) async {
    if (q.trim().isEmpty) {
      setState(() {
        _searchHits = const [];
        _searching = false;
      });
      return;
    }
    setState(() => _searching = true);
    final hits = await widget.controller.repository.search(q);
    if (mounted && _searchCtrl.text == q) {
      setState(() {
        _searchHits = hits;
        _searching = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final modules = widget.controller.sitemap.modules;
    final hasQuery = _searchCtrl.text.trim().isNotEmpty;

    return Material(
      color: theme.brightness == Brightness.dark
          ? const Color(0xFF0E1528)
          : const Color(0xFFF1F5F9),
      child: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(right: BorderSide(color: theme.dividerColor)),
        ),
        child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 12, 8, 8),
            child: Row(
              children: [
                Icon(Icons.menu_book_rounded,
                    size: 18, color: theme.colorScheme.secondary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    '13-Module Curriculum',
                    style: theme.textTheme.titleSmall
                        ?.copyWith(fontWeight: FontWeight.w700),
                  ),
                ),
                if (widget.onCollapse != null)
                  IconButton(
                    tooltip: 'Collapse sidebar',
                    icon: const Icon(Icons.chevron_left_rounded, size: 20),
                    onPressed: widget.onCollapse,
                  ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 10),
            child: TextField(
              controller: _searchCtrl,
              onChanged: _onSearchChanged,
              style: const TextStyle(fontSize: 13.5),
              decoration: InputDecoration(
                isDense: true,
                hintText: 'Instant offline search...',
                prefixIcon: const Icon(Icons.search, size: 18),
                suffixIcon: hasQuery
                    ? IconButton(
                        icon: const Icon(Icons.clear, size: 16),
                        onPressed: () {
                          _searchCtrl.clear();
                          _onSearchChanged('');
                        },
                      )
                    : null,
              ),
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: hasQuery
                ? _buildSearchResults(theme)
                : ListView.builder(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    itemCount: modules.length,
                    itemBuilder: (context, idx) {
                      final mod = modules[idx];
                      final nodes = mod.allLessonNodes;
                      final modMastery = nodes.isEmpty
                          ? 0.0
                          : nodes
                                  .map((n) => widget.controller
                                      .masteryForLesson(n.slug))
                                  .reduce((a, b) => a + b) /
                              nodes.length;
                      final containsSelected = nodes.any(
                        (n) => n.slug == widget.selectedLessonSlug,
                      );

                      return ExpansionTile(
                        key: PageStorageKey('sidebar_mod_${mod.id}'),
                        initiallyExpanded: containsSelected || idx == 0,
                        tilePadding:
                            const EdgeInsets.symmetric(horizontal: 12),
                        childrenPadding: EdgeInsets.zero,
                        dense: true,
                        leading: CircleAvatar(
                          radius: 12,
                          backgroundColor: AppTheme.masteryColor(modMastery)
                              .withValues(alpha: 0.2),
                          child: Text(
                            '${mod.moduleNumber}',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: AppTheme.masteryColor(modMastery),
                            ),
                          ),
                        ),
                        title: Text(
                          mod.title,
                          style: theme.textTheme.bodyMedium?.copyWith(
                            fontWeight: FontWeight.w600,
                            fontSize: 13,
                          ),
                        ),
                        subtitle: Text(
                          '${nodes.length} lessons • ${modMastery.round()}% mastery',
                          style: theme.textTheme.bodySmall
                              ?.copyWith(fontSize: 11),
                        ),
                        children: [
                          for (final node in nodes)
                            _SidebarLessonTile(
                              title: node.title,
                              depth: node.depth,
                              mastery:
                                  widget.controller.masteryForLesson(node.slug),
                              selected: node.slug == widget.selectedLessonSlug,
                              onTap: () => widget.onSelectLesson(node.slug),
                            ),
                        ],
                      );
                    },
                  ),
          ),
        ],
      ),
      ),
    );
  }

  Widget _buildSearchResults(ThemeData theme) {
    if (_searching) {
      return const Center(child: CircularProgressIndicator(strokeWidth: 2));
    }
    if (_searchHits.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Text(
            'No offline lessons match "${_searchCtrl.text}".',
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall,
          ),
        ),
      );
    }
    return ListView.separated(
      itemCount: _searchHits.length,
      separatorBuilder: (_, _) => const Divider(height: 1),
      itemBuilder: (context, idx) {
        final hit = _searchHits[idx];
        final mastery = widget.controller.masteryForLesson(hit.lesson.slug);
        return ListTile(
          dense: true,
          selected: hit.lesson.slug == widget.selectedLessonSlug,
          title: Text(
            hit.lesson.title,
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
          ),
          subtitle: Text(
            'M${hit.lesson.moduleNumber} • ${hit.matchReason}',
            style: const TextStyle(fontSize: 11),
          ),
          trailing: Text(
            '${mastery.round()}%',
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w700,
              color: AppTheme.masteryColor(mastery),
            ),
          ),
          onTap: () => widget.onSelectLesson(hit.lesson.slug),
        );
      },
    );
  }
}

class _SidebarLessonTile extends StatelessWidget {
  const _SidebarLessonTile({
    required this.title,
    required this.depth,
    required this.mastery,
    required this.selected,
    required this.onTap,
  });

  final String title;
  final int depth;
  final double mastery;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final mColor = AppTheme.masteryColor(mastery);
    return InkWell(
      onTap: onTap,
      child: Container(
        color: selected
            ? theme.colorScheme.primary.withValues(alpha: 0.16)
            : Colors.transparent,
        padding: EdgeInsets.fromLTRB(depth > 1 ? 34 : 20, 8, 12, 8),
        child: Row(
          children: [
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: mColor,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                title,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: depth > 1 ? 12 : 12.5,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w400,
                  color: selected
                      ? theme.colorScheme.primary
                      : theme.colorScheme.onSurface.withValues(
                          alpha: depth > 1 ? 0.8 : 0.92,
                        ),
                ),
              ),
            ),
            const SizedBox(width: 6),
            Text(
              '${mastery.round()}%',
              style: TextStyle(
                fontSize: 10.5,
                fontWeight: FontWeight.w600,
                color: mColor,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
