"""Tes analisis kesalahan. Data fiktif."""

import tempfile

from ml.error_analysis import (
    assign_folds,
    compare_spans,
    compare_systems,
    cv_spans,
    field_errors,
    format_span_table,
    summarize,
    template_groups,
)
from ml.make_synthetic import generate_rows
from ml.preprocessing import Span


def kinds(gold, pred):
    return [(f.kind, f.label) for f in compare_spans(gold, pred)]


def test_span_persis_sama_dinilai_benar():
    s = Span(10, 15, "CHILD_NAME")
    assert kinds([s], [s]) == [("benar", "CHILD_NAME")]


def test_batas_berbeda_label_sama():
    gold, pred = Span(10, 15, "CHILD_NAME"), Span(10, 23, "CHILD_NAME")
    assert kinds([gold], [pred]) == [("batas_berbeda", "CHILD_NAME")]


def test_label_tertukar():
    gold, pred = Span(10, 15, "CHILD_NAME"), Span(10, 15, "BIRTH_PLACE")
    got = kinds([gold], [pred])
    assert ("label_tertukar", "CHILD_NAME") in got
    assert ("berlebih", "BIRTH_PLACE") not in got  # sudah dihitung sebagai tertukar


def test_label_sama_di_tempat_lain_dan_berlebih_dan_terlewat():
    gold = Span(10, 15, "CHILD_NAME")
    far = Span(40, 46, "CHILD_NAME")
    assert kinds([gold], [far]) == [("tempat_lain", "CHILD_NAME"), ("berlebih", "CHILD_NAME")]
    assert kinds([gold], []) == [("terlewat", "CHILD_NAME")]
    assert kinds([], [far]) == [("berlebih", "CHILD_NAME")]


def test_dua_telepon_satu_terdeteksi_yang_lain_terlewat_bukan_tempat_lain():
    p1, p2 = Span(5, 17, "PHONE"), Span(30, 42, "PHONE")
    got = kinds([p1, p2], [p2])
    assert ("terlewat", "PHONE") in got and ("benar", "PHONE") in got
    assert ("tempat_lain", "PHONE") not in got


def test_summarize_menghitung_per_label_dan_kategori():
    s = Span(0, 5, "CHILD_NAME")
    table = summarize([compare_spans([s], [s]), compare_spans([s], [])])
    assert table["CHILD_NAME"]["benar"] == 1 and table["CHILD_NAME"]["terlewat"] == 1
    assert "CHILD_NAME" in format_span_table(table)


def test_field_errors_tiga_jenis():
    text = "anak saya Budi lahir di Bekasi"
    start = text.index("Bekasi")
    spans = [Span(start, start + len("Bekasi"), "BIRTH_PLACE")]  # nama sengaja tidak terdeteksi
    row = {
        "raw_text": text, "child_name": "Budi", "birth_place": "Bekasi", "birth_date": None,
        "special_needs_diagnosis": None, "living_with": None, "parent_phone": None,
    }

    def kinds_for(gold_place):
        row["birth_place"] = gold_place
        return {(e["field"], e["kind"]) for e in field_errors([row], [spans])}

    benar = kinds_for("Bekasi")
    assert ("child_name", "terlewat") in benar  # emas ada, prediksi kosong
    assert not any(field == "birth_place" for field, _ in benar)  # tempat terbaca benar
    assert ("birth_place", "salah_nilai") in kinds_for("Bogor")  # emas ada, prediksi beda
    assert ("birth_place", "mengarang") in kinds_for(None)  # emas kosong, prediksi ada


def test_compare_systems_hanya_melaporkan_perbedaan_ketepatan():
    rows = generate_rows(15, "test", seed=4)
    gold_spans = [r["spans"] for r in rows]
    empty = [[] for _ in rows]
    diffs = compare_systems(rows, gold_spans, empty)
    assert diffs  # sistem dengan span emas benar di field yang terisi, sistem kosong tidak
    assert all(d["a"] == d["gold"] and d["b"] != d["gold"] for d in diffs)
    assert compare_systems(rows, gold_spans, gold_spans) == []


def test_analisis_nyata_cv_memprediksi_setiap_baris():
    rows = generate_rows(60, "train", seed=8)
    preds = cv_spans(rows, True, [], 3, 42, 0.1, 0.1, 15)
    assert len(preds) == 60
    assert all(isinstance(p, list) and all(isinstance(s, Span) for s in p) for p in preds)


def _row(text, *pairs):
    spans = []
    for value, label in pairs:
        start = text.index(value)
        spans.append(Span(start, start + len(value), label))
    return {"raw_text": text, "spans": spans}


def test_template_groups_mengelompokkan_kalimat_serupa():
    rows = [
        _row("halo admin, anak saya Budi lahir di Bekasi, tinggal dengan nenek", ("Budi", "CHILD_NAME"), ("Bekasi", "BIRTH_PLACE")),
        _row("halo admin, anak saya Sari lahir di Bogor, tinggal dengan nenek", ("Sari", "CHILD_NAME"), ("Bogor", "BIRTH_PLACE")),
        _row("mohon didaftarkan atas nama Raka ya, kontak WA 08120000001", ("Raka", "CHILD_NAME"), ("08120000001", "PHONE")),
    ]
    groups = template_groups(rows)
    assert groups[0] == groups[1] != groups[2]


def test_assign_folds_tidak_memecah_kelompok_dan_semua_lipatan_terisi():
    groups = [0, 0, 1, 1, 2, 3, 3, 3, 4, 5]
    folds = assign_folds(groups, 3, seed=1)
    for group in set(groups):
        assert len({folds[i] for i, g in enumerate(groups) if g == group}) == 1
    assert set(folds) == {0, 1, 2}
    assert folds == assign_folds(groups, 3, seed=1)  # deterministik


def test_assign_folds_menolak_kelompok_kurang_dari_lipatan():
    try:
        assign_folds([0, 0, 1, 1], 3, seed=1)
    except ValueError as exc:
        assert "kelompok" in str(exc)
        return
    raise AssertionError("ValueError tidak muncul")