#!/usr/bin/env python3
"""
Migrates the entire 13-module (169 lessons) curriculum from git history commit `7bfbd08`
plus the flagship `attention-mechanism` lesson (170 lessons total) into the clean
4-stage voice-first intuition schema for Machine Learning by Utsav:
  - public/data/curriculum.json       (fast lightweight index of all 13 modules & 170 lessons)
  - public/data/lessons/<id>.json     (per-lesson intuition narration, sandbox config, flashcards, SM-2 quiz)
  - public/media-manifest.json        (zero-404 manifest of dropped-in local audio/video files)

Strips all code editors, syntax trivia, and third-party brand references cleanly.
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

# Clean syntax-heavy titles into pure conceptual titles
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


def clean_text(text: str) -> str:
    s = re.sub(r"\s+", " ", (text or "")).strip()
    for pat, repl in FORBIDDEN_REPLACEMENTS:
        s = pat.sub(repl, s)
    # Remove raw inline backticks around code tokens for cleaner spoken prose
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
    # Escape unescaped & inside \text{...} so KaTeX never throws a parse error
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
        "objective": "Drag the marble along the loss curve or tune the learning rate η to see smooth convergence versus slope overshooting.",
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
        "objective": "Adjust outlier pull and toggle standardization to observe how raw scale mismatches distort geometry until features share a common unit.",
        "hint": "Drag outlier magnitude and scaling strength.",
        "insight": "Without consistent scaling and outlier control, high-magnitude features dominate distance and slope calculations.",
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
        "objective": "Adjust cluster count K and neighborhood radius to observe how unlabeled points self-organize into cohesive geometric groups.",
        "hint": "Tune number of groups K and spread.",
        "insight": "Unsupervised grouping discovers hidden geometric structure by balancing tight internal cohesion with clear separation.",
        "diagram": "archery-quadrant",
    },
    "rl-policy": {
        "analogy": "Navigating for Long-Term Reward",
        "title": "Discount Horizon & Exploration Lab",
        "objective": "Adjust discount factor γ (patience) and exploration rate ε to see how an agent values distant goals versus immediate rewards.",
        "hint": "Slide patience γ and exploration ε.",
        "insight": "Low γ creates short-sighted greed; high γ propagates distant goal rewards backward across every state.",
        "diagram": "step-size-bounce",
    },
    "time-series": {
        "analogy": "Separating Tide from Ripples",
        "title": "Trend, Seasonality & Smoothing Lab",
        "objective": "Adjust seasonal amplitude and smoothing window to separate long-term drift and repeating cycles from short-term random noise.",
        "hint": "Slide seasonality strength and smoothing factor.",
        "insight": "Forecasting works by decomposing a timeline into steady trend, repeating seasonal rhythm, and stationary residuals.",
        "diagram": "valley-slope",
    },
    "ml-systems": {
        "analogy": "The Living Pipeline",
        "title": "Data Drift & System Stability Lab",
        "objective": "Increase real-world distribution drift and adjust monitoring cadence to see how model accuracy decays until refreshed.",
        "hint": "Slide distribution shift and refresh rate.",
        "insight": "Real-world models are living systems: shifting inputs quietly erode accuracy unless drift is continuously measured.",
        "diagram": "softmax-temperature",
    },
}


def pick_highlights(text: str, title: str) -> list[str]:
    words = [w.strip(".,;:!?()\"'") for w in title.split() if len(w.strip(".,;:!?()\"'")) >= 4]
    candidates = []
    lower_t = text.lower()
    for w in words:
        if w.lower() in lower_t and w not in candidates:
            candidates.append(w)
    # Add prominent conceptual nouns from text
    for kw in (
        "gradient", "slope", "variance", "bias", "noise", "boundary", "margin",
        "probability", "posterior", "prior", "vector", "matrix", "cluster",
        "centroid", "reward", "policy", "threshold", "precision", "recall",
        "seasonality", "trend", "drift", "generalize", "feature", "scaling",
        "outlier", "regularization", "attention", "weight", "distribution",
    ):
        if kw in lower_t and kw not in [c.lower() for c in candidates]:
            candidates.append(kw)
        if len(candidates) >= 3:
            break
    if not candidates:
        tokens = [t.strip(".,;:!?()") for t in text.split() if len(t.strip(".,;:!?()")) >= 6]
        candidates = tokens[:2]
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

    # Build 5 concise, natural spoken narration cues (zero code syntax!)
    summary_cue = first_sentences(
        ci.get("summary") or f"{title} builds a geometric way to learn patterns from data.",
        2, 225,
    )
    analogy_cue = first_sentences(
        ci.get("mentalModel") or f"Think of {title} through {meta['analogy'].lower()}: small shifts in inputs produce predictable geometric responses.",
        2, 225,
    )
    motivation_cue = first_sentences(
        ci.get("realWorldMotivation") or f"Practitioners rely on {title} whenever clear structure must be extracted reliably from noisy real-world observations.",
        2, 225,
    )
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

    # Build 2-3 clean intuition flashcards (no code syntax)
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

    # Build 3 scenario quiz questions (filter out raw code/syntax questions!)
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
        quiz.append({
            "id": f"{slug}-q-{len(quiz) + 1}",
            "lessonId": slug,
            "scenario": f"In a real {module_title.lower()} setting involving {title}, consider how the geometry behaves.",
            "question": q_text,
            "options": opts,
            "correctIndex": int(q.get("correctIndex", 0)),
            "explanation": first_sentences(q.get("explanation", ""), 2, 220),
            "equationLatex": clean_latex(q.get("latex")),
            "replayStart": replay_cue["startTime"],
            "replayEnd": replay_cue["endTime"],
            "replayLabel": f"{title} Intuition ({replay_cue['startTime']//60}:{replay_cue['startTime']%60:02d} – {replay_cue['endTime']//60}:{replay_cue['endTime']%60:02d})",
        })
        if len(quiz) >= 3:
            break

    # Guarantee at least 2 clean scenario questions if all legacy quizzes had code snippets
    if len(quiz) < 2:
        replay_c = captions[1]
        quiz.append({
            "id": f"{slug}-q-intuition",
            "lessonId": slug,
            "scenario": f"You are explaining {title} to a colleague using only physical intuition and geometry.",
            "question": f"Which description accurately captures the purpose of {title}?",
            "options": [
                first_sentences(summary_cue, 1, 130),
                "Memorizing every raw observation with zero generalization to unseen inputs.",
                "Discarding feature relationships and replacing predictions with fixed constants.",
                "Increasing random noise until signal structure disappears.",
            ],
            "correctIndex": 0,
            "explanation": first_sentences(summary_cue, 2, 200),
            "replayStart": replay_c["startTime"],
            "replayEnd": replay_c["endTime"],
            "replayLabel": f"Core Intuition ({replay_c['startTime']//60}:{replay_c['startTime']%60:02d} – {replay_c['endTime']//60}:{replay_c['endTime']%60:02d})",
        })
    if len(quiz) < 2 and pitfalls:
        replay_c = captions[-1]
        quiz.append({
            "id": f"{slug}-q-pitfall",
            "lessonId": slug,
            "scenario": f"While applying {title} on noisy real-world measurements, performance unexpectedly degrades.",
            "question": f"Which classic pitfall is most likely undermining {title}?",
            "options": [
                pitfalls[0],
                "Validating carefully on an untouched held-out split.",
                "Inspecting the underlying geometry before choosing hyperparameters.",
                "Aligning model assumptions with domain structure.",
            ],
            "correctIndex": 0,
            "explanation": f"Watch for this trap in {title}: {pitfalls[0]}",
            "replayStart": replay_c["startTime"],
            "replayEnd": replay_c["endTime"],
            "replayLabel": f"Key Takeaways ({replay_c['startTime']//60}:{replay_c['startTime']%60:02d} – {replay_c['endTime']//60}:{replay_c['endTime']%60:02d})",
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
    """Handcrafted flagship lessons preserving ultra-rich scripts & scenarios."""
    return {
        "gradient-descent": {
            "id": "gradient-descent",
            "moduleNumber": 3,
            "moduleId": "mathematics-for-ml",
            "moduleTitle": "Mathematics for ML",
            "title": "Gradient Descent",
            "subtitle": "Navigating a foggy loss valley using only the local slope beneath your feet.",
            "domain": "Mathematics for ML",
            "analogyTitle": "The Foggy Valley",
            "analogySummary": "Imagine standing blindfolded on a misty mountainside trying to reach the lowest basin by sensing the steepness underfoot and stepping downhill.",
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
                {"id": "gd-c1", "startTime": 0, "endTime": 14, "text": "Imagine being dropped onto a misty mountain valley at night. You cannot see the whole terrain, yet your goal is to reach the lowest point on the valley floor.", "highlights": ["misty mountain valley", "lowest point"], "visualPhase": 0},
                {"id": "gd-c2", "startTime": 14, "endTime": 29, "text": "In machine learning, altitude is error—called the loss landscape—and your position along the ground represents the model parameters. Lower ground means sharper predictions.", "highlights": ["loss landscape", "model parameters", "Lower ground"], "visualPhase": 1, "equationLatex": r"\mathcal{L}(\theta) \;\longrightarrow\; \text{altitude of error}"},
                {"id": "gd-c3", "startTime": 29, "endTime": 44, "text": "Even in thick fog, you can feel the slope beneath your boots. That slope is the gradient: it always points steeply uphill, so we deliberately step in the opposite direction.", "highlights": ["slope", "gradient", "opposite direction"], "visualPhase": 2, "equationLatex": r"-\nabla \mathcal{L}(\theta)"},
                {"id": "gd-c4", "startTime": 44, "endTime": 59, "text": "How bold should each stride be? That is the learning rate. Tiny steps crawl painfully slowly, while giant leaps overshoot the canyon walls and bounce wildly out of control.", "highlights": ["learning rate", "Tiny steps", "overshoot"], "visualPhase": 3, "equationLatex": r"\theta_{\text{next}} = \theta - \eta \nabla \mathcal{L}(\theta)"},
                {"id": "gd-c5", "startTime": 59, "endTime": 72, "text": "Notice the natural braking effect: as the marble nears the basin floor, the slope flattens toward zero, so your updates shrink smoothly until the marble settles at the minimum.", "highlights": ["natural braking effect", "slope flattens", "minimum"], "visualPhase": 3, "equationLatex": r"\nabla \mathcal{L}(\theta^*) = 0"},
            ],
            "sandbox": {
                "title": "Loss Landscape & Learning Rate Sandbox",
                "objective": "Drag the marble directly across the terrain or adjust the learning rate η, then step or roll to see how step size separates smooth convergence from canyon overshooting.",
                "interactionHint": "Drag the marble horizontally on the curve, adjust η, and tap Step or Roll.",
                "keyInsight": "A balanced learning rate glides steadily into the basin; push η too high and each update overshoots higher up the opposite slope.",
            },
            "flashcards": [
                {"id": "gd-fc-1", "lessonId": "gradient-descent", "frontQuestion": "Why do we subtract the gradient instead of adding it?", "promptHint": "Think about which direction the slope vector naturally points on a hillside.", "backTakeaway": "The gradient always points in the direction of steepest ascent (uphill). Subtracting it walks directly downhill to reduce error.", "analogyCue": "If the ground rises to your right, stepping left lowers your elevation.", "equationLatex": r"\theta_{\text{next}} = \theta - \eta \nabla \mathcal{L}(\theta)", "diagramType": "valley-slope"},
                {"id": "gd-fc-2", "lessonId": "gradient-descent", "frontQuestion": "Why does a well-tuned gradient descent marble slow down automatically near the valley floor?", "promptHint": "Look at the two factors multiplied together in each parameter update.", "backTakeaway": "Even with a fixed learning rate η, the update multiplies η by the local slope. Near a minimum the curve flattens, so the gradient approaches zero and updates naturally brake.", "analogyCue": "A marble loses downhill acceleration as the bowl flattens beneath it.", "equationLatex": r"|\Delta \theta| = \eta \cdot |\nabla \mathcal{L}(\theta)| \to 0", "diagramType": "step-size-bounce"},
            ],
            "quiz": [
                {"id": "gd-q-1", "lessonId": "gradient-descent", "scenario": "You start training a model and watch its error jump back and forth—first 4.2, then 9.8, then 27.5, climbing higher with every update.", "question": "What is physically happening on the loss landscape?", "options": ["The learning rate is too large, causing each stride to overshoot the opposite valley wall higher than where it started.", "The marble reached a flat global minimum and ran out of momentum.", "The gradient is pointing downhill instead of uphill, trapping the model in place.", "The valley is completely flat everywhere so every step moves zero distance."], "correctIndex": 0, "explanation": "When η exceeds the curvature limit of the valley, each downhill leap jumps past the bottom and lands higher up the opposite slope—creating diverging oscillations.", "equationLatex": r"\eta > \frac{2}{L} \implies \text{overshoot and divergence}", "replayStart": 44, "replayEnd": 59, "replayLabel": "Learning Rate & Overshooting (0:44 – 0:59)"},
                {"id": "gd-q-2", "lessonId": "gradient-descent", "scenario": "A marble sits on a steep left-hand slope where the curve falls downward as you move to the right (so the slope is negative).", "question": "Which way will the update rule move the marble?", "options": ["To the right (increasing θ), because subtracting a negative slope adds a positive step.", "To the left (decreasing θ), climbing back up the steep wall.", "It stays frozen until the slope becomes positive.", "It jumps to a random point to escape the negative slope."], "correctIndex": 0, "explanation": "Subtracting a negative derivative yields a positive shift, nudging θ rightward down the slope toward the basin.", "equationLatex": r"\nabla \mathcal{L} < 0 \implies -\eta \nabla \mathcal{L} > 0", "replayStart": 29, "replayEnd": 44, "replayLabel": "Gradient Direction & Stepping Downhill (0:29 – 0:44)"},
                {"id": "gd-q-3", "lessonId": "gradient-descent", "scenario": "Your loss drops cleanly at first, then creeps downward by a microscopic 0.0001 per step while still far from the true valley floor.", "question": "Which geometric combination best explains this sluggish crawl?", "options": ["Either the learning rate is far too tiny, or the marble entered a nearly flat plateau where the slope is close to zero.", "The learning rate is exploding past the canyon walls.", "The model is memorizing every training point with infinite curvature.", "The gradient has inverted sign at every alternating step."], "correctIndex": 0, "explanation": "Update distance equals learning rate times slope magnitude. If either η is microscopic or the landscape forms a flat plateau, progress crawls.", "replayStart": 59, "replayEnd": 72, "replayLabel": "Flat Slopes & Natural Braking (0:59 – 1:12)"},
            ],
        },
        "bias-variance-tradeoff": {
            "id": "bias-variance-tradeoff",
            "moduleNumber": 7,
            "moduleId": "model-evaluation-and-optimization",
            "moduleTitle": "Model Evaluation & Optimization",
            "title": "Bias-Variance Tradeoff",
            "subtitle": "Balancing rigid oversimplification against jittery noise memorization.",
            "domain": "Model Evaluation & Optimization",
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
                {"id": "bv-c1", "startTime": 0, "endTime": 15, "text": "Picture two archers aiming at a target bullseye. The first archer shoots a tight cluster of arrows—every shot lands in nearly the same spot, yet two feet left of center.", "highlights": ["tight cluster", "two feet left of center"], "visualPhase": 0},
                {"id": "bv-c2", "startTime": 15, "endTime": 30, "text": "That systematic off-center miss is high bias. In curve fitting, a rigid straight line trying to trace a curved wave cannot bend enough, so it underfits reality.", "highlights": ["high bias", "rigid straight line", "underfits"], "visualPhase": 1, "equationLatex": r"\text{High Bias} \iff \text{Underfitting}"},
                {"id": "bv-c3", "startTime": 30, "endTime": 46, "text": "Now imagine an unsteady archer whose shots average out near the bullseye, but scatter widely across the entire board with every tiny breeze. That scatter is high variance.", "highlights": ["scatter widely", "high variance"], "visualPhase": 2, "equationLatex": r"\text{High Variance} \iff \text{Overfitting}"},
                {"id": "bv-c4", "startTime": 46, "endTime": 61, "text": "When you raise polynomial flexibility too far, the curve bends frantically to pass through every noisy training dot—scoring near-zero training error while swinging wildly between points.", "highlights": ["polynomial flexibility", "noisy training dot", "swinging wildly"], "visualPhase": 3, "equationLatex": r"\text{Error} = \text{Bias}^2 + \text{Variance} + \sigma^2"},
                {"id": "bv-c5", "startTime": 61, "endTime": 74, "text": "The sweet spot lives at the bottom of the U-shaped test error curve: flexible enough to capture the true smooth wave, yet restrained enough to ignore random measurement noise.", "highlights": ["sweet spot", "U-shaped test error curve", "true smooth wave"], "visualPhase": 3},
            ],
            "sandbox": {
                "title": "Polynomial Fit & Noisy Data Sandbox",
                "objective": "Slide the polynomial degree from a rigid line (degree 1) to a high-flexibility curve (degree 9) and adjust data noise σ to watch both the fitted curve and archery dispersion respond live.",
                "interactionHint": "Adjust Polynomial Degree and Measurement Noise to locate the sweet spot.",
                "keyInsight": "Degree 1 misses the wave (high bias). Degree 9 chases every noisy dot (high variance). Degree 3 balances both.",
            },
            "flashcards": [
                {"id": "bv-fc-1", "lessonId": "bias-variance-tradeoff", "frontQuestion": "What happens to bias vs. variance when model complexity explodes?", "promptHint": "Visualize a stiff rod turning into an infinitely bendable wire.", "backTakeaway": "Bias drops toward zero because the model can fit almost any shape, while variance surges because the curve contorts to memorize random noise.", "analogyCue": "Your arrows average near center, yet scatter widely whenever the data sample shifts.", "equationLatex": r"\text{Complexity} \uparrow \implies \text{Bias}^2 \downarrow,\; \text{Variance} \uparrow", "diagramType": "u-curve-complexity"},
                {"id": "bv-fc-2", "lessonId": "bias-variance-tradeoff", "frontQuestion": "Why can total test error never drop all the way to zero, even with an ideal model?", "promptHint": "Look at the third term in the error decomposition.", "backTakeaway": "Real-world measurements contain irreducible noise σ²—random variation not explained by any input feature. Even an oracle cannot predict pure random static.", "analogyCue": "Even a steady archer faces unpredictable gusts of wind after release.", "equationLatex": r"\text{Error}_{\min} = \sigma_{\text{noise}}^2 > 0", "diagramType": "archery-quadrant"},
            ],
            "quiz": [
                {"id": "bv-q-1", "lessonId": "bias-variance-tradeoff", "scenario": "A model achieves 99.8% accuracy on its training examples, yet drops to 61% on unseen cases—and retraining on a slightly different sample produces a very different boundary.", "question": "Which failure regime is dominating this model?", "options": ["High variance (overfitting): it memorized sample-specific noise instead of the underlying signal.", "High bias (underfitting): the model is too rigid to bend around the training points.", "Pure irreducible noise, meaning no model could beat 99.8% on training data.", "Zero bias and zero variance simultaneously."], "correctIndex": 0, "explanation": "Near-perfect training fit paired with poor unseen generalization and high sensitivity to resampling is the classic signature of high variance.", "equationLatex": r"\text{Train Error} \ll \text{Test Error} \implies \text{High Variance}", "replayStart": 30, "replayEnd": 46, "replayLabel": "High Variance & Noise Memorization (0:30 – 0:46)"},
                {"id": "bv-q-2", "lessonId": "bias-variance-tradeoff", "scenario": "You fit a straight flat plane to predict seasonal energy demand that smoothly rises and falls in a wave over the year. Both training and test error stay stubbornly high.", "question": "What is the geometric diagnosis?", "options": ["High bias (underfitting): a straight model lacks the curvature needed to trace a wave.", "High variance (overfitting): the line is wiggling too aggressively between months.", "Excessive training data causing the line to shatter.", "Over-regularization of a non-existent curvature parameter."], "correctIndex": 0, "explanation": "When both training error and test error remain high, the model family is systematically too rigid—high bias.", "replayStart": 15, "replayEnd": 30, "replayLabel": "High Bias & Rigid Underfitting (0:15 – 0:30)"},
                {"id": "bv-q-3", "lessonId": "bias-variance-tradeoff", "scenario": "You add gentle regularization to a wildly oscillating degree-9 polynomial curve. Its training error ticks slightly up, while unseen test error drops sharply.", "question": "Why did trading a little extra bias improve real-world performance?", "options": ["Taming the wild wiggles reduced variance far more than the small increase in bias.", "Regularization eliminated all irreducible noise from the physical world.", "Higher training error always guarantees lower bias.", "Regularization increased polynomial degree to infinity."], "correctIndex": 0, "explanation": "Accepting a small amount of bias to restrain extreme variance moves the model back into the bottom of the U-shaped test error valley.", "replayStart": 61, "replayEnd": 74, "replayLabel": "The U-Curve Sweet Spot (1:01 – 1:14)"},
            ],
        },
        "attention-mechanism": {
            "id": "attention-mechanism",
            "moduleNumber": 10,
            "moduleId": "semi-supervised-and-self-supervised-learning",
            "moduleTitle": "Semi-Supervised & Self-Supervised Learning",
            "title": "Attention Mechanism",
            "subtitle": "Dynamic context spotlights that align queries against keys across a sequence.",
            "domain": "Semi-Supervised & Self-Supervised Learning",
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
                {"id": "at-c1", "startTime": 0, "endTime": 15, "text": "Read this sentence: \"The trophy did not fit in the suitcase because it was too big.\" How did your mind immediately know \"it\" refers to the trophy and not the suitcase?", "highlights": ["\"it\"", "trophy", "suitcase"], "visualPhase": 0},
                {"id": "at-c2", "startTime": 15, "endTime": 31, "text": "Earlier sequence models read word by word through a narrow memory bottleneck, fading on distant clues. Attention instead lets every word shine a direct spotlight across the entire sentence.", "highlights": ["narrow memory bottleneck", "direct spotlight", "entire sentence"], "visualPhase": 1},
                {"id": "at-c3", "startTime": 31, "endTime": 47, "text": "Each word plays three geometric roles: a Query asking \"what context do I need?\", a Key advertising \"what do I contain?\", and a Value carrying the meaning to blend.", "highlights": ["Query", "Key", "Value"], "visualPhase": 2, "equationLatex": r"\text{score}(i, j) = \frac{\mathbf{q}_i \cdot \mathbf{k}_j}{\sqrt{d_k}}"},
                {"id": "at-c4", "startTime": 47, "endTime": 62, "text": "When a Query vector aligns closely with a Key vector, their dot product grows large. Softmax converts those raw scores into spotlight percentages that sum cleanly to one hundred percent.", "highlights": ["dot product", "Softmax", "spotlight percentages"], "visualPhase": 3, "equationLatex": r"\alpha_{ij} = \text{softmax}\!\left(\frac{\mathbf{q}_i \cdot \mathbf{k}_j}{\sqrt{d_k}}\right)"},
                {"id": "at-c5", "startTime": 62, "endTime": 76, "text": "Finally, the word computes a weighted blend of Value vectors using those spotlight shares. Now \"it\" absorbs the geometry of \"trophy\" and \"big\"—meaning emerges directly from context.", "highlights": ["weighted blend", "Value vectors", "meaning emerges"], "visualPhase": 3, "equationLatex": r"\mathbf{z}_i = \sum_j \alpha_{ij}\,\mathbf{v}_j"},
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
                {"id": "at-q-1", "lessonId": "attention-mechanism", "scenario": "We flip the ending of the sentence from \"...because it was too big\" to \"...because it was too small\".", "question": "How does self-attention dynamically respond for the pronoun \"it\"?", "options": ["Its attention weights shift so the strongest spotlight now lands on \"suitcase\" and \"small\" instead of \"trophy\".", "Its meaning stays permanently frozen to \"trophy\" because attention weights never change per sentence.", "It averages every word equally with identical weight regardless of meaning.", "It deletes \"suitcase\" from memory because it appeared earlier in the sequence."], "correctIndex": 0, "explanation": "Self-attention computes fresh Query-Key alignments for every sentence, letting context dynamically redirect which words contribute meaning to \"it\".", "replayStart": 0, "replayEnd": 15, "replayLabel": "Context Resolution & The Trophy Example (0:00 – 0:15)"},
                {"id": "at-q-2", "lessonId": "attention-mechanism", "scenario": "You lower the Softmax temperature τ close to zero (making the scaled scores very sharp).", "question": "What happens geometrically to the spotlight beams leaving a Query token?", "options": ["Nearly 100% of the spotlight snaps onto the single highest-scoring Key, turning the blend into a hard lookup.", "The spotlight spreads uniformly across every word in the sentence equally.", "All attention weights become negative numbers.", "The Value vectors disappear completely."], "correctIndex": 0, "explanation": "Low temperature amplifies score gaps before exponentiation, collapsing Softmax onto the winning Key; high temperature flattens weights into an even blend.", "equationLatex": r"\tau \to 0^+ \implies \text{softmax}(s/\tau) \to \text{one-hot argmax}", "replayStart": 47, "replayEnd": 62, "replayLabel": "Dot Products & Softmax Spotlight Weights (0:47 – 1:02)"},
                {"id": "at-q-3", "lessonId": "attention-mechanism", "scenario": "Two words sit 500 tokens apart in a long document, yet one directly resolves an ambiguous pronoun in the other.", "question": "Why does self-attention connect them cleanly compared to step-by-step recurrent models?", "options": ["Self-attention creates a direct single-hop geometric comparison between every Query and Key regardless of distance.", "Self-attention compresses the first 499 words into a single scalar number.", "Self-attention only reads adjacent words.", "Self-attention discards all word order and only counts frequency."], "correctIndex": 0, "explanation": "Instead of passing compressed state through a 500-step chain, attention computes direct dot-product bridges across the full sequence in parallel.", "replayStart": 15, "replayEnd": 31, "replayLabel": "Breaking the Sequential Memory Bottleneck (0:15 – 0:31)"},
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
        if slug in overrides:
            lessons_by_id[slug] = overrides[slug]
        else:
            lessons_by_id[slug] = build_migrated_lesson(raw)

    # Include flagship Attention Mechanism lesson
    lessons_by_id["attention-mechanism"] = overrides["attention-mechanism"]

    # Sort deterministically by moduleNumber then title, putting flagship lessons prominently
    priority_order = {"gradient-descent": 0, "bias-variance-tradeoff": 0, "attention-mechanism": 0}
    ordered_lessons = sorted(
        lessons_by_id.values(),
        key=lambda l: (l["moduleNumber"], priority_order.get(l["id"], 1), l["title"].lower()),
    )

    modules_map: dict[int, dict] = {}
    for global_idx, lesson in enumerate(ordered_lessons, start=1):
        lesson["order"] = global_idx
        (OUT_LESSONS / f"{lesson['id']}.json").write_text(
            json.dumps(lesson, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

        mnum = lesson["moduleNumber"]
        if mnum not in modules_map:
            modules_map[mnum] = {
                "moduleNumber": mnum,
                "moduleId": lesson["moduleId"],
                "title": lesson["moduleTitle"],
                "lessons": [],
            }
        modules_map[mnum]["lessons"].append({
            "id": lesson["id"],
            "order": global_idx,
            "moduleNumber": mnum,
            "moduleId": lesson["moduleId"],
            "moduleTitle": lesson["moduleTitle"],
            "title": lesson["title"],
            "subtitle": lesson["subtitle"],
            "analogyTitle": lesson["analogyTitle"],
            "durationSeconds": lesson["durationSeconds"],
            "sandboxKind": lesson["sandboxKind"],
            "coreEquationLatex": lesson["coreEquation"]["latex"],
            "flashcards": [{"id": fc["id"], "question": fc["frontQuestion"]} for fc in lesson["flashcards"]],
            "quizzes": [{"id": q["id"], "question": q["question"]} for q in lesson["quiz"]],
        })

    curriculum = {
        "appName": "Machine Learning by Utsav",
        "totalModules": len(modules_map),
        "totalLessons": len(ordered_lessons),
        "featuredIds": ["gradient-descent", "bias-variance-tradeoff", "attention-mechanism"],
        "modules": [modules_map[k] for k in sorted(modules_map.keys())],
    }
    (OUT_DATA / "curriculum.json").write_text(
        json.dumps(curriculum, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    # Zero-404 local media manifest (updated whenever local Sherpa-ONNX audio or MP4 clips are added)
    audio_dir = ROOT / "public" / "audio"
    video_dir = ROOT / "public" / "videos"
    media_manifest = {
        "audio": sorted(
            p.stem for p in audio_dir.glob("*") if p.suffix.lower() in {".wav", ".mp3", ".ogg"}
        ) if audio_dir.exists() else [],
        "videos": sorted(
            p.stem for p in video_dir.glob("*") if p.suffix.lower() in {".mp4", ".webm"}
        ) if video_dir.exists() else [],
    }
    (ROOT / "public" / "media-manifest.json").write_text(
        json.dumps(media_manifest, indent=2),
        encoding="utf-8",
    )

    print(
        f"Migrated {len(ordered_lessons)} lessons across {len(modules_map)} modules "
        f"into public/data/curriculum.json + public/data/lessons/*.json"
    )


if __name__ == "__main__":
    main()
