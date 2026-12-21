import 'package:material_ui/material_ui.dart';

import '../../data/course_repository.dart';
import '../../state/app_controller.dart';
import '../theme.dart';

class CurriculumScreen extends StatefulWidget {
  const CurriculumScreen({
    super.key,
    required this.controller,
    required this.onSelectLesson,
    this.initialExpandedModule,
  });

  final AppController controller;
  final ValueChanged<String> onSelectLesson;
  final int? initialExpandedModule;

  @override
  State<CurriculumScreen> createState() => _CurriculumScreenState();
}

class _CurriculumScreenState extends State<CurriculumScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  List<SearchHit> _hits = const [];
  bool _searching = false;

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _runSearch(String query) async {
    if (query.trim().isEmpty) {
      setState(() {
        _hits = const [];
        _searching = false;
      });
      return;
    }
    setState(() => _searching = true);
    final res = await widget.controller.repository.search(query);
    if (mounted && _searchCtrl.text == query) {
      setState(() {
        _hits = res;
        _searching = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final modules = widget.controller.sitemap.modules;
    final hasQuery = _searchCtrl.text.trim().isNotEmpty;

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
          child: TextField(
            controller: _searchCtrl,
            onChanged: _runSearch,
            decoration: InputDecoration(
              hintText: 'Search all 13 modules, formulas, algorithms, code...',
              prefixIcon: const Icon(Icons.search),
              suffixIcon: hasQuery
                  ? IconButton(
                      icon: const Icon(Icons.clear),
                      onPressed: () {
                        _searchCtrl.clear();
                        _runSearch('');
                      },
                    )
                  : null,
            ),
          ),
        ),
        Expanded(
          child: hasQuery
              ? _buildSearchBody(theme)
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                  itemCount: modules.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final mod = modules[idx];
                    final nodes = mod.allLessonNodes;
                    final mastery = nodes.isEmpty
                        ? 0.0
                        : nodes
                                .map((n) => widget.controller
                                    .masteryForLesson(n.slug))
                                .reduce((a, b) => a + b) /
                            nodes.length;
                    final col = AppTheme.masteryColor(mastery);

                    return Card(
                      clipBehavior: Clip.antiAlias,
                      child: ExpansionTile(
                        initiallyExpanded: widget.initialExpandedModule ==
                                mod.moduleNumber ||
                            (widget.initialExpandedModule == null && idx == 0),
                        leading: CircleAvatar(
                          backgroundColor: col.withValues(alpha: 0.18),
                          child: Text(
                            '${mod.moduleNumber}',
                            style: TextStyle(
                              fontWeight: FontWeight.w800,
                              color: col,
                            ),
                          ),
                        ),
                        title: Text(
                          mod.title,
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                        subtitle: Text(
                          '${nodes.length} lessons • ${mastery.round()}% mastery',
                          style: theme.textTheme.bodySmall,
                        ),
                        children: [
                          Padding(
                            padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                            child: Text(
                              mod.description,
                              style: theme.textTheme.bodySmall,
                            ),
                          ),
                          const Divider(height: 1),
                          for (final node in nodes)
                            ListTile(
                              contentPadding: EdgeInsets.fromLTRB(
                                node.depth > 1 ? 36 : 16,
                                2,
                                16,
                                2,
                              ),
                              leading: Icon(
                                node.depth > 1
                                    ? Icons.subdirectory_arrow_right_rounded
                                    : Icons.article_outlined,
                                size: 18,
                                color: AppTheme.masteryColor(
                                  widget.controller.masteryForLesson(node.slug),
                                ),
                              ),
                              title: Text(
                                node.title,
                                style: TextStyle(
                                  fontSize: node.depth > 1 ? 13.5 : 14.5,
                                  fontWeight: node.depth > 1
                                      ? FontWeight.w500
                                      : FontWeight.w600,
                                ),
                              ),
                              trailing: _MasteryBadge(
                                score: widget.controller
                                    .masteryForLesson(node.slug),
                              ),
                              onTap: () => widget.onSelectLesson(node.slug),
                            ),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildSearchBody(ThemeData theme) {
    if (_searching) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_hits.isEmpty) {
      return Center(
        child: Text(
          'No offline lessons matched "${_searchCtrl.text}".',
          style: theme.textTheme.bodyMedium,
        ),
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: _hits.length,
      separatorBuilder: (_, _) => const SizedBox(height: 8),
      itemBuilder: (context, idx) {
        final hit = _hits[idx];
        final m = widget.controller.masteryForLesson(hit.lesson.slug);
        return Card(
          child: ListTile(
            title: Text(hit.lesson.title,
                style: const TextStyle(fontWeight: FontWeight.w700)),
            subtitle: Text(
              'Module ${hit.lesson.moduleNumber}: ${hit.lesson.moduleTitle} • ${hit.matchReason}',
            ),
            trailing: _MasteryBadge(score: m),
            onTap: () => widget.onSelectLesson(hit.lesson.slug),
          ),
        );
      },
    );
  }
}

class _MasteryBadge extends StatelessWidget {
  const _MasteryBadge({required this.score});

  final double score;

  @override
  Widget build(BuildContext context) {
    final col = AppTheme.masteryColor(score);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: col.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Text(
        '${score.round()}%',
        style: TextStyle(
          fontSize: 12,
          fontWeight: FontWeight.w700,
          color: col,
        ),
      ),
    );
  }
}
