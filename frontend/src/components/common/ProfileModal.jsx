import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  Save,
  UserRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getFriendlyApiError } from "../../lib/apiError";
import {
  getOverrideForUser,
  recordParentProfileUpdate,
} from "../../lib/parentProfileSync";

const ROLE_LABELS = {
  parent: "Orang Tua / Wali",
  admin: "Administrator",
  therapist: "Terapis / Guru",
};

export default function ProfileModal({
  open,
  user,
  onClose,
  onUserUpdated,
}) {
  const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:5001";
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [role, setRole] = useState(user?.role || "parent");

  const [changePassword, setChangePassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    const handleEsc = (e) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [open, saving, onClose]);

  useEffect(() => {
    if (!open) return;
    setError("");
    setNotice("");
    setChangePassword(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    const initialOverride = getOverrideForUser(user);
    setName(initialOverride?.name || user?.name || "");
    setEmail(user?.email || "");
    setPhone(initialOverride?.phone ?? user?.phone ?? "");
    setRole(user?.role || "parent");

    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");
    if (!token) return;

    let cancelled = false;
    setLoading(true);
    axios
      .get(`${apiUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (cancelled) return;
        const fresh = res.data?.data?.user;
        if (!fresh) return;
        const localOverride = getOverrideForUser(fresh);
        const mergedUser = localOverride
          ? {
              ...(user || {}),
              ...fresh,
              name: localOverride.name || fresh.name,
              phone: localOverride.phone || fresh.phone,
            }
          : { ...(user || {}), ...fresh };
        setName(mergedUser.name || "");
        setEmail(mergedUser.email || "");
        setPhone(mergedUser.phone || "");
        setRole(mergedUser.role || "parent");
        localStorage.setItem("user", JSON.stringify(mergedUser));
        onUserUpdated?.(mergedUser);
      })
      .catch(() => {
        // Fall back silently to local user object if /me fails
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, apiUrl]);

  if (!open) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");

    const trimmedName = name.trim();
    if (trimmedName.length < 3 || trimmedName.length > 150) {
      setError("Nama lengkap wajib 3–150 karakter.");
      return;
    }

    const trimmedPhone = phone.trim();
    if (trimmedPhone && !/^[0-9+() -]{9,20}$/.test(trimmedPhone)) {
      setError("Format nomor WhatsApp/telepon tidak valid (9–20 karakter).");
      return;
    }

    if (changePassword) {
      if (!currentPassword) {
        setError("Password saat ini wajib diisi untuk mengganti password.");
        return;
      }
      if (
        newPassword.length < 6 ||
        newPassword.length > 50 ||
        !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/.test(newPassword)
      ) {
        setError(
          "Password baru wajib 6–50 karakter serta mengandung huruf besar, huruf kecil, dan angka.",
        );
        return;
      }
      if (newPassword !== confirmPassword) {
        setError("Konfirmasi password baru tidak cocok.");
        return;
      }
    }

    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");
    if (!token) {
      setError("Sesi login tidak ditemukan. Silakan masuk kembali.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: trimmedName,
        phone: trimmedPhone || null,
        ...(changePassword
          ? { current_password: currentPassword, new_password: newPassword }
          : {}),
      };
      const res = await axios.put(`${apiUrl}/api/auth/me`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const updatedUser = res.data?.data?.user || {
        ...(user || {}),
        name: trimmedName,
        phone: trimmedPhone || null,
      };
      localStorage.setItem("user", JSON.stringify(updatedUser));
      recordParentProfileUpdate({
        user: updatedUser,
        name: updatedUser.name || trimmedName,
        phone: updatedUser.phone || trimmedPhone,
        persistedOnServer: true,
      });
      onUserUpdated?.(updatedUser);
      setChangePassword(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice("Profil akun berhasil diperbarui dan tersinkron ke Admin Dashboard.");
    } catch (err) {
      if (err.response?.status === 404) {
        if (changePassword) {
          setError(
            "Endpoint pembaruan profil (PUT /api/auth/me) belum tersedia di server sehingga password belum dapat diubah.",
          );
        } else {
          const localUpdated = {
            ...(user || {}),
            name: trimmedName,
            phone: trimmedPhone || null,
          };
          localStorage.setItem("user", JSON.stringify(localUpdated));
          recordParentProfileUpdate({
            user: localUpdated,
            name: trimmedName,
            phone: trimmedPhone,
            persistedOnServer: false,
          });
          onUserUpdated?.(localUpdated);
          setNotice(
            "Endpoint PUT /api/auth/me belum tersedia di server. Perubahan nama & kontak wali tetap tersinkron sementara ke Dashboard Admin di browser ini.",
          );
        }
      } else {
        setError(
          getFriendlyApiError(
            err,
            "Gagal menyimpan perubahan profil. Silakan coba lagi.",
          ),
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B1438]/45 backdrop-blur-[2px] p-4"
      role="presentation"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="w-full max-w-md rounded-2xl bg-white border border-[#EEF0F7] p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => {
            if (!saving) onClose();
          }}
          disabled={saving}
          aria-label="Tutup modal profil"
          className="absolute top-3 right-3 w-8 h-8 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center transition-colors disabled:opacity-40"
        >
          <X size={16} />
        </button>

        <span className="inline-block rounded-full bg-[#F3EEFA] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#524480]">
          {ROLE_LABELS[role] || "Profil Akun"}
        </span>
        <h2
          id="profile-modal-title"
          className="mt-2 font-display text-lg font-bold text-[#2D2258]"
        >
          Profil Saya
        </h2>
        <p className="mt-1 text-xs text-[#6E6888]">
          Data nama dan nomor WhatsApp digunakan sebagai kontak wali pada proses verifikasi &amp; jadwal terapi.
        </p>

        {loading ? (
          <div className="mt-5 space-y-3">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div className="rounded-xl border border-[#ECE7F6] bg-[#FAF8FE] px-3.5 py-2.5 flex items-center gap-2.5">
              <Mail size={15} className="text-[#524480] shrink-0" />
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#78718E]">
                  Email Akun
                </span>
                <span className="block text-xs font-semibold text-[#2A2345] truncate">
                  {email || "-"}
                </span>
              </div>
            </div>

            <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
              <span className="inline-flex items-center gap-1.5">
                <UserRound size={13} className="text-[#524480]" />
                Nama Lengkap *
              </span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap orang tua / wali"
                className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2.5 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
              />
            </label>

            <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
              <span className="inline-flex items-center gap-1.5">
                <Phone size={13} className="text-[#0077B6]" />
                Nomor WhatsApp / Telepon
              </span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contoh: 0812xxxxxxxx"
                className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2.5 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
              />
            </label>

            <div className="border-t border-[#F2EEF9] pt-3">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#524480] cursor-pointer">
                <input
                  type="checkbox"
                  checked={changePassword}
                  onChange={(e) => {
                    setChangePassword(e.target.checked);
                    setError("");
                  }}
                />
                <KeyRound size={13} />
                <span>Ubah password akun</span>
              </label>

              {changePassword && (
                <div className="mt-3 space-y-2.5 rounded-xl border border-[#ECE7F6] bg-[#FAF8FE] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#524480]">
                      Keamanan Password
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPasswords((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#524480] hover:underline"
                    >
                      {showPasswords ? <EyeOff size={12} /> : <Eye size={12} />}
                      <span>{showPasswords ? "Sembunyikan" : "Tampilkan"}</span>
                    </button>
                  </div>

                  <input
                    type={showPasswords ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Password saat ini *"
                    className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                  />
                  <input
                    type={showPasswords ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Password baru (min. 6, huruf besar/kecil & angka) *"
                    className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                  />
                  <input
                    type={showPasswords ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Konfirmasi password baru *"
                    className="w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]"
                  />
                </div>
              )}
            </div>

            {error && (
              <p
                className="rounded-xl border border-[#FAD7D7] bg-[#FDF2F2] px-3 py-2 text-xs font-semibold text-[#B33939]"
                role="alert"
              >
                {error}
              </p>
            )}

            {notice && (
              <p className="flex items-start gap-2 rounded-xl border border-[#BCEAD0] bg-[#E9F9EF] px-3 py-2 text-xs font-semibold text-[#1E974B]">
                <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
                <span>{notice}</span>
              </p>
            )}

            <div className="pt-2 flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={onClose}
                className="rounded-full text-xs font-bold"
              >
                Tutup
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="rounded-full bg-[#524480] hover:bg-[#3E3263] text-white text-xs font-bold gap-1.5"
              >
                <Save size={13} />
                <span>{saving ? "Menyimpan..." : "Simpan Profil"}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
