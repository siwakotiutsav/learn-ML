import 'dart:convert';

import 'package:flutter/services.dart';

import '../models/lesson.dart';
import '../models/sitemap.dart';

class SearchHit {
  const SearchHit({
    required this.lesson,
    required this.matchReason,
    required this.score,
  });

  final Lesson lesson;
  final String matchReason;
  final int score;
}

/// Offline-only asset repository that reads bundled `assets/data/sitemap.json`
/// and standalone lesson files in `assets/data/lessons/<slug>.json`.
class CourseRepository {
  CourseRepository({AssetBundle? bundle}) : _bundle = bundle ?? rootBundle;

  final AssetBundle _bundle;

  CourseSitemap? _sitemap;
  final Map<String, Lesson> _lessonCache = {};
  final Map<String, String> _searchCorpusCache = {};
  bool _allLessonsLoaded = false;

  CourseSitemap get sitemap {
    final s = _sitemap;
    if (s == null) {
      throw StateError('CourseRepository.loadSitemap() has not been called yet.');
    }
    return s;
  }

  Future<CourseSitemap> loadSitemap() async {
    if (_sitemap != null) return _sitemap!;
    final raw = await _bundle.loadString('assets/data/sitemap.json');
    final json = jsonDecode(raw) as Map<String, dynamic>;
    _sitemap = CourseSitemap.fromJson(json);
    return _sitemap!;
  }

  Future<Lesson> loadLesson(String slug) async {
    final existing = _lessonCache[slug];
    if (existing != null) return existing;
    final raw = await _bundle.loadString('assets/data/lessons/$slug.json');
    final json = jsonDecode(raw) as Map<String, dynamic>;
    final lesson = Lesson.fromJson(json);
    _lessonCache[slug] = lesson;
    _searchCorpusCache[slug] = lesson.buildSearchCorpus();
    return lesson;
  }

  /// Loads every lesson JSON from the offline bundle (used for full-text search
  /// and auto-populating the Algorithm Comparison View).
  Future<List<Lesson>> loadAllLessons() async {
    final map = await loadSitemap();
    if (_allLessonsLoaded) {
      return map.allLessonNodes
          .map((n) => _lessonCache[n.slug])
          .whereType<Lesson>()
          .toList();
    }
    final results = <Lesson>[];
    for (final node in map.allLessonNodes) {
      try {
        final lesson = await loadLesson(node.slug);
        results.add(lesson);
      } catch (_) {
        // Skip any unbundled reference node gracefully
      }
    }
    _allLessonsLoaded = true;
    return results;
  }

  /// Returns all lessons marked as comparable algorithms for the Algorithm
  /// Comparison View.
  Future<List<Lesson>> getComparableAlgorithms() async {
    final all = await loadAllLessons();
    return all
        .where((l) => l.algorithmProfile.isComparableAlgorithm)
        .toList();
  }

  /// Instant offline full-text search over titles, tags, intuition, formulas,
  /// and practical guides.
  Future<List<SearchHit>> search(String query) async {
    final trimmed = query.trim().toLowerCase();
    if (trimmed.isEmpty) return const [];

    await loadAllLessons();
    final tokens = trimmed
        .split(RegExp(r'\s+'))
        .where((t) => t.isNotEmpty)
        .toList();
    if (tokens.isEmpty) return const [];

    final hits = <SearchHit>[];
    for (final lesson in _lessonCache.values) {
      final corpus = _searchCorpusCache[lesson.slug] ?? '';
      if (!tokens.every(corpus.contains)) continue;

      final titleLow = lesson.title.toLowerCase();
      final tagsLow = lesson.tags.join(' ').toLowerCase();
      final modLow = lesson.moduleTitle.toLowerCase();

      int score = 10;
      String reason = 'Matched lesson content';
      if (titleLow == trimmed) {
        score += 100;
        reason = 'Exact title match';
      } else if (titleLow.contains(trimmed)) {
        score += 65;
        reason = 'Title match';
      } else if (tagsLow.contains(trimmed)) {
        score += 40;
        reason = 'Topic tag match';
      } else if (modLow.contains(trimmed)) {
        score += 25;
        reason = 'Module ${lesson.moduleNumber}: ${lesson.moduleTitle}';
      } else if (lesson.mathematicalFoundation.formulas
          .any((f) => f.label.toLowerCase().contains(trimmed))) {
        score += 35;
        reason = 'Formula match';
      }

      hits.add(SearchHit(lesson: lesson, matchReason: reason, score: score));
    }

    hits.sort((a, b) {
      final cmp = b.score.compareTo(a.score);
      if (cmp != 0) return cmp;
      return a.lesson.moduleNumber.compareTo(b.lesson.moduleNumber);
    });
    return hits;
  }
}
