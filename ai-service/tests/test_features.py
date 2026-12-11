"""Tes fitur token. Teks fiktif."""

from ml.features import sent2features, token_features, word_shape
from ml.preprocessing import tokenize

TEXT = "anak saya Budi lahir 10 Maret 2019 di Bekasi kontak 0812-0000-0012"


def idx(tokens, word):
    return [t.text for t in tokens].index(word)


def test_word_shape():
    assert word_shape("Budi") == "Xx"
    assert word_shape("2019") == "d"
    assert word_shape("0812-0000-0012") == "d-d-d"
    assert word_shape("ADHD") == "X"


def test_jumlah_fitur_sama_dengan_jumlah_token():
    tokens = tokenize(TEXT)
    assert len(sent2features(tokens)) == len(tokens)


def test_fitur_sendiri_dan_huruf_kecil():
    tokens = tokenize(TEXT)
    f = token_features(tokens, idx(tokens, "Budi"))
    assert f["lower"] == "budi"
    assert f["is_title"] is True
    assert f["shape"] == "Xx"


def test_konteks_tetangga_dan_kata_sekitar():
    tokens = tokenize(TEXT)
    f = token_features(tokens, idx(tokens, "Budi"))
    assert f["-1:lower"] == "saya"
    assert f["+1:lower"] == "lahir"
    assert f["-2:lower"] == "anak"
    assert f["+2:lower"] == "10"


def test_penanda_awal_dan_akhir_teks():
    tokens = tokenize(TEXT)
    assert token_features(tokens, 0).get("BOS") is True
    assert token_features(tokens, len(tokens) - 1).get("EOS") is True
    assert "BOS" not in token_features(tokens, 3)


def test_telepon_dan_tanggal_numerik_terdeteksi():
    tokens = tokenize("kontak 0812-0000-0012 lahir 10/03/2019 kode 1234")
    phone = token_features(tokens, idx(tokens, "0812-0000-0012"))
    date = token_features(tokens, idx(tokens, "10/03/2019"))
    other = token_features(tokens, idx(tokens, "1234"))
    assert phone["is_phone_like"] and not phone["is_date_numeric"]
    assert date["is_date_numeric"] and not date["is_phone_like"]
    assert not other["is_phone_like"]


def test_fitur_leksikon_hanya_ada_saat_diaktifkan():
    tokens = tokenize(TEXT)
    i = idx(tokens, "Maret")
    assert "is_month" not in token_features(tokens, i, use_lexicon=False)
    assert token_features(tokens, i, use_lexicon=True)["is_month"] is True
    # tetangga juga membawa fitur leksikon: token sebelum 'Maret' adalah '10'
    assert token_features(tokens, idx(tokens, "2019"), use_lexicon=True)["-1:is_month"] is True


def test_fitur_tidak_bergantung_pada_huruf_besar_kecil_untuk_leksikon():
    tokens = tokenize("tinggal dengan NENEK")
    f = token_features(tokens, idx(tokens, "NENEK"), use_lexicon=True)
    assert f["is_kinship"] is True and f["is_upper"] is True


def test_akhiran_nya_dibuang_saat_mencocokkan_daftar_kata():
    tokens = tokenize("tinggal sama papanya dan tantenya")
    assert token_features(tokens, idx(tokens, "papanya"), use_lexicon=True)["is_kinship"] is True
    assert token_features(tokens, idx(tokens, "tantenya"), use_lexicon=True)["is_kinship"] is True


def test_kosakata_baru_dikenali_dan_wicara_bukan_keluhan():
    tokens = tokenize("eyang kakung pengasuh asd disleksia terapi wicara")
    flags = {t.text: token_features(tokens, i, use_lexicon=True) for i, t in enumerate(tokens)}
    assert flags["eyang"]["is_kinship"] and flags["pengasuh"]["is_kinship"]
    assert flags["asd"]["is_condition"] and flags["disleksia"]["is_condition"]
    assert flags["wicara"]["is_condition"] is False  # "terapi wicara" = layanan


def test_kota_singkatan_dan_arah_wilayah():
    tokens = tokenize("lahir di Tangerang Selatan atau jaksel")
    assert token_features(tokens, idx(tokens, "Tangerang"), use_lexicon=True)["is_city"] is True
    assert token_features(tokens, idx(tokens, "Selatan"), use_lexicon=True)["is_region_word"] is True
    assert token_features(tokens, idx(tokens, "jaksel"), use_lexicon=True)["is_city"] is True
    assert token_features(tokens, idx(tokens, "atau"), use_lexicon=True)["is_city"] is False


def test_fitur_kota_juga_dibawa_tetangga():
    tokens = tokenize("asal Bandung kondisi adhd")
    assert token_features(tokens, idx(tokens, "kondisi"), use_lexicon=True)["-1:is_city"] is True


def test_fitur_leksikon_baru_tidak_ada_pada_konfigurasi_dasar():
    tokens = tokenize("asal Bandung")
    f = token_features(tokens, idx(tokens, "Bandung"), use_lexicon=False)
    assert "is_city" not in f and "is_region_word" not in f and "-1:is_trigger" not in f


def test_kata_yang_menyesatkan_tidak_ada_di_daftar():
    tokens = tokenize("No HP Ortu: 0812 sensory integration dan wicara")
    flags = {t.text: token_features(tokens, i, use_lexicon=True) for i, t in enumerate(tokens)}
    assert flags["Ortu"]["is_kinship"] is False  # label kolom, bukan pihak tempat anak tinggal
    assert flags["sensory"]["is_condition"] is False  # nama layanan
    assert flags["wicara"]["is_condition"] is False