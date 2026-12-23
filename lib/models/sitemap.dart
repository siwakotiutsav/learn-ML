class TopicNode {
  const TopicNode({
    required this.slug,
    required this.title,
    required this.sourceUrl,
    required this.depth,
    required this.fetched,
    required this.wordCount,
    required this.children,
  });

  final String slug;
  final String title;
  final String sourceUrl;
  final int depth;
  final bool fetched;
  final int wordCount;
  final List<TopicNode> children;

  factory TopicNode.fromJson(Map<String, dynamic> json) {
    final rawChildren = (json['children'] as List<dynamic>?) ?? const [];
    return TopicNode(
      slug: (json['slug'] as String?) ?? '',
      title: (json['title'] as String?) ?? '',
      sourceUrl: (json['sourceUrl'] as String?) ?? '',
      depth: (json['depth'] as num?)?.toInt() ?? 1,
      fetched: (json['fetched'] as bool?) ?? false,
      wordCount: (json['wordCount'] as num?)?.toInt() ?? 0,
      children: rawChildren
          .whereType<Map<String, dynamic>>()
          .map(TopicNode.fromJson)
          .toList(),
    );
  }

  bool get isLessonNode => slug.isNotEmpty && depth <= 2;

  List<TopicNode> flattenLessons() {
    final result = <TopicNode>[];
    if (isLessonNode) {
      result.add(this);
    }
    for (final child in children) {
      if (child.isLessonNode) {
        result.addAll(child.flattenLessons());
      }
    }
    return result;
  }
}

class CourseModule {
  const CourseModule({
    required this.moduleNumber,
    required this.id,
    required this.title,
    required this.description,
    required this.topics,
  });

  final int moduleNumber;
  final String id;
  final String title;
  final String description;
  final List<TopicNode> topics;

  factory CourseModule.fromJson(Map<String, dynamic> json) {
    final rawTopics = (json['topics'] as List<dynamic>?) ?? const [];
    return CourseModule(
      moduleNumber: (json['moduleNumber'] as num?)?.toInt() ?? 0,
      id: (json['id'] as String?) ?? '',
      title: (json['title'] as String?) ?? '',
      description: (json['description'] as String?) ?? '',
      topics: rawTopics
          .whereType<Map<String, dynamic>>()
          .map(TopicNode.fromJson)
          .toList(),
    );
  }

  List<TopicNode> get allLessonNodes =>
      topics.expand((t) => t.flattenLessons()).toList();
}

class SitemapStats {
  const SitemapStats({
    required this.moduleCount,
    required this.depth1Topics,
    required this.depth2SubArticles,
    required this.depth3References,
    required this.totalLeafLessons,
  });

  final int moduleCount;
  final int depth1Topics;
  final int depth2SubArticles;
  final int depth3References;
  final int totalLeafLessons;

  factory SitemapStats.fromJson(Map<String, dynamic> json) {
    return SitemapStats(
      moduleCount: (json['moduleCount'] as num?)?.toInt() ?? 0,
      depth1Topics: (json['depth1Topics'] as num?)?.toInt() ?? 0,
      depth2SubArticles: (json['depth2SubArticles'] as num?)?.toInt() ?? 0,
      depth3References: (json['depth3References'] as num?)?.toInt() ?? 0,
      totalLeafLessons: (json['totalLeafLessons'] as num?)?.toInt() ?? 0,
    );
  }
}

class CourseSitemap {
  const CourseSitemap({
    required this.schemaVersion,
    required this.rootUrl,
    required this.crawledAt,
    required this.stats,
    required this.modules,
  });

  final int schemaVersion;
  final String rootUrl;
  final String crawledAt;
  final SitemapStats stats;
  final List<CourseModule> modules;

  factory CourseSitemap.fromJson(Map<String, dynamic> json) {
    final rawModules = (json['modules'] as List<dynamic>?) ?? const [];
    return CourseSitemap(
      schemaVersion: (json['schemaVersion'] as num?)?.toInt() ?? 1,
      rootUrl: (json['rootUrl'] as String?) ?? '',
      crawledAt: (json['generatedAt'] as String?) ?? (json['crawledAt'] as String?) ?? '',
      stats: SitemapStats.fromJson(
        (json['stats'] as Map<String, dynamic>?) ?? const {},
      ),
      modules: rawModules
          .whereType<Map<String, dynamic>>()
          .map(CourseModule.fromJson)
          .toList(),
    );
  }

  List<TopicNode> get allLessonNodes =>
      modules.expand((m) => m.allLessonNodes).toList();
}
