"""Experimental monthly satellite forecasting, evaluated on dated observations.

Input CSV: date,ndvi,ndwi,clear_fraction (one row per calendar month).
Only sufficiently clear observations are scored. Short training gaps are interpolated.
"""
import argparse
import csv
import json
from datetime import date
from pathlib import Path
from statistics import mean


def read_series(path, index):
    values = {}
    with path.open(encoding="utf-8-sig", newline="") as file:
        for row in csv.DictReader(file):
            observation = date.fromisoformat(row["date"])
            month = observation.year * 12 + observation.month - 1
            if month in values:
                raise ValueError("Input must contain only one observation per month")
            raw = row.get(index, "")
            coverage = float(row.get("clear_fraction") or 0)
            value = float(raw) if raw else None
            values[month] = value if value is not None and -1 <= value <= 1 and coverage >= 0.5 else None
    if not values:
        raise ValueError("No observations found")
    series = [values.get(month) for month in range(min(values), max(values) + 1)]
    if len(series) < 30 or sum(value is not None for value in series) < 30:
        raise ValueError("At least 30 valid monthly observations are required")
    if any(value is None for value in series[-6:]):
        raise ValueError("Six recent observed months are needed for a comparable holdout")
    return series


def training_values(history):
    import numpy as np

    known = [i for i, value in enumerate(history) if value is not None]
    if len(known) < 24 or any(b - a > 3 for a, b in zip(known, known[1:])):
        raise ValueError("Training data have insufficient coverage or gaps longer than two months")
    if known[-1] != len(history) - 1:
        raise ValueError("The latest training month must be observed")
    indices = np.arange(known[0], len(history))
    return np.interp(indices, known, [history[i] for i in known]).tolist()


def evaluate(series, index):
    import torch
    from transformers import TimesFm2_5ModelForPrediction

    model_id = "google/timesfm-2.5-200m-transformers"
    model = TimesFm2_5ModelForPrediction.from_pretrained(model_id).to(torch.float32).eval()
    errors = {"timesfm": [], "persistence": [], "seasonal": []}
    predictions = []
    for i in range(len(series) - 6, len(series)):
        history = training_values(series[:i])
        with torch.inference_mode():
            result = model(past_values=[torch.tensor(history, dtype=torch.float32)], forecast_context_len=1024)
        prediction = float(result.mean_predictions[0, 0])
        actual = series[i]
        comparisons = {"timesfm": prediction, "persistence": history[-1], "seasonal": history[-12]}
        for name, estimate in comparisons.items():
            errors[name].append(abs(actual - estimate))
        predictions.append({"month_offset": i - len(series), "observed": actual, **comparisons})
    return {
        "status": "experimental",
        "index": index,
        "model": model_id,
        "interval": "calendar month",
        "calendar_months": len(series),
        "observations": sum(value is not None for value in series),
        "training_gap_policy": "Linear interpolation of internal gaps up to two months using only pre-holdout data.",
        "holdout_observations": 6,
        "mean_absolute_error": {name: mean(values) for name, values in errors.items()},
        "holdout": predictions,
        "scope": "Univariate satellite-index forecast; no crop-loss, weather, or disease prediction.",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    parser.add_argument("--index", choices=["ndvi", "ndwi"], default="ndvi")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    result = evaluate(read_series(args.csv, args.index), args.index)
    args.output.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result["mean_absolute_error"], indent=2))
