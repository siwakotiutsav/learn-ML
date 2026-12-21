class CoreIntuition {
  const CoreIntuition({
    required this.summary,
    required this.realWorldMotivation,
    required this.keyPoints,
    required this.mentalModel,
  });

  final String summary;
  final String realWorldMotivation;
  final List<String> keyPoints;
  final String mentalModel;

  factory CoreIntuition.fromJson(Map<String, dynamic> json) {
    return CoreIntuition(
      summary: (json['summary'] as String?) ?? '',
      realWorldMotivation: (json['realWorldMotivation'] as String?) ?? '',
      keyPoints: ((json['keyPoints'] as List<dynamic>?) ?? const [])
          .map((e) => e.toString())
          .toList(),
      mentalModel: (json['mentalModel'] as String?) ?? '',
    );
  }
}

class FormulaItem {
  const FormulaItem({
    required this.label,
    required this.latex,
    required this.explanation,
  });

  final String label;
  final String latex;
  final String explanation;

  factory FormulaItem.fromJson(Map<String, dynamic> json) {
    return FormulaItem(
      label: (json['label'] as String?) ?? '',
      latex: (json['latex'] as String?) ?? '',
      explanation: (json['explanation'] as String?) ?? '',
    );
  }
}

class NotationItem {
  const NotationItem({required this.symbol, required this.meaning});

  final String symbol;
  final String meaning;

  factory NotationItem.fromJson(Map<String, dynamic> json) {
    return NotationItem(
      symbol: (json['symbol'] as String?) ?? '',
      meaning: (json['meaning'] as String?) ?? '',
    );
  }
}

class MathematicalFoundation {
  const MathematicalFoundation({
    required this.derivation,
    required this.formulas,
    required this.notation,
  });

  final String derivation;
  final List<FormulaItem> formulas;
  final List<NotationItem> notation;

  factory MathematicalFoundation.fromJson(Map<String, dynamic> json) {
    return MathematicalFoundation(
      derivation: (json['derivation'] as String?) ?? '',
      formulas: ((json['formulas'] as List<dynamic>?) ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(FormulaItem.fromJson)
          .toList(),
      notation: ((json['notation'] as List<dynamic>?) ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(NotationItem.fromJson)
          .toList(),
    );
  }
}

class CodeExample {
  const CodeExample({
    required this.title,
    required this.language,
    required this.code,
    required this.expectedOutput,
    required this.explanation,
  });

  final String title;
  final String language;
  final String code;
  final String expectedOutput;
  final String explanation;

  factory CodeExample.fromJson(Map<String, dynamic> json) {
    return CodeExample(
      title: (json['title'] as String?) ?? '',
      language: (json['language'] as String?) ?? 'python',
      code: (json['code'] as String?) ?? '',
      expectedOutput: (json['expectedOutput'] as String?) ?? '',
      explanation: (json['explanation'] as String?) ?? '',
    );
  }
}

class WorkedExamples {
  const WorkedExamples({
    required this.walkthrough,
    required this.numpyFromScratch,
    required this.scikitLearn,
  });

  final String walkthrough;
  final CodeExample numpyFromScratch;
  final CodeExample scikitLearn;

  factory WorkedExamples.fromJson(Map<String, dynamic> json) {
    return WorkedExamples(
      walkthrough: (json['walkthrough'] as String?) ?? '',
      numpyFromScratch: CodeExample.fromJson(
        (json['numpyFromScratch'] as Map<String, dynamic>?) ?? const {},
      ),
      scikitLearn: CodeExample.fromJson(
        (json['scikitLearn'] as Map<String, dynamic>?) ?? const {},
      ),
    );
  }
}

class HyperparameterItem {
  const HyperparameterItem({
    required this.name,
    required this.role,
    required this.typicalValues,
    required this.tuningTip,
  });

  final String name;
  final String role;
  final String typicalValues;
  final String tuningTip;

  factory HyperparameterItem.fromJson(Map<String, dynamic> json) {
    return HyperparameterItem(
      name: (json['name'] as String?) ?? '',
      role: (json['role'] as String?) ?? '',
      typicalValues: (json['typicalValues'] as String?) ?? '',
      tuningTip: (json['tuningTip'] as String?) ?? '',
    );
  }
}

class PracticalGuide {
  const PracticalGuide({
    required this.assumptions,
    required this.edgeCases,
    required this.commonPitfalls,
    required this.hyperparameters,
    required this.whenToUse,
    required this.whenToAvoid,
  });

  final List<String> assumptions;
  final List<String> edgeCases;
  final List<String> commonPitfalls;
  final List<HyperparameterItem> hyperparameters;
  final List<String> whenToUse;
  final List<String> whenToAvoid;

  factory PracticalGuide.fromJson(Map<String, dynamic> json) {
    List<String> strList(String key) =>
        ((json[key] as List<dynamic>?) ?? const [])
            .map((e) => e.toString())
            .toList();
    return PracticalGuide(
      assumptions: strList('assumptions'),
      edgeCases: strList('edgeCases'),
      commonPitfalls: strList('commonPitfalls'),
      hyperparameters: ((json['hyperparameters'] as List<dynamic>?) ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(HyperparameterItem.fromJson)
          .toList(),
      whenToUse: strList('whenToUse'),
      whenToAvoid: strList('whenToAvoid'),
    );
  }
}

class AlgorithmProfile {
  const AlgorithmProfile({
    required this.isComparableAlgorithm,
    required this.category,
    required this.timeComplexityTrain,
    required this.timeComplexityPredict,
    required this.spaceComplexity,
    required this.handlesNonLinearity,
    required this.requiresFeatureScaling,
    required this.robustToOutliers,
    required this.interpretability,
    required this.pros,
    required this.cons,
    required this.bestUseCases,
  });

  final bool isComparableAlgorithm;
  final String category;
  final String timeComplexityTrain;
  final String timeComplexityPredict;
  final String spaceComplexity;
  final bool handlesNonLinearity;
  final String requiresFeatureScaling;
  final bool robustToOutliers;
  final String interpretability;
  final List<String> pros;
  final List<String> cons;
  final List<String> bestUseCases;

  factory AlgorithmProfile.fromJson(Map<String, dynamic> json) {
    List<String> strList(String key) =>
        ((json[key] as List<dynamic>?) ?? const [])
            .map((e) => e.toString())
            .toList();
    return AlgorithmProfile(
      isComparableAlgorithm: (json['isComparableAlgorithm'] as bool?) ?? false,
      category: (json['category'] as String?) ?? '',
      timeComplexityTrain: (json['timeComplexityTrain'] as String?) ?? 'N/A',
      timeComplexityPredict:
          (json['timeComplexityPredict'] as String?) ?? 'N/A',
      spaceComplexity: (json['spaceComplexity'] as String?) ?? 'N/A',
      handlesNonLinearity: (json['handlesNonLinearity'] as bool?) ?? false,
      requiresFeatureScaling:
          (json['requiresFeatureScaling'] as String?) ?? 'No',
      robustToOutliers: (json['robustToOutliers'] as bool?) ?? false,
      interpretability: (json['interpretability'] as String?) ?? 'Medium',
      pros: strList('pros'),
      cons: strList('cons'),
      bestUseCases: strList('bestUseCases'),
    );
  }
}

class SourceSection {
  const SourceSection({required this.heading, required this.summary});

  final String heading;
  final String summary;

  factory SourceSection.fromJson(Map<String, dynamic> json) {
    return SourceSection(
      heading: (json['heading'] as String?) ?? '',
      summary: (json['summary'] as String?) ?? '',
    );
  }
}

class FlashcardItem {
  const FlashcardItem({
    required this.id,
    required this.front,
    required this.back,
    this.latex,
  });

  final String id;
  final String front;
  final String back;
  final String? latex;

  factory FlashcardItem.fromJson(Map<String, dynamic> json) {
    return FlashcardItem(
      id: (json['id'] as String?) ?? '',
      front: (json['front'] as String?) ?? '',
      back: (json['back'] as String?) ?? '',
      latex: json['latex'] as String?,
    );
  }
}

enum QuestionDifficulty {
  beginner,
  intermediate,
  expert;

  static QuestionDifficulty fromString(String value) {
    switch (value.toLowerCase()) {
      case 'intermediate':
        return QuestionDifficulty.intermediate;
      case 'expert':
        return QuestionDifficulty.expert;
      default:
        return QuestionDifficulty.beginner;
    }
  }

  String get label {
    switch (this) {
      case QuestionDifficulty.beginner:
        return 'Beginner';
      case QuestionDifficulty.intermediate:
        return 'Intermediate';
      case QuestionDifficulty.expert:
        return 'Expert';
    }
  }

  double get masteryWeight {
    switch (this) {
      case QuestionDifficulty.beginner:
        return 1.0;
      case QuestionDifficulty.intermediate:
        return 1.35;
      case QuestionDifficulty.expert:
        return 1.75;
    }
  }
}

class QuizQuestion {
  const QuizQuestion({
    required this.id,
    required this.difficulty,
    required this.type,
    required this.question,
    required this.options,
    required this.correctIndex,
    required this.explanation,
    required this.wrongOptionExplanations,
    this.codeSnippet,
    this.latex,
  });

  final String id;
  final QuestionDifficulty difficulty;
  final String type;
  final String question;
  final String? codeSnippet;
  final String? latex;
  final List<String> options;
  final int correctIndex;
  final String explanation;
  final Map<int, String> wrongOptionExplanations;

  factory QuizQuestion.fromJson(Map<String, dynamic> json) {
    final rawWrong =
        (json['wrongOptionExplanations'] as Map<String, dynamic>?) ?? const {};
    final parsedWrong = <int, String>{};
    for (final entry in rawWrong.entries) {
      final idx = int.tryParse(entry.key);
      if (idx != null) {
        parsedWrong[idx] = entry.value.toString();
      }
    }
    return QuizQuestion(
      id: (json['id'] as String?) ?? '',
      difficulty: QuestionDifficulty.fromString(
        (json['difficulty'] as String?) ?? 'beginner',
      ),
      type: (json['type'] as String?) ?? 'conceptual',
      question: (json['question'] as String?) ?? '',
      codeSnippet: json['codeSnippet'] as String?,
      latex: json['latex'] as String?,
      options: ((json['options'] as List<dynamic>?) ?? const [])
          .map((e) => e.toString())
          .toList(),
      correctIndex: (json['correctIndex'] as num?)?.toInt() ?? 0,
      explanation: (json['explanation'] as String?) ?? '',
      wrongOptionExplanations: parsedWrong,
    );
  }
}

class Lesson {
  const Lesson({
    required this.id,
    required this.slug,
    required this.moduleId,
    required this.moduleNumber,
    required this.moduleTitle,
    required this.parentTopic,
    required this.title,
    required this.subtitle,
    required this.sourceUrl,
    required this.sourceAttribution,
    required this.depth,
    required this.estimatedMinutes,
    required this.difficulty,
    required this.tags,
    required this.prerequisites,
    required this.coreIntuition,
    required this.mathematicalFoundation,
    required this.workedExamples,
    required this.practicalGuide,
    required this.algorithmProfile,
    required this.extractedSections,
    required this.flashcards,
    required this.quiz,
  });

  final String id;
  final String slug;
  final String moduleId;
  final int moduleNumber;
  final String moduleTitle;
  final String? parentTopic;
  final String title;
  final String subtitle;
  final String sourceUrl;
  final String sourceAttribution;
  final int depth;
  final int estimatedMinutes;
  final String difficulty;
  final List<String> tags;
  final List<String> prerequisites;
  final CoreIntuition coreIntuition;
  final MathematicalFoundation mathematicalFoundation;
  final WorkedExamples workedExamples;
  final PracticalGuide practicalGuide;
  final AlgorithmProfile algorithmProfile;
  final List<SourceSection> extractedSections;
  final List<FlashcardItem> flashcards;
  final List<QuizQuestion> quiz;

  factory Lesson.fromJson(Map<String, dynamic> json) {
    final digest = (json['sourceDigest'] as Map<String, dynamic>?) ?? const {};
    return Lesson(
      id: (json['id'] as String?) ?? (json['slug'] as String?) ?? '',
      slug: (json['slug'] as String?) ?? '',
      moduleId: (json['moduleId'] as String?) ?? '',
      moduleNumber: (json['moduleNumber'] as num?)?.toInt() ?? 1,
      moduleTitle: (json['moduleTitle'] as String?) ?? '',
      parentTopic: json['parentTopic'] as String?,
      title: (json['title'] as String?) ?? '',
      subtitle: (json['subtitle'] as String?) ?? '',
      sourceUrl: (json['sourceUrl'] as String?) ?? '',
      sourceAttribution: (json['sourceAttribution'] as String?) ?? '',
      depth: (json['depth'] as num?)?.toInt() ?? 1,
      estimatedMinutes: (json['estimatedMinutes'] as num?)?.toInt() ?? 10,
      difficulty: (json['difficulty'] as String?) ?? 'beginner',
      tags: ((json['tags'] as List<dynamic>?) ?? const [])
          .map((e) => e.toString())
          .toList(),
      prerequisites: ((json['prerequisites'] as List<dynamic>?) ?? const [])
          .map((e) => e.toString())
          .toList(),
      coreIntuition: CoreIntuition.fromJson(
        (json['coreIntuition'] as Map<String, dynamic>?) ?? const {},
      ),
      mathematicalFoundation: MathematicalFoundation.fromJson(
        (json['mathematicalFoundation'] as Map<String, dynamic>?) ?? const {},
      ),
      workedExamples: WorkedExamples.fromJson(
        (json['workedExamples'] as Map<String, dynamic>?) ?? const {},
      ),
      practicalGuide: PracticalGuide.fromJson(
        (json['practicalGuide'] as Map<String, dynamic>?) ?? const {},
      ),
      algorithmProfile: AlgorithmProfile.fromJson(
        (json['algorithmProfile'] as Map<String, dynamic>?) ?? const {},
      ),
      extractedSections:
          ((digest['extractedSections'] as List<dynamic>?) ?? const [])
              .whereType<Map<String, dynamic>>()
              .map(SourceSection.fromJson)
              .toList(),
      flashcards: ((json['flashcards'] as List<dynamic>?) ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(FlashcardItem.fromJson)
          .toList(),
      quiz: ((json['quiz'] as List<dynamic>?) ?? const [])
          .whereType<Map<String, dynamic>>()
          .map(QuizQuestion.fromJson)
          .toList(),
    );
  }

  /// Precomputed lowercase searchable text for instant offline full-text search.
  String buildSearchCorpus() {
    final buf = StringBuffer()
      ..writeln(title)
      ..writeln(subtitle)
      ..writeln(moduleTitle)
      ..writeln(tags.join(' '))
      ..writeln(coreIntuition.summary)
      ..writeln(coreIntuition.realWorldMotivation)
      ..writeln(coreIntuition.keyPoints.join(' '))
      ..writeln(mathematicalFoundation.derivation)
      ..writeln(mathematicalFoundation.formulas.map((f) => '${f.label} ${f.explanation}').join(' '))
      ..writeln(practicalGuide.whenToUse.join(' '))
      ..writeln(practicalGuide.assumptions.join(' '));
    return buf.toString().toLowerCase();
  }
}
