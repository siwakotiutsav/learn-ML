#!/usr/bin/env python3
"""
Polite recursive GeeksforGeeks Machine Learning Tutorial crawler (2-3 levels deep).

Crawls https://www.geeksforgeeks.org/machine-learning/machine-learning-tutorial/
with rate-limiting delays, exponential backoff retries, disk caching, and URL
deduplication. Extracts the full nested 13-module hierarchy into
assets/data/sitemap.json and caches parsed article payloads in
tools/scraper/cache/ for offline lesson digitization.
"""

from __future__ import annotations

import hashlib
import json
import os
import random
import re
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import urljoin, urlparse, urlunparse

import requests
from bs4 import BeautifulSoup, Tag

ROOT_URL = "https://www.geeksforgeeks.org/machine-learning/machine-learning-tutorial/"

PROJECT_ROOT = Path(__file__).resolve().parents[2]
CACHE_DIR = Path(__file__).resolve().parent / "cache"
RAW_HTML_DIR = CACHE_DIR / "html"
PARSED_DIR = CACHE_DIR / "parsed"
SITEMAP_PATH = PROJECT_ROOT / "assets" / "data" / "sitemap.json"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

# Canonical 13 modules and their topic seeds / keyword patterns for clean mapping
CANONICAL_MODULES: list[dict[str, Any]] = [
    {
        "number": 1,
        "id": "ml-fundamentals",
        "title": "ML Fundamentals",
        "description": "Core foundations of Machine Learning, AI vs ML vs Deep Learning, and the end-to-end ML workflow.",
        "heading_keywords": ["fundamental", "introduction to machine learning", "ml fundamentals", "basics"],
        "seed_topics": [
            ("Introduction to Machine Learning", "https://www.geeksforgeeks.org/machine-learning/machine-learning/"),
            ("AI vs ML vs Deep Learning", "https://www.geeksforgeeks.org/artificial-intelligence/difference-between-artificial-intelligence-vs-machine-learning-vs-deep-learning/"),
            ("Machine Learning Workflow", "https://www.geeksforgeeks.org/machine-learning/machine-learning-lifecycle/"),
        ],
    },
    {
        "number": 2,
        "id": "python-for-ml",
        "title": "Python for ML",
        "description": "Python fundamentals and the core scientific stack: NumPy, Pandas, Matplotlib, Seaborn, and Scikit-learn.",
        "heading_keywords": ["python for machine learning", "python for ml", "python"],
        "seed_topics": [
            ("Python Introduction", "https://www.geeksforgeeks.org/python/introduction-to-python/"),
            ("Python Variables", "https://www.geeksforgeeks.org/python/python-variables/"),
            ("Python Data Types", "https://www.geeksforgeeks.org/python/python-data-types/"),
            ("Python Operators", "https://www.geeksforgeeks.org/python/python-operators/"),
            ("Conditional Statements in Python", "https://www.geeksforgeeks.org/python/conditional-statements-in-python/"),
            ("Loops in Python", "https://www.geeksforgeeks.org/python/loops-in-python/"),
            ("Python Functions", "https://www.geeksforgeeks.org/python/python-functions/"),
            ("Python Lists", "https://www.geeksforgeeks.org/python/python-lists/"),
            ("Python Dictionary", "https://www.geeksforgeeks.org/python/python-dictionary/"),
            ("NumPy for ML", "https://www.geeksforgeeks.org/numpy/numpy-tutorial/"),
            ("Pandas for ML", "https://www.geeksforgeeks.org/pandas/pandas-tutorial/"),
            ("Matplotlib for ML", "https://www.geeksforgeeks.org/python/matplotlib-tutorial/"),
            ("Seaborn for ML", "https://www.geeksforgeeks.org/python/python-seaborn-tutorial/"),
            ("Scikit-learn for ML", "https://www.geeksforgeeks.org/machine-learning/learning-model-building-scikit-learn-python-machine-learning-library/"),
        ],
    },
    {
        "number": 3,
        "id": "mathematics-for-ml",
        "title": "Mathematics for ML",
        "description": "Probability, statistics, linear algebra, and calculus powering modern machine learning.",
        "heading_keywords": ["math", "mathematics", "statistics", "probability", "linear algebra"],
        "seed_topics": [
            ("Basic Probability", "https://www.geeksforgeeks.org/maths/probability-in-maths/"),
            ("Conditional Probability", "https://www.geeksforgeeks.org/maths/conditional-probability/"),
            ("Bayes' Theorem", "https://www.geeksforgeeks.org/maths/bayes-theorem/"),
            ("Probability Distributions", "https://www.geeksforgeeks.org/maths/probability-distribution/"),
            ("Descriptive & Inferential Statistics", "https://www.geeksforgeeks.org/maths/descriptive-statistics/"),
            ("Skewness and Kurtosis", "https://www.geeksforgeeks.org/maths/skewness-and-kurtosis-in-statistics/"),
            ("Pearson & Spearman Correlation", "https://www.geeksforgeeks.org/dsa/program-find-correlation-coefficient/"),
            ("Vectors", "https://www.geeksforgeeks.org/maths/vectors-in-maths/"),
            ("Matrices", "https://www.geeksforgeeks.org/maths/matrices/"),
            ("Dot Product", "https://www.geeksforgeeks.org/maths/dot-product/"),
            ("Linear Equations", "https://www.geeksforgeeks.org/maths/linear-equations/"),
            ("Differentiation", "https://www.geeksforgeeks.org/maths/differentiation/"),
            ("Gradient Descent", "https://www.geeksforgeeks.org/machine-learning/gradient-descent-algorithm-and-its-variants/"),
        ],
    },
    {
        "number": 4,
        "id": "data-preparation",
        "title": "Data Preparation",
        "description": "Cleaning, handling missing values and outliers, splitting, scaling, selection, engineering, and imbalanced datasets.",
        "heading_keywords": ["data preparation", "data preprocessing", "preprocessing"],
        "seed_topics": [
            ("Data Preparation Introduction", "https://www.geeksforgeeks.org/machine-learning/data-preprocessing-machine-learning-python/"),
            ("Data Cleaning", "https://www.geeksforgeeks.org/data-analysis/data-cleansing-introduction/"),
            ("Handling Missing Values", "https://www.geeksforgeeks.org/machine-learning/ml-handling-missing-values/"),
            ("Handling Outliers", "https://www.geeksforgeeks.org/machine-learning/detect-and-remove-the-outliers-using-python/"),
            ("Splitting Data (Train/Val/Test)", "https://www.geeksforgeeks.org/machine-learning/splitting-data-for-machine-learning-models/"),
            ("Feature Selection", "https://www.geeksforgeeks.org/machine-learning/feature-selection-techniques-in-machine-learning/"),
            ("Feature Scaling", "https://www.geeksforgeeks.org/machine-learning/ml-feature-scaling-part-2/"),
            ("Feature Engineering", "https://www.geeksforgeeks.org/machine-learning/what-is-feature-engineering/"),
            ("Feature Extraction", "https://www.geeksforgeeks.org/machine-learning/feature-extraction-techniques-nlp/"),
            ("Handling Imbalanced Data", "https://www.geeksforgeeks.org/machine-learning/ml-handling-imbalanced-data-with-smote-and-near-miss-algorithm-in-python/"),
        ],
    },
    {
        "number": 5,
        "id": "exploratory-data-analysis",
        "title": "Exploratory Data Analysis",
        "description": "Univariate, bivariate, multivariate analysis, data visualization, correlation analysis, and advanced EDA.",
        "heading_keywords": ["exploratory data analysis", "eda"],
        "seed_topics": [
            ("EDA Introduction", "https://www.geeksforgeeks.org/data-analysis/what-is-exploratory-data-analysis/"),
            ("Univariate, Bivariate & Multivariate Analysis", "https://www.geeksforgeeks.org/data-analysis/univariate-bivariate-and-multivariate-data-and-its-analysis/"),
            ("Data Visualization", "https://www.geeksforgeeks.org/data-visualization/data-visualization-and-its-importance/"),
            ("Correlation Analysis", "https://www.geeksforgeeks.org/data-science/exploring-correlation-in-python/"),
            ("Advanced EDA", "https://www.geeksforgeeks.org/data-analysis/exploratory-data-analysis-in-python/"),
        ],
    },
    {
        "number": 6,
        "id": "supervised-learning",
        "title": "Supervised Learning",
        "description": "Classification and regression algorithms from Linear/Logistic Regression to Trees, k-NN, Naïve Bayes, SVM, Ensembles, and Random Forests.",
        "heading_keywords": ["supervised learning", "classification", "regression"],
        "seed_topics": [
            ("Classification & Regression Overview", "https://www.geeksforgeeks.org/machine-learning/supervised-machine-learning/"),
            ("Linear Regression", "https://www.geeksforgeeks.org/machine-learning/ml-linear-regression/"),
            ("Multiple Linear Regression", "https://www.geeksforgeeks.org/machine-learning/ml-multiple-linear-regression-using-python/"),
            ("Logistic Regression", "https://www.geeksforgeeks.org/machine-learning/understanding-logistic-regression/"),
            ("Logistic Regression Cost Function", "https://www.geeksforgeeks.org/machine-learning/cost-function-in-logistic-regression/"),
            ("Decision Trees", "https://www.geeksforgeeks.org/machine-learning/decision-tree/"),
            ("Decision Tree Types & Splitting Criteria", "https://www.geeksforgeeks.org/machine-learning/decision-tree-introduction-example/"),
            ("Decision Tree Implementation", "https://www.geeksforgeeks.org/machine-learning/decision-tree-implementation-python/"),
            ("k-Nearest Neighbors (k-NN)", "https://www.geeksforgeeks.org/machine-learning/k-nearest-neighbours/"),
            ("k-NN Decision Boundaries", "https://www.geeksforgeeks.org/machine-learning/plotting-decision-boundary-for-knn/"),
            ("Naïve Bayes Classifier", "https://www.geeksforgeeks.org/machine-learning/naive-bayes-classifiers/"),
            ("Gaussian Naïve Bayes", "https://www.geeksforgeeks.org/machine-learning/gaussian-naive-bayes/"),
            ("Multinomial Naïve Bayes", "https://www.geeksforgeeks.org/machine-learning/multinomial-naive-bayes/"),
            ("Bernoulli Naïve Bayes", "https://www.geeksforgeeks.org/machine-learning/bernoulli-naive-bayes/"),
            ("Linear Support Vector Machine (SVM)", "https://www.geeksforgeeks.org/machine-learning/support-vector-machine-algorithm/"),
            ("Non-Linear SVM & Kernel Trick", "https://www.geeksforgeeks.org/machine-learning/major-kernel-functions-in-support-vector-machine-svm/"),
            ("Ensemble Learning Overview", "https://www.geeksforgeeks.org/machine-learning/ensemble-methods-in-python/"),
            ("Bagging and Boosting", "https://www.geeksforgeeks.org/machine-learning/bagging-vs-boosting-in-machine-learning/"),
            ("AdaBoost", "https://www.geeksforgeeks.org/machine-learning/boosting-in-machine-learning-boosting-and-adaboost/"),
            ("Gradient Boosting", "https://www.geeksforgeeks.org/machine-learning/ml-gradient-boosting/"),
            ("XGBoost", "https://www.geeksforgeeks.org/machine-learning/xgboost/"),
            ("Random Forest Classifier", "https://www.geeksforgeeks.org/machine-learning/random-forest-algorithm-in-machine-learning/"),
            ("Random Forest Regression", "https://www.geeksforgeeks.org/machine-learning/random-forest-regression-in-python/"),
        ],
    },
    {
        "number": 7,
        "id": "model-evaluation-optimization",
        "title": "Model Evaluation & Optimization",
        "description": "Classification and regression metrics, cross-validation, bias-variance tradeoff, regularization, hyperparameter tuning, and model selection.",
        "heading_keywords": ["model evaluation", "evaluation", "optimization", "tuning"],
        "seed_topics": [
            ("Confusion Matrix", "https://www.geeksforgeeks.org/machine-learning/confusion-matrix-machine-learning/"),
            ("Precision, Recall & F1-Score", "https://www.geeksforgeeks.org/machine-learning/f1-score-in-machine-learning/"),
            ("AUC-ROC Curve", "https://www.geeksforgeeks.org/machine-learning/auc-roc-curve/"),
            ("Regression Metrics (MAE, MSE, RMSE, R²)", "https://www.geeksforgeeks.org/machine-learning/regression-metrics/"),
            ("Cross-Validation", "https://www.geeksforgeeks.org/machine-learning/cross-validation-machine-learning/"),
            ("Overfitting & Underfitting", "https://www.geeksforgeeks.org/machine-learning/underfitting-and-overfitting-in-machine-learning/"),
            ("Bias-Variance Tradeoff", "https://www.geeksforgeeks.org/machine-learning/bias-vs-variance-in-machine-learning/"),
            ("Regularization (L1/L2/ElasticNet)", "https://www.geeksforgeeks.org/machine-learning/regularization-in-machine-learning/"),
            ("Hyperparameter Tuning", "https://www.geeksforgeeks.org/machine-learning/hyperparameter-tuning/"),
            ("Model Selection", "https://www.geeksforgeeks.org/machine-learning/model-selection-in-machine-learning/"),
        ],
    },
    {
        "number": 8,
        "id": "unsupervised-learning",
        "title": "Unsupervised Learning",
        "description": "Clustering, probabilistic mixture models, dimensionality reduction, association rules, and anomaly detection.",
        "heading_keywords": ["unsupervised learning", "clustering", "dimensionality reduction"],
        "seed_topics": [
            ("K-Means Clustering", "https://www.geeksforgeeks.org/machine-learning/k-means-clustering-introduction/"),
            ("Elbow Method", "https://www.geeksforgeeks.org/machine-learning/elbow-method-for-optimal-value-of-k-in-kmeans/"),
            ("K-Means++", "https://www.geeksforgeeks.org/machine-learning/ml-k-means-algorithm/"),
            ("Hierarchical & Agglomerative Clustering", "https://www.geeksforgeeks.org/machine-learning/hierarchical-clustering/"),
            ("DBSCAN Clustering", "https://www.geeksforgeeks.org/machine-learning/dbscan-clustering-in-ml-density-based-clustering/"),
            ("OPTICS Clustering", "https://www.geeksforgeeks.org/machine-learning/ml-optics-clustering-explanation/"),
            ("Gaussian Mixture Models (GMM)", "https://www.geeksforgeeks.org/machine-learning/gaussian-mixture-model/"),
            ("Expectation-Maximization (EM)", "https://www.geeksforgeeks.org/machine-learning/ml-expectation-maximization-algorithm/"),
            ("Principal Component Analysis (PCA)", "https://www.geeksforgeeks.org/data-analysis/principal-component-analysis-pca/"),
            ("t-SNE", "https://www.geeksforgeeks.org/machine-learning/ml-t-distributed-stochastic-neighbor-embedding-t-sne-algorithm/"),
            ("Non-Negative Matrix Factorization (NMF)", "https://www.geeksforgeeks.org/machine-learning/non-negative-matrix-factorization/"),
            ("Independent Component Analysis (ICA)", "https://www.geeksforgeeks.org/machine-learning/blind-source-separation-using-fastica-in-scikit-learn/"),
            ("Isomap", "https://www.geeksforgeeks.org/machine-learning/isomap-a-non-linear-dimensionality-reduction-technique/"),
            ("Apriori Algorithm", "https://www.geeksforgeeks.org/machine-learning/apriori-algorithm/"),
            ("FP-Growth Algorithm", "https://www.geeksforgeeks.org/machine-learning/ml-frequent-pattern-growth-algorithm/"),
            ("Anomaly Detection", "https://www.geeksforgeeks.org/machine-learning/machine-learning-for-anomaly-detection/"),
        ],
    },
    {
        "number": 9,
        "id": "reinforcement-learning",
        "title": "Reinforcement Learning",
        "description": "Markov Decision Processes, Bellman equations, value iteration, temporal-difference learning, and policy gradient methods.",
        "heading_keywords": ["reinforcement learning", "mdp", "q-learning"],
        "seed_topics": [
            ("Markov Decision Processes (MDPs)", "https://www.geeksforgeeks.org/machine-learning/markov-decision-process/"),
            ("Bellman Equation", "https://www.geeksforgeeks.org/machine-learning/bellman-equation/"),
            ("Value Iteration", "https://www.geeksforgeeks.org/machine-learning/implement-value-iteration-in-python/"),
            ("Q-Learning", "https://www.geeksforgeeks.org/machine-learning/q-learning-in-python/"),
            ("SARSA", "https://www.geeksforgeeks.org/machine-learning/sarsa-reinforcement-learning/"),
            ("REINFORCE Policy Gradient", "https://www.geeksforgeeks.org/deep-learning/policy-gradient-methods-in-reinforcement-learning/"),
            ("Actor-Critic Methods", "https://www.geeksforgeeks.org/machine-learning/actor-critic-algorithm-in-reinforcement-learning/"),
            ("Asynchronous Advantage Actor-Critic (A3C)", "https://www.geeksforgeeks.org/deep-learning/asynchronous-advantage-actor-critic-a3c-algorithm/"),
        ],
    },
    {
        "number": 10,
        "id": "semi-self-supervised-learning",
        "title": "Semi-Supervised & Self-Supervised Learning",
        "description": "Leveraging unlabeled data via semi-supervised classification, self-training, and self-supervised representations.",
        "heading_keywords": ["semi-supervised", "self-supervised", "semi supervised"],
        "seed_topics": [
            ("Semi-Supervised Learning & Classification", "https://www.geeksforgeeks.org/machine-learning/ml-semi-supervised-learning/"),
            ("Self-Training", "https://www.geeksforgeeks.org/machine-learning/ml-self-training-in-semi-supervised-learning/"),
            ("Self-Supervised Learning", "https://www.geeksforgeeks.org/machine-learning/self-supervised-learning-ssl/"),
        ],
    },
    {
        "number": 11,
        "id": "time-series-forecasting",
        "title": "Time Series & Forecasting",
        "description": "Temporal modeling, seasonality, stationarity testing, exponential smoothing, ARIMA, and SARIMA.",
        "heading_keywords": ["time series", "forecasting", "arima"],
        "seed_topics": [
            ("Time Series Introduction", "https://www.geeksforgeeks.org/machine-learning/what-is-time-series-data/"),
            ("Seasonality in Time Series", "https://www.geeksforgeeks.org/machine-learning/seasonality-in-time-series-data/"),
            ("Stationarity in Time Series", "https://www.geeksforgeeks.org/machine-learning/stationarity-of-time-series-data-using-python/"),
            ("Exponential Smoothing", "https://www.geeksforgeeks.org/machine-learning/exponential-smoothing-for-time-series-forecasting/"),
            ("ARIMA", "https://www.geeksforgeeks.org/machine-learning/python-arima-model-for-time-series-forecasting/"),
            ("SARIMA", "https://www.geeksforgeeks.org/machine-learning/sarima-seasonal-autoregressive-integrated-moving-average/"),
        ],
    },
    {
        "number": 12,
        "id": "deployment-mlops",
        "title": "Deployment & MLOps",
        "description": "Serving ML models with Streamlit, Gradio, Flask, FastAPI, MLOps lifecycle, CI/CD pipelines, and end-to-end systems.",
        "heading_keywords": ["deployment", "mlops", "fastapi", "streamlit"],
        "seed_topics": [
            ("ML Model Deployment", "https://www.geeksforgeeks.org/machine-learning/deploy-a-machine-learning-model-using-streamlit-library/"),
            ("Streamlit for ML", "https://www.geeksforgeeks.org/python/a-beginners-guide-to-streamlit/"),
            ("Gradio for ML", "https://www.geeksforgeeks.org/python/build-and-deploy-machine-learning-web-apps-using-gradio/"),
            ("Flask ML Serving", "https://www.geeksforgeeks.org/machine-learning/deploy-machine-learning-model-using-flask/"),
            ("FastAPI ML Serving", "https://www.geeksforgeeks.org/python/deploying-ml-models-as-api-using-fastapi/"),
            ("MLOps Foundations", "https://www.geeksforgeeks.org/machine-learning/what-is-mlops/"),
            ("CI/CD in MLOps", "https://www.geeksforgeeks.org/machine-learning/ci-cd-in-mlops/"),
            ("End-to-End MLOps Pipeline", "https://www.geeksforgeeks.org/machine-learning/end-to-end-mlops-pipeline/"),
        ],
    },
    {
        "number": 13,
        "id": "projects-practice",
        "title": "Projects & Practice",
        "description": "Applied machine learning projects, conceptual interview mastery, and ML coding interview drills.",
        "heading_keywords": ["project", "practice", "interview"],
        "seed_topics": [
            ("Machine Learning Projects", "https://www.geeksforgeeks.org/machine-learning/machine-learning-projects/"),
            ("ML Interview Questions & Answers", "https://www.geeksforgeeks.org/machine-learning/machine-learning-interview-questions/"),
            ("ML Coding Interview Questions", "https://www.geeksforgeeks.org/machine-learning/top-machine-learning-coding-interview-questions/"),
        ],
    },
]

# URL substrings that are navigation/marketing noise rather than ML tutorial articles
BLOCKED_URL_PATTERNS = (
    "/courses/",
    "/jobs/",
    "/events/",
    "/user/",
    "/auth/",
    "/login",
    "/tag/",
    "/category/",
    "/videos/",
    "/practice/",
    "/problems/",
    "/contests/",
    "/write-from-home",
    "/advertise",
    "/about/",
    "/privacy-policy",
    "/cookie-policy",
    "/legal/",
    "/careers",
    "/campus-ambassador",
    "practice.geeksforgeeks.org",
    "auth.geeksforgeeks.org",
    "write.geeksforgeeks.org",
    "ide.geeksforgeeks.org",
)

# Keywords indicating a nested sub-link is genuinely an ML/DS sub-topic worth crawling at depth 2-3
RELEVANT_NESTED_KEYWORDS = (
    "regression", "classification", "decision-tree", "random-forest", "svm",
    "support-vector", "naive-bayes", "knn", "k-nearest", "ensemble", "bagging",
    "boosting", "adaboost", "gradient-boosting", "xgboost", "clustering",
    "k-means", "kmeans", "dbscan", "optics", "hierarchical", "agglomerative",
    "gaussian-mixture", "expectation-maximization", "pca", "principal-component",
    "tsne", "t-sne", "nmf", "ica", "isomap", "apriori", "fp-growth", "anomaly",
    "confusion-matrix", "precision", "recall", "f1-score", "roc", "auc",
    "cross-validation", "overfitting", "underfitting", "bias", "variance",
    "regularization", "ridge", "lasso", "elastic", "hyperparameter", "grid-search",
    "markov", "bellman", "q-learning", "sarsa", "reinforce", "actor-critic", "a3c",
    "semi-supervised", "self-supervised", "self-training", "time-series",
    "arima", "sarima", "stationarity", "seasonality", "exponential-smoothing",
    "mlops", "fastapi", "streamlit", "gradio", "flask", "feature-", "imbalanced",
    "smote", "outlier", "missing-value", "gradient-descent", "bayes", "kernel",
    "entropy", "gini", "cost-function", "loss-function", "silhouette", "elbow",
)


def canonicalize_url(url: str) -> str:
    parsed = urlparse(url.strip())
    scheme = parsed.scheme or "https"
    netloc = parsed.netloc.lower()
    if netloc == "geeksforgeeks.org":
        netloc = "www.geeksforgeeks.org"
    path = re.sub(r"/+", "/", parsed.path).rstrip("/") + "/"
    return urlunparse((scheme, netloc, path, "", "", ""))


def is_allowed_article_url(url: str) -> bool:
    parsed = urlparse(url)
    if parsed.netloc.lower() not in ("www.geeksforgeeks.org", "geeksforgeeks.org"):
        return False
    low = url.lower()
    if any(bad in low for bad in BLOCKED_URL_PATTERNS):
        return False
    if parsed.path in ("", "/"):
        return False
    if any(low.endswith(ext) for ext in (".png/", ".jpg/", ".jpeg/", ".gif/", ".svg/", ".pdf/", ".zip/")):
        return False
    return True


def slugify(text: str) -> str:
    s = text.lower().strip()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    return s.strip("-")[:72] or "topic"


def url_hash(url: str) -> str:
    return hashlib.sha256(url.encode("utf-8")).hexdigest()[:16]


class PoliteFetcher:
    def __init__(self, min_delay: float = 0.45, max_delay: float = 0.9, max_retries: int = 3):
        self.min_delay = min_delay
        self.max_delay = max_delay
        self.max_retries = max_retries
        self.session = requests.Session()
        self.session.headers.update({
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        })
        self.live_requests = 0
        self.cache_hits = 0
        self.failures = 0
        RAW_HTML_DIR.mkdir(parents=True, exist_ok=True)
        PARSED_DIR.mkdir(parents=True, exist_ok=True)

    def fetch(self, url: str) -> tuple[str | None, int, str]:
        canon = canonicalize_url(url)
        cache_file = RAW_HTML_DIR / f"{url_hash(canon)}.json"
        if cache_file.exists():
            try:
                cached = json.loads(cache_file.read_text(encoding="utf-8"))
                self.cache_hits += 1
                return cached.get("html"), cached.get("status", 200), cached.get("final_url", canon)
            except Exception:
                pass

        for attempt in range(1, self.max_retries + 1):
            time.sleep(random.uniform(self.min_delay, self.max_delay))
            try:
                resp = self.session.get(canon, timeout=18, allow_redirects=True)
                self.live_requests += 1
                if resp.status_code == 200 and len(resp.text) > 500:
                    final_url = canonicalize_url(resp.url)
                    cache_file.write_text(
                        json.dumps({
                            "url": canon,
                            "final_url": final_url,
                            "status": resp.status_code,
                            "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                            "html": resp.text,
                        }),
                        encoding="utf-8",
                    )
                    return resp.text, resp.status_code, final_url
                if resp.status_code in (429, 500, 502, 503, 504):
                    backoff = (2 ** attempt) + random.uniform(0.5, 1.5)
                    print(f"  [retry {attempt}] HTTP {resp.status_code} for {canon} -> sleeping {backoff:.1f}s")
                    time.sleep(backoff)
                    continue
                # 404 or permanent non-200
                cache_file.write_text(
                    json.dumps({"url": canon, "final_url": canon, "status": resp.status_code, "html": None}),
                    encoding="utf-8",
                )
                self.failures += 1
                return None, resp.status_code, canon
            except requests.RequestException as exc:
                backoff = (2 ** attempt) + random.uniform(0.5, 1.5)
                print(f"  [retry {attempt}] Network error for {canon}: {exc}")
                time.sleep(backoff)

        self.failures += 1
        return None, 0, canon


def extract_article_root(soup: BeautifulSoup) -> Tag:
    for selector in (
        "article .text",
        "article .article--viewer_content",
        ".article--viewer_content",
        "article",
        "main",
    ):
        node = soup.select_one(selector)
        if node and len(node.get_text(strip=True)) > 200:
            return node
    return soup.body or soup


def parse_article(html: str, url: str) -> dict[str, Any]:
    soup = BeautifulSoup(html, "html.parser")
    h1 = soup.find("h1")
    title = h1.get_text(" ", strip=True) if h1 else (soup.title.get_text(" ", strip=True) if soup.title else "")
    title = re.sub(r"\s*[-|]\s*GeeksforGeeks.*$", "", title, flags=re.IGNORECASE).strip()

    root = extract_article_root(soup)
    # Remove scripts, styles, nav, and sidebars inside root
    for junk in root.select("script, style, nav, footer, .ads, .advertisement, .recommend-container"):
        junk.decompose()

    sections: list[dict[str, Any]] = []
    current_heading = "Overview"
    current_paras: list[str] = []
    code_blocks: list[str] = []
    nested_links: list[dict[str, str]] = []
    seen_nested: set[str] = set()

    for elem in root.find_all(["h2", "h3", "p", "ul", "ol", "pre", "table"]):
        tag = elem.name
        if tag in ("h2", "h3"):
            if current_paras:
                sections.append({"heading": current_heading, "content": "\n".join(current_paras[:8])})
                current_paras = []
            heading_txt = elem.get_text(" ", strip=True)
            if heading_txt and len(heading_txt) < 140:
                current_heading = heading_txt
        elif tag == "pre":
            code = elem.get_text("\n", strip=False).strip()
            if len(code) > 25 and len(code_blocks) < 6:
                code_blocks.append(code[:4000])
        elif tag == "p":
            txt = elem.get_text(" ", strip=True)
            if len(txt) > 30:
                current_paras.append(txt[:900])
        elif tag in ("ul", "ol"):
            items = [li.get_text(" ", strip=True) for li in elem.find_all("li", recursive=False)]
            items = [i[:300] for i in items if len(i) > 8]
            if items:
                current_paras.append("• " + "\n• ".join(items[:10]))

        # Collect in-body links for depth 2-3 crawling
        if tag in ("p", "ul", "ol", "table"):
            for a in elem.find_all("a", href=True):
                href = urljoin(url, a["href"])
                canon = canonicalize_url(href)
                link_text = a.get_text(" ", strip=True)
                if not link_text or len(link_text) < 3 or len(link_text) > 120:
                    continue
                if canon == canonicalize_url(url) or canon in seen_nested:
                    continue
                if is_allowed_article_url(canon):
                    seen_nested.add(canon)
                    nested_links.append({"title": link_text, "url": canon})

    if current_paras:
        sections.append({"heading": current_heading, "content": "\n".join(current_paras[:8])})

    return {
        "url": canonicalize_url(url),
        "title": title,
        "sections": sections[:18],
        "code_blocks": code_blocks[:4],
        "nested_links": nested_links,
        "word_count": sum(len(s["content"].split()) for s in sections),
    }


def parse_root_tutorial_links(html: str) -> dict[str, list[dict[str, str]]]:
    """Parse the main GeeksforGeeks ML tutorial index page into heading -> links."""
    soup = BeautifulSoup(html, "html.parser")
    root = extract_article_root(soup)
    grouped: dict[str, list[dict[str, str]]] = {}
    current_h = "Introduction"
    seen: set[str] = set()

    for elem in root.find_all(["h2", "h3", "ul", "ol", "p"]):
        if elem.name in ("h2", "h3"):
            txt = elem.get_text(" ", strip=True)
            if txt and len(txt) < 120:
                current_h = txt
        else:
            for a in elem.find_all("a", href=True):
                href = canonicalize_url(urljoin(ROOT_URL, a["href"]))
                label = a.get_text(" ", strip=True)
                if not label or len(label) < 2 or len(label) > 110:
                    continue
                if href == canonicalize_url(ROOT_URL) or href in seen:
                    continue
                if is_allowed_article_url(href):
                    seen.add(href)
                    grouped.setdefault(current_h, []).append({"title": label, "url": href})
    return grouped


def match_module_for_heading(heading: str) -> int | None:
    low = heading.lower()
    for mod in CANONICAL_MODULES:
        for kw in mod["heading_keywords"]:
            if kw in low:
                return mod["number"]
    return None


def is_relevant_sublink(link: dict[str, str], parent_url: str, module_id: str) -> bool:
    url_low = link["url"].lower()
    title_low = link["title"].lower()
    if any(x in title_low for x in ("click here", "read more", "geeksforgeeks", "course", "interview prep", "here")):
        if len(title_low) < 15:
            return False
    # Prioritize links in /machine-learning/, /deep-learning/, /data-science/, /data-analysis/, /maths/, /python/
    good_section = any(
        seg in url_low
        for seg in ("/machine-learning/", "/deep-learning/", "/data-science/", "/data-analysis/", "/maths/", "/python/", "/numpy/", "/pandas/")
    )
    if not good_section:
        return False
    return any(kw in url_low or kw in title_low for kw in RELEVANT_NESTED_KEYWORDS)


def run_crawl(max_depth2_per_topic: int = 2, max_total_live_fetches: int = 220) -> dict[str, Any]:
    fetcher = PoliteFetcher(min_delay=0.35, max_delay=0.75, max_retries=3)
    print(f"[Depth 0] Crawling root tutorial: {ROOT_URL}")
    root_html, status, _ = fetcher.fetch(ROOT_URL)

    root_grouped: dict[str, list[dict[str, str]]] = {}
    if root_html:
        root_grouped = parse_root_tutorial_links(root_html)
        total_root_links = sum(len(v) for v in root_grouped.values())
        print(f"  -> Root page fetched (HTTP {status}): {len(root_grouped)} sections, {total_root_links} links discovered")
    else:
        print(f"  -> Warning: root page unavailable (HTTP {status}), using canonical 13-module URL registry")

    # Map root discovered URLs into modules to augment canonical seeds (ensuring 100% coverage of all 13 modules)
    module_extra_links: dict[int, list[tuple[str, str]]] = {m["number"]: [] for m in CANONICAL_MODULES}
    for heading, links in root_grouped.items():
        mod_num = match_module_for_heading(heading)
        if mod_num is not None:
            for lk in links:
                module_extra_links[mod_num].append((lk["title"], lk["url"]))

    global_seen_urls: set[str] = {canonicalize_url(ROOT_URL)}
    global_used_slugs: set[str] = set()
    sitemap_modules: list[dict[str, Any]] = []
    crawled_articles: dict[str, dict[str, Any]] = {}

    def unique_slug(title: str) -> str:
        base = slugify(title)
        cand = base
        idx = 2
        while cand in global_used_slugs:
            cand = f"{base}-{idx}"
            idx += 1
        global_used_slugs.add(cand)
        return cand

    for mod in CANONICAL_MODULES:
        mod_num = mod["number"]
        mod_id = mod["id"]
        print(f"\n[Module {mod_num:02d}] {mod['title']}")

        # Combine canonical required topics first, then discovered extra links from root page
        topic_candidates: list[tuple[str, str, bool]] = []
        mod_seen_urls: set[str] = set()
        for title, url in mod["seed_topics"]:
            cu = canonicalize_url(url)
            if cu not in mod_seen_urls:
                mod_seen_urls.add(cu)
                topic_candidates.append((title, cu, True))

        # Add up to 4 additional discovered depth-1 links from the live GFG index per module
        added_extra = 0
        for title, url in module_extra_links.get(mod_num, []):
            cu = canonicalize_url(url)
            if cu in global_seen_urls or cu in mod_seen_urls:
                continue
            if added_extra >= 4:
                break
            mod_seen_urls.add(cu)
            topic_candidates.append((title, cu, False))
            added_extra += 1

        topics_tree: list[dict[str, Any]] = []
        for title, url, is_core in topic_candidates:
            if url in global_seen_urls and not is_core:
                continue
            global_seen_urls.add(url)
            slug = unique_slug(title)

            parsed: dict[str, Any] | None = None
            if fetcher.live_requests < max_total_live_fetches:
                html, st, final_url = fetcher.fetch(url)
                if html:
                    parsed = parse_article(html, final_url)
                    parsed["slug"] = slug
                    parsed["module_id"] = mod_id
                    parsed["depth"] = 1
                    crawled_articles[slug] = parsed
                    (PARSED_DIR / f"{slug}.json").write_text(
                        json.dumps(parsed, indent=2, ensure_ascii=False), encoding="utf-8"
                    )
                    print(f"  [D1 OK] {title} ({parsed['word_count']}w, {len(parsed['nested_links'])} links)")
                else:
                    print(f"  [D1 FALLBACK HTTP {st}] {title} -> {url}")
            else:
                print(f"  [D1 CAP] {title}")

            # Depth 2 (and Depth 3 references) for rich hub modules (Supervised, Unsupervised, Eval, RL, Data Prep)
            sub_nodes: list[dict[str, Any]] = []
            if parsed and mod_num in (4, 6, 7, 8, 9, 11, 12) and max_depth2_per_topic > 0:
                picked = 0
                for nlink in parsed.get("nested_links", []):
                    if picked >= max_depth2_per_topic:
                        break
                    nu = nlink["url"]
                    if nu in global_seen_urls:
                        continue
                    if not is_relevant_sublink(nlink, url, mod_id):
                        continue
                    if fetcher.live_requests >= max_total_live_fetches:
                        break
                    global_seen_urls.add(nu)
                    sub_html, sub_st, sub_final = fetcher.fetch(nu)
                    if not sub_html:
                        continue
                    sub_parsed = parse_article(sub_html, sub_final)
                    sub_title = sub_parsed["title"] or nlink["title"]
                    sub_slug = unique_slug(sub_title)
                    sub_parsed["slug"] = sub_slug
                    sub_parsed["module_id"] = mod_id
                    sub_parsed["parent_slug"] = slug
                    sub_parsed["depth"] = 2
                    crawled_articles[sub_slug] = sub_parsed
                    (PARSED_DIR / f"{sub_slug}.json").write_text(
                        json.dumps(sub_parsed, indent=2, ensure_ascii=False), encoding="utf-8"
                    )
                    # Depth 3 metadata links discovered inside depth-2 articles
                    depth3_refs = [
                        {"title": d3["title"], "url": d3["url"], "depth": 3}
                        for d3 in sub_parsed.get("nested_links", [])
                        if is_relevant_sublink(d3, sub_final, mod_id) and d3["url"] not in global_seen_urls
                    ][:3]
                    sub_nodes.append({
                        "slug": sub_slug,
                        "title": sub_title,
                        "sourceUrl": sub_final,
                        "depth": 2,
                        "fetched": True,
                        "wordCount": sub_parsed["word_count"],
                        "children": depth3_refs,
                    })
                    picked += 1
                    print(f"    [D2 OK] {sub_title} ({sub_parsed['word_count']}w, {len(depth3_refs)} D3 refs)")

            topics_tree.append({
                "slug": slug,
                "title": title,
                "sourceUrl": parsed["url"] if parsed else url,
                "depth": 1,
                "fetched": parsed is not None,
                "wordCount": parsed["word_count"] if parsed else 0,
                "children": sub_nodes,
            })

        sitemap_modules.append({
            "moduleNumber": mod_num,
            "id": mod_id,
            "title": mod["title"],
            "description": mod["description"],
            "topics": topics_tree,
        })

    total_depth1 = sum(len(m["topics"]) for m in sitemap_modules)
    total_depth2 = sum(len(t["children"]) for m in sitemap_modules for t in m["topics"])
    total_depth3 = sum(len(c["children"]) for m in sitemap_modules for t in m["topics"] for c in t["children"])

    sitemap = {
        "schemaVersion": 1,
        "rootUrl": ROOT_URL,
        "crawledAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "stats": {
            "moduleCount": len(sitemap_modules),
            "depth1Topics": total_depth1,
            "depth2SubArticles": total_depth2,
            "depth3References": total_depth3,
            "totalLeafLessons": total_depth1 + total_depth2,
            "liveFetches": fetcher.live_requests,
            "cacheHits": fetcher.cache_hits,
            "failedFetches": fetcher.failures,
        },
        "modules": sitemap_modules,
    }

    SITEMAP_PATH.parent.mkdir(parents=True, exist_ok=True)
    SITEMAP_PATH.write_text(json.dumps(sitemap, indent=2, ensure_ascii=False), encoding="utf-8")
    print("\n=== CRAWL SUMMARY ===")
    print(json.dumps(sitemap["stats"], indent=2))
    print(f"Saved sitemap to: {SITEMAP_PATH}")
    return sitemap


if __name__ == "__main__":
    run_crawl()
