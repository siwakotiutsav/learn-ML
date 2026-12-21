import 'package:material_ui/material_ui.dart';

import '../../models/lesson.dart';
import '../../state/app_controller.dart';
import '../theme.dart';

/// Built-in offline Algorithm Comparison View auto-populated from lesson JSONs.
/// Renders a rich filterable DataTable on desktop/tablet and expandable cards
/// on phones.
class AlgorithmComparisonScreen extends StatefulWidget {
  const AlgorithmComparisonScreen({
    super.key,
    required this.controller,
    required this.onOpenLesson,
  });

  final AppController controller;
  final ValueChanged<String> onOpenLesson;

  @override
  State<AlgorithmComparisonScreen> createState() =>
      _AlgorithmComparisonScreenState();
}

class _AlgorithmComparisonScreenState extends State<AlgorithmComparisonScreen> {
  String _selectedCategory = 'All';
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final all = widget.controller.comparableAlgorithms;
    final categories = <String>{
      'All',
      ...all.map((l) => l.algorithmProfile.category).where((c) => c.isNotEmpty),
    }.toList();

    final filtered = all.where((l) {
      if (_selectedCategory != 'All' &&
          l.algorithmProfile.category != _selectedCategory) {
        return false;
      }
      if (_query.trim().isNotEmpty) {
        final q = _query.toLowerCase();
        final p = l.algorithmProfile;
        return l.title.toLowerCase().contains(q) ||
            p.category.toLowerCase().contains(q) ||
            p.bestUseCases.join(' ').toLowerCase().contains(q) ||
            p.pros.join(' ').toLowerCase().contains(q);
      }
      return true;
    }).toList();

    final isWide = MediaQuery.sizeOf(context).width >= 860;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
          child: Wrap(
            spacing: 12,
            runSpacing: 10,
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Algorithm Comparison Matrix',
                    style: theme.textTheme.titleLarge
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                  Text(
                    'Auto-populated offline from ${all.length} bundled ML algorithm lessons',
                    style: theme.textTheme.bodySmall,
                  ),
                ],
              ),
              SizedBox(
                width: 260,
                child: TextField(
                  onChanged: (v) => setState(() => _query = v),
                  decoration: const InputDecoration(
                    isDense: true,
                    hintText: 'Filter algorithms...',
                    prefixIcon: Icon(Icons.filter_list, size: 18),
                  ),
                ),
              ),
            ],
          ),
        ),
        SizedBox(
          height: 44,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: categories.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (context, idx) {
              final cat = categories[idx];
              return ChoiceChip(
                label: Text(cat),
                selected: _selectedCategory == cat,
                onSelected: (_) => setState(() => _selectedCategory = cat),
              );
            },
          ),
        ),
        const SizedBox(height: 8),
        Expanded(
          child: filtered.isEmpty
              ? const Center(child: Text('No matching algorithms.'))
              : isWide
                  ? _buildDesktopTable(theme, filtered)
                  : _buildMobileCards(theme, filtered),
        ),
      ],
    );
  }

  Widget _buildDesktopTable(ThemeData theme, List<Lesson> items) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: DataTable(
            headingRowHeight: 48,
            dataRowMinHeight: 62,
            dataRowMaxHeight: 96,
            columns: const [
              DataColumn(label: Text('Algorithm')),
              DataColumn(label: Text('Category')),
              DataColumn(label: Text('Train Time')),
              DataColumn(label: Text('Predict / Space')),
              DataColumn(label: Text('Scaling')),
              DataColumn(label: Text('Non-Linear')),
              DataColumn(label: Text('Outlier Robust')),
              DataColumn(label: Text('Best Use Cases')),
            ],
            rows: [
              for (final lesson in items)
                DataRow(
                  cells: [
                    DataCell(
                      InkWell(
                        onTap: () => widget.onOpenLesson(lesson.slug),
                        child: Text(
                          lesson.title,
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: theme.colorScheme.secondary,
                          ),
                        ),
                      ),
                    ),
                    DataCell(Text(lesson.algorithmProfile.category)),
                    DataCell(
                      Text(
                        lesson.algorithmProfile.timeComplexityTrain,
                        style: const TextStyle(fontFamily: 'monospace', fontSize: 12),
                      ),
                    ),
                    DataCell(
                      Text(
                        '${lesson.algorithmProfile.timeComplexityPredict}\n${lesson.algorithmProfile.spaceComplexity}',
                        style: const TextStyle(fontFamily: 'monospace', fontSize: 11.5),
                      ),
                    ),
                    DataCell(Text(lesson.algorithmProfile.requiresFeatureScaling)),
                    DataCell(_BoolBadge(value: lesson.algorithmProfile.handlesNonLinearity)),
                    DataCell(_BoolBadge(value: lesson.algorithmProfile.robustToOutliers)),
                    DataCell(
                      SizedBox(
                        width: 220,
                        child: Text(
                          lesson.algorithmProfile.bestUseCases.join(' • '),
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodySmall,
                        ),
                      ),
                    ),
                  ],
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildMobileCards(ThemeData theme, List<Lesson> items) {
    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
      itemCount: items.length,
      separatorBuilder: (_, _) => const SizedBox(height: 10),
      itemBuilder: (context, idx) {
        final l = items[idx];
        final p = l.algorithmProfile;
        return Card(
          child: ExpansionTile(
            title: Text(l.title, style: const TextStyle(fontWeight: FontWeight.w700)),
            subtitle: Text('${p.category} • Train: ${p.timeComplexityTrain}'),
            childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
            children: [
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  Chip(label: Text('Predict: ${p.timeComplexityPredict}')),
                  Chip(label: Text('Space: ${p.spaceComplexity}')),
                  Chip(label: Text('Scaling: ${p.requiresFeatureScaling}')),
                  Chip(label: Text('Non-linear: ${p.handlesNonLinearity ? "Yes" : "No"}')),
                  Chip(label: Text('Outlier-robust: ${p.robustToOutliers ? "Yes" : "No"}')),
                ],
              ),
              const SizedBox(height: 10),
              Align(
                alignment: Alignment.centerLeft,
                child: Text('Pros: ${p.pros.join('; ')}',
                    style: theme.textTheme.bodySmall),
              ),
              const SizedBox(height: 4),
              Align(
                alignment: Alignment.centerLeft,
                child: Text('Cons: ${p.cons.join('; ')}',
                    style: theme.textTheme.bodySmall),
              ),
              const SizedBox(height: 4),
              Align(
                alignment: Alignment.centerLeft,
                child: Text('Best for: ${p.bestUseCases.join(', ')}',
                    style: theme.textTheme.bodySmall
                        ?.copyWith(fontWeight: FontWeight.w600)),
              ),
              const SizedBox(height: 10),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton.icon(
                  onPressed: () => widget.onOpenLesson(l.slug),
                  icon: const Icon(Icons.open_in_new, size: 16),
                  label: const Text('Study Full Lesson'),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _BoolBadge extends StatelessWidget {
  const _BoolBadge({required this.value});

  final bool value;

  @override
  Widget build(BuildContext context) {
    final col = value ? AppTheme.accentEmerald : AppTheme.accentRose;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: col.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(
        value ? 'Yes' : 'No',
        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: col),
      ),
    );
  }
}
