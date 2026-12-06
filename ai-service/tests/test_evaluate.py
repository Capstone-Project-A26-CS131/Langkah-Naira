"""Tes metrik evaluasi. Angka dihitung tangan di komentar."""

from ml.evaluate import CONTRACT_FIELDS, evaluate, evaluate_extractor, format_report
from ml.make_synthetic import generate_rows


def blank():
    return {f: None for f in CONTRACT_FIELDS}


def row(**kw):
    d = blank()
    d.update(kw)
    return d


def test_prediksi_sempurna_semua_satu():
    golds = [row(child_name="A", parent_phone="081200000012"), row(child_name="B")]
    report = evaluate(golds, golds)
    assert report.per_field["child_name"].f1 == 1.0
    assert report.per_field["parent_phone"].f1 == 1.0
    assert report.micro.f1 == 1.0
    assert report.exact_match_rows == 2


def test_hitungan_tp_fp_fn_per_kasus():
    # emas:  A     B     C     None
    # pred:  A     X     None  Y
    # baris1 TP | baris2 FP+FN | baris3 FN | baris4 FP  -> tp=1 fp=2 fn=2
    golds = [row(child_name=v) for v in ("A", "B", "C", None)]
    preds = [row(child_name=v) for v in ("A", "X", None, "Y")]
    c = evaluate(preds, golds).per_field["child_name"]
    assert (c.tp, c.fp, c.fn) == (1, 2, 2)
    assert abs(c.precision - 1 / 3) < 1e-9
    assert abs(c.recall - 1 / 3) < 1e-9
    assert abs(c.f1 - 1 / 3) < 1e-9
    assert c.support == 3  # emas non-None: A, B, C


def test_sama_sama_none_tidak_dihitung():
    c = evaluate([blank()], [blank()]).per_field["child_name"]
    assert (c.tp, c.fp, c.fn) == (0, 0, 0)


def test_tanpa_pembagi_nol_dan_macro_hanya_field_bersupport():
    golds = [row(child_name="A")]
    preds = [row(child_name="A")]
    report = evaluate(preds, golds)
    assert report.per_field["birth_date"].f1 == 0.0  # tidak error
    assert report.fields_in_macro == ["child_name"]
    assert report.macro_f1 == 1.0


def test_micro_menjumlah_semua_field():
    golds = [row(child_name="A", birth_place="Bekasi")]
    preds = [row(child_name="A", birth_place="Bogor")]
    # child_name TP; birth_place FP+FN -> tp=1 fp=1 fn=1 -> P=R=F1=0.5
    micro = evaluate(preds, golds).micro
    assert (micro.tp, micro.fp, micro.fn) == (1, 1, 1)
    assert abs(micro.f1 - 0.5) < 1e-9


def test_exact_match_butuh_semua_field_sama():
    golds = [row(child_name="A"), row(child_name="B")]
    preds = [row(child_name="A"), row(child_name="X")]
    assert evaluate(preds, golds).exact_match_rows == 1


def test_panjang_tidak_sama_ditolak():
    try:
        evaluate([blank()], [blank(), blank()])
    except ValueError:
        return
    raise AssertionError("ValueError tidak muncul")


def test_evaluate_extractor_dengan_pengekstrak_sempurna():
    rows = generate_rows(50, "test", seed=3)
    lookup = {r["raw_text"]: {f: r[f] for f in CONTRACT_FIELDS} for r in rows}
    report = evaluate_extractor(lambda text: lookup[text], rows)
    assert report.micro.f1 == 1.0 and report.exact_match_rows == 50


def test_format_report_memuat_semua_field():
    text = format_report(evaluate([blank()], [blank()]), "judul")
    assert "judul" in text and "macro-F1" in text
    assert all(f in text for f in CONTRACT_FIELDS)