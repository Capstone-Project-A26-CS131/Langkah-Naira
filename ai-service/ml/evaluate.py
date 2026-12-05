"""
Evaluasi ekstraksi pendaftaran: precision, recall, F1 per field.

Aturan hitung (per field, per baris, nilai harus SAMA PERSIS dengan nilai emas):
  - emas ada, prediksi sama persis      -> TP
  - emas ada, prediksi None             -> FN
  - emas None, prediksi ada             -> FP   (mengarang / salah ambil)
  - emas ada, prediksi ada tapi beda    -> FP dan FN (salah nilai = salah dua kali)
  - emas None, prediksi None            -> tidak dihitung (benar tapi tidak bermakna)

Metrik yang SAMA dipakai untuk semua sistem (regex, CRF konfigurasi A, B, ...),
supaya perbandingan di README adil (poin 6 Main Quest).

Pemakaian (dari folder ai-service/):
    python -m ml.evaluate --data ml/data/synthetic_test.csv --system regex
"""

import argparse
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path

CONTRACT_FIELDS = (
    "child_name",
    "birth_place",
    "birth_date",
    "special_needs_diagnosis",
    "living_with",
    "parent_phone",
)


@dataclass
class Counts:
    tp: int = 0
    fp: int = 0
    fn: int = 0

    @property
    def precision(self) -> float:
        denom = self.tp + self.fp
        return self.tp / denom if denom else 0.0

    @property
    def recall(self) -> float:
        denom = self.tp + self.fn
        return self.tp / denom if denom else 0.0

    @property
    def f1(self) -> float:
        p, r = self.precision, self.recall
        return 2 * p * r / (p + r) if (p + r) else 0.0

    @property
    def support(self) -> int:
        """Jumlah nilai emas yang tidak None pada field ini."""
        return self.tp + self.fn


@dataclass
class Report:
    n_rows: int
    per_field: dict[str, Counts]
    micro: Counts
    macro_f1: float
    exact_match_rows: int = 0
    fields_in_macro: list[str] = field(default_factory=list)


def _update(counts: Counts, pred, gold) -> None:
    if gold is None and pred is None:
        return
    if gold is None:
        counts.fp += 1
    elif pred is None:
        counts.fn += 1
    elif pred == gold:
        counts.tp += 1
    else:
        counts.fp += 1
        counts.fn += 1


def evaluate(preds: list[dict], golds: list[dict]) -> Report:
    """Bandingkan daftar prediksi dengan daftar nilai emas (dict enam field)."""
    if len(preds) != len(golds):
        raise ValueError("Jumlah prediksi dan nilai emas harus sama.")

    per_field = {f: Counts() for f in CONTRACT_FIELDS}
    exact = 0
    for pred, gold in zip(preds, golds):
        row_ok = True
        for f in CONTRACT_FIELDS:
            p, g = pred.get(f), gold.get(f)
            _update(per_field[f], p, g)
            row_ok = row_ok and p == g
        exact += row_ok

    micro = Counts(
        tp=sum(c.tp for c in per_field.values()),
        fp=sum(c.fp for c in per_field.values()),
        fn=sum(c.fn for c in per_field.values()),
    )
    # Macro hanya atas field yang punya nilai emas; field tanpa nilai emas
    # tidak punya recall yang bermakna.
    in_macro = [f for f, c in per_field.items() if c.support > 0]
    macro = sum(per_field[f].f1 for f in in_macro) / len(in_macro) if in_macro else 0.0

    return Report(
        n_rows=len(golds),
        per_field=per_field,
        micro=micro,
        macro_f1=macro,
        exact_match_rows=exact,
        fields_in_macro=in_macro,
    )


def evaluate_extractor(extract: Callable[[str], dict], rows: list[dict]) -> Report:
    """extract: teks -> dict enam field. rows: baris dataset (ml.make_synthetic)."""
    preds = [extract(r["raw_text"]) for r in rows]
    golds = [{f: r[f] for f in CONTRACT_FIELDS} for r in rows]
    return evaluate(preds, golds)


def format_report(report: Report, title: str = "") -> str:
    lines = []
    if title:
        lines.append(title)
    lines.append(f"{'field':<26}{'support':>8}{'P':>8}{'R':>8}{'F1':>8}")
    for f in CONTRACT_FIELDS:
        c = report.per_field[f]
        lines.append(f"{f:<26}{c.support:>8}{c.precision:>8.3f}{c.recall:>8.3f}{c.f1:>8.3f}")
    m = report.micro
    lines.append(f"{'micro (semua field)':<26}{m.support:>8}{m.precision:>8.3f}{m.recall:>8.3f}{m.f1:>8.3f}")
    lines.append(f"macro-F1 (rata-rata F1 per field): {report.macro_f1:.3f}")
    lines.append(f"baris cocok semua field: {report.exact_match_rows}/{report.n_rows}")
    return "\n".join(lines)


def _systems() -> dict[str, Callable[[str], dict]]:
    # Impor di dalam fungsi agar modul evaluate tidak bergantung pada sistem tertentu.
    from ml.baseline_regex import extract_fields

    return {"regex": extract_fields}


def main() -> None:
    from ml.make_synthetic import load_dataset

    systems = _systems()
    parser = argparse.ArgumentParser(description="Evaluasi F1 per field.")
    parser.add_argument("--data", type=Path, default=Path("ml/data/synthetic_test.csv"))
    parser.add_argument("--system", choices=sorted(systems), default="regex")
    args = parser.parse_args()

    rows = load_dataset(args.data)
    report = evaluate_extractor(systems[args.system], rows)
    print(format_report(report, f"Sistem: {args.system} | data: {args.data}"))
    print("CATATAN: data sintetis. Skor ini bukan perkiraan kinerja di pesan WhatsApp nyata.")


if __name__ == "__main__":
    main()