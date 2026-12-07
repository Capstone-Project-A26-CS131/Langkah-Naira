"""
Training, penyimpanan, dan inference model CRF untuk ekstraksi pendaftaran.

Model: Conditional Random Field (pustaka sklearn-crfsuite, MIT) yang dilatih
dari data berlabel tim. Ini model UTAMA yang direncanakan; baseline regex
(ml/baseline_regex.py) hanyalah pembanding.

Alur:
    data berlabel (teks + spans) -> label BIO per token -> fitur (ml/features.py)
    -> training CRF -> file model (.crfsuite)
    inference: teks -> token -> fitur -> Tagger -> label BIO -> span -> perakitan field

Training memakai sklearn-crfsuite. Inference sengaja memakai pycrfsuite.Tagger
langsung (dependensi python-crfsuite) agar CRFPredictor nanti tidak perlu
memuat scikit-learn, yang lebih berat di hosting gratis.

Sumber data:
  - UTAMA : dataset dari tim Data Science (CSV dengan kolom spans dan split).
  - TAMBAHAN: data sintetis buatan sendiri (ml/make_synthetic.py), hanya untuk
    menambah data latih (augmentasi). Tidak pernah dipakai untuk evaluasi.
  Evaluasi SELALU pada bagian "test" dataset DS.

Pemakaian (dari folder ai-service/):
    python -m ml.make_synthetic --n-train 300 --n-test 100 --seed 42   # opsional (augmentasi)
    python -m ml.train_crf --ds <path ke CSV dataset DS>

PERINGATAN: skor dari data sintetis hanya untuk menguji alur, BUKAN perkiraan
kinerja pada pesan WhatsApp nyata.
"""

import argparse
from collections.abc import Callable
from pathlib import Path

from ml.baseline_regex import extract_fields as regex_extract
from ml.evaluate import CONTRACT_FIELDS, Report, evaluate_extractor
from ml.features import sent2features
from ml.fields import assemble_fields
from ml.preprocessing import Span, bio_to_spans, spans_to_bio, tokenize

# Nilai awal umum untuk CRF (L1 + L2 sama-sama kecil). Belum disetel; penyetelan
# hyperparameter dilakukan terpisah dan hasilnya dicatat di README.
DEFAULT_C1 = 0.1
DEFAULT_C2 = 0.1
DEFAULT_MAX_ITERATIONS = 100

# nama konfigurasi -> (pakai fitur daftar kata, tambah data sintetis ke data latih)
CONFIGS = {
    "crf_dasar": (False, False),
    "crf_leksikon": (True, False),
    "crf_leksikon+sintetis": (True, True),
}


def rows_to_xy(rows: list[dict], use_lexicon: bool = False) -> tuple[list, list]:
    """Baris dataset -> (fitur per teks, label BIO per teks) untuk CRF."""
    X, y = [], []
    for i, row in enumerate(rows):
        try:
            tokens, labels = spans_to_bio(row["raw_text"], row["spans"])
        except ValueError as exc:
            raise ValueError(f"Baris {i} tidak dapat diubah ke label BIO: {exc}") from exc
        X.append(sent2features(tokens, use_lexicon))
        y.append(labels)
    return X, y


def filter_split(rows: list[dict], name: str) -> list[dict]:
    """Ambil baris dengan kolom split sama dengan name ('train' atau 'test')."""
    chosen = [r for r in rows if r.get("split") == name]
    if not chosen:
        raise ValueError(f"Tidak ada baris dengan split={name!r}. Apakah dataset punya kolom split?")
    return chosen


def train_crf(
    rows: list[dict],
    use_lexicon: bool,
    model_path: str | Path,
    c1: float = DEFAULT_C1,
    c2: float = DEFAULT_C2,
    max_iterations: int = DEFAULT_MAX_ITERATIONS,
):
    """Latih CRF dan simpan ke model_path (format .crfsuite). Mengembalikan objek CRF."""
    import sklearn_crfsuite  # impor di sini agar modul lain tetap bisa dipakai tanpa pustaka ini

    X, y = rows_to_xy(rows, use_lexicon)
    path = Path(model_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    crf = sklearn_crfsuite.CRF(
        algorithm="lbfgs",
        c1=c1,
        c2=c2,
        max_iterations=max_iterations,
        all_possible_transitions=True,
        model_filename=str(path),
    )
    crf.fit(X, y)
    return crf


def load_tagger(model_path: str | Path):
    """Muat file model untuk inference (hanya butuh python-crfsuite)."""
    path = Path(model_path)
    if not path.is_file():
        raise FileNotFoundError(f"File model tidak ditemukan: {path}")
    import pycrfsuite

    tagger = pycrfsuite.Tagger()
    tagger.open(str(path))
    return tagger


def predict_spans(tagger, text: str, use_lexicon: bool = False) -> list[Span]:
    """Teks -> span entitas hasil prediksi model."""
    tokens = tokenize(text)
    if not tokens:
        return []
    labels = list(tagger.tag(sent2features(tokens, use_lexicon)))
    return bio_to_spans(tokens, labels)


def make_extractor(tagger, use_lexicon: bool = False) -> Callable[[str], dict]:
    """Pengekstrak teks -> enam field, bentuknya sama dengan baseline regex."""

    def extract(text: str) -> dict:
        return assemble_fields(text, predict_spans(tagger, text, use_lexicon))

    return extract


def format_comparison(reports: dict[str, Report], title: str = "") -> str:
    """Tabel F1 per field untuk beberapa sistem, dengan metrik yang sama."""
    names = list(reports)
    width = max(18, max(len(n) for n in names) + 2)
    lines = [title] if title else []
    lines.append(f"{'F1 per field':<26}" + "".join(f"{n:>{width}}" for n in names))
    for field in CONTRACT_FIELDS:
        lines.append(
            f"{field:<26}" + "".join(f"{reports[n].per_field[field].f1:>{width}.3f}" for n in names)
        )
    lines.append(f"{'micro-F1 (semua field)':<26}" + "".join(f"{reports[n].micro.f1:>{width}.3f}" for n in names))
    lines.append(f"{'macro-F1':<26}" + "".join(f"{reports[n].macro_f1:>{width}.3f}" for n in names))
    lines.append(
        f"{'baris cocok semua field':<26}"
        + "".join(f"{reports[n].exact_match_rows}/{reports[n].n_rows}".rjust(width) for n in names)
    )
    return "\n".join(lines)


def main() -> None:
    from ml.make_synthetic import load_dataset

    parser = argparse.ArgumentParser(description="Latih dan bandingkan model CRF dengan baseline regex.")
    parser.add_argument("--ds", type=Path, required=True, help="CSV dataset dari tim DS (kolom spans dan split)")
    parser.add_argument("--synthetic", type=Path, default=Path("ml/data/synthetic_train.csv"),
                        help="data sintetis buatan sendiri (hanya augmentasi data latih)")
    parser.add_argument("--synthetic-n", type=int, default=200, help="jumlah maksimum baris sintetis yang ditambahkan")
    parser.add_argument("--out", type=Path, default=Path("ml/models"))
    parser.add_argument("--c1", type=float, default=DEFAULT_C1)
    parser.add_argument("--c2", type=float, default=DEFAULT_C2)
    parser.add_argument("--max-iterations", type=int, default=DEFAULT_MAX_ITERATIONS)
    args = parser.parse_args()

    ds_rows = load_dataset(args.ds)
    ds_train, ds_test = filter_split(ds_rows, "train"), filter_split(ds_rows, "test")
    synthetic = load_dataset(args.synthetic)[: args.synthetic_n] if args.synthetic.is_file() else []
    print(f"Dataset DS: {len(ds_train)} baris latih, {len(ds_test)} baris uji | data sintetis tersedia: {len(synthetic)} baris")
    print(f"Hyperparameter: c1={args.c1}, c2={args.c2}, max_iterations={args.max_iterations}")

    reports: dict[str, Report] = {"regex (baseline)": evaluate_extractor(regex_extract, ds_test)}
    for name, (use_lexicon, add_synthetic) in CONFIGS.items():
        if add_synthetic and not synthetic:
            print(f"Dilewati: {name} (data sintetis tidak ditemukan di {args.synthetic})")
            continue
        train_rows = ds_train + (synthetic if add_synthetic else [])
        path = args.out / f"{name.replace('+', '_')}.crfsuite"
        train_crf(train_rows, use_lexicon, path, args.c1, args.c2, args.max_iterations)
        tagger = load_tagger(path)  # dievaluasi lewat jalur yang sama dengan API nanti
        reports[name] = evaluate_extractor(make_extractor(tagger, use_lexicon), ds_test)
        print(f"Model tersimpan: {path} (dilatih dari {len(train_rows)} baris)")

    support = {f: reports["regex (baseline)"].per_field[f].support for f in CONTRACT_FIELDS}
    print()
    print(format_comparison(reports, f"Perbandingan pada data uji DS ({len(ds_test)} baris)"))
    print(f"\nNilai emas per field di data uji: {support}")
    print()
    print("CATATAN: data uji hanya {} baris, jadi satu kesalahan menggeser F1 satu field beberapa poin.".format(len(ds_test)))
    print("Data DS bersifat sintetis; hasil ini bukan perkiraan kinerja pada pesan WhatsApp nyata dan")
    print("tidak boleh dilaporkan sebagai akurasi tanpa catatan keterbatasan ini.")


if __name__ == "__main__":
    main()