import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  LockKeyhole,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getFriendlyApiError } from "../../../lib/apiError";
import { getAuthConfig, API_URL } from "../../../lib/backendApi";
import { JABATAN_OPTIONS } from "../lib/employeeStorage";

const INITIAL_ACCOUNT_FORM = {
  accountType: "",
  name: "",
  nip: "",
  jabatan: "Guru",
  education: "",
  email: "",
  phone: "",
  password: "",
  studentIds: [],
};

const inputClassName =
  "w-full rounded-xl border border-[#DCE8F5] bg-white px-3 py-2.5 text-xs font-semibold text-[#2D2258] outline-none focus:border-[#524480]";
const isValidPassword = (password) =>
  password.length >= 6 &&
  password.length <= 50 &&
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/.test(password);

export default function AccountManagementSection({ onRefreshEmployees }) {
  const [form, setForm] = useState(INITIAL_ACCOUNT_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createNotice, setCreateNotice] = useState("");
  const [unlinkedStudents, setUnlinkedStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState("");
  const [managedUsers, setManagedUsers] = useState([]);
  const [managedUsersLoading, setManagedUsersLoading] = useState(false);
  const [managedUsersError, setManagedUsersError] = useState("");
  const [managedUsersRefresh, setManagedUsersRefresh] = useState(0);
  const [resetPasswordPanelOpen, setResetPasswordPanelOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [confirmResetPassword, setConfirmResetPassword] = useState("");
  const [resettingPassword, setResettingPassword] = useState(false);
  const [resetPasswordError, setResetPasswordError] = useState("");
  const [resetPasswordNotice, setResetPasswordNotice] = useState("");
  const [currentAdminPassword, setCurrentAdminPassword] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [confirmAdminPassword, setConfirmAdminPassword] = useState("");
  const [updatingAdminPassword, setUpdatingAdminPassword] = useState(false);
  const [adminPasswordError, setAdminPasswordError] = useState("");
  const [adminPasswordNotice, setAdminPasswordNotice] = useState("");

  useEffect(() => {
    if (form.accountType !== "parent") return undefined;
    let cancelled = false;

    const fetchUnlinkedStudents = async () => {
      setStudentsLoading(true);
      setStudentsError("");
      try {
        const response = await axios.get(
          `${API_URL}/api/students/unlinked`,
          getAuthConfig(),
        );
        if (!Array.isArray(response.data?.data)) {
          throw new Error(
            "Respons daftar siswa yang belum tertaut tidak valid.",
          );
        }
        if (!cancelled) setUnlinkedStudents(response.data.data);
      } catch (requestError) {
        if (!cancelled) {
          setStudentsError(
            getFriendlyApiError(
              requestError,
              "Gagal memuat siswa yang belum tertaut.",
            ),
          );
        }
      } finally {
        if (!cancelled) setStudentsLoading(false);
      }
    };

    fetchUnlinkedStudents();
    return () => {
      cancelled = true;
    };
  }, [form.accountType]);

  useEffect(() => {
    if (!resetPasswordPanelOpen) return undefined;
    let cancelled = false;

    const fetchManagedUsers = async () => {
      setManagedUsersLoading(true);
      setManagedUsersError("");
      try {
        const response = await axios.get(
          `${API_URL}/api/auth/users`,
          getAuthConfig(),
        );
        const users = response.data?.data?.users;
        if (!Array.isArray(users)) {
          throw new Error("Respons daftar akun tidak valid.");
        }
        if (!cancelled) {
          setManagedUsers(users);
          setSelectedUserId((current) =>
            users.some((user) => user.id === current)
              ? current
              : users[0]?.id || "",
          );
        }
      } catch (requestError) {
        if (!cancelled) {
          setManagedUsersError(
            getFriendlyApiError(requestError, "Gagal memuat daftar akun."),
          );
        }
      } finally {
        if (!cancelled) setManagedUsersLoading(false);
      }
    };

    fetchManagedUsers();
    return () => {
      cancelled = true;
    };
  }, [managedUsersRefresh, resetPasswordPanelOpen]);

  const updateForm = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const handleChangeAdminPassword = async (event) => {
    event.preventDefault();
    setAdminPasswordError("");
    setAdminPasswordNotice("");

    if (!isValidPassword(newAdminPassword)) {
      setAdminPasswordError(
        "Password baru harus 6–50 karakter serta mengandung huruf besar, huruf kecil, dan angka.",
      );
      return;
    }
    if (newAdminPassword !== confirmAdminPassword) {
      setAdminPasswordError("Konfirmasi password baru tidak cocok.");
      return;
    }

    setUpdatingAdminPassword(true);
    try {
      await axios.put(
        `${API_URL}/api/auth/me`,
        {
          current_password: currentAdminPassword,
          new_password: newAdminPassword,
        },
        getAuthConfig(),
      );
      setCurrentAdminPassword("");
      setNewAdminPassword("");
      setConfirmAdminPassword("");
      setAdminPasswordNotice("Password Admin berhasil diperbarui.");
    } catch (requestError) {
      setAdminPasswordError(
        getFriendlyApiError(requestError, "Gagal mengubah password Admin."),
      );
    } finally {
      setUpdatingAdminPassword(false);
    }
  };

  const handleResetAccountPassword = async (event) => {
    event.preventDefault();
    setResetPasswordError("");
    setResetPasswordNotice("");

    if (!selectedUserId) {
      setResetPasswordError("Pilih akun yang akan direset password-nya.");
      return;
    }
    if (!isValidPassword(resetPassword)) {
      setResetPasswordError(
        "Password baru harus 6–50 karakter serta mengandung huruf besar, huruf kecil, dan angka.",
      );
      return;
    }
    if (resetPassword !== confirmResetPassword) {
      setResetPasswordError("Konfirmasi password baru tidak cocok.");
      return;
    }

    setResettingPassword(true);
    try {
      const response = await axios.patch(
        `${API_URL}/api/auth/users/${selectedUserId}/password`,
        { new_password: resetPassword },
        getAuthConfig(),
      );
      const userName = response.data?.data?.user?.name;
      setResetPassword("");
      setConfirmResetPassword("");
      setResetPasswordNotice(
        `Password ${userName || "akun yang dipilih"} berhasil direset.`,
      );
    } catch (requestError) {
      setResetPasswordError(
        getFriendlyApiError(requestError, "Gagal mereset password akun."),
      );
    } finally {
      setResettingPassword(false);
    }
  };

  const handleCreateAccount = async (event) => {
    event.preventDefault();
    setCreateError("");

    if (!["employee", "parent"].includes(form.accountType)) {
      setCreateError("Jenis akun tidak valid.");
      return;
    }

    const trimmedName = form.name.trim();
    if (trimmedName.length < 3 || trimmedName.length > 150) {
      setCreateError("Nama minimal 3 karakter (maksimal 150 karakter).");
      return;
    }
    if (form.accountType === "employee" && form.nip.trim().length > 50) {
      setCreateError("NIP maksimal 50 karakter.");
      return;
    }
    if (
      form.accountType === "employee" &&
      !JABATAN_OPTIONS.includes(form.jabatan)
    ) {
      setCreateError("Jabatan karyawan tidak valid.");
      return;
    }
    if (form.phone.trim() && !/^[0-9+() -]{9,20}$/.test(form.phone.trim())) {
      setCreateError("Format nomor telepon tidak valid.");
      return;
    }
    if (form.accountType === "parent" && !isValidPassword(form.password)) {
      setCreateError(
        "Password wajib 6–50 karakter serta mengandung huruf besar, huruf kecil, dan angka.",
      );
      return;
    }

    const token =
      localStorage.getItem("token") || localStorage.getItem("parent_token");
    if (!token) {
      setCreateError("Sesi admin tidak ditemukan. Silakan login kembali.");
      return;
    }

    setCreating(true);
    try {
      let successMessage;

      if (form.accountType === "employee") {
        const response = await axios.post(
          `${API_URL}/api/auth/staff`,
          {
            name: trimmedName,
            email: form.email.trim() || null,
            phone: form.phone.trim() || null,
            nip: form.nip.trim() || null,
            jabatan: form.jabatan,
            education: form.education.trim() || null,
          },
          getAuthConfig(token),
        );
        const employeeName = response.data?.data?.employee?.name || trimmedName;
        await onRefreshEmployees?.();
        successMessage = `Data karyawan ${employeeName} berhasil disimpan.`;
      } else {
        const account = {
          name: trimmedName,
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim() || null,
        };
        const response = await axios.post(
          `${API_URL}/api/auth/parents`,
          { ...account, student_ids: form.studentIds },
          getAuthConfig(token),
        );
        const linkedCount = response.data?.data?.students?.length || 0;
        successMessage = linkedCount
          ? `Akun orang tua ${trimmedName} berhasil dibuat dan ditautkan ke ${linkedCount} siswa.`
          : `Akun orang tua ${trimmedName} berhasil dibuat. Orang Tua dapat mendaftarkan siswa setelah login.`;
      }

      setForm(INITIAL_ACCOUNT_FORM);
      setShowPassword(false);
      setCreateNotice(successMessage);
    } catch (error) {
      setCreateError(
        getFriendlyApiError(error, "Gagal membuat akun pengguna."),
      );
    } finally {
      setCreating(false);
    }
  };

  const handleChooseAccountType = (accountType) => {
    setCreateError("");
    setCreateNotice("");
    setForm((current) => ({ ...current, accountType }));
  };

  const handleBackToAccountTypes = () => {
    setForm(INITIAL_ACCOUNT_FORM);
    setCreateError("");
    setShowPassword(false);
  };

  return (
    <section className="space-y-5">
      <header className="rounded-2xl border border-[#EEF0F7] bg-white p-5 shadow-[0_6px_20px_rgba(45,34,88,0.04)] sm:p-6">
        <h1 className="font-display text-xl font-bold text-[#2D2258] sm:text-2xl">
          Manajemen Data Karyawan & Akun
        </h1>
        <p className="mt-1 text-xs text-[#7B7696] sm:text-sm">
          Tambahkan data karyawan atau buat akun orang tua.
        </p>
      </header>

      {createNotice && (
        <div
          className="flex items-center gap-2 rounded-xl border border-[#BCEAD0] bg-[#E9F9EF] px-4 py-3 text-xs font-semibold text-[#1E974B]"
          role="status">
          <CheckCircle2 size={15} className="shrink-0" />
          {createNotice}
        </div>
      )}

      {!form.accountType ? (
        <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => handleChooseAccountType("employee")}
            className="rounded-2xl border border-[#DCE8F5] bg-white p-5 text-left shadow-[0_6px_20px_rgba(45,34,88,0.04)] transition-colors hover:border-[#524480] hover:bg-[#F8FBFF] sm:p-6">
            <Briefcase size={20} className="text-[#524480]" />
            <span className="mt-3 block font-display text-base font-bold text-[#2D2258]">
              Tambah Data Karyawan
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-[#6E6888]">
              Tambahkan profil karyawan dan terapis beserta jabatan, NIP, dan
              jadwal layanannya.
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleChooseAccountType("parent")}
            className="rounded-2xl border border-[#DCE8F5] bg-white p-5 text-left shadow-[0_6px_20px_rgba(45,34,88,0.04)] transition-colors hover:border-[#524480] hover:bg-[#F8FBFF] sm:p-6">
            <UserPlus size={20} className="text-[#524480]" />
            <span className="mt-3 block font-display text-base font-bold text-[#2D2258]">
              Buat Akun Orang Tua
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-[#6E6888]">
              Buat akun orang tua dan, bila diperlukan, tautkan ke siswa yang
              belum memiliki akun Orang Tua.
            </span>
          </button>
        </div>
      ) : (
        <section className="rounded-2xl border border-[#EEF0F7] bg-white p-5 shadow-[0_6px_20px_rgba(45,34,88,0.04)] sm:p-6">
          <button
            type="button"
            onClick={handleBackToAccountTypes}
            disabled={creating}
            className="text-xs font-semibold text-[#524480] hover:underline disabled:opacity-50">
            Pilih jenis akun lain
          </button>
          <h2 className="mt-2 font-display text-lg font-bold text-[#2D2258]">
            {form.accountType === "employee"
              ? "Pendaftaran Data Karyawan"
              : "Pembuatan Akun Orang Tua"}
          </h2>
          <p className="mt-1 text-xs text-[#6E6888]">
            {form.accountType === "employee"
              ? "Profil dan jabatan karyawan akan disimpan ke sistem penugasan."
              : "Tautan siswa bersifat opsional; Orang Tua dapat mendaftarkan siswa setelah login."}
          </p>

          <form
            onSubmit={handleCreateAccount}
            className="mt-5 grid gap-4 lg:grid-cols-2">
            {form.accountType === "employee" && (
              <>
                <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                  <span>Jabatan Karyawan *</span>
                  <select
                    required
                    value={form.jabatan}
                    onChange={updateForm("jabatan")}
                    className={inputClassName}>
                    {JABATAN_OPTIONS.map((jabatan) => (
                      <option key={jabatan} value={jabatan}>
                        {jabatan}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                  <span>NIP</span>
                  <input
                    maxLength={50}
                    value={form.nip}
                    onChange={updateForm("nip")}
                    className={inputClassName}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                  <span>Pendidikan Terakhir</span>
                  <input
                    maxLength={100}
                    value={form.education}
                    onChange={updateForm("education")}
                    className={inputClassName}
                  />
                </label>
              </>
            )}

            {form.accountType === "parent" && (
              <fieldset className="grid gap-2 text-xs lg:col-span-2">
                <legend className="font-bold text-[#2D2258]">
                  Tautkan ke siswa (opsional)
                </legend>
                <p className="text-[11px] text-[#7B7696]">
                  Pilih siswa yang belum memiliki akun Orang Tua. Jika tidak
                  dipilih, Orang Tua dapat mendaftarkan siswa setelah login.
                </p>
                {studentsLoading ? (
                  <p className="text-[#7B7696]" role="status">
                    Memuat daftar siswa...
                  </p>
                ) : studentsError ? (
                  <p className="text-red-600" role="alert">
                    {studentsError}
                  </p>
                ) : unlinkedStudents.length === 0 ? (
                  <p className="text-[#7B7696]">
                    Tidak ada siswa yang belum tertaut.
                  </p>
                ) : (
                  <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-[#DCE8F5] p-2">
                    {unlinkedStudents.map((student) => (
                      <label
                        key={student.id}
                        className="flex items-center gap-2 rounded-lg px-2 py-1.5 font-medium text-[#514B6C] hover:bg-[#F7F5FB]">
                        <input
                          type="checkbox"
                          checked={form.studentIds.includes(student.id)}
                          onChange={(event) =>
                            setForm((current) => ({
                              ...current,
                              studentIds: event.target.checked
                                ? [...current.studentIds, student.id]
                                : current.studentIds.filter(
                                    (id) => id !== student.id,
                                  ),
                            }))
                          }
                        />
                        <span>
                          {student.full_name} · {student.id}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>
            )}

            <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
              <span>Nama Lengkap *</span>
              <input
                required
                minLength={3}
                maxLength={150}
                value={form.name}
                onChange={updateForm("name")}
                placeholder="Nama lengkap"
                className={inputClassName}
              />
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
              <span>
                Email {form.accountType === "parent" ? "*" : "(opsional)"}
              </span>
              <input
                required={form.accountType === "parent"}
                type="email"
                maxLength={150}
                value={form.email}
                onChange={updateForm("email")}
                placeholder="nama@email.com"
                className={inputClassName}
              />
            </label>
            <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
              <span>Nomor WhatsApp / Telepon</span>
              <input
                type="tel"
                maxLength={20}
                value={form.phone}
                onChange={updateForm("phone")}
                placeholder="0812xxxxxxxx"
                className={inputClassName}
              />
            </label>
            {form.accountType === "parent" && (
              <label className="grid gap-1.5 text-xs font-bold text-[#2D2258] lg:col-span-2">
                <span>Password Awal *</span>
                <div className="flex items-center rounded-xl border border-[#DCE8F5] bg-white px-3 focus-within:border-[#524480]">
                  <input
                    required
                    type={showPassword ? "text" : "password"}
                    minLength={6}
                    maxLength={50}
                    value={form.password}
                    onChange={updateForm("password")}
                    placeholder="Min. 6 karakter (huruf besar, kecil & angka)"
                    className="w-full bg-transparent py-2.5 text-xs font-semibold text-[#2D2258] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={
                      showPassword ? "Sembunyikan password" : "Lihat password"
                    }
                    className="p-1 text-slate-400 hover:text-[#524480]">
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>
            )}

            {createError && (
              <p
                className="rounded-xl border border-[#FAD7D7] bg-[#FDF2F2] px-3 py-2 text-xs font-semibold text-[#B33939] lg:col-span-2"
                role="alert">
                {createError}
              </p>
            )}

            <div className="flex justify-end gap-2.5 lg:col-span-2">
              <Button
                type="button"
                variant="outline"
                disabled={creating}
                onClick={handleBackToAccountTypes}
                className="rounded-full text-xs font-bold">
                Batal
              </Button>
              <Button
                type="submit"
                disabled={creating}
                className="rounded-full bg-[#22B559] text-xs font-bold text-white shadow-sm hover:bg-[#1C9E4C]">
                <UserPlus size={14} className="mr-1.5" />
                {creating
                  ? "Menyimpan..."
                  : form.accountType === "employee"
                    ? "Simpan Data Karyawan"
                    : "Buat Akun Orang Tua"}
              </Button>
            </div>
          </form>
        </section>
      )}

      <div className="space-y-3">
        <details className="group rounded-2xl border border-[#EEF0F7] bg-white shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 sm:p-6 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <LockKeyhole size={18} className="shrink-0 text-[#524480]" />
              <span>
                <span className="block font-display text-base font-bold text-[#2D2258]">
                  Ganti Password Admin
                </span>
                <span className="mt-1 block text-xs font-normal text-[#6E6888]">
                  Mengubah password akun Admin yang sedang digunakan.
                </span>
              </span>
            </span>
            <ChevronDown
              size={18}
              className="shrink-0 text-[#524480] transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="border-t border-[#EEF0F7] p-5 sm:p-6">
            <p className="mb-4 text-xs leading-relaxed text-[#6E6888]">
              Masukkan password saat ini untuk mengubah password akun Admin.
            </p>
            <form onSubmit={handleChangeAdminPassword} className="grid gap-3">
              <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                <span>Password Saat Ini</span>
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  value={currentAdminPassword}
                  onChange={(event) =>
                    setCurrentAdminPassword(event.target.value)
                  }
                  className={inputClassName}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                  <span>Password Baru</span>
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={50}
                    value={newAdminPassword}
                    onChange={(event) =>
                      setNewAdminPassword(event.target.value)
                    }
                    className={inputClassName}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                  <span>Konfirmasi Password Baru</span>
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={50}
                    value={confirmAdminPassword}
                    onChange={(event) =>
                      setConfirmAdminPassword(event.target.value)
                    }
                    className={inputClassName}
                  />
                </label>
              </div>
              <p className="text-[11px] text-[#7B7696]">
                6–50 karakter, mengandung huruf besar, huruf kecil, dan angka.
              </p>
              {adminPasswordError && (
                <p className="text-xs font-semibold text-red-600" role="alert">
                  {adminPasswordError}
                </p>
              )}
              {adminPasswordNotice && (
                <p
                  className="text-xs font-semibold text-[#1E974B]"
                  role="status">
                  {adminPasswordNotice}
                </p>
              )}
              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={updatingAdminPassword}
                  className="rounded-full bg-[#22B559] text-xs font-bold text-white hover:bg-[#1C9E4C]">
                  {updatingAdminPassword ? "Menyimpan..." : "Ganti Password"}
                </Button>
              </div>
            </form>
          </div>
        </details>

        <details
          onToggle={(event) =>
            setResetPasswordPanelOpen(event.currentTarget.open)
          }
          className="group rounded-2xl border border-[#EEF0F7] bg-white shadow-[0_6px_20px_rgba(45,34,88,0.04)]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 sm:p-6 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <LockKeyhole size={18} className="shrink-0 text-[#524480]" />
              <span>
                <span className="block font-display text-base font-bold text-[#2D2258]">
                  Reset Password Akun
                </span>
                <span className="mt-1 block text-xs font-normal text-[#6E6888]">
                  Mengatur ulang password akun Karyawan atau Orang Tua.
                </span>
              </span>
            </span>
            <ChevronDown
              size={18}
              className="shrink-0 text-[#524480] transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="border-t border-[#EEF0F7] p-5 sm:p-6">
            <p className="mb-4 text-xs leading-relaxed text-[#6E6888]">
              Akun Admin lain tidak dapat direset dari fitur ini.
            </p>
            <form onSubmit={handleResetAccountPassword} className="grid gap-3">
              <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                <span>Pilih Akun</span>
                <select
                  required
                  disabled={managedUsersLoading || managedUsers.length === 0}
                  value={selectedUserId}
                  onChange={(event) => setSelectedUserId(event.target.value)}
                  className={inputClassName}>
                  <option value="">
                    {managedUsersLoading
                      ? "Memuat akun..."
                      : "Pilih akun Karyawan atau Orang Tua"}
                  </option>
                  {managedUsers.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name} — {user.email} (
                      {user.role === "parent" ? "Orang Tua" : "Karyawan"}
                      {user.is_active === false ? ", nonaktif" : ""})
                    </option>
                  ))}
                </select>
              </label>
              {managedUsersError && (
                <div className="flex items-center justify-between gap-3 text-xs text-red-600">
                  <p role="alert">{managedUsersError}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setManagedUsersRefresh((current) => current + 1)
                    }
                    className="shrink-0 font-bold text-[#524480] hover:underline">
                    Coba lagi
                  </button>
                </div>
              )}
              {!managedUsersLoading &&
                !managedUsersError &&
                managedUsers.length === 0 && (
                  <p className="text-xs text-[#7B7696]">
                    Belum ada akun Karyawan atau Orang Tua untuk direset.
                  </p>
                )}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                  <span>Password Baru</span>
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={50}
                    value={resetPassword}
                    onChange={(event) => setResetPassword(event.target.value)}
                    className={inputClassName}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-bold text-[#2D2258]">
                  <span>Konfirmasi Password Baru</span>
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    maxLength={50}
                    value={confirmResetPassword}
                    onChange={(event) =>
                      setConfirmResetPassword(event.target.value)
                    }
                    className={inputClassName}
                  />
                </label>
              </div>
              <p className="text-[11px] text-[#7B7696]">
                6–50 karakter, mengandung huruf besar, huruf kecil, dan angka.
              </p>
              {resetPasswordError && (
                <p className="text-xs font-semibold text-red-600" role="alert">
                  {resetPasswordError}
                </p>
              )}
              {resetPasswordNotice && (
                <p
                  className="text-xs font-semibold text-[#1E974B]"
                  role="status">
                  {resetPasswordNotice}
                </p>
              )}
              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={
                    resettingPassword ||
                    managedUsersLoading ||
                    managedUsers.length === 0
                  }
                  className="rounded-full bg-[#22B559] text-xs font-bold text-white hover:bg-[#1C9E4C]">
                  {resettingPassword ? "Mereset..." : "Reset Password"}
                </Button>
              </div>
            </form>
          </div>
        </details>
      </div>
    </section>
  );
}
