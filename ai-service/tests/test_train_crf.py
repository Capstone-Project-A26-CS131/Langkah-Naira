"""Tes training CRF.

Tes berawalan test_training_nyata_ benar-benar melatih model dan butuh
sklearn-crfsuite + python-crfsuite terpasang. Tes lain memakai tagger tiruan.
Semua data fiktif.
"""

import tempfile
from pathlib import Path

from ml.evaluate import evaluate_extractor
from ml.features import sent2features
from ml.make_synthetic import generate_rows
from ml.preprocessing import ENTITY_LABELS, Span, tokenize
from ml.train_crf import (
    filter_split,
    format_comparison,
    load_tagger,
    make_extractor,
    predict_spans,
    rows_to_xy,
    train_crf,
)

VALID_LABELS = {"O"} | {f"{p}-{e}" for p in "BI" for e in ENTITY_LABELS}


class _TaggerTiruan:
    """Meniru pycrfsuite.Tagger: menandai kata tertentu berdasarkan fitur 'lower'."""

    def tag(self, feats):
        known = {"kenzo": "B-CHILD_NAME", "0812-0000-0012": "B-PHONE"}
        return [known.get(f["lower"], "O") for f in feats]


def test_rows_to_xy_panjang_dan_label_valid():
    rows = generate_rows(40, "train", seed=2)
    X, y = rows_to_xy(rows, use_lexicon=True)
    assert len(X) == len(y) == 40
    for feats, labels in zip(X, y):
        assert len(feats) == len(labels) > 0
        assert set(labels) <= VALID_LABELS


def test_rows_to_xy_konfigurasi_leksikon_beda_fitur():
    rows = generate_rows(3, "train", seed=2)
    basic, _ = rows_to_xy(rows, use_lexicon=False)
    lex, _ = rows_to_xy(rows, use_lexicon=True)
    assert "is_month" not in basic[0][0]
    assert "is_month" in lex[0][0]


def test_rows_to_xy_menyebut_nomor_baris_yang_rusak():
    bad = [{"raw_text": "anak Budiman", "spans": [Span(5, 9, "CHILD_NAME")]}]
    try:
        rows_to_xy(bad)
    except ValueError as exc:
        assert "Baris 0" in str(exc)
        return
    raise AssertionError("ValueError tidak muncul")


def test_jalur_inference_dengan_tagger_tiruan():
    text = "Halo admin, anak saya Kenzo lahir di Bekasi. Kontak 0812-0000-0012."
    spans = predict_spans(_TaggerTiruan(), text)
    assert [(text[s.start:s.end], s.label) for s in spans] == [
        ("Kenzo", "CHILD_NAME"),
        ("0812-0000-0012", "PHONE"),
    ]
    out = make_extractor(_TaggerTiruan())(text)
    assert out["child_name"] == "Kenzo"
    assert out["parent_phone"] == "081200000012"
    assert out["birth_place"] is None


def test_teks_kosong_tidak_error_dan_semua_none():
    extract = make_extractor(_TaggerTiruan())
    for text in ("", "   ", "\n"):
        assert all(v is None for v in extract(text).values())


def test_model_tidak_ditemukan_memberi_pesan_jelas():
    try:
        load_tagger(Path(tempfile.gettempdir()) / "tidak_ada_model_ini.crfsuite")
    except FileNotFoundError as exc:
        assert "File model tidak ditemukan" in str(exc)
        return
    raise AssertionError("FileNotFoundError tidak muncul")


def test_format_comparison_memuat_semua_sistem_dan_field():
    rows = generate_rows(10, "test", seed=1)
    lookup = {r["raw_text"]: {f: r[f] for f in r if f in (
        "child_name", "birth_place", "birth_date", "special_needs_diagnosis", "living_with", "parent_phone")}
        for r in rows}
    perfect = evaluate_extractor(lambda t: lookup[t], rows)
    empty = evaluate_extractor(lambda t: {}, rows)
    text = format_comparison({"sempurna": perfect, "kosong": empty}, "judul")
    assert "judul" in text and "sempurna" in text and "kosong" in text
    assert "child_name" in text and "macro-F1" in text


def test_filter_split_memilih_baris_dan_menolak_split_kosong():
    rows = [{"split": "train", "raw_text": "a"}, {"split": "test", "raw_text": "b"}, {"split": "train", "raw_text": "c"}]
    assert [r["raw_text"] for r in filter_split(rows, "train")] == ["a", "c"]
    assert [r["raw_text"] for r in filter_split(rows, "test")] == ["b"]
    for bad in ([], [{"raw_text": "x"}]):  # kosong, atau tanpa kolom split
        try:
            filter_split(bad, "train")
        except ValueError as exc:
            assert "split" in str(exc)
        else:
            raise AssertionError("ValueError tidak muncul")


def test_format_comparison_menyesuaikan_lebar_nama_panjang():
    rows = generate_rows(5, "test", seed=1)
    empty = evaluate_extractor(lambda t: {}, rows)
    text = format_comparison({"crf_leksikon+sintetis": empty, "regex (baseline)": empty})
    header, first = text.splitlines()[0], text.splitlines()[1]
    assert "crf_leksikon+sintetis" in header
    assert len(header) == len(first)  # kolom tetap sejajar


# --- Tes yang melatih model sungguhan (butuh sklearn-crfsuite) ---


def test_training_nyata_menyimpan_dan_memuat_model():
    rows = generate_rows(120, "train", seed=5)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        path = Path(tmp) / "uji.crfsuite"
        train_crf(rows, use_lexicon=True, model_path=path, max_iterations=30)
        assert path.is_file() and path.stat().st_size > 0
        tagger = load_tagger(path)
        text = "Halo admin, anak saya Rizky lahir di Bekasi."
        tokens = tokenize(text)
        labels = list(tagger.tag(sent2features(tokens, use_lexicon=True)))
        assert len(labels) == len(tokens)
        assert set(labels) <= VALID_LABELS


def test_training_nyata_cocok_pada_data_latih():
    """Pemeriksaan kewarasan: model harus mampu menirukan data latihnya sendiri."""
    rows = generate_rows(150, "train", seed=6)
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        path = Path(tmp) / "uji.crfsuite"
        train_crf(rows, use_lexicon=True, model_path=path, max_iterations=60)
        report = evaluate_extractor(make_extractor(load_tagger(path), True), rows)
    assert report.micro.f1 >= 0.7, report.micro.f1