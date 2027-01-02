"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Search,
  Send,
  X,
} from "lucide-react";
import {
  DUSUN_LIST,
  LAYANAN_CONFIG,
  PendaftaranRow,
  STATUS_CONFIG,
  StatusBerkas,
} from "@/types/pendaftaran";

export function formatWaNumber(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  let digits = rawPhone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  }
  if (digits.length < 10) return null;
  return digits;
}

const DEFAULT_BATAS_AKHIR = "10 Januari 2027";

const TEMPLATE_TAHAP_1 = `Assalamu'alaikum Wr. Wb.
Yth. Bapak/Ibu {NAMA} (ID Berkas: {ID}, Layanan: {LAYANAN}),

Kami dari Pemerintah Desa Batetangnga mengingatkan bahwa berkas surat tanah Anda saat ini masih berstatus *{STATUS}* dan belum selesai.

Mohon segera datang ke *Kantor Desa Batetangnga* untuk mengurus dan menyelesaikan berkas surat tanah Anda, karena *batas akhir penerimaan berkas untuk tahap pertama adalah sampai tanggal {BATAS_AKHIR}*.

Terima kasih atas perhatian dan kerja samanya.
Wassalamu'alaikum Wr. Wb.`;

const TEMPLATE_KELENGKAPAN = `Assalamu'alaikum Wr. Wb.
Yth. Bapak/Ibu {NAMA} (ID Berkas: {ID}, Layanan: {LAYANAN}),

Kami dari Pemerintah Desa Batetangnga menginformasikan bahwa berkas surat tanah Anda saat ini berstatus *{STATUS}*.
Catatan: {CATATAN}

Mohon segera datang ke *Kantor Desa Batetangnga* untuk melengkapi dan mengurus berkas Anda sebelum batas akhir penerimaan berkas tahap pertama pada tanggal *{BATAS_AKHIR}*.

Terima kasih.
Wassalamu'alaikum Wr. Wb.`;

function renderTemplate(
  tpl: string,
  row: PendaftaranRow,
  batasAkhir: string
): string {
  const lay = LAYANAN_CONFIG[row.layanan]?.label || row.layanan;
  const st = STATUS_CONFIG[row.status_berkas]?.label || row.status_berkas;
  const dusun = row.data_raw?.dusun || "-";
  const catatan = row.catatan_admin?.trim() || "Silakan konfirmasi di Kantor Desa";

  return tpl
    .replaceAll("{NAMA}", row.nama || "Pemohon")
    .replaceAll("{ID}", row.id)
    .replaceAll("{LAYANAN}", lay)
    .replaceAll("{STATUS}", st)
    .replaceAll("{DUSUN}", dusun)
    .replaceAll("{CATATAN}", catatan)
    .replaceAll("{BATAS_AKHIR}", batasAkhir || DEFAULT_BATAS_AKHIR);
}

/* ==================== 1. MODAL KIRIM PESAN TUNGGAL ==================== */
interface SinglePesanModalProps {
  row: PendaftaranRow | null;
  onClose: () => void;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
}

export function SinglePesanModal({
  row,
  onClose,
  onToast,
}: SinglePesanModalProps) {
  const [phone, setPhone] = useState("");
  const [batasAkhir, setBatasAkhir] = useState(DEFAULT_BATAS_AKHIR);
  const [templateType, setTemplateType] = useState<"tahap1" | "kelengkapan">(
    "tahap1"
  );
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!row) return;
    setPhone(row.hp || row.data_raw?.no_hp || "");
    setBatasAkhir(DEFAULT_BATAS_AKHIR);
    setTemplateType("tahap1");
    setMessage(renderTemplate(TEMPLATE_TAHAP_1, row, DEFAULT_BATAS_AKHIR));
    setCopied(false);
  }, [row]);

  if (!row) return null;

  const waNumber = formatWaNumber(phone);
  const stCfg = STATUS_CONFIG[row.status_berkas] || STATUS_CONFIG.PENDING;

  function applyTemplate(
    nextType: "tahap1" | "kelengkapan",
    nextBatas = batasAkhir
  ) {
    if (!row) return;
    setTemplateType(nextType);
    const tpl = nextType === "tahap1" ? TEMPLATE_TAHAP_1 : TEMPLATE_KELENGKAPAN;
    setMessage(renderTemplate(tpl, row, nextBatas));
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      onToast("Teks pesan berhasil disalin!", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast("Gagal menyalin teks pesan", "error");
    }
  }

  function handleSendWa() {
    if (!waNumber) {
      onToast("Nomor HP/WhatsApp belum valid (contoh: 081234567890)", "warning");
      return;
    }
    const url = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold">
                Kirim Pesan Pengingat Pemohon
              </h4>
              <p className="text-[11px] text-emerald-100">
                {row.nama} • {row.id}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 overflow-y-auto text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5">
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase">
                Status Berkas Saat Ini
              </div>
              <span
                className={`mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${stCfg.badgeClass}`}
              >
                {stCfg.emoji} {stCfg.label}
              </span>
            </div>
            {row.data_raw?.dusun && (
              <div className="text-right">
                <div className="text-[10px] font-bold text-slate-400 uppercase">
                  Dusun
                </div>
                <div className="font-bold text-slate-700 mt-0.5">
                  {row.data_raw.dusun}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Nomor HP / WhatsApp
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-bold bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none"
              />
              {!waNumber && (
                <p className="text-[10px] text-amber-600 mt-1 font-semibold">
                  Masukkan nomor HP valid agar bisa kirim langsung via WhatsApp.
                </p>
              )}
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                Batas Akhir Tahap Pertama
              </label>
              <input
                type="text"
                value={batasAkhir}
                onChange={(e) => {
                  const val = e.target.value;
                  setBatasAkhir(val);
                  applyTemplate(templateType, val);
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[10px] font-bold uppercase text-slate-500">
                Template Pesan
              </label>
              <div className="inline-flex gap-1">
                <button
                  type="button"
                  onClick={() => applyTemplate("tahap1")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
                    templateType === "tahap1"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Batas Akhir (10 Jan 2027)
                </button>
                <button
                  type="button"
                  onClick={() => applyTemplate("kelengkapan")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition ${
                    templateType === "kelengkapan"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Kelengkapan + Catatan
                </button>
              </div>
            </div>
            <textarea
              rows={9}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs leading-relaxed bg-slate-50 focus:bg-white focus:border-emerald-500 outline-none"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold transition"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Salin Teks
              </>
            )}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={handleSendWa}
              disabled={!waNumber}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm transition"
            >
              <Send className="w-3.5 h-3.5" />
              Kirim via WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== 2. MODAL PENGINGAT MASSAL (BERKAS BELUM SELESAI) ==================== */
interface BulkPesanModalProps {
  open: boolean;
  data: PendaftaranRow[];
  onClose: () => void;
  onToast: (msg: string, type?: "success" | "error" | "warning") => void;
}

const DEFAULT_UNFINISHED_STATUSES: StatusBerkas[] = [
  "PENDING",
  "DIPROSES",
  "SUDAH_DIUKUR",
];

export function BulkPesanModal({
  open,
  data,
  onClose,
  onToast,
}: BulkPesanModalProps) {
  const [selectedStatuses, setSelectedStatuses] = useState<StatusBerkas[]>(
    DEFAULT_UNFINISHED_STATUSES
  );
  const [dusunFilter, setDusunFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [batasAkhir, setBatasAkhir] = useState(DEFAULT_BATAS_AKHIR);
  const [template, setTemplate] = useState(TEMPLATE_TAHAP_1);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.filter((r) => {
      if (!selectedStatuses.includes(r.status_berkas)) return false;
      if (dusunFilter !== "all" && (r.data_raw?.dusun || "") !== dusunFilter) {
        return false;
      }
      if (q) {
        const hay = `${r.id} ${r.nama} ${r.hp || ""} ${r.data_raw?.dusun || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, selectedStatuses, dusunFilter, search]);

  if (!open) return null;

  function toggleStatus(st: StatusBerkas) {
    setSelectedStatuses((prev) =>
      prev.includes(st) ? prev.filter((s) => s !== st) : [...prev, st]
    );
  }

  function handleSendSingle(r: PendaftaranRow) {
    const wa = formatWaNumber(r.hp || r.data_raw?.no_hp);
    if (!wa) {
      onToast(`Nomor HP ${r.nama} (${r.id}) belum tersedia/tidak valid`, "warning");
      return;
    }
    const text = renderTemplate(template, r, batasAkhir);
    setSentIds((prev) => ({ ...prev, [r.id]: true }));
    window.open(
      `https://wa.me/${wa}?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  async function handleCopySingle(r: PendaftaranRow) {
    const text = renderTemplate(template, r, batasAkhir);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(r.id);
      onToast(`Pesan untuk ${r.nama} disalin!`, "success");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onToast("Gagal menyalin pesan", "error");
    }
  }

  const sentCount = filteredRows.filter((r) => sentIds[r.id]).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[92vh] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm sm:text-base font-extrabold">
                Kirim Pesan Pengingat Berkas Belum Selesai
              </h4>
              <p className="text-[11px] text-emerald-100">
                Ingatkan pemohon datang ke Kantor Desa sebelum batas akhir tahap pertama ({batasAkhir})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          {/* Pengaturan Template & Batas Akhir */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                  Batas Akhir Tahap Pertama
                </label>
                <input
                  type="text"
                  value={batasAkhir}
                  onChange={(e) => setBatasAkhir(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold bg-white focus:border-emerald-500 outline-none"
                />
              </div>
              <div className="md:col-span-2 flex items-end justify-between gap-2 flex-wrap">
                <div className="text-[11px] text-slate-500">
                  Placeholder tersedia:{" "}
                  <code className="bg-white px-1.5 py-0.5 rounded border text-[10px]">
                    {"{NAMA}"}
                  </code>{" "}
                  <code className="bg-white px-1.5 py-0.5 rounded border text-[10px]">
                    {"{ID}"}
                  </code>{" "}
                  <code className="bg-white px-1.5 py-0.5 rounded border text-[10px]">
                    {"{LAYANAN}"}
                  </code>{" "}
                  <code className="bg-white px-1.5 py-0.5 rounded border text-[10px]">
                    {"{STATUS}"}
                  </code>{" "}
                  <code className="bg-white px-1.5 py-0.5 rounded border text-[10px]">
                    {"{BATAS_AKHIR}"}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplate(TEMPLATE_TAHAP_1)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-bold text-slate-700"
                >
                  Reset Template Default
                </button>
              </div>
            </div>

            <textarea
              rows={5}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs leading-relaxed bg-white focus:border-emerald-500 outline-none"
            />
          </div>

          {/* Filter Daftar Pemohon */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-500 mr-1">
                Filter Status:
              </span>
              {(Object.keys(STATUS_CONFIG) as StatusBerkas[]).map((k) => {
                const active = selectedStatuses.includes(k);
                const cfg = STATUS_CONFIG[k];
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => toggleStatus(k)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                      active
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {cfg.emoji} {cfg.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-[200px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, ID, nomor HP, atau dusun..."
                  className="w-full bg-transparent text-xs outline-none"
                />
              </div>
              <select
                value={dusunFilter}
                onChange={(e) => setDusunFilter(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50 outline-none"
              >
                <option value="all">Semua Dusun</option>
                {DUSUN_LIST.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                {filteredRows.length} pemohon • {sentCount} sudah diklik
              </span>
            </div>
          </div>

          {/* Tabel Pemohon */}
          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-slate-200 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-3 w-10 text-center">No</th>
                  <th className="py-2.5 px-3">Pemohon & ID</th>
                  <th className="py-2.5 px-3">No. HP / WA</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Aksi Kirim Pesan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      Tidak ada pemohon yang cocok dengan filter status/dusun.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r, idx) => {
                    const stCfg =
                      STATUS_CONFIG[r.status_berkas] || STATUS_CONFIG.PENDING;
                    const wa = formatWaNumber(r.hp || r.data_raw?.no_hp);
                    const isSent = !!sentIds[r.id];
                    return (
                      <tr
                        key={r.id}
                        className={
                          isSent
                            ? "bg-emerald-50/50"
                            : "hover:bg-slate-50"
                        }
                      >
                        <td className="py-2.5 px-3 text-center font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">
                            {r.nama}
                          </div>
                          <div className="text-[10px] font-mono text-indigo-600 font-bold">
                            {r.id}
                            {r.data_raw?.dusun ? ` • ${r.data_raw.dusun}` : ""}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px]">
                          {wa ? (
                            <span className="text-emerald-700 font-bold">
                              {r.hp || r.data_raw?.no_hp}
                            </span>
                          ) : (
                            <span className="text-red-500 font-semibold">
                              Belum ada HP
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${stCfg.badgeClass}`}
                          >
                            {stCfg.emoji} {stCfg.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopySingle(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold"
                          >
                            {copiedId === r.id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            Salin
                          </button>
                          <button
                            type="button"
                            disabled={!wa}
                            onClick={() => handleSendSingle(r)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold transition disabled:opacity-40 ${
                              isSent
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white"
                            }`}
                          >
                            {isSent ? (
                              <>
                                <Check className="w-3 h-3" /> Diklik (Kirim Lagi)
                              </>
                            ) : (
                              <>
                                <ExternalLink className="w-3 h-3" /> Kirim WA
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
