"""Tes generator data sintetis. Semua data fiktif."""

import tempfile
from pathlib import Path

from ml.fields import assemble_fields
from ml.make_synthetic import (
    CLAUSES,
    DIAGNOSES,
    FIELDS,
    NAMES,
    PLACES,
    generate_rows,
    load_dataset,
    write_csv,
)
from ml.preprocessing import spans_to_bio

TRAIN = generate_rows(200, "train", seed=7)
TEST = generate_rows(200, "test", seed=7)


def test_seed_sama_hasil_sama():
    assert generate_rows(30, "train", seed=1) == generate_rows(30, "train", seed=1)
    assert generate_rows(30, "train", seed=1) != generate_rows(30, "train", seed=2)


def test_jumlah_dan_teks_unik():
    for rows in (TRAIN, TEST):
        assert len(rows) == 200
        assert len({r["raw_text"] for r in rows}) == 200


def test_baris_punya_field_atau_memang_di_luar_konteks():
    for r in TRAIN + TEST:
        assert any(r[f] is not None for f in FIELDS) or (
            r["spans"] == [] and r["clause_ids"][0].startswith("OOC.")
        )


def test_span_selalu_selaras_dengan_token():
    for r in TRAIN + TEST:
        spans_to_bio(r["raw_text"], r["spans"])  # ValueError bila meleset


def test_hasil_fields_py_sama_dengan_nilai_emas():
    """Generator dan ml/fields.py harus sepakat; selisih berarti salah satunya keliru."""
    for r in TRAIN + TEST:
        got = assemble_fields(r["raw_text"], r["spans"])
        want = {f: r[f] for f in FIELDS}
        assert got == want, (r["raw_text"], got, want)


def test_nama_dan_tempat_test_tidak_ada_di_train():
    assert set(NAMES["train"]).isdisjoint(NAMES["test"])
    assert set(PLACES["train"]).isdisjoint(PLACES["test"])
    train_names = {n.lower() for n in NAMES["train"]}
    train_places = {p.lower() for p in PLACES["train"]}
    for r in TEST:
        if r["child_name"]:
            assert r["child_name"].lower() not in train_names
        if r["birth_place"]:
            assert r["birth_place"].lower() not in train_places


def test_train_tidak_pernah_memakai_kalimat_khusus_test():
    for r in TRAIN:
        for cid in r["clause_ids"]:
            group, idx = cid.split(".")
            assert int(idx) < len(CLAUSES[group][0])


def test_test_memuat_kalimat_yang_tidak_ada_di_train():
    used = [
        int(cid.split(".")[1]) >= len(CLAUSES[cid.split(".")[0]][0])
        for r in TEST for cid in r["clause_ids"]
    ]
    assert any(used)


def test_diagnosis_train_hanya_dari_kolam_train():
    train_diag = {r["special_needs_diagnosis"] for r in TRAIN if r["special_needs_diagnosis"]}
    for r in TRAIN:
        if r["special_needs_diagnosis"]:
            assert r["special_needs_diagnosis"].lower() in {d.lower() for d in DIAGNOSES["train"]}
    assert train_diag


def test_telepon_selalu_nomor_palsu():
    phones = [r["parent_phone"] for r in TRAIN + TEST if r["parent_phone"]]
    assert phones
    for p in phones:
        assert len(p) == 12 and p.startswith("0812000000") and p.isdigit()


def test_ada_tanggal_ambigu_dan_dua_nomor_dan_semua_variasi():
    rows = TRAIN + TEST
    assert any(
        any(s.label == "BIRTH_DATE" for s in r["spans"]) and r["birth_date"] is None
        for r in rows
    )
    assert any(sum(1 for s in r["spans"] if s.label == "PHONE") == 2 for r in rows)
    assert any(r["raw_text"] == r["raw_text"].lower() for r in rows)  # gaya huruf kecil
    assert any(r[f] is None for r in rows for f in FIELDS)  # info sebagian


def test_csv_tulis_lalu_baca_sama():
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "x.csv"
        write_csv(TRAIN[:40], path)
        assert load_dataset(path) == TRAIN[:40]


def test_load_dataset_membaca_format_ds_tanpa_clause_ids_dengan_split():
    csv_text = (
        "raw_text,child_name,birth_place,birth_date,special_needs_diagnosis,living_with,parent_phone,spans,split\n"
        '"anak saya Kenzo",Kenzo,,,,,,"[[10, 15, ""CHILD_NAME""]]",train\n'
        '"halo admin",,,,,,,[],test\n'
    )
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "ds.csv"
        path.write_text(csv_text, encoding="utf-8")
        rows = load_dataset(path)
    assert [r["split"] for r in rows] == ["train", "test"]
    assert rows[0]["child_name"] == "Kenzo" and rows[0]["birth_date"] is None
    assert rows[0]["spans"][0].label == "CHILD_NAME"
    assert rows[1]["spans"] == [] and rows[1]["clause_ids"] == []


def test_ada_gaya_formulir_niat_tanpa_nama_dan_di_luar_konteks_di_train_dan_test():
    for rows in (TRAIN, TEST):
        assert any(any(c.startswith("FORM_") for c in r["clause_ids"]) for r in rows)  # formulir berlabel
        assert any(any(c.startswith("INTENT.") for c in r["clause_ids"]) for r in rows)
        ooc = [r for r in rows if r["spans"] == []]
        assert ooc and all(all(r[f] is None for f in FIELDS) for r in ooc)


def test_ada_nama_huruf_kecil_dua_kata_dan_tempat_singkatan_atau_dua_kata():
    rows = TRAIN + TEST
    assert any(r["child_name"] and r["child_name"] == r["child_name"].lower() and " " in r["child_name"] for r in rows)
    assert any(r["birth_place"] and (" " in r["birth_place"] or len(r["birth_place"]) <= 4) for r in rows)


def test_baris_di_luar_konteks_tidak_memuat_nilai_dan_jumlahnya_wajar():
    big = generate_rows(400, "train", seed=3)
    ooc = [r for r in big if r["spans"] == []]
    assert 5 <= len(ooc) <= 60  # OOC_RATE 7% tetapi dedupe memangkas pengulangan teks