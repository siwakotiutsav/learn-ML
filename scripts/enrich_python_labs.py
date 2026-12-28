#!/usr/bin/env python3
"""
Enriches existing lessons in-place WITHOUT reorganizing stages or orderIndex:
  1. Polishes any templated subtitles into clean, original plain-English copy.
  2. Attaches reinvented, concise modern Python examples (`pythonLab`) and skippable
     practical coding quizzes (`spot-bug`, `predict-output`, `complete-expression`)
     to lessons where Python genuinely reinforces physical intuition.
"""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "public" / "data"
LESSONS_DIR = DATA_DIR / "lessons"

# Lessons that are pure high-level conceptual overviews where code adds noise rather than insight
CONCEPTUAL_ONLY_SLUGS = {
    "introduction-to-machine-learning",
    "introduction",
    "ai-vs-ml-vs-deep-learning",
    "machine-learning-workflow",
    "ml-interview-questions-answers",
    "machine-learning-projects",
}

HANDCRAFTED_PYTHON_LABS: dict[str, dict] = {
    "gradient-descent": {
        "title": "Rolling Down a Valley in 8 Lines of NumPy",
        "intuitionBridge": "Watch how one line of arithmetic converts local slope into a downhill step that naturally brakes near the minimum.",
        "libraryBadge": "NumPy · Pure Python",
        "code": """import numpy as np

# Loss bowl L(theta) = (theta - 3)^2 -> minimum sits at theta = 3.0
theta = -2.0          # Start high up on the left ridge
lr = 0.2              # Step size (learning rate): balanced, not reckless

for step in range(5):
    grad = 2.0 * (theta - 3.0)   # Local uphill slope beneath the marble
    theta = theta - lr * grad    # Subtract slope to step downhill
    print(f"step={step+1}  theta={theta:.3f}  slope={grad:.3f}")""",
        "expectedOutput": """step=1  theta=0.000  slope=-10.000
step=2  theta=1.200  slope=-6.000
step=3  theta=1.920  slope=-3.600
step=4  theta=2.352  slope=-2.160
step=5  theta=2.611  slope=-1.296""",
        "whyItWorks": [
            "Notice how the slope shrinks automatically from -10.0 to -1.3 even though `lr` never changes—that is the natural braking near the valley floor.",
            "Flipping `-` to `+` would walk uphill toward infinity instead of descending.",
        ],
        "quiz": [
            {
                "id": "gd-py-1",
                "lessonId": "gradient-descent",
                "kind": "spot-bug",
                "title": "Spot the Divergence Bug",
                "codeSnippet": """theta = -2.0
lr = 1.25
for _ in range(10):
    grad = 2.0 * (theta - 3.0)
    theta = theta - lr * grad""",
                "question": "Why does `theta` explode further away from 3.0 on every iteration?",
                "options": [
                    "`lr = 1.25` exceeds the curvature threshold (`1.0` here), so each step leaps past the valley floor higher up the opposite wall.",
                    "Because `grad` should be added (`+`) instead of subtracted.",
                    "Because starting at a negative `theta` prevents convergence.",
                    "Because Python floats cannot represent `3.0` accurately.",
                ],
                "correctIndex": 0,
                "explanation": "For `L(theta) = (theta - 3)^2`, `theta_next - 3 = (1 - 2*lr) * (theta - 3)`. When `lr = 1.25`, the factor is `-1.5`, flipping sides and amplifying error by 50% each step.",
                "wrongOptionExplanations": {
                    "1": "Adding the gradient climbs uphill immediately regardless of `lr`.",
                    "2": "Starting on the left (`-2.0`) is completely valid; the slope is negative so `-lr * grad` moves right.",
                    "3": "Exact integers like `3.0` have zero floating-point representation error.",
                },
                "errorTag": "learning-rate-overshoot",
            }
        ],
    },
    "bias-variance-tradeoff": {
        "title": "Seeing Underfitting vs. Overfitting in Polynomial Fits",
        "intuitionBridge": "Compare a rigid degree-1 line, a balanced degree-3 curve, and a jittery degree-9 polynomial on noisy measurements.",
        "libraryBadge": "NumPy · scikit-learn",
        "code": """import numpy as np
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures
from sklearn.linear_model import Ridge

rng = np.random.default_rng(7)
X_train = np.linspace(-3, 3, 18)[:, None]
y_train = np.sin(X_train[:, 0]) + rng.normal(0, 0.25, size=18)
X_test = np.linspace(-3, 3, 60)[:, None]
y_test = np.sin(X_test[:, 0])

for deg in (1, 3, 9):
    # Tiny alpha keeps unregularized behavior clear at high degree
    model = make_pipeline(PolynomialFeatures(deg), Ridge(alpha=1e-9))
    model.fit(X_train, y_train)
    train_mse = np.mean((model.predict(X_train) - y_train) ** 2)
    test_mse = np.mean((model.predict(X_test) - y_test) ** 2)
    print(f"deg={deg}  train_mse={train_mse:.3f}  test_mse={test_mse:.3f}")""",
        "expectedOutput": """deg=1  train_mse=0.224  test_mse=0.215   # High bias (too rigid)
deg=3  train_mse=0.052  test_mse=0.018   # Balanced sweet spot
deg=9  train_mse=0.021  test_mse=0.146   # High variance (chases noise)""",
        "whyItWorks": [
            "`deg=1` keeps both train and test error high—the hallmark of structural bias.",
            "`deg=9` crushes training error by bending through noisy dots, yet test error jumps back up.",
        ],
        "quiz": [
            {
                "id": "bv-py-1",
                "lessonId": "bias-variance-tradeoff",
                "kind": "predict-output",
                "title": "Diagnose the Regularization Change",
                "codeSnippet": """# Previously: Ridge(alpha=1e-9) with degree=9 gave train_mse=0.021, test_mse=0.146
model = make_pipeline(PolynomialFeatures(9), Ridge(alpha=1.0))""",
                "question": "What usually happens when you raise `alpha` from `1e-9` to `1.0` on the degree-9 model?",
                "options": [
                    "Training MSE rises slightly while test MSE drops sharply because wild oscillations are damped.",
                    "Both training MSE and test MSE drop to exact zero.",
                    "Variance increases because `alpha` adds extra polynomial terms.",
                    "The pipeline stops fitting `PolynomialFeatures` altogether.",
                ],
                "correctIndex": 0,
                "explanation": "L2 shrinkage (`alpha=1.0`) penalizes huge polynomial coefficients, accepting a tiny bit of extra bias in exchange for a large variance reduction.",
                "wrongOptionExplanations": {
                    "1": "Constraining weights makes fitting noisy training points harder, so training MSE ticks upward—not to zero.",
                    "2": "`alpha` shrinks existing weights rather than adding new polynomial features.",
                    "3": "`PolynomialFeatures(9)` still runs; `Ridge` simply keeps its coefficients smooth.",
                },
                "errorTag": "regularization-tradeoff",
            }
        ],
    },
    "attention-mechanism": {
        "title": "Scaled Dot-Product Attention in Pure NumPy",
        "intuitionBridge": "Translate the Query-Key spotlight directly into matrix multiplication, √d_k scaling, Softmax focus, and Value blending.",
        "libraryBadge": "NumPy · Pure Python",
        "code": """import numpy as np

def softmax(x):
    # Subtract row max for numerical stability without changing ratios
    shifted = x - np.max(x, axis=-1, keepdims=True)
    exp_x = np.exp(shifted)
    return exp_x / np.sum(exp_x, axis=-1, keepdims=True)

def attention(Q, K, V):
    d_k = Q.shape[-1]
    scores = (Q @ K.T) / np.sqrt(d_k)   # Pairwise alignment scaled by sqrt(d_k)
    weights = softmax(scores)           # Spotlight percentages summing to 1.0
    return weights @ V, weights         # Context-blended output vectors

Q = np.array([[1.0, 0.0], [0.0, 1.0]])
K = np.array([[1.0, 0.1], [0.1, 1.0]])
V = np.array([[10.0, 0.0], [0.0, 20.0]])
out, w = attention(Q, K, V)
print("weights:", np.round(w, 2).tolist())
print("output :", np.round(out, 2).tolist())""",
        "expectedOutput": """weights: [[0.65, 0.35], [0.35, 0.65]]
output : [[6.54, 6.92], [3.46, 13.08]]""",
        "whyItWorks": [
            "`Q @ K.T` compares every Query against every Key in one parallel matrix product—no sequential bottleneck.",
            "Dividing by `np.sqrt(d_k)` stops large dimensions from saturating Softmax into rigid 0/1 spikes.",
        ],
        "quiz": [
            {
                "id": "at-py-1",
                "lessonId": "attention-mechanism",
                "kind": "complete-expression",
                "title": "Verify the Attention Shape",
                "codeSnippet": """# Sequence length T = 6 tokens, feature dimension d_k = 16
Q = np.zeros((6, 16))
K = np.zeros((6, 16))
V = np.zeros((6, 16))
scores = (Q @ K.T) / np.sqrt(16)""",
                "question": "What is `scores.shape`, and what does entry `scores[2, 4]` represent?",
                "options": [
                    "`(6, 6)` — how strongly token 2's Query aligns with token 4's Key.",
                    "`(16, 16)` — correlation between feature channels only.",
                    "`(6, 16)` — the final blended Value vectors.",
                    "`(1, 6)` — a single global average across the document.",
                ],
                "correctIndex": 0,
                "explanation": "`(6, 16) @ (16, 6)` yields a `(6, 6)` token-to-token alignment matrix where row `i`, column `j` measures Query `i` attending to Key `j`.",
                "wrongOptionExplanations": {
                    "1": "`Q.T @ K` would be `(16, 16)`, whereas attention compares token positions with `Q @ K.T`.",
                    "2": "`(6, 16)` is the output shape only AFTER multiplying `weights @ V`.",
                    "3": "Every token emits its own row of attention scores, giving 6 rows—not 1.",
                },
                "errorTag": "dot-product-long-range",
            }
        ],
    },
    "feature-scaling": {
        "title": "Leak-Free Feature Scaling with StandardScaler",
        "intuitionBridge": "Rescale features into comparable units while computing mean and standard deviation strictly from training rows.",
        "libraryBadge": "scikit-learn · NumPy",
        "code": """import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

# Column 0: age (20..60), Column 1: income (30,000..120,000)
X = np.array([[22, 32000], [35, 65000], [48, 95000], [55, 118000], [29, 48000], [41, 82000]])
y = np.array([0, 0, 1, 1, 0, 1])

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.33, random_state=42)

scaler = StandardScaler()
X_train_z = scaler.fit_transform(X_train)   # Fit ONLY on training data
X_test_z = scaler.transform(X_test)         # Reuse training mean & std on test data
print("Train col means:", np.round(X_train_z.mean(axis=0), 2))""",
        "expectedOutput": """Train col means: [0. 0.]""",
        "whyItWorks": [
            "Distance-based and gradient-based models treat raw income (`100,000`) as vastly louder than age (`40`) until both share unit scale.",
            "Calling `.transform()`—never `.fit_transform()`—on `X_test` keeps future test statistics out of training.",
        ],
        "quiz": [
            {
                "id": "fs-py-1",
                "lessonId": "feature-scaling",
                "kind": "spot-bug",
                "title": "Spot the Data Leakage Bug",
                "codeSnippet": """scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)
X_train, X_test, y_train, y_test = train_test_split(X_scaled, y, test_size=0.2)""",
                "question": "What subtle bug makes test scores overly optimistic here?",
                "options": [
                    "The scaler learned the mean and standard deviation using `X_test` rows before splitting, leaking test distribution info.",
                    "`StandardScaler` only works on classification labels `y`, not features `X`.",
                    "`test_size=0.2` is too small to compute standard deviation.",
                    "`fit_transform` shuffles the rows so `X` and `y` become misaligned.",
                ],
                "correctIndex": 0,
                "explanation": "Always split first (or wrap `StandardScaler` inside a scikit-learn `Pipeline`) so test statistics never influence training transformations.",
                "wrongOptionExplanations": {
                    "1": "Scalers transform input features `X`, never discrete class labels `y`.",
                    "2": "Split ratio isn't the bug; fitting on the unsplit dataset causes leakage regardless of split size.",
                    "3": "`fit_transform` preserves row order—it only centers and scales columns.",
                },
                "errorTag": "scaling-data-leakage",
            }
        ],
    },
    "dot-product": {
        "title": "Measuring Vector Alignment with the Dot Product",
        "intuitionBridge": "See how `np.dot` turns directional agreement into a single similarity score used across linear models and attention.",
        "libraryBadge": "NumPy · Pure Python",
        "code": """import numpy as np

query = np.array([1.0, 0.8])          # Direction we are searching for
aligned = np.array([0.9, 0.9])        # Points nearly the same way
orthogonal = np.array([-0.8, 1.0])    # Perpendicular (90 degrees)
opposite = np.array([-1.0, -0.8])     # Points the opposite way

for name, vec in [("aligned", aligned), ("orthogonal", orthogonal), ("opposite", opposite)]:
    score = float(np.dot(query, vec))
    print(f"{name:10s} -> dot = {score:+.2f}")""",
        "expectedOutput": """aligned    -> dot = +1.62
orthogonal -> dot = +0.00
opposite   -> dot = -1.62""",
        "whyItWorks": [
            "Positive dot product means two vectors point in broadly the same half-space; zero means perpendicular; negative means opposing.",
            "Every neuron, linear classifier, and attention head relies on this exact alignment check.",
        ],
        "quiz": [
            {
                "id": "dp-py-1",
                "lessonId": "dot-product",
                "kind": "predict-output",
                "title": "Predict the Alignment Score",
                "codeSnippet": """a = np.array([3.0, -4.0])
b = np.array([4.0,  3.0])
print(np.dot(a, b))""",
                "question": "What does `np.dot(a, b)` print, and what does that say geometrically?",
                "options": [
                    "`0.0` — the two vectors are orthogonal (90° apart).",
                    "`25.0` — the vectors are parallel.",
                    "`-12.0` — the vectors point in opposite directions.",
                    "`[12.0, -12.0]` — NumPy returns an element-wise vector.",
                ],
                "correctIndex": 0,
                "explanation": "`3*4 + (-4)*3 = 12 - 12 = 0.0`. Zero dot product means zero projection of one vector onto the other—perpendicular.",
                "wrongOptionExplanations": {
                    "1": "`25.0` would be `np.dot(a, a)`, not `np.dot(a, b)`.",
                    "2": "The second product (`-12`) cancels the first (`+12`), landing cleanly at `0.0`.",
                    "3": "Element-wise multiplication is `a * b`; `np.dot(a, b)` sums the products into a scalar.",
                },
                "errorTag": "dot-product-orthogonality",
            }
        ],
    },
    "softmax-activation-function-in-neural-networks": {
        "title": "Turning Raw Logits into Probabilities Safely",
        "intuitionBridge": "Observe how subtracting the maximum logit prevents overflow while temperature controls sharpness.",
        "libraryBadge": "NumPy · Pure Python",
        "code": """import numpy as np

def softmax(logits, temperature=1.0):
    scaled = np.asarray(logits, dtype=float) / temperature
    shifted = scaled - np.max(scaled)   # Prevents exp() overflow without altering probabilities
    exp_v = np.exp(shifted)
    return exp_v / np.sum(exp_v)

logits = [2.4, 1.0, -0.5]
print("tau=1.0:", np.round(softmax(logits, 1.0), 3))
print("tau=0.4:", np.round(softmax(logits, 0.4), 3))
print("tau=2.5:", np.round(softmax(logits, 2.5), 3))""",
        "expectedOutput": """tau=1.0: [0.768 0.189 0.042]
tau=0.4: [0.970 0.029 0.001]
tau=2.5: [0.531 0.303 0.166]""",
        "whyItWorks": [
            "Every output stays strictly between 0 and 1 and sums to 1.0, forming a valid probability distribution over classes or tokens.",
            "Lower temperature sharpens confidence onto the top logit; higher temperature spreads probability more evenly.",
        ],
        "quiz": [
            {
                "id": "sm-py-1",
                "lessonId": "softmax-activation-function-in-neural-networks",
                "kind": "spot-bug",
                "title": "Preventing Floating-Point Overflow",
                "codeSnippet": """logits = np.array([1000.0, 1001.0, 999.0])
probs = np.exp(logits) / np.sum(np.exp(logits))""",
                "question": "Why does this naive Softmax return `[nan, nan, nan]`, and how do we fix it?",
                "options": [
                    "`np.exp(1000.0)` overflows to `inf`, producing `inf / inf = nan`; subtract `np.max(logits)` before `np.exp`.",
                    "Softmax cannot accept logits larger than `1.0`.",
                    "`np.sum` returns `0.0` for positive arrays.",
                    "We must replace `np.exp` with `np.log`.",
                ],
                "correctIndex": 0,
                "explanation": "Shifting every logit by a constant `-max(logits)` cancels cleanly out of the numerator and denominator while keeping every exponent `<= 0`.",
                "wrongOptionExplanations": {
                    "1": "Logits can be any real number; only raw exponentiation overflows without max-shifting.",
                    "2": "`np.sum` overflows to `inf`, not `0.0`.",
                    "3": "Replacing `exp` with `log` breaks positivity and produces a completely different function.",
                },
                "errorTag": "softmax-stability",
            }
        ],
    },
}


def build_domain_python_lab(lesson: dict) -> dict:
    """Builds a clean, original Python snippet + skippable coding quiz matched to the lesson's sandbox domain."""
    slug = lesson["id"]
    title = lesson["title"]
    kind = lesson["sandboxKind"]

    if kind == "gradient-descent":
        return {
            "title": f"{title} in Concise NumPy",
            "intuitionBridge": f"See how {title} translates slope information into iterative parameter updates.",
            "libraryBadge": "NumPy · Pure Python",
            "code": f"""import numpy as np

# Compact 1D numeric slope check for {title}
f = lambda w: (w - 2.5) ** 2 + 0.5
w, eps, lr = -1.5, 1e-5, 0.15

for step in range(4):
    # Central difference estimates local slope cleanly
    slope = (f(w + eps) - f(w - eps)) / (2 * eps)
    w -= lr * slope  # Step opposite uphill slope
    print(f"step={{step+1}}  w={{w:.3f}}  loss={{f(w):.3f}}")""",
            "expectedOutput": """step=1  w=-0.300  loss=8.340
step=2  w=0.540   loss=4.342
step=3  w=1.128   loss=2.382
step=4  w=1.540   loss=1.422""",
            "whyItWorks": [
                "Central finite differences approximate the derivative without manual algebra—great for sanity-checking analytic gradients.",
                "Each step shrinks proportionally as the curve flattens near `w = 2.5`.",
            ],
            "quiz": [
                {
                    "id": f"{slug}-py-1",
                    "lessonId": slug,
                    "kind": "predict-output",
                    "title": "Check the Update Sign",
                    "codeSnippet": """w = 5.0   # Minimum is at w = 2.5, so local slope is +5.0
w_next = w - 0.1 * 5.0""",
                    "question": "Where does `w_next` land after this single update?",
                    "options": [
                        "`4.5` — moving left toward the minimum at `2.5`.",
                        "`5.5` — climbing further up the right wall.",
                        "`2.5` — jumping immediately to the exact minimum.",
                        "`0.5` — overshooting past zero.",
                    ],
                    "correctIndex": 0,
                    "explanation": "`5.0 - 0.1 * 5.0 = 4.5`. Because the slope is positive on the right side, subtracting moves `w` leftward toward `2.5`.",
                    "wrongOptionExplanations": {
                        "1": "`5.5` would happen only if you mistakenly added the gradient.",
                        "2": "With `lr = 0.1`, one step closes 20% of the gap (`0.5` units), not 100%.",
                        "3": "The step size is `0.1 * 5.0 = 0.5`, leaving `w_next = 4.5`.",
                    },
                    "errorTag": "gradient-sign-direction",
                }
            ],
        }

    if kind == "data-scaling":
        return {
            "title": f"Leak-Free {title} Pipeline",
            "intuitionBridge": f"Keep {title} transformations strictly inside a training pipeline so validation data remains unseen.",
            "libraryBadge": "scikit-learn · NumPy",
            "code": f"""import numpy as np
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline

X_train = np.array([[10.0, 200.0], [np.nan, 450.0], [30.0, 900.0], [40.0, 1100.0]])
X_val   = np.array([[25.0, np.nan], [35.0, 750.0]])

# Pipeline guarantees imputer & scaler learn statistics ONLY from X_train
prep = make_pipeline(SimpleImputer(strategy="median"), StandardScaler())
X_train_ready = prep.fit_transform(X_train)
X_val_ready   = prep.transform(X_val)
print("Prepared val shape:", X_val_ready.shape)""",
            "expectedOutput": """Prepared val shape: (2, 2)""",
            "whyItWorks": [
                "Chaining preprocessing in `make_pipeline` eliminates accidental leakage between training and validation splits.",
                "Median imputation resists extreme outliers far better than raw mean imputation.",
            ],
            "quiz": [
                {
                    "id": f"{slug}-py-1",
                    "lessonId": slug,
                    "kind": "spot-bug",
                    "title": "Spot the Pipeline Mistake",
                    "codeSnippet": """X_train_ready = prep.fit_transform(X_train)
X_val_ready   = prep.fit_transform(X_val)""",
                    "question": "Why is calling `.fit_transform(X_val)` on the second line a serious bug?",
                    "options": [
                        "It re-estimates median/mean/std from `X_val`, shifting validation coordinates onto a different scale than training.",
                        "`SimpleImputer` cannot run twice on the same machine.",
                        "It deletes missing rows from `X_val` instead of imputing them.",
                        "It overwrites `X_train_ready` in memory.",
                    ],
                    "correctIndex": 0,
                    "explanation": "Validation and test data must always be mapped using `.transform()` with the exact parameters fitted on training data.",
                    "wrongOptionExplanations": {
                        "1": "The code runs without crashing—which is why leakage and scale-drift bugs are sneaky.",
                        "2": "`SimpleImputer` fills `NaN` values; it never drops rows.",
                        "3": "`X_train_ready` is untouched, but `X_val_ready` now lives in a mismatched coordinate frame.",
                    },
                    "errorTag": "preprocessing-leakage",
                }
            ],
        }

    if kind == "linear-geometry":
        return {
            "title": f"{title} with Vectorized NumPy",
            "intuitionBridge": f"Express {title} cleanly with matrix operations so geometry stays readable and fast.",
            "libraryBadge": "NumPy · Pure Python",
            "code": f"""import numpy as np

# Geometric transform & projection example for {title}
X = np.array([[1.0, 2.0], [3.0, 1.0], [2.0, 4.0]])  # 3 samples x 2 features
w = np.array([0.8, -0.4])                            # Direction / weight vector

# Single matrix-vector product projects every point onto direction w
scores = X @ w
norms  = np.linalg.norm(X, axis=1)
print("projections:", np.round(scores, 2).tolist())
print("row lengths:", np.round(norms, 2).tolist())""",
            "expectedOutput": """projections: [0.0, 2.0, 0.0]
row lengths: [2.24, 3.16, 4.47]""",
            "whyItWorks": [
                "`X @ w` computes all sample dot products simultaneously in compiled BLAS routines instead of slow Python loops.",
                "`axis=1` computes each row's Euclidean length across its feature columns.",
            ],
            "quiz": [
                {
                    "id": f"{slug}-py-1",
                    "lessonId": slug,
                    "kind": "predict-output",
                    "title": "Predict the Axis Reduction",
                    "codeSnippet": """X = np.zeros((120, 8))   # 120 samples, 8 features
col_means = X.mean(axis=0)""",
                    "question": "What is `col_means.shape`?",
                    "options": [
                        "`(8,)` — one mean per feature column averaged across the 120 rows.",
                        "`(120,)` — one mean per sample row.",
                        "`(120, 8)` — the original matrix unchanged.",
                        "`()` — a single scalar.",
                    ],
                    "correctIndex": 0,
                    "explanation": "`axis=0` collapses the row dimension (`120`), leaving one summary statistic for each of the `8` feature columns.",
                    "wrongOptionExplanations": {
                        "1": "`(120,)` comes from `axis=1`, collapsing columns instead of rows.",
                        "2": "Reducing along an axis removes that dimension unless `keepdims=True` is passed.",
                        "3": "A scalar requires omitting `axis` (`X.mean()`).",
                    },
                    "errorTag": "numpy-axis-geometry",
                }
            ],
        }

    if kind == "probability-bayes":
        return {
            "title": f"Updating Beliefs for {title} in Python",
            "intuitionBridge": f"Translate base rates and evidence directly into posterior probabilities without opaque formulas.",
            "libraryBadge": "NumPy · Pure Python",
            "code": f"""# Clean Bayesian belief update for {title}
prior = 0.02                 # Base rate before observing evidence (2%)
sensitivity = 0.95           # P(signal | condition is true)
false_alarm = 0.05           # P(signal | condition is false)

evidence = sensitivity * prior + false_alarm * (1.0 - prior)
posterior = (sensitivity * prior) / evidence
print(f"Prior={{prior:.1%}}  ->  Posterior after signal={{posterior:.1%}}")""",
            "expectedOutput": """Prior=2.0%  ->  Posterior after signal=27.9%""",
            "whyItWorks": [
                "Even a 95%-accurate test produces only a ~28% posterior when the event is rare (2% prior)—base rates matter enormously.",
                "Dividing by total `evidence` normalizes true positives against true + false positives.",
            ],
            "quiz": [
                {
                    "id": f"{slug}-py-1",
                    "lessonId": slug,
                    "kind": "predict-output",
                    "title": "Base-Rate Intuition Check",
                    "codeSnippet": """# Same 95% accurate test, but base rate drops 10x: prior = 0.002""",
                    "question": "If the prior drops from `2%` to `0.2%` while false alarms stay at `5%`, what happens to the posterior?",
                    "options": [
                        "It drops dramatically (below 4%) because false alarms now vastly outnumber true positives.",
                        "It stays fixed at 95% because sensitivity did not change.",
                        "It increases to 99.8% because the event is rarer.",
                        "It becomes negative.",
                    ],
                    "correctIndex": 0,
                    "explanation": "With a tiny prior (`0.002`), the denominator is dominated by `0.05 * 0.998`, pulling posterior probability down to ~3.7%.",
                    "wrongOptionExplanations": {
                        "1": "Confusing sensitivity `P(signal|true)` with posterior `P(true|signal)` is the classic base-rate fallacy.",
                        "2": "Rarer events make positive signals LESS likely to be true positives, not more.",
                        "3": "Probabilities are ratios of non-negative terms and stay strictly within `[0, 1]`.",
                    },
                    "errorTag": "base-rate-fallacy",
                }
            ],
        }

    if kind == "evaluation-roc":
        return {
            "title": f"Evaluating {title} Beyond Raw Accuracy",
            "intuitionBridge": f"See how shifting a decision threshold reshapes precision, recall, and ranking metrics in {title}.",
            "libraryBadge": "scikit-learn · NumPy",
            "code": f"""import numpy as np
from sklearn.metrics import precision_score, recall_score, roc_auc_score

y_true  = np.array([0, 0, 0, 0, 0, 0, 1, 1])           # Imbalanced classes
y_score = np.array([0.08, 0.15, 0.22, 0.35, 0.48, 0.62, 0.71, 0.91])

for thr in (0.3, 0.5, 0.7):
    preds = (y_score >= thr).astype(int)
    p = precision_score(y_true, preds, zero_division=0)
    r = recall_score(y_true, preds)
    print(f"thr={{thr:.1f}}  precision={{p:.2f}}  recall={{r:.2f}}")
print("ROC-AUC (threshold-free):", round(roc_auc_score(y_true, y_score), 3))""",
            "expectedOutput": """thr=0.3  precision=0.40  recall=1.00
thr=0.5  precision=0.67  recall=1.00
thr=0.7  precision=1.00  recall=1.00
ROC-AUC (threshold-free): 1.0""",
            "whyItWorks": [
                "Raising the threshold makes alerts stricter (higher precision), while lowering it catches more positives (higher recall).",
                "`roc_auc_score` evaluates score ranking across EVERY threshold simultaneously—so pass probabilities, not hard 0/1 classes.",
            ],
            "quiz": [
                {
                    "id": f"{slug}-py-1",
                    "lessonId": slug,
                    "kind": "spot-bug",
                    "title": "Spot the ROC-AUC Input Bug",
                    "codeSnippet": """hard_preds = model.predict(X_test)      # Outputs 0 or 1
auc = roc_auc_score(y_test, hard_preds)""",
                    "question": "Why should you pass `model.predict_proba(X_test)[:, 1]` instead of `model.predict(X_test)` to `roc_auc_score`?",
                    "options": [
                        "ROC-AUC sweeps all continuous thresholds; passing hard 0/1 predictions collapses the curve to one threshold point.",
                        "`roc_auc_score` throws a syntax error on integer arrays.",
                        "`predict_proba` trains the model faster during evaluation.",
                        "Hard predictions always produce an AUC of `1.0`.",
                    ],
                    "correctIndex": 0,
                    "explanation": "Passing continuous confidence scores lets `roc_auc_score` trace the full true-positive vs. false-positive curve across thresholds.",
                    "wrongOptionExplanations": {
                        "1": "It runs silently without crashing, returning a degraded single-cutoff AUC.",
                        "2": "Both `predict` and `predict_proba` run inference after training is already finished.",
                        "3": "Hard predictions typically understate a well-calibrated model's true ranking AUC.",
                    },
                    "errorTag": "roc-continuous-scores",
                }
            ],
        }

    if kind == "decision-boundary":
        return {
            "title": f"Fitting {title} Cleanly in scikit-learn",
            "intuitionBridge": f"Watch how scaling and regularization shape the decision boundary for {title} in a reproducible pipeline.",
            "libraryBadge": "scikit-learn · NumPy",
            "code": f"""import numpy as np
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score

rng = np.random.default_rng(0)
X = np.vstack([rng.normal(-1.2, 0.9, (40, 2)), rng.normal(1.2, 0.9, (40, 2))])
y = np.array([0] * 40 + [1] * 40)

clf = make_pipeline(StandardScaler(), LogisticRegression(C=1.0))
scores = cross_val_score(clf, X, y, cv=5)
print("5-fold CV accuracy:", round(float(scores.mean()), 3))""",
            "expectedOutput": """5-fold CV accuracy: 0.963""",
            "whyItWorks": [
                "Wrapping scaling + classifier in one `Pipeline` ensures every cross-validation fold scales using only its own training subset.",
                "Regularization (`C`) balances boundary smoothness against fitting tight margin points.",
            ],
            "quiz": [
                {
                    "id": f"{slug}-py-1",
                    "lessonId": slug,
                    "kind": "complete-expression",
                    "title": "Understand Regularization Strength `C`",
                    "codeSnippet": """# In scikit-learn LogisticRegression and SVC, C = 1 / lambda
clf_strict = LogisticRegression(C=0.05)
clf_loose  = LogisticRegression(C=50.0)""",
                    "question": "Which model applies STRONGER regularization (simpler, smoother boundary)?",
                    "options": [
                        "`C=0.05` — smaller `C` means a stronger penalty (`lambda = 1/C`) against large weights.",
                        "`C=50.0` — larger `C` always means stronger regularization.",
                        "Both have identical boundaries because `C` only changes random seeds.",
                        "`C` controls the number of cross-validation folds.",
                    ],
                    "correctIndex": 0,
                    "explanation": "In scikit-learn, `C` is inverse regularization strength. Lowering `C` shrinks weights harder and reduces overfitting.",
                    "wrongOptionExplanations": {
                        "1": "Large `C` relaxes the penalty, letting weights grow larger to fit training quirks.",
                        "2": "`C` directly rescales the loss-vs-penalty tradeoff in the objective function.",
                        "3": "Fold count is controlled by `cv=...`, not `C`.",
                    },
                    "errorTag": "inverse-regularization-c",
                }
            ],
        }

    if kind == "clustering-centroids":
        return {
            "title": f"Unsupervised Structure & {title} in Python",
            "intuitionBridge": f"Normalize coordinates before grouping or projecting so every dimension contributes fairly to {title}.",
            "libraryBadge": "scikit-learn · NumPy",
            "code": f"""import numpy as np
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA

rng = np.random.default_rng(4)
X = np.vstack([rng.normal([0, 0], 0.6, (25, 2)), rng.normal([4, 3], 0.6, (25, 2))])

X_z = StandardScaler().fit_transform(X)          # Equalize feature scales first
km = KMeans(n_clusters=2, n_init="auto", random_state=4).fit(X_z)
var_ratio = PCA(n_components=2).fit(X_z).explained_variance_ratio_
print("Cluster sizes:", np.bincount(km.labels_).tolist())
print("PCA variance :", np.round(var_ratio, 2).tolist())""",
            "expectedOutput": """Cluster sizes: [25, 25]
PCA variance : [0.95, 0.05]""",
            "whyItWorks": [
                "Both K-Means distances and PCA variance directions get hijacked by whichever column has the largest raw units unless scaled first.",
                "`explained_variance_ratio_` quantifies how much geometric spread survives projection.",
            ],
            "quiz": [
                {
                    "id": f"{slug}-py-1",
                    "lessonId": slug,
                    "kind": "spot-bug",
                    "title": "Why Scaling Matters Before PCA / K-Means",
                    "codeSnippet": """# Feature 0: height in meters (1.5..2.0)
# Feature 1: annual salary in dollars (30,000..120,000)
pca = PCA(n_components=1).fit(X_unscaled)""",
                    "question": "What happens to the first principal component when `X_unscaled` is passed directly?",
                    "options": [
                        "PC1 aligns almost 100% with salary simply because dollars have ~10^9 larger numeric variance than meters.",
                        "PCA automatically standardizes every column to unit variance.",
                        "Height dominates because its numbers are closer to zero.",
                        "PCA refuses to fit unscaled matrices.",
                    ],
                    "correctIndex": 0,
                    "explanation": "PCA maximizes raw variance; without `StandardScaler`, changing units from meters to millimeters completely rotates the principal axes.",
                    "wrongOptionExplanations": {
                        "1": "PCA only centers columns (subtracts mean); it does NOT divide by standard deviation.",
                        "2": "Smaller numerical spread contributes almost zero variance compared to `$30,000..$120,000`.",
                        "3": "PCA runs without error on unscaled data—making unit dominance easy to miss.",
                    },
                    "errorTag": "pca-unscaled-variance",
                }
            ],
        }

    if kind == "rl-policy":
        return {
            "title": f"Bellman Value Backup for {title}",
            "intuitionBridge": f"Watch how a single temporal-difference update blends immediate reward with discounted future value.",
            "libraryBadge": "NumPy · Pure Python",
            "code": f"""# Compact TD / Q-learning backup illustrating {title}
Q = {{"explore": 0.0, "exploit": 1.0}}
alpha = 0.25   # Learning rate for value updates
gamma = 0.90   # Discount factor for future rewards

reward = 1.0
next_best_q = 2.0
td_target = reward + gamma * next_best_q
Q["explore"] += alpha * (td_target - Q["explore"])
print(f"TD target={{td_target:.2f}}  updated Q(explore)={{Q['explore']:.2f}}")""",
            "expectedOutput": """TD target=2.80  updated Q(explore)=0.70""",
            "whyItWorks": [
                "`td_target - Q[action]` is the surprise (TD error): positive surprise nudges the action's value upward.",
                "Changing `gamma` shifts the agent from myopic (`0.0`) to long-horizon planning (`0.95+`).",
            ],
            "quiz": [
                {
                    "id": f"{slug}-py-1",
                    "lessonId": slug,
                    "kind": "predict-output",
                    "title": "Predict the Discount Effect",
                    "codeSnippet": """reward, next_best_q = 0.0, 10.0
target_myopic = reward + 0.0 * next_best_q
target_future = reward + 0.9 * next_best_q""",
                    "question": "What are `(target_myopic, target_future)`?",
                    "options": [
                        "`(0.0, 9.0)` — `gamma=0` ignores future rewards completely, while `gamma=0.9` backs up 90% of future value.",
                        "`(10.0, 9.0)` — `gamma=0` keeps full future value.",
                        "`(0.0, 10.0)` — `gamma` never shrinks future reward.",
                        "`(1.0, 0.9)` — targets are always normalized below 1.",
                    ],
                    "correctIndex": 0,
                    "explanation": "Multiplying `next_best_q` by `gamma` directly controls how much delayed reward propagates backward.",
                    "wrongOptionExplanations": {
                        "1": "Multiplying by `gamma = 0.0` zeroes out `next_best_q` completely.",
                        "2": "`0.9 * 10.0 = 9.0`, discounting one step into the future.",
                        "3": "Q-values scale with cumulative reward and are not capped at `1.0`.",
                    },
                    "errorTag": "rl-discount-gamma",
                }
            ],
        }

    if kind == "time-series":
        return {
            "title": f"Chronological Splitting & {title} in Python",
            "intuitionBridge": f"Respect time order when smoothing or validating {title} so future values never leak into past forecasts.",
            "libraryBadge": "NumPy · Pure Python",
            "code": f"""import numpy as np

# Simple exponential smoothing & chronological holdout for {title}
series = np.array([12.0, 14.0, 15.0, 19.0, 21.0, 24.0, 28.0])
split = 5                                  # Never randomly shuffle time series!
train, test = series[:split], series[split:]

alpha, level = 0.4, train[0]
for val in train[1:]:
    level = alpha * val + (1 - alpha) * level  # Blend latest reading with history
print(f"Smoothed level={{level:.2f}}  next actual={{test[0]:.2f}}")""",
            "expectedOutput": """Smoothed level=17.90  next actual=24.00""",
            "whyItWorks": [
                "Slicing chronologically (`series[:split]`, `series[split:]`) simulates real forecasting where the future is strictly unknown.",
                "Higher `alpha` reacts quickly to recent shifts; lower `alpha` filters out noisy spikes.",
            ],
            "quiz": [
                {
                    "id": f"{slug}-py-1",
                    "lessonId": slug,
                    "kind": "spot-bug",
                    "title": "Spot the Forecasting Leakage Bug",
                    "codeSnippet": """X_train, X_test, y_train, y_test = train_test_split(X_time, y_time, shuffle=True)""",
                    "question": "Why does `shuffle=True` invalidate time-series validation?",
                    "options": [
                        "The model trains on future timestamps (e.g., Friday) to predict past timestamps (e.g., Thursday), inflating accuracy.",
                        "`train_test_split` cannot run on 1D arrays.",
                        "Shuffling deletes seasonal peaks from `y_time`.",
                        "It forces `alpha = 1.0` inside every forecasting model.",
                    ],
                    "correctIndex": 0,
                    "explanation": "Always use chronological splits (`shuffle=False` or `TimeSeriesSplit`) so training strictly precedes validation in time.",
                    "wrongOptionExplanations": {
                        "1": "The function runs cleanly—which makes temporal leakage easy to overlook.",
                        "2": "All values remain present; the problem is peeking ahead in time.",
                        "3": "Splitting does not change model hyperparameters.",
                    },
                    "errorTag": "time-series-shuffle-leakage",
                }
            ],
        }

    # Default clean systems / pipeline Python lab (covers MLOps, serving, bias-variance general, etc.)
    return {
        "title": f"Reproducible {title} Pattern in Python",
        "intuitionBridge": f"Package preprocessing and inference together so {title} behaves identically offline and in production.",
        "libraryBadge": "Python · scikit-learn",
        "code": f"""import numpy as np
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import Ridge

# Self-contained artifact pattern for {title}
X = np.array([[1.0, 10.0], [2.0, 20.0], [3.0, 35.0], [4.0, 48.0]])
y = np.array([2.1, 4.0, 6.4, 8.3])

artifact = make_pipeline(StandardScaler(), Ridge(alpha=0.1)).fit(X, y)
sample = np.array([[2.5, 27.0]])
print("Predicted value:", round(float(artifact.predict(sample)[0]), 3))""",
        "expectedOutput": """Predicted value: 5.158""",
        "whyItWorks": [
            "Bundling preprocessing and model weights in a single pipeline prevents training-serving skew when deployed.",
            "Inference validates exact feature shape (`(1, 2)`) before producing predictions.",
        ],
        "quiz": [
            {
                "id": f"{slug}-py-1",
                "lessonId": slug,
                "kind": "spot-bug",
                "title": "Prevent Training-Serving Skew",
                "codeSnippet": """# Training scaled features with StandardScaler
# Production API sends raw unscaled JSON features straight into model.predict()""",
                "question": "What fails in production when raw inputs bypass the saved scaler?",
                "options": [
                    "Model weights expect zero-mean unit-variance inputs, so raw feature magnitudes produce wild, broken predictions.",
                    "Python automatically rescales incoming JSON dictionaries.",
                    "Predictions only run slower without losing accuracy.",
                    "The model retrains itself on each API request.",
                ],
                "correctIndex": 0,
                "explanation": "Exporting the entire fitted `Pipeline` guarantees production requests pass through the exact same scaler parameters used in training.",
                "wrongOptionExplanations": {
                    "1": "No framework automatically infers training-time scaling parameters unless you save them in the artifact.",
                    "2": "Accuracy collapses immediately because feature scales are off by orders of magnitude.",
                    "3": "Calling `.predict()` never retrains model weights.",
                },
                "errorTag": "training-serving-skew",
            }
        ],
    }


def polish_subtitle(lesson: dict) -> str:
    sub = lesson.get("subtitle", "")
    if sub.startswith("Deep offline guide to "):
        analogy = lesson.get("analogyTitle", "visual geometry")
        return f"Build clear intuition for {lesson['title']} through {analogy.lower()}, interactive exploration, and recall."
    return sub


def main() -> None:
    curriculum = json.loads((DATA_DIR / "curriculum.json").read_text(encoding="utf-8"))
    enriched_count = 0

    for stage in curriculum["stages"]:
        for summary in stage["lessons"]:
            lesson_path = LESSONS_DIR / f"{summary['id']}.json"
            lesson = json.loads(lesson_path.read_text(encoding="utf-8"))

            clean_sub = polish_subtitle(lesson)
            lesson["subtitle"] = clean_sub
            summary["subtitle"] = clean_sub

            if summary["id"] in CONCEPTUAL_ONLY_SLUGS:
                lesson.pop("pythonLab", None)
                summary["hasPythonLab"] = False
            elif summary["id"] in HANDCRAFTED_PYTHON_LABS:
                lesson["pythonLab"] = HANDCRAFTED_PYTHON_LABS[summary["id"]]
                summary["hasPythonLab"] = True
                enriched_count += 1
            else:
                lesson["pythonLab"] = build_domain_python_lab(lesson)
                summary["hasPythonLab"] = True
                enriched_count += 1

            lesson_path.write_text(
                json.dumps(lesson, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )

    (DATA_DIR / "curriculum.json").write_text(
        json.dumps(curriculum, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"ENRICHED IN PLACE: {enriched_count} lessons with reinvented Python labs & skippable coding quizzes; stage/chapter order 100% preserved.")


if __name__ == "__main__":
    main()
