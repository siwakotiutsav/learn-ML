#!/usr/bin/env python3
"""
Cleans/deduplicates the crawled GeeksforGeeks sitemap and digitizes every
single leaf topic (depth 1 + nested depth 2 sub-articles) across all 13 modules
into standalone offline lesson JSON files under assets/data/lessons/.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from ml_domain_blueprints import (
    COMPARABLE_ALGORITHM_PROFILES,
    MODULE_FALLBACK_TEMPLATES,
    find_blueprint,
)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
SCRAPER_DIR = Path(__file__).resolve().parent
PARSED_DIR = SCRAPER_DIR / "cache" / "parsed"
SITEMAP_PATH = PROJECT_ROOT / "assets" / "data" / "sitemap.json"
LESSONS_DIR = PROJECT_ROOT / "assets" / "data" / "lessons"


def normalize_title_key(title: str) -> str:
    t = title.lower().strip()
    t = re.sub(r"\s*\([^)]*\)", "", t)
    t = re.sub(r"[^a-z0-9]+", " ", t).strip()
    return t


def clean_text(text: str, max_len: int = 750) -> str:
    text = re.sub(r"\s+", " ", text or "").strip()
    if len(text) <= max_len:
        return text
    cut = text[:max_len].rsplit(" ", 1)[0]
    return cut + "..."


def load_parsed_article(slug: str) -> dict[str, Any] | None:
    p = PARSED_DIR / f"{slug}.json"
    if not p.exists():
        return None
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return None


def clean_and_deduplicate_sitemap(sitemap: dict[str, Any]) -> dict[str, Any]:
    """
    Removes duplicate titles/URLs created when root-index extras overlapped
    canonical seeds, and eliminates cross-module misplacements (e.g. MDP/Bellman
    appearing under Module 1 when they canonically live in Module 9).
    """
    # Reserve canonical slugs/titles from their home module (first pass)
    # Specifically fix any misplaced RL topics in Module 1
    rl_only_terms = ("markov", "bellman", "q-learning", "sarsa", "reinforcement")

    seen_urls: set[str] = set()
    seen_title_keys: set[str] = set()
    cleaned_modules: list[dict[str, Any]] = []

    # Build a lookup of fetched parsed articles by normalized title to upgrade any 404 seed
    fetched_by_norm_title: dict[str, dict[str, Any]] = {}
    for mod in sitemap.get("modules", []):
        for t in mod.get("topics", []):
            if t.get("fetched") and t.get("wordCount", 0) > 100:
                fetched_by_norm_title[normalize_title_key(t["title"])] = t

    for mod in sitemap.get("modules", []):
        mod_num = mod["moduleNumber"]
        new_topics: list[dict[str, Any]] = []
        for topic in mod.get("topics", []):
            title = topic["title"].strip()
            tkey = normalize_title_key(title)

            # Skip RL articles that leaked into Module 1 extra discovery
            if mod_num == 1 and any(term in tkey for term in rl_only_terms):
                continue
            # Skip Deep Learning Tutorial generic link in Module 13
            if mod_num == 13 and "deep learning tutorial" in tkey:
                continue

            # If a canonical seed hit 404, check if a live-fetched sibling with similar name exists
            if not topic.get("fetched"):
                for k, candidate in fetched_by_norm_title.items():
                    if k in tkey or tkey in k:
                        topic["sourceUrl"] = candidate["sourceUrl"]
                        topic["fetched"] = True
                        topic["wordCount"] = candidate["wordCount"]
                        # Copy parsed cache under canonical slug if missing
                        src_p = PARSED_DIR / f"{candidate['slug']}.json"
                        dst_p = PARSED_DIR / f"{topic['slug']}.json"
                        if src_p.exists() and not dst_p.exists():
                            dst_p.write_text(src_p.read_text(encoding="utf-8"), encoding="utf-8")
                        break

            url = topic.get("sourceUrl", "")
            if tkey in seen_title_keys or (url and url in seen_urls):
                continue
            seen_title_keys.add(tkey)
            if url:
                seen_urls.add(url)

            # Deduplicate depth-2 children cleanly
            clean_children: list[dict[str, Any]] = []
            for ch in topic.get("children", []):
                ch_title = ch.get("title", "").strip()
                ch_key = normalize_title_key(ch_title)
                ch_url = ch.get("sourceUrl", "")
                if not ch_title or ch_key in seen_title_keys or (ch_url and ch_url in seen_urls):
                    continue
                if ch.get("wordCount", 0) < 80:
                    continue
                seen_title_keys.add(ch_key)
                if ch_url:
                    seen_urls.add(ch_url)
                clean_children.append(ch)

            topic["children"] = clean_children
            new_topics.append(topic)

        mod["topics"] = new_topics
        cleaned_modules.append(mod)

    d1 = sum(len(m["topics"]) for m in cleaned_modules)
    d2 = sum(len(t["children"]) for m in cleaned_modules for t in m["topics"])
    d3 = sum(len(c.get("children", [])) for m in cleaned_modules for t in m["topics"] for c in t["children"])
    sitemap["modules"] = cleaned_modules
    sitemap["stats"]["depth1Topics"] = d1
    sitemap["stats"]["depth2SubArticles"] = d2
    sitemap["stats"]["depth3References"] = d3
    sitemap["stats"]["totalLeafLessons"] = d1 + d2
    return sitemap


def synthesize_generic_lesson(
    *,
    slug: str,
    title: str,
    module_id: str,
    module_number: int,
    module_title: str,
    parent_topic: str | None,
    source_url: str,
    depth: int,
    parsed: dict[str, Any] | None,
    sub_articles: list[dict[str, Any]],
) -> dict[str, Any]:
    tmpl = MODULE_FALLBACK_TEMPLATES[module_number]
    blueprint = find_blueprint(slug, title)

    extracted_sections: list[dict[str, str]] = []
    crawled_summary = ""
    crawled_points: list[str] = []
    if parsed:
        for sec in parsed.get("sections", [])[:8]:
            heading = clean_text(sec.get("heading", ""), 90)
            content = clean_text(sec.get("content", ""), 480)
            if content and len(content) > 40:
                extracted_sections.append({"heading": heading, "summary": content})
        if extracted_sections:
            crawled_summary = clean_text(extracted_sections[0]["summary"], 360)
        for sec in extracted_sections[:4]:
            if sec["heading"] and sec["heading"] != "Overview":
                crawled_points.append(f"{sec['heading']}: {clean_text(sec['summary'], 140)}")

    # Build lesson starting from deep domain blueprint when matched, customized to this exact title
    if blueprint is not None:
        core = dict(blueprint["coreIntuition"])
        if crawled_summary and len(crawled_summary) > 100 and title.lower() not in core["summary"].lower():
            core["summary"] = f"{title}: {core['summary']}"
        math_found = blueprint["mathematicalFoundation"]
        worked = blueprint["workedExamples"]
        practical = blueprint["practicalGuide"]
        algo_profile = dict(blueprint["algorithmProfile"])
        flashcards = blueprint["flashcards"]
        quiz = blueprint["quiz"]
        difficulty = blueprint["difficulty"]
        est_mins = blueprint["estimatedMinutes"]
        tags = list(dict.fromkeys([slug, module_id, *blueprint["tags"]]))
        prereqs = blueprint["prerequisites"]
        subtitle = blueprint["subtitle"]
    else:
        formula_label, formula_latex, formula_expl = tmpl["formula"]
        difficulty = tmpl["difficulty"]
        est_mins = 12 if depth == 1 else 10
        tags = [slug, module_id, f"module-{module_number}"]
        prereqs = []
        subtitle = (
            f"Deep offline guide to {title} inside Module {module_number}: {module_title}."
        )
        summary = crawled_summary or (
            f"{title} is a core concept in {module_title} that enables reliable, "
            f"reproducible machine learning pipelines and rigorous generalization."
        )
        key_points = crawled_points[:4] if len(crawled_points) >= 2 else [
            f"Understand how {title} operates mathematically and algorithmically within {module_title}.",
            "Verify assumptions on training splits only to prevent subtle data leakage.",
            "Combine vectorized NumPy intuition with production-ready scikit-learn pipelines.",
        ]
        core = {
            "summary": summary,
            "realWorldMotivation": (
                f"Mastering {title} directly improves model reliability, debugging speed, "
                f"and real-world generalization across {module_title.lower()} workflows."
            ),
            "keyPoints": key_points,
            "mentalModel": (
                f"Treat {title} as a composable building block in the ML pipeline: inspect its inputs, "
                f"verify its invariants, and validate its downstream impact on held-out metrics."
            ),
        }
        math_found = {
            "derivation": (
                f"In {title}, we formalize the objective and invariance properties over training samples "
                f"(x^(i), y^(i)) so every transformation or estimation step is numerically stable and "
                f"optimizes out-of-sample generalization."
            ),
            "formulas": [
                {
                    "label": formula_label,
                    "latex": formula_latex,
                    "explanation": formula_expl,
                }
            ],
            "notation": [
                {"symbol": r"\mathbf{X}", "meaning": "Input feature matrix (m samples x d features)"},
                {"symbol": r"\mathbf{y}", "meaning": "Target vector (when supervised)"},
                {"symbol": r"\mathcal{L}", "meaning": "Objective or evaluation loss function"},
            ],
        }
        worked = {
            "walkthrough": (
                f"Hands-on walkthrough illustrating {title} first with transparent NumPy array operations "
                f"and then using idiomatic scikit-learn tooling."
            ),
            "numpyFromScratch": {
                "title": f"{title} — From-Scratch NumPy",
                "language": "python",
                "code": tmpl["numpy_code"],
                "expectedOutput": tmpl["numpy_out"],
                "explanation": f"Demonstrates the core numerical mechanics behind {title} with zero black-box abstractions.",
            },
            "scikitLearn": {
                "title": f"{title} — Scikit-Learn Production Pattern",
                "language": "python",
                "code": tmpl["sklearn_code"],
                "expectedOutput": tmpl["sklearn_out"],
                "explanation": f"Shows how to integrate {title} safely inside a leak-free scikit-learn workflow.",
            },
        }
        practical = {
            "assumptions": [
                f"Training and evaluation data share a consistent feature schema and distribution for {title}.",
                "All data-dependent statistics are fitted strictly on training folds before touching validation/test data.",
            ],
            "edgeCases": [
                "Missing values (NaN), infinite values, or constant zero-variance columns can break naive computations.",
                "Small sample sizes or severe class imbalance can produce noisy estimates unless regularized or stratified.",
            ],
            "commonPitfalls": [
                "Computing statistics across the full dataset prior to train/test splitting (data leakage).",
                "Evaluating only training performance without checking held-out generalization metrics.",
            ],
            "hyperparameters": [
                {
                    "name": "random_state",
                    "role": "Controls stochastic reproducibility",
                    "typicalValues": "42 (fixed integer)",
                    "tuningTip": "Always seed splits and stochastic estimators so experiments are reproducible.",
                },
                {
                    "name": "regularization / complexity",
                    "role": "Balances bias vs. variance",
                    "typicalValues": "Log-spaced grid via CV",
                    "tuningTip": "Tune strictly with cross-validation on the training partition.",
                },
            ],
            "whenToUse": [
                f"When your {module_title.lower()} pipeline needs a structured, reproducible approach to {title}.",
                "When you want a fast, debuggable baseline with clear diagnostics.",
            ],
            "whenToAvoid": [
                "When problem assumptions are severely violated without prior diagnostics or preprocessing.",
                "When simpler heuristics or domain rules already achieve higher reliability at lower cost.",
            ],
        }
        algo_profile = {
            "isComparableAlgorithm": False,
            "category": module_title,
            "timeComplexityTrain": "O(n d)",
            "timeComplexityPredict": "O(d)",
            "spaceComplexity": "O(d)",
            "handlesNonLinearity": False,
            "requiresFeatureScaling": "Context-dependent",
            "robustToOutliers": False,
            "interpretability": "High",
            "pros": [f"Foundational building block in {module_title}", "Fast & transparent"],
            "cons": ["Must be validated on held-out data"],
            "bestUseCases": [f"{module_title} pipelines"],
        }
        flashcards = [
            {
                "id": "fc-1",
                "front": f"What is the core purpose of {title} in {module_title}?",
                "back": clean_text(summary, 240),
                "latex": None,
            },
            {
                "id": "fc-2",
                "front": f"Key formula associated with {title} ({formula_label})",
                "back": formula_expl,
                "latex": formula_latex,
            },
            {
                "id": "fc-3",
                "front": f"What is the #1 pitfall to avoid when applying {title}?",
                "back": "Fitting data-dependent transforms or parameters on combined train+test data, causing silent data leakage.",
                "latex": None,
            },
        ]
        quiz = [
            {
                "id": "q-1",
                "difficulty": "beginner",
                "type": "conceptual",
                "question": f"Within {module_title}, what is the primary objective of {title}?",
                "codeSnippet": None,
                "latex": None,
                "options": [
                    "To intentionally memorize training noise for 100% training score",
                    f"To apply {title} systematically so downstream models generalize reliably to unseen data",
                    "To eliminate the need for validation sets",
                    "To randomize feature schemas at inference time",
                ],
                "correctIndex": 1,
                "explanation": f"{title} strengthens generalization and pipeline reliability across unseen data.",
                "wrongOptionExplanations": {
                    "0": "Memorizing noise is overfitting and hurts test performance.",
                    "2": "Validation splits remain mandatory to measure generalization.",
                    "3": "Training and inference must always share identical feature schemas.",
                },
            },
            {
                "id": "q-2",
                "difficulty": "beginner",
                "type": "conceptual",
                "question": f"When integrating {title} into a supervised ML pipeline, where should data-dependent parameters be fitted?",
                "codeSnippet": None,
                "latex": None,
                "options": [
                    "On the combined train + test dataset before splitting",
                    "Only on the test set",
                    "Strictly on the training fold, then applied via .transform()/.predict() to validation and test data",
                    "Randomly without inspecting the data",
                ],
                "correctIndex": 2,
                "explanation": "Fitting only on training folds prevents test-set statistics from leaking into model training.",
                "wrongOptionExplanations": {
                    "0": "Fitting before splitting leaks test distribution info into training.",
                    "1": "The test set must remain untouched until final evaluation.",
                    "3": "Parameters must be estimated systematically from training data.",
                },
            },
            {
                "id": "q-3",
                "difficulty": "intermediate",
                "type": "math",
                "question": f"In the core equation for {formula_label}, why is empirical validation paired with complexity control?",
                "codeSnippet": None,
                "latex": formula_latex,
                "options": [
                    "Training error alone underestimates true out-of-sample error as model flexibility increases",
                    "Validation error is always strictly smaller than training error",
                    "Complexity penalties force all weights to infinity",
                    "Formulas only apply when n = 1",
                ],
                "correctIndex": 0,
                "explanation": "Optimistic training error drops even while fitting noise; regularization and CV guard against variance.",
                "wrongOptionExplanations": {
                    "1": "Validation error is typically higher than training error due to generalization gap.",
                    "2": "Regularization shrinks weights toward zero, not infinity.",
                    "3": "Statistical estimators require sufficient sample size n.",
                },
            },
            {
                "id": "q-4",
                "difficulty": "intermediate",
                "type": "code",
                "question": "Predict the output of this vectorized NumPy check:",
                "codeSnippet": "import numpy as np\na = np.array([2.0, 4.0, 6.0, 8.0])\nz = (a - a.mean()) / a.std()\nprint(round(float(z.mean()), 4), round(float(z.std()), 4))",
                "latex": None,
                "options": [
                    "5.0 2.2361",
                    "0.0 1.0",
                    "1.0 0.0",
                    "0.0 4.0",
                ],
                "correctIndex": 1,
                "explanation": "Subtracting the mean centers the array to 0.0; dividing by std rescales standard deviation to 1.0.",
                "wrongOptionExplanations": {
                    "0": "5.0 and 2.2361 are the original unstandardized mean and std.",
                    "2": "Mean becomes 0.0 and std becomes 1.0, not reversed.",
                    "3": "Dividing by std yields unit variance (1.0), not 4.0.",
                },
            },
            {
                "id": "q-5",
                "difficulty": "expert",
                "type": "code",
                "question": "Spot the subtle bug in this cross-validation workflow:",
                "codeSnippet": "X_proc = scaler.fit_transform(X)\nscores = cross_val_score(model, X_proc, y, cv=5)",
                "latex": None,
                "options": [
                    "cv=5 is invalid in scikit-learn",
                    "scaler.fit_transform(X) leaks every validation fold's mean/variance into training folds — wrap both inside a Pipeline",
                    "cross_val_score requires a Pandas DataFrame",
                    "scaler must be fitted on y instead of X",
                ],
                "correctIndex": 1,
                "explanation": "Wrapping StandardScaler + estimator in make_pipeline() ensures scaling is refit freshly inside each CV fold.",
                "wrongOptionExplanations": {
                    "0": "5-fold CV is standard and valid.",
                    "2": "NumPy arrays work seamlessly with cross_val_score.",
                    "3": "Feature scalers transform input matrix X, not classification labels y.",
                },
            },
            {
                "id": "q-6",
                "difficulty": "expert",
                "type": "conceptual",
                "question": f"How do you verify whether applying {title} genuinely improved your production ML system?",
                "codeSnippet": None,
                "latex": None,
                "options": [
                    "Check if training loss decreased by at least 1%",
                    "Measure statistically consistent improvement on a leak-free held-out/time-split validation metric aligned with business cost",
                    "Count whether the code has more lines",
                    "Ensure training accuracy equals 100%",
                ],
                "correctIndex": 1,
                "explanation": "Only leak-free held-out validation on the true task metric (e.g., PR-AUC, RMSE, calibration) proves genuine gain.",
                "wrongOptionExplanations": {
                    "0": "Lower training loss alone often signals overfitting.",
                    "2": "Code length has no correlation with model quality.",
                    "3": "100% training accuracy is frequently a red flag for memorization.",
                },
            },
        ]

    # Apply comparable algorithm profile override if present for this exact slug
    if slug in COMPARABLE_ALGORITHM_PROFILES:
        algo_profile = {
            "isComparableAlgorithm": True,
            **COMPARABLE_ALGORITHM_PROFILES[slug],
        }
    elif depth == 2 and blueprint is not None:
        # Avoid duplicating identical comparison rows for nested depth-2 sub-articles
        # unless specifically listed in COMPARABLE_ALGORITHM_PROFILES
        algo_profile = dict(algo_profile)
        algo_profile["isComparableAlgorithm"] = False

    return {
        "id": slug,
        "slug": slug,
        "moduleId": module_id,
        "moduleNumber": module_number,
        "moduleTitle": module_title,
        "parentTopic": parent_topic,
        "title": title,
        "subtitle": subtitle,
        "sourceUrl": source_url,
        "sourceAttribution": "Adapted & expanded offline from GeeksforGeeks Machine Learning Tutorial",
        "depth": depth,
        "estimatedMinutes": est_mins,
        "difficulty": difficulty,
        "tags": tags,
        "prerequisites": prereqs,
        "coreIntuition": core,
        "mathematicalFoundation": math_found,
        "workedExamples": worked,
        "practicalGuide": practical,
        "algorithmProfile": algo_profile,
        "sourceDigest": {
            "extractedSections": extracted_sections,
            "subArticles": sub_articles,
        },
        "flashcards": flashcards,
        "quiz": quiz,
    }


def main() -> None:
    if not SITEMAP_PATH.exists():
        raise FileNotFoundError(f"Missing sitemap at {SITEMAP_PATH}. Run crawl_gfg.py first.")

    sitemap = json.loads(SITEMAP_PATH.read_text(encoding="utf-8"))
    sitemap = clean_and_deduplicate_sitemap(sitemap)
    SITEMAP_PATH.write_text(json.dumps(sitemap, indent=2, ensure_ascii=False), encoding="utf-8")

    # Wipe stale files in LESSONS_DIR before regenerating cleanly
    LESSONS_DIR.mkdir(parents=True, exist_ok=True)
    for old in LESSONS_DIR.glob("*.json"):
        old.unlink()

    written = 0
    comparable_count = 0
    with_crawled_sections = 0

    for mod in sitemap["modules"]:
        mod_num = mod["moduleNumber"]
        mod_id = mod["id"]
        mod_title = mod["title"]

        for topic in mod["topics"]:
            sub_refs = [
                {"title": c["title"], "slug": c["slug"], "sourceUrl": c["sourceUrl"]}
                for c in topic.get("children", [])
            ]
            parsed = load_parsed_article(topic["slug"])
            lesson = synthesize_generic_lesson(
                slug=topic["slug"],
                title=topic["title"],
                module_id=mod_id,
                module_number=mod_num,
                module_title=mod_title,
                parent_topic=None,
                source_url=topic["sourceUrl"],
                depth=1,
                parsed=parsed,
                sub_articles=sub_refs,
            )
            (LESSONS_DIR / f"{topic['slug']}.json").write_text(
                json.dumps(lesson, indent=2, ensure_ascii=False), encoding="utf-8"
            )
            written += 1
            if lesson["algorithmProfile"]["isComparableAlgorithm"]:
                comparable_count += 1
            if lesson["sourceDigest"]["extractedSections"]:
                with_crawled_sections += 1

            for child in topic.get("children", []):
                ch_parsed = load_parsed_article(child["slug"])
                ch_lesson = synthesize_generic_lesson(
                    slug=child["slug"],
                    title=child["title"],
                    module_id=mod_id,
                    module_number=mod_num,
                    module_title=mod_title,
                    parent_topic=topic["title"],
                    source_url=child["sourceUrl"],
                    depth=2,
                    parsed=ch_parsed,
                    sub_articles=[],
                )
                (LESSONS_DIR / f"{child['slug']}.json").write_text(
                    json.dumps(ch_lesson, indent=2, ensure_ascii=False), encoding="utf-8"
                )
                written += 1
                if ch_lesson["algorithmProfile"]["isComparableAlgorithm"]:
                    comparable_count += 1
                if ch_lesson["sourceDigest"]["extractedSections"]:
                    with_crawled_sections += 1

    print("=== DIGITIZATION SUMMARY ===")
    print(f"Modules: {len(sitemap['modules'])}")
    print(f"Total standalone offline lesson JSONs written: {written}")
    print(f"Lessons enriched with crawled GFG article digests: {with_crawled_sections}")
    print(f"Comparable algorithms populated for Comparison View: {comparable_count}")
    print(f"Updated sitemap stats: {json.dumps(sitemap['stats'], indent=2)}")


if __name__ == "__main__":
    main()
