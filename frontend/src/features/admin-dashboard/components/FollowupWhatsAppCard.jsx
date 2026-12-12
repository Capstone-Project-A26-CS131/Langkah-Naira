import React, { useState } from "react";
import { MessageSquareText, Copy, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchAiFollowupMessage } from "../lib/followupHelper";

export default function FollowupWhatsAppCard({ student }) {
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!student) return;
    setLoading(true);
    setCopied(false);

    // Cek field mana yang kosong/belum lengkap
    const missing = [];
    if (!student.child_name && !student.full_name) missing.push("child_name");
    if (!student.birth_date) missing.push("birth_date");
    if (!student.birth_place) missing.push("birth_place");
    if (!student.diagnosis && !student.special_needs_diagnosis) missing.push("special_needs_diagnosis");
    if (!student.living_with) missing.push("living_with");
    if (!student.parent_phone) missing.push("parent_phone");

    const text = await fetchAiFollowupMessage(missing);
    setMessage(text);
    setLoading(false);
  };

  const handleCopy = () => {
    if (!message) return;
    navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-[#EEF0F7] shadow-[0_6px_20px_rgba(45,34,88,0.04)] space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#E0F2FE] text-[#0077B6] flex items-center justify-center shrink-0">
            <MessageSquareText size={18} />
          </div>
          <div>
            <h3 className="font-display text-sm font-bold text-[#2D2258]">
              Draf WhatsApp Pelengkap Data
            </h3>
            <p className="text-[11px] text-[#7B7696]">
              Buat pesan otomatis untuk meminta data siswa yang belum lengkap.
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleGenerate}
          disabled={loading}
          className="rounded-full bg-[#5B4B9A] hover:bg-[#493B80] text-white text-xs font-bold gap-1.5 h-8 px-4 shadow-sm"
        >
          <Sparkles size={13} />
          <span>{loading ? "Menyusun..." : "Buat Pesan AI"}</span>
        </Button>
      </div>

      {message && (
        <div className="rounded-xl border border-[#DCE8F5] bg-[#F5FAFF] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0077B6]">
              Hasil Draf Pesan WhatsApp
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopy}
              className="h-7 rounded-full border-[#BAE6FD] px-3 text-[11px] font-bold text-[#0077B6] hover:bg-[#E0F2FE] gap-1.5"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? "Tersalin!" : "Salin Pesan"}</span>
            </Button>
          </div>
          <p className="text-xs italic text-[#2D2258] leading-relaxed bg-white p-3 rounded-lg border border-[#E0F2FE]">
            "{message}"
          </p>
        </div>
      )}
    </div>
  );
}
