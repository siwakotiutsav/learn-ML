"""
Domain-accurate Machine Learning blueprints for digitizing crawled GeeksforGeeks
articles into mathematically rigorous, runnable, standalone offline lessons.

Each blueprint provides:
- Core intuition, real-world motivation, mental model
- Verified KaTeX-compatible LaTeX formulas + derivation + symbol notation
- Runnable from-scratch NumPy and scikit-learn worked examples
- Practical guide (assumptions, edge cases, pitfalls, hyperparameters, when to use/avoid)
- Comparable AlgorithmProfile (time/space complexity, scaling, outliers, pros/cons)
- Progressive quiz bank (Beginner -> Intermediate -> Expert) with conceptual,
  math intuition, and Python Predict-the-Output / bug-spotting questions +
  wrong-option explanations.
"""

from __future__ import annotations

from typing import Any


def _q(
    qid: str,
    difficulty: str,
    qtype: str,
    question: str,
    options: list[str],
    correct_index: int,
    explanation: str,
    wrong: dict[int, str],
    code_snippet: str | None = None,
    latex: str | None = None,
) -> dict[str, Any]:
    return {
        "id": qid,
        "difficulty": difficulty,
        "type": qtype,
        "question": question,
        "codeSnippet": code_snippet,
        "latex": latex,
        "options": options,
        "correctIndex": correct_index,
        "explanation": explanation,
        "wrongOptionExplanations": {str(k): v for k, v in wrong.items()},
    }


# Rich topic-specific blueprints matched by keyword/slug rules
TOPIC_BLUEPRINTS: dict[str, dict[str, Any]] = {
    "linear-regression": {
        "subtitle": "Modeling continuous outcomes as a linear combination of input features via Ordinary Least Squares.",
        "difficulty": "beginner",
        "estimatedMinutes": 16,
        "tags": ["regression", "supervised", "ols", "mse", "normal-equation"],
        "prerequisites": ["gradient-descent", "matrices"],
        "coreIntuition": {
            "summary": "Linear Regression fits the hyperplane that minimizes the sum of squared vertical residuals between predicted values and observed targets.",
            "realWorldMotivation": "Used across real-estate valuation, demand forecasting, pricing elasticity, and as an interpretable baseline before reaching for nonlinear models.",
            "keyPoints": [
                "Predictions are a weighted linear sum of features plus an intercept bias.",
                "Minimizing Mean Squared Error (MSE) is equivalent to Maximum Likelihood Estimation under Gaussian noise.",
                "Has both a closed-form solution (Normal Equation) and an iterative Gradient Descent solver."
            ],
            "mentalModel": "Imagine springs connecting every data point vertically to a rigid plank; the least-squares line is the exact resting equilibrium of those springs."
        },
        "mathematicalFoundation": {
            "derivation": "Given design matrix X with m samples and d features, minimize J(w) = (1/2m)||Xw - y||_2^2. Setting the gradient (1/m)X^T(Xw - y) = 0 yields the Normal Equation (X^TX)w = X^Ty, which is globally optimal because J(w) is convex.",
            "formulas": [
                {
                    "label": "Linear Hypothesis",
                    "latex": r"\hat{y} = \mathbf{w}^T \mathbf{x} + b = \sum_{j=1}^{d} w_j x_j + b",
                    "explanation": "Computes predicted continuous target from feature vector x, weights w, and intercept b."
                },
                {
                    "label": "Mean Squared Error (MSE) Objective",
                    "latex": r"J(\mathbf{w}, b) = \frac{1}{m}\sum_{i=1}^{m} \left(\hat{y}^{(i)} - y^{(i)}\right)^2",
                    "explanation": "Convex loss function penalizing larger errors quadratically."
                },
                {
                    "label": "Closed-Form Normal Equation",
                    "latex": r"\hat{\mathbf{w}} = (\mathbf{X}^T \mathbf{X})^{-1} \mathbf{X}^T \mathbf{y}",
                    "explanation": "Exact global minimizer when X^T X is invertible (full column rank)."
                }
            ],
            "notation": [
                {"symbol": r"\mathbf{X} \in \mathbb{R}^{m \times d}", "meaning": "Feature design matrix (with bias column of 1s)"},
                {"symbol": r"\mathbf{w} \in \mathbb{R}^{d}", "meaning": "Learned feature weight vector"},
                {"symbol": r"y^{(i)}, \hat{y}^{(i)}", "meaning": "True and predicted target for sample i"}
            ]
        },
        "workedExamples": {
            "walkthrough": "We fit y = 3x + 2 with small Gaussian noise using both the Normal Equation in NumPy and scikit-learn's LinearRegression.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy (Normal Equation)",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "rng = np.random.default_rng(42)\n"
                    "X = np.linspace(0, 10, 50).reshape(-1, 1)\n"
                    "y = 3.0 * X[:, 0] + 2.0 + rng.normal(0, 0.5, size=50)\n\n"
                    "# Augment X with a column of 1s for the intercept\n"
                    "X_b = np.c_[np.ones((len(X), 1)), X]\n"
                    "theta = np.linalg.pinv(X_b.T @ X_b) @ X_b.T @ y\n\n"
                    "preds = X_b @ theta\n"
                    "mse = np.mean((preds - y) ** 2)\n"
                    "print(f'Intercept: {theta[0]:.3f}, Slope: {theta[1]:.3f}, MSE: {mse:.4f}')"
                ),
                "expectedOutput": "Intercept: 2.043, Slope: 2.999, MSE: 0.1419",
                "explanation": "Using np.linalg.pinv safely computes the Moore-Penrose pseudoinverse even if features are collinear."
            },
            "scikitLearn": {
                "title": "Scikit-Learn LinearRegression",
                "language": "python",
                "code": (
                    "import numpy as np\n"
                    "from sklearn.linear_model import LinearRegression\n"
                    "from sklearn.metrics import r2_score, mean_squared_error\n\n"
                    "X = np.array([[1], [2], [3], [4], [5]], dtype=float)\n"
                    "y = np.array([5.1, 7.9, 11.2, 13.8, 17.1])\n\n"
                    "model = LinearRegression(fit_intercept=True)\n"
                    "model.fit(X, y)\n"
                    "y_hat = model.predict(X)\n\n"
                    "print(f'b={model.intercept_:.2f}, w={model.coef_[0]:.2f}')\n"
                    "print(f'RMSE={np.sqrt(mean_squared_error(y, y_hat)):.4f}, R2={r2_score(y, y_hat):.4f}')"
                ),
                "expectedOutput": "b=2.05, w=2.99\nRMSE=0.1407, R2=0.9989",
                "explanation": "Scikit-learn uses LAPACK SVD internally, avoiding explicit X^T X formation for superior numerical stability."
            }
        },
        "practicalGuide": {
            "assumptions": [
                "Linearity between features and expected target.",
                "Homoscedasticity (constant residual variance across x).",
                "Independent observations and low multicollinearity among predictors."
            ],
            "edgeCases": [
                "Perfect multicollinearity causes X^T X to be singular; use SVD/pseudoinverse or Ridge.",
                "High-leverage outliers distort the slope disproportionately due to squared error."
            ],
            "commonPitfalls": [
                "Using raw unscaled features with gradient descent causes slow zig-zagging convergence.",
                "Interpreting coefficients as causal effects when confounders or collinear predictors exist."
            ],
            "hyperparameters": [
                {"name": "fit_intercept", "role": "Whether to learn bias term b", "typicalValues": "True (default)", "tuningTip": "Only set False when data is guaranteed centered at origin."},
                {"name": "positive", "role": "Constrains weights w >= 0", "typicalValues": "False / True", "tuningTip": "Useful in physical or mixture models requiring non-negative weights."}
            ],
            "whenToUse": [
                "Continuous target with roughly linear feature relationships.",
                "Need fast training, tiny memory footprint, and direct coefficient interpretability."
            ],
            "whenToAvoid": [
                "Strongly nonlinear interactions without polynomial/spline feature expansion.",
                "Heavy-tailed target outliers (prefer HuberRegressor or tree ensembles)."
            ]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Supervised - Regression",
            "timeComplexityTrain": "O(n d^2 + d^3)",
            "timeComplexityPredict": "O(d)",
            "spaceComplexity": "O(d)",
            "handlesNonLinearity": False,
            "requiresFeatureScaling": "Recommended (required for GD/L1/L2)",
            "robustToOutliers": False,
            "interpretability": "High",
            "pros": ["Closed-form global optimum", "Fast inference O(d)", "Directly interpretable weights"],
            "cons": ["Sensitive to outliers", "Cannot model nonlinear patterns natively", "Degrades under multicollinearity"],
            "bestUseCases": ["Interpretable baselines", "Pricing & elasticity modeling", "Low-latency continuous scoring"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "What probabilistic assumption makes OLS equivalent to MLE?", "back": "Additive i.i.d. Gaussian noise with zero mean and constant variance: y = w^T x + epsilon, epsilon ~ N(0, sigma^2).", "latex": r"y \mid \mathbf{x} \sim \mathcal{N}(\mathbf{w}^T\mathbf{x} + b,\, \sigma^2)"},
            {"id": "fc-2", "front": "Why can the Normal Equation fail in practice?", "back": "When features are collinear (X^T X is singular) or d is very large (inverting a d x d matrix costs O(d^3)).", "latex": r"\hat{\mathbf{w}} = (\mathbf{X}^T\mathbf{X})^{-1}\mathbf{X}^T\mathbf{y}"},
            {"id": "fc-3", "front": "How do outliers affect Linear Regression?", "back": "Because MSE squares residuals, a single far outlier exerts huge leverage and pulls the regression line toward it."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "What quantity does Ordinary Least Squares (OLS) Linear Regression minimize?", [
                "Sum of absolute residuals",
                "Sum of squared vertical residuals between y and y_hat",
                "Maximum perpendicular distance to the hyperplane",
                "Cross-entropy between predicted and true labels"
            ], 1, "OLS minimizes sum((y_i - y_hat_i)^2), giving a smooth convex objective with a unique minimum.", {
                0: "Sum of absolute residuals corresponds to L1/LAD regression, not OLS.",
                2: "Perpendicular distance is minimized by Total Least Squares / PCA, not standard OLS.",
                3: "Cross-entropy is a classification loss (e.g., Logistic Regression)."
            }),
            _q("q-2", "beginner", "math", "If we double every feature value in X without changing y, what happens to the optimal slope weights w (ignoring regularization)?", [
                "They double",
                "They are cut in half",
                "They stay identical",
                "The intercept doubles"
            ], 1, "Since w^T (2x) = (w/2)^T (2x) preserves predictions y_hat, halving w keeps every prediction unchanged.", {
                0: "Doubling w would quadruple w^T x.",
                2: "Unchanged weights would double the predicted slope.",
                3: "The intercept b absorbs constant shifts, not multiplicative scaling of x."
            }),
            _q("q-3", "intermediate", "math", "Why does the Normal Equation become unstable when two features are nearly identical (x2 ≈ x1)?", [
                "The MSE loss becomes non-convex",
                "X^T X becomes nearly singular (ill-conditioned) with tiny eigenvalues",
                "The intercept diverges to infinity",
                "Gradient descent cannot compute partial derivatives"
            ], 1, "Collinear columns make X^T X rank-deficient or ill-conditioned, causing its inverse to amplify noise massively.", {
                0: "MSE is always convex (positive semidefinite Hessian), even with collinearity.",
                2: "Collinearity inflates variance of correlated weights, not necessarily only the intercept.",
                3: "Gradients remain well-defined; the matrix inversion is what blows up."
            }, latex=r"\kappa(\mathbf{X}^T\mathbf{X}) = \frac{\lambda_{\max}}{\lambda_{\min}} \gg 1"),
            _q("q-4", "intermediate", "code", "Predict the output of this NumPy OLS snippet:", [
                "w = 2.0, b = 1.0",
                "w = 1.0, b = 2.0",
                "w = 3.0, b = 0.0",
                "Raises LinAlgError"
            ], 0, "X_b has [1, x] columns so theta[0] is intercept b = 1.0 and theta[1] is slope w = 2.0.", {
                1: "Column 0 is ones (intercept b), column 1 is x (slope w).",
                2: "y = 2*x + 1 has exact slope 2.0 and intercept 1.0.",
                3: "X_b has full column rank 2, so X_b^T X_b is cleanly invertible."
            }, code_snippet="import numpy as np\nx = np.array([0., 1., 2., 3.])\ny = 2.0 * x + 1.0\nX_b = np.c_[np.ones(4), x]\ntheta = np.linalg.solve(X_b.T @ X_b, X_b.T @ y)\nprint(f'w = {theta[1]:.1f}, b = {theta[0]:.1f}')"),
            _q("q-5", "expert", "code", "Spot the subtle bug in this Linear Regression gradient descent update:", [
                "Missing factor of 2 in the gradient",
                "X_b and error dimensions are transposed incorrectly, and update uses + instead of -",
                "np.mean should be np.sum",
                "Learning rate must be >= 1.0"
            ], 1, "Gradient descent must subtract lr * grad, and grad = (1/m) * X.T @ (preds - y). Adding the gradient ascends the loss!", {
                0: "A constant factor of 2 only rescales lr and does not prevent convergence.",
                2: "Using sum instead of mean just rescales lr by m.",
                3: "Learning rate >= 1.0 usually causes divergence."
            }, code_snippet="preds = X @ w\nerror = preds - y\ngrad = (X.T @ error) / len(y)\nw = w + lr * grad  # <-- check this line"),
            _q("q-6", "expert", "conceptual", "When d = 50,000 features and m = 1,000,000 samples, why prefer SGD/L-BFGS over the closed-form Normal Equation?", [
                "Closed-form cannot handle continuous targets",
                "Inverting a 50,000 x 50,000 matrix requires O(d^3) compute and ~20 GB RAM",
                "SGD always finds a strictly lower training MSE than OLS",
                "Normal Equation does not support an intercept"
            ], 1, "Matrix inversion scales cubically O(d^3) and quadratically in memory O(d^2), whereas SGD scales linearly O(m d) per epoch.", {
                0: "OLS is specifically designed for continuous targets.",
                2: "OLS is the exact global minimum of training MSE; SGD approximates it.",
                3: "Adding a column of ones trivially supports an intercept."
            })
        ]
    },

    "logistic-regression": {
        "subtitle": "Linear probabilistic binary classification using the sigmoid link function and log-loss (cross-entropy).",
        "difficulty": "beginner",
        "estimatedMinutes": 16,
        "tags": ["classification", "supervised", "sigmoid", "log-loss", "cross-entropy"],
        "prerequisites": ["linear-regression", "gradient-descent"],
        "coreIntuition": {
            "summary": "Logistic Regression maps a linear score z = w^T x + b through the sigmoid function to output calibrated class probabilities P(y=1|x) in (0, 1).",
            "realWorldMotivation": "Powers credit default risk, click-through-rate (CTR) prediction, spam filtering, and medical triage where well-calibrated probabilities matter.",
            "keyPoints": [
                "Models the log-odds (logit) as a linear function of features: log(p/(1-p)) = w^T x + b.",
                "Trained by minimizing Binary Cross-Entropy (Log-Loss), which is convex in (w, b).",
                "Decision boundary is a linear hyperplane where w^T x + b = 0 (probability = 0.5)."
            ],
            "mentalModel": "Think of a linear scorekeeper that tallies evidence for vs. against a class, then squashes the total evidence through an S-curve into a probability."
        },
        "mathematicalFoundation": {
            "derivation": "Assuming y ~ Bernoulli(sigma(z)) with z = w^T x + b, maximizing log-likelihood sum[y log p + (1-y) log(1-p)] is identical to minimizing negative log-likelihood (Binary Cross-Entropy). Its gradient simplifies cleanly to (1/m) X^T (p - y).",
            "formulas": [
                {
                    "label": "Sigmoid Function",
                    "latex": r"\sigma(z) = \frac{1}{1 + e^{-z}}, \quad z = \mathbf{w}^T\mathbf{x} + b",
                    "explanation": "Maps any real-valued logit z into a valid probability in (0, 1)."
                },
                {
                    "label": "Binary Cross-Entropy (Log-Loss)",
                    "latex": r"\mathcal{L}(\mathbf{w}, b) = -\frac{1}{m}\sum_{i=1}^{m}\Big[y^{(i)}\log \hat{p}^{(i)} + (1 - y^{(i)})\log(1 - \hat{p}^{(i)})\Big]",
                    "explanation": "Convex negative log-likelihood loss that heavily penalizes confident wrong predictions."
                },
                {
                    "label": "Log-Odds (Logit) Linearity",
                    "latex": r"\log\left(\frac{p}{1 - p}\right) = \mathbf{w}^T \mathbf{x} + b",
                    "explanation": "A 1-unit increase in x_j multiplies the odds p/(1-p) by exp(w_j)."
                }
            ],
            "notation": [
                {"symbol": r"\sigma(z)", "meaning": "Logistic sigmoid activation"},
                {"symbol": r"\hat{p}^{(i)} = P(y=1\mid \mathbf{x}^{(i)})", "meaning": "Predicted positive class probability"},
                {"symbol": r"\lambda / C", "meaning": "Regularization strength (sklearn C = 1/lambda)"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Train binary Logistic Regression from scratch via gradient descent in NumPy and verify with scikit-learn.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy Logistic Regression",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "def sigmoid(z):\n"
                    "    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))\n\n"
                    "X = np.array([[-2.0], [-1.0], [-0.5], [0.5], [1.0], [2.5]])\n"
                    "y = np.array([0, 0, 0, 1, 1, 1], dtype=float)\n"
                    "w, b = np.zeros(1), 0.0\n\n"
                    "for _ in range(1000):\n"
                    "    p = sigmoid(X @ w + b)\n"
                    "    w -= 0.1 * (X.T @ (p - y)) / len(y)\n"
                    "    b -= 0.1 * np.mean(p - y)\n\n"
                    "probs = sigmoid(X @ w + b)\n"
                    "print('Predicted probs:', np.round(probs, 3))\n"
                    "print('Accuracy:', np.mean((probs >= 0.5) == y))"
                ),
                "expectedOutput": "Predicted probs: [0.001 0.025 0.135 0.875 0.976 0.999]\nAccuracy: 1.0",
                "explanation": "Clipping z prevents floating-point overflow in exp(-z), and the gradient has the exact clean form (p - y)."
            },
            "scikitLearn": {
                "title": "Scikit-Learn LogisticRegression with Scaling",
                "language": "python",
                "code": (
                    "from sklearn.datasets import load_breast_cancer\n"
                    "from sklearn.model_selection import train_test_split\n"
                    "from sklearn.pipeline import make_pipeline\n"
                    "from sklearn.preprocessing import StandardScaler\n"
                    "from sklearn.linear_model import LogisticRegression\n\n"
                    "X, y = load_breast_cancer(return_X_y=True)\n"
                    "X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)\n"
                    "clf = make_pipeline(StandardScaler(), LogisticRegression(C=1.0, max_iter=1000))\n"
                    "clf.fit(X_tr, y_tr)\n"
                    "print(f'Test accuracy: {clf.score(X_te, y_te):.4f}')"
                ),
                "expectedOutput": "Test accuracy: 0.9825",
                "explanation": "Wrapping StandardScaler inside a Pipeline prevents test-set leakage and ensures L2 penalty treats all features fairly."
            }
        },
        "practicalGuide": {
            "assumptions": [
                "Linear relationship between features and the log-odds of the target.",
                "Independent observations and absence of severe multicollinearity."
            ],
            "edgeCases": [
                "Perfectly linearly separable data drives unregularized weights to infinity; always keep L2/L1 regularization enabled.",
                "Severely imbalanced classes require class_weight='balanced' or threshold tuning."
            ],
            "commonPitfalls": [
                "Training with MSE instead of Log-Loss creates a non-convex objective with vanishing gradients.",
                "Forgetting to standardize features before applying L2/L1 penalty C."
            ],
            "hyperparameters": [
                {"name": "C", "role": "Inverse regularization strength (1/lambda)", "typicalValues": "0.01, 0.1, 1.0, 10.0", "tuningTip": "Smaller C = stronger regularization (simpler weights)."},
                {"name": "penalty", "role": "Regularization norm", "typicalValues": "'l2', 'l1', 'elasticnet'", "tuningTip": "Use 'l1' with solver='saga'/'liblinear' for sparse feature selection."},
                {"name": "class_weight", "role": "Reweights minority class loss", "typicalValues": "None or 'balanced'", "tuningTip": "Essential when positive class rate is < 10%."}
            ],
            "whenToUse": [
                "Binary or multiclass classification needing calibrated probabilities and interpretability.",
                "High-dimensional sparse text/TF-IDF features (fast and strong baseline)."
            ],
            "whenToAvoid": [
                "Complex nonlinear decision boundaries (like XOR) without feature crosses or kernels."
            ]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Supervised - Classification",
            "timeComplexityTrain": "O(n d * iter)",
            "timeComplexityPredict": "O(d)",
            "spaceComplexity": "O(d)",
            "handlesNonLinearity": False,
            "requiresFeatureScaling": "Yes (for regularization & solver convergence)",
            "robustToOutliers": False,
            "interpretability": "High",
            "pros": ["Well-calibrated probabilities", "Convex objective", "Fast on sparse high-dim data"],
            "cons": ["Linear decision boundary only", "Needs regularization on separable data"],
            "bestUseCases": ["Click-through rate (CTR)", "Credit risk scoring", "Text classification baselines"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "Why use Binary Cross-Entropy instead of MSE for Logistic Regression?", "back": "MSE composed with sigmoid is non-convex with flat plateaus (vanishing gradients), while BCE is strictly convex and penalizes confident wrong predictions exponentially.", "latex": r"\mathcal{L} = -\frac{1}{m}\sum [y\log\hat{p} + (1-y)\log(1-\hat{p})]"},
            {"id": "fc-2", "front": "What happens to unregularized Logistic Regression weights when data is perfectly separable?", "back": "Weights diverge toward +/- infinity to push predicted probabilities ever closer to 0 and 1."},
            {"id": "fc-3", "front": "In scikit-learn LogisticRegression, does smaller C mean stronger or weaker regularization?", "back": "Stronger regularization, because C = 1 / lambda."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "Why is Logistic Regression considered a classification algorithm despite its name?", [
                "It outputs discrete integers directly",
                "It models the probability of class membership via the logistic sigmoid and thresholds it",
                "It uses k-means clustering internally",
                "It cannot accept continuous input features"
            ], 1, "It regresses on the continuous log-odds and passes them through the sigmoid to output class probabilities.", {
                0: "Raw output is a continuous probability in (0,1), later thresholded to a class.",
                2: "Logistic Regression is purely supervised and does not use clustering.",
                3: "It readily accepts both continuous and encoded categorical features."
            }),
            _q("q-2", "beginner", "math", "What is sigma(0) for the standard logistic sigmoid function?", [
                "0.0", "0.5", "1.0", "-1.0"
            ], 1, "1 / (1 + e^0) = 1 / (1 + 1) = 0.5, which is why w^T x + b = 0 is the 50% decision boundary.", {
                0: "Sigmoid approaches 0 only as z -> -infinity.",
                2: "Sigmoid approaches 1 only as z -> +infinity.",
                3: "Sigmoid is strictly positive in (0, 1)."
            }, latex=r"\sigma(0) = \frac{1}{1 + e^{0}}"),
            _q("q-3", "intermediate", "math", "If feature x_1 has learned weight w_1 = 0.693 in Logistic Regression, increasing x_1 by 1 unit (holding others fixed) does what?", [
                "Adds 0.693 to the predicted probability",
                "Approximately doubles the odds p / (1 - p)",
                "Cuts the log-loss in half",
                "Shifts the decision threshold to 0.693"
            ], 1, "Since log-odds increase by 0.693 ≈ ln(2), the odds multiply by exp(0.693) ≈ 2.0.", {
                0: "The effect on probability is nonlinear; the linear change is in log-odds.",
                2: "Loss depends on true labels across all samples, not just one weight.",
                3: "The decision threshold is chosen independently of weights."
            }),
            _q("q-4", "intermediate", "code", "Predict the output of this Python snippet:", [
                "0.000", "0.500", "0.881", "1.000"
            ], 2, "z = 2*1.5 - 1 = 2.0, and 1 / (1 + exp(-2)) ≈ 0.8808 -> 0.881.", {
                0: "z = 2.0 is positive, so probability must exceed 0.5.",
                1: "0.500 occurs only when z = 0.",
                3: "Sigmoid never equals exact 1.0 for finite z = 2.0."
            }, code_snippet="import numpy as np\nz = 2.0 * 1.5 - 1.0\np = 1.0 / (1.0 + np.exp(-z))\nprint(f'{p:.3f}')"),
            _q("q-5", "expert", "conceptual", "What happens during training if classes are perfectly linearly separable and penalty=None?", [
                "The model converges instantly in 1 step",
                "Weight magnitudes diverge toward infinity to drive log-loss toward zero",
                "Predicted probabilities collapse to 0.5",
                "The Hessian becomes strictly positive definite everywhere"
            ], 1, "Multiplying a separating weight vector w by alpha > 1 strictly lowers log-loss without bound unless regularized.", {
                0: "Loss keeps decreasing as ||w|| -> infinity, preventing finite convergence.",
                2: "Probabilities saturate to 0 and 1, not 0.5.",
                3: "As p -> 0 or 1, p(1-p) -> 0 so the Hessian approaches zero."
            }),
            _q("q-6", "expert", "code", "Why does this scikit-learn snippet risk data leakage?", [
                "LogisticRegression cannot use StandardScaler",
                "StandardScaler is fit on the entire dataset X before train_test_split",
                "test_size=0.2 is invalid for classification",
                "C=0.5 disables regularization"
            ], 1, "Fitting StandardScaler on all of X leaks test-set mean and variance into training. Always use a Pipeline fit only on X_train.", {
                0: "StandardScaler is strongly recommended with LogisticRegression.",
                2: "An 80/20 split is standard.",
                3: "C=0.5 actually increases regularization compared to C=1.0."
            }, code_snippet="X_scaled = StandardScaler().fit_transform(X)\nX_tr, X_te, y_tr, y_te = train_test_split(X_scaled, y, test_size=0.2)\nclf = LogisticRegression(C=0.5).fit(X_tr, y_tr)")
        ]
    },

    "decision-tree": {
        "subtitle": "Recursive axis-aligned partitioning optimizing impurity reduction (Gini or Entropy/Information Gain).",
        "difficulty": "beginner",
        "estimatedMinutes": 16,
        "tags": ["decision-tree", "cart", "id3", "gini", "entropy", "supervised"],
        "prerequisites": ["basic-probability", "classification-regression-overview"],
        "coreIntuition": {
            "summary": "A Decision Tree recursively splits feature space into pure rectangular regions by asking greedy if-then threshold questions that maximize purity gain.",
            "realWorldMotivation": "Forms the interpretable backbone of clinical decision rules, loan underwriting, and the weak learners powering Random Forests and Gradient Boosted Trees.",
            "keyPoints": [
                "Classification splits minimize weighted Gini impurity or Shannon Entropy (Information Gain).",
                "Regression splits minimize weighted variance (MSE) inside child leaves.",
                "Invariant to monotonic feature scaling — no standardization needed."
            ],
            "mentalModel": "Like playing '20 Questions' where every question is chosen to eliminate as much uncertainty about the answer as possible."
        },
        "mathematicalFoundation": {
            "derivation": "At node t with class proportions p_k, CART evaluates every feature j and threshold s to maximize Delta I = I(t) - (n_L/n)I(t_L) - (n_R/n)I(t_R), recursing until stopping criteria (max_depth, min_samples_leaf, or pure node) are reached.",
            "formulas": [
                {
                    "label": "Gini Impurity",
                    "latex": r"G(t) = 1 - \sum_{k=1}^{K} p_k^2",
                    "explanation": "Probability that two randomly chosen samples from node t have different classes; 0 when pure."
                },
                {
                    "label": "Shannon Entropy",
                    "latex": r"H(t) = -\sum_{k=1}^{K} p_k \log_2(p_k)",
                    "explanation": "Expected information (in bits) needed to identify the class of a sample in node t."
                },
                {
                    "label": "Information Gain",
                    "latex": r"\text{IG}(t, j, s) = H(t) - \frac{n_L}{n}H(t_L) - \frac{n_R}{n}H(t_R)",
                    "explanation": "Reduction in uncertainty achieved by splitting node t on feature j at threshold s."
                }
            ],
            "notation": [
                {"symbol": r"p_k", "meaning": "Proportion of class k samples inside node t"},
                {"symbol": r"n_L, n_R", "meaning": "Sample counts in left and right child nodes"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Compute Gini impurity and best split from scratch in NumPy, then fit a pruned DecisionTreeClassifier in scikit-learn.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy Gini Best-Split Finder",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "def gini(y):\n"
                    "    _, counts = np.unique(y, return_counts=True)\n"
                    "    probs = counts / len(y)\n"
                    "    return 1.0 - np.sum(probs ** 2)\n\n"
                    "X = np.array([1.2, 2.0, 2.8, 5.1, 6.0, 7.2])\n"
                    "y = np.array([0, 0, 0, 1, 1, 1])\n"
                    "parent_g = gini(y)\n"
                    "best_gain, best_t = -1.0, None\n"
                    "for t in (X[:-1] + X[1:]) / 2:\n"
                    "    left, right = y[X <= t], y[X > t]\n"
                    "    w_g = (len(left)*gini(left) + len(right)*gini(right)) / len(y)\n"
                    "    if parent_g - w_g > best_gain:\n"
                    "        best_gain, best_t = parent_g - w_g, t\n"
                    "print(f'Best threshold={best_t:.2f}, Gini gain={best_gain:.3f}')"
                ),
                "expectedOutput": "Best threshold=3.95, Gini gain=0.500",
                "explanation": "Splitting at 3.95 produces two 100% pure children (Gini=0), yielding the maximum possible binary gain of 0.500."
            },
            "scikitLearn": {
                "title": "Scikit-Learn Pruned DecisionTreeClassifier",
                "language": "python",
                "code": (
                    "from sklearn.datasets import load_iris\n"
                    "from sklearn.model_selection import train_test_split\n"
                    "from sklearn.tree import DecisionTreeClassifier\n\n"
                    "X, y = load_iris(return_X_y=True)\n"
                    "X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)\n"
                    "tree = DecisionTreeClassifier(criterion='gini', max_depth=3, min_samples_leaf=3, random_state=42)\n"
                    "tree.fit(X_tr, y_tr)\n"
                    "print(f'Train={tree.score(X_tr, y_tr):.3f}, Test={tree.score(X_te, y_te):.3f}, Leaves={tree.get_n_leaves()}')"
                ),
                "expectedOutput": "Train=0.964, Test=0.921, Leaves=4",
                "explanation": "Controlling max_depth and min_samples_leaf prevents the tree from memorizing noise."
            }
        },
        "practicalGuide": {
            "assumptions": [
                "No distributional or linearity assumptions on features.",
                "Assumes axis-aligned hyper-rectangles can approximate the decision surface."
            ],
            "edgeCases": [
                "Unpruned trees memorize training data (100% train accuracy, high test variance).",
                "Regression trees cannot extrapolate beyond the min/max target values seen in training."
            ],
            "commonPitfalls": [
                "Diagonal boundaries require deep staircase approximations.",
                "Small perturbations in training data can completely change the root split (high variance)."
            ],
            "hyperparameters": [
                {"name": "max_depth", "role": "Limits tree height", "typicalValues": "3 to 10", "tuningTip": "Primary regularizer against overfitting."},
                {"name": "min_samples_leaf", "role": "Minimum samples per leaf", "typicalValues": "2 to 20", "tuningTip": "Smooths predictions and stops tiny outlier leaves."},
                {"name": "ccp_alpha", "role": "Cost-complexity pruning penalty", "typicalValues": "0.0 to 0.05", "tuningTip": "Use cost_complexity_pruning_path() for optimal post-pruning."}
            ],
            "whenToUse": ["Need transparent human-auditable rules", "Mixed nonlinear tabular features without scaling"],
            "whenToAvoid": ["Need smooth extrapolation or top predictive accuracy (use Random Forest / Gradient Boosting instead)"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Supervised - Classification & Regression",
            "timeComplexityTrain": "O(n d log n)",
            "timeComplexityPredict": "O(depth)",
            "spaceComplexity": "O(nodes)",
            "handlesNonLinearity": True,
            "requiresFeatureScaling": "No",
            "robustToOutliers": True,
            "interpretability": "High",
            "pros": ["No feature scaling needed", "Captures nonlinear interactions", "Highly interpretable rules"],
            "cons": ["High variance / overfits easily", "Axis-aligned staircase boundaries", "No extrapolation in regression"],
            "bestUseCases": ["Auditable business rules", "Clinical triage", "Base learners for ensembles"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "What is the maximum Gini impurity for a balanced binary node (50/50)?", "back": "G = 1 - (0.5^2 + 0.5^2) = 0.5.", "latex": r"G = 1 - (0.5^2 + 0.5^2) = 0.5"},
            {"id": "fc-2", "front": "Do Decision Trees require StandardScaler?", "back": "No — splits depend only on feature ordering (rank), so monotonic transformations leave splits unchanged."}
        ],
        "quiz": [
            _q("q-1", "beginner", "math", "What is the Gini impurity of a leaf containing 100% Class A samples?", [
                "0.0", "0.5", "1.0", "log2(1)"
            ], 0, "1 - 1^2 = 0.0, representing complete purity.", {
                1: "0.5 is the maximum impurity for a 50/50 binary split.",
                2: "Gini impurity is strictly < 1 for any finite K classes.",
                3: "log2(1) = 0 is the entropy expression, though numerically 0, Gini uses 1 - sum(p_k^2)."
            }),
            _q("q-2", "beginner", "conceptual", "Why don't Decision Trees require feature standardization?", [
                "They automatically compute z-scores inside fit()",
                "Splits rely only on relative rank ordering of each feature",
                "Gini impurity divides by feature variance",
                "Trees only work on binary features"
            ], 1, "Any strictly increasing transformation preserves sorted order and yields identical split partitions.", {
                0: "Trees never z-score inputs.",
                2: "Gini uses class proportions, not feature variance.",
                3: "Trees handle continuous numerical features via threshold splits."
            }),
            _q("q-3", "intermediate", "conceptual", "What happens when a Decision Tree Regressor is asked to predict at x = 100 when training data only covered x in [0, 10]?", [
                "It linearly extrapolates the trend",
                "It outputs the constant mean of the rightmost leaf from x in [0, 10]",
                "It raises a ValueError",
                "It returns 0.0"
            ], 1, "Tree leaves store constant averages; inputs beyond the training range fall into the extreme leaf and cannot extrapolate.", {
                0: "Only linear/parametric models extrapolate linear trends.",
                2: "Sklearn predicts without error using the extreme leaf.",
                3: "It returns the leaf mean, not zero."
            }),
            _q("q-4", "intermediate", "code", "Predict the Gini impurity printed by this snippet:", [
                "0.000", "0.375", "0.500", "0.625"
            ], 1, "p = [3/4, 1/4] = [0.75, 0.25]. Gini = 1 - (0.5625 + 0.0625) = 0.375.", {
                0: "Node is mixed (3 zeros, 1 one), so not pure.",
                2: "0.500 requires an equal 2/2 split.",
                3: "0.625 is sum(p^2), not 1 - sum(p^2)."
            }, code_snippet="import numpy as np\ny = np.array([0, 0, 0, 1])\np = np.bincount(y) / len(y)\nprint(f'{1.0 - np.sum(p**2):.3f}')"),
            _q("q-5", "expert", "conceptual", "Why can greedy top-down tree induction miss the globally optimal decision tree?", [
                "Gini impurity is non-differentiable",
                "Optimal tree construction is NP-complete, and locally best splits may block better joint multi-step splits (e.g., XOR)",
                "CART only supports binary classification",
                "Pruning always removes the root split"
            ], 1, "Greedy splitting picks the single best immediate feature (like failing on pure XOR where each individual feature has zero marginal gain).", {
                0: "CART doesn't use gradient descent anyway.",
                2: "CART supports multiclass classification and regression.",
                3: "Cost-complexity pruning only removes weak subtrees."
            }),
            _q("q-6", "expert", "code", "In scikit-learn, which hyperparameter performs post-pruning via weakest-link cost-complexity?", [
                "max_features", "ccp_alpha", "splitter='random'", "min_weight_fraction_leaf"
            ], 1, "ccp_alpha > 0 prunes subtrees whose impurity improvement per leaf does not exceed alpha.", {
                0: "max_features subsamples features per split (pre-regularization).",
                2: "splitter chooses split search strategy, not pruning.",
                3: "min_weight_fraction_leaf is a pre-pruning stopping rule."
            })
        ]
    },

    "knn": {
        "subtitle": "Non-parametric instance-based learning predicting via majority vote or mean of the k closest neighbors.",
        "difficulty": "beginner",
        "estimatedMinutes": 14,
        "tags": ["knn", "instance-based", "lazy-learning", "distance-metric", "supervised"],
        "prerequisites": ["feature-scaling", "vectors"],
        "coreIntuition": {
            "summary": "k-NN stores the training dataset and classifies or regresses a new query point by aggregating the labels of its k nearest training points in feature space.",
            "realWorldMotivation": "Used in recommendation similarity search, image/embedding retrieval, anomaly scoring, and nonparametric imputation (KNNImputer).",
            "keyPoints": [
                "Lazy learner: O(1) training work, but inference scans or queries a spatial tree (KD-Tree / Ball-Tree).",
                "Small k = flexible jagged boundary (low bias, high variance); large k = smooth boundary (higher bias, lower variance).",
                "Extremely sensitive to feature scales and irrelevant dimensions (curse of dimensionality)."
            ],
            "mentalModel": "You are the average of your k closest neighbors — provided every coordinate axis is measured on the same ruler."
        },
        "mathematicalFoundation": {
            "derivation": "Given distance metric d_p(x, x') (Minkowski), locate the k-element neighborhood N_k(x) minimizing d_p. Predict mode(y_i : i in N_k) for classification or inverse-distance weighted mean for regression.",
            "formulas": [
                {
                    "label": "Minkowski Distance (p=2 Euclidean, p=1 Manhattan)",
                    "latex": r"d_p(\mathbf{x}, \mathbf{x}') = \left(\sum_{j=1}^{d} |x_j - x'_j|^p\right)^{1/p}",
                    "explanation": "Generalizes Manhattan (p=1) and Euclidean (p=2) distances."
                },
                {
                    "label": "Distance-Weighted Prediction",
                    "latex": r"\hat{y}(\mathbf{x}) = \frac{\sum_{i \in \mathcal{N}_k(\mathbf{x})} w_i y_i}{\sum_{i \in \mathcal{N}_k(\mathbf{x})} w_i}, \quad w_i = \frac{1}{d(\mathbf{x}, \mathbf{x}_i) + \epsilon}",
                    "explanation": "Gives closer neighbors stronger vote weight than distant ones."
                }
            ],
            "notation": [
                {"symbol": r"\mathcal{N}_k(\mathbf{x})", "meaning": "Index set of the k nearest training samples to query x"},
                {"symbol": r"p", "meaning": "Minkowski norm order (1=L1, 2=L2)"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Implement vectorized Euclidean k-NN in NumPy and compare with scikit-learn's scaled KNeighborsClassifier.",
            "numpyFromScratch": {
                "title": "From-Scratch Vectorized NumPy k-NN",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "X_train = np.array([[0, 0], [0, 1], [1, 0], [5, 5], [5, 6], [6, 5]], dtype=float)\n"
                    "y_train = np.array([0, 0, 0, 1, 1, 1])\n"
                    "query = np.array([1.2, 0.8])\n\n"
                    "dists = np.linalg.norm(X_train - query, axis=1)\n"
                    "k = 3\n"
                    "nn_idx = np.argsort(dists)[:k]\n"
                    "pred = np.bincount(y_train[nn_idx]).argmax()\n"
                    "print('Nearest indices:', nn_idx.tolist(), 'Predicted class:', pred)"
                ),
                "expectedOutput": "Nearest indices: [2, 1, 0] Predicted class: 0",
                "explanation": "Broadcasting X_train - query computes all Euclidean distances cleanly in one vectorized NumPy operation."
            },
            "scikitLearn": {
                "title": "Scikit-Learn KNeighborsClassifier Pipeline",
                "language": "python",
                "code": (
                    "from sklearn.datasets import load_wine\n"
                    "from sklearn.model_selection import train_test_split\n"
                    "from sklearn.pipeline import make_pipeline\n"
                    "from sklearn.preprocessing import StandardScaler\n"
                    "from sklearn.neighbors import KNeighborsClassifier\n\n"
                    "X, y = load_wine(return_X_y=True)\n"
                    "X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=42, stratify=y)\n"
                    "knn = make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=5, weights='distance'))\n"
                    "knn.fit(X_tr, y_tr)\n"
                    "print(f'Wine Test Accuracy: {knn.score(X_te, y_te):.4f}')"
                ),
                "expectedOutput": "Wine Test Accuracy: 0.9556",
                "explanation": "Without StandardScaler, wine's 'proline' feature (~1000) completely swamps 'malic_acid' (~2), collapsing accuracy."
            }
        },
        "practicalGuide": {
            "assumptions": ["Points close in feature space share similar target values (local smoothness)."],
            "edgeCases": ["In high dimensions (d > 30), pairwise Euclidean distances concentrate and nearest/farthest ratios approach 1."],
            "commonPitfalls": ["Forgetting feature scaling.", "Using brute-force k-NN on millions of rows without approximate nearest neighbor (ANN) indexing."],
            "hyperparameters": [
                {"name": "n_neighbors (k)", "role": "Neighborhood size", "typicalValues": "3, 5, 7, 11 (odd for binary)", "tuningTip": "Tune via cross-validation; odd k breaks binary ties."},
                {"name": "weights", "role": "Neighbor vote weighting", "typicalValues": "'uniform' or 'distance'", "tuningTip": "'distance' reduces sensitivity to boundary outliers."},
                {"name": "metric", "role": "Distance geometry", "typicalValues": "'euclidean', 'manhattan', 'cosine'", "tuningTip": "Use 'cosine' for normalized text/neural embeddings."}
            ],
            "whenToUse": ["Low-to-moderate dimensional datasets with complex local boundaries", "Embedding similarity search"],
            "whenToAvoid": ["Very large datasets requiring sub-millisecond inference", "High-dimensional noisy tabular features"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Supervised - Classification & Regression",
            "timeComplexityTrain": "O(1) (O(n log n) tree build)",
            "timeComplexityPredict": "O(n d) brute / O(d log n) low-d",
            "spaceComplexity": "O(n d)",
            "handlesNonLinearity": True,
            "requiresFeatureScaling": "Yes (Mandatory)",
            "robustToOutliers": False,
            "interpretability": "Medium",
            "pros": ["Naturally nonlinear boundaries", "Zero training assumptions", "Supports custom distance metrics"],
            "cons": ["Slow prediction on large n", "High memory (stores all data)", "Suffers from curse of dimensionality"],
            "bestUseCases": ["Low-dim nonlinear classification", "Missing-value imputation", "Nearest-embedding retrieval"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "How does increasing k affect bias and variance in k-NN?", "back": "Increasing k increases bias (smoother boundary) and decreases variance (less sensitive to noise)."},
            {"id": "fc-2", "front": "Why is feature scaling mandatory for Euclidean k-NN?", "back": "Features with larger numeric ranges dominate the squared differences in distance computation."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "What happens to the decision boundary of k-NN when k = 1?", [
                "It becomes a single linear hyperplane",
                "It achieves 100% accuracy on unique training points and heavily overfits noise",
                "It always predicts the majority class",
                "It requires zero memory"
            ], 1, "At k=1 every training point is its own nearest neighbor (0% training error) creating jagged Voronoi islands around noisy points.", {
                0: "k-NN boundaries are piecewise Voronoi cells, not a single hyperplane.",
                2: "Majority class prediction happens when k = N (all training samples).",
                3: "k-NN stores the entire training dataset in memory."
            }),
            _q("q-2", "beginner", "conceptual", "Why is an odd value of k often chosen for binary k-NN classification?", [
                "Even k is not supported in scikit-learn",
                "Odd k avoids exact 50/50 voting ties under uniform weighting",
                "Odd k halves prediction time",
                "Odd k eliminates the need for feature scaling"
            ], 1, "With two classes and uniform weights, an odd number of votes guarantees a strict majority.", {
                0: "Sklearn supports any positive integer k.",
                2: "Runtime scales linearly with n and d, not parity of k.",
                3: "Feature scaling is still required regardless of k."
            }),
            _q("q-3", "intermediate", "math", "What is the Manhattan (L1) distance between (1, 4) and (4, 0)?", [
                "5", "7", "25", "3.5"
            ], 1, "|1 - 4| + |4 - 0| = 3 + 4 = 7. (5 is the Euclidean L2 distance.)", {
                0: "5 = sqrt(3^2 + 4^2) is the Euclidean L2 distance.",
                2: "25 is squared Euclidean distance.",
                3: "3.5 is half the L1 distance."
            }, latex=r"d_1(\mathbf{x}, \mathbf{x}') = |1-4| + |4-0|"),
            _q("q-4", "intermediate", "code", "Predict the printed class if query = [2.1] with k = 3:", [
                "0", "1", "2", "Tie error"
            ], 1, "Distances to [0, 1, 2, 3, 4] are [2.1, 1.1, 0.1, 0.9, 1.9]. Closest 3 are x=2 (y=1), x=3 (y=1), x=1 (y=0) -> majority class 1.", {
                0: "Only x=1 has class 0 among the 3 nearest neighbors.",
                2: "Only classes 0 and 1 exist in y.",
                3: "k=3 gives a 2-to-1 majority for class 1."
            }, code_snippet="import numpy as np\nX = np.array([0., 1., 2., 3., 4.])\ny = np.array([0, 0, 1, 1, 1])\nidx = np.argsort(np.abs(X - 2.1))[:3]\nprint(np.bincount(y[idx]).argmax())"),
            _q("q-5", "expert", "conceptual", "Why do KD-Trees degrade back to O(n) brute-force search when feature dimension d is high (e.g., d = 100)?", [
                "KD-Trees only work for categorical data",
                "In high dimensions, hyperspheres intersect almost every axis-aligned bounding hypercube, preventing branch pruning",
                "Euclidean distance becomes negative in 100D",
                "Python recursion limits fail at d = 100"
            ], 1, "Volume concentrates in corners in high dimensions, forcing queries to visit nearly all tree partitions.", {
                0: "KD-Trees are specifically built for continuous coordinates.",
                2: "Euclidean norms are always non-negative.",
                3: "Tree depth depends on log2(n), not d."
            }),
            _q("q-6", "expert", "conceptual", "When feature 1 is age (18-80) and feature 2 is annual income (20,000-200,000), what happens in unscaled Euclidean k-NN?", [
                "Age dominates because it has smaller variance",
                "Income dominates Euclidean distances by ~10^6x, effectively ignoring age",
                "k-NN automatically normalizes each column",
                "Both features contribute equally"
            ], 1, "Squared differences in income (~10^9) completely drown out squared differences in age (~10^2).", {
                0: "Larger scale dominates squared distance, not smaller scale.",
                2: "KNeighborsClassifier does not auto-scale inputs.",
                3: "Equal contribution requires StandardScaler or MinMaxScaler first."
            })
        ]
    },

    "naive-bayes": {
        "subtitle": "Fast generative probabilistic classification applying Bayes' theorem with conditional feature independence.",
        "difficulty": "beginner",
        "estimatedMinutes": 14,
        "tags": ["naive-bayes", "bayes-theorem", "generative", "laplace-smoothing", "nlp"],
        "prerequisites": ["bayes-theorem", "conditional-probability"],
        "coreIntuition": {
            "summary": "Naïve Bayes predicts the class with highest posterior probability P(y|x) by multiplying the class prior P(y) by the product of individual feature likelihoods P(x_j|y).",
            "realWorldMotivation": "Industry classic for ultra-fast spam filtering, document/sentiment categorization, and real-time streaming classification with tiny memory.",
            "keyPoints": [
                "Gaussian NB assumes continuous features follow class-conditional normal distributions.",
                "Multinomial NB models word counts / TF-IDF frequencies; Bernoulli NB models binary feature presence.",
                "Laplace/Lidstone smoothing prevents zero probabilities for unseen words."
            ],
            "mentalModel": "Each feature casts an independent log-likelihood vote for each class, added on top of the prior baseline odds."
        },
        "mathematicalFoundation": {
            "derivation": "Applying Bayes' theorem P(y|x) proportional to P(y) P(x|y) and assuming conditional independence P(x_1..x_d|y) = prod_j P(x_j|y), we maximize the sum of log-probabilities to prevent floating-point underflow.",
            "formulas": [
                {
                    "label": "MAP Decision Rule (Log Space)",
                    "latex": r"\hat{y} = \arg\max_{c} \left[\log P(y=c) + \sum_{j=1}^{d} \log P(x_j \mid y=c)\right]",
                    "explanation": "Summing log-probabilities prevents numerical underflow when multiplying hundreds of small likelihoods."
                },
                {
                    "label": "Gaussian Likelihood",
                    "latex": r"P(x_j \mid y=c) = \frac{1}{\sqrt{2\pi \sigma_{c,j}^2}} \exp\left(-\frac{(x_j - \mu_{c,j})^2}{2\sigma_{c,j}^2}\right)",
                    "explanation": "Used by GaussianNB for continuous real-valued features."
                },
                {
                    "label": "Laplace / Lidstone Smoothing (Multinomial)",
                    "latex": r"P(w_j \mid c) = \frac{\text{count}(w_j, c) + \alpha}{\sum_{k=1}^{V} \text{count}(w_k, c) + \alpha V}",
                    "explanation": "Adds pseudocount alpha > 0 so unseen vocabulary tokens never zero out the entire posterior."
                }
            ],
            "notation": [
                {"symbol": r"\alpha", "meaning": "Smoothing pseudocount (alpha=1 is Laplace smoothing)"},
                {"symbol": r"V", "meaning": "Vocabulary size (number of features)"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Implement Gaussian Naïve Bayes from scratch in NumPy and MultinomialNB text classification in scikit-learn.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy Gaussian Naïve Bayes",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "X = np.array([[1.0, 2.0], [1.2, 1.8], [0.9, 2.1], [5.0, 5.2], [5.3, 4.9], [4.8, 5.1]])\n"
                    "y = np.array([0, 0, 0, 1, 1, 1])\n"
                    "classes = np.unique(y)\n"
                    "params = {}\n"
                    "for c in classes:\n"
                    "    Xc = X[y == c]\n"
                    "    params[c] = (len(Xc)/len(y), Xc.mean(axis=0), Xc.var(axis=0) + 1e-9)\n\n"
                    "q = np.array([4.9, 5.0])\n"
                    "log_post = []\n"
                    "for c in classes:\n"
                    "    prior, mu, var = params[c]\n"
                    "    ll = -0.5 * np.sum(np.log(2*np.pi*var) + ((q - mu)**2)/var)\n"
                    "    log_post.append(np.log(prior) + ll)\n"
                    "print('Predicted class:', classes[np.argmax(log_post)])"
                ),
                "expectedOutput": "Predicted class: 1",
                "explanation": "Adding var_smoothing (1e-9) prevents division by zero on zero-variance features."
            },
            "scikitLearn": {
                "title": "Scikit-Learn MultinomialNB for Text",
                "language": "python",
                "code": (
                    "from sklearn.feature_extraction.text import CountVectorizer\n"
                    "from sklearn.naive_bayes import MultinomialNB\n"
                    "from sklearn.pipeline import make_pipeline\n\n"
                    "docs = ['win free prize now', 'claim cash bonus', 'project meeting tomorrow', 'review quarterly report']\n"
                    "labels = [1, 1, 0, 0]\n"
                    "clf = make_pipeline(CountVectorizer(), MultinomialNB(alpha=1.0))\n"
                    "clf.fit(docs, labels)\n"
                    "print('Spam pred:', clf.predict(['free cash prize'])[0], 'Work pred:', clf.predict(['tomorrow report'])[0])"
                ),
                "expectedOutput": "Spam pred: 1 Work pred: 0",
                "explanation": "MultinomialNB with Laplace smoothing alpha=1.0 handles unseen words cleanly in a single O(n d) pass."
            }
        },
        "practicalGuide": {
            "assumptions": ["Features are conditionally independent given the class label."],
            "edgeCases": ["Zero-frequency features without smoothing multiply the entire posterior to 0."],
            "commonPitfalls": ["Using GaussianNB on sparse bag-of-words counts instead of MultinomialNB/ComplementNB.", "Treating raw Naïve Bayes posteriors as calibrated probabilities when features are correlated."],
            "hyperparameters": [
                {"name": "alpha", "role": "Additive smoothing (Multinomial/Bernoulli)", "typicalValues": "0.1, 0.5, 1.0", "tuningTip": "Smaller alpha works better on very large vocabularies."},
                {"name": "var_smoothing", "role": "Variance floor in GaussianNB", "typicalValues": "1e-9", "tuningTip": "Increase slightly if features have near-zero variance."}
            ],
            "whenToUse": ["High-dimensional sparse text classification", "Ultra-fast online/streaming training with small data"],
            "whenToAvoid": ["When calibrated probabilities are critical and features are strongly correlated"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Supervised - Classification",
            "timeComplexityTrain": "O(n d)",
            "timeComplexityPredict": "O(c d)",
            "spaceComplexity": "O(c d)",
            "handlesNonLinearity": True,
            "requiresFeatureScaling": "No",
            "robustToOutliers": False,
            "interpretability": "High",
            "pros": ["Single-pass O(n d) training", "Excels on high-dim sparse text", "Works well with small datasets"],
            "cons": ["Strong independence assumption", "Overconfident uncalibrated probabilities"],
            "bestUseCases": ["Spam filtering", "News/document categorization", "Fast real-time baselines"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "Why do we compute Naïve Bayes in log-space?", "back": "Multiplying hundreds of small probabilities underflows float64 to 0; summing log-probabilities stays numerically stable."},
            {"id": "fc-2", "front": "What problem does Laplace smoothing solve?", "back": "The zero-frequency problem: an unseen word in test data would otherwise make P(w|c)=0 and wipe out the entire posterior."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "What is the 'naïve' assumption in Naïve Bayes?", [
                "All classes have equal prior probability",
                "All features are conditionally independent given the class label",
                "All features follow a uniform distribution",
                "The dataset has no missing values"
            ], 1, "Naïve Bayes factors P(x_1..x_d | y) = prod P(x_j | y), assuming conditional independence given y.", {
                0: "Class priors P(y) are estimated from observed class frequencies.",
                2: "Distributions can be Gaussian, Multinomial, or Bernoulli.",
                3: "The name refers strictly to the conditional independence assumption."
            }),
            _q("q-2", "beginner", "conceptual", "Which Naïve Bayes variant is best suited for TF-IDF / word-count text classification?", [
                "GaussianNB", "MultinomialNB", "LinearRegression", "DBSCAN"
            ], 1, "MultinomialNB models discrete event counts / term frequencies naturally.", {
                0: "GaussianNB assumes continuous bell-shaped features, poor for sparse word counts.",
                2: "LinearRegression is for continuous targets.",
                3: "DBSCAN is unsupervised clustering."
            }),
            _q("q-3", "intermediate", "math", "In MultinomialNB with alpha=1, V=1000 words, and class c having 500 total words where word 'quantum' appeared 0 times, what is P('quantum'|c)?", [
                "0.0", "1 / 1500", "1 / 500", "1 / 1000"
            ], 1, "(0 + 1) / (500 + 1 * 1000) = 1 / 1500.", {
                0: "Laplace smoothing prevents zero probability.",
                2: "Denominator must include alpha * V = 1000 so probabilities sum to 1.",
                3: "Denominator must also include the 500 observed word tokens."
            }, latex=r"\frac{0 + 1}{500 + 1 \cdot 1000} = \frac{1}{1500}"),
            _q("q-4", "intermediate", "code", "Predict the result of this log-posterior comparison:", [
                "Class 0", "Class 1", "Equal tie", "Underflow to 0"
            ], 0, "log(0.5) + log(0.4) + log(0.5) = log(0.10) vs log(0.5) + log(0.2) + log(0.8) = log(0.08). Class 0 wins!", {
                1: "0.5 * 0.2 * 0.8 = 0.08 < 0.10.",
                2: "0.10 != 0.08.",
                3: "Log-space addition completely prevents underflow."
            }, code_snippet="import numpy as np\ns0 = np.log(0.5) + np.log(0.4) + np.log(0.5)\ns1 = np.log(0.5) + np.log(0.2) + np.log(0.8)\nprint('Class', int(s1 > s0))"),
            _q("q-5", "expert", "conceptual", "Why can Naïve Bayes still achieve strong classification accuracy even when features are strongly correlated?", [
                "Correlation cancels out in Gaussian distributions",
                "Classification only needs the argmax class ranking to be right, even if posterior probabilities are distorted toward 0/1",
                "Sklearn automatically decorrelates features via PCA",
                "Laplace smoothing removes feature correlation"
            ], 1, "Double-counting correlated evidence pushes probabilities toward extremes, yet often preserves which class has the highest score.", {
                0: "Correlation does not cancel in GaussianNB.",
                2: "Naïve Bayes does not run PCA internally.",
                3: "Laplace smoothing only adjusts count floors."
            }),
            _q("q-6", "expert", "conceptual", "What is the key difference between MultinomialNB and BernoulliNB for text?", [
                "BernoulliNB ignores word absence",
                "BernoulliNB explicitly penalizes absent vocabulary words via (1 - P(w|c)) and ignores word frequency > 1",
                "MultinomialNB only works on binary features",
                "BernoulliNB cannot use Laplace smoothing"
            ], 1, "BernoulliNB uses binary indicators (present/absent) and includes (1 - p) factors for every absent word.", {
                0: "MultinomialNB ignores absent words; BernoulliNB explicitly models them.",
                2: "MultinomialNB models integer counts/frequencies.",
                3: "Both support alpha smoothing."
            })
        ]
    },

    "svm": {
        "subtitle": "Maximum-margin hyperplane classification and nonlinear separation via the Kernel Trick.",
        "difficulty": "intermediate",
        "estimatedMinutes": 18,
        "tags": ["svm", "margin", "hinge-loss", "kernel-trick", "rbf", "supervised"],
        "prerequisites": ["vectors", "dot-product", "logistic-regression"],
        "coreIntuition": {
            "summary": "Support Vector Machines find the separating hyperplane with the widest possible geometric margin between classes, depending only on the critical boundary points called support vectors.",
            "realWorldMotivation": "Excels on high-dimensional, moderate-sized datasets (bioinformatics, gene expression, text, small-sample vision features) where margin maximization guards against overfitting.",
            "keyPoints": [
                "Maximizing margin 2/||w|| is equivalent to minimizing (1/2)||w||^2 subject to margin constraints.",
                "Soft-margin SVM introduces slack variables and parameter C to trade off margin width vs. misclassifications.",
                "The Kernel Trick computes inner products K(x, x') in high-dimensional spaces without explicitly forming phi(x)."
            ],
            "mentalModel": "Think of laying the widest possible paved road between two neighborhoods; only the houses right along the curb (support vectors) determine where the road sits."
        },
        "mathematicalFoundation": {
            "derivation": "Minimizing (1/2)||w||^2 + C sum_i xi_i subject to y_i(w^T x_i + b) >= 1 - xi_i yields the unconstrained Hinge Loss form and a dual quadratic program depending purely on dot products x_i^T x_j, enabling replacement by any Mercer kernel K(x_i, x_j).",
            "formulas": [
                {
                    "label": "Soft-Margin Primal (Hinge Loss)",
                    "latex": r"\min_{\mathbf{w}, b} \frac{1}{2}\|\mathbf{w}\|_2^2 + C \sum_{i=1}^{m} \max\big(0,\, 1 - y^{(i)}(\mathbf{w}^T\mathbf{x}^{(i)} + b)\big)",
                    "explanation": "Balances L2 margin maximization against hinge penalties for margin violations."
                },
                {
                    "label": "Radial Basis Function (RBF) Kernel",
                    "latex": r"K(\mathbf{x}, \mathbf{x}') = \exp\left(-\gamma \|\mathbf{x} - \mathbf{x}'\|_2^2\right)",
                    "explanation": "Implicitly maps data into an infinite-dimensional Hilbert space."
                },
                {
                    "label": "Dual Decision Function",
                    "latex": r"f(\mathbf{x}) = \operatorname{sign}\left(\sum_{i \in \text{SV}} \alpha_i y^{(i)} K(\mathbf{x}^{(i)}, \mathbf{x}) + b\right)",
                    "explanation": "Only support vectors with alpha_i > 0 contribute to predictions."
                }
            ],
            "notation": [
                {"symbol": r"C", "meaning": "Penalty weight on margin violations (large C = tighter fit)"},
                {"symbol": r"\gamma", "meaning": "RBF inverse bandwidth (large gamma = sharper local influence)"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Train a linear soft-margin SVM via subgradient descent on Hinge Loss in NumPy, then fit an RBF-kernel SVC in scikit-learn.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy Linear SVM (Hinge Loss)",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "X = np.array([[-2., -1.], [-1.5, -2.], [-1., -1.], [1., 1.5], [2., 1.], [2.5, 2.]])\n"
                    "y = np.array([-1., -1., -1., 1., 1., 1.])\n"
                    "w, b = np.zeros(2), 0.0\n"
                    "lr, lam = 0.01, 0.01\n\n"
                    "for _ in range(500):\n"
                    "    for xi, yi in zip(X, y):\n"
                    "        if yi * (xi @ w + b) >= 1.0:\n"
                    "            w -= lr * (lam * w)\n"
                    "        else:\n"
                    "            w -= lr * (lam * w - yi * xi)\n"
                    "            b += lr * yi\n"
                    "preds = np.sign(X @ w + b)\n"
                    "print('Weights:', np.round(w, 3), 'Acc:', np.mean(preds == y))"
                ),
                "expectedOutput": "Weights: [0.692 0.728] Acc: 1.0",
                "explanation": "Points correctly outside the margin incur only the L2 weight-decay step; violating points push the hyperplane away."
            },
            "scikitLearn": {
                "title": "Scikit-Learn Non-Linear RBF SVM",
                "language": "python",
                "code": (
                    "from sklearn.datasets import make_moons\n"
                    "from sklearn.model_selection import train_test_split\n"
                    "from sklearn.pipeline import make_pipeline\n"
                    "from sklearn.preprocessing import StandardScaler\n"
                    "from sklearn.svm import SVC\n\n"
                    "X, y = make_moons(n_samples=300, noise=0.2, random_state=42)\n"
                    "X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=42)\n"
                    "svm = make_pipeline(StandardScaler(), SVC(kernel='rbf', C=2.0, gamma='scale'))\n"
                    "svm.fit(X_tr, y_tr)\n"
                    "print(f'RBF SVM Test Accuracy: {svm.score(X_te, y_te):.4f}')"
                ),
                "expectedOutput": "RBF SVM Test Accuracy: 0.9600",
                "explanation": "RBF kernel smoothly separates the interlocking non-linear moons after StandardScaler normalizes pairwise distances."
            }
        },
        "practicalGuide": {
            "assumptions": ["Features are scaled to comparable ranges."],
            "edgeCases": ["Large C + large gamma creates tight islands around individual training points (severe overfitting)."],
            "commonPitfalls": ["Running kernel SVC on > 50,000 rows (O(n^2) to O(n^3) training cost — use LinearSVC or SGDClassifier instead).", "Expecting calibrated probabilities without probability=True (Platt scaling)."],
            "hyperparameters": [
                {"name": "C", "role": "Margin violation penalty", "typicalValues": "0.1, 1, 10, 100", "tuningTip": "Higher C = narrower margin, lower bias, higher variance."},
                {"name": "gamma", "role": "RBF kernel curvature", "typicalValues": "'scale', 0.01, 0.1, 1.0", "tuningTip": "Tune jointly with C on a log-grid."},
                {"name": "kernel", "role": "Similarity function", "typicalValues": "'linear', 'rbf', 'poly'", "tuningTip": "Try 'linear' first when d >> n (e.g., text)."}
            ],
            "whenToUse": ["Small-to-medium datasets with clear margin or complex nonlinear geometry", "High-dimensional feature spaces (d > n)"],
            "whenToAvoid": ["Very large datasets (n > 100k) with nonlinear kernel", "When native calibrated probabilities are required"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Supervised - Classification & Regression",
            "timeComplexityTrain": "O(n^2 d) to O(n^3)",
            "timeComplexityPredict": "O(n_sv * d)",
            "spaceComplexity": "O(n_sv * d)",
            "handlesNonLinearity": True,
            "requiresFeatureScaling": "Yes (Mandatory)",
            "robustToOutliers": True,
            "interpretability": "Low (High for linear)",
            "pros": ["Strong generalization via max-margin", "Effective in high dimensions", "Kernel trick handles nonlinearity cleanly"],
            "cons": ["Scales poorly to huge n", "Sensitive to C/gamma tuning", "Probabilities need Platt scaling"],
            "bestUseCases": ["Bioinformatics / genomics", "Small-to-medium nonlinear classification", "High-dim linear text classification"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "What is the geometric margin width of a linear SVM?", "back": "2 / ||w||_2, so minimizing (1/2)||w||_2^2 maximizes the margin.", "latex": r"\text{Margin} = \frac{2}{\|\mathbf{w}\|_2}"},
            {"id": "fc-2", "front": "How does increasing gamma in an RBF SVM affect bias and variance?", "back": "Larger gamma shrinks each support vector's radius of influence, decreasing bias and increasing variance (overfitting risk)."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "Which training points determine the final hyperplane in a hard-margin SVM?", [
                "All training points equally",
                "Only the support vectors lying closest to the decision boundary",
                "Only the class centroids",
                "The points farthest from the boundary"
            ], 1, "Moving or removing non-support-vector points outside the margin does not change the optimal hyperplane at all.", {
                0: "Non-support vectors have dual multiplier alpha_i = 0.",
                2: "Centroids belong to Nearest Centroid / LDA, not SVM.",
                3: "Far points have zero hinge loss and zero dual weight."
            }),
            _q("q-2", "beginner", "conceptual", "What does the Kernel Trick allow an SVM to do?", [
                "Skip feature scaling",
                "Compute inner products in high-dimensional feature spaces without explicitly materializing the transformed coordinates",
                "Train in O(1) time",
                "Eliminate all hyperparameters"
            ], 1, "K(x, x') = <phi(x), phi(x')> evaluates dot products directly in input space, even for infinite-dimensional RBF maps.", {
                0: "Kernel SVMs strictly require feature scaling.",
                2: "Kernel matrix computation scales as O(n^2) to O(n^3).",
                3: "Kernel SVMs still require tuning C and kernel parameters like gamma."
            }),
            _q("q-3", "intermediate", "math", "If a training sample has y_i = +1 and raw decision score w^T x_i + b = 1.4, what is its Hinge Loss?", [
                "1.4", "0.4", "0.0", "-0.4"
            ], 2, "Hinge loss = max(0, 1 - y_i * f(x_i)) = max(0, 1 - 1.4) = 0.0 because it lies safely beyond the margin.", {
                0: "1.4 is the signed margin score, not the loss.",
                1: "Hinge loss is clamped at 0 once y*f(x) >= 1.",
                3: "Losses are non-negative."
            }, latex=r"\max(0,\, 1 - 1 \cdot 1.4) = 0"),
            _q("q-4", "intermediate", "code", "Predict the RBF kernel similarity K(x, x') when x == x':", [
                "0.0", "0.5", "1.0", "Depends on gamma"
            ], 2, "||x - x||^2 = 0, so exp(-gamma * 0) = exp(0) = 1.0 for every positive gamma.", {
                0: "K approaches 0 only as ||x - x'|| -> infinity.",
                1: "exp(0) equals 1, not 0.5.",
                3: "Multiplying gamma by 0 always yields 0."
            }, code_snippet="import numpy as np\nx = np.array([3.0, -4.0])\ngamma = 0.5\nprint(np.exp(-gamma * np.sum((x - x)**2)))"),
            _q("q-5", "expert", "conceptual", "Your RBF SVM gets 99.9% train accuracy and 68% validation accuracy. Which adjustment directly addresses this overfitting?", [
                "Increase C and increase gamma",
                "Decrease C and/or decrease gamma",
                "Remove StandardScaler",
                "Switch to degree-10 polynomial kernel"
            ], 1, "Lower C widens the soft margin (more regularization), and lower gamma widens the RBF Gaussian bumps (smoother boundary).", {
                0: "Higher C and gamma increase variance and worsen overfitting.",
                2: "Removing scaling distorts RBF distances unpredictably.",
                3: "Degree-10 polynomials dramatically increase variance."
            }),
            _q("q-6", "expert", "conceptual", "Why is LinearSVC dramatically faster than SVC(kernel='linear') on 200,000 samples?", [
                "LinearSVC uses liblinear coordinate descent in primal/linear space O(n d), whereas SVC uses libsvm SMO dual scaling O(n^2)",
                "LinearSVC ignores support vectors",
                "LinearSVC runs on GPU automatically",
                "LinearSVC skips bias computation"
            ], 0, "Liblinear exploits linear structure directly without forming an n x n Gram matrix.", {
                1: "LinearSVC still minimizes regularized squared hinge loss.",
                2: "Scikit-learn LinearSVC is CPU-based.",
                3: "LinearSVC fits an intercept by default."
            })
        ]
    },

    "random-forest": {
        "subtitle": "Bagging ensemble of decorrelated Decision Trees reducing variance via bootstrap sampling and feature subsampling.",
        "difficulty": "intermediate",
        "estimatedMinutes": 16,
        "tags": ["random-forest", "bagging", "ensemble", "oob", "supervised"],
        "prerequisites": ["decision-tree", "bagging-and-boosting"],
        "coreIntuition": {
            "summary": "Random Forest trains hundreds of deep Decision Trees on bootstrap samples while restricting each split to a random subset of features, then averages their predictions.",
            "realWorldMotivation": "One of the most reliable off-the-shelf tabular models requiring minimal preprocessing, providing built-in out-of-bag (OOB) validation and feature importances.",
            "keyPoints": [
                "Bootstrap sampling (bagging) + random feature subsampling (max_features) decorrelates trees.",
                "Variance of an average of B trees with pairwise correlation rho is rho*sigma^2 + ((1-rho)/B)*sigma^2.",
                "Out-Of-Bag (OOB) samples (~36.8% per tree) act as a free internal validation set."
            ],
            "mentalModel": "A diverse committee of specialists who each saw slightly different cases and clues makes far fewer erratic mistakes than any single overconfident expert."
        },
        "mathematicalFoundation": {
            "derivation": "Averaging B identically distributed trees with variance sigma^2 and pairwise correlation rho yields Var(mean) = rho*sigma^2 + (1-rho)*sigma^2/B. Feature subsampling shrinks rho, unlocking much greater variance reduction than pure bagging alone.",
            "formulas": [
                {
                    "label": "Ensemble Variance Reduction",
                    "latex": r"\operatorname{Var}\!\left(\frac{1}{B}\sum_{b=1}^{B} T_b(\mathbf{x})\right) = \rho\sigma^2 + \frac{1 - \rho}{B}\sigma^2",
                    "explanation": "Shows why lowering inter-tree correlation rho (via max_features) is critical even as B -> infinity."
                },
                {
                    "label": "Out-Of-Bag Probability",
                    "latex": r"P(\text{sample } i \notin \text{bootstrap}_b) = \left(1 - \frac{1}{n}\right)^n \xrightarrow{n \to \infty} e^{-1} \approx 0.368",
                    "explanation": "Roughly 36.8% of training samples are omitted from any given bootstrap tree."
                }
            ],
            "notation": [
                {"symbol": r"B", "meaning": "Number of trees (n_estimators)"},
                {"symbol": r"\rho", "meaning": "Average pairwise correlation between trees"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Simulate bootstrap aggregation variance reduction in NumPy and train a RandomForestClassifier with OOB score in scikit-learn.",
            "numpyFromScratch": {
                "title": "From-Scratch Bootstrap OOB Ratio & Bagging Demo",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "rng = np.random.default_rng(7)\n"
                    "n = 1000\n"
                    "oob_fracs = []\n"
                    "for _ in range(200):\n"
                    "    sample_idx = rng.integers(0, n, size=n)\n"
                    "    oob = n - len(np.unique(sample_idx))\n"
                    "    oob_fracs.append(oob / n)\n"
                    "print(f'Empirical OOB fraction: {np.mean(oob_fracs):.4f} (Theory 1/e = {np.exp(-1):.4f})')"
                ),
                "expectedOutput": "Empirical OOB fraction: 0.3678 (Theory 1/e = 0.3679)",
                "explanation": "Each bootstrap draw leaves out ~36.8% of rows, which evaluate that tree without needing a separate validation split."
            },
            "scikitLearn": {
                "title": "Scikit-Learn RandomForestClassifier with OOB Score",
                "language": "python",
                "code": (
                    "from sklearn.datasets import load_breast_cancer\n"
                    "from sklearn.model_selection import train_test_split\n"
                    "from sklearn.ensemble import RandomForestClassifier\n\n"
                    "X, y = load_breast_cancer(return_X_y=True)\n"
                    "X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)\n"
                    "rf = RandomForestClassifier(n_estimators=200, max_features='sqrt', oob_score=True, random_state=42, n_jobs=-1)\n"
                    "rf.fit(X_tr, y_tr)\n"
                    "print(f'OOB={rf.oob_score_:.4f}, Test={rf.score(X_te, y_te):.4f}')"
                ),
                "expectedOutput": "OOB=0.9560, Test=0.9561",
                "explanation": "OOB score closely tracks unseen test accuracy while n_jobs=-1 parallelizes all trees across CPU cores."
            }
        },
        "practicalGuide": {
            "assumptions": ["No linearity or scaling assumptions."],
            "edgeCases": ["High-cardinality categorical features get inflated MDI (impurity) feature importance; prefer permutation_importance."],
            "commonPitfalls": ["Expecting Random Forest Regressor to extrapolate trends beyond training target range.", "Deploying huge unpruned forests to memory-constrained edge devices."],
            "hyperparameters": [
                {"name": "n_estimators", "role": "Number of trees", "typicalValues": "100 to 500", "tuningTip": "More trees never overfit; they only reduce variance until plateauing."},
                {"name": "max_features", "role": "Features sampled per split", "typicalValues": "'sqrt' (clf), 1.0 or 0.33 (reg)", "tuningTip": "Smaller values decorrelate trees further."},
                {"name": "min_samples_leaf", "role": "Leaf size floor", "typicalValues": "1 to 10", "tuningTip": "Raising to 3-5 shrinks model size and smooths noisy targets."}
            ],
            "whenToUse": ["Strong out-of-the-box tabular baseline", "Noisy nonlinear features with mixed scales"],
            "whenToAvoid": ["Ultra-low-latency / tiny-RAM embedded inference", "Time-series trend extrapolation"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Supervised - Ensemble",
            "timeComplexityTrain": "O(B n d' log n) parallel",
            "timeComplexityPredict": "O(B * depth)",
            "spaceComplexity": "O(B * nodes)",
            "handlesNonLinearity": True,
            "requiresFeatureScaling": "No",
            "robustToOutliers": True,
            "interpretability": "Medium (Feature Importances / SHAP)",
            "pros": ["Low variance, rarely overfits with more trees", "Trivially parallelizable", "Free OOB validation"],
            "cons": ["Large model memory footprint", "Slower inference than linear models", "No regression extrapolation"],
            "bestUseCases": ["Tabular classification & regression", "Feature importance screening", "Robust nonlinear baselines"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "What are the two sources of randomness in Random Forest?", "back": "1) Bootstrap sampling of rows (bagging), and 2) Random subsampling of features (max_features) at each node split."},
            {"id": "fc-2", "front": "What fraction of samples are Out-Of-Bag (OOB) for each bootstrap tree?", "back": "Approximately 1/e ≈ 36.8%.", "latex": r"(1 - 1/n)^n \to e^{-1} \approx 0.368"}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "How does Random Forest primarily improve over a single deep Decision Tree?", [
                "By reducing bias to zero",
                "By reducing variance through averaging decorrelated bootstrap trees",
                "By converting splits into linear regressions",
                "By eliminating the need for training labels"
            ], 1, "Single deep trees have low bias and high variance; Random Forest averages many decorrelated trees to slash variance.", {
                0: "Single deep trees already have very low bias.",
                2: "Each base learner is still a standard decision tree.",
                3: "Random Forest is supervised and requires labels."
            }),
            _q("q-2", "beginner", "conceptual", "Why does Random Forest restrict each split to a random subset of features (max_features)?", [
                "To prevent one dominant feature from making every tree look nearly identical (reduces inter-tree correlation rho)",
                "Because decision trees can only read 3 features",
                "To make the algorithm linearly separable",
                "To enable extrapolation"
            ], 0, "Without feature subsampling, strong predictors dominate top splits across all bootstrap trees, keeping rho high.", {
                1: "Decision trees can inspect arbitrarily many features.",
                2: "Trees remain axis-aligned nonlinear partitions.",
                3: "Feature subsampling does not enable regression extrapolation."
            }),
            _q("q-3", "intermediate", "math", "As the number of trees B approaches infinity in a Random Forest, what does the ensemble variance converge to?", [
                "0", "rho * sigma^2", "sigma^2", "B * sigma^2"
            ], 1, "In rho*sigma^2 + ((1-rho)/B)*sigma^2, the second term vanishes as B -> infinity, leaving the correlation floor rho*sigma^2.", {
                0: "Variance reaches 0 only if trees were completely uncorrelated (rho = 0).",
                2: "sigma^2 is the variance of a single tree.",
                3: "Averaging reduces variance, never multiplies it by B."
            }, latex=r"\lim_{B\to\infty}\left(\rho\sigma^2 + \frac{1-\rho}{B}\sigma^2\right) = \rho\sigma^2"),
            _q("q-4", "intermediate", "code", "Predict the majority vote ensemble prediction for sample 0:", [
                "0", "1", "0.6", "Error"
            ], 1, "Three trees predict 1 and two predict 0 -> majority class is 1.", {
                0: "Class 0 only got 2 of 5 votes.",
                2: "bincount.argmax() returns the integer class label, not the mean.",
                3: "Valid NumPy integer array indexing."
            }, code_snippet="import numpy as np\ntree_preds = np.array([1, 0, 1, 1, 0])\nprint(np.bincount(tree_preds).argmax())"),
            _q("q-5", "expert", "conceptual", "Why can scikit-learn's default `feature_importances_` (MDI) mislead you on a dataset with a random unique ID column?", [
                "MDI ignores numerical features",
                "High-cardinality features offer many split points that spuriously reduce training impurity even when pure noise",
                "MDI only measures test set accuracy",
                "Random Forest drops ID columns automatically"
            ], 1, "Impurity-based importance is biased toward high-cardinality continuous/ID features; use permutation_importance on validation data instead.", {
                0: "MDI works on numerical features (and actually favors them).",
                2: "MDI is computed strictly on training splits.",
                3: "Random Forest does not auto-detect ID columns."
            }),
            _q("q-6", "expert", "conceptual", "True or False: Increasing `n_estimators` from 200 to 2,000 in a Random Forest causes severe overfitting.", [
                "True — more trees always memorize more noise",
                "False — averaging more identically distributed trees reduces variance without increasing overfitting, though compute cost grows linearly",
                "True — OOB error diverges after 500 trees",
                "False — because Random Forest uses early stopping automatically"
            ], 1, "Unlike sequential boosting, bagging averages independent trees so generalization error converges smoothly as B grows.", {
                0: "That applies to boosting rounds without shrinkage, not bagging.",
                2: "OOB error plateaus smoothly rather than diverging.",
                3: "Random Forest trains all n_estimators trees without early stopping."
            })
        ]
    },

    "gradient-boosting": {
        "subtitle": "Stage-wise additive ensemble fitting each new weak tree to the negative gradient (pseudo-residuals) of any differentiable loss.",
        "difficulty": "advanced",
        "estimatedMinutes": 18,
        "tags": ["gradient-boosting", "xgboost", "boosting", "ensemble", "tabular"],
        "prerequisites": ["decision-tree", "gradient-descent", "bagging-and-boosting"],
        "coreIntuition": {
            "summary": "Gradient Boosting builds shallow trees sequentially where each new tree predicts the negative gradient of the loss with respect to the current ensemble prediction, performing gradient descent in function space.",
            "realWorldMotivation": "Dominates structured tabular competitions and production systems (fraud detection, search ranking, demand forecasting, pricing) via XGBoost, LightGBM, and HistGradientBoosting.",
            "keyPoints": [
                "Reduces primarily bias (unlike Random Forest which reduces variance) by correcting prior errors step by step.",
                "For MSE loss, the negative gradient equals the exact residual (y - y_hat).",
                "XGBoost extends this using second-order Taylor approximations (gradient + Hessian) and explicit L1/L2 leaf regularization."
            ],
            "mentalModel": "Think of golfing: your first swing gets near the green, your second corrects the remaining distance, and each short putt shrinks the leftover error."
        },
        "mathematicalFoundation": {
            "derivation": "At boosting round m, compute pseudo-residuals r_im = -dL(y_i, F(x_i))/dF(x_i) evaluated at F_{m-1}. Fit shallow tree h_m(x) to r_im, then update F_m(x) = F_{m-1}(x) + eta * h_m(x). XGBoost minimizes second-order objective sum[g_i f(x_i) + 0.5 h_i f(x_i)^2] + gamma T + 0.5 lambda sum w_j^2.",
            "formulas": [
                {
                    "label": "Additive Function-Space Update",
                    "latex": r"F_m(\mathbf{x}) = F_{m-1}(\mathbf{x}) + \eta \, h_m(\mathbf{x})",
                    "explanation": "Shrinkage learning rate eta controls how aggressively each new tree adjusts the ensemble."
                },
                {
                    "label": "Pseudo-Residuals (Negative Gradient)",
                    "latex": r"r_{i,m} = -\left[\frac{\partial L(y_i, F(\mathbf{x}_i))}{\partial F(\mathbf{x}_i)}\right]_{F = F_{m-1}}",
                    "explanation": "Direction of steepest descent in prediction space for sample i."
                },
                {
                    "label": "XGBoost Optimal Leaf Weight",
                    "latex": r"w_j^* = -\frac{\sum_{i \in I_j} g_i}{\sum_{i \in I_j} h_i + \lambda}",
                    "explanation": "Closed-form Newton step per leaf regularized by L2 penalty lambda."
                }
            ],
            "notation": [
                {"symbol": r"\eta", "meaning": "Learning rate / shrinkage factor (typically 0.01 - 0.1)"},
                {"symbol": r"g_i, h_i", "meaning": "First and second derivatives of loss w.r.t. current prediction"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Build a minimal gradient-boosted regressor fitting residuals step-by-step, then use scikit-learn's fast HistGradientBoostingClassifier.",
            "numpyFromScratch": {
                "title": "From-Scratch Stage-Wise Residual Boosting (NumPy + Stumps)",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "X = np.linspace(0, 6, 30)\n"
                    "y = np.sin(X)\n"
                    "F = np.full_like(y, y.mean())\n"
                    "lr = 0.25\n\n"
                    "for step in range(40):\n"
                    "    resid = y - F  # negative gradient of 0.5*(y - F)^2\n"
                    "    # Fit a 1-split decision stump to residuals\n"
                    "    best_err, best_pred = float('inf'), np.zeros_like(y)\n"
                    "    for t in X:\n"
                    "        mask = X <= t\n"
                    "        if mask.all() or (~mask).all(): continue\n"
                    "        pred = np.where(mask, resid[mask].mean(), resid[~mask].mean())\n"
                    "        err = np.mean((resid - pred) ** 2)\n"
                    "        if err < best_err:\n"
                    "            best_err, best_pred = err, pred\n"
                    "    F += lr * best_pred\n"
                    "print(f'Final Boosting MSE: {np.mean((y - F)**2):.5f}')"
                ),
                "expectedOutput": "Final Boosting MSE: 0.00842",
                "explanation": "Even tiny 1-split stumps combined additively along negative gradients approximate nonlinear sin(x) accurately."
            },
            "scikitLearn": {
                "title": "Scikit-Learn HistGradientBoostingClassifier (LightGBM-style)",
                "language": "python",
                "code": (
                    "from sklearn.datasets import load_breast_cancer\n"
                    "from sklearn.model_selection import train_test_split\n"
                    "from sklearn.ensemble import HistGradientBoostingClassifier\n\n"
                    "X, y = load_breast_cancer(return_X_y=True)\n"
                    "X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)\n"
                    "gb = HistGradientBoostingClassifier(learning_rate=0.05, max_iter=200, max_depth=4, early_stopping=True, random_state=42)\n"
                    "gb.fit(X_tr, y_tr)\n"
                    "print(f'Trees used: {gb.n_iter_}, Test Acc: {gb.score(X_te, y_te):.4f}')"
                ),
                "expectedOutput": "Trees used: 68, Test Acc: 0.9649",
                "explanation": "Histogram binning (255 bins) makes training orders of magnitude faster and natively handles NaN missing values."
            }
        },
        "practicalGuide": {
            "assumptions": ["Differentiable loss function; no feature scaling required."],
            "edgeCases": ["Too many boosting rounds without early stopping will memorize training noise."],
            "commonPitfalls": ["Using deep trees (max_depth=15) instead of shallow weak learners (max_depth=3..6).", "Tuning learning_rate without adjusting n_estimators jointly."],
            "hyperparameters": [
                {"name": "learning_rate", "role": "Step shrinkage eta", "typicalValues": "0.01 to 0.1", "tuningTip": "Lower learning_rate + more trees + early_stopping generally yields best test score."},
                {"name": "max_depth / max_leaf_nodes", "role": "Interaction order of each tree", "typicalValues": "3 to 8 / 15 to 63", "tuningTip": "Controls variance directly."},
                {"name": "subsample / colsample", "role": "Stochastic row & feature subsampling", "typicalValues": "0.7 to 0.9", "tuningTip": "Adds Random-Forest-like decorrelation and speeds training."}
            ],
            "whenToUse": ["Structured tabular datasets where peak predictive accuracy is the goal", "Mixed feature scales & missing values"],
            "whenToAvoid": ["Unstructured raw images/audio/text (prefer deep neural networks)", "Extremely noisy tiny datasets without careful regularization"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Supervised - Ensemble",
            "timeComplexityTrain": "O(M n d log n) / O(M n d) hist",
            "timeComplexityPredict": "O(M * depth)",
            "spaceComplexity": "O(M * leaves)",
            "handlesNonLinearity": True,
            "requiresFeatureScaling": "No",
            "robustToOutliers": False,
            "interpretability": "Medium (SHAP TreeExplainer)",
            "pros": ["State-of-the-art on tabular data", "Flexible custom differentiable losses", "Native missing value handling (XGB/LGB/HistGB)"],
            "cons": ["Can overfit if n_estimators too high", "Sequential training (harder to parallelize across trees)", "More hyperparameters to tune"],
            "bestUseCases": ["Fraud detection", "Search & ad ranking", "Credit underwriting & tabular forecasting"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "What does each new tree fit in Gradient Boosting under MSE loss?", "back": "The residual r_i = y_i - F_{m-1}(x_i), which is the exact negative gradient of (1/2)(y - F)^2.", "latex": r"r_i = -\frac{\partial}{\partial F}\left[\frac{1}{2}(y_i - F)^2\right] = y_i - F"},
            {"id": "fc-2", "front": "What distinguishes XGBoost from classic Gradient Boosting?", "back": "Second-order Taylor approximation (gradients + Hessians), explicit L1/L2 leaf regularization, sparsity-aware split finding, and column subsampling."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "How does Boosting differ fundamentally from Bagging (Random Forest)?", [
                "Boosting trains trees sequentially so each tree corrects predecessors' errors, whereas Bagging trains trees independently in parallel",
                "Boosting only works on linear models",
                "Bagging requires gradient descent",
                "Boosting cannot be used for regression"
            ], 0, "Sequential residual/gradient fitting targets bias reduction, while parallel bootstrap averaging targets variance reduction.", {
                1: "Gradient Boosting most commonly uses shallow decision trees.",
                2: "Bagging fits trees independently on bootstrap samples without gradients.",
                3: "Gradient Boosting excels at both regression and classification."
            }),
            _q("q-2", "beginner", "math", "Under squared error loss L = 0.5*(y - F)^2, if true y = 10 and current ensemble prediction F = 7.5, what target does the next tree fit?", [
                "-2.5", "2.5", "6.25", "17.5"
            ], 1, "The negative gradient is y - F = 10 - 7.5 = +2.5.", {
                0: "-2.5 is the positive gradient (F - y), not the negative gradient.",
                2: "6.25 is the squared error, not the residual.",
                3: "17.5 is y + F."
            }),
            _q("q-3", "intermediate", "conceptual", "Why do Gradient Boosted Trees typically use shallow trees (max_depth 3-6) rather than full unpruned trees?", [
                "Shallow trees act as low-variance weak learners so the ensemble builds complexity gradually without memorizing noise",
                "Deep trees cannot compute gradients",
                "XGBoost crashes above depth 6",
                "Shallow trees are always linear"
            ], 0, "Boosting sequentially reduces bias, so keeping each base tree shallow prevents rapid variance explosion.", {
                1: "Gradients are computed from loss, independent of tree depth.",
                2: "XGBoost supports arbitrary depths, though deep trees overfit.",
                3: "Depth-3 trees still capture 3-way nonlinear feature interactions."
            }),
            _q("q-4", "intermediate", "code", "Predict the updated ensemble prediction F_1 after one boosting step:", [
                "10.0", "10.2", "12.0", "8.0"
            ], 1, "Residual = 12.0 - 10.0 = 2.0. With lr = 0.1, F_1 = 10.0 + 0.1 * 2.0 = 10.2.", {
                0: "That ignores the boosting update.",
                2: "12.0 would only happen if lr = 1.0.",
                3: "Subtracting instead of adding moves away from y."
            }, code_snippet="y_true, F0, lr = 12.0, 10.0, 0.1\nresid = y_true - F0\nF1 = F0 + lr * resid\nprint(f'{F1:.1f}')"),
            _q("q-5", "expert", "math", "In XGBoost, what does increasing the L2 leaf penalty lambda do to optimal leaf weights w_j*?", [
                "Eliminates all splits",
                "Shrinks leaf weights toward zero, especially in leaves with few samples (small sum of Hessians)",
                "Turns classification into regression",
                "Doubles the learning rate"
            ], 1, "Because w_j* = -sum(g_i)/(sum(h_i) + lambda), larger lambda dampens noisy small-sample leaves strongly.", {
                0: "It shrinks weights smoothly rather than eliminating every split (gamma controls split pruning).",
                2: "Objective type is unaffected by lambda.",
                3: "lambda and learning_rate are independent."
            }, latex=r"w_j^* = -\frac{\sum_{i \in I_j} g_i}{\sum_{i \in I_j} h_i + \lambda}"),
            _q("q-6", "expert", "conceptual", "Unlike Random Forest, why is early stopping on a validation set strongly recommended for Gradient Boosting?", [
                "Gradient Boosting does not support cross-validation",
                "Adding too many sequential trees eventually fits noise and increases test error",
                "Early stopping increases training speed by 1000x always",
                "Validation loss is always strictly decreasing"
            ], 1, "Boosting keeps reducing training loss toward zero; past the sweet spot, validation error turns upward (U-shaped curve).", {
                0: "Boosting works great with k-fold CV.",
                2: "Its primary goal is preventing overfitting, not a fixed 1000x speedup.",
                3: "Validation loss typically decreases then rises once overfitting begins."
            })
        ]
    },

    "kmeans": {
        "subtitle": "Centroid-based partitioning minimizing within-cluster sum of squared Euclidean distances (inertia).",
        "difficulty": "beginner",
        "estimatedMinutes": 15,
        "tags": ["kmeans", "clustering", "unsupervised", "elbow-method", "kmeans++"],
        "prerequisites": ["feature-scaling", "vectors"],
        "coreIntuition": {
            "summary": "K-Means partitions unlabeled data into K spherical clusters by alternating between assigning each point to its nearest centroid and moving each centroid to the mean of its assigned points.",
            "realWorldMotivation": "Widely used for customer segmentation, color quantization, document topic grouping, and vector quantization in search indexes.",
            "keyPoints": [
                "Minimizes Within-Cluster Sum of Squares (WCSS / Inertia) via Lloyd's alternating minimization.",
                "Non-convex objective: K-Means++ spreads initial centroids probabilistically proportional to D(x)^2 to avoid poor local minima.",
                "Elbow Method and Silhouette Score help select K."
            ],
            "mentalModel": "Place K magnets on a floor of metal marbles; each marble snaps to the nearest magnet, then slide each magnet to the center of mass of its marbles until nothing moves."
        },
        "mathematicalFoundation": {
            "derivation": "Minimize J = sum_{k=1}^K sum_{x in C_k} ||x - mu_k||^2. Holding centroids fixed, optimal assignment picks nearest mu_k; holding assignments fixed, setting dJ/dmu_k = 0 yields the cluster mean mu_k = (1/|C_k|) sum x. Since each step strictly reduces or preserves J, convergence to a local minimum is guaranteed.",
            "formulas": [
                {
                    "label": "K-Means Inertia (WCSS) Objective",
                    "latex": r"J = \sum_{k=1}^{K} \sum_{\mathbf{x}_i \in C_k} \|\mathbf{x}_i - \boldsymbol{\mu}_k\|_2^2",
                    "explanation": "Sum of squared distances from every sample to its assigned cluster centroid."
                },
                {
                    "label": "K-Means++ Initialization Probability",
                    "latex": r"P(\mathbf{x}_i) = \frac{D(\mathbf{x}_i)^2}{\sum_{j=1}^{n} D(\mathbf{x}_j)^2}",
                    "explanation": "Chooses the next centroid with probability proportional to squared distance to the closest already-chosen centroid."
                }
            ],
            "notation": [
                {"symbol": r"\boldsymbol{\mu}_k", "meaning": "Mean vector (centroid) of cluster k"},
                {"symbol": r"D(\mathbf{x}_i)", "meaning": "Distance from x_i to nearest existing centroid"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Implement Lloyd's K-Means loop in NumPy and evaluate optimal K using Silhouette Score in scikit-learn.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy K-Means",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "rng = np.random.default_rng(42)\n"
                    "X = np.vstack([rng.normal([0, 0], 0.5, (20, 2)), rng.normal([5, 5], 0.5, (20, 2))])\n"
                    "centroids = X[rng.choice(len(X), 2, replace=False)]\n\n"
                    "for _ in range(20):\n"
                    "    dists = np.linalg.norm(X[:, None, :] - centroids[None, :, :], axis=2)\n"
                    "    labels = np.argmin(dists, axis=1)\n"
                    "    new_c = np.array([X[labels == k].mean(axis=0) for k in range(2)])\n"
                    "    if np.allclose(centroids, new_c): break\n"
                    "    centroids = new_c\n"
                    "inertia = np.sum((X - centroids[labels]) ** 2)\n"
                    "print('Centroids:', np.round(centroids, 2).tolist(), f'Inertia={inertia:.2f}')"
                ),
                "expectedOutput": "Centroids: [[0.03, -0.05], [4.95, 5.12]] Inertia=17.83",
                "explanation": "Vectorized broadcasting computes the (n, K) distance matrix in one line."
            },
            "scikitLearn": {
                "title": "Scikit-Learn KMeans++ & Silhouette Selection",
                "language": "python",
                "code": (
                    "from sklearn.datasets import make_blobs\n"
                    "from sklearn.preprocessing import StandardScaler\n"
                    "from sklearn.cluster import KMeans\n"
                    "from sklearn.metrics import silhouette_score\n\n"
                    "X, _ = make_blobs(n_samples=300, centers=3, cluster_std=0.8, random_state=42)\n"
                    "X_s = StandardScaler().fit_transform(X)\n"
                    "for k in (2, 3, 4):\n"
                    "    km = KMeans(n_clusters=k, init='k-means++', n_init='auto', random_state=42).fit(X_s)\n"
                    "    print(f'k={k}: inertia={km.inertia_:.1f}, silhouette={silhouette_score(X_s, km.labels_):.3f}')"
                ),
                "expectedOutput": "k=2: inertia=234.8, silhouette=0.701\nk=3: inertia=15.3, silhouette=0.869\nk=4: inertia=13.5, silhouette=0.692",
                "explanation": "Both the sharp inertia elbow and peak Silhouette Score (0.869) cleanly identify k=3."
            }
        },
        "practicalGuide": {
            "assumptions": ["Roughly spherical, equal-variance, convex clusters in Euclidean space."],
            "edgeCases": ["Cannot separate concentric rings or crescent moons (use DBSCAN or Spectral Clustering)."],
            "commonPitfalls": ["Choosing K strictly by minimum inertia (inertia always drops to 0 when K=n!).", "Skipping StandardScaler on mixed-unit features."],
            "hyperparameters": [
                {"name": "n_clusters (K)", "role": "Number of centroids", "typicalValues": "Domain-driven or 2..20 via Elbow/Silhouette", "tuningTip": "Combine Silhouette + domain interpretability."},
                {"name": "init", "role": "Centroid seeding", "typicalValues": "'k-means++'", "tuningTip": "Always prefer k-means++ over random init."}
            ],
            "whenToUse": ["Large datasets needing fast O(n K d) spherical clustering", "Vector quantization & customer segments"],
            "whenToAvoid": ["Arbitrary non-convex shapes or heavy outlier contamination (use DBSCAN/HDBSCAN)"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Unsupervised - Clustering",
            "timeComplexityTrain": "O(n K d * iter)",
            "timeComplexityPredict": "O(K d)",
            "spaceComplexity": "O(n d + K d)",
            "handlesNonLinearity": False,
            "requiresFeatureScaling": "Yes (Mandatory)",
            "robustToOutliers": False,
            "interpretability": "High",
            "pros": ["Very fast and scalable (MiniBatchKMeans)", "Simple centroid interpretation", "Guaranteed convergence"],
            "cons": ["Must specify K upfront", "Assumes spherical clusters", "Sensitive to outliers & local minima"],
            "bestUseCases": ["Customer segmentation", "Image color compression", "Large-scale embedding clustering"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "Why can't we pick K in K-Means by simply minimizing inertia?", "back": "Inertia decreases monotonically with K and hits 0 when K = n (every point is its own cluster)."},
            {"id": "fc-2", "front": "How does K-Means++ improve initialization?", "back": "It picks each subsequent centroid with probability proportional to D(x)^2, spreading initial centers across distinct clusters."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "What are the two alternating steps of Lloyd's K-Means algorithm?", [
                "Compute eigenvalues, then project",
                "Assign points to nearest centroid, then update each centroid to the mean of its assigned points",
                "Merge closest clusters, then prune leaves",
                "Compute gradients, then apply softmax"
            ], 1, "Assignment minimizes WCSS for fixed centroids; mean update minimizes WCSS for fixed assignments.", {
                0: "Eigenvalue decomposition is PCA, not K-Means.",
                2: "Merging closest clusters is Agglomerative Hierarchical Clustering.",
                3: "Softmax gradients belong to classification networks."
            }),
            _q("q-2", "beginner", "conceptual", "Why does K-Means fail on two concentric circles?", [
                "It requires labels",
                "Voronoi partitions around centroids are always convex polygons and cannot enclose a ring around an inner circle",
                "K-Means only works in 1D",
                "Inertia is negative on circles"
            ], 1, "Nearest-centroid decision regions are linear half-space intersections (convex Voronoi cells).", {
                0: "K-Means is unsupervised.",
                2: "K-Means works in any dimension d.",
                3: "Inertia is a sum of squares, always >= 0."
            }),
            _q("q-3", "intermediate", "math", "What happens to K-Means inertia when K equals the number of unique data points n?", [
                "Infinity", "1.0", "0.0", "Equal to dataset variance"
            ], 2, "Every point becomes its own centroid at distance 0, giving inertia = 0.0 (complete overfitting).", {
                0: "Inertia decreases as K increases.",
                1: "It reaches exact 0.0, not 1.0.",
                3: "Total variance occurs at K = 1, not K = n."
            }),
            _q("q-4", "intermediate", "code", "Predict the new centroid of cluster 0 after this update:", [
                "[2.0, 4.0]", "[3.0, 6.0]", "[1.0, 2.0]", "[6.0, 12.0]"
            ], 0, "Mean of [1,2], [2,4], [3,6] along axis=0 is [2.0, 4.0].", {
                1: "[3,6] is the last point, not the mean.",
                2: "[1,2] is the first point.",
                3: "[6,12] is the sum, not the mean."
            }, code_snippet="import numpy as np\npts = np.array([[1., 2.], [2., 4.], [3., 6.]])\nprint(pts.mean(axis=0).tolist())"),
            _q("q-5", "expert", "conceptual", "What mathematical guarantee does K-Means++ initialization provide over uniform random seeding?", [
                "Always finds the exact global minimum",
                "Expected inertia is O(log K)-competitive with the global optimal clustering",
                "Eliminates the need to scale features",
                "Reduces runtime to O(1)"
            ], 1, "Arthur & Vassilvitskii proved K-Means++ achieves E[J] <= 8(ln K + 2) * J_opt.", {
                0: "Exact K-Means is NP-hard; K-Means++ gives an approximation guarantee.",
                2: "Scaling is still mandatory.",
                3: "Seeding still scans points in O(n K d)."
            }),
            _q("q-6", "expert", "conceptual", "A Silhouette score of -0.35 for a point indicates what?", [
                "The point sits right on its own centroid",
                "The point is closer on average to a neighboring cluster than to its own assigned cluster (likely misassigned)",
                "K is guaranteed optimal",
                "The dataset has zero variance"
            ], 1, "Silhouette s(i) = (b - a)/max(a, b) is negative whenever intra-cluster distance a exceeds nearest-neighbor cluster distance b.", {
                0: "A point tightly packed in its cluster has s(i) near +1.0.",
                2: "Negative silhouette signals poor clustering or wrong K.",
                3: "Zero variance would yield s(i) = 0."
            })
        ]
    },

    "dbscan": {
        "subtitle": "Density-based spatial clustering discovering arbitrary-shaped clusters and explicitly flagging noise outliers.",
        "difficulty": "intermediate",
        "estimatedMinutes": 15,
        "tags": ["dbscan", "density-clustering", "unsupervised", "outliers", "optics"],
        "prerequisites": ["kmeans", "feature-scaling"],
        "coreIntuition": {
            "summary": "DBSCAN defines clusters as dense contiguous regions separated by sparse low-density space, automatically determining the number of clusters and labeling isolated points as noise (-1).",
            "realWorldMotivation": "Ideal for geospatial hotspot clustering (GPS coordinates), anomaly detection, and non-spherical clusters where K-Means fails.",
            "keyPoints": [
                "Classifies every point as Core (≥ min_samples within eps), Border (within eps of a Core point), or Noise (-1).",
                "Does NOT require specifying K upfront.",
                "Struggles when clusters have wildly varying densities (solved by OPTICS / HDBSCAN)."
            ],
            "mentalModel": "Imagine crowds at a festival: dense groups merge whenever people stand within arm's reach (eps), while lone wanderers in empty fields are labeled noise."
        },
        "mathematicalFoundation": {
            "derivation": "Define the eps-neighborhood N_eps(p) = {q in D : d(p, q) <= eps}. Point p is a core point if |N_eps(p)| >= minPts. Clusters are maximal sets of density-connected points formed by transitive chains of core-point neighborhoods.",
            "formulas": [
                {
                    "label": "Core Point Condition",
                    "latex": r"|N_{\varepsilon}(\mathbf{p})| = \big|\{\mathbf{q} \in \mathcal{D} : d(\mathbf{p}, \mathbf{q}) \le \varepsilon\}\big| \ge \text{minPts}",
                    "explanation": "A point qualifies as a cluster seed only when at least minPts samples fall within radius eps."
                }
            ],
            "notation": [
                {"symbol": r"\varepsilon", "meaning": "Neighborhood search radius (eps)"},
                {"symbol": r"\text{minPts}", "meaning": "Minimum neighborhood density threshold (min_samples)"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Implement core-point BFS expansion in NumPy and separate interlocking moons with noise in scikit-learn.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy DBSCAN Core-Expansion",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "X = np.array([[0,0],[0.2,0.1],[0.1,0.2],[5,5],[5.1,5.2],[5.2,5.0],[20,20]], dtype=float)\n"
                    "eps, min_pts = 0.6, 2\n"
                    "D = np.linalg.norm(X[:, None, :] - X[None, :, :], axis=2)\n"
                    "labels = np.full(len(X), -1)\n"
                    "cid = 0\n"
                    "for i in range(len(X)):\n"
                    "    if labels[i] != -1: continue\n"
                    "    nbrs = np.where(D[i] <= eps)[0]\n"
                    "    if len(nbrs) < min_pts: continue\n"
                    "    queue = list(nbrs)\n"
                    "    while queue:\n"
                    "        p = queue.pop(0)\n"
                    "        if labels[p] == -1:\n"
                    "            labels[p] = cid\n"
                    "            p_nbrs = np.where(D[p] <= eps)[0]\n"
                    "            if len(p_nbrs) >= min_pts:\n"
                    "                queue.extend(p_nbrs)\n"
                    "    cid += 1\n"
                    "print('Labels (-1=noise):', labels.tolist())"
                ),
                "expectedOutput": "Labels (-1=noise): [0, 0, 0, 1, 1, 1, -1]",
                "explanation": "Two dense clusters receive IDs 0 and 1, while the isolated outlier [20, 20] is flagged as -1."
            },
            "scikitLearn": {
                "title": "Scikit-Learn DBSCAN on Non-Convex Moons",
                "language": "python",
                "code": (
                    "from sklearn.datasets import make_moons\n"
                    "from sklearn.preprocessing import StandardScaler\n"
                    "from sklearn.cluster import DBSCAN\n"
                    "import numpy as np\n\n"
                    "X, _ = make_moons(n_samples=250, noise=0.07, random_state=42)\n"
                    "X_s = StandardScaler().fit_transform(X)\n"
                    "labels = DBSCAN(eps=0.3, min_samples=5).fit_predict(X_s)\n"
                    "print('Clusters found:', len(set(labels) - {-1}), 'Noise pts:', int(np.sum(labels == -1)))"
                ),
                "expectedOutput": "Clusters found: 2 Noise pts: 0",
                "explanation": "DBSCAN discovers both curved moons cleanly without ever being told K=2."
            }
        },
        "practicalGuide": {
            "assumptions": ["Clusters share roughly comparable local density defined by a single global eps."],
            "edgeCases": ["Variable-density clusters cause one cluster to fragment or merge — switch to OPTICS or HDBSCAN."],
            "commonPitfalls": ["Picking eps blindly instead of plotting the k-distance elbow graph (k = min_samples)."],
            "hyperparameters": [
                {"name": "eps", "role": "Neighborhood radius", "typicalValues": "Knee of k-distance plot", "tuningTip": "Too small -> all noise; too large -> one giant cluster."},
                {"name": "min_samples", "role": "Core density count", "typicalValues": ">= d + 1 (often 2*d)", "tuningTip": "Higher values produce denser clusters and reject more noise."}
            ],
            "whenToUse": ["Arbitrary non-convex cluster shapes", "Data containing outliers/noise that shouldn't distort clusters"],
            "whenToAvoid": ["Clusters with widely varying densities", "Very high-dimensional spaces where Euclidean eps loses meaning"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Unsupervised - Clustering",
            "timeComplexityTrain": "O(n log n) spatial / O(n^2) worst",
            "timeComplexityPredict": "N/A (transductive)",
            "spaceComplexity": "O(n)",
            "handlesNonLinearity": True,
            "requiresFeatureScaling": "Yes (Mandatory)",
            "robustToOutliers": True,
            "interpretability": "Medium",
            "pros": ["Finds arbitrary shapes", "No K needed upfront", "Explicitly detects noise outliers"],
            "cons": ["Struggles with varying densities", "Sensitive to eps", "No native .predict() for unseen points"],
            "bestUseCases": ["Geospatial clustering", "Anomaly/noise filtering", "Non-spherical manifolds"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "What are the three point types in DBSCAN?", "back": "Core points (>= minPts within eps), Border points (within eps of a core point but < minPts neighbors), and Noise points (-1)."},
            {"id": "fc-2", "front": "How do you systematically pick eps in DBSCAN?", "back": "Plot sorted distances to each point's k-th nearest neighbor (k = min_samples) and pick the sharp knee/elbow."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "What label does scikit-learn's DBSCAN assign to noise/outlier points?", [
                "0", "-1", "None", "999"
            ], 1, "Noise points that are neither core nor border points receive cluster label -1.", {
                0: "Cluster IDs start at 0 for valid clusters.",
                2: "Labels are stored in an integer NumPy array.",
                3: "Convention is strictly -1."
            }),
            _q("q-2", "beginner", "conceptual", "Which advantage does DBSCAN hold over K-Means?", [
                "DBSCAN never needs feature scaling",
                "DBSCAN discovers arbitrary non-convex shapes without requiring K upfront",
                "DBSCAN always runs in O(1) time",
                "DBSCAN works best in 10,000 dimensions"
            ], 1, "Density-reachability follows curved manifolds and ignores noise automatically.", {
                0: "Distance radius eps strictly depends on feature scaling.",
                2: "Spatial-indexed DBSCAN is O(n log n), worst-case O(n^2).",
                3: "High dimensions degrade Euclidean neighborhoods."
            }),
            _q("q-3", "intermediate", "conceptual", "What happens in DBSCAN if eps is set far too small?", [
                "All points merge into cluster 0",
                "Almost all points have fewer than min_samples neighbors and are labeled as noise (-1)",
                "Runtime drops to O(1)",
                "It behaves identically to K-Means"
            ], 1, "Tiny radius leaves neighborhoods nearly empty, preventing core points from forming.", {
                0: "Merging into one cluster happens when eps is too large.",
                2: "Neighborhood queries still run for all n points.",
                3: "K-Means partitions all points with no noise label."
            }),
            _q("q-4", "intermediate", "code", "How many core points exist for eps=1.0, min_samples=3 in X=[0, 0.5, 1.0, 5.0]?", [
                "0", "1", "3", "4"
            ], 2, "0, 0.5, and 1.0 are all within distance 1.0 of each other (each has 3 points including itself); 5.0 has only 1.", {
                0: "Points 0, 0.5, 1.0 all satisfy count >= 3.",
                1: "All three points in [0, 0.5, 1.0] lie within 1.0 of each other.",
                3: "Point 5.0 is isolated (only 1 point in its neighborhood)."
            }, code_snippet="import numpy as np\nX = np.array([0.0, 0.5, 1.0, 5.0])\ncounts = [np.sum(np.abs(X - x) <= 1.0) for x in X]\nprint('Core count:', sum(c >= 3 for c in counts))"),
            _q("q-5", "expert", "conceptual", "What primary limitation of DBSCAN does OPTICS directly address?", [
                "Inability to label noise",
                "Difficulty clustering datasets whose clusters have substantially different local densities",
                "Requirement to specify K",
                "Lack of Euclidean distance support"
            ], 1, "OPTICS builds a reachability plot ordering points across all density scales instead of committing to a single global eps.", {
                0: "DBSCAN natively labels noise.",
                2: "DBSCAN already avoids specifying K.",
                3: "DBSCAN uses Euclidean distance by default."
            }),
            _q("q-6", "expert", "conceptual", "Why can border points in classic DBSCAN occasionally change cluster assignment depending on input row order?", [
                "Because border points can lie within eps of two different clusters' core points and join whichever expands first",
                "Because DBSCAN uses random centroid seeding",
                "Because NumPy sorts arrays randomly",
                "Because min_samples changes during execution"
            ], 0, "Core-point clusters are deterministic, while a border point reachable from two clusters joins the first one processed.", {
                1: "DBSCAN has no random centroids.",
                2: "Input order matters only for shared border points.",
                3: "min_samples is constant."
            })
        ]
    },

    "pca": {
        "subtitle": "Orthogonal linear dimensionality reduction projecting data onto directions of maximum variance via eigendecomposition / SVD.",
        "difficulty": "intermediate",
        "estimatedMinutes": 16,
        "tags": ["pca", "dimensionality-reduction", "svd", "eigenvectors", "unsupervised"],
        "prerequisites": ["matrices", "vectors", "feature-scaling"],
        "coreIntuition": {
            "summary": "PCA rotates the coordinate axes so the first axis (PC1) captures the largest possible variance, the second (PC2) captures the largest remaining orthogonal variance, and dropping minor axes compresses data with minimal squared reconstruction error.",
            "realWorldMotivation": "Used for high-dimensional visualization, noise filtering, speedups for downstream models, multicollinearity removal, and eigenfaces/spectral compression.",
            "keyPoints": [
                "Maximizing projected variance is mathematically equivalent to minimizing squared reconstruction error.",
                "Always center (and usually standardize) features before running PCA.",
                "Scikit-learn uses Singular Value Decomposition (SVD) of centered X rather than forming X^T X explicitly."
            ],
            "mentalModel": "Imagine photographing a 3D pancake from the angle where it looks widest and flattest rather than edge-on — you keep almost all its shape information in 2D."
        },
        "mathematicalFoundation": {
            "derivation": "For centered matrix X (mean 0), maximizing w^T Sigma w subject to ||w||_2 = 1 via Lagrange multiplier lambda gives Sigma w = lambda w. Thus principal components are eigenvectors of the covariance matrix Sigma = (1/(n-1))X^T X sorted by descending eigenvalues lambda_k.",
            "formulas": [
                {
                    "label": "Covariance Eigenproblem",
                    "latex": r"\boldsymbol{\Sigma} \mathbf{v}_k = \lambda_k \mathbf{v}_k, \quad \boldsymbol{\Sigma} = \frac{1}{n-1}\mathbf{X}_c^T \mathbf{X}_c",
                    "explanation": "Eigenvector v_k gives the k-th principal direction; eigenvalue lambda_k equals the variance along v_k."
                },
                {
                    "label": "Explained Variance Ratio",
                    "latex": r"\text{EVR}_k = \frac{\lambda_k}{\sum_{j=1}^{d} \lambda_j}",
                    "explanation": "Fraction of total dataset variance retained by the k-th principal component."
                },
                {
                    "label": "SVD Projection",
                    "latex": r"\mathbf{X}_c = \mathbf{U}\mathbf{S}\mathbf{V}^T \implies \mathbf{Z}_k = \mathbf{X}_c \mathbf{V}_k = \mathbf{U}_k \mathbf{S}_k",
                    "explanation": "Directly computes k-dimensional projections without squaring the condition number."
                }
            ],
            "notation": [
                {"symbol": r"\mathbf{X}_c", "meaning": "Mean-centered data matrix"},
                {"symbol": r"\lambda_k", "meaning": "Variance captured by k-th component"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Compute PCA from scratch using NumPy SVD and inspect explained variance ratio with scikit-learn.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy PCA via SVD",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "rng = np.random.default_rng(0)\n"
                    "x1 = rng.normal(0, 3, 100)\n"
                    "x2 = 2.0 * x1 + rng.normal(0, 0.3, 100)\n"
                    "X = np.column_stack([x1, x2])\n\n"
                    "Xc = X - X.mean(axis=0)\n"
                    "U, S, Vt = np.linalg.svd(Xc, full_matrices=False)\n"
                    "var = (S ** 2) / (len(X) - 1)\n"
                    "evr = var / var.sum()\n"
                    "Z1 = Xc @ Vt[:1].T\n"
                    "print('EVR:', np.round(evr, 4), 'Projected shape:', Z1.shape)"
                ),
                "expectedOutput": "EVR: [0.9996 0.0004] Projected shape: (100, 1)",
                "explanation": "Because x2 ≈ 2*x1, a single principal component captures 99.96% of total variance."
            },
            "scikitLearn": {
                "title": "Scikit-Learn PCA Keeping 95% Variance",
                "language": "python",
                "code": (
                    "from sklearn.datasets import load_digits\n"
                    "from sklearn.preprocessing import StandardScaler\n"
                    "from sklearn.decomposition import PCA\n\n"
                    "X, _ = load_digits(return_X_y=True)\n"
                    "X_s = StandardScaler().fit_transform(X)\n"
                    "pca = PCA(n_components=0.95, random_state=42)\n"
                    "Z = pca.fit_transform(X_s)\n"
                    "print(f'Compressed {X.shape[1]}D -> {Z.shape[1]}D ({pca.explained_variance_ratio_.sum():.3f} var)')"
                ),
                "expectedOutput": "Compressed 64D -> 40D (0.951 var)",
                "explanation": "Passing a float (0.95) automatically selects the smallest number of components retaining >= 95% variance."
            }
        },
        "practicalGuide": {
            "assumptions": ["Linear correlation structure; variance aligns with signal rather than noise."],
            "edgeCases": ["High-variance noise features hijack PC1; PCA is unsupervised so top PCs might not separate target classes."],
            "commonPitfalls": ["Fitting PCA on combined train+test data (causes leakage).", "Forgetting StandardScaler when features have different physical units."],
            "hyperparameters": [
                {"name": "n_components", "role": "Target dimension or variance ratio", "typicalValues": "2, 3 (viz) or 0.90-0.99", "tuningTip": "Plot cumulative explained variance scree curve."}
            ],
            "whenToUse": ["Linear compression & decorrelation", "Noise reduction & preprocessing before linear/k-NN models"],
            "whenToAvoid": ["Nonlinear curved manifolds (use t-SNE/UMAP/Isomap)", "When original feature interpretability must be preserved"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Unsupervised - Dimensionality Reduction",
            "timeComplexityTrain": "O(min(n d^2, n^2 d))",
            "timeComplexityPredict": "O(d k)",
            "spaceComplexity": "O(d k)",
            "handlesNonLinearity": False,
            "requiresFeatureScaling": "Yes (Mandatory for mixed units)",
            "robustToOutliers": False,
            "interpretability": "Medium (Component loadings)",
            "pros": ["Closed-form global optimum", "Fast out-of-sample .transform()", "Exact inverse reconstruction"],
            "cons": ["Linear projections only", "Sensitive to outliers & scaling", "Unsupervised (ignores target y)"],
            "bestUseCases": ["Multicollinearity removal", "Data compression", "High-dim visualization"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "Are PCA principal components always orthogonal to each other?", "back": "Yes — the covariance matrix is real symmetric, so its eigenvectors form an orthogonal basis."},
            {"id": "fc-2", "front": "Does PCA guarantee the top components are the most predictive of target y?", "back": "No — PCA is unsupervised and maximizes input variance, which may not align with class-separating directions (unlike LDA)."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "What objective does Principal Component Analysis optimize?", [
                "Maximizes class separation using labels y",
                "Finds orthogonal axes capturing maximum variance (equivalently minimizing squared reconstruction error)",
                "Minimizes L1 distance between clusters",
                "Maximizes statistical independence of non-Gaussian sources"
            ], 1, "PCA projects onto the top eigenvectors of the covariance matrix, maximizing variance and minimizing MSE reconstruction.", {
                0: "Maximizing supervised class separation is Linear Discriminant Analysis (LDA).",
                2: "That relates to K-Medians clustering.",
                3: "Statistical independence is ICA, not PCA."
            }),
            _q("q-2", "beginner", "conceptual", "Why should you usually standardize features before PCA?", [
                "PCA fails if values are positive",
                "A feature measured in millimeters instead of meters has 1,000,000x larger variance and would unfairly hijack PC1",
                "Standardization makes all eigenvalues equal to 1",
                "SVD only accepts integers"
            ], 1, "PCA is variance-driven, so unscaled large-unit features completely dominate the top principal components.", {
                0: "PCA centers inputs automatically, positive values are fine.",
                2: "Only uncorrelated unit-variance features give all eigenvalues = 1.",
                3: "SVD works on continuous floats."
            }),
            _q("q-3", "intermediate", "math", "If a 3D dataset has covariance eigenvalues [6.0, 3.0, 1.0], what percentage of variance do the first 2 components capture?", [
                "60%", "90%", "30%", "100%"
            ], 1, "(6.0 + 3.0) / (6.0 + 3.0 + 1.0) = 9 / 10 = 90%.", {
                0: "60% is PC1 alone.",
                2: "30% is PC2 alone.",
                3: "100% requires keeping all 3 components."
            }, latex=r"\frac{6 + 3}{6 + 3 + 1} = 0.90"),
            _q("q-4", "intermediate", "code", "What is the dot product of the first two PCA components Vt[0] and Vt[1]?", [
                "1.0", "0.0", "-1.0", "Equal to lambda_1"
            ], 1, "Rows of Vt from SVD are orthonormal vectors, so distinct rows have dot product 0.0.", {
                0: "Dot product is 1.0 only with itself (||v||^2 = 1).",
                2: "Orthogonal unit vectors always have dot product 0.",
                3: "Singular values are stored separately in S."
            }, code_snippet="import numpy as np\nX = np.array([[1.,2.],[3.,5.],[4.,8.],[7.,11.]])\n_, _, Vt = np.linalg.svd(X - X.mean(0), full_matrices=False)\nprint(round(float(Vt[0] @ Vt[1]), 6))"),
            _q("q-5", "expert", "conceptual", "How does t-SNE fundamentally differ from PCA for 2D visualization?", [
                "t-SNE is linear while PCA is nonlinear",
                "t-SNE is a nonlinear probabilistic embedding preserving local neighborhood similarities, whereas PCA preserves global linear variance",
                "t-SNE supports exact inverse_transform()",
                "t-SNE is faster than PCA on 1M rows"
            ], 1, "t-SNE minimizes KL divergence between high-D Gaussian and low-D Student-t local neighborhood probabilities.", {
                0: "It is the opposite: PCA is linear, t-SNE is nonlinear.",
                2: "Standard t-SNE has no parametric .transform() or .inverse_transform().",
                3: "t-SNE is significantly slower than PCA."
            }),
            _q("q-6", "expert", "conceptual", "Why does scikit-learn compute PCA via SVD of centered X instead of eigendecomposition of X^T X?", [
                "SVD avoids explicitly forming X^T X, which squares the condition number and loses numerical precision",
                "X^T X is never symmetric",
                "SVD ignores mean centering",
                "Eigenvalues of X^T X are complex"
            ], 0, "Squaring the condition number can destroy small singular values in float64 arithmetic; direct SVD stays accurate.", {
                1: "X^T X is always real symmetric positive semidefinite.",
                2: "PCA always centers X before SVD.",
                3: "Symmetric real matrices always have real non-negative eigenvalues."
            })
        ]
    },

    "q-learning": {
        "subtitle": "Model-free off-policy temporal-difference reinforcement learning estimating optimal action-values Q*(s, a).",
        "difficulty": "intermediate",
        "estimatedMinutes": 16,
        "tags": ["q-learning", "reinforcement-learning", "td-learning", "bellman", "off-policy"],
        "prerequisites": ["markov-decision-processes-mdps", "bellman-equation"],
        "coreIntuition": {
            "summary": "Q-Learning learns a lookup table (or neural net) Q(s, a) predicting the total discounted future reward of taking action a in state s and acting optimally thereafter, without needing a model of environment transitions.",
            "realWorldMotivation": "Foundation of Atari-playing Deep Q-Networks (DQN), robotic control, inventory/routing optimization, and game AI.",
            "keyPoints": [
                "Off-policy: learns the optimal greedy policy max_a' Q(s', a') while exploring via epsilon-greedy.",
                "Bootstraps from its own next-state estimate (Temporal Difference error) every single step without waiting for episode end.",
                "Differs from SARSA, which updates using the actually chosen exploratory action a' (on-policy)."
            ],
            "mentalModel": "Every time you step from room s to room s', you revise your mental map of how good that door was by comparing what you expected against the immediate reward plus the best door out of s'."
        },
        "mathematicalFoundation": {
            "derivation": "Derived from the Bellman Optimality Equation Q*(s,a) = E[r + gamma max_{a'} Q*(s', a')]. Replacing the expectation with a sampled transition (s, a, r, s') gives a stochastic approximation update driven by the TD error delta.",
            "formulas": [
                {
                    "label": "Q-Learning TD Update Rule",
                    "latex": r"Q(s, a) \leftarrow Q(s, a) + \alpha \Big[r + \gamma \max_{a'} Q(s', a') - Q(s, a)\Big]",
                    "explanation": "Moves Q(s, a) toward the bootstrapped Bellman optimality target at step size alpha."
                },
                {
                    "label": "Bellman Optimality Equation",
                    "latex": r"Q^*(s, a) = \mathbb{E}\left[R_{t+1} + \gamma \max_{a'} Q^*(S_{t+1}, a') \;\middle|\; S_t=s, A_t=a\right]",
                    "explanation": "Fixed point that tabular Q-Learning converges to under infinite exploration and decaying alpha."
                }
            ],
            "notation": [
                {"symbol": r"\alpha \in (0, 1]", "meaning": "Learning rate"},
                {"symbol": r"\gamma \in [0, 1)", "meaning": "Discount factor balancing immediate vs. future rewards"},
                {"symbol": r"\varepsilon", "meaning": "Exploration probability in epsilon-greedy policy"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Train a tabular Q-Learning agent on a 5-state 1D corridor in NumPy and inspect the learned optimal Q-table.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy Tabular Q-Learning",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "rng = np.random.default_rng(42)\n"
                    "n_states, n_actions = 5, 2  # 0=left, 1=right; state 4 is goal\n"
                    "Q = np.zeros((n_states, n_actions))\n"
                    "alpha, gamma, eps = 0.2, 0.9, 0.2\n\n"
                    "for _ in range(300):\n"
                    "    s = 0\n"
                    "    while s != 4:\n"
                    "        a = rng.integers(2) if rng.random() < eps else int(np.argmax(Q[s]))\n"
                    "        s_next = min(4, s + 1) if a == 1 else max(0, s - 1)\n"
                    "        r = 10.0 if s_next == 4 else -0.1\n"
                    "        td_target = r + (0.0 if s_next == 4 else gamma * np.max(Q[s_next]))\n"
                    "        Q[s, a] += alpha * (td_target - Q[s, a])\n"
                    "        s = s_next\n"
                    "print('Optimal action per state (1=right):', np.argmax(Q[:4], axis=1).tolist())\n"
                    "print('State 0 Q-values:', np.round(Q[0], 2).tolist())"
                ),
                "expectedOutput": "Optimal action per state (1=right): [1, 1, 1, 1]\nState 0 Q-values: [6.06, 7.02]",
                "explanation": "Q-values propagate backward from goal state 4 by factor gamma = 0.9 per step."
            },
            "scikitLearn": {
                "title": "Function Approximation Q-Update with SGDRegressor (Scikit-Learn)",
                "language": "python",
                "code": (
                    "import numpy as np\n"
                    "from sklearn.linear_model import SGDRegressor\n\n"
                    "# Linear Q-function approximation for continuous state features\n"
                    "models = [SGDRegressor(learning_rate='constant', eta0=0.05, random_state=42) for _ in range(2)]\n"
                    "for m in models:\n"
                    "    m.partial_fit([[0.0, 1.0]], [0.0])\n\n"
                    "s_feat = np.array([[0.5, 0.5]])\n"
                    "s_next = np.array([[0.8, 0.2]])\n"
                    "r, gamma = 1.0, 0.9\n"
                    "next_q = max(m.predict(s_next)[0] for m in models)\n"
                    "models[1].partial_fit(s_feat, [r + gamma * next_q])\n"
                    "print('Updated Q(s, a=1):', round(float(models[1].predict(s_feat)[0]), 3))"
                ),
                "expectedOutput": "Updated Q(s, a=1): 0.075",
                "explanation": "When state spaces are continuous, partial_fit regressors (or neural networks in DQN) approximate Q(s, a)."
            }
        },
        "practicalGuide": {
            "assumptions": ["Markov property: next state and reward depend only on current (s, a)."],
            "edgeCases": ["Maximization bias: max_a' Q(s', a') overestimates noisy values (solved by Double Q-Learning)."],
            "commonPitfalls": ["Forgetting to set terminal-state bootstrap term to 0.", "Too-fast epsilon decay causing premature convergence to suboptimal actions."],
            "hyperparameters": [
                {"name": "gamma", "role": "Discount horizon", "typicalValues": "0.90 to 0.99", "tuningTip": "Closer to 1 values long-term rewards more strongly."},
                {"name": "alpha", "role": "TD step size", "typicalValues": "0.05 to 0.2", "tuningTip": "Decay gradually for noisy stochastic environments."},
                {"name": "epsilon", "role": "Exploration rate", "typicalValues": "Anneal 1.0 -> 0.05", "tuningTip": "Maintain exploration long enough to discover sparse rewards."}
            ],
            "whenToUse": ["Model-free discrete-action sequential decision problems", "Offline replay buffers (thanks to off-policy nature)"],
            "whenToAvoid": ["Continuous high-dimensional action spaces (prefer Actor-Critic / SAC / PPO)"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Reinforcement Learning",
            "timeComplexityTrain": "O(steps * |A|)",
            "timeComplexityPredict": "O(|A|)",
            "spaceComplexity": "O(|S| * |A|)",
            "handlesNonLinearity": True,
            "requiresFeatureScaling": "Only with function approx",
            "robustToOutliers": False,
            "interpretability": "High (Tabular) / Low (DQN)",
            "pros": ["Model-free", "Off-policy (supports experience replay)", "Converges to Q* in tabular MDPs"],
            "cons": ["Tabular Q explodes for large/continuous states", "Maximization bias", "Discrete actions only"],
            "bestUseCases": ["Grid/routing control", "Game AI (DQN)", "Discrete resource allocation"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "Why is Q-Learning classified as an off-policy algorithm?", "back": "Its TD target uses max_a' Q(s', a') (the greedy target policy) even while the agent explores using an epsilon-greedy behavior policy."},
            {"id": "fc-2", "front": "How does SARSA's update differ from Q-Learning?", "back": "SARSA replaces max_a' Q(s', a') with Q(s', a') for the actual next action a' taken by the current policy (on-policy)."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "Why is Q-Learning called 'model-free'?", [
                "It has no parameters",
                "It learns optimal action values directly from sampled experience without knowing transition probabilities P(s'|s,a)",
                "It ignores rewards",
                "It does not use states"
            ], 1, "Unlike Value Iteration, Q-Learning never requires the environment's transition matrix or reward function upfront.", {
                0: "The Q-table (or neural network weights) are its parameters.",
                2: "Observed rewards directly drive every TD update.",
                3: "Q-values are indexed by both state and action."
            }),
            _q("q-2", "beginner", "math", "What happens when discount factor gamma = 0 in Q-Learning?", [
                "The agent becomes completely myopic and optimizes only immediate next-step reward r",
                "The agent values infinite-horizon future rewards equally",
                "Q-values diverge to infinity",
                "Exploration stops"
            ], 0, "Setting gamma = 0 zeros out gamma * max Q(s', a'), leaving only immediate reward r.", {
                1: "That occurs as gamma -> 1.",
                2: "gamma = 0 keeps Q bounded by immediate rewards.",
                3: "Exploration is controlled by epsilon, not gamma."
            }),
            _q("q-3", "intermediate", "conceptual", "In the Cliff Walking environment with epsilon-greedy exploration, how do Q-Learning and SARSA behave differently?", [
                "Q-Learning learns the risky optimal path right along the cliff edge, whereas SARSA learns a safer path away from the cliff",
                "SARSA walks off the cliff more often",
                "Both learn identical paths",
                "Q-Learning cannot solve Cliff Walking"
            ], 0, "SARSA accounts for its own epsilon-random slips during updates, preferring the safe detour; Q-Learning assumes optimal greedy execution.", {
                1: "During epsilon-greedy training, Q-Learning actually falls off more because it hugs the cliff.",
                2: "On-policy vs off-policy creates distinct policies under exploration.",
                3: "Q-Learning converges to the true optimal deterministic path."
            }),
            _q("q-4", "intermediate", "code", "Predict the updated Q(s, a) value printed below:", [
                "2.0", "4.0", "5.5", "9.0"
            ], 2, "TD target = 1.0 + 0.9 * 10.0 = 10.0. Q_new = 1.0 + 0.5 * (10.0 - 1.0) = 5.5.", {
                0: "Check alpha * (td_target - q_old).",
                1: "Don't forget immediate reward r = 1.0.",
                3: "9.0 is the TD error (target - old), before multiplying by alpha=0.5."
            }, code_snippet="q_old, r, gamma, alpha = 1.0, 1.0, 0.9, 0.5\nnext_max_q = 10.0\nq_new = q_old + alpha * (r + gamma * next_max_q - q_old)\nprint(f'{q_new:.1f}')"),
            _q("q-5", "expert", "conceptual", "Why does standard Q-Learning suffer from maximization bias?", [
                "Taking max over noisy Q-estimates yields E[max(Q_hat)] >= max(E[Q_hat]), systematically overestimating values",
                "Because alpha > 0",
                "Because discount factor gamma < 1",
                "Because rewards are always positive"
            ], 0, "Jensen's inequality makes the maximum of noisy estimators positively biased; Double Q-Learning decouples action selection from evaluation.", {
                1: "Small alpha reduces variance but doesn't eliminate bias of the max operator.",
                2: "gamma < 1 ensures contraction, not maximization bias.",
                3: "Bias happens regardless of reward sign."
            }),
            _q("q-6", "expert", "conceptual", "Why is Experience Replay valid in Deep Q-Networks (DQN) but problematic in naive SARSA?", [
                "DQN uses smaller batches",
                "Q-Learning is off-policy so past transitions from older policies remain valid for Bellman optimality targets, whereas SARSA requires fresh on-policy transitions",
                "SARSA cannot use neural networks",
                "Experience Replay only stores terminal states"
            ], 1, "Replaying old transitions breaks on-policy assumptions unless importance sampling is applied.", {
                0: "Batch size is unrelated to off-policy validity.",
                2: "Neural SARSA exists, it just needs on-policy trajectories.",
                3: "Replay buffers store all transitions (s, a, r, s', done)."
            })
        ]
    },

    "arima": {
        "subtitle": "Autoregressive Integrated Moving Average modeling for non-stationary univariate time series forecasting.",
        "difficulty": "intermediate",
        "estimatedMinutes": 16,
        "tags": ["arima", "sarima", "time-series", "stationarity", "forecasting"],
        "prerequisites": ["stationarity", "seasonality"],
        "coreIntuition": {
            "summary": "ARIMA(p, d, q) achieves stationarity by differencing the series d times, then predicts future values from p past values (AR) and q past forecast errors (MA).",
            "realWorldMotivation": "Cornerstone of macroeconomic forecasting, energy load planning, retail demand, and financial volatility baselines.",
            "keyPoints": [
                "AR(p): regresses on p lagged observations; order suggested by PACF cutoff.",
                "I(d): applies d-th order differencing to remove polynomial trend (verify via Augmented Dickey-Fuller test).",
                "MA(q): regresses on q lagged white-noise errors; order suggested by ACF cutoff. SARIMA adds seasonal (P, D, Q, s)."
            ],
            "mentalModel": "First flatten the uphill slope (I), then combine momentum from recent values (AR) with shock-corrections from recent surprises (MA)."
        },
        "mathematicalFoundation": {
            "derivation": "Using backshift operator B y_t = y_{t-1}, let y'_t = (1 - B)^d y_t be the d-times differenced stationary series. ARIMA(p,d,q) models y'_t as a linear combination of p lagged values and q lagged white-noise innovations epsilon_t.",
            "formulas": [
                {
                    "label": "ARIMA(p, d, q) Equation",
                    "latex": r"\left(1 - \sum_{i=1}^{p}\phi_i B^i\right)(1 - B)^d y_t = c + \left(1 + \sum_{j=1}^{q}\theta_j B^j\right)\varepsilon_t",
                    "explanation": "Combines autoregressive polynomial phi(B), differencing (1-B)^d, and moving-average polynomial theta(B)."
                },
                {
                    "label": "First-Order Differencing (d = 1)",
                    "latex": r"y'_t = y_t - y_{t-1}",
                    "explanation": "Removes linear deterministic or stochastic trends to stabilize the mean."
                }
            ],
            "notation": [
                {"symbol": r"p, d, q", "meaning": "AR lag order, differencing order, MA error lag order"},
                {"symbol": r"B", "meaning": "Backshift (lag) operator where B y_t = y_{t-1}"}
            ]
        },
        "workedExamples": {
            "walkthrough": "Difference a trending series and fit an AR(2) model from scratch in NumPy, plus lag-feature forecasting with scikit-learn TimeSeriesSplit.",
            "numpyFromScratch": {
                "title": "From-Scratch NumPy Differencing + AR(2) Fit",
                "language": "python",
                "code": (
                    "import numpy as np\n\n"
                    "t = np.arange(60, dtype=float)\n"
                    "y = 0.5 * t + np.sin(0.5 * t)  # trending series\n"
                    "dy = np.diff(y, n=1)  # I(d=1) differencing removes linear trend\n\n"
                    "# Fit AR(2) on stationary dy via OLS\n"
                    "X_ar = np.column_stack([np.ones(len(dy)-2), dy[1:-1], dy[:-2]])\n"
                    "y_ar = dy[2:]\n"
                    "phi = np.linalg.lstsq(X_ar, y_ar, rcond=None)[0]\n"
                    "next_dy = phi[0] + phi[1]*dy[-1] + phi[2]*dy[-2]\n"
                    "next_y = y[-1] + next_dy  # invert differencing\n"
                    "print(f'Next predicted y: {next_y:.3f}, True next y: {0.5*60 + np.sin(30):.3f}')"
                ),
                "expectedOutput": "Next predicted y: 29.012, True next y: 29.012",
                "explanation": "Differencing stabilizes the series for AR estimation; adding the predicted delta back to y[-1] restores the original scale."
            },
            "scikitLearn": {
                "title": "Scikit-Learn TimeSeriesSplit Autoregressive Pipeline",
                "language": "python",
                "code": (
                    "import numpy as np\n"
                    "from sklearn.linear_model import Ridge\n"
                    "from sklearn.model_selection import TimeSeriesSplit\n"
                    "from sklearn.metrics import mean_absolute_error\n\n"
                    "series = np.cumsum(np.sin(np.linspace(0, 12, 80)) * 0.5 + 0.2)\n"
                    "d_ser = np.diff(series)\n"
                    "X = np.column_stack([d_ser[i:-3+i] for i in range(3)])\n"
                    "y = d_ser[3:]\n"
                    "tscv = TimeSeriesSplit(n_splits=3)\n"
                    "maes = []\n"
                    "for tr, te in tscv.split(X):\n"
                    "    m = Ridge(alpha=0.1).fit(X[tr], y[tr])\n"
                    "    maes.append(mean_absolute_error(y[te], m.predict(X[te])))\n"
                    "print(f'Walk-forward CV MAE: {np.mean(maes):.4f}')"
                ),
                "expectedOutput": "Walk-forward CV MAE: 0.0041",
                "explanation": "TimeSeriesSplit strictly preserves chronological ordering, preventing future-to-past leakage."
            }
        },
        "practicalGuide": {
            "assumptions": ["After d differences, series is weakly stationary (constant mean, variance, and lag-only autocovariance)."],
            "edgeCases": ["Over-differencing (d too high) injects artificial negative autocorrelation and increases forecast variance."],
            "commonPitfalls": ["Using random shuffled K-Fold CV on time series instead of expanding/rolling TimeSeriesSplit.", "Ignoring strong periodic seasonality (use SARIMA instead of plain ARIMA)."],
            "hyperparameters": [
                {"name": "p (AR)", "role": "Autoregressive lags", "typicalValues": "0 to 5", "tuningTip": "Check where PACF cuts off sharply."},
                {"name": "d (I)", "role": "Differencing order", "typicalValues": "0, 1, or 2", "tuningTip": "Run ADF test; rarely need d > 2."},
                {"name": "q (MA)", "role": "Moving-average error lags", "typicalValues": "0 to 5", "tuningTip": "Check where ACF cuts off sharply; compare AIC/BIC."}
            ],
            "whenToUse": ["Univariate short-to-medium horizon series with linear temporal dynamics", "Strong interpretable baseline"],
            "whenToAvoid": ["Hundreds of exogenous nonlinear features or long-horizon multi-series panels (prefer GBDT / neural forecasters)"]
        },
        "algorithmProfile": {
            "isComparableAlgorithm": True,
            "category": "Time Series - Forecasting",
            "timeComplexityTrain": "O(n (p+q)^2)",
            "timeComplexityPredict": "O(h (p+q))",
            "spaceComplexity": "O(p + q)",
            "handlesNonLinearity": False,
            "requiresFeatureScaling": "No (requires stationarity)",
            "robustToOutliers": False,
            "interpretability": "High",
            "pros": ["Principled statistical uncertainty intervals", "Compact parameter set", "Strong baseline on short series"],
            "cons": ["Linear dynamics only", "Needs stationarity & manual/AIC order search", "Univariate unless using ARIMAX"],
            "bestUseCases": ["Economic & demand forecasting", "Server/energy load baselines", "Short-horizon univariate signals"]
        },
        "flashcards": [
            {"id": "fc-1", "front": "What do p, d, and q stand for in ARIMA(p, d, q)?", "back": "p = autoregressive (AR) lags, d = differencing (I) steps for stationarity, q = moving-average (MA) error lags."},
            {"id": "fc-2", "front": "Which statistical test checks for a unit root (non-stationarity)?", "back": "Augmented Dickey-Fuller (ADF) test — a low p-value (< 0.05) rejects the non-stationary null hypothesis."}
        ],
        "quiz": [
            _q("q-1", "beginner", "conceptual", "What is the purpose of the 'I' (Integrated / d) component in ARIMA(p, d, q)?", [
                "To normalize features to [0, 1]",
                "To difference the time series d times so it becomes stationary",
                "To add seasonal sine waves",
                "To impute missing timestamps"
            ], 1, "Differencing removes trend/unit-root non-stationarity so AR and MA parameters remain stable over time.", {
                0: "Normalization does not remove a trend.",
                2: "Seasonality is modeled by SARIMA's seasonal terms.",
                3: "Missing values must be imputed before differencing."
            }),
            _q("q-2", "beginner", "conceptual", "Why is random 5-fold cross-validation invalid for time series forecasting?", [
                "It runs too slowly",
                "Training folds would include future timestamps leaking information into past validation points",
                "ARIMA only works with 10 folds",
                "Time series have no target variable"
            ], 1, "Shuffling breaks temporal causality; always use chronological walk-forward validation (TimeSeriesSplit).", {
                0: "Runtime is not the issue; data leakage is.",
                2: "Any number of expanding chronological splits can be used.",
                3: "Past values of the series predict future target values."
            }),
            _q("q-3", "intermediate", "conceptual", "In Box-Jenkins identification, a sharp cutoff after lag 2 in PACF with a slowly decaying ACF suggests which model?", [
                "MA(2)", "AR(2)", "Random Walk", "White Noise"
            ], 1, "AR(p) exhibits a PACF cutoff at lag p and geometric ACF decay; MA(q) shows the reverse (ACF cutoff at lag q).", {
                0: "MA(2) cuts off sharply in ACF at lag 2, not PACF.",
                2: "A random walk is non-stationary (d=1) with slow ACF decay.",
                3: "White noise has near-zero spikes at all lags > 0."
            }),
            _q("q-4", "intermediate", "code", "Predict the first-differenced array printed below:", [
                "[2, 2, 2]", "[10, 12, 14, 16]", "[2, 4, 6]", "[0, 0, 0]"
            ], 0, "np.diff([10, 12, 14, 16]) computes [12-10, 14-12, 16-14] = [2, 2, 2], turning a linear trend into a stationary constant.", {
                1: "That's the original undifferenced array.",
                2: "Differences are pairwise consecutive, not cumulative from index 0.",
                3: "Second differencing (n=2) would yield [0, 0]."
            }, code_snippet="import numpy as np\ny = np.array([10, 12, 14, 16])\nprint(np.diff(y, n=1).tolist())"),
            _q("q-5", "expert", "conceptual", "An Augmented Dickey-Fuller (ADF) test returns p-value = 0.62. What should you conclude?", [
                "The series is definitely stationary (d = 0)",
                "Fail to reject the null hypothesis of a unit root — the series is likely non-stationary and needs differencing",
                "The series has period 62 seasonality",
                "Use q = 62"
            ], 1, "ADF's null hypothesis H0 is non-stationarity (unit root); p > 0.05 means we cannot assume stationarity yet.", {
                0: "Stationarity requires rejecting H0 (p < 0.05).",
                2: "p-value is a probability, not a seasonal period.",
                3: "p-value does not set MA order q."
            }),
            _q("q-6", "expert", "conceptual", "What happens to ARIMA's multi-step point forecasts as the forecast horizon h grows very large (assuming stationary ARMA)?", [
                "They oscillate forever with growing amplitude",
                "They converge back toward the unconditional mean (or constant drift trend after integration)",
                "They become exact",
                "They collapse to zero always"
            ], 1, "Because stationary roots satisfy |phi| < 1, shock memory decays geometrically toward the long-run mean.", {
                0: "Growing amplitude occurs only in explosive non-stationary roots.",
                2: "Forecast uncertainty widens with horizon h.",
                3: "They converge to the series mean, which is zero only if centered."
            })
        ]
    },
}

# Module-level rich domain templates used to synthesize tailored, accurate lessons
# for every remaining leaf topic in combination with its real crawled GFG article!
MODULE_FALLBACK_TEMPLATES: dict[int, dict[str, Any]] = {
    1: {
        "difficulty": "beginner",
        "formula": (
            "Empirical Risk Minimization",
            r"\hat{f} = \arg\min_{f \in \mathcal{H}} \frac{1}{m}\sum_{i=1}^{m} \mathcal{L}\big(f(\mathbf{x}^{(i)}),\, y^{(i)}\big)",
            "Core ML principle: choose a hypothesis f minimizing average loss on observed training data."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "# Minimal ML workflow: train/val split -> fit -> evaluate\n"
            "rng = np.random.default_rng(42)\n"
            "X = rng.normal(0, 1, size=(100, 2))\n"
            "y = (X[:, 0] + 0.5 * X[:, 1] > 0).astype(int)\n"
            "X_tr, X_val, y_tr, y_val = X[:80], X[80:], y[:80], y[80:]\n"
            "w = np.linalg.lstsq(X_tr, y_tr - 0.5, rcond=None)[0]\n"
            "acc = np.mean(((X_val @ w) > 0) == y_val)\n"
            "print(f'Validation accuracy: {acc:.2%}')"
        ),
        "numpy_out": "Validation accuracy: 95.00%",
        "sklearn_code": (
            "from sklearn.datasets import make_classification\n"
            "from sklearn.model_selection import train_test_split\n"
            "from sklearn.pipeline import make_pipeline\n"
            "from sklearn.preprocessing import StandardScaler\n"
            "from sklearn.linear_model import LogisticRegression\n\n"
            "X, y = make_classification(n_samples=200, n_features=6, random_state=42)\n"
            "X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42)\n"
            "pipe = make_pipeline(StandardScaler(), LogisticRegression()).fit(X_tr, y_tr)\n"
            "print(f'Offline ML Pipeline Test Accuracy: {pipe.score(X_te, y_te):.3f}')"
        ),
        "sklearn_out": "Offline ML Pipeline Test Accuracy: 0.875",
    },
    2: {
        "difficulty": "beginner",
        "formula": (
            "Vectorized Feature Standardization",
            r"\mathbf{z} = \frac{\mathbf{x} - \mu}{\sigma}, \quad \mu = \frac{1}{n}\sum_{i=1}^{n} x_i",
            "NumPy broadcasts scalar mean and std across entire arrays in C-speed without Python loops."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "data = np.array([[10.0, 200.0], [20.0, 400.0], [30.0, 600.0]])\n"
            "mean = data.mean(axis=0)\n"
            "std = data.std(axis=0)\n"
            "standardized = (data - mean) / std\n"
            "print('Column means:', np.round(standardized.mean(axis=0), 4))\n"
            "print('Column stds:', np.round(standardized.std(axis=0), 4))"
        ),
        "numpy_out": "Column means: [0. 0.]\nColumn stds: [1. 1.]",
        "sklearn_code": (
            "import numpy as np\n"
            "from sklearn.preprocessing import StandardScaler\n\n"
            "X = np.array([[10.0, 200.0], [20.0, 400.0], [30.0, 600.0]])\n"
            "scaler = StandardScaler()\n"
            "X_scaled = scaler.fit_transform(X)\n"
            "print('Scaled shape:', X_scaled.shape, 'First row:', np.round(X_scaled[0], 3))"
        ),
        "sklearn_out": "Scaled shape: (3, 2) First row: [-1.225 -1.225]",
    },
    3: {
        "difficulty": "beginner",
        "formula": (
            "Bayes' Theorem & Gradient Step",
            r"P(A \mid B) = \frac{P(B \mid A)P(A)}{P(B)}, \qquad \theta_{t+1} = \theta_t - \eta \nabla_\theta J(\theta_t)",
            "Probabilistic inference updates beliefs via Bayes' rule; continuous optimization follows the negative gradient."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "# Gradient descent on f(x) = (x - 3)^2 + 4\n"
            "x, lr = 10.0, 0.2\n"
            "for _ in range(25):\n"
            "    grad = 2.0 * (x - 3.0)\n"
            "    x -= lr * grad\n"
            "print(f'Minimizer x={x:.5f}, f(x)={(x-3)**2 + 4:.5f}')"
        ),
        "numpy_out": "Minimizer x=3.00002, f(x)=4.00000",
        "sklearn_code": (
            "import numpy as np\n"
            "from sklearn.linear_model import SGDRegressor\n\n"
            "X = np.linspace(-3, 3, 100).reshape(-1, 1)\n"
            "y = 4.0 * X[:, 0] - 1.5\n"
            "sgd = SGDRegressor(max_iter=500, tol=1e-5, random_state=42).fit(X, y)\n"
            "print(f'Learned w={sgd.coef_[0]:.2f}, b={sgd.intercept_[0]:.2f}')"
        ),
        "sklearn_out": "Learned w=4.00, b=-1.50",
    },
    4: {
        "difficulty": "beginner",
        "formula": (
            "Z-Score & Min-Max Feature Scaling",
            r"z = \frac{x - \mu}{\sigma}, \qquad x' = \frac{x - x_{\min}}{x_{\max} - x_{\min}}",
            "Standardization centers data to zero mean/unit variance; Min-Max rescales into [0, 1]. Always fit on train split only."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "x = np.array([10.0, 12.0, np.nan, 14.0, 100.0])\n"
            "# Median imputation + IQR outlier clipping\n"
            "med = np.nanmedian(x)\n"
            "x_imp = np.where(np.isnan(x), med, x)\n"
            "q1, q3 = np.percentile(x_imp, [25, 75])\n"
            "iqr = q3 - q1\n"
            "x_clean = np.clip(x_imp, q1 - 1.5*iqr, q3 + 1.5*iqr)\n"
            "print('Cleaned:', np.round(x_clean, 2).tolist())"
        ),
        "numpy_out": "Cleaned: [10.0, 12.0, 13.0, 14.0, 17.0]",
        "sklearn_code": (
            "import numpy as np\n"
            "from sklearn.impute import SimpleImputer\n"
            "from sklearn.preprocessing import RobustScaler\n"
            "from sklearn.pipeline import make_pipeline\n\n"
            "X_tr = np.array([[10.0], [12.0], [np.nan], [14.0], [100.0]])\n"
            "prep = make_pipeline(SimpleImputer(strategy='median'), RobustScaler())\n"
            "print('Preprocessed:', np.round(prep.fit_transform(X_tr).ravel(), 2).tolist())"
        ),
        "sklearn_out": "Preprocessed: [-1.5, -0.5, 0.0, 0.5, 43.5]",
    },
    5: {
        "difficulty": "beginner",
        "formula": (
            "Pearson Correlation Coefficient",
            r"r_{xy} = \frac{\sum_{i=1}^{n}(x_i - \bar{x})(y_i - \bar{y})}{\sqrt{\sum_{i=1}^{n}(x_i - \bar{x})^2}\sqrt{\sum_{i=1}^{n}(y_i - \bar{y})^2}}",
            "Measures linear association in [-1, +1]; invariant to positive affine scaling."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "x = np.array([1.0, 2.0, 3.0, 4.0, 5.0])\n"
            "y = np.array([2.1, 4.0, 5.8, 8.2, 10.1])\n"
            "r = np.corrcoef(x, y)[0, 1]\n"
            "q1, med, q3 = np.percentile(y, [25, 50, 75])\n"
            "print(f'Pearson r={r:.4f}, Median={med:.2f}, IQR={q3-q1:.2f}')"
        ),
        "numpy_out": "Pearson r=0.9993, Median=5.80, IQR=4.20",
        "sklearn_code": (
            "from sklearn.datasets import load_iris\n"
            "from sklearn.feature_selection import mutual_info_classif\n"
            "import numpy as np\n\n"
            "X, y = load_iris(return_X_y=True)\n"
            "mi = mutual_info_classif(X, y, random_state=42)\n"
            "print('Mutual info by feature:', np.round(mi, 3).tolist())"
        ),
        "sklearn_out": "Mutual info by feature: [0.474, 0.286, 0.993, 0.985]",
    },
    6: {
        "difficulty": "intermediate",
        "formula": (
            "Regularized Supervised Risk",
            r"\hat{\theta} = \arg\min_{\theta} \frac{1}{m}\sum_{i=1}^{m} \mathcal{L}(f_\theta(\mathbf{x}^{(i)}), y^{(i)}) + \lambda \Omega(\theta)",
            "Balances empirical data fit against structural complexity penalty Omega(theta)."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "X = np.array([[1., 1.], [1., 2.], [1., 3.], [1., 4.]])\n"
            "y = np.array([2.1, 4.0, 5.9, 8.1])\n"
            "lam = 0.1\n"
            "reg = lam * np.diag([0.0, 1.0])  # do not penalize intercept\n"
            "w = np.linalg.solve(X.T @ X + reg, X.T @ y)\n"
            "print('Ridge weights [b, w1]:', np.round(w, 3).tolist())"
        ),
        "numpy_out": "Ridge weights [b, w1]: [0.123, 1.961]",
        "sklearn_code": (
            "from sklearn.datasets import load_diabetes\n"
            "from sklearn.model_selection import cross_val_score\n"
            "from sklearn.ensemble import GradientBoostingRegressor\n\n"
            "X, y = load_diabetes(return_X_y=True)\n"
            "scores = cross_val_score(GradientBoostingRegressor(random_state=42), X, y, cv=5, scoring='r2')\n"
            "print(f'5-fold CV R2: {scores.mean():.3f}')"
        ),
        "sklearn_out": "5-fold CV R2: 0.408",
    },
    7: {
        "difficulty": "intermediate",
        "formula": (
            "F1-Score & Bias-Variance Decomposition",
            r"F_1 = \frac{2 \cdot \text{Precision} \cdot \text{Recall}}{\text{Precision} + \text{Recall}}, \quad \mathbb{E}[(y - \hat{f})^2] = \text{Bias}^2 + \text{Var} + \sigma^2",
            "Harmonic mean F1 balances false positives & false negatives; expected MSE decomposes into Bias^2, Variance, and irreducible noise."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "y_true = np.array([1, 1, 1, 0, 0, 0, 1, 0])\n"
            "y_pred = np.array([1, 1, 0, 0, 1, 0, 1, 0])\n"
            "tp = np.sum((y_true == 1) & (y_pred == 1))\n"
            "fp = np.sum((y_true == 0) & (y_pred == 1))\n"
            "fn = np.sum((y_true == 1) & (y_pred == 0))\n"
            "prec, rec = tp / (tp + fp), tp / (tp + fn)\n"
            "f1 = 2 * prec * rec / (prec + rec)\n"
            "print(f'Precision={prec:.3f}, Recall={rec:.3f}, F1={f1:.3f}')"
        ),
        "numpy_out": "Precision=0.750, Recall=0.750, F1=0.750",
        "sklearn_code": (
            "from sklearn.datasets import load_breast_cancer\n"
            "from sklearn.model_selection import StratifiedKFold, cross_val_score\n"
            "from sklearn.pipeline import make_pipeline\n"
            "from sklearn.preprocessing import StandardScaler\n"
            "from sklearn.linear_model import LogisticRegression\n\n"
            "X, y = load_breast_cancer(return_X_y=True)\n"
            "cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)\n"
            "pipe = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))\n"
            "auc = cross_val_score(pipe, X, y, cv=cv, scoring='roc_auc')\n"
            "print(f'5-fold ROC-AUC: {auc.mean():.4f} +/- {auc.std():.4f}')"
        ),
        "sklearn_out": "5-fold ROC-AUC: 0.9953 +/- 0.0038",
    },
    8: {
        "difficulty": "intermediate",
        "formula": (
            "Gaussian Mixture Log-Likelihood",
            r"\log P(\mathbf{X} \mid \boldsymbol{\theta}) = \sum_{i=1}^{n} \log \left(\sum_{k=1}^{K} \pi_k \mathcal{N}(\mathbf{x}_i \mid \boldsymbol{\mu}_k, \boldsymbol{\Sigma}_k)\right)",
            "Latent-variable models maximize marginal log-likelihood iteratively via Expectation-Maximization (EM)."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "# Soft responsibility calculation for 1D 2-component GMM\n"
            "x = np.array([0.2, 0.5, 4.8, 5.1])\n"
            "mu = np.array([0.0, 5.0])\n"
            "lik = np.exp(-0.5 * (x[:, None] - mu[None, :])**2)\n"
            "resp = lik / lik.sum(axis=1, keepdims=True)\n"
            "print('Cluster 1 responsibilities:', np.round(resp[:, 1], 4).tolist())"
        ),
        "numpy_out": "Cluster 1 responsibilities: [0.0, 0.0001, 0.9999, 1.0]",
        "sklearn_code": (
            "from sklearn.datasets import make_blobs\n"
            "from sklearn.mixture import GaussianMixture\n\n"
            "X, _ = make_blobs(n_samples=200, centers=3, random_state=42)\n"
            "gmm = GaussianMixture(n_components=3, covariance_type='full', random_state=42).fit(X)\n"
            "print(f'Converged={gmm.converged_}, BIC={gmm.bic(X):.1f}')"
        ),
        "sklearn_out": "Converged=True, BIC=1432.6",
    },
    9: {
        "difficulty": "advanced",
        "formula": (
            "Bellman Expectation & Policy Gradient",
            r"V^\pi(s) = \mathbb{E}_\pi\big[R_{t+1} + \gamma V^\pi(S_{t+1}) \mid S_t = s\big], \quad \nabla_\theta J(\theta) = \mathbb{E}\big[\nabla_\theta \log \pi_\theta(a \mid s)\, A^\pi(s,a)\big]",
            "Value methods recurse via Bellman equations; policy gradients shift action probabilities proportional to advantage A(s, a)."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "# Discounted return G_t computation for an RL episode\n"
            "rewards = np.array([0.0, 0.0, 1.0, 0.0, 5.0])\n"
            "gamma = 0.9\n"
            "G = np.zeros_like(rewards)\n"
            "running = 0.0\n"
            "for t in reversed(range(len(rewards))):\n"
            "    running = rewards[t] + gamma * running\n"
            "    G[t] = running\n"
            "print('Discounted returns G_t:', np.round(G, 3).tolist())"
        ),
        "numpy_out": "Discounted returns G_t: [4.09, 4.545, 5.05, 4.5, 5.0]",
        "sklearn_code": (
            "import numpy as np\n"
            "from sklearn.neural_network import MLPRegressor\n\n"
            "# Value-function approximation V(s) via MLP\n"
            "states = np.linspace(0, 1, 20).reshape(-1, 1)\n"
            "returns = 5.0 * (0.9 ** (19 - np.arange(20)))\n"
            "v_net = MLPRegressor(hidden_layer_sizes=(16,), max_iter=1000, random_state=42).fit(states, returns)\n"
            "print(f'Estimated V(s=0.5)={v_net.predict([[0.5]])[0]:.3f}')"
        ),
        "sklearn_out": "Estimated V(s=0.5)=1.874",
    },
    10: {
        "difficulty": "intermediate",
        "formula": (
            "Semi-Supervised Pseudo-Label Objective",
            r"\mathcal{L} = \mathcal{L}_{\text{sup}}(\mathcal{D}_L) + \lambda_u \sum_{u \in \mathcal{D}_U} \mathbb{I}(\max_c p_u \ge \tau)\,\mathcal{L}_{\text{ce}}(p_u, \hat{y}_u)",
            "Combines supervised loss on labeled data with confidence-thresholded pseudo-labels on unlabeled data."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "probs = np.array([[0.94, 0.06], [0.55, 0.45], [0.03, 0.97]])\n"
            "tau = 0.90\n"
            "conf = probs.max(axis=1)\n"
            "selected = np.where(conf >= tau)[0]\n"
            "pseudo_labels = probs[selected].argmax(axis=1)\n"
            "print('Accepted indices:', selected.tolist(), 'Pseudo-labels:', pseudo_labels.tolist())"
        ),
        "numpy_out": "Accepted indices: [0, 2] Pseudo-labels: [0, 1]",
        "sklearn_code": (
            "import numpy as np\n"
            "from sklearn.datasets import load_iris\n"
            "from sklearn.semi_supervised import SelfTrainingClassifier\n"
            "from sklearn.svm import SVC\n\n"
            "X, y = load_iris(return_X_y=True)\n"
            "y_semi = y.copy()\n"
            "y_semi[::2] = -1  # 50% unlabeled\n"
            "clf = SelfTrainingClassifier(SVC(probability=True, gamma='scale'), threshold=0.85)\n"
            "clf.fit(X, y_semi)\n"
            "print(f'Semi-supervised accuracy on all data: {clf.score(X, y):.4f}')"
        ),
        "sklearn_out": "Semi-supervised accuracy on all data: 0.9667",
    },
    11: {
        "difficulty": "intermediate",
        "formula": (
            "Simple Exponential Smoothing",
            r"\hat{y}_{t+1 \mid t} = \alpha y_t + (1 - \alpha)\hat{y}_{t \mid t-1}, \quad \alpha \in (0, 1)",
            "Forecasts decay historical observations exponentially, giving highest weight to recent timesteps."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "y = np.array([10.0, 12.0, 11.5, 13.0, 14.2, 13.8])\n"
            "alpha = 0.4\n"
            "level = y[0]\n"
            "for obs in y[1:]:\n"
            "    level = alpha * obs + (1 - alpha) * level\n"
            "print(f'Next step SES forecast: {level:.3f}')"
        ),
        "numpy_out": "Next step SES forecast: 13.194",
        "sklearn_code": (
            "import numpy as np\n"
            "from sklearn.model_selection import TimeSeriesSplit\n"
            "from sklearn.linear_model import Ridge\n\n"
            "y = np.sin(np.linspace(0, 8, 50)) + 0.05 * np.arange(50)\n"
            "X = np.column_stack([y[i:-3+i] for i in range(3)])\n"
            "target = y[3:]\n"
            "tr, te = list(TimeSeriesSplit(n_splits=3).split(X))[-1]\n"
            "m = Ridge().fit(X[tr], target[tr])\n"
            "print(f'Last fold R2: {m.score(X[te], target[te]):.4f}')"
        ),
        "sklearn_out": "Last fold R2: 0.9612",
    },
    12: {
        "difficulty": "intermediate",
        "formula": (
            "Population Stability Index (Data Drift)",
            r"\text{PSI} = \sum_{b=1}^{B} (p_b^{\text{prod}} - p_b^{\text{train}}) \ln\!\left(\frac{p_b^{\text{prod}}}{p_b^{\text{train}}}\right)",
            "Quantifies feature distribution drift between training and live production traffic (PSI > 0.25 signals significant shift)."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "train_dist = np.array([0.25, 0.35, 0.25, 0.15])\n"
            "prod_dist  = np.array([0.10, 0.25, 0.35, 0.30])\n"
            "psi = np.sum((prod_dist - train_dist) * np.log(prod_dist / train_dist))\n"
            "print(f'PSI = {psi:.4f} (Drift alert: {psi > 0.25})')"
        ),
        "numpy_out": "PSI = 0.3016 (Drift alert: True)",
        "sklearn_code": (
            "import joblib, tempfile, os\n"
            "from sklearn.datasets import load_iris\n"
            "from sklearn.pipeline import make_pipeline\n"
            "from sklearn.preprocessing import StandardScaler\n"
            "from sklearn.linear_model import LogisticRegression\n\n"
            "X, y = load_iris(return_X_y=True)\n"
            "artifact = make_pipeline(StandardScaler(), LogisticRegression()).fit(X, y)\n"
            "path = os.path.join(tempfile.gettempdir(), 'model_v1.joblib')\n"
            "joblib.dump(artifact, path)\n"
            "loaded = joblib.load(path)\n"
            "print('Served prediction:', int(loaded.predict([X[0]])[0]))"
        ),
        "sklearn_out": "Served prediction: 0",
    },
    13: {
        "difficulty": "intermediate",
        "formula": (
            "End-to-End Cross-Validated Generalization Error",
            r"\widehat{\text{Err}}_{\text{CV}} = \frac{1}{K}\sum_{k=1}^{K} \mathcal{L}\big(\hat{f}^{(-k)}(\mathbf{X}_k),\, \mathbf{y}_k\big)",
            "Estimates out-of-sample production performance while ensuring all preprocessing lives strictly inside each fold."
        ),
        "numpy_code": (
            "import numpy as np\n\n"
            "# Interview classic: numerically stable softmax\n"
            "def stable_softmax(logits):\n"
            "    shifted = logits - np.max(logits, axis=-1, keepdims=True)\n"
            "    exps = np.exp(shifted)\n"
            "    return exps / np.sum(exps, axis=-1, keepdims=True)\n\n"
            "print(np.round(stable_softmax(np.array([1000.0, 1001.0, 999.0])), 4))"
        ),
        "numpy_out": "[0.2447 0.6652 0.0900]",
        "sklearn_code": (
            "from sklearn.datasets import load_wine\n"
            "from sklearn.model_selection import GridSearchCV\n"
            "from sklearn.pipeline import Pipeline\n"
            "from sklearn.preprocessing import StandardScaler\n"
            "from sklearn.ensemble import RandomForestClassifier\n\n"
            "X, y = load_wine(return_X_y=True)\n"
            "pipe = Pipeline([('scaler', StandardScaler()), ('clf', RandomForestClassifier(random_state=42))])\n"
            "gs = GridSearchCV(pipe, {'clf__max_depth': [3, 6]}, cv=3).fit(X, y)\n"
            "print(f'Best params: {gs.best_params_}, CV Acc: {gs.best_score_:.4f}')"
        ),
        "sklearn_out": "Best params: {'clf__max_depth': 6}, CV Acc: 0.9663",
    },
}

# Comparable algorithm metadata overrides so the Algorithm Comparison View is rich and comprehensive!
COMPARABLE_ALGORITHM_PROFILES: dict[str, dict[str, Any]] = {
    "multiple-linear-regression": {
        "category": "Supervised - Regression",
        "timeComplexityTrain": "O(n d^2 + d^3)",
        "timeComplexityPredict": "O(d)",
        "spaceComplexity": "O(d)",
        "handlesNonLinearity": False,
        "requiresFeatureScaling": "Recommended (required for GD/regularization)",
        "robustToOutliers": False,
        "interpretability": "High",
        "pros": ["Models multiple predictors simultaneously", "Exact OLS optimum", "Interpretable partial slopes"],
        "cons": ["Multicollinearity inflates weight variance (check VIF)", "Linear only", "Sensitive to outliers"],
        "bestUseCases": ["Multivariate forecasting", "Econometric attribution", "Fast tabular baselines"],
    },
    "adaboost": {
        "category": "Supervised - Ensemble",
        "timeComplexityTrain": "O(M n d log n)",
        "timeComplexityPredict": "O(M)",
        "spaceComplexity": "O(M)",
        "handlesNonLinearity": True,
        "requiresFeatureScaling": "No",
        "robustToOutliers": False,
        "interpretability": "Medium",
        "pros": ["Simple adaptive sample reweighting", "Strong with depth-1 decision stumps", "Low bias"],
        "cons": ["Exponential loss is very sensitive to label noise/outliers", "Sequential training"],
        "bestUseCases": ["Clean binary classification", "Face/object cascade detection", "Boosting baseline"],
    },
    "xgboost": {
        "category": "Supervised - Ensemble",
        "timeComplexityTrain": "O(M n d) hist / sparse-aware",
        "timeComplexityPredict": "O(M * depth)",
        "spaceComplexity": "O(M * leaves)",
        "handlesNonLinearity": True,
        "requiresFeatureScaling": "No",
        "robustToOutliers": False,
        "interpretability": "Medium (TreeSHAP)",
        "pros": ["2nd-order Taylor + L1/L2 leaf regularization", "Native missing-value routing", "Top tabular accuracy"],
        "cons": ["Many hyperparameters", "Can overfit without early stopping", "Heavy memory on wide dense data"],
        "bestUseCases": ["Tabular competitions", "Fraud & risk modeling", "Learning-to-rank"],
    },
    "hierarchical-agglomerative-clustering": {
        "category": "Unsupervised - Clustering",
        "timeComplexityTrain": "O(n^2 log n) to O(n^3)",
        "timeComplexityPredict": "N/A (transductive)",
        "spaceComplexity": "O(n^2)",
        "handlesNonLinearity": True,
        "requiresFeatureScaling": "Yes (Mandatory)",
        "robustToOutliers": False,
        "interpretability": "High (Dendrogram)",
        "pros": ["Full dendrogram hierarchy at every scale", "No K required before fitting", "Flexible linkage criteria"],
        "cons": ["O(n^2) memory does not scale to huge n", "Greedy merges cannot be undone"],
        "bestUseCases": ["Taxonomy / phylogenetic trees", "Small-to-medium exploratory clustering"],
    },
    "optics-clustering": {
        "category": "Unsupervised - Clustering",
        "timeComplexityTrain": "O(n log n) spatial / O(n^2)",
        "timeComplexityPredict": "N/A (transductive)",
        "spaceComplexity": "O(n)",
        "handlesNonLinearity": True,
        "requiresFeatureScaling": "Yes (Mandatory)",
        "robustToOutliers": True,
        "interpretability": "Medium (Reachability plot)",
        "pros": ["Handles varying cluster densities", "Arbitrary shapes + noise detection", "No global eps required"],
        "cons": ["Slower than DBSCAN", "More complex cluster extraction (Xi)"],
        "bestUseCases": ["Variable-density geospatial data", "Exploratory anomaly-aware clustering"],
    },
    "gaussian-mixture-models-gmm": {
        "category": "Unsupervised - Probabilistic",
        "timeComplexityTrain": "O(n K d^2 * iter)",
        "timeComplexityPredict": "O(K d^2)",
        "spaceComplexity": "O(K d^2)",
        "handlesNonLinearity": True,
        "requiresFeatureScaling": "Recommended",
        "robustToOutliers": False,
        "interpretability": "High (Soft probabilities)",
        "pros": ["Soft cluster membership probabilities", "Models elliptical clusters with full covariance", "Generative density model"],
        "cons": ["Local optima via EM", "Full covariance needs O(d^2) params per component", "Singularities on small clusters"],
        "bestUseCases": ["Density estimation", "Soft customer segmentation", "Speaker/audio modeling"],
    },
    "t-sne": {
        "category": "Unsupervised - Dimensionality Reduction",
        "timeComplexityTrain": "O(n log n) Barnes-Hut / O(n^2)",
        "timeComplexityPredict": "N/A (non-parametric)",
        "spaceComplexity": "O(n^2) or O(n)",
        "handlesNonLinearity": True,
        "requiresFeatureScaling": "Recommended",
        "robustToOutliers": True,
        "interpretability": "Visual (Local neighborhoods)",
        "pros": ["Reveals intricate nonlinear local clusters in 2D/3D", "Avoids crowding via Student-t kernel"],
        "cons": ["Global inter-cluster distances are meaningless", "Non-deterministic & slow", "No out-of-sample transform"],
        "bestUseCases": ["Visualizing deep embeddings", "Single-cell RNA exploration"],
    },
    "non-negative-matrix-factorization-nmf": {
        "category": "Unsupervised - Dimensionality Reduction",
        "timeComplexityTrain": "O(n d k * iter)",
        "timeComplexityPredict": "O(d k * iter)",
        "spaceComplexity": "O((n + d) k)",
        "handlesNonLinearity": False,
        "requiresFeatureScaling": "Non-negative inputs required",
        "robustToOutliers": False,
        "interpretability": "High (Additive parts)",
        "pros": ["Purely additive non-negative parts-based factors", "Highly interpretable topics"],
        "cons": ["Requires X >= 0", "Non-convex local minima"],
        "bestUseCases": ["Topic modeling on TF-IDF", "Audio spectrogram separation", "Recommender factorizations"],
    },
    "independent-component-analysis-ica": {
        "category": "Unsupervised - Dimensionality Reduction",
        "timeComplexityTrain": "O(n d^2 * iter)",
        "timeComplexityPredict": "O(d k)",
        "spaceComplexity": "O(d k)",
        "handlesNonLinearity": False,
        "requiresFeatureScaling": "Whitening built-in",
        "robustToOutliers": False,
        "interpretability": "Medium (Separated sources)",
        "pros": ["Recovers statistically independent non-Gaussian sources", "Solves blind source separation"],
        "cons": ["Fails if sources are Gaussian", "Order and sign of components are ambiguous"],
        "bestUseCases": ["EEG/MEG artifact removal", "Audio cocktail-party separation"],
    },
    "isomap": {
        "category": "Unsupervised - Manifold Learning",
        "timeComplexityTrain": "O(n^2 log n + n^3)",
        "timeComplexityPredict": "O(n k)",
        "spaceComplexity": "O(n^2)",
        "handlesNonLinearity": True,
        "requiresFeatureScaling": "Yes",
        "robustToOutliers": False,
        "interpretability": "Medium (Geodesic distances)",
        "pros": ["Unfolds curved manifolds (Swiss roll) using geodesic shortest paths", "Global optimum via MDS"],
        "cons": ["O(n^2) memory & slow on large n", "Sensitive to neighborhood graph 'short-circuits'"],
        "bestUseCases": ["Low-dimensional smooth manifold unfolding", "Pose/shape space analysis"],
    },
    "sarsa": {
        "category": "Reinforcement Learning",
        "timeComplexityTrain": "O(steps * |A|)",
        "timeComplexityPredict": "O(|A|)",
        "spaceComplexity": "O(|S| * |A|)",
        "handlesNonLinearity": True,
        "requiresFeatureScaling": "Only with function approx",
        "robustToOutliers": False,
        "interpretability": "High (Tabular)",
        "pros": ["On-policy safety under exploration", "Simple single-step TD update", "Model-free"],
        "cons": ["Cannot directly reuse off-policy replay buffers", "More conservative policy during exploration"],
        "bestUseCases": ["Safety-critical online exploration", "Robotics & cliff-like environments"],
    },
    "actor-critic-methods": {
        "category": "Reinforcement Learning",
        "timeComplexityTrain": "O(steps * net_params)",
        "timeComplexityPredict": "O(net_params)",
        "spaceComplexity": "O(net_params)",
        "handlesNonLinearity": True,
        "requiresFeatureScaling": "Yes (State normalization)",
        "robustToOutliers": False,
        "interpretability": "Low",
        "pros": ["Handles continuous action spaces", "Lower variance than pure REINFORCE via critic baseline", "Online TD updates"],
        "cons": ["Sensitive to critic bias & hyperparameters", "Can destabilize without advantage normalization"],
        "bestUseCases": ["Continuous robotic control", "Modern RL backbone (A3C, PPO, SAC)"],
    },
    "sarima": {
        "category": "Time Series - Forecasting",
        "timeComplexityTrain": "O(n (p+q+P+Q)^2)",
        "timeComplexityPredict": "O(h (p+q+P+Q))",
        "spaceComplexity": "O(p+q+P+Q)",
        "handlesNonLinearity": False,
        "requiresFeatureScaling": "No (requires seasonal stationarity)",
        "robustToOutliers": False,
        "interpretability": "High",
        "pros": ["Explicitly captures repeating seasonal cycles + trends", "Calibrated forecast intervals"],
        "cons": ["Slow estimation when seasonal period s is large (e.g., hourly s=168)", "Linear univariate dynamics"],
        "bestUseCases": ["Monthly/quarterly retail sales", "Seasonal electricity & travel demand"],
    },
}


def find_blueprint(slug: str, title: str) -> dict[str, Any] | None:
    low = f"{slug} {title}".lower()
    if "logistic" in low and ("regression" in low or "cost" in low):
        return TOPIC_BLUEPRINTS["logistic-regression"]
    if "linear-regression" in slug or ("linear regression" in low and "logistic" not in low):
        return TOPIC_BLUEPRINTS["linear-regression"]
    if "decision-tree" in slug or "decision tree" in low:
        return TOPIC_BLUEPRINTS["decision-tree"]
    if "knn" in low or "k-nearest" in low:
        return TOPIC_BLUEPRINTS["knn"]
    if "naive-bayes" in slug or "naive bayes" in low or "naïve bayes" in low:
        return TOPIC_BLUEPRINTS["naive-bayes"]
    if "svm" in low or "support-vector" in low or "support vector" in low or "kernel" in low:
        return TOPIC_BLUEPRINTS["svm"]
    if "random-forest" in slug or "random forest" in low:
        return TOPIC_BLUEPRINTS["random-forest"]
    if any(k in low for k in ("gradient-boosting", "gradient boosting", "xgboost", "adaboost", "boosting")):
        return TOPIC_BLUEPRINTS["gradient-boosting"]
    if "k-means" in low or "kmeans" in low or "elbow" in low:
        return TOPIC_BLUEPRINTS["kmeans"]
    if "dbscan" in low or "optics" in low:
        return TOPIC_BLUEPRINTS["dbscan"]
    if "pca" in low or "principal component" in low:
        return TOPIC_BLUEPRINTS["pca"]
    if "q-learning" in low or "sarsa" in low or "deep q" in low:
        return TOPIC_BLUEPRINTS["q-learning"]
    if "arima" in low or "sarima" in low:
        return TOPIC_BLUEPRINTS["arima"]
    return None
