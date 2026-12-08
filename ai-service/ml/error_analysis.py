"""
Analisis kesalahan model ekstraksi: BUKAN hanya berapa skornya, tetapi
KENAPA salah.

Tiap span emas dikelompokkan menurut apa yang terjadi pada prediksi:
  benar           span persis sama (batas dan label)
  batas_berbeda   label sama dan saling tumpang tindih, tetapi batasnya beda
                  (mis. nama "Rafka" terbaca "Rafka Pratama")
  label_tertukar  teks yang sama ditebak sebagai label lain
  tempat_lain     label sama, tetapi di bagian teks yang tidak ada hubungannya
  terlewat        tidak ada prediksi sama sekali di situ
  berlebih        prediksi yang tidak cocok dengan span emas mana pun

Dua cara memakai:
  1) --split test : prediksi pada data uji. Hanya untuk MEMAHAMI. Jangan
     memutuskan perbaikan dari sini, karena skor uji jadi tidak jujur lagi.
  2) --cv K       : prediksi out-of-fold pada data LATIH (tiap baris diprediksi
     oleh model yang tidak pernah melihatnya). Dipakai untuk memutuskan perbaikan
     dan memilih konfigurasi.

PENTING tentang lipatan: bila data dibuat dari template kalimat yang berulang
(seperti dataset DS saat ini: 74 dari 80 baris latih punya kembaran), lipatan
ACAK menguji model pada kalimat yang sudah dikenalnya, sehingga skornya
menggelembung. Karena itu lipatan bawaan dikelompokkan per template
(--folds template); --folds random disediakan hanya untuk membandingkan.

Pemakaian (dari folder ai-service/):
    python -m ml.error_analysis --ds ml/data/ds/dataset_ds_pendaftaran.csv --system crf_leksikon
    python -m ml.error_analysis --ds ... --system crf_leksikon --cv 5
    python -m ml.error_analysis --ds ... --system crf_leksikon --vs crf_leksikon+sintetis
"""

import argparse
import random
import re
import tempfile
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from ml.baseline_regex import extract_spans as regex_spans
from ml.evaluate import CONTRACT_FIELDS
from ml.fields import assemble_fields
from ml.preprocessing import ENTITY_LABELS, Span

KINDS = ("benar", "batas_berbeda", "label_tertukar", "tempat_lain", "terlewat", "berlebih")
FIELD_KINDS = ("salah_nilai", "terlewat", "mengarang")


@dataclass(frozen=True)
class Finding:
    kind: str
    label: str
    gold: Span | None
    pred: Span | None


def _overlaps(a: Span, b: Span) -> bool:
    return a.start < b.end and b.start < a.end


def _same(a: Span, b: Span) -> bool:
    return a.start == b.start and a.end == b.end and a.label == b.label


def compare_spans(gold: list[Span], pred: list[Span]) -> list[Finding]:
    """Kelompokkan hasil prediksi terhadap span emas satu teks."""
    findings: list[Finding] = []

    for g in gold:
        same_label = [p for p in pred if p.label == g.label]
        if any(_same(p, g) for p in pred):
            findings.append(Finding("benar", g.label, g, g))
            continue
        overlap_same = [p for p in same_label if _overlaps(p, g)]
        if overlap_same:
            findings.append(Finding("batas_berbeda", g.label, g, overlap_same[0]))
            continue
        overlap_other = [p for p in pred if p.label != g.label and _overlaps(p, g)]
        if overlap_other:
            findings.append(Finding("label_tertukar", g.label, g, overlap_other[0]))
            continue
        # label sama di tempat lain, tidak termasuk yang justru cocok dengan span emas lain
        elsewhere = [p for p in same_label if not any(_same(p, other) for other in gold)]
        if elsewhere:
            findings.append(Finding("tempat_lain", g.label, g, elsewhere[0]))
        else:
            findings.append(Finding("terlewat", g.label, g, None))

    for p in pred:
        if not any(_overlaps(p, g) for g in gold):
            findings.append(Finding("berlebih", p.label, None, p))
    return findings


def summarize(all_findings: list[list[Finding]]) -> dict[str, Counter]:
    """label -> Counter(kind). Hanya label yang muncul."""
    table: dict[str, Counter] = defaultdict(Counter)
    for findings in all_findings:
        for f in findings:
            table[f.label][f.kind] += 1
    return table


def format_span_table(table: dict[str, Counter]) -> str:
    header = f"{'label':<14}" + "".join(f"{k:>16}" for k in KINDS)
    lines = [header]
    for label in ENTITY_LABELS:
        if label in table:
            lines.append(f"{label:<14}" + "".join(f"{table[label][k]:>16}" for k in KINDS))
    return "\n".join(lines)


def field_errors(rows: list[dict], spans_per_row: list[list[Span]]) -> list[dict]:
    """Selisih pada tingkat field (setelah perakitan), seperti yang dilihat API."""
    errors = []
    for i, (row, spans) in enumerate(zip(rows, spans_per_row)):
        got = assemble_fields(row["raw_text"], spans)
        for field in CONTRACT_FIELDS:
            gold, pred = row[field], got[field]
            if gold == pred:
                continue
            kind = "mengarang" if gold is None else ("terlewat" if pred is None else "salah_nilai")
            errors.append({"row": i, "field": field, "kind": kind, "gold": gold, "pred": pred})
    return errors


def compare_systems(rows: list[dict], spans_a: list[list[Span]], spans_b: list[list[Span]]) -> list[dict]:
    """Baris dan field tempat sistem A dan B berbeda ketepatannya."""
    diffs = []
    for i, (row, a, b) in enumerate(zip(rows, spans_a, spans_b)):
        got_a, got_b = assemble_fields(row["raw_text"], a), assemble_fields(row["raw_text"], b)
        for field in CONTRACT_FIELDS:
            ok_a, ok_b = got_a[field] == row[field], got_b[field] == row[field]
            if ok_a != ok_b:
                diffs.append({"row": i, "field": field, "gold": row[field], "a": got_a[field], "b": got_b[field]})
    return diffs


def _context(text: str, span: Span, width: int = 35) -> str:
    left = text[max(0, span.start - width): span.start]
    right = text[span.end: span.end + width]
    return f"...{left}[[{text[span.start:span.end]}]]{right}..."


def print_examples(rows, spans_per_row, max_examples: int) -> None:
    shown: Counter = Counter()
    for row, spans in zip(rows, spans_per_row):
        for f in compare_spans(row["spans"], spans):
            if f.kind == "benar":
                continue
            key = (f.label, f.kind)
            if shown[key] >= max_examples:
                continue
            shown[key] += 1
            gold_txt = row["raw_text"][f.gold.start:f.gold.end] if f.gold else "-"
            pred_txt = row["raw_text"][f.pred.start:f.pred.end] if f.pred else "-"
            anchor = f.gold or f.pred
            pred_label = f" (label {f.pred.label})" if f.pred and f.kind != "benar" else ""
            print(f"[{f.label} / {f.kind}] emas={gold_txt!r} prediksi={pred_txt!r}{pred_label}")
            print(f"    {_context(row['raw_text'], anchor)}")


def _template_bag(row: dict) -> set[str]:
    """Kata-kata kerangka kalimat: entitas diganti penanda, angka diseragamkan."""
    text, parts, cursor = row["raw_text"], [], 0
    for span in sorted(row["spans"], key=lambda s: s.start):
        parts.append(text[cursor:span.start])
        parts.append(f" <{span.label}> ")
        cursor = span.end
    parts.append(text[cursor:])
    return set(re.findall(r"[a-z<>_]+", re.sub(r"\d+", "0", "".join(parts).lower())))


def template_groups(rows: list[dict], threshold: float = 0.7) -> list[int]:
    """Kelompokkan baris yang kerangka kalimatnya serupa (kemiripan kata >= threshold).

    Pada data DS, kembaran latih bernilai ~1.00 dan baris uji vs latih paling tinggi
    ~0.35, jadi 0.7 memisahkan keduanya dengan jelas.
    """
    bags = [_template_bag(r) for r in rows]
    parent = list(range(len(rows)))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for i in range(len(rows)):
        for j in range(i + 1, len(rows)):
            union = bags[i] | bags[j]
            if union and len(bags[i] & bags[j]) / len(union) >= threshold:
                parent[find(i)] = find(j)
    roots = {find(i) for i in range(len(rows))}
    ids = {root: n for n, root in enumerate(sorted(roots))}
    return [ids[find(i)] for i in range(len(rows))]


def assign_folds(groups: list[int], k: int, seed: int) -> list[int]:
    """Bagi kelompok ke k lipatan tanpa memecah satu kelompok, dengan ukuran seimbang."""
    members: dict[int, list[int]] = defaultdict(list)
    for index, group in enumerate(groups):
        members[group].append(index)
    if len(members) < k:
        raise ValueError(f"Hanya {len(members)} kelompok template, kurang dari {k} lipatan.")
    order = list(members)
    random.Random(seed).shuffle(order)
    order.sort(key=lambda g: -len(members[g]))  # sort stabil: urutan acak dipertahankan antar ukuran sama
    sizes = [0] * k
    fold_of = [0] * len(groups)
    for group in order:
        fold = min(range(k), key=lambda f: (sizes[f], f))
        for index in members[group]:
            fold_of[index] = fold
        sizes[fold] += len(members[group])
    return fold_of


def cv_spans(rows, use_lexicon, extra_rows, k, seed, c1, c2, max_iterations, fold_of=None):
    """Prediksi out-of-fold: tiap baris diprediksi model yang tidak pernah melihatnya.

    extra_rows (mis. data sintetis) hanya menambah data latih tiap fold, tidak pernah dievaluasi.
    """
    from ml.train_crf import load_tagger, predict_spans, train_crf

    if fold_of is None:  # lipatan acak per baris
        order = list(range(len(rows)))
        random.Random(seed).shuffle(order)
        fold_of = [0] * len(rows)
        for n, i in enumerate(order):
            fold_of[i] = n % k
    preds: list[list[Span] | None] = [None] * len(rows)
    for fold in range(k):
        held = {i for i, f in enumerate(fold_of) if f == fold}
        train_rows = [r for i, r in enumerate(rows) if i not in held] + list(extra_rows)
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            path = Path(tmp) / "fold.crfsuite"
            train_crf(train_rows, use_lexicon, path, c1, c2, max_iterations)
            tagger = load_tagger(path)
            for i in held:
                preds[i] = predict_spans(tagger, rows[i]["raw_text"], use_lexicon)
            tagger.close()  # Windows tidak bisa menghapus file yang masih dibuka
    return preds


def _spans_fn(system: str, models_dir: Path) -> Callable[[str], list[Span]]:
    if system == "regex":
        return regex_spans
    from ml.train_crf import CONFIGS, load_tagger, predict_spans

    use_lexicon = CONFIGS[system][0]
    tagger = load_tagger(models_dir / f"{system.replace('+', '_')}.crfsuite")
    return lambda text: predict_spans(tagger, text, use_lexicon)


def main() -> None:
    from ml.make_synthetic import load_dataset
    from ml.train_crf import CONFIGS, DEFAULT_C1, DEFAULT_C2, DEFAULT_MAX_ITERATIONS, filter_split

    systems = ["regex", *CONFIGS]
    p = argparse.ArgumentParser(description="Analisis kesalahan model ekstraksi.")
    p.add_argument("--ds", type=Path, required=True)
    p.add_argument("--system", choices=systems, default="crf_leksikon")
    p.add_argument("--vs", choices=systems, default=None, help="bandingkan dengan sistem lain (tidak untuk --cv)")
    p.add_argument("--split", choices=["train", "test"], default="test")
    p.add_argument("--cv", type=int, default=0, help="K lipatan; prediksi out-of-fold pada data latih")
    p.add_argument("--folds", choices=["template", "random"], default="template",
                   help="cara membagi lipatan untuk --cv (bawaan: per kelompok template)")
    p.add_argument("--models", type=Path, default=Path("ml/models"))
    p.add_argument("--synthetic", type=Path, default=Path("ml/data/synthetic_train.csv"))
    p.add_argument("--synthetic-n", type=int, default=200)
    p.add_argument("--max-examples", type=int, default=5)
    p.add_argument("--seed", type=int, default=42)
    p.add_argument("--c1", type=float, default=DEFAULT_C1)
    p.add_argument("--c2", type=float, default=DEFAULT_C2)
    p.add_argument("--max-iterations", type=int, default=DEFAULT_MAX_ITERATIONS)
    args = p.parse_args()

    ds = load_dataset(args.ds)
    if args.cv:
        if args.system == "regex" or args.vs:
            p.error("--cv hanya untuk satu sistem CRF (tanpa --vs).")
        rows = filter_split(ds, "train")
        use_lexicon, add_synthetic = CONFIGS[args.system]
        extra = load_dataset(args.synthetic)[: args.synthetic_n] if add_synthetic and args.synthetic.is_file() else []
        fold_of = None
        if args.folds == "template":
            groups = template_groups(rows)
            fold_of = assign_folds(groups, args.cv, args.seed)
            sizes = [sum(1 for f in fold_of if f == k) for k in range(args.cv)]
            print(f"Lipatan per template: {len(set(groups))} kelompok template, ukuran lipatan {sizes}")
        else:
            print("PERINGATAN: lipatan acak; skor bisa menggelembung bila baris dibuat dari template yang berulang.")
        print(f"Out-of-fold {args.cv} lipatan pada {len(rows)} baris latih DS (+{len(extra)} sintetis tiap lipatan) | {args.system}")
        spans = cv_spans(rows, use_lexicon, extra, args.cv, args.seed, args.c1, args.c2, args.max_iterations, fold_of)
    else:
        rows = filter_split(ds, args.split)
        spans = [_spans_fn(args.system, args.models)(r["raw_text"]) for r in rows]
        print(f"Sistem: {args.system} | split: {args.split} ({len(rows)} baris)")
        if args.split == "test":
            print("PERINGATAN: ini data uji. Pakai untuk MEMAHAMI, bukan menyetel model; keputusan perbaikan lewat --cv.")

    print("\nKesalahan tingkat span (jumlah span emas per kategori; 'berlebih' = prediksi tanpa pasangan):")
    print(format_span_table(summarize([compare_spans(r["spans"], s) for r, s in zip(rows, spans)])))

    errs = field_errors(rows, spans)
    by_field = Counter((e["field"], e["kind"]) for e in errs)
    print("\nKesalahan tingkat field (nilai akhir yang dilihat API):")
    print(f"{'field':<26}" + "".join(f"{k:>14}" for k in FIELD_KINDS))
    for f in CONTRACT_FIELDS:
        print(f"{f:<26}" + "".join(f"{by_field[(f, k)]:>14}" for k in FIELD_KINDS))

    print(f"\nContoh kesalahan (maks {args.max_examples} per label dan kategori):")
    print_examples(rows, spans, args.max_examples)

    if args.vs:
        other = _spans_fn(args.vs, args.models)
        spans_b = [other(r["raw_text"]) for r in rows]
        diffs = compare_systems(rows, spans, spans_b)
        print(f"\nPerbedaan ketepatan {args.system} (A) vs {args.vs} (B): {len(diffs)} kasus")
        for d in diffs:
            mark = "A benar" if d["a"] == d["gold"] else "B benar"
            print(f"  baris {d['row']} {d['field']}: emas={d['gold']!r} A={d['a']!r} B={d['b']!r}  [{mark}]")
            print(f"      {rows[d['row']]['raw_text'][:150]!r}")


if __name__ == "__main__":
    main()