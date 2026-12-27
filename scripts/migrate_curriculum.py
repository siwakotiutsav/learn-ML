#!/usr/bin/env python3
"""
Strict Progressive Curriculum Builder for Machine Learning by Utsav.

Migrates all 169 curriculum lessons from git history (`7bfbd08`) plus the flagship
`attention-mechanism` lesson (170 lessons total) into a strictly progressive 5-stage
learning path with:
  - Explicit `stageNumber` (1..5), `stageTitle`, and `orderIndex` (1..170)
  - Verified acyclic `prerequisites` DAG (every prerequisite has strictly smaller orderIndex)
  - Distractor-matched misconception explanations + `errorTag` + `difficulty` for the
    Recurrent Adaptive Learning Engine
  - Zero code editors, zero syntax trivia, zero third-party brand mentions

Outputs:
  - public/data/curriculum.json
  - public/data/lessons/<id>.json
  - public/media-manifest.json
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DATA = ROOT / "public" / "data"
OUT_LESSONS = OUT_DATA / "lessons"
SOURCE_COMMIT = "7bfbd08"

FORBIDDEN_REPLACEMENTS = [
    (re.compile(r"\bGeeksforGeeks\b", re.I), "Machine Learning by Utsav"),
    (re.compile(r"\bGfG\b", re.I), "ML Studio"),
    (re.compile(r"\bDuolingo\b", re.I), "interactive practice"),
    (re.compile(r"\b3Blue1Brown\b", re.I), "geometric intuition"),
    (re.compile(r"\bNotebookLM\b", re.I), "audio overview"),
    (re.compile(r"\bLearn\s*ML\b", re.I), "Machine Learning by Utsav"),
    (re.compile(r"\bML\s*Mastery\b", re.I), "Machine Learning by Utsav"),
    (re.compile(r"\bmascot\b", re.I), "visual guide"),
    (re.compile(r"\bcrawled\b", re.I), "curated"),
]

TITLE_CLEANUPS = [
    (re.compile(r"\s*-\s*Python$", re.I), ""),
    (re.compile(r"\s+in\s+Python$", re.I), ""),
    (re.compile(r"\s+using\s+scikit-learn$", re.I), ""),
    (re.compile(r"\s+in\s+Scikit\s*Learn$", re.I), ""),
    (re.compile(r"\s+in\s+Sklearn$", re.I), ""),
    (re.compile(r"^Python\s*-\s*", re.I), ""),
    (re.compile(r"^Implementing\s+the\s+", re.I), "Intuition Behind the "),
    (re.compile(r"^Implementing\s+", re.I), "How "),
    (re.compile(r"^How\s+to\s+plot\s+", re.I), "Interpreting the "),
]

STAGES = {
    1: ("foundations", "Stage 1 — Foundations", "Data intuition, vectors, probability, statistics, feature preparation, and exploratory geometry."),
    2: ("core-optimization", "Stage 2 — Core Optimization & Learning", "Slopes, gradient descent, loss landscapes, generalization, bias-variance tradeoff, regularization, and evaluation."),
    3: ("classical-models", "Stage 3 — Classical Models", "Regression, classification, trees, SVMs, ensembles, clustering, dimensionality reduction, and time series."),
    4: ("neural-representations", "Stage 4 — Neural Networks & Representations", "Neural activations, probability outputs, semi-supervised learning, and self-supervised representations."),
    5: ("modern-ai-systems", "Stage 5 — Modern AI, Reinforcement Learning & Systems", "Attention mechanism, Markov decision processes, Q-learning, policy gradients, and production ML systems."),
}

# Explicit pedagogical progression rules: (stageNumber, subRank, keywords_or_slugs, prereq_anchors)
# Ordered strictly from first principles to advanced topics — ZERO alphabetical randomness!
PROGRESSION_RULES: list[tuple[int, int, tuple[str, ...], list[str]]] = [
    # STAGE 1: FOUNDATIONS
    (1, 10, ("introduction-to-machine-learning", "introduction", "ai-vs-ml-vs-deep-learning", "machine-learning-workflow"), []),
    (1, 20, ("python-introduction", "python-variables", "python-data-types", "python-operators", "conditional-statements-in-python", "loops-in-python", "python-functions", "python-lists", "python-dictionary"), ["introduction-to-machine-learning"]),
    (1, 30, ("numpy", "numpy-for-ml", "pandas", "pandas-for-ml", "matplotlib", "matplotlib-for-ml", "seaborn", "seaborn-for-ml", "scikit-learn-for-ml"), ["machine-learning-workflow"]),
    (1, 40, ("vectors", "dot-product", "matrices", "linear-equations"), ["introduction-to-machine-learning"]),
    (1, 50, ("basic-probability", "conditional-probability", "bayes-theorem", "probability-distributions"), ["introduction-to-machine-learning"]),
    (1, 60, ("descriptive-statistics", "descriptive-inferential-statistics", "skewness-and-kurtosis", "pearson-spearman-correlation"), ["basic-probability"]),
    (1, 70, ("data-preparation-introduction", "data-cleaning", "handling-missing-values", "what-are-outliers-in-data", "outliers", "handling-outliers", "interquartile-range-to-detect-outliers-in-data", "z-score-for-outlier-detection-python"), ["descriptive-statistics"]),
    (1, 80, ("feature-scaling", "feature-engineering", "feature-selection", "feature-selection-using-filter-methods", "variance-threshold", "feature-extraction", "handling-imbalanced-data"), ["data-cleaning"]),
    (1, 90, ("eda-introduction", "univariate-bivariate-multivariate-analysis", "data-visualization", "correlation-analysis", "advance-eda", "advanced-eda"), ["descriptive-statistics", "data-cleaning"]),

    # STAGE 2: CORE OPTIMIZATION & LEARNING
    (2, 10, ("differentiation",), ["vectors", "linear-equations"]),
    (2, 15, ("gradient-descent",), ["differentiation", "dot-product"]),
    (2, 20, ("splitting-data-train-val-test", "cross-validation", "k-fold-cross-validation-in-machine-learning"), ["feature-scaling", "machine-learning-workflow"]),
    (2, 30, ("overfitting-underfitting", "bias-variance-tradeoff", "bias-variance-trade-off-machine-learning"), ["gradient-descent", "splitting-data-train-val-test"]),
    (2, 40, ("regularization-l1-l2-elasticnet", "ridge-regression", "what-is-lasso-regression"), ["bias-variance-tradeoff", "gradient-descent"]),
    (2, 50, ("regression-metrics-mae-mse-rmse-r", "confusion-matrix", "precision-and-recall-in-machine-learning", "precision-recall-f1-score", "precision-recall-curve-ml", "auc-roc-curve", "how-to-plot-roc-curve-in-python"), ["splitting-data-train-val-test", "basic-probability"]),
    (2, 60, ("hyperparameter-tuning", "performing-feature-selection-with-gridsearchcv-in-sklearn", "model-selection", "how-to-optimize-logistic-regression-performance"), ["cross-validation", "bias-variance-tradeoff"]),

    # STAGE 3: CLASSICAL MODELS
    (3, 10, ("classification-regression-overview", "regression-in-machine-learning", "univariate-linear-regression-in-python", "linear-regression", "multiple-linear-regression", "multivariate-regression", "multicollinearity-in-regression-analysis", "detecting-multicollinearity-with-vif-python"), ["gradient-descent", "linear-equations", "regression-metrics-mae-mse-rmse-r"]),
    (3, 20, ("getting-started-with-classification", "logistic-regression", "cost-function-in-logistic-regression", "multiclass-classification-using-scikit-learn"), ["linear-regression", "basic-probability", "confusion-matrix"]),
    (3, 30, ("k-nearest-neighbor-knn-algorithm", "k-nn-decision-boundaries", "na-ve-bayes-classifier", "gaussian-naive-bayes", "multinomial-naive-bayes", "bernoulli-na-ve-bayes"), ["feature-scaling", "bayes-theorem", "getting-started-with-classification"]),
    (3, 40, ("decision-tree-in-machine-learning", "decision-tree-implementation"), ["getting-started-with-classification", "bias-variance-tradeoff"]),
    (3, 50, ("linear-support-vector-machine-svm", "hinge-loss-relationship-with-support-vector-machines", "major-kernel-functions-in-support-vector-machine-svm", "classifying-data-using-support-vector-machines-svms-in-python"), ["dot-product", "logistic-regression", "regularization-l1-l2-elasticnet"]),
    (3, 60, ("ensemble-learning-overview", "bagging-and-boosting", "bagging-classifier", "random-forest-algorithm-in-machine-learning", "random-forest-regression", "oob-errors-for-random-forests-in-scikit-learn", "adaboost", "implementing-the-adaboost-algorithm-from-scratch", "gradient-boosting-in-ml", "xgboost"), ["decision-tree-in-machine-learning", "bias-variance-tradeoff"]),
    (3, 70, ("unsupervised-learning", "clustering-in-machine-learning", "k-means-clustering-introduction", "elbow-method", "k-means", "hierarchical-agglomerative-clustering", "agglomerative-clustering", "difference-between-agglomerative-clustering-and-divisive-clustering", "dbscan-clustering", "optics-clustering", "gaussian-mixture-models-gmm", "expectation-maximization-em", "kernel-density-estimation", "anomaly-detection", "apriori-algorithm", "implementing-apriori-algorithm-in-python", "fp-growth-algorithm"), ["feature-scaling", "probability-distributions"]),
    (3, 80, ("covariance-matrix", "principal-component-analysis-pca", "non-negative-matrix-factorization-nmf", "independent-component-analysis-ica", "isomap", "t-sne"), ["vectors", "matrices", "unsupervised-learning"]),
    (3, 90, ("time-series-analysis-and-forecasting", "stationarity-in-time-series", "seasonality-in-time-series", "exponential-smoothing", "arima", "sarima"), ["linear-regression", "correlation-analysis"]),

    # STAGE 4: NEURAL NETWORKS & REPRESENTATION LEARNING
    (4, 10, ("softmax-activation-function-in-neural-networks",), ["logistic-regression", "gradient-descent"]),
    (4, 20, ("semi-supervised-learning-classification", "self-training"), ["logistic-regression", "unsupervised-learning"]),
    (4, 30, ("self-supervised-learning",), ["semi-supervised-learning-classification", "principal-component-analysis-pca"]),

    # STAGE 5: MODERN AI, REINFORCEMENT LEARNING & PRODUCTION SYSTEMS
    (5, 10, ("attention-mechanism",), ["dot-product", "softmax-activation-function-in-neural-networks", "self-supervised-learning"]),
    (5, 20, ("reinforcement-learning", "markov-decision-processes-mdps", "bellman-equation-2", "value-iteration"), ["basic-probability", "gradient-descent"]),
    (5, 30, ("q-learning-in-reinforcement-learning", "sarsa", "deep-q-learning-in-reinforcement-learning", "reinforce-algorithm", "reinforce-policy-gradient", "actor-critic-algorithm-in-reinforcement-learning", "asynchronous-advantage-actor-critic-a3c"), ["markov-decision-processes-mdps", "bellman-equation-2"]),
    (5, 40, ("ml-model-deployment", "machine-learning-deployment", "mlops-foundations", "flask-ml-serving", "fastapi-ml-serving", "streamlit-for-ml", "gradio-for-ml", "python-create-uis-for-prototyping-machine-learning-model-with-gradio", "deploy-your-machine-learning-model-on-render", "ci-cd-in-mlops", "end-to-end-mlops-pipeline"), ["model-selection", "machine-learning-workflow"]),
    (5, 50, ("machine-learning-projects", "ml-interview-questions-answers", "ml-coding-interview-questions"), ["end-to-end-mlops-pipeline", "bias-variance-tradeoff"]),
]


def classify_progression(slug: str, module_number: int) -> tuple[int, int, int, list[str]]:
    """Returns (stageNumber, subRank, fineIndex, prerequisiteIds) deterministically."""
    for stage_num, sub_rank, slug_list, prereqs in PROGRESSION_RULES:
        if slug in slug_list:
            return (stage_num, sub_rank, slug_list.index(slug), list(prereqs))

    # Fallback deterministic mapping by original module if any slug wasn't explicitly listed
    fallback_stage = {
        1: (1, 15, ["introduction-to-machine-learning"]),
        2: (1, 35, ["machine-learning-workflow"]),
        3: (1, 55, ["vectors"]),
        4: (1, 85, ["data-cleaning"]),
        5: (1, 95, ["descriptive-statistics"]),
        6: (3, 45, ["gradient-descent"]),
        7: (2, 55, ["bias-variance-tradeoff"]),
        8: (3, 75, ["unsupervised-learning"]),
        9: (5, 25, ["markov-decision-processes-mdps"]),
        10: (4, 25, ["unsupervised-learning"]),
        11: (3, 95, ["linear-regression"]),
        12: (5, 45, ["model-selection"]),
        13: (5, 55, ["model-selection"]),
    }
    st, sr, pr = fallback_stage.get(module_number, (3, 50, ["introduction-to-machine-learning"]))
    return (st, sr, 99, list(pr))


def clean_text(text: str) -> str:
    s = re.sub(r"\s+", " ", (text or "")).strip()
    for pat, repl in FORBIDDEN_REPLACEMENTS:
        s = pat.sub(repl, s)
    s = s.replace("`", "")
    return s


def clean_title(title: str) -> str:
    t = clean_text(title)
    for pat, repl in TITLE_CLEANUPS:
        t = pat.sub(repl, t).strip()
    return t


def clean_latex(latex: str | None) -> str | None:
    if not latex:
        return None
    s = latex.strip()
    if not s:
        return None
    s = re.sub(r"\\text\{([^}]*)\}", lambda m: "\\text{" + m.group(1).replace("&", "and") + "}", s)
    return s


def pick_sandbox_kind(slug: str, module_id: str, title: str) -> str:
    s = f"{slug} {title}".lower()
    if slug == "gradient-descent" or "gradient" in s or "differentiation" in s:
        return "gradient-descent"
    if "bias-variance" in s or "overfitting" in s or "regularization" in s or "ridge" in s or "lasso" in s:
        return "bias-variance"
    if "attention" in s or "transformer" in s or "self-supervised" in s:
        return "attention-spotlight"
    if any(k in s for k in ("bayes", "probability", "distribution", "skewness", "kurtosis", "statistics", "correlation", "density")):
        return "probability-bayes"
    if any(k in s for k in ("vector", "matric", "dot-product", "linear-equation", "pca", "principal-component", "ica", "nmf", "isomap", "t-sne", "covariance", "feature-extraction")):
        return "linear-geometry"
    if any(k in s for k in ("cluster", "k-means", "kmeans", "dbscan", "optics", "hierarchical", "agglomerative", "gmm", "gaussian-mixture", "expectation-maximization", "elbow", "anomaly", "apriori", "fp-growth")):
        return "clustering-centroids"
    if any(k in s for k in ("roc", "auc", "confusion", "precision", "recall", "f1", "cross-validation", "k-fold", "hyperparameter", "model-selection", "oob", "regression-metrics")):
        return "evaluation-roc"
    if module_id == "reinforcement-learning" or any(k in s for k in ("bellman", "mdp", "q-learning", "sarsa", "reinforce", "actor-critic", "a3c", "value-iteration")):
        return "rl-policy"
    if module_id == "time-series-and-forecasting" or any(k in s for k in ("arima", "sarima", "seasonality", "stationarity", "exponential-smoothing", "time-series")):
        return "time-series"
    if module_id in ("data-preparation", "exploratory-data-analysis") or any(k in s for k in ("scaling", "outlier", "missing", "imbalanced", "splitting", "cleaning", "iqr", "z-score", "variance-threshold", "feature-selection", "feature-engineering", "eda")):
        return "data-scaling"
    if module_id == "supervised-learning" or any(k in s for k in ("svm", "support-vector", "decision-tree", "random-forest", "knn", "k-nearest", "logistic", "linear-regression", "regression", "classification", "adaboost", "boosting", "bagging", "xgboost", "ensemble", "softmax", "hinge")):
        return "decision-boundary"
    return "ml-systems"


SANDBOX_META: dict[str, dict[str, str]] = {
    "gradient-descent": {
        "analogy": "The Foggy Valley",
        "title": "Loss Landscape & Step Size Sandbox",
        "objective": "Drag the marble along the loss curve or tune learning rate η to see smooth convergence versus slope overshooting.",
        "hint": "Drag the marble horizontally and adjust η.",
        "insight": "Update distance equals step size multiplied by local slope; near a minimum, flattening slopes act as a natural brake.",
        "diagram": "valley-slope",
    },
    "bias-variance": {
        "analogy": "The Archery Target",
        "title": "Model Flexibility & Noise Sandbox",
        "objective": "Slide model complexity from rigid line to high-degree curve and vary measurement noise to watch bias and variance trade off.",
        "hint": "Adjust complexity degree and noise σ.",
        "insight": "Too rigid misses the true pattern (high bias); too flexible memorizes random static (high variance).",
        "diagram": "u-curve-complexity",
    },
    "attention-spotlight": {
        "analogy": "The Dynamic Spotlight",
        "title": "Query–Key Spotlight & Weight Matrix",
        "objective": "Tap tokens to redirect the Query spotlight and adjust Softmax temperature τ to sharpen or diffuse contextual focus.",
        "hint": "Tap words in the top row and slide temperature τ.",
        "insight": "Attention dynamically shifts weights across the entire sequence based on Query–Key geometric alignment.",
        "diagram": "spotlight-qkv",
    },
    "probability-bayes": {
        "analogy": "Shifting Belief Curves",
        "title": "Prior, Evidence & Posterior Sandbox",
        "objective": "Adjust prior belief and evidence strength to watch the probability distribution shift smoothly into an updated posterior.",
        "hint": "Slide prior belief and observation strength.",
        "insight": "New evidence continuously pulls prior belief toward the likelihood; strong data overcomes weak priors.",
        "diagram": "archery-quadrant",
    },
    "linear-geometry": {
        "analogy": "Stretching Space",
        "title": "Vector Alignment & Projection Sandbox",
        "objective": "Rotate the input vector angle and scale principal stretch to see dot-product alignment and low-dimensional projection respond live.",
        "hint": "Slide vector angle θ and axis scale.",
        "insight": "Dot products measure directional agreement; projections preserve maximum variance along principal axes.",
        "diagram": "valley-slope",
    },
    "data-scaling": {
        "analogy": "Balancing the Scales",
        "title": "Feature Scaling & Outlier Leverage Lab",
        "objective": "Adjust outlier pull and toggle robust scaling to observe how raw scale mismatches distort geometry until features share a common unit.",
        "hint": "Drag outlier distance and toggle robust scaling.",
        "insight": "Without consistent scaling and outlier control, large-scale features dominate distance and slope calculations.",
        "diagram": "step-size-bounce",
    },
    "decision-boundary": {
        "analogy": "Carving the Margin",
        "title": "Decision Boundary & Curvature Sandbox",
        "objective": "Tune boundary flexibility and margin width to see how classifiers separate overlapping regions without chasing stray points.",
        "hint": "Slide boundary curvature and margin strictness.",
        "insight": "Wider margins generalize cleanly on unseen points, while overly twisted boundaries memorize isolated noise.",
        "diagram": "u-curve-complexity",
    },
    "evaluation-roc": {
        "analogy": "The Decision Gate",
        "title": "Classification Threshold & ROC Tradeoff Lab",
        "objective": "Move the decision threshold gate across overlapping class distributions and watch precision, recall, and ROC position respond instantly.",
        "hint": "Slide the decision threshold left or right.",
        "insight": "Lowering the gate catches more positives (higher recall) at the cost of extra false alarms (lower precision).",
        "diagram": "softmax-temperature",
    },
    "clustering-centroids": {
        "analogy": "Gravitational Centers",
        "title": "Cluster Cohesion & Radius Sandbox",
        "objective": "Adjust cluster count K and dispersion to observe how unlabeled points self-organize into cohesive geometric groups.",
        "hint": "Tune number of groups K and spread.",
        "insight": "Unsupervised grouping discovers hidden geometric structure by balancing tight internal cohesion with clear separation.",
        "diagram": "archery-quadrant",
    },
    "rl-policy": {
        "analogy": "Navigating for Long-Term Reward",
        "title": "Discount Horizon & Value Grid Lab",
        "objective": "Adjust discount factor γ (patience) to see how an agent values distant goals versus immediate rewards across a gridworld.",
        "hint": "Slide patience γ to see value propagation.",
        "insight": "Low γ creates short-sighted greed; high γ propagates distant goal rewards backward across every state.",
        "diagram": "step-size-bounce",
    },
    "time-series": {
        "analogy": "Separating Tide from Ripples",
        "title": "Trend, Seasonality & Smoothing Lab",
        "objective": "Adjust seasonal amplitude and smoothing factor to separate long-term drift and repeating cycles from short-term random noise.",
        "hint": "Slide seasonality strength and smoothing factor.",
        "insight": "Forecasting works by decomposing a timeline into steady trend, repeating seasonal rhythm, and stationary residuals.",
        "diagram": "valley-slope",
    },
    "ml-systems": {
        "analogy": "The Living Pipeline",
        "title": "Data Drift & System Stability Lab",
        "objective": "Increase real-world distribution drift and adjust retraining cadence to see how model accuracy decays until refreshed.",
        "hint": "Slide distribution shift and refresh rate.",
        "insight": "Real-world models are living systems: shifting inputs quietly erode accuracy unless drift is continuously monitored.",
        "diagram": "softmax-temperature",
    },
}


def pick_highlights(text: str, title: str) -> list[str]:
    candidates: list[str] = []
    lower_t = text.lower()
    for kw in (
        "gradient", "slope", "variance", "bias", "noise", "boundary", "margin",
        "probability", "posterior", "prior", "vector", "matrix", "cluster",
        "centroid", "reward", "policy", "threshold", "precision", "recall",
        "seasonality", "trend", "drift", "generalize", "feature", "scaling",
        "outlier", "regularization", "attention", "weight", "distribution",
        "minimum", "overfitting", "underfitting", "projection", "alignment",
    ):
        if kw in lower_t and kw not in [c.lower() for c in candidates]:
            candidates.append(kw)
        if len(candidates) >= 3:
            break
    if len(candidates) < 2:
        for w in title.split():
            w_clean = w.strip(".,;:!?()\"'")
            if len(w_clean) >= 4 and w_clean.lower() in lower_t and w_clean.lower() not in [c.lower() for c in candidates]:
                candidates.append(w_clean)
    return candidates[:3]


def first_sentences(text: str, max_sentences: int = 2, max_chars: int = 230) -> str:
    cleaned = clean_text(text)
    if not cleaned:
        return ""
    parts = re.split(r"(?<=[.!?])\s+", cleaned)
    out = ""
    count = 0
    for p in parts:
        if count >= max_sentences:
            break
        cand = p if not out else f"{out} {p}"
        if len(cand) > max_chars and count > 0:
            break
        out = cand
        count += 1
    if len(out) > max_chars:
        cut = out[:max_chars].rsplit(" ", 1)[0].rstrip(".,;:")
        out = f"{cut}."
    if out and out[-1] not in ".!?":
        out += "."
    return out


def build_migrated_lesson(raw: dict) -> dict:
    slug = raw["slug"]
    title = clean_title(raw["title"])
    subtitle = first_sentences(raw.get("subtitle") or raw["coreIntuition"]["summary"], 1, 140)
    module_num = int(raw["moduleNumber"])
    module_id = raw["moduleId"]
    module_title = clean_text(raw["moduleTitle"])

    sandbox_kind = pick_sandbox_kind(slug, module_id, title)
    meta = SANDBOX_META[sandbox_kind]

    ci = raw.get("coreIntuition", {})
    mf = raw.get("mathematicalFoundation", {})
    pg = raw.get("practicalGuide", {})
    formulas = mf.get("formulas") or []

    primary_formula = formulas[0] if formulas else {
        "label": f"{title} Relation",
        "latex": r"\hat{y} = f_\theta(\mathbf{x})",
        "explanation": f"Maps input geometry into predictions for {title}.",
    }
    second_formula = formulas[1] if len(formulas) > 1 else None

    summary_cue = first_sentences(ci.get("summary") or f"{title} builds a geometric way to learn patterns from data.", 2, 225)
    analogy_cue = first_sentences(ci.get("mentalModel") or f"Think of {title} through {meta['analogy'].lower()}: small shifts in inputs produce predictable geometric responses.", 2, 225)
    motivation_cue = first_sentences(ci.get("realWorldMotivation") or f"Practitioners rely on {title} whenever clear structure must be extracted reliably from noisy real-world observations.", 2, 225)
    key_points = [first_sentences(k, 1, 130) for k in (ci.get("keyPoints") or []) if k.strip()]
    mechanics_text = (
        f"{first_sentences(primary_formula.get('explanation', ''), 1, 145)} "
        + (key_points[0] if key_points else first_sentences(mf.get("derivation", ""), 1, 135))
    ).strip()
    mechanics_cue = first_sentences(mechanics_text, 2, 235)

    when_use = [first_sentences(w, 1, 115) for w in (pg.get("whenToUse") or []) if w.strip()]
    pitfalls = [first_sentences(p, 1, 115) for p in (pg.get("commonPitfalls") or []) if p.strip()]
    takeaway_cue = first_sentences(
        (f"Use {title} when {when_use[0][0].lower() + when_use[0][1:]}" if when_use else f"{title} shines when its core assumptions match the shape of your data.")
        + (" Watch out for one classic pitfall: " + pitfalls[0] if pitfalls else ""),
        2, 235,
    )

    segment_labels = ["Big Picture", "Physical Analogy", "Why It Matters", "Core Mechanics", "Key Pitfall"]
    raw_cues = [
        (summary_cue, 0, None),
        (analogy_cue, 1, clean_latex(primary_formula.get("latex"))),
        (motivation_cue, 2, None),
        (mechanics_cue, 3, clean_latex((second_formula or primary_formula).get("latex"))),
        (takeaway_cue, 3, None),
    ]

    captions = []
    t = 0
    for idx, (txt, phase, eq) in enumerate(raw_cues):
        word_count = max(14, len(txt.split()))
        dur = max(11, min(18, round(word_count / 2.4)))
        cue = {
            "id": f"{slug}-c{idx + 1}",
            "label": segment_labels[idx],
            "startTime": t,
            "endTime": t + dur,
            "text": txt,
            "highlights": pick_highlights(txt, title),
            "visualPhase": phase,
        }
        if eq:
            cue["equationLatex"] = eq
        captions.append(cue)
        t += dur

    flashcards = []
    for idx, fc in enumerate((raw.get("flashcards") or [])[:3]):
        front = clean_text(fc.get("front", ""))
        back = clean_text(fc.get("back", ""))
        if not front or not back or "import " in back or "def " in back:
            continue
        flashcards.append({
            "id": f"{slug}-fc-{idx + 1}",
            "lessonId": slug,
            "frontQuestion": front,
            "promptHint": f"Picture {meta['analogy'].lower()} as you reason through {title}.",
            "backTakeaway": first_sentences(back, 2, 220),
            "analogyCue": first_sentences(analogy_cue, 1, 120),
            "equationLatex": clean_latex(fc.get("latex")) or clean_latex(primary_formula.get("latex")),
            "diagramType": meta["diagram"],
        })

    if len(flashcards) < 2:
        flashcards.append({
            "id": f"{slug}-fc-core",
            "lessonId": slug,
            "frontQuestion": f"What is the core geometric intuition behind {title}?",
            "promptHint": f"Recall the {meta['analogy'].lower()} mental model.",
            "backTakeaway": first_sentences(summary_cue, 2, 210),
            "analogyCue": first_sentences(analogy_cue, 1, 120),
            "equationLatex": clean_latex(primary_formula.get("latex")),
            "diagramType": meta["diagram"],
        })
    if len(flashcards) < 2:
        flashcards.append({
            "id": f"{slug}-fc-pitfall",
            "lessonId": slug,
            "frontQuestion": f"When should you rely on {title}, and what key trap should you watch for?",
            "promptHint": "Think about assumptions and real-world data shape.",
            "backTakeaway": first_sentences(takeaway_cue, 2, 210),
            "analogyCue": first_sentences(motivation_cue, 1, 120),
            "diagramType": meta["diagram"],
        })

    diff_levels = ["foundational", "intermediate", "advanced"]
    quiz = []
    for idx, q in enumerate(raw.get("quiz") or []):
        if q.get("codeSnippet"):
            continue
        q_text = clean_text(q.get("question", ""))
        opts = [clean_text(o) for o in (q.get("options") or [])]
        if not q_text or len(opts) < 2:
            continue
        if any(tok in q_text.lower() for tok in ("predict the output", "syntax", "what does this python", "which line of code")):
            continue
        replay_cue = captions[min(len(captions) - 1, idx + 1)]
        raw_wrong = q.get("wrongOptionExplanations") or {}
        wrong_map = {str(k): first_sentences(str(v), 1, 150) for k, v in raw_wrong.items()}
        quiz.append({
            "id": f"{slug}-q-{len(quiz) + 1}",
            "lessonId": slug,
            "difficulty": diff_levels[min(2, len(quiz))],
            "errorTag": f"{sandbox_kind}-intuition",
            "scenario": f"In a real {module_title.lower()} setting involving {title}, consider how the geometry behaves.",
            "question": q_text,
            "options": opts,
            "correctIndex": int(q.get("correctIndex", 0)),
            "explanation": first_sentences(q.get("explanation", ""), 2, 220),
            "wrongOptionExplanations": wrong_map,
            "equationLatex": clean_latex(q.get("latex")),
            "replayStart": replay_cue["startTime"],
            "replayEnd": replay_cue["endTime"],
            "replayLabel": f"{replay_cue['label']} ({replay_cue['startTime']//60}:{replay_cue['startTime']%60:02d} – {replay_cue['endTime']//60}:{replay_cue['endTime']%60:02d})",
        })
        if len(quiz) >= 3:
            break

    if len(quiz) < 2:
        replay_c = captions[1]
        quiz.append({
            "id": f"{slug}-q-intuition",
            "lessonId": slug,
            "difficulty": "foundational",
            "errorTag": f"{sandbox_kind}-core",
            "scenario": f"You are explaining {title} using only physical intuition and geometry.",
            "question": f"Which description accurately captures the purpose of {title}?",
            "options": [
                first_sentences(summary_cue, 1, 130),
                "Memorizing every raw observation with zero generalization to unseen inputs.",
                "Discarding feature relationships and replacing predictions with fixed constants.",
                "Increasing random noise until signal structure disappears.",
            ],
            "correctIndex": 0,
            "explanation": first_sentences(summary_cue, 2, 200),
            "wrongOptionExplanations": {
                "1": "Memorizing raw observations is overfitting—it fails on unseen data.",
                "2": "Ignoring feature relationships leaves the model blind to real geometric patterns.",
                "3": "Adding noise destroys signal rather than revealing underlying structure.",
            },
            "replayStart": replay_c["startTime"],
            "replayEnd": replay_c["endTime"],
            "replayLabel": f"Physical Analogy ({replay_c['startTime']//60}:{replay_c['startTime']%60:02d} – {replay_c['endTime']//60}:{replay_c['endTime']%60:02d})",
        })
    if len(quiz) < 2 and pitfalls:
        replay_c = captions[-1]
        quiz.append({
            "id": f"{slug}-q-pitfall",
            "lessonId": slug,
            "difficulty": "intermediate",
            "errorTag": f"{sandbox_kind}-pitfall",
            "scenario": f"While applying {title} on noisy real-world measurements, performance unexpectedly degrades.",
            "question": f"Which classic pitfall is most likely undermining {title}?",
            "options": [
                pitfalls[0],
                "Validating carefully on an untouched held-out split.",
                "Inspecting the underlying geometry before choosing parameters.",
                "Aligning model assumptions with domain structure.",
            ],
            "correctIndex": 0,
            "explanation": f"Watch for this trap in {title}: {pitfalls[0]}",
            "wrongOptionExplanations": {
                "1": "Validating on a held-out split is a core best practice, not a pitfall.",
                "2": "Understanding geometry beforehand prevents unstable choices.",
                "3": "Matching assumptions to domain structure strengthens generalization.",
            },
            "replayStart": replay_c["startTime"],
            "replayEnd": replay_c["endTime"],
            "replayLabel": f"Key Pitfall ({replay_c['startTime']//60}:{replay_c['startTime']%60:02d} – {replay_c['endTime']//60}:{replay_c['endTime']%60:02d})",
        })

    return {
        "id": slug,
        "moduleNumber": module_num,
        "moduleId": module_id,
        "moduleTitle": module_title,
        "title": title,
        "subtitle": subtitle,
        "domain": module_title,
        "analogyTitle": meta["analogy"],
        "analogySummary": first_sentences(analogy_cue, 1, 155),
        "durationSeconds": t,
        "sandboxKind": sandbox_kind,
        "videoUrl": f"videos/{slug}.mp4",
        "audioUrl": f"audio/{slug}.wav",
        "coreEquation": {
            "label": clean_text(primary_formula.get("label") or f"{title} Principle"),
            "latex": clean_latex(primary_formula.get("latex")) or r"\hat{y} = f_\theta(\mathbf{x})",
            "caption": first_sentences(primary_formula.get("explanation") or subtitle, 1, 130),
        },
        "captions": captions,
        "sandbox": {
            "title": f"{title} — {meta['title']}",
            "objective": meta["objective"],
            "interactionHint": meta["hint"],
            "keyInsight": meta["insight"],
        },
        "flashcards": flashcards,
        "quiz": quiz,
    }


def flagship_overrides() -> dict[str, dict]:
    return {
        "gradient-descent": {
            "id": "gradient-descent",
            "moduleNumber": 3,
            "moduleId": "mathematics-for-ml",
            "moduleTitle": "Mathematics for ML",
            "title": "Gradient Descent",
            "subtitle": "Navigating a foggy loss valley using only the local slope beneath your feet.",
            "domain": "Core Optimization & Learning",
            "analogyTitle": "The Foggy Valley",
            "analogySummary": "Imagine standing blindfolded on a misty mountainside trying to reach the lowest basin by sensing steepness underfoot and stepping downhill.",
            "durationSeconds": 72,
            "sandboxKind": "gradient-descent",
            "videoUrl": "videos/gradient-descent.mp4",
            "audioUrl": "audio/gradient-descent.wav",
            "coreEquation": {
                "label": "The Downhill Step",
                "latex": r"\theta_{\text{next}} = \theta - \eta \nabla \mathcal{L}(\theta)",
                "caption": "Move opposite the local slope, scaled by your step size (learning rate).",
            },
            "captions": [
                {"id": "gd-c1", "label": "Foggy Valley", "startTime": 0, "endTime": 14, "text": "Imagine being dropped onto a misty mountain valley at night. You cannot see the whole terrain, yet your goal is to reach the lowest point on the valley floor.", "highlights": ["misty mountain valley", "lowest point"], "visualPhase": 0},
                {"id": "gd-c2", "label": "Loss Landscape", "startTime": 14, "endTime": 29, "text": "In machine learning, altitude is error—called the loss landscape—and your position along the ground represents the model parameters. Lower ground means sharper predictions.", "highlights": ["loss landscape", "model parameters", "Lower ground"], "visualPhase": 1, "equationLatex": r"\mathcal{L}(\theta) \;\longrightarrow\; \text{altitude of error}"},
                {"id": "gd-c3", "label": "Gradient Slope", "startTime": 29, "endTime": 44, "text": "Even in thick fog, you can feel the slope beneath your boots. That slope is the gradient: it always points steeply uphill, so we deliberately step in the opposite direction.", "highlights": ["slope", "gradient", "opposite direction"], "visualPhase": 2, "equationLatex": r"-\nabla \mathcal{L}(\theta)"},
                {"id": "gd-c4", "label": "Learning Rate", "startTime": 44, "endTime": 59, "text": "How bold should each stride be? That is the learning rate. Tiny steps crawl painfully slowly, while giant leaps overshoot the canyon walls and bounce wildly out of control.", "highlights": ["learning rate", "Tiny steps", "overshoot"], "visualPhase": 3, "equationLatex": r"\theta_{\text{next}} = \theta - \eta \nabla \mathcal{L}(\theta)"},
                {"id": "gd-c5", "label": "Natural Braking", "startTime": 59, "endTime": 72, "text": "Notice the natural braking effect: as the marble nears the basin floor, the slope flattens toward zero, so your updates shrink smoothly until the marble settles at the minimum.", "highlights": ["natural braking effect", "slope flattens", "minimum"], "visualPhase": 3, "equationLatex": r"\nabla \mathcal{L}(\theta^*) = 0"},
            ],
            "sandbox": {
                "title": "Loss Landscape & Learning Rate Sandbox",
                "objective": "Drag the marble directly across the terrain or adjust learning rate η, then step or roll to see how step size separates smooth convergence from canyon overshooting.",
                "interactionHint": "Drag the marble horizontally on the curve, adjust η, and tap Step or Roll.",
                "keyInsight": "A balanced learning rate glides steadily into the basin; push η too high and each update overshoots higher up the opposite slope.",
            },
            "flashcards": [
                {"id": "gd-fc-1", "lessonId": "gradient-descent", "frontQuestion": "Why do we subtract the gradient instead of adding it?", "promptHint": "Think about which direction the slope vector naturally points on a hillside.", "backTakeaway": "The gradient always points in the direction of steepest ascent (uphill). Subtracting it walks directly downhill to reduce error.", "analogyCue": "If the ground rises to your right, stepping left lowers your elevation.", "equationLatex": r"\theta_{\text{next}} = \theta - \eta \nabla \mathcal{L}(\theta)", "diagramType": "valley-slope"},
                {"id": "gd-fc-2", "lessonId": "gradient-descent", "frontQuestion": "Why does a well-tuned gradient descent marble slow down automatically near the valley floor?", "promptHint": "Look at the two factors multiplied together in each parameter update.", "backTakeaway": "Even with a fixed learning rate η, the update multiplies η by the local slope. Near a minimum the curve flattens, so the gradient approaches zero and updates naturally brake.", "analogyCue": "A marble loses downhill acceleration as the bowl flattens beneath it.", "equationLatex": r"|\Delta \theta| = \eta \cdot |\nabla \mathcal{L}(\theta)| \to 0", "diagramType": "step-size-bounce"},
            ],
            "quiz": [
                {"id": "gd-q-1", "lessonId": "gradient-descent", "difficulty": "foundational", "errorTag": "learning-rate-overshoot", "scenario": "You start training a model and watch its error jump back and forth—first 4.2, then 9.8, then 27.5, climbing higher with every update.", "question": "What is physically happening on the loss landscape?", "options": ["The learning rate is too large, causing each stride to overshoot the opposite valley wall higher than where it started.", "The marble reached a flat global minimum and ran out of momentum.", "The gradient is pointing downhill instead of uphill, trapping the model in place.", "The valley is completely flat everywhere so every step moves zero distance."], "correctIndex": 0, "explanation": "When η exceeds the curvature limit of the valley, each downhill leap jumps past the bottom and lands higher up the opposite slope—creating diverging oscillations.", "wrongOptionExplanations": {"1": "At a flat minimum the loss stays steady near its lowest value rather than exploding upward.", "2": "The gradient points uphill; subtracting it moves downhill, not trapping the marble.", "3": "A flat zero-slope valley would keep error constant instead of climbing rapidly."}, "equationLatex": r"\eta > \frac{2}{L} \implies \text{overshoot and divergence}", "replayStart": 44, "replayEnd": 59, "replayLabel": "Learning Rate & Overshooting (0:44 – 0:59)"},
                {"id": "gd-q-2", "lessonId": "gradient-descent", "difficulty": "intermediate", "errorTag": "gradient-sign-direction", "scenario": "A marble sits on a steep left-hand slope where the curve falls downward as you move to the right (so the slope is negative).", "question": "Which way will the update rule move the marble?", "options": ["To the right (increasing θ), because subtracting a negative slope adds a positive step.", "To the left (decreasing θ), climbing back up the steep wall.", "It stays frozen until the slope becomes positive.", "It jumps to a random point to escape the negative slope."], "correctIndex": 0, "explanation": "Subtracting a negative derivative yields a positive shift, nudging θ rightward down the slope toward the basin.", "wrongOptionExplanations": {"1": "Moving left climbs back uphill—remember the minus sign flips a negative slope into a positive rightward step.", "2": "A non-zero negative slope immediately produces a positive downhill update.", "3": "Standard gradient descent follows the deterministic local slope rather than random jumps."}, "equationLatex": r"\nabla \mathcal{L} < 0 \implies -\eta \nabla \mathcal{L} > 0", "replayStart": 29, "replayEnd": 44, "replayLabel": "Gradient Slope & Direction (0:29 – 0:44)"},
                {"id": "gd-q-3", "lessonId": "gradient-descent", "difficulty": "advanced", "errorTag": "flat-plateau-crawl", "scenario": "Your loss drops cleanly at first, then creeps downward by a microscopic 0.0001 per step while still far from the true valley floor.", "question": "Which geometric combination best explains this sluggish crawl?", "options": ["Either the learning rate is far too tiny, or the marble entered a nearly flat plateau where the slope is close to zero.", "The learning rate is exploding past the canyon walls.", "The model is memorizing every training point with infinite curvature.", "The gradient has inverted sign at every alternating step."], "correctIndex": 0, "explanation": "Update distance equals learning rate times slope magnitude. If either η is microscopic or the landscape forms a flat plateau, progress crawls.", "wrongOptionExplanations": {"1": "Exploding learning rates cause huge oscillating spikes in loss, not tiny steady drops.", "2": "High curvature creates steep slopes and large updates rather than a microscopic crawl.", "3": "Alternating signs cause zig-zagging across a ravine rather than tiny monotone steps."}, "replayStart": 59, "replayEnd": 72, "replayLabel": "Natural Braking & Flat Slopes (0:59 – 1:12)"},
            ],
        },
        "bias-variance-tradeoff": {
            "id": "bias-variance-tradeoff",
            "moduleNumber": 7,
            "moduleId": "model-evaluation-and-optimization",
            "moduleTitle": "Model Evaluation & Optimization",
            "title": "Bias-Variance Tradeoff",
            "subtitle": "Balancing rigid oversimplification against jittery noise memorization.",
            "domain": "Core Optimization & Learning",
            "analogyTitle": "The Archery Target",
            "analogySummary": "Bias is how far your average arrow lands from the bullseye; variance is how widely your arrows scatter when conditions shift slightly.",
            "durationSeconds": 74,
            "sandboxKind": "bias-variance",
            "videoUrl": "videos/bias-variance-tradeoff.mp4",
            "audioUrl": "audio/bias-variance-tradeoff.wav",
            "coreEquation": {
                "label": "Expected Test Error Decomposition",
                "latex": r"\mathbb{E}[\text{Error}] = \text{Bias}^2 + \text{Variance} + \sigma_{\text{noise}}^2",
                "caption": "Total unseen error splits into systematic miss, sample sensitivity, and irreducible noise.",
            },
            "captions": [
                {"id": "bv-c1", "label": "Two Archers", "startTime": 0, "endTime": 15, "text": "Picture two archers aiming at a target bullseye. The first archer shoots a tight cluster of arrows—every shot lands in nearly the same spot, yet two feet left of center.", "highlights": ["tight cluster", "two feet left of center"], "visualPhase": 0},
                {"id": "bv-c2", "label": "High Bias", "startTime": 15, "endTime": 30, "text": "That systematic off-center miss is high bias. In curve fitting, a rigid straight line trying to trace a curved wave cannot bend enough, so it underfits reality.", "highlights": ["high bias", "rigid straight line", "underfits"], "visualPhase": 1, "equationLatex": r"\text{High Bias} \iff \text{Underfitting}"},
                {"id": "bv-c3", "label": "High Variance", "startTime": 30, "endTime": 46, "text": "Now imagine an unsteady archer whose shots average out near the bullseye, but scatter widely across the entire board with every tiny breeze. That scatter is high variance.", "highlights": ["scatter widely", "high variance"], "visualPhase": 2, "equationLatex": r"\text{High Variance} \iff \text{Overfitting}"},
                {"id": "bv-c4", "label": "Noise Memorization", "startTime": 46, "endTime": 61, "text": "When you raise polynomial flexibility too far, the curve bends frantically to pass through every noisy training dot—scoring near-zero training error while swinging wildly between points.", "highlights": ["polynomial flexibility", "noisy training dot", "swinging wildly"], "visualPhase": 3, "equationLatex": r"\text{Error} = \text{Bias}^2 + \text{Variance} + \sigma^2"},
                {"id": "bv-c5", "label": "U-Curve Sweet Spot", "startTime": 61, "endTime": 74, "text": "The sweet spot lives at the bottom of the U-shaped test error curve: flexible enough to capture the true smooth wave, yet restrained enough to ignore random measurement noise.", "highlights": ["sweet spot", "U-shaped test error curve", "true smooth wave"], "visualPhase": 3},
            ],
            "sandbox": {
                "title": "Polynomial Fit & Noisy Data Sandbox",
                "objective": "Slide polynomial degree from a rigid line (degree 1) to a high-flexibility curve (degree 9) and adjust noise σ to watch both the fitted curve and archery dispersion respond live.",
                "interactionHint": "Adjust Polynomial Degree and Measurement Noise to locate the sweet spot.",
                "keyInsight": "Degree 1 misses the wave (high bias). Degree 9 chases every noisy dot (high variance). Degree 3 balances both.",
            },
            "flashcards": [
                {"id": "bv-fc-1", "lessonId": "bias-variance-tradeoff", "frontQuestion": "What happens to bias vs. variance when model complexity explodes?", "promptHint": "Visualize a stiff rod turning into an infinitely bendable wire.", "backTakeaway": "Bias drops toward zero because the model can fit almost any shape, while variance surges because the curve contorts to memorize random noise.", "analogyCue": "Your arrows average near center, yet scatter widely whenever the data sample shifts.", "equationLatex": r"\text{Complexity} \uparrow \implies \text{Bias}^2 \downarrow,\; \text{Variance} \uparrow", "diagramType": "u-curve-complexity"},
                {"id": "bv-fc-2", "lessonId": "bias-variance-tradeoff", "frontQuestion": "Why can total test error never drop all the way to zero, even with an ideal model?", "promptHint": "Look at the third term in the error decomposition.", "backTakeaway": "Real-world measurements contain irreducible noise σ²—random variation not explained by any input feature. Even an oracle cannot predict pure random static.", "analogyCue": "Even a steady archer faces unpredictable gusts of wind after release.", "equationLatex": r"\text{Error}_{\min} = \sigma_{\text{noise}}^2 > 0", "diagramType": "archery-quadrant"},
            ],
            "quiz": [
                {"id": "bv-q-1", "lessonId": "bias-variance-tradeoff", "difficulty": "foundational", "errorTag": "variance-overfitting-confusion", "scenario": "A model achieves 99.8% accuracy on its training examples, yet drops to 61% on unseen cases—and retraining on a slightly different sample produces a very different boundary.", "question": "Which failure regime is dominating this model?", "options": ["High variance (overfitting): it memorized sample-specific noise instead of the underlying signal.", "High bias (underfitting): the model is too rigid to bend around the training points.", "Pure irreducible noise, meaning no model could beat 99.8% on training data.", "Zero bias and zero variance simultaneously."], "correctIndex": 0, "explanation": "Near-perfect training fit paired with poor unseen generalization and high sensitivity to resampling is the classic signature of high variance.", "wrongOptionExplanations": {"1": "High bias causes poor training accuracy too—99.8% training accuracy rules out underfitting.", "2": "Irreducible noise prevents reaching 99.8% cleanly without memorizing random fluctuations.", "3": "A 38-point drop from train to test shows massive variance, not zero error."}, "equationLatex": r"\text{Train Error} \ll \text{Test Error} \implies \text{High Variance}", "replayStart": 30, "replayEnd": 46, "replayLabel": "High Variance & Overfitting (0:30 – 0:46)"},
                {"id": "bv-q-2", "lessonId": "bias-variance-tradeoff", "difficulty": "intermediate", "errorTag": "bias-underfitting-diagnosis", "scenario": "You fit a straight flat plane to predict seasonal energy demand that smoothly rises and falls in a wave over the year. Both training and test error stay stubbornly high.", "question": "What is the geometric diagnosis?", "options": ["High bias (underfitting): a straight model lacks the curvature needed to trace a wave.", "High variance (overfitting): the line is wiggling too aggressively between months.", "Excessive training data causing the line to shatter.", "Over-regularization of a non-existent curvature parameter."], "correctIndex": 0, "explanation": "When both training error and test error remain high, the model family is systematically too rigid—high bias.", "wrongOptionExplanations": {"1": "A straight plane cannot wiggle; high variance would show tiny training error.", "2": "More data stabilizes a straight line rather than shattering it.", "3": "The model already has zero curvature—its rigidity is structural bias."}, "replayStart": 15, "replayEnd": 30, "replayLabel": "High Bias & Underfitting (0:15 – 0:30)"},
                {"id": "bv-q-3", "lessonId": "bias-variance-tradeoff", "difficulty": "advanced", "errorTag": "regularization-tradeoff", "scenario": "You add gentle regularization to a wildly oscillating degree-9 polynomial curve. Its training error ticks slightly up, while unseen test error drops sharply.", "question": "Why did trading a little extra bias improve real-world performance?", "options": ["Taming the wild wiggles reduced variance far more than the small increase in bias.", "Regularization eliminated all irreducible noise from the physical world.", "Higher training error always guarantees lower bias.", "Regularization increased polynomial degree to infinity."], "correctIndex": 0, "explanation": "Accepting a small amount of bias to restrain extreme variance moves the model back into the bottom of the U-shaped test error valley.", "wrongOptionExplanations": {"1": "No regularization can erase random real-world measurement noise σ².", "2": "Higher training error actually means slightly higher bias, which pays off only when variance drops more.", "3": "Regularization constrains effective complexity downward rather than increasing degree."}, "replayStart": 61, "replayEnd": 74, "replayLabel": "The U-Curve Sweet Spot (1:01 – 1:14)"},
            ],
        },
        "attention-mechanism": {
            "id": "attention-mechanism",
            "moduleNumber": 10,
            "moduleId": "semi-supervised-and-self-supervised-learning",
            "moduleTitle": "Modern AI & Representation Geometry",
            "title": "Attention Mechanism",
            "subtitle": "Dynamic context spotlights that align queries against keys across a sequence.",
            "domain": "Modern AI & Representation Geometry",
            "analogyTitle": "The Dynamic Spotlight",
            "analogySummary": "Every word aims a flashlight (Query) across the sequence for matching tags (Keys), then blends the information (Values) of the words it illuminates.",
            "durationSeconds": 76,
            "sandboxKind": "attention-spotlight",
            "videoUrl": "videos/attention-mechanism.mp4",
            "audioUrl": "audio/attention-mechanism.wav",
            "coreEquation": {
                "label": "Scaled Dot-Product Attention",
                "latex": r"\text{Attention}(Q, K, V) = \text{softmax}\!\left(\frac{Q K^\top}{\sqrt{d_k}}\right) V",
                "caption": "Measure alignment between Query and Keys, focus via Softmax, and blend Values.",
            },
            "captions": [
                {"id": "at-c1", "label": "Context Puzzle", "startTime": 0, "endTime": 15, "text": "Read this sentence: \"The trophy did not fit in the suitcase because it was too big.\" How did your mind immediately know \"it\" refers to the trophy and not the suitcase?", "highlights": ["\"it\"", "trophy", "suitcase"], "visualPhase": 0},
                {"id": "at-c2", "label": "Direct Spotlight", "startTime": 15, "endTime": 31, "text": "Earlier sequence models read word by word through a narrow memory bottleneck, fading on distant clues. Attention instead lets every word shine a direct spotlight across the entire sentence.", "highlights": ["narrow memory bottleneck", "direct spotlight", "entire sentence"], "visualPhase": 1},
                {"id": "at-c3", "label": "Query, Key & Value", "startTime": 31, "endTime": 47, "text": "Each word plays three geometric roles: a Query asking \"what context do I need?\", a Key advertising \"what do I contain?\", and a Value carrying the meaning to blend.", "highlights": ["Query", "Key", "Value"], "visualPhase": 2, "equationLatex": r"\text{score}(i, j) = \frac{\mathbf{q}_i \cdot \mathbf{k}_j}{\sqrt{d_k}}"},
                {"id": "at-c4", "label": "Dot Product & Softmax", "startTime": 47, "endTime": 62, "text": "When a Query vector aligns closely with a Key vector, their dot product grows large. Softmax converts those raw scores into spotlight percentages that sum cleanly to one hundred percent.", "highlights": ["dot product", "Softmax", "spotlight percentages"], "visualPhase": 3, "equationLatex": r"\alpha_{ij} = \text{softmax}\!\left(\frac{\mathbf{q}_i \cdot \mathbf{k}_j}{\sqrt{d_k}}\right)"},
                {"id": "at-c5", "label": "Blending Values", "startTime": 62, "endTime": 76, "text": "Finally, the word computes a weighted blend of Value vectors using those spotlight shares. Now \"it\" absorbs the geometry of \"trophy\" and \"big\"—meaning emerges directly from context.", "highlights": ["weighted blend", "Value vectors", "meaning emerges"], "visualPhase": 3, "equationLatex": r"\mathbf{z}_i = \sum_j \alpha_{ij}\,\mathbf{v}_j"},
            ],
            "sandbox": {
                "title": "Dynamic Query-Key Spotlight & Weight Matrix",
                "objective": "Tap any word to aim the Query spotlight, switch \"big\" vs \"small\", and slide temperature τ to watch attention focus sharpen or spread across the matrix.",
                "interactionHint": "Tap tokens in the top row and slide Temperature τ to reshape the attention weights.",
                "keyInsight": "Changing a single word (\"big\" → \"small\") redirects the Query-Key alignment so \"it\" moves its spotlight from \"trophy\" to \"suitcase\".",
            },
            "flashcards": [
                {"id": "at-fc-1", "lessonId": "attention-mechanism", "frontQuestion": "In the spotlight analogy, what distinct jobs do Query, Key, and Value perform?", "promptHint": "Think of searching for relevant references across a room.", "backTakeaway": "Query asks what context a token needs; Key advertises what each other token offers; Value is the semantic payload blended once the spotlight locks on.", "analogyCue": "Query = flashlight aim, Key = matching label, Value = information carried back.", "equationLatex": r"\text{Attention}(Q,K,V) = \text{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V", "diagramType": "spotlight-qkv"},
                {"id": "at-fc-2", "lessonId": "attention-mechanism", "frontQuestion": "Why do we divide the Query-Key dot product by √d_k before Softmax?", "promptHint": "Consider what happens to Softmax when raw input scores become very large.", "backTakeaway": "In high dimensions, dot products grow large in magnitude, saturating Softmax so one token takes ~100% and gradients vanish. Dividing by √d_k keeps the distribution smooth and trainable.", "analogyCue": "Scaling keeps the spotlight focused without over-saturating the lens.", "equationLatex": r"\frac{\mathbf{q}\cdot\mathbf{k}}{\sqrt{d_k}} \;\text{keeps variance } \approx 1", "diagramType": "softmax-temperature"},
            ],
            "quiz": [
                {"id": "at-q-1", "lessonId": "attention-mechanism", "difficulty": "foundational", "errorTag": "dynamic-context-weights", "scenario": "We flip the ending of the sentence from \"...because it was too big\" to \"...because it was too small\".", "question": "How does self-attention dynamically respond for the pronoun \"it\"?", "options": ["Its attention weights shift so the strongest spotlight now lands on \"suitcase\" and \"small\" instead of \"trophy\".", "Its meaning stays permanently frozen to \"trophy\" because attention weights never change per sentence.", "It averages every word equally with identical weight regardless of meaning.", "It deletes \"suitcase\" from memory because it appeared earlier in the sequence."], "correctIndex": 0, "explanation": "Self-attention computes fresh Query-Key alignments for every sentence, letting context dynamically redirect which words contribute meaning to \"it\".", "wrongOptionExplanations": {"1": "Attention weights are computed dynamically from the input tokens—never frozen to one word.", "2": "Uniform averaging ignores relevance; dot-product alignment concentrates weight on matching keys.", "3": "Attention attends across all positions in parallel without erasing earlier words."}, "replayStart": 0, "replayEnd": 15, "replayLabel": "Context Puzzle (0:00 – 0:15)"},
                {"id": "at-q-2", "lessonId": "attention-mechanism", "difficulty": "intermediate", "errorTag": "softmax-temperature-sharpness", "scenario": "You lower the Softmax temperature τ close to zero (making the scaled scores very sharp).", "question": "What happens geometrically to the spotlight beams leaving a Query token?", "options": ["Nearly 100% of the spotlight snaps onto the single highest-scoring Key, turning the blend into a hard lookup.", "The spotlight spreads uniformly across every word in the sentence equally.", "All attention weights become negative numbers.", "The Value vectors disappear completely."], "correctIndex": 0, "explanation": "Low temperature amplifies score gaps before exponentiation, collapsing Softmax onto the winning Key; high temperature flattens weights into an even blend.", "wrongOptionExplanations": {"1": "Spreading uniformly happens when temperature is very HIGH, not near zero.", "2": "Softmax always exponentiates scores, so weights remain strictly positive and sum to 1.", "3": "Values are still blended—just with nearly 100% weight on one winning Key."}, "equationLatex": r"\tau \to 0^+ \implies \text{softmax}(s/\tau) \to \text{one-hot argmax}", "replayStart": 47, "replayEnd": 62, "replayLabel": "Dot Product & Softmax (0:47 – 1:02)"},
                {"id": "at-q-3", "lessonId": "attention-mechanism", "difficulty": "advanced", "errorTag": "dot-product-long-range", "scenario": "Two words sit 500 tokens apart in a long document, yet one directly resolves an ambiguous pronoun in the other.", "question": "Why does self-attention connect them cleanly compared to step-by-step recurrent models?", "options": ["Self-attention creates a direct single-hop geometric comparison between every Query and Key regardless of distance.", "Self-attention compresses the first 499 words into a single scalar number.", "Self-attention only reads adjacent words.", "Self-attention discards all word order and only counts frequency."], "correctIndex": 0, "explanation": "Instead of passing compressed state through a 500-step chain, attention computes direct dot-product bridges across the full sequence in parallel.", "wrongOptionExplanations": {"1": "Compressing into one fixed state vector is the sequential bottleneck that attention eliminates.", "2": "Self-attention compares every pair of positions directly, not just neighbors.", "3": "Positional encodings preserve word order alongside direct dot-product matching."}, "replayStart": 15, "replayEnd": 31, "replayLabel": "Direct Spotlight Across Space (0:15 – 0:31)"},
            ],
        },
    }


def main() -> None:
    OUT_LESSONS.mkdir(parents=True, exist_ok=True)
    files = subprocess.check_output(
        ["git", "-C", str(ROOT), "ls-tree", "-r", "--name-only", SOURCE_COMMIT, "assets/data/lessons"],
        text=True,
    ).splitlines()

    overrides = flagship_overrides()
    lessons_by_id: dict[str, dict] = {}

    for f in sorted(files):
        raw_str = subprocess.check_output(
            ["git", "-C", str(ROOT), "show", f"{SOURCE_COMMIT}:{f}"],
            text=True,
            encoding="utf-8",
        )
        raw = json.loads(raw_str)
        slug = raw["slug"]
        lessons_by_id[slug] = overrides[slug] if slug in overrides else build_migrated_lesson(raw)

    lessons_by_id["attention-mechanism"] = overrides["attention-mechanism"]

    # Assign strict progressive stageNumber, subRank, fineIndex, and prerequisites
    ranked: list[tuple[tuple[int, int, int, str], dict, list[str]]] = []
    for slug, lesson in lessons_by_id.items():
        st_num, sub_rank, fine_idx, prereqs = classify_progression(slug, lesson["moduleNumber"])
        st_id, st_title, _ = STAGES[st_num]
        lesson["stageNumber"] = st_num
        lesson["stageId"] = st_id
        lesson["stageTitle"] = st_title
        ranked.append(((st_num, sub_rank, fine_idx, slug), lesson, prereqs))

    ranked.sort(key=lambda item: item[0])

    # Assign strictly ascending orderIndex (1..170) & validate strictly acyclic prerequisites DAG!
    order_of: dict[str, int] = {}
    ordered_lessons: list[dict] = []
    for idx, (_, lesson, _) in enumerate(ranked, start=1):
        lesson["orderIndex"] = idx
        lesson["order"] = idx
        order_of[lesson["id"]] = idx
        ordered_lessons.append(lesson)

    for (_, lesson, raw_prereqs) in ranked:
        my_idx = lesson["orderIndex"]
        valid_prereqs = [
            p for p in raw_prereqs
            if p in order_of and p != lesson["id"] and order_of[p] < my_idx
        ]
        # Ensure every lesson after orderIndex 1 has at least 1 valid earlier prerequisite
        if my_idx > 1 and not valid_prereqs:
            prev_lesson = ordered_lessons[my_idx - 2]
            valid_prereqs = [prev_lesson["id"]]
        lesson["prerequisites"] = valid_prereqs

    # Write every lesson JSON
    for lesson in ordered_lessons:
        (OUT_LESSONS / f"{lesson['id']}.json").write_text(
            json.dumps(lesson, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    # Group into the 5 Progressive Stages for curriculum.json
    stages_list = []
    for st_num in sorted(STAGES.keys()):
        st_id, st_title, st_desc = STAGES[st_num]
        st_lessons = [l for l in ordered_lessons if l["stageNumber"] == st_num]
        stages_list.append({
            "stageNumber": st_num,
            "stageId": st_id,
            "title": st_title,
            "description": st_desc,
            "lessons": [
                {
                    "id": l["id"],
                    "orderIndex": l["orderIndex"],
                    "order": l["orderIndex"],
                    "stageNumber": l["stageNumber"],
                    "stageId": l["stageId"],
                    "stageTitle": l["stageTitle"],
                    "moduleNumber": l["moduleNumber"],
                    "moduleId": l["moduleId"],
                    "moduleTitle": l["moduleTitle"],
                    "title": l["title"],
                    "subtitle": l["subtitle"],
                    "analogyTitle": l["analogyTitle"],
                    "durationSeconds": l["durationSeconds"],
                    "sandboxKind": l["sandboxKind"],
                    "prerequisites": l["prerequisites"],
                    "coreEquationLatex": l["coreEquation"]["latex"],
                    "flashcards": [{"id": fc["id"], "question": fc["frontQuestion"]} for fc in l["flashcards"]],
                    "quizzes": [
                        {
                            "id": q["id"],
                            "question": q["question"],
                            "difficulty": q.get("difficulty", "foundational"),
                            "errorTag": q.get("errorTag", "intuition"),
                        }
                        for q in l["quiz"]
                    ],
                }
                for l in st_lessons
            ],
        })

    curriculum = {
        "appName": "Machine Learning by Utsav",
        "totalStages": len(stages_list),
        "totalLessons": len(ordered_lessons),
        "featuredIds": ["gradient-descent", "bias-variance-tradeoff", "attention-mechanism"],
        "stages": stages_list,
    }
    (OUT_DATA / "curriculum.json").write_text(
        json.dumps(curriculum, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    audio_dir = ROOT / "public" / "audio"
    video_dir = ROOT / "public" / "videos"
    media_manifest = {
        "audio": sorted(p.stem for p in audio_dir.glob("*") if p.suffix.lower() in {".wav", ".mp3", ".ogg"}) if audio_dir.exists() else [],
        "videos": sorted(p.stem for p in video_dir.glob("*") if p.suffix.lower() in {".mp4", ".webm"}) if video_dir.exists() else [],
    }
    (ROOT / "public" / "media-manifest.json").write_text(
        json.dumps(media_manifest, indent=2),
        encoding="utf-8",
    )

    print(f"STRICT PROGRESSIVE CURRICULUM BUILT: {len(stages_list)} stages, {len(ordered_lessons)} ordered lessons.")
    for st in stages_list:
        print(f"  {st['title']} ({len(st['lessons'])} lessons): #{st['lessons'][0]['orderIndex']} {st['lessons'][0]['title']} -> ... -> #{st['lessons'][-1]['orderIndex']} {st['lessons'][-1]['title']}")


if __name__ == "__main__":
    main()
