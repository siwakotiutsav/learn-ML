import 'dart:math' as math;

import '../models/lesson.dart';

enum ExerciseType {
  multipleChoice,
  matchPairs,
  fillInBlank,
  tapToBuild,
  trueFalse;

  String get badgeLabel => switch (this) {
        ExerciseType.multipleChoice => 'TAP TO CHOOSE',
        ExerciseType.matchPairs => 'MATCH PAIRS',
        ExerciseType.fillInBlank => 'FILL THE BLANK',
        ExerciseType.tapToBuild => 'BUILD THE IDEA',
        ExerciseType.trueFalse => 'TRUE OR FALSE',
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
        LearnCardKind.intuition => 'BIG IDEA',
        LearnCardKind.keyIdeas => 'KEY INSIGHT',
        LearnCardKind.formula => 'HOW IT WORKS',
        LearnCardKind.code => 'IN PRACTICE',
        LearnCardKind.proTips => 'QUICK TIP',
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

  bool get hasMathOrCode =>
      (latex != null && latex!.trim().isNotEmpty) ||
      (codeSnippet != null && codeSnippet!.trim().isNotEmpty);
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
    required this.hint,
    this.wrongHint,
    this.codeSnippet,
    this.latex,
    // Multiple choice & Fill-in-the-blank
    this.options = const [],
    this.correctIndex = 0,
    this.wrongOptionExplanations = const {},
    // Fill-in-the-blank plain-English sentence template with `_____`
    this.blankTemplate,
    // Match pairs
    this.pairs = const [],
    // Tap-to-build ordered concept tiles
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

  /// Friendly 1-sentence plain-English nudge shown when the user taps "Hint"
  /// (zero XP/streak penalty!).
  final String hint;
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

  bool get hasMathOrCode =>
      (latex != null && latex!.trim().isNotEmpty) ||
      (codeSnippet != null && codeSnippet!.trim().isNotEmpty);
}

/// Generates ultra-scannable, low-friction [LearnCard]s (max 1-2 short
/// plain-English sentences) and effortless recognition-over-recall Duolingo-style
/// exercises directly from any bundled offline [Lesson] JSON.
class ExerciseGenerator {
  const ExerciseGenerator._();

  /// Builds 3-5 bite-sized, plain-English teaching cards.
  /// Heavy LaTeX equations and Python snippets are attached as optional
  /// collapsible reference data (`See the Math / Code`) so the main lesson flow
  /// stays fast and jargon-free while the Cheat Sheet & Guidebook stay complete.
  static List<LearnCard> buildLearnCards(Lesson lesson) {
    final cards = <LearnCard>[];

    // Card 1: Plain-English Intuition & Picture-It Analogy (1-2 short sentences)
    cards.add(
      LearnCard(
        kind: LearnCardKind.intuition,
        title: lesson.title,
        body: _punchySentences(
          lesson.coreIntuition.summary,
          maxSentences: 1,
          maxChars: 145,
        ),
        highlightTitle: 'Picture It',
        highlightText: _punchySentences(
          lesson.coreIntuition.mentalModel,
          maxSentences: 1,
          maxChars: 145,
        ),
      ),
    );

    // Card 2: How It Works (plain-English first; LaTeX tucked into collapsible chip)
    if (lesson.mathematicalFoundation.formulas.isNotEmpty) {
      final f = lesson.mathematicalFoundation.formulas.first;
      final intuitionLead = lesson.coreIntuition.keyPoints.isNotEmpty
          ? _punchySentences(
              lesson.coreIntuition.keyPoints.first,
              maxSentences: 1,
              maxChars: 135,
            )
          : _punchySentences(f.explanation, maxSentences: 1, maxChars: 135);
      final notationBullets = lesson.mathematicalFoundation.notation
          .take(2)
          .map((n) {
            final cleanSym = n.symbol
                .replaceAll(r'\mathbf{', '')
                .replaceAll(r'\mathbb{', '')
                .replaceAll('{', '')
                .replaceAll('}', '')
                .replaceAll(r'\in', 'in')
                .replaceAll(r'\times', 'x')
                .trim();
            return '$cleanSym: ${_shorten(n.meaning, 52)}';
          })
          .toList();
      cards.add(
        LearnCard(
          kind: LearnCardKind.formula,
          title: 'How ${lesson.title} Works',
          body: intuitionLead,
          highlightTitle: f.label,
          highlightText:
              _punchySentences(f.explanation, maxSentences: 1, maxChars: 130),
          latex: f.latex,
          latexLabel: f.label,
          bullets: notationBullets,
        ),
      );
    }

    // Card 3: Real-World Use (plain-English first; Python tucked into collapsible chip)
    final preferredCode =
        lesson.workedExamples.scikitLearn.code.trim().isNotEmpty
            ? lesson.workedExamples.scikitLearn
            : lesson.workedExamples.numpyFromScratch;
    final useCaseBody = lesson.coreIntuition.realWorldMotivation.isNotEmpty
        ? _punchySentences(
            lesson.coreIntuition.realWorldMotivation,
            maxSentences: 1,
            maxChars: 145,
          )
        : (lesson.practicalGuide.whenToUse.isNotEmpty
            ? _punchySentences(
                lesson.practicalGuide.whenToUse.first,
                maxSentences: 1,
                maxChars: 145,
              )
            : _punchySentences(
                preferredCode.explanation,
                maxSentences: 1,
                maxChars: 145,
              ));

    if (preferredCode.code.trim().isNotEmpty) {
      final trimmedLines = preferredCode.code
          .split('\n')
          .where((l) => l.trim().isNotEmpty)
          .take(7)
          .join('\n');
      cards.add(
        LearnCard(
          kind: LearnCardKind.code,
          title: 'Where You Use It',
          body: useCaseBody,
          highlightTitle: 'Good Rule of Thumb',
          highlightText: lesson.practicalGuide.whenToUse.isNotEmpty
              ? _punchySentences(
                  lesson.practicalGuide.whenToUse.first,
                  maxSentences: 1,
                  maxChars: 130,
                )
              : null,
          codeTitle: preferredCode.title,
          codeSnippet: trimmedLines,
          codeOutput: preferredCode.expectedOutput,
        ),
      );
    }

    // Card 4: Key Takeaways (Cheat Sheet companion)
    final keyBullets = lesson.coreIntuition.keyPoints
        .take(2)
        .map((p) => _punchySentences(p, maxSentences: 1, maxChars: 110))
        .toList();
    if (keyBullets.isNotEmpty) {
      cards.add(
        LearnCard(
          kind: LearnCardKind.keyIdeas,
          title: 'Key Takeaways',
          body: 'Keep these quick mental shortcuts handy:',
          bullets: keyBullets,
        ),
      );
    }

    // Card 5: Pro Tips & Top Pitfall (Cheat Sheet companion)
    final useTips = lesson.practicalGuide.whenToUse
        .take(2)
        .map((s) => _punchySentences(s, maxSentences: 1, maxChars: 105))
        .toList();
    final pitfall = lesson.practicalGuide.commonPitfalls.isNotEmpty
        ? _punchySentences(
            lesson.practicalGuide.commonPitfalls.first,
            maxSentences: 1,
            maxChars: 130,
          )
        : null;
    if (useTips.isNotEmpty || pitfall != null) {
      cards.add(
        LearnCard(
          kind: LearnCardKind.proTips,
          title: 'Quick Tips & Pitfalls',
          body: 'One habit to keep and one classic trap to skip:',
          bullets: useTips,
          warningText: pitfall,
        ),
      );
    }

    return cards;
  }

  /// Builds a snappy 9-step (8-12 step sweet spot) Duolingo-style loop built for
  /// 2-3 minute momentum bursts:
  ///   Micro-Teach 1 (Big Idea)     -> Quick Check 1 (True/False)
  ///   Micro-Teach 2 (How It Works) -> Quick Check 2 (Match Pairs)
  ///   Micro-Teach 3 (In Practice)  -> Quick Check 3 (Fill-in-Blank / Build the Idea)
  ///   Final Mini-Quiz              -> 3 fast Tap-to-Choose / Build checks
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

    // Block 1: Big Idea -> Instant True/False Check
    if (teach1 != null) {
      steps.add(LessonStep.teach(
        teachCard: teach1,
        stageLabel: 'IDEA 1 OF 3 • BIG IDEA',
      ));
    }
    final check1 = takeExerciseByType(
      [ExerciseType.trueFalse, ExerciseType.multipleChoice],
    );
    if (check1 != null) {
      steps.add(LessonStep.practice(
        exercise: check1,
        stageLabel: 'QUICK CHECK 1',
      ));
    }

    // Block 2: How It Works -> Instant Match Pairs Check
    if (teach2 != null) {
      steps.add(LessonStep.teach(
        teachCard: teach2,
        stageLabel: 'IDEA 2 OF 3 • HOW IT WORKS',
      ));
    }
    final check2 = takeExerciseByType(
      [ExerciseType.matchPairs, ExerciseType.multipleChoice],
    );
    if (check2 != null) {
      steps.add(LessonStep.practice(
        exercise: check2,
        stageLabel: 'QUICK CHECK 2',
      ));
    }

    // Block 3: Where You Use It -> Instant Concept Fill-in-the-Blank / Build Check
    if (teach3 != null) {
      steps.add(LessonStep.teach(
        teachCard: teach3,
        stageLabel: 'IDEA 3 OF 3 • IN PRACTICE',
      ));
    }
    final check3 = takeExerciseByType(
      [ExerciseType.fillInBlank, ExerciseType.tapToBuild],
    );
    if (check3 != null) {
      steps.add(LessonStep.practice(
        exercise: check3,
        stageLabel: 'QUICK CHECK 3',
      ));
    }

    // Final Mini-Quiz: 3 quick checks tying the lesson together (total = 9 steps!)
    var finalNum = 1;
    for (final ex in allExercises) {
      if (!usedExerciseIds.contains(ex.id)) {
        usedExerciseIds.add(ex.id);
        steps.add(LessonStep.practice(
          exercise: ex,
          stageLabel: 'FINAL CHECK • $finalNum OF 3',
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
      exercises.add(_fromQuiz(lesson, quizzes[0]));
    }

    // 2. Tap-to-Choose (Beginner/Core concept)
    if (quizzes.length > 1) {
      exercises.add(_fromQuiz(lesson, quizzes[1]));
    } else if (quizzes.isNotEmpty) {
      exercises.add(_fromQuiz(lesson, quizzes[0]));
    }

    // 3. Match Pairs (short visual concept <-> meaning pairs)
    final mp = _buildMatchPairs(lesson);
    if (mp != null) {
      exercises.add(mp);
    } else if (quizzes.length > 2) {
      exercises.add(_fromQuiz(lesson, quizzes[2]));
    }

    // 4. Effortless Concept Fill-in-the-Blank (big tappable word/concept tiles)
    final fib = _buildFillInBlank(lesson, rng);
    if (fib != null) {
      exercises.add(fib);
    } else if (quizzes.length > 3) {
      exercises.add(_fromQuiz(lesson, quizzes[3]));
    }

    // 5. Effortless Tap-to-Build (plain-English ML workflow / concept sequence)
    final ttb = _buildTapToBuild(lesson, rng);
    if (ttb != null) {
      exercises.add(ttb);
    } else if (quizzes.length > 4) {
      exercises.add(_fromQuiz(lesson, quizzes[4]));
    }

    // 6. Tap-to-Choose (Practical scenario / intuition check)
    if (quizzes.length >= 6) {
      exercises.add(_fromQuiz(lesson, quizzes[5]));
    } else if (quizzes.isNotEmpty) {
      exercises.add(_fromQuiz(lesson, quizzes.last));
    }

    // Ensure exactly 6 exercises if quizzes existed
    var fallbackIdx = 0;
    while (exercises.length < 6 && fallbackIdx < quizzes.length) {
      final candidate = _fromQuiz(lesson, quizzes[fallbackIdx]);
      if (!exercises.any((e) => e.id == candidate.id)) {
        exercises.add(candidate);
      }
      fallbackIdx++;
    }

    return exercises;
  }

  static InteractiveExercise _fromQuiz(Lesson lesson, QuizQuestion q) {
    final crispExplanation = _oneLineTakeaway(q.explanation);
    final hintSource = lesson.coreIntuition.mentalModel.isNotEmpty
        ? lesson.coreIntuition.mentalModel
        : lesson.coreIntuition.summary;
    return InteractiveExercise(
      id: q.id,
      type: ExerciseType.multipleChoice,
      difficulty: q.difficulty,
      prompt: _shorten(q.question, 165),
      explanation: crispExplanation,
      correctSummary:
          '${q.options[q.correctIndex]} — ${_oneLineTakeaway(q.explanation)}',
      hint: 'Think of ${lesson.title} like this: '
          '${_oneLineTakeaway(hintSource, maxChars: 115)}',
      codeSnippet: q.codeSnippet,
      latex: q.latex,
      options: q.options.map((o) => _shorten(o, 115)).toList(),
      correctIndex: q.correctIndex,
      wrongOptionExplanations: {
        for (final e in q.wrongOptionExplanations.entries)
          e.key: _oneLineTakeaway(e.value, maxChars: 115),
      },
    );
  }

  static InteractiveExercise? _buildTrueFalse(Lesson lesson, math.Random rng) {
    final useFalseMyth = rng.nextBool();
    if (useFalseMyth && lesson.practicalGuide.commonPitfalls.isNotEmpty) {
      final pitfall = _punchySentences(
        lesson.practicalGuide.commonPitfalls.first,
        maxSentences: 1,
        maxChars: 125,
      );
      return InteractiveExercise(
        id: '${lesson.slug}_tf_pitfall',
        type: ExerciseType.trueFalse,
        difficulty: QuestionDifficulty.beginner,
        prompt: 'Good habit or common trap?',
        statement: 'Recommended in ${lesson.title}: $pitfall',
        expectedTrue: false,
        explanation:
            'False — that is a classic ${lesson.title} trap to avoid.',
        correctSummary: 'FALSE — Avoid this trap: $pitfall',
        hint:
            'Ask yourself: does this help your model generalize cleanly, or could it cause a sneaky bug?',
        wrongHint:
            'Watch out! That is actually a common trap in ${lesson.title}, not a best practice.',
      );
    }

    if (lesson.coreIntuition.keyPoints.isNotEmpty) {
      final kp = _punchySentences(
        lesson.coreIntuition.keyPoints.first,
        maxSentences: 1,
        maxChars: 125,
      );
      return InteractiveExercise(
        id: '${lesson.slug}_tf_kp',
        type: ExerciseType.trueFalse,
        difficulty: QuestionDifficulty.beginner,
        prompt: 'Quick gut check — True or False?',
        statement: kp,
        expectedTrue: true,
        explanation:
            'True! ${_oneLineTakeaway(lesson.coreIntuition.summary, maxChars: 115)}',
        correctSummary: 'TRUE — $kp',
        hint:
            'Recall the big idea of ${lesson.title}: ${_oneLineTakeaway(lesson.coreIntuition.summary, maxChars: 105)}',
        wrongHint:
            'Actually, that is true — it is one of the core ideas behind ${lesson.title}.',
      );
    }
    return null;
  }

  static InteractiveExercise? _buildMatchPairs(Lesson lesson) {
    final pairs = <MatchPairItem>[];
    final usedLeft = <String>{};

    void addPair(String left, String right) {
      final l = _shorten(left.trim(), 28);
      final r = _punchySentences(right.trim(), maxSentences: 1, maxChars: 48);
      if (l.isEmpty || r.isEmpty || usedLeft.contains(l.toLowerCase())) return;
      usedLeft.add(l.toLowerCase());
      pairs.add(MatchPairItem(left: l, right: r));
    }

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
      addPair('Best Use', lesson.practicalGuide.whenToUse.first);
    }
    if (lesson.practicalGuide.whenToAvoid.isNotEmpty && pairs.length < 4) {
      addPair('Skip When', lesson.practicalGuide.whenToAvoid.first);
    }
    if (lesson.practicalGuide.assumptions.isNotEmpty && pairs.length < 4) {
      addPair('Assumption', lesson.practicalGuide.assumptions.first);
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
          'Nice! Linking each term to its role locks in ${lesson.title} fast.',
      correctSummary:
          picked.map((p) => '${p.left} -> ${p.right}').join(' | '),
      hint:
          'Start with "${picked.first.left}" — match the short phrase on the right that describes what it does.',
    );
  }

  /// Builds an effortless plain-English conceptual Fill-in-the-Blank exercise
  /// using generous, obvious tappable concept tiles (zero raw syntax recall!).
  static InteractiveExercise? _buildFillInBlank(
    Lesson lesson,
    math.Random rng,
  ) {
    // Plain-English ML concept bank: (concept phrase -> friendly smart distractors)
    const conceptBank = <String, List<String>>{
      'Gradient Descent': ['Random Guessing', 'Data Deletion', 'Hard Coding'],
      'Mean Squared Error': ['Pie Chart', 'Zip Compression', 'File Sorting'],
      'Feature Scaling': ['Label Deleting', 'Font Resizing', 'Audio Mixing'],
      'Cross-Validation': ['Single Guess', 'Data Duplication', 'Color Coding'],
      'Overfitting': ['Fast Loading', 'Clean Formatting', 'Disk Caching'],
      'Underfitting': ['Screen Caching', 'File Zipping', 'Auto Saving'],
      'Regularization': ['Data Corruption', 'Row Shuffling', 'Text Wrapping'],
      'Hyperparameters': ['Screen Pixels', 'File Folders', 'Mouse Clicks'],
      'Decision Trees': ['Bar Charts', 'Audio Clips', 'Zip Archives'],
      'Random Forest': ['Single Coin Flip', 'Color Palette', 'Text Editor'],
      'StandardScaler': ['MinMaxScaler', 'OneHotEncoder', 'SimpleImputer'],
      'train_test_split': ['cross_val_score', 'GridSearchCV', 'make_pipeline'],
      'LinearRegression': ['KMeans', 'DBSCAN', 'PCA'],
      'LogisticRegression': ['KMeans', 'PCA', 'DBSCAN'],
      'DecisionTreeClassifier': ['KMeans', 'LinearRegression', 'PCA'],
      'RandomForestClassifier': ['KMeans', 'DBSCAN', 'PCA'],
      'KNeighborsClassifier': ['KMeans', 'LinearRegression', 'PCA'],
      'KMeans': ['LinearRegression', 'LogisticRegression', 'RandomForest'],
      'DBSCAN': ['LinearRegression', 'Ridge', 'LogisticRegression'],
      'PCA': ['KMeans', 'LinearRegression', 'DecisionTree'],
      'SVC': ['KMeans', 'LinearRegression', 'PCA'],
      'classification': ['file sorting', 'audio mixing', 'image cropping'],
      'regression': ['color picking', 'text wrapping', 'disk formatting'],
      'clustering': ['spell checking', 'screen dimming', 'file zipping'],
      'probability': ['font sizing', 'video buffering', 'cache clearing'],
      'outliers': ['headings', 'margins', 'bookmarks'],
      'missing values': ['font weights', 'scroll bars', 'page numbers'],
      'stationarity': ['brightness', 'volume level', 'line spacing'],
      'seasonality': ['file permissions', 'font families', 'button radius'],
      'deployment': ['screen rotation', 'spell checking', 'color contrast'],
      'reward': ['font size', 'file path', 'window width'],
    };

    // 1. First try plain-English sentences from summary, keyPoints, and motivation!
    final proseSentences = <String>[
      lesson.coreIntuition.summary,
      ...lesson.coreIntuition.keyPoints,
      lesson.coreIntuition.realWorldMotivation,
    ]
        .map((s) => _punchySentences(s, maxSentences: 1, maxChars: 120))
        .where((s) => s.length >= 24)
        .toList();

    for (final sentence in proseSentences) {
      final lower = sentence.toLowerCase();
      for (final entry in conceptBank.entries) {
        final target = entry.key;
        final idx = lower.indexOf(target.toLowerCase());
        if (idx >= 0) {
          final matchedOriginal = sentence.substring(idx, idx + target.length);
          final blankSentence = sentence.replaceRange(
            idx,
            idx + target.length,
            '_____',
          );
          final options = <String>[matchedOriginal, ...entry.value]
            ..shuffle(rng);
          final correctIdx = options.indexOf(matchedOriginal);
          return InteractiveExercise(
            id: '${lesson.slug}_fib_${target.toLowerCase().replaceAll(' ', '_')}',
            type: ExerciseType.fillInBlank,
            difficulty: QuestionDifficulty.beginner,
            prompt: 'Tap the concept that completes the idea:',
            blankTemplate: blankSentence,
            options: options,
            correctIndex: correctIdx,
            explanation:
                '"$matchedOriginal" is the key concept that completes this ${lesson.title} idea.',
            correctSummary: 'Completed: $sentence',
            hint:
                'Look for the real Machine Learning concept related to ${lesson.title} — skip the non-ML distractors!',
            wrongHint:
                'Not quite — "$matchedOriginal" is the ML concept that fits naturally here.',
          );
        }
      }
    }

    // 2. Fallback: clean plain-English sentence using the lesson's own title!
    final title = _shorten(lesson.title, 34);
    final roleSnippet = lesson.coreIntuition.summary.isNotEmpty
        ? _oneLineTakeaway(lesson.coreIntuition.summary, maxChars: 95)
        : 'solves real-world Machine Learning problems reliably.';
    final distractorPool = <String>[
      'Audio Mixing',
      'Image Cropping',
      'File Zipping',
      'Font Styling',
      'Spell Checking',
    ]..shuffle(rng);
    final options = <String>[title, ...distractorPool.take(3)]..shuffle(rng);
    final correctIdx = options.indexOf(title);
    return InteractiveExercise(
      id: '${lesson.slug}_fib_concept',
      type: ExerciseType.fillInBlank,
      difficulty: QuestionDifficulty.beginner,
      prompt: 'Tap the ML topic that fits this description:',
      blankTemplate: '_____ is the concept behind: $roleSnippet',
      options: options,
      correctIndex: correctIdx,
      explanation: 'Right! That describes $title in plain English.',
      correctSummary: '$title — $roleSnippet',
      hint: 'Match the description back to today\'s lesson topic!',
      wrongHint: 'Remember — this whole lesson is about $title.',
    );
  }

  /// Builds an effortless 4-tile plain-English Tap-to-Build workflow/intuition
  /// sequence — zero fiddly Python symbols, brackets, or operator recall!
  static InteractiveExercise? _buildTapToBuild(
    Lesson lesson,
    math.Random rng,
  ) {
    final shortTitle = _shorten(lesson.title, 24);
    final workflow = _plainEnglishWorkflowFor(lesson.moduleId, shortTitle);

    final shuffled = [...workflow]..shuffle(rng);
    if (_listsEqual(shuffled, workflow) && shuffled.length >= 2) {
      final tmp = shuffled[0];
      shuffled[0] = shuffled[1];
      shuffled[1] = tmp;
    }

    final joined = workflow.join(' → ');
    return InteractiveExercise(
      id: '${lesson.slug}_ttb_flow',
      type: ExerciseType.tapToBuild,
      difficulty: QuestionDifficulty.beginner,
      prompt: 'Tap the 4 steps in order for $shortTitle:',
      targetTokens: workflow,
      shuffledTokens: shuffled,
      explanation: 'Clean workflow: $joined.',
      correctSummary: joined,
      hint: 'Start at the beginning: "${workflow.first}" comes first, and "${workflow.last}" wraps it up!',
      wrongHint: 'Follow the natural order: $joined.',
    );
  }

  static List<String> _plainEnglishWorkflowFor(
    String moduleId,
    String shortTitle,
  ) {
    return switch (moduleId) {
      'ml-fundamentals' => [
          'Gather Examples',
          'Learn Patterns',
          'Test on New Data',
          'Improve Predictions',
        ],
      'python-for-ml' => [
          'Load Dataset',
          'Inspect Columns',
          'Apply $shortTitle',
          'Verify Output',
        ],
      'mathematics-for-ml' => [
          'Define Inputs',
          'Compute $shortTitle',
          'Measure Change',
          'Update Parameters',
        ],
      'data-preparation' => [
          'Inspect Raw Data',
          'Split Train & Test',
          'Apply $shortTitle',
          'Feed Clean Features',
        ],
      'exploratory-data-analysis' => [
          'Inspect Features',
          'Plot Distributions',
          'Spot $shortTitle',
          'Guide Modeling',
        ],
      'supervised-learning' => [
          'Split Labeled Data',
          'Fit $shortTitle',
          'Predict on Test Set',
          'Check Error Score',
        ],
      'model-evaluation-and-optimization' => [
          'Train Baseline',
          'Run $shortTitle',
          'Spot Weaknesses',
          'Tune & Re-Test',
        ],
      'unsupervised-learning' => [
          'Scale Features',
          'Run $shortTitle',
          'Discover Structure',
          'Inspect Groups',
        ],
      'reinforcement-learning' => [
          'Observe State',
          'Pick an Action',
          'Get Reward Signal',
          'Update Policy',
        ],
      'semi-supervised-and-self-supervised-learning' => [
          'Use Unlabeled Data',
          'Learn Representations',
          'Apply $shortTitle',
          'Fine-Tune Model',
        ],
      'time-series-and-forecasting' => [
          'Order by Time',
          'Check Trends',
          'Fit $shortTitle',
          'Forecast Future',
        ],
      'deployment-and-mlops' => [
          'Package Model',
          'Serve via $shortTitle',
          'Log Predictions',
          'Monitor Drift',
        ],
      _ => [
          'Frame Problem',
          'Prepare Features',
          'Apply $shortTitle',
          'Evaluate Results',
        ],
    };
  }

  static bool _listsEqual(List<String> a, List<String> b) {
    if (a.length != b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] != b[i]) return false;
    }
    return true;
  }

  /// Trims text cleanly at sentence boundaries to at most [maxSentences]
  /// (typically 1-2 short, scannable plain-English sentences).
  static String _punchySentences(
    String text, {
    int maxSentences = 2,
    int maxChars = 155,
  }) {
    final cleaned = text.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (cleaned.isEmpty) return '';
    final sentences = cleaned.split(RegExp(r'(?<=[.!?])\s+'));
    final buffer = StringBuffer();
    var count = 0;
    for (final s in sentences) {
      if (count >= maxSentences) break;
      final candidate = buffer.isEmpty ? s : '${buffer.toString()} $s';
      if (candidate.length > maxChars && count > 0) break;
      if (buffer.isNotEmpty) buffer.write(' ');
      buffer.write(s);
      count++;
    }
    return _shorten(buffer.toString(), maxChars);
  }

  /// Returns a crisp single-line takeaway (1 sentence, <= [maxChars]) ideal for
  /// bottom feedback drawers and hints.
  static String _oneLineTakeaway(String text, {int maxChars = 130}) {
    return _punchySentences(text, maxSentences: 1, maxChars: maxChars);
  }

  static String _shorten(String text, int maxLen) {
    final cleaned = text.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (cleaned.length <= maxLen) return cleaned;
    final cut = cleaned.substring(0, maxLen).trimRight();
    final lastSpace = cut.lastIndexOf(' ');
    final safe = lastSpace > maxLen * 0.65 ? cut.substring(0, lastSpace) : cut;
    return '$safe...';
  }
}
