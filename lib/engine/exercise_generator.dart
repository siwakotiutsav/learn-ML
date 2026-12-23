import 'dart:math' as math;

import '../models/lesson.dart';

enum ExerciseType {
  multipleChoice,
  matchPairs,
  fillInBlank,
  tapToBuild,
  trueFalse;

  String get badgeLabel => switch (this) {
        ExerciseType.multipleChoice => 'CONCEPT CHALLENGE',
        ExerciseType.matchPairs => 'MATCH PAIRS',
        ExerciseType.fillInBlank => 'FILL IN THE BLANK',
        ExerciseType.tapToBuild => 'TAP TO BUILD',
        ExerciseType.trueFalse => 'TRUE / FALSE SPEED CHECK',
      };
}

class MatchPairItem {
  const MatchPairItem({required this.left, required this.right});

  final String left;
  final String right;
}

enum LearnCardKind {
  intuition,
  keyIdeas,
  formula,
  code,
  proTips;

  String get badgeLabel => switch (this) {
        LearnCardKind.intuition => 'INTUITION • WHY IT MATTERS',
        LearnCardKind.keyIdeas => 'KEY IDEAS',
        LearnCardKind.formula => 'CORE FORMULA',
        LearnCardKind.code => 'PYTHON IN ACTION',
        LearnCardKind.proTips => 'PRO TIPS & PITFALLS',
      };
}

class LearnCard {
  const LearnCard({
    required this.kind,
    required this.title,
    required this.body,
    this.highlightTitle,
    this.highlightText,
    this.bullets = const [],
    this.latex,
    this.latexLabel,
    this.codeTitle,
    this.codeSnippet,
    this.codeOutput,
    this.warningText,
  });

  final LearnCardKind kind;
  final String title;
  final String body;
  final String? highlightTitle;
  final String? highlightText;
  final List<String> bullets;
  final String? latex;
  final String? latexLabel;
  final String? codeTitle;
  final String? codeSnippet;
  final String? codeOutput;
  final String? warningText;
}

enum LessonStepKind { teach, practice }

/// Single step in the interleaved Duolingo-style "Teach Inside the Quiz" loop.
class LessonStep {
  const LessonStep.teach({
    required LearnCard this.teachCard,
    required this.stageLabel,
  })  : kind = LessonStepKind.teach,
        exercise = null,
        isFinalMiniQuiz = false;

  const LessonStep.practice({
    required InteractiveExercise this.exercise,
    required this.stageLabel,
    this.isFinalMiniQuiz = false,
  })  : kind = LessonStepKind.practice,
        teachCard = null;

  final LessonStepKind kind;
  final LearnCard? teachCard;
  final InteractiveExercise? exercise;
  final String stageLabel;
  final bool isFinalMiniQuiz;
}

class InteractiveExercise {
  const InteractiveExercise({
    required this.id,
    required this.type,
    required this.difficulty,
    required this.prompt,
    required this.explanation,
    required this.correctSummary,
    this.wrongHint,
    this.codeSnippet,
    this.latex,
    // Multiple choice & Fill-in-the-blank
    this.options = const [],
    this.correctIndex = 0,
    this.wrongOptionExplanations = const {},
    // Fill-in-the-blank template with `_____`
    this.blankTemplate,
    // Match pairs
    this.pairs = const [],
    // Tap-to-build ordered tokens
    this.targetTokens = const [],
    this.shuffledTokens = const [],
    // True / False
    this.statement,
    this.expectedTrue = true,
  });

  final String id;
  final ExerciseType type;
  final QuestionDifficulty difficulty;
  final String prompt;
  final String explanation;
  final String correctSummary;
  final String? wrongHint;
  final String? codeSnippet;
  final String? latex;

  final List<String> options;
  final int correctIndex;
  final Map<int, String> wrongOptionExplanations;
  final String? blankTemplate;
  final List<MatchPairItem> pairs;
  final List<String> targetTokens;
  final List<String> shuffledTokens;
  final String? statement;
  final bool expectedTrue;
}

/// Generates both Phase-1 bite-sized [LearnCard]s (3-5 visual teaching cards)
/// and Phase-2 varied 6-exercise interactive Duolingo-style quizzes directly
/// from any bundled offline [Lesson] JSON.
class ExerciseGenerator {
  const ExerciseGenerator._();

  /// Builds 4-5 short, scannable, visual teaching cards shown BEFORE the quiz
  /// so every lesson teaches first, then practices.
  static List<LearnCard> buildLearnCards(Lesson lesson) {
    final cards = <LearnCard>[];

    // Card 1: Core Intuition & Mental Model
    cards.add(
      LearnCard(
        kind: LearnCardKind.intuition,
        title: lesson.title,
        body: _shorten(lesson.coreIntuition.summary, 240),
        highlightTitle: 'Mental Model',
        highlightText: _shorten(lesson.coreIntuition.mentalModel, 200),
      ),
    );

    // Card 2: Key Ideas + Real-World Motivation
    final keyBullets = lesson.coreIntuition.keyPoints
        .take(3)
        .map((p) => _shorten(p, 130))
        .toList();
    if (keyBullets.isNotEmpty || lesson.coreIntuition.realWorldMotivation.isNotEmpty) {
      cards.add(
        LearnCard(
          kind: LearnCardKind.keyIdeas,
          title: 'What Makes It Tick',
          body: _shorten(lesson.coreIntuition.realWorldMotivation, 190),
          bullets: keyBullets,
        ),
      );
    }

    // Card 3: Core Mathematical Formula (rendered offline with flutter_math_fork)
    if (lesson.mathematicalFoundation.formulas.isNotEmpty) {
      final f = lesson.mathematicalFoundation.formulas.first;
      final notationBullets = lesson.mathematicalFoundation.notation
          .take(3)
          .map((n) => '${n.symbol.replaceAll(r'\mathbf{', '').replaceAll('}', '')}: ${n.meaning}')
          .toList();
      cards.add(
        LearnCard(
          kind: LearnCardKind.formula,
          title: f.label,
          body: _shorten(f.explanation, 200),
          latex: f.latex,
          latexLabel: f.label,
          bullets: notationBullets,
        ),
      );
    }

    // Card 4: Compact Python / NumPy / Scikit-Learn Snippet (short & scannable)
    final preferredCode = lesson.workedExamples.scikitLearn.code.trim().isNotEmpty
        ? lesson.workedExamples.scikitLearn
        : lesson.workedExamples.numpyFromScratch;
    if (preferredCode.code.trim().isNotEmpty) {
      final trimmedLines = preferredCode.code
          .split('\n')
          .where((l) => l.trim().isNotEmpty)
          .take(7)
          .join('\n');
      cards.add(
        LearnCard(
          kind: LearnCardKind.code,
          title: 'See It in Python',
          body: _shorten(preferredCode.explanation, 150),
          codeTitle: preferredCode.title,
          codeSnippet: trimmedLines,
          codeOutput: preferredCode.expectedOutput,
        ),
      );
    }

    // Card 5: Pro Tips (When to Use + Top Pitfall)
    final useTips = lesson.practicalGuide.whenToUse
        .take(2)
        .map((s) => _shorten(s, 110))
        .toList();
    final pitfall = lesson.practicalGuide.commonPitfalls.isNotEmpty
        ? _shorten(lesson.practicalGuide.commonPitfalls.first, 145)
        : null;
    if (useTips.isNotEmpty || pitfall != null) {
      cards.add(
        LearnCard(
          kind: LearnCardKind.proTips,
          title: 'When to Use & Watch Out',
          body: 'Two quick instincts to remember before your final challenge:',
          bullets: useTips,
          warningText: pitfall,
        ),
      );
    }

    return cards;
  }

  /// Builds a true Duolingo-style interleaved "Teach Inside the Quiz" loop:
  ///   Micro-Teach 1 (Intuition)  -> Quick Check 1 (True/False)
  ///   Micro-Teach 2 (Formula)    -> Quick Check 2 (Match Pairs)
  ///   Micro-Teach 3 (Python)     -> Quick Check 3 (Fill-in-Blank / Tap-to-Build)
  ///   Final Mini-Quiz            -> 3 mixed tying-it-together questions!
  static List<LessonStep> buildInterleavedSteps(Lesson lesson) {
    final allLearn = buildLearnCards(lesson);
    final allExercises = buildLessonExercises(lesson);
    final usedExerciseIds = <String>{};
    final steps = <LessonStep>[];

    InteractiveExercise? takeExerciseByType(List<ExerciseType> preferred) {
      for (final t in preferred) {
        for (final ex in allExercises) {
          if (ex.type == t && !usedExerciseIds.contains(ex.id)) {
            usedExerciseIds.add(ex.id);
            return ex;
          }
        }
      }
      for (final ex in allExercises) {
        if (!usedExerciseIds.contains(ex.id)) {
          usedExerciseIds.add(ex.id);
          return ex;
        }
      }
      return null;
    }

    // Pick up to 3 focused Micro-Teach cards: Intuition, Formula (or KeyIdeas), Code
    LearnCard? pickCard(List<LearnCardKind> kinds) {
      for (final k in kinds) {
        for (final c in allLearn) {
          if (c.kind == k) return c;
        }
      }
      return null;
    }

    final teach1 = pickCard([LearnCardKind.intuition]);
    final teach2 = pickCard([LearnCardKind.formula, LearnCardKind.keyIdeas]);
    final teach3 = pickCard([LearnCardKind.code, LearnCardKind.proTips]);

    // Block 1: Plain-English Intuition -> Immediate True/False Check
    if (teach1 != null) {
      steps.add(LessonStep.teach(
        teachCard: teach1,
        stageLabel: 'IDEA 1 OF 3 • INTUITION',
      ));
    }
    final check1 = takeExerciseByType([ExerciseType.trueFalse, ExerciseType.multipleChoice]);
    if (check1 != null) {
      steps.add(LessonStep.practice(
        exercise: check1,
        stageLabel: 'QUICK CHECK • IDEA 1',
      ));
    }

    // Block 2: Core Formula / Concept -> Immediate Match Pairs Check
    if (teach2 != null) {
      steps.add(LessonStep.teach(
        teachCard: teach2,
        stageLabel: 'IDEA 2 OF 3 • CORE CONCEPT',
      ));
    }
    final check2 = takeExerciseByType([ExerciseType.matchPairs, ExerciseType.multipleChoice]);
    if (check2 != null) {
      steps.add(LessonStep.practice(
        exercise: check2,
        stageLabel: 'QUICK CHECK • IDEA 2',
      ));
    }

    // Block 3: Python Snippet -> Immediate Fill-in-the-Blank / Tap-to-Build Check
    if (teach3 != null) {
      steps.add(LessonStep.teach(
        teachCard: teach3,
        stageLabel: 'IDEA 3 OF 3 • IN CODE',
      ));
    }
    final check3 = takeExerciseByType([ExerciseType.fillInBlank, ExerciseType.tapToBuild]);
    if (check3 != null) {
      steps.add(LessonStep.practice(
        exercise: check3,
        stageLabel: 'QUICK CHECK • IDEA 3',
      ));
    }

    // Final Mini-Quiz: 3-4 mixed questions tying everything together
    var finalNum = 1;
    for (final ex in allExercises) {
      if (!usedExerciseIds.contains(ex.id)) {
        usedExerciseIds.add(ex.id);
        steps.add(LessonStep.practice(
          exercise: ex,
          stageLabel: 'FINAL MINI-QUIZ • Q$finalNum',
          isFinalMiniQuiz: true,
        ));
        finalNum++;
      }
    }

    return steps;
  }

  static List<InteractiveExercise> buildLessonExercises(Lesson lesson) {
    final rng = math.Random(lesson.slug.hashCode);
    final quizzes = lesson.quiz;
    final exercises = <InteractiveExercise>[];

    // 1. Quick True / False Speed Check
    final tf = _buildTrueFalse(lesson, rng);
    if (tf != null) {
      exercises.add(tf);
    } else if (quizzes.isNotEmpty) {
      exercises.add(_fromQuiz(quizzes[0]));
    }

    // 2. Conceptual / Beginner-Intermediate Multiple Choice
    if (quizzes.length > 1) {
      exercises.add(_fromQuiz(quizzes[1]));
    } else if (quizzes.isNotEmpty) {
      exercises.add(_fromQuiz(quizzes[0]));
    }

    // 3. Match Pairs (concepts <-> definitions / formulas / hyperparameters)
    final mp = _buildMatchPairs(lesson);
    if (mp != null) {
      exercises.add(mp);
    } else if (quizzes.length > 2) {
      exercises.add(_fromQuiz(quizzes[2]));
    }

    // 4. Fill-in-the-Blank (missing Python/NumPy/Sklearn token or ML term)
    final fib = _buildFillInBlank(lesson, rng);
    if (fib != null) {
      exercises.add(fib);
    } else if (quizzes.length > 3) {
      exercises.add(_fromQuiz(quizzes[3]));
    }

    // 5. Tap-to-Build Code / Formula line
    final ttb = _buildTapToBuild(lesson, rng);
    if (ttb != null) {
      exercises.add(ttb);
    } else if (quizzes.length > 4) {
      exercises.add(_fromQuiz(quizzes[4]));
    }

    // 6. Expert Challenge Multiple Choice (Predict Output / Bug Spot / Deep Concept)
    if (quizzes.length >= 6) {
      exercises.add(_fromQuiz(quizzes[5]));
    } else if (quizzes.isNotEmpty) {
      exercises.add(_fromQuiz(quizzes.last));
    }

    // Ensure exactly 6 exercises if quizzes existed
    var fallbackIdx = 0;
    while (exercises.length < 6 && fallbackIdx < quizzes.length) {
      final candidate = _fromQuiz(quizzes[fallbackIdx]);
      if (!exercises.any((e) => e.id == candidate.id)) {
        exercises.add(candidate);
      }
      fallbackIdx++;
    }

    return exercises;
  }

  static InteractiveExercise _fromQuiz(QuizQuestion q) {
    return InteractiveExercise(
      id: q.id,
      type: ExerciseType.multipleChoice,
      difficulty: q.difficulty,
      prompt: q.question,
      explanation: _shorten(q.explanation, 220),
      correctSummary:
          '${q.options[q.correctIndex]} — ${_shorten(q.explanation, 160)}',
      codeSnippet: q.codeSnippet,
      latex: q.latex,
      options: q.options,
      correctIndex: q.correctIndex,
      wrongOptionExplanations: q.wrongOptionExplanations,
    );
  }

  static InteractiveExercise? _buildTrueFalse(Lesson lesson, math.Random rng) {
    final useFalseMyth = rng.nextBool();
    if (useFalseMyth && lesson.practicalGuide.commonPitfalls.isNotEmpty) {
      final pitfall = lesson.practicalGuide.commonPitfalls.first;
      return InteractiveExercise(
        id: '${lesson.slug}_tf_pitfall',
        type: ExerciseType.trueFalse,
        difficulty: QuestionDifficulty.beginner,
        prompt: 'Quick Intuition Check: Is this ML practice recommended?',
        statement: 'Best practice in ${lesson.title}: $pitfall',
        expectedTrue: false,
        explanation:
            'False! That is a classic pitfall to avoid in ${lesson.title}. Always validate on leak-free held-out splits.',
        correctSummary: 'FALSE — Avoid this pitfall: $pitfall',
        wrongHint:
            'Watch out! That statement actually describes a common ML bug/pitfall, not a best practice.',
      );
    }

    if (lesson.coreIntuition.keyPoints.isNotEmpty) {
      final kp = lesson.coreIntuition.keyPoints.first;
      return InteractiveExercise(
        id: '${lesson.slug}_tf_kp',
        type: ExerciseType.trueFalse,
        difficulty: QuestionDifficulty.beginner,
        prompt: 'Quick Intuition Check: True or False?',
        statement: kp,
        expectedTrue: true,
        explanation:
            'True! ${_shorten(lesson.coreIntuition.summary, 175)}',
        correctSummary: 'TRUE — $kp',
        wrongHint:
            'Actually, that statement is true! It is one of the core takeaways of ${lesson.title}.',
      );
    }
    return null;
  }

  static InteractiveExercise? _buildMatchPairs(Lesson lesson) {
    final pairs = <MatchPairItem>[];
    final usedLeft = <String>{};

    void addPair(String left, String right) {
      final l = _shorten(left.trim(), 36);
      final r = _shorten(right.trim(), 62);
      if (l.isEmpty || r.isEmpty || usedLeft.contains(l.toLowerCase())) return;
      usedLeft.add(l.toLowerCase());
      pairs.add(MatchPairItem(left: l, right: r));
    }

    // Pull clean concept pairs from formulas, hyperparameters, and algorithm traits
    for (final f in lesson.mathematicalFoundation.formulas) {
      if (pairs.length < 4) {
        addPair(f.label, f.explanation);
      }
    }
    for (final hp in lesson.practicalGuide.hyperparameters) {
      if (pairs.length < 4) {
        addPair(hp.name, hp.role);
      }
    }
    if (lesson.practicalGuide.whenToUse.isNotEmpty && pairs.length < 4) {
      addPair('Best Use Case', lesson.practicalGuide.whenToUse.first);
    }
    if (lesson.practicalGuide.whenToAvoid.isNotEmpty && pairs.length < 4) {
      addPair('Avoid When', lesson.practicalGuide.whenToAvoid.first);
    }
    if (lesson.practicalGuide.assumptions.isNotEmpty && pairs.length < 4) {
      addPair('Key Assumption', lesson.practicalGuide.assumptions.first);
    }

    if (pairs.length < 3) return null;
    final picked = pairs.take(4).toList();
    return InteractiveExercise(
      id: '${lesson.slug}_match_pairs',
      type: ExerciseType.matchPairs,
      difficulty: QuestionDifficulty.intermediate,
      prompt: 'Tap matching pairs for ${lesson.title}:',
      pairs: picked,
      explanation:
          'Nice matching! Connecting terms, formulas, and engineering tradeoffs builds lasting ML intuition.',
      correctSummary:
          picked.map((p) => '${p.left} -> ${p.right}').join(' | '),
    );
  }

  static InteractiveExercise? _buildFillInBlank(
    Lesson lesson,
    math.Random rng,
  ) {
    // Search the lesson's scikit-learn & NumPy code for recognizable ML tokens
    const tokenBank = <String, List<String>>{
      'StandardScaler': ['MinMaxScaler', 'OneHotEncoder', 'PCA'],
      'fit_transform': ['predict_proba', 'inverse_transform', 'score'],
      'train_test_split': ['cross_val_score', 'make_pipeline', 'GridSearchCV'],
      'make_pipeline': ['train_test_split', 'SimpleImputer', 'LabelEncoder'],
      'cross_val_score': ['train_test_split', 'r2_score', 'silhouette_score'],
      'LinearRegression': ['LogisticRegression', 'KMeans', 'DBSCAN'],
      'LogisticRegression': ['LinearRegression', 'DecisionTreeClassifier', 'PCA'],
      'DecisionTreeClassifier': ['KMeans', 'LinearRegression', 'PCA'],
      'RandomForestClassifier': ['LinearRegression', 'DBSCAN', 'Isomap'],
      'KNeighborsClassifier': ['KMeans', 'LinearRegression', 'GaussianNB'],
      'MultinomialNB': ['KMeans', 'Ridge', 'DBSCAN'],
      'SVC': ['KMeans', 'LinearRegression', 'PCA'],
      'KMeans': ['LogisticRegression', 'LinearRegression', 'RandomForestClassifier'],
      'DBSCAN': ['LinearRegression', 'Ridge', 'MultinomialNB'],
      'PCA': ['LogisticRegression', 'KMeans', 'AdaBoostClassifier'],
      'np.linalg.svd': ['np.bincount', 'np.diff', 'np.corrcoef'],
      'np.mean': ['np.argmax', 'np.diff', 'np.linalg.inv'],
      'np.diff': ['np.mean', 'np.exp', 'np.argmax'],
      'np.exp': ['np.diff', 'np.bincount', 'np.argsort'],
    };

    final codeCombined =
        '${lesson.workedExamples.scikitLearn.code}\n${lesson.workedExamples.numpyFromScratch.code}';
    final lines = codeCombined
        .split('\n')
        .map((l) => l.trim())
        .where((l) => l.isNotEmpty && !l.startsWith('#') && !l.startsWith('import ') && !l.startsWith('from '))
        .toList();

    for (final line in lines) {
      for (final entry in tokenBank.entries) {
        final target = entry.key;
        if (line.contains(target) && line.length <= 96) {
          final blankLine = line.replaceFirst(target, '_____');
          final options = <String>[target, ...entry.value]..shuffle(rng);
          final correctIdx = options.indexOf(target);
          return InteractiveExercise(
            id: '${lesson.slug}_fib_${target.toLowerCase()}',
            type: ExerciseType.fillInBlank,
            difficulty: QuestionDifficulty.intermediate,
            prompt: 'Fill in the missing Python / ML token:',
            blankTemplate: blankLine,
            options: options,
            correctIndex: correctIdx,
            explanation:
                '`$target` completes this ${lesson.title} operation cleanly.',
            correctSummary: 'Filled token: $target in `$line`',
            wrongHint:
                'Look at what operation this line performs in ${lesson.title} — `$target` is the exact API needed here.',
          );
        }
      }
    }
    return null;
  }

  static InteractiveExercise? _buildTapToBuild(
    Lesson lesson,
    math.Random rng,
  ) {
    // Pick a crisp, short, meaningful Python line from worked examples to assemble
    final candidates = <String>[
      ...lesson.workedExamples.numpyFromScratch.code.split('\n'),
      ...lesson.workedExamples.scikitLearn.code.split('\n'),
    ]
        .map((l) => l.trim())
        .where((l) =>
            l.isNotEmpty &&
            !l.startsWith('#') &&
            !l.startsWith('import ') &&
            !l.startsWith('from ') &&
            !l.startsWith('print(') &&
            l.contains('=') &&
            l.length >= 16 &&
            l.length <= 68)
        .toList();

    for (final line in candidates) {
      // Split into 4-7 clean readable tokens around spaces/operators
      final rawTokens = line
          .replaceAll(' = ', ' | = | ')
          .replaceAll(' + ', ' | + | ')
          .replaceAll(' - ', ' | - | ')
          .replaceAll(' * ', ' | * | ')
          .replaceAll(' / ', ' | / | ')
          .replaceAll(' @ ', ' | @ | ')
          .split('|')
          .map((t) => t.trim())
          .where((t) => t.isNotEmpty)
          .toList();

      if (rawTokens.length >= 4 && rawTokens.length <= 7) {
        final shuffled = [...rawTokens]..shuffle(rng);
        // Ensure shuffled order differs from target
        if (_listsEqual(shuffled, rawTokens) && shuffled.length >= 2) {
          final tmp = shuffled[0];
          shuffled[0] = shuffled[1];
          shuffled[1] = tmp;
        }
        return InteractiveExercise(
          id: '${lesson.slug}_ttb_code',
          type: ExerciseType.tapToBuild,
          difficulty: QuestionDifficulty.intermediate,
          prompt: 'Tap the tokens in order to build this ${lesson.title} expression:',
          targetTokens: rawTokens,
          shuffledTokens: shuffled,
          explanation: 'Exact expression: `$line`',
          correctSummary: line,
          wrongHint: 'Expected order: `$line`',
        );
      }
    }
    return null;
  }

  static bool _listsEqual(List<String> a, List<String> b) {
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  static String _shorten(String text, int maxLen) {
    final cleaned = text.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (cleaned.length <= maxLen) return cleaned;
    return '${cleaned.substring(0, maxLen).trimRight()}...';
  }
}
