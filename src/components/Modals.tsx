"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Compass,
  FileText,
  Loader2,
  MapPin,
  Pencil,
  Save,
  ShieldCheck,
  UploadCloud,
  User,
  Users,
  X,
} from "lucide-react";
import {
  DUSUN_LIST,
  DataRaw,
  JENIS_TANAH_LIST,
  LAYANAN_CONFIG,
  PendaftaranRow,
  STATUS_CONFIG,
  StatusBerkas,
  UploadRow,
} from "@/types/pendaftaran";
import {
  deleteUploadedFile,
  getDetailData,
  getFilesByRegId,
  updateAllData,
  updateStatus,
  uploadMultipleFiles,
} from "@/lib/api";
import {
  formatBatas,
  formatRupiahInput,
  formatTanggalIndo,
  formatTanggalLengkap,
  formatTanggalSurat,
  getPihakKedua,
  getPihakPertama,
  hitungUmur,
  terbilang,
} from "@/lib/utils";
import { generateSuratHtml } from "@/lib/suratTemplate";
import { escapeHtml, printHtmlDocument } from "@/lib/printHelper";

/* ===================== 1. MODAL UPDATE STATUS ===================== */
export function StatusModal({
  row,
  onClose,
  onSaved,
  onError,
}: {
  row: PendaftaranRow | null;
  onClose: () => void;
  onSaved: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [status, setStatus] = useState<StatusBerkas>("PENDING");
  const [catatan, setCatatan] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (row) {
      setStatus(row.status_berkas);
      setCatatan(row.catatan_admin || "");
    }
  }, [row]);

  if (!row) return null;

  async function handleSave() {
    if (!row) return;
    setSaving(true);
    try {
      await updateStatus(row.id, status, catatan);
      onSaved(`Status ${row.id} diperbarui ke ${status}`);
      onClose();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Gagal update status");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl relative">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-100 hover:bg-red-100 text-slate-600 text-sm"
        >
          ✕
        </button>
        <h4 className="text-base font-extrabold text-slate-800 mb-1">
          📝 Update Status Berkas
        </h4>
        <p className="text-xs font-mono font-bold text-indigo-600 mb-4">
          {row.id} • {row.nama}
        </p>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-500 uppercase text-[10px] mb-1">
              Status Berkas
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusBerkas)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            >
              {(Object.keys(STATUS_CONFIG) as StatusBerkas[]).map((k) => (
                <option key={k} value={k}>
                  {STATUS_CONFIG[k].emoji} {STATUS_CONFIG[k].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-500 uppercase text-[10px] mb-1">
              Catatan Admin
            </label>
            <textarea
              rows={3}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: 1. Surat Asli Belum Dikumpul..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-5">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
          >
            Batal
          </button>
          <button
            disabled={saving}
            onClick={handleSave}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
          >
            {saving ? "Menyimpan..." : "💾 Simpan"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===================== 2. MODAL EDIT DATA LENGKAP ===================== */
const editInputCls =
  "w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50/80 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none transition";

const editInputWhiteCls =
  "w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 outline-none transition";

const editLabelCls =
  "block font-bold text-slate-500 text-[10px] uppercase tracking-wider mb-1";

const editSectionCls =
  "bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-3";

export function EditModal({
  editId,
  initialRow,
  onClose,
  onSaved,
  onError,
}: {
  editId: string | null;
  initialRow?: PendaftaranRow | null;
  onClose: () => void;
  onSaved: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [row, setRow] = useState<PendaftaranRow | null>(null);
  const [raw, setRaw] = useState<DataRaw>({});
  const [nama, setNama] = useState("");
  const [hp, setHp] = useState("");
  const [status, setStatus] = useState<StatusBerkas>("PENDING");
  const [catatan, setCatatan] = useState("");
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editId) {
      setRow(null);
      return;
    }

    const applyRow = (res: PendaftaranRow) => {
      setRow(res);
      setRaw(res.data_raw || {});
      setNama(res.data_raw?.nama_lengkap || res.nama || "");
      setHp(res.data_raw?.no_hp || res.hp || "");
      setStatus(res.status_berkas);
      setCatatan(res.catatan_admin || "");
      setNewFiles([]);
    };

    if (initialRow && initialRow.id === editId) {
      applyRow(initialRow);
      setLoading(false);
      return;
    }

    setLoading(true);
    getDetailData(editId)
      .then((res) => {
        if (res) applyRow(res);
      })
      .finally(() => setLoading(false));
  }, [editId, initialRow]);

  if (!editId) return null;

  function setRawField(key: string, val: string) {
    setRaw((p) => ({ ...p, [key]: val }));
  }

  async function handleSave() {
    if (!row) return;
    if (!nama.trim()) {
      onError("Nama pemohon wajib diisi!");
      return;
    }
    setSaving(true);
    try {
      const updatedRaw: DataRaw = {
        ...raw,
        nama_lengkap: nama.trim(),
        no_hp: hp.trim(),
      };
      await updateAllData(row.id, {
        nama: nama.trim(),
        hp: hp.trim(),
        status,
        catatan,
        rawData: updatedRaw,
      });

      if (newFiles.length > 0) {
        await uploadMultipleFiles(
          newFiles.map((f) => ({ file: f, jenisUpload: "DOKUMEN EDIT" })),
          row.id
        );
      }

      onSaved(`Data ${row.id} berhasil diperbarui!`);
      onClose();
    } catch (e) {
      onError(e instanceof Error ? e.message : "Gagal menyimpan edit");
    } finally {
      setSaving(false);
    }
  }

  const layananBadge = row ? LAYANAN_CONFIG[row.layanan] : null;
  const statusBadge = STATUS_CONFIG[status];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-slate-50 rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header Modal */}
        <div className="bg-white px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <Pencil className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-sm sm:text-base font-extrabold text-slate-800 truncate">
                Edit Data Pendaftaran
              </h4>
              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 font-mono font-bold text-[11px]">
                  {editId}
                </span>
                {layananBadge && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${layananBadge.badgeClass}`}
                  >
                    {layananBadge.emoji} {layananBadge.label}
                  </span>
                )}
                {statusBadge && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${statusBadge.badgeClass}`}
                  >
                    {statusBadge.emoji} {statusBadge.label}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup modal"
            className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 flex items-center justify-center transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {loading || !row ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
            <span>Memuat data pendaftaran...</span>
          </div>
        ) : (
          <div className="overflow-y-auto flex-1 p-4 sm:p-5 space-y-4 text-xs">
            {/* Nomor Surat */}
            <div className="bg-gradient-to-r from-violet-50 to-indigo-50/70 border border-violet-200 rounded-2xl p-4 shadow-xs">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <label className="font-bold text-violet-800 text-[11px] uppercase tracking-wider">
                  Nomor Surat Tercetak
                </label>
              </div>
              <input
                value={raw._nomorSuratTercetak || ""}
                onChange={(e) => setRawField("_nomorSuratTercetak", e.target.value)}
                placeholder="Contoh: 145-001/Des.Bat/560/VII/2026"
                className="w-full px-3.5 py-2.5 border border-violet-300 rounded-xl font-mono font-semibold text-xs bg-white text-slate-800 placeholder:text-slate-400 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/15 outline-none transition"
              />
            </div>

            {/* Data Pemohon */}
            <div className={editSectionCls}>
              <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-extrabold text-slate-800">
                    Data Pemohon
                  </h5>
                  <p className="text-[10px] text-slate-400">
                    Identitas utama pemohon layanan sertifikat
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={editLabelCls}>Nama Pemohon *</label>
                  <input
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama lengkap pemohon"
                    className={editInputCls}
                  />
                </div>
                <div>
                  <label className={editLabelCls}>NIK</label>
                  <input
                    value={raw.nik || ""}
                    onChange={(e) => setRawField("nik", e.target.value)}
                    placeholder="16 digit NIK"
                    className={`${editInputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className={editLabelCls}>No. HP / WhatsApp</label>
                  <input
                    value={hp}
                    onChange={(e) => setHp(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className={editInputCls}
                  />
                </div>
                <div>
                  <label className={editLabelCls}>Alamat Pemohon</label>
                  <input
                    value={raw.alamat || ""}
                    onChange={(e) => setRawField("alamat", e.target.value)}
                    placeholder="Alamat domisili pemohon"
                    className={editInputCls}
                  />
                </div>
              </div>
            </div>

            {/* Pihak Spesifik Layanan */}
            {row.layanan === "HIBAH" && (
              <div className="space-y-3">
                <div className="bg-rose-50/40 rounded-2xl border border-rose-200/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 pb-2 border-b border-rose-200/60">
                    <span className="w-6 h-6 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold flex items-center justify-center">
                      A
                    </span>
                    <span className="font-extrabold text-rose-800 text-xs">
                      Pemberi Hibah (Pihak Pertama)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={editLabelCls}>Nama Pemberi</label>
                      <input
                        value={raw.pemberi_nama || ""}
                        onChange={(e) => setRawField("pemberi_nama", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Tempat Lahir</label>
                      <input
                        value={raw.pemberi_tempat_lahir || ""}
                        onChange={(e) => setRawField("pemberi_tempat_lahir", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Tanggal Lahir</label>
                      <input
                        type="date"
                        value={raw.pemberi_tanggal_lahir || ""}
                        onChange={(e) => setRawField("pemberi_tanggal_lahir", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Pekerjaan</label>
                      <input
                        value={raw.pemberi_pekerjaan || ""}
                        onChange={(e) => setRawField("pemberi_pekerjaan", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={editLabelCls}>Alamat Pemberi</label>
                    <input
                      value={raw.pemberi_alamat || ""}
                      onChange={(e) => setRawField("pemberi_alamat", e.target.value)}
                      className={editInputWhiteCls}
                    />
                  </div>
                </div>

                <div className="bg-sky-50/40 rounded-2xl border border-sky-200/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 pb-2 border-b border-sky-200/60">
                    <span className="w-6 h-6 rounded-lg bg-sky-600 text-white text-[11px] font-extrabold flex items-center justify-center">
                      B
                    </span>
                    <span className="font-extrabold text-sky-800 text-xs">
                      Penerima Hibah (Pihak Kedua)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={editLabelCls}>Nama Penerima</label>
                      <input
                        value={raw.penerima_nama || ""}
                        onChange={(e) => setRawField("penerima_nama", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Tempat Lahir</label>
                      <input
                        value={raw.penerima_tempat_lahir || ""}
                        onChange={(e) => setRawField("penerima_tempat_lahir", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Tanggal Lahir</label>
                      <input
                        type="date"
                        value={raw.penerima_tanggal_lahir || ""}
                        onChange={(e) => setRawField("penerima_tanggal_lahir", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Pekerjaan</label>
                      <input
                        value={raw.penerima_pekerjaan || ""}
                        onChange={(e) => setRawField("penerima_pekerjaan", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={editLabelCls}>Alamat Penerima</label>
                    <input
                      value={raw.penerima_alamat || ""}
                      onChange={(e) => setRawField("penerima_alamat", e.target.value)}
                      className={editInputWhiteCls}
                    />
                  </div>
                </div>
              </div>
            )}

            {row.layanan === "JUALBELI" && (
              <div className="space-y-3">
                <div className="bg-orange-50/40 rounded-2xl border border-orange-200/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 pb-2 border-b border-orange-200/60">
                    <span className="w-6 h-6 rounded-lg bg-orange-600 text-white text-[11px] font-extrabold flex items-center justify-center">
                      A
                    </span>
                    <span className="font-extrabold text-orange-800 text-xs">
                      Penjual (Pihak Pertama)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={editLabelCls}>Nama Penjual</label>
                      <input
                        value={raw.penjual_nama || ""}
                        onChange={(e) => setRawField("penjual_nama", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Tempat Lahir</label>
                      <input
                        value={raw.penjual_tempat_lahir || ""}
                        onChange={(e) => setRawField("penjual_tempat_lahir", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Tanggal Lahir</label>
                      <input
                        type="date"
                        value={raw.penjual_tanggal_lahir || ""}
                        onChange={(e) => setRawField("penjual_tanggal_lahir", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Pekerjaan</label>
                      <input
                        value={raw.penjual_pekerjaan || ""}
                        onChange={(e) => setRawField("penjual_pekerjaan", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={editLabelCls}>Alamat Penjual</label>
                    <input
                      value={raw.penjual_alamat || ""}
                      onChange={(e) => setRawField("penjual_alamat", e.target.value)}
                      className={editInputWhiteCls}
                    />
                  </div>
                </div>

                <div className="bg-emerald-50/40 rounded-2xl border border-emerald-200/80 p-4 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2 pb-2 border-b border-emerald-200/60">
                    <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold flex items-center justify-center">
                      B
                    </span>
                    <span className="font-extrabold text-emerald-800 text-xs">
                      Pembeli (Pihak Kedua)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={editLabelCls}>Nama Pembeli</label>
                      <input
                        value={raw.pembeli_nama || ""}
                        onChange={(e) => setRawField("pembeli_nama", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Tempat Lahir</label>
                      <input
                        value={raw.pembeli_tempat_lahir || ""}
                        onChange={(e) => setRawField("pembeli_tempat_lahir", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Tanggal Lahir</label>
                      <input
                        type="date"
                        value={raw.pembeli_tanggal_lahir || ""}
                        onChange={(e) => setRawField("pembeli_tanggal_lahir", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                    <div>
                      <label className={editLabelCls}>Pekerjaan</label>
                      <input
                        value={raw.pembeli_pekerjaan || ""}
                        onChange={(e) => setRawField("pembeli_pekerjaan", e.target.value)}
                        className={editInputWhiteCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={editLabelCls}>Alamat Pembeli</label>
                    <input
                      value={raw.pembeli_alamat || ""}
                      onChange={(e) => setRawField("pembeli_alamat", e.target.value)}
                      className={editInputWhiteCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-violet-50/50 rounded-2xl border border-violet-200/80 shadow-xs">
                  <div>
                    <label className="block font-bold text-violet-700 text-[10px] uppercase tracking-wider mb-1">
                      Harga Pembelian (Rp)
                    </label>
                    <input
                      value={raw.harga_pembelian || ""}
                      onChange={(e) => {
                        const f = formatRupiahInput(e.target.value);
                        const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
                        setRaw((p) => ({
                          ...p,
                          harga_pembelian: f,
                          harga_terbilang: n ? `${terbilang(n)} Rupiah` : "",
                        }));
                      }}
                      className={`${editInputWhiteCls} font-mono font-semibold`}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-violet-700 text-[10px] uppercase tracking-wider mb-1">
                      Terbilang
                    </label>
                    <input
                      value={raw.harga_terbilang || ""}
                      onChange={(e) => setRawField("harga_terbilang", e.target.value)}
                      className={editInputWhiteCls}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-violet-700 text-[10px] uppercase tracking-wider mb-1">
                      Status Bayar
                    </label>
                    <select
                      value={raw.status_bayar || "LUNAS"}
                      onChange={(e) => setRawField("status_bayar", e.target.value)}
                      className={editInputWhiteCls}
                    >
                      <option value="LUNAS">LUNAS</option>
                      <option value="BELUM LUNAS">BELUM LUNAS</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {row.layanan === "AHLIWARIS" && (
              <div className="p-4 bg-amber-50/50 rounded-2xl border border-amber-200/80 space-y-3 shadow-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-amber-200/70">
                  <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                  <span className="font-extrabold text-amber-900 text-xs">
                    Data Pewaris & Ahli Waris
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-amber-800 text-[10px] uppercase tracking-wider mb-1">
                      Nama Almarhum
                    </label>
                    <input
                      value={raw.almarhum_nama || ""}
                      onChange={(e) => setRawField("almarhum_nama", e.target.value)}
                      className={editInputWhiteCls}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-amber-800 text-[10px] uppercase tracking-wider mb-1">
                      Suami / Istri
                    </label>
                    <input
                      value={raw.pasangan_nama || ""}
                      onChange={(e) => setRawField("pasangan_nama", e.target.value)}
                      className={editInputWhiteCls}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-amber-800 text-[10px] uppercase tracking-wider mb-1">
                      Jumlah Anak
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={raw.jumlah_anak || "0"}
                      onChange={(e) => {
                        const n = parseInt(e.target.value, 10) || 0;
                        setRaw((p) => ({
                          ...p,
                          jumlah_anak: e.target.value,
                          jumlah_anak_terbilang: n > 0 ? terbilang(n) : "",
                        }));
                      }}
                      className={editInputWhiteCls}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-amber-800 text-[10px] uppercase tracking-wider mb-1">
                      Terbilang Jumlah Anak
                    </label>
                    <input
                      value={raw.jumlah_anak_terbilang || ""}
                      onChange={(e) => setRawField("jumlah_anak_terbilang", e.target.value)}
                      className={editInputWhiteCls}
                    />
                  </div>
                </div>

                {Array.from(
                  { length: Math.min(20, Math.max(0, parseInt(raw.jumlah_anak || "0", 10) || 0)) },
                  (_, idx) => {
                    const i = idx + 1;
                    return (
                      <div
                        key={i}
                        className="p-3 bg-white rounded-xl border border-amber-200 space-y-2.5 shadow-2xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-[10px]">
                            Anak ke-{i}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className={editLabelCls}>Nama Anak</label>
                            <input
                              placeholder="Nama lengkap"
                              value={raw[`anak_${i}_nama`] || ""}
                              onChange={(e) => setRawField(`anak_${i}_nama`, e.target.value)}
                              className={editInputCls}
                            />
                          </div>
                          <div>
                            <label className={editLabelCls}>Tempat Lahir</label>
                            <input
                              placeholder="Tempat lahir"
                              value={raw[`anak_${i}_tempat_lahir`] || ""}
                              onChange={(e) => setRawField(`anak_${i}_tempat_lahir`, e.target.value)}
                              className={editInputCls}
                            />
                          </div>
                          <div>
                            <label className={editLabelCls}>Tanggal Lahir</label>
                            <input
                              type="date"
                              value={raw[`anak_${i}_tanggal_lahir`] || ""}
                              onChange={(e) => setRawField(`anak_${i}_tanggal_lahir`, e.target.value)}
                              className={editInputCls}
                            />
                          </div>
                          <div>
                            <label className={editLabelCls}>Pekerjaan</label>
                            <input
                              placeholder="Pekerjaan"
                              value={raw[`anak_${i}_pekerjaan`] || ""}
                              onChange={(e) => setRawField(`anak_${i}_pekerjaan`, e.target.value)}
                              className={editInputCls}
                            />
                          </div>
                        </div>
                        <div>
                          <label className={editLabelCls}>Alamat</label>
                          <input
                            placeholder="Alamat tempat tinggal"
                            value={raw[`anak_${i}_alamat`] || ""}
                            onChange={(e) => setRawField(`anak_${i}_alamat`, e.target.value)}
                            className={editInputCls}
                          />
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            )}

            {/* Data Tanah */}
            <div className={editSectionCls}>
              <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <MapPin className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-extrabold text-slate-800">
                    Data Tanah & Lokasi
                  </h5>
                  <p className="text-[10px] text-slate-400">
                    Detail objek tanah, luas, dusun, dan tahun perolehan
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className={editLabelCls}>Jenis Tanah</label>
                  <select
                    value={raw.jenis_tanah || ""}
                    onChange={(e) => setRawField("jenis_tanah", e.target.value)}
                    className={editInputCls}
                  >
                    <option value="">Pilih</option>
                    {JENIS_TANAH_LIST.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={editLabelCls}>Luas (M²)</label>
                  <input
                    type="number"
                    value={raw.luas_tanah || ""}
                    onChange={(e) => setRawField("luas_tanah", e.target.value)}
                    placeholder="Contoh: 10000"
                    className={editInputCls}
                  />
                </div>
                <div>
                  <label className={editLabelCls}>Dusun</label>
                  <select
                    value={raw.dusun || ""}
                    onChange={(e) => setRawField("dusun", e.target.value)}
                    className={editInputCls}
                  >
                    <option value="">Pilih</option>
                    {DUSUN_LIST.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={editLabelCls}>Tahun Pemberian</label>
                  <input
                    type="number"
                    value={raw.tahun_pemberian || ""}
                    onChange={(e) => setRawField("tahun_pemberian", e.target.value)}
                    placeholder="2026"
                    className={editInputCls}
                  />
                </div>
              </div>

              <div>
                <label className={editLabelCls}>Alamat Lokasi Tanah</label>
                <input
                  value={raw.alamat_tanah || ""}
                  onChange={(e) => setRawField("alamat_tanah", e.target.value)}
                  placeholder="Nama lokasi / jalan / kampung objek tanah"
                  className={editInputCls}
                />
              </div>
            </div>

            {/* Batas & Saksi */}
            <div className={editSectionCls}>
              <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Compass className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-extrabold text-slate-800">
                    Batas-Batas Tanah & Saksi
                  </h5>
                  <p className="text-[10px] text-slate-400">
                    Nama pemilik berbatasan di 4 penjuru dan dua saksi
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className={editLabelCls}>Batas Utara</label>
                  <input
                    value={raw.batas_utara || ""}
                    onChange={(e) => setRawField("batas_utara", e.target.value)}
                    placeholder="Nama / jalan"
                    className={editInputCls}
                  />
                </div>
                <div>
                  <label className={editLabelCls}>Batas Timur</label>
                  <input
                    value={raw.batas_timur || ""}
                    onChange={(e) => setRawField("batas_timur", e.target.value)}
                    placeholder="Nama / jalan"
                    className={editInputCls}
                  />
                </div>
                <div>
                  <label className={editLabelCls}>Batas Selatan</label>
                  <input
                    value={raw.batas_selatan || ""}
                    onChange={(e) => setRawField("batas_selatan", e.target.value)}
                    placeholder="Nama / jalan"
                    className={editInputCls}
                  />
                </div>
                <div>
                  <label className={editLabelCls}>Batas Barat</label>
                  <input
                    value={raw.batas_barat || ""}
                    onChange={(e) => setRawField("batas_barat", e.target.value)}
                    placeholder="Nama / jalan"
                    className={editInputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className={editLabelCls}>Saksi 1</label>
                  <input
                    value={raw.saksi1_nama || ""}
                    onChange={(e) => setRawField("saksi1_nama", e.target.value)}
                    placeholder="Nama lengkap saksi 1"
                    className={editInputCls}
                  />
                </div>
                <div>
                  <label className={editLabelCls}>Saksi 2</label>
                  <input
                    value={raw.saksi2_nama || ""}
                    onChange={(e) => setRawField("saksi2_nama", e.target.value)}
                    placeholder="Nama lengkap saksi 2"
                    className={editInputCls}
                  />
                </div>
              </div>
            </div>

            {/* Upload Tambahan */}
            <div className="p-4 bg-white border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-2xl transition">
              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
                  <UploadCloud className="w-4 h-4" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 text-[11px]">
                    Tambah File Dokumen Baru
                  </label>
                  <p className="text-[10px] text-slate-400">
                    Format PDF atau gambar (opsional)
                  </p>
                </div>
              </div>
              <input
                type="file"
                multiple
                accept=".pdf,image/*"
                onChange={(e) =>
                  setNewFiles(e.target.files ? Array.from(e.target.files) : [])
                }
                className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
              />
              {newFiles.length > 0 && (
                <p className="mt-2 text-[11px] font-semibold text-indigo-600">
                  {newFiles.length} file siap diunggah saat menyimpan
                </p>
              )}
            </div>

            {/* Status & Catatan */}
            <div className={editSectionCls}>
              <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100">
                <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-extrabold text-slate-800">
                    Status Berkas & Catatan Admin
                  </h5>
                  <p className="text-[10px] text-slate-400">
                    Perbarui progres berkas atau tambahkan catatan internal
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={editLabelCls}>Status Berkas</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StatusBerkas)}
                    className={editInputCls}
                  >
                    {(Object.keys(STATUS_CONFIG) as StatusBerkas[]).map((k) => (
                      <option key={k} value={k}>
                        {STATUS_CONFIG[k].emoji} {STATUS_CONFIG[k].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={editLabelCls}>Catatan Admin</label>
                  <textarea
                    rows={2}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Tambahkan catatan jika ada..."
                    className={editInputCls}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Modal */}
        <div className="bg-white px-5 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2.5 shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
          >
            Batal
          </button>
          <button
            disabled={saving || loading}
            onClick={handleSave}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm shadow-indigo-500/20 inline-flex items-center gap-1.5 transition"
          >
            {saving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                Simpan Perubahan
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===================== 3. MODAL FILE PER REGISTRASI ===================== */
export function RegFilesModal({
  regId,
  onClose,
  onSuccess,
  onError,
}: {
  regId: string | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}) {
  const [files, setFiles] = useState<UploadRow[]>([]);
  const [loading, setLoading] = useState(false);

  async function refresh() {
    if (!regId) return;
    setLoading(true);
    try {
      setFiles(await getFilesByRegId(regId));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regId]);

  if (!regId) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-6 max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl relative">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-100 hover:bg-red-100 text-slate-600 text-sm"
        >
          ✕
        </button>
        <h4 className="text-base font-extrabold text-slate-800 mb-3">
          📎 File Uploadan — <span className="text-indigo-600">{regId}</span>
        </h4>

        <div className="overflow-y-auto flex-1">
          {loading ? (
            <p className="text-center py-8 text-xs text-slate-400">
              ⏳ Memuat file...
            </p>
          ) : files.length === 0 ? (
            <p className="text-center py-8 text-xs text-slate-400">
              📭 Tidak ada file untuk ID ini
            </p>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-[10px] uppercase text-slate-600">
                  <th className="p-2">Jenis</th>
                  <th className="p-2">Nama File</th>
                  <th className="p-2">Tanggal</th>
                  <th className="p-2 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {files.map((f) => (
                  <tr key={f.id}>
                    <td className="p-2 font-bold text-indigo-700">
                      {f.jenis_upload}
                    </td>
                    <td className="p-2">{f.file_name}</td>
                    <td className="p-2 text-slate-500">
                      {formatTanggalIndo(f.created_at)}
                    </td>
                    <td className="p-2 text-center space-x-1">
                      <a
                        href={f.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2 py-1 rounded bg-indigo-600 text-white text-[10px] font-bold"
                      >
                        📄 Lihat
                      </a>
                      <button
                        onClick={async () => {
                          if (!confirm("Hapus file ini?")) return;
                          try {
                            await deleteUploadedFile(
                              f.id,
                              f.storage_path,
                              f.id_registrasi
                            );
                            onSuccess("File dihapus");
                            refresh();
                          } catch (e) {
                            onError(
                              e instanceof Error ? e.message : "Gagal hapus"
                            );
                          }
                        }}
                        className="px-2 py-1 rounded bg-red-100 text-red-700 text-[10px] font-bold"
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

/* ===================== 4. MODAL REKAP ALAMAT / DUSUN ===================== */
export function RekapModal({
  open,
  data,
  onClose,
}: {
  open: boolean;
  data: PendaftaranRow[];
  onClose: () => void;
}) {
  const [selectedDusun, setSelectedDusun] = useState("all");

  const filtered = useMemo(() => {
    if (selectedDusun === "all") return data;
    return data.filter(
      (r) => (r.data_raw?.dusun || "Tidak Diketahui") === selectedDusun
    );
  }, [data, selectedDusun]);

  const grouped = useMemo(() => {
    const g: Record<string, PendaftaranRow[]> = {};
    for (const item of filtered) {
      const dusun = item.data_raw?.dusun || "Tidak Diketahui";
      if (!g[dusun]) g[dusun] = [];
      g[dusun].push(item);
    }
    return Object.entries(g).sort((a, b) => b[1].length - a[1].length);
  }, [filtered]);

  if (!open) return null;

  function handlePrintRekap() {
    const rowsHtml = grouped
      .map(([dusun, items]) => {
        const header = `<tr class="group-row"><td colspan="6">📍 DUSUN: ${escapeHtml(dusun).toUpperCase()} (${items.length} data)</td></tr>`;
        const itemRows = items
          .map((item, idx) => {
            const st =
              STATUS_CONFIG[item.status_berkas] || STATUS_CONFIG.PENDING;
            const lay = LAYANAN_CONFIG[item.layanan] || LAYANAN_CONFIG.HIBAH;
            const bg =
              item.status_berkas === "SUDAH_DIUKUR"
                ? ' style="background:#ecfdf5;"'
                : item.status_berkas === "DITOLAK"
                ? ' style="background:#fef2f2;"'
                : "";
            return `<tr${bg}>
              <td align="center">${idx + 1}</td>
              <td><b>${escapeHtml(item.nama)}</b><br/><small>${escapeHtml(item.id)} • ${escapeHtml(item.hp || "-")}</small></td>
              <td>${escapeHtml(lay.label)}</td>
              <td>${escapeHtml(item.data_raw?.jenis_tanah || "-")}</td>
              <td>${escapeHtml(item.data_raw?.alamat_tanah || "-")}</td>
              <td align="center">${escapeHtml(st.label)}</td>
            </tr>`;
          })
          .join("");
        return header + itemRows;
      })
      .join("");

    const docHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Rekap Dusun</title>
    <style>
      @page { size: A4 landscape; margin: 10mm; }
      body { font-family: Arial, sans-serif; font-size: 9.5pt; color: #111; margin: 0; }
      h2 { text-align: center; margin: 0 0 4px 0; font-size: 13pt; }
      p.sub { text-align: center; margin: 0 0 12px 0; font-size: 9pt; color: #475569; }
      table { width: 100%; border-collapse: collapse; }
      thead { display: table-header-group; }
      th { background: #1e293b; color: #fff; padding: 6px; border: 1px solid #334155; font-size: 8.5pt; text-align: left; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      td { padding: 5px 6px; border: 1px solid #cbd5e1; font-size: 8.5pt; vertical-align: top; }
      tr { page-break-inside: avoid; }
      tr.group-row td { background: #e0e7ff; color: #312e81; font-weight: bold; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .footer { margin-top: 10px; font-size: 8.5pt; text-align: right; color: #475569; }
    </style></head><body>
      <h2>REKAP DATA PERMOHONAN SERTIFIKAT PER DUSUN</h2>
      <p class="sub">Desa Batetangnga, Kec. Binuang, Kab. Polewali Mandar • ${escapeHtml(formatTanggalLengkap())} • Filter: ${selectedDusun === "all" ? "Semua Dusun" : escapeHtml(selectedDusun)} (${filtered.length} data)</p>
      <table>
        <thead><tr>
          <th width="32" style="text-align:center;">No</th>
          <th>Nama / ID / HP</th>
          <th width="85">Layanan</th>
          <th width="85">Jenis Tanah</th>
          <th>Alamat Tanah</th>
          <th width="90" style="text-align:center;">Status</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="footer">Total: ${filtered.length} data • ${grouped.length} dusun</div>
    </body></html>`;

    printHtmlDocument(docHtml);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-6 max-w-4xl w-full max-h-[90vh] flex flex-col shadow-xl relative">
        <button
          onClick={onClose}
          className="no-print absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-100 hover:bg-red-100 text-slate-600 text-sm"
        >
          ✕
        </button>
        <div className="text-center border-b pb-3 mb-3">
          <h3 className="text-base font-extrabold">
            📋 REKAP DATA PERMOHONAN SERTIFIKAT PER DUSUN
          </h3>
          <p className="text-xs text-slate-500">
            Desa Batetangnga, Kec. Binuang, Kab. Polewali Mandar •{" "}
            {formatTanggalLengkap()}
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2 items-center mb-3">
          <select
            value={selectedDusun}
            onChange={(e) => setSelectedDusun(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold"
          >
            <option value="all">📋 Semua Dusun ({data.length} data)</option>
            {DUSUN_LIST.map((d) => (
              <option key={d} value={d}>
                📍 {d}
              </option>
            ))}
          </select>
          <span className="ml-auto text-xs font-bold text-slate-600">
            {filtered.length} data • {grouped.length} dusun
          </span>
        </div>

        <div className="overflow-y-auto flex-1">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-800 text-white">
                <th className="p-2 border">No</th>
                <th className="p-2 border">Nama / ID / HP</th>
                <th className="p-2 border">Layanan</th>
                <th className="p-2 border">Jenis Tanah</th>
                <th className="p-2 border">Alamat Tanah</th>
                <th className="p-2 border">Status</th>
              </tr>
            </thead>
            <tbody>
              {grouped.map(([dusun, items]) => (
                <React.Fragment key={dusun}>
                  <tr className="bg-indigo-50 font-bold text-indigo-900">
                    <td colSpan={6} className="p-2 border">
                      📍 Dusun: {dusun} ({items.length} data)
                    </td>
                  </tr>
                  {items.map((item, idx) => {
                    const st =
                      STATUS_CONFIG[item.status_berkas] || STATUS_CONFIG.PENDING;
                    const lay =
                      LAYANAN_CONFIG[item.layanan] || LAYANAN_CONFIG.HIBAH;
                    return (
                      <tr
                        key={item.id}
                        className={
                          item.status_berkas === "SUDAH_DIUKUR"
                            ? "bg-emerald-50"
                            : ""
                        }
                      >
                        <td className="p-1.5 border text-center">{idx + 1}</td>
                        <td className="p-1.5 border">
                          <strong>{item.nama}</strong>
                          <div className="text-[9px] text-slate-500">
                            {item.id} • {item.hp}
                          </div>
                        </td>
                        <td className="p-1.5 border">
                          {lay.emoji} {lay.label}
                        </td>
                        <td className="p-1.5 border">
                          {item.data_raw?.jenis_tanah || "-"}
                        </td>
                        <td className="p-1.5 border">
                          {item.data_raw?.alamat_tanah || "-"}
                        </td>
                        <td className="p-1.5 border text-center">
                          {st.emoji} {st.label}
                        </td>
                      </tr>
                    );
                  })}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>

        <div className="no-print flex justify-end gap-2 mt-4 pt-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-semibold"
          >
            Tutup
          </button>
          <button
            onClick={handlePrintRekap}
            className="px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-bold"
          >
            🖨️ Cetak / Simpan PDF
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===================== 5. MODAL TABEL KOSONG PDF ===================== */
export function TabelKosongModal({
  open,
  data,
  onClose,
}: {
  open: boolean;
  data: PendaftaranRow[];
  onClose: () => void;
}) {
  const [dusun, setDusun] = useState("all");
  const [statusUkur, setStatusUkur] = useState("all");

  const filtered = useMemo(() => {
    return data
      .filter((r) => {
        if (dusun !== "all" && (r.data_raw?.dusun || "") !== dusun)
          return false;
        if (
          statusUkur === "sudah" &&
          r.status_berkas !== "SUDAH_DIUKUR"
        )
          return false;
        if (
          statusUkur === "belum" &&
          r.status_berkas !== "PENDING" &&
          r.status_berkas !== "DIPROSES"
        )
          return false;
        return true;
      })
      .sort((a, b) =>
        (a.data_raw?.alamat_tanah || "").localeCompare(
          b.data_raw?.alamat_tanah || ""
        )
      );
  }, [data, dusun, statusUkur]);

  if (!open) return null;

  function handlePrintTabelKosong() {
    const rowsHtml = filtered
      .map((item, idx) => {
        const bg =
          item.status_berkas === "SUDAH_DIUKUR"
            ? ' style="background:#ecfdf5;"'
            : item.status_berkas === "DITOLAK"
            ? ' style="background:#fef2f2;"'
            : "";
        return `<tr${bg}>
          <td align="center">${idx + 1}</td>
          <td><b>${escapeHtml(item.id)}</b></td>
          <td>${escapeHtml(item.nama)}</td>
          <td>${escapeHtml(item.hp || "-")}</td>
          <td>${escapeHtml(getPihakPertama(item))}</td>
          <td>${escapeHtml(item.data_raw?.alamat_tanah || "-")}</td>
          <td>${escapeHtml(item.data_raw?.nik || "-")}</td>
          <td>${escapeHtml(item.data_raw?.jenis_tanah || "-")}</td>
          <td>${escapeHtml(item.layanan)}</td>
          <td>${escapeHtml(item.status_berkas)}</td>
        </tr>`;
      })
      .join("");

    const docHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tabel Pengukuran Lapangan</title>
    <style>
      @page { size: A4 landscape; margin: 10mm; }
      body { font-family: Arial, sans-serif; font-size: 9pt; color: #111; margin: 0; }
      h2 { text-align: center; margin: 0 0 4px 0; font-size: 13pt; }
      p.sub { text-align: center; margin: 0 0 12px 0; font-size: 9pt; color: #475569; }
      table { width: 100%; border-collapse: collapse; }
      thead { display: table-header-group; }
      th { background: #1e293b; color: #fff; padding: 5px; border: 1px solid #334155; font-size: 8pt; text-align: left; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      td { padding: 4px 5px; border: 1px solid #cbd5e1; font-size: 8pt; vertical-align: top; }
      tr { page-break-inside: avoid; }
    </style></head><body>
      <h2>TABEL DATA PENGUKURAN LAPANGAN</h2>
      <p class="sub">Desa Batetangnga • ${escapeHtml(formatTanggalLengkap())} • Total: ${filtered.length} baris</p>
      <table>
        <thead><tr>
          <th width="28" style="text-align:center;">No</th>
          <th>REG/ID</th>
          <th>Nama Pemohon</th>
          <th>No HP</th>
          <th>Pihak Pertama</th>
          <th>Alamat Tanah</th>
          <th>NIK</th>
          <th>Jenis Tanah</th>
          <th>Jenis Surat</th>
          <th>Status</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </body></html>`;

    printHtmlDocument(docHtml);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-6 max-w-5xl w-full max-h-[90vh] flex flex-col shadow-xl relative">
        <button
          onClick={onClose}
          className="no-print absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-100 hover:bg-red-100 text-slate-600 text-sm"
        >
          ✕
        </button>
        <div className="text-center border-b pb-3 mb-3">
          <h3 className="text-base font-extrabold">
            📄 TABEL DATA PENGUKURAN LAPANGAN
          </h3>
          <p className="text-xs text-slate-500">
            Desa Batetangnga • {formatTanggalLengkap()}
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2 mb-3 text-xs">
          <select
            value={dusun}
            onChange={(e) => setDusun(e.target.value)}
            className="px-3 py-1.5 border rounded-lg"
          >
            <option value="all">Semua Dusun</option>
            {DUSUN_LIST.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={statusUkur}
            onChange={(e) => setStatusUkur(e.target.value)}
            className="px-3 py-1.5 border rounded-lg"
          >
            <option value="all">Semua Status Ukur</option>
            <option value="belum">Belum Diukur (Pending/Diproses)</option>
            <option value="sudah">Sudah Diukur</option>
          </select>
          <span className="ml-auto font-bold text-slate-600 self-center">
            {filtered.length} baris
          </span>
        </div>

        <div className="overflow-y-auto flex-1">
          <table className="w-full border-collapse text-[10px]">
            <thead>
              <tr className="bg-slate-800 text-white">
                <th className="p-1.5 border">No</th>
                <th className="p-1.5 border">REG/ID</th>
                <th className="p-1.5 border">Nama Pemohon</th>
                <th className="p-1.5 border">No HP</th>
                <th className="p-1.5 border">Pihak Pertama</th>
                <th className="p-1.5 border">Alamat Tanah</th>
                <th className="p-1.5 border">NIK</th>
                <th className="p-1.5 border">Jenis Tanah</th>
                <th className="p-1.5 border">Jenis Surat</th>
                <th className="p-1.5 border">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, idx) => (
                <tr
                  key={item.id}
                  className={
                    item.status_berkas === "SUDAH_DIUKUR"
                      ? "bg-emerald-50"
                      : item.status_berkas === "DITOLAK"
                      ? "bg-red-50"
                      : ""
                  }
                >
                  <td className="p-1.5 border text-center">{idx + 1}</td>
                  <td className="p-1.5 border font-mono font-bold">{item.id}</td>
                  <td className="p-1.5 border font-semibold">{item.nama}</td>
                  <td className="p-1.5 border">{item.hp}</td>
                  <td className="p-1.5 border">{getPihakPertama(item)}</td>
                  <td className="p-1.5 border">
                    {item.data_raw?.alamat_tanah || "-"}
                  </td>
                  <td className="p-1.5 border">{item.data_raw?.nik || "-"}</td>
                  <td className="p-1.5 border">
                    {item.data_raw?.jenis_tanah || "-"}
                  </td>
                  <td className="p-1.5 border">{item.layanan}</td>
                  <td className="p-1.5 border">{item.status_berkas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="no-print flex justify-end gap-2 mt-4 pt-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-semibold"
          >
            Tutup
          </button>
          <button
            onClick={handlePrintTabelKosong}
            className="px-4 py-2 rounded-lg bg-pink-600 text-white text-xs font-bold"
          >
            🖨️ Cetak / Download PDF
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===================== 6. MODAL GROUP BY NIK / NAMA ===================== */
export function GroupByNikModal({
  open,
  data,
  onClose,
}: {
  open: boolean;
  data: PendaftaranRow[];
  onClose: () => void;
}) {
  const groups = useMemo(() => {
    const map: Record<string, PendaftaranRow[]> = {};
    for (const r of data) {
      const nik = r.data_raw?.nik?.trim();
      const key = nik ? `NIK: ${nik} (${r.nama})` : `Nama: ${r.nama}`;
      if (!map[key]) map[key] = [];
      map[key].push(r);
    }
    return Object.entries(map).sort((a, b) => b[1].length - a[1].length);
  }, [data]);

  if (!open) return null;

  function handlePrintGroupByNik() {
    const groupsHtml = groups
      .map(([label, items], gIdx) => {
        const groupHeader = `<tr class="group-row"><td colspan="6">${gIdx + 1}. 👤 ${escapeHtml(label)} — <b>${items.length} bidang tanah</b></td></tr>`;
        const itemRows = items
          .map(
            (it, i) => `<tr>
              <td align="center">${i + 1}</td>
              <td><b>${escapeHtml(it.id)}</b></td>
              <td>${escapeHtml(it.layanan)}</td>
              <td>${escapeHtml(it.data_raw?.jenis_tanah || "-")}</td>
              <td>${escapeHtml(it.data_raw?.dusun || "-")} (${escapeHtml(it.data_raw?.alamat_tanah || "-")})</td>
              <td align="center">${escapeHtml(it.status_berkas)}</td>
            </tr>`
          )
          .join("");
        return groupHeader + itemRows;
      })
      .join("");

    const docHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Group by NIK/Nama</title>
    <style>
      @page { size: A4 portrait; margin: 10mm; }
      body { font-family: Arial, sans-serif; font-size: 9pt; color: #111; margin: 0; }
      h2 { text-align: center; margin: 0 0 4px 0; font-size: 13pt; }
      p.sub { text-align: center; margin: 0 0 12px 0; font-size: 9pt; color: #475569; }
      table { width: 100%; border-collapse: collapse; }
      thead { display: table-header-group; }
      th { background: #1e293b; color: #fff; padding: 5px; border: 1px solid #334155; font-size: 8pt; text-align: left; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      td { padding: 4px 5px; border: 1px solid #cbd5e1; font-size: 8pt; vertical-align: top; }
      tr { page-break-inside: avoid; }
      tr.group-row td { background: #eef2ff; color: #312e81; font-weight: bold; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    </style></head><body>
      <h2>PENGELOMPOKAN PEMOHON (NIK / NAMA)</h2>
      <p class="sub">Desa Batetangnga • ${escapeHtml(formatTanggalLengkap())} • ${groups.length} pemohon unik (${data.length} berkas)</p>
      <table>
        <thead><tr>
          <th width="28" style="text-align:center;">No</th>
          <th width="85">ID</th>
          <th width="75">Layanan</th>
          <th width="80">Jenis Tanah</th>
          <th>Dusun & Lokasi</th>
          <th width="90" style="text-align:center;">Status</th>
        </tr></thead>
        <tbody>${groupsHtml}</tbody>
      </table>
    </body></html>`;

    printHtmlDocument(docHtml);
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-6 max-w-4xl w-full max-h-[90vh] flex flex-col shadow-xl relative">
        <button
          onClick={onClose}
          className="no-print absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-100 hover:bg-red-100 text-slate-600 text-sm"
        >
          ✕
        </button>
        <h3 className="text-base font-extrabold mb-1">
          📊 Pengelompokan Pemohon (NIK / Nama)
        </h3>
        <p className="text-xs text-slate-500 mb-3">
          Total {groups.length} pemohon unik dari {data.length} berkas
        </p>

        <div className="overflow-y-auto flex-1 space-y-2">
          {groups.slice(0, 150).map(([label, items]) => (
            <div
              key={label}
              className="border border-slate-200 rounded-xl p-3 text-xs"
            >
              <div className="font-bold text-indigo-700 flex justify-between">
                <span>👤 {label}</span>
                <span className="px-2 py-0.5 bg-indigo-50 rounded-full text-[10px]">
                  {items.length} bidang tanah
                </span>
              </div>
              <div className="mt-2 space-y-1">
                {items.map((it) => (
                  <div
                    key={it.id}
                    className="flex justify-between text-[11px] bg-slate-50 px-2 py-1 rounded"
                  >
                    <span className="font-mono font-semibold">{it.id}</span>
                    <span>{it.layanan}</span>
                    <span>{it.data_raw?.jenis_tanah || "-"}</span>
                    <span>{it.data_raw?.dusun || "-"}</span>
                    <span className="font-bold">{it.status_berkas}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="no-print flex justify-end gap-2 mt-4 pt-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-semibold"
          >
            Tutup
          </button>
          <button
            onClick={handlePrintGroupByNik}
            className="px-4 py-2 rounded-lg bg-purple-600 text-white text-xs font-bold"
          >
            🖨️ Cetak PDF
          </button>
        </div>
      </div>
    </div>
  );
}

/* ===================== 7. MODAL CETAK SURAT RESMI ===================== */
export function CetakSuratModal({
  row,
  onClose,
}: {
  row: PendaftaranRow | null;
  onClose: () => void;
}) {
  const [tanggalSurat, setTanggalSurat] = useState(
    formatTanggalSurat(new Date().toISOString())
  );
  const [kepalaDesa, setKepalaDesa] = useState("SUMAILA DAMANG");

  useEffect(() => {
    if (row) {
      const rawTgl = row.data_raw?._tglCetakSurat;
      setTanggalSurat(
        rawTgl
          ? formatTanggalSurat(rawTgl)
          : formatTanggalSurat(new Date().toISOString())
      );
    }
  }, [row]);

  if (!row) return null;
  const raw = row.data_raw || {};

  const isHibah = row.layanan === "HIBAH";
  const isJualBeli = row.layanan === "JUALBELI";
  const isAhliWaris = row.layanan === "AHLIWARIS";

  const judul = isHibah
    ? "SURAT PERNYATAAN PEMBERIAN/HIBAH"
    : isJualBeli
    ? "SURAT PERNYATAAN PENGOPERAN/PENGALIHAN HAK"
    : "SURAT KETERANGAN dan PERNYATAAN AHLI WARIS";

  const jumlahAnak = Math.min(
    20,
    Math.max(0, parseInt(raw.jumlah_anak || "0", 10) || 0)
  );
  const anakList = Array.from({ length: jumlahAnak }, (_, idx) => {
    const i = idx + 1;
    return {
      no: i,
      nama: raw[`anak_${i}_nama`] || "-",
      tempat: raw[`anak_${i}_tempat_lahir`] || "-",
      tgl: raw[`anak_${i}_tanggal_lahir`]
        ? formatTanggalSurat(raw[`anak_${i}_tanggal_lahir`])
        : "-",
      pekerjaan: raw[`anak_${i}_pekerjaan`] || "-",
      alamat: raw[`anak_${i}_alamat`] || "-",
    };
  });

  const p1Nama = (
    isHibah
      ? raw.pemberi_nama
      : isJualBeli
      ? raw.penjual_nama
      : raw.almarhum_nama
  ) || getPihakPertama(row);
  const p1Tempat = isHibah
    ? raw.pemberi_tempat_lahir
    : isJualBeli
    ? raw.penjual_tempat_lahir
    : "";
  const p1Tgl = isHibah
    ? raw.pemberi_tanggal_lahir
    : isJualBeli
    ? raw.penjual_tanggal_lahir
    : "";
  const p1Pekerjaan = isHibah
    ? raw.pemberi_pekerjaan
    : isJualBeli
    ? raw.penjual_pekerjaan
    : "";
  const p1Alamat = isHibah
    ? raw.pemberi_alamat
    : isJualBeli
    ? raw.penjual_alamat
    : raw.alamat;

  const p2Nama = (
    isHibah
      ? raw.penerima_nama
      : isJualBeli
      ? raw.pembeli_nama
      : raw.pasangan_nama || row.nama
  ) || getPihakKedua(row);
  const p2Tempat = isHibah
    ? raw.penerima_tempat_lahir
    : isJualBeli
    ? raw.pembeli_tempat_lahir
    : "";
  const p2Tgl = isHibah
    ? raw.penerima_tanggal_lahir
    : isJualBeli
    ? raw.pembeli_tanggal_lahir
    : "";
  const p2Pekerjaan = isHibah
    ? raw.penerima_pekerjaan
    : isJualBeli
    ? raw.pembeli_pekerjaan
    : "";
  const p2Alamat = isHibah
    ? raw.penerima_alamat
    : isJualBeli
    ? raw.pembeli_alamat
    : raw.alamat;

  const p1Ttl = [p1Tempat || "-", p1Tgl ? formatTanggalSurat(p1Tgl) : "-"].join(" / ");
  const p2Ttl = [p2Tempat || "-", p2Tgl ? formatTanggalSurat(p2Tgl) : "-"].join(" / ");
  const nomorSurat = raw._nomorSuratTercetak || ".... /Des.Bat/140.1/..../2026";

  function handleDownloadWord() {
    if (!row) return;
    const htmlDoc = generateSuratHtml(row, tanggalSurat, kepalaDesa);
    const blob = new Blob(["\ufeff", htmlDoc], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${row.id}_${(p2Nama || row.nama || "pemohon").replace(/\s+/g, "_")}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handlePrintPdf() {
    if (!row) return;
    const htmlDoc = generateSuratHtml(row, tanggalSurat, kepalaDesa);
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(htmlDoc);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 250);
  }

  return (
    <div className="print-modal-root fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
      <div className="print-modal-card bg-white rounded-2xl p-6 sm:p-8 max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl relative">
        <button
          onClick={onClose}
          className="no-print absolute top-3 right-3 w-8 h-8 rounded-full bg-slate-100 hover:bg-red-100 text-slate-600 text-sm"
        >
          ✕
        </button>

        {/* Pengaturan singkat sebelum cetak */}
        <div className="no-print mb-5 p-3 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-500 text-[10px] uppercase mb-1">
              Tanggal Surat
            </label>
            <input
              value={tanggalSurat}
              onChange={(e) => setTanggalSurat(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-500 text-[10px] uppercase mb-1">
              Nama Kepala Desa
            </label>
            <input
              value={kepalaDesa}
              onChange={(e) => setKepalaDesa(e.target.value)}
              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
            />
          </div>
        </div>

        {/* Dokumen Surat Resmi sesuai format Google Docs Desa Batetangnga */}
        <div
          id="surat-resmi-doc"
          className="text-black text-[13px] leading-relaxed font-serif px-2 sm:px-4"
        >
          <div className="text-center font-bold underline text-[15px] tracking-wide mb-5">
            {judul}
          </div>

          {isAhliWaris ? (
            <>
              <p className="mb-1">
                Kami yang bertanda tangan dibawah ini adalah para ahli waris dari
                Almarhum/mah :
              </p>
              <div className="text-center font-bold uppercase text-[14px] my-2">
                = {raw.almarhum_nama || "-"} =
              </div>
              <p className="text-justify mb-4">
                menerangkan dengan sesungguhnya dan sanggup diangkat sumpah,
                bahwa Almarhumah/Mah{" "}
                <strong className="uppercase">{raw.almarhum_nama || "-"}</strong>,
                yang telah meninggal dunia di Desa/Kel Batetangnga, pada Tahun{" "}
                {raw.tahun_pemberian || "-"} dari perkawinannya dengan
                Istri/Suami:{" "}
                <strong className="uppercase">{raw.pasangan_nama || "-"}</strong>{" "}
                dilahirkan{" "}
                <strong>
                  {jumlahAnak} ({raw.jumlah_anak_terbilang || terbilang(jumlahAnak)})
                </strong>{" "}
                Orang anak yaitu :
              </p>

              {/* Daftar Anak 2 Kolom */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 mb-4 text-[12px]">
                {anakList.map((a) => (
                  <table key={a.no} className="w-full">
                    <tbody>
                      <tr>
                        <td className="w-24 font-bold">{a.no}. Nama</td>
                        <td className="w-3">:</td>
                        <td className="font-bold uppercase">{a.nama}</td>
                      </tr>
                      <tr>
                        <td className="pl-3">TTL</td>
                        <td>:</td>
                        <td>
                          {a.tempat}, {a.tgl}
                        </td>
                      </tr>
                      <tr>
                        <td className="pl-3">Pekerjaan</td>
                        <td>:</td>
                        <td>{a.pekerjaan}</td>
                      </tr>
                      <tr>
                        <td className="pl-3">Alamat</td>
                        <td>:</td>
                        <td>{a.alamat}</td>
                      </tr>
                    </tbody>
                  </table>
                ))}
              </div>

              <p className="text-justify mb-2">
                Demikian kami Anak dengan jumlah{" "}
                <strong>
                  {jumlahAnak} ({raw.jumlah_anak_terbilang || terbilang(jumlahAnak)})
                </strong>{" "}
                anak adalah ahli waris dari mendiang{" "}
                <strong className="uppercase">{raw.almarhum_nama || "-"}</strong>,
                telah sepakat untuk membagi harta warisan dengan pembagian
                sebagai berikut :
              </p>
              <p className="text-justify mb-3">
                Memberikan kepada ahli waris An.{" "}
                <strong className="uppercase">
                  {raw.nama_lengkap || row.nama}
                </strong>
                , atas seluruh harta warisan berupa tanah{" "}
                <strong>{raw.jenis_tanah || "-"}</strong> seluas ±{" "}
                <strong>{raw.luas_tanah || "-"}</strong> M² yang terletak di{" "}
                {raw.alamat_tanah || "-"} Dusun {raw.dusun || "-"} Desa
                Batetangnga, Kecamatan Binuang, Kabupaten Polewali Mandar,
                dengan batas-batas sbb :
              </p>

              <table className="w-full mb-3 text-[13px]">
                <tbody>
                  <tr>
                    <td className="w-44 py-0.5">Sebelah Utara</td>
                    <td className="w-4">:</td>
                    <td>{formatBatas(raw.batas_utara)}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Sebelah Timur</td>
                    <td>:</td>
                    <td>{formatBatas(raw.batas_timur)}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Sebelah Selatan</td>
                    <td>:</td>
                    <td>{formatBatas(raw.batas_selatan)}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Sebelah Barat</td>
                    <td>:</td>
                    <td>{formatBatas(raw.batas_barat)}</td>
                  </tr>
                </tbody>
              </table>

              <p className="text-justify mb-4">
                Demikian surat keterangan dan pernyataan ahli waris ini kami
                buat dengan sebenar-benarnya atas dasar kesepakatan dan tanpa ada
                paksaan atau tekanan baik dari sesama ahli waris maupun dari
                pihak lain.
              </p>

              <div className="text-right mb-3">Batetangnga, {tanggalSurat}</div>

              <div className="font-semibold mb-2">Para Ahli Waris,</div>
              <table className="w-full mb-5 text-[13px]">
                <tbody>
                  {anakList.length > 0 ? (
                    anakList.map((a) => (
                      <tr key={a.no}>
                        <td className="py-2 font-bold uppercase">
                          {a.no}. {a.nama}
                        </td>
                        <td className="py-2 text-right">
                          ( ............................ )
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="py-2 font-bold uppercase">
                        1. {raw.nama_lengkap || row.nama}
                      </td>
                      <td className="py-2 text-right">
                        ( ............................ )
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="text-center mb-3">Saksi-Saksi :</div>
              <table className="w-full text-center mb-6 text-[13px]">
                <tbody>
                  <tr>
                    <td className="w-1/2 font-bold uppercase">
                      1. {raw.saksi1_nama || "........................"}
                    </td>
                    <td className="w-1/2 font-bold uppercase">
                      2. {raw.saksi2_nama || "........................"}
                    </td>
                  </tr>
                </tbody>
              </table>

              <table className="w-full text-[13px]">
                <tbody>
                  <tr>
                    <td className="w-1/2" />
                    <td className="w-1/2 align-top">
                      <table className="w-full text-left text-[13px]">
                        <tbody>
                          <tr>
                            <td className="w-16 py-0">Nomor</td>
                            <td className="w-3 py-0">:</td>
                            <td className="py-0">{nomorSurat}</td>
                          </tr>
                          <tr>
                            <td className="py-0">Tanggal</td>
                            <td className="py-0">:</td>
                            <td className="py-0">{tanggalSurat}</td>
                          </tr>
                        </tbody>
                      </table>
                      <div className="text-center mt-1">
                        <div>Disaksikan dan Dibenarkan Oleh</div>
                        <div>Kepala Desa Batetangnga</div>
                        <div className="h-16" />
                        <div className="font-bold underline uppercase">
                          {kepalaDesa}
                        </div>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </>
          ) : (
            <>
              <p className="mb-3">Yang bertanda tangan dibawah ini :</p>

          {/* PIHAK PERTAMA */}
          <table className="w-full mb-2 text-[13px]">
            <tbody>
              <tr>
                <td className="w-44 py-0.5">N a m a</td>
                <td className="w-4">:</td>
                <td className="font-bold uppercase">{p1Nama}</td>
              </tr>
              {!isAhliWaris && (
                <>
                  <tr>
                    <td className="py-0.5">Tempat/Tanggal Lahir</td>
                    <td>:</td>
                    <td>{p1Ttl}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Umur</td>
                    <td>:</td>
                    <td>{hitungUmur(p1Tgl)}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Pekerjaan</td>
                    <td>:</td>
                    <td>{p1Pekerjaan || "-"}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5">Alamat</td>
                    <td>:</td>
                    <td>{p1Alamat || "-"}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
          <div className="pl-28 mb-4 font-semibold">
            Selanjutnya disebut PIHAK PERTAMA
          </div>

          {/* PIHAK KEDUA */}
          <table className="w-full mb-2 text-[13px]">
            <tbody>
              <tr>
                <td className="w-44 py-0.5">N a m a</td>
                <td className="w-4">:</td>
                <td className="font-bold uppercase">{p2Nama}</td>
              </tr>
              <tr>
                <td className="py-0.5">Tempat/Tanggal Lahir</td>
                <td>:</td>
                <td>{p2Ttl}</td>
              </tr>
              <tr>
                <td className="py-0.5">Umur</td>
                <td>:</td>
                <td>{hitungUmur(p2Tgl)}</td>
              </tr>
              <tr>
                <td className="py-0.5">Pekerjaan</td>
                <td>:</td>
                <td>{p2Pekerjaan || "-"}</td>
              </tr>
              <tr>
                <td className="py-0.5">Alamat</td>
                <td>:</td>
                <td>{p2Alamat || "-"}</td>
              </tr>
            </tbody>
          </table>
          <div className="pl-28 mb-4 font-semibold">
            Selanjutnya disebut PIHAK KEDUA
          </div>

          {/* ISI PERNYATAAN */}
          <p className="text-justify mb-3">
            {isHibah ? (
              <>
                Pihak Pertama dengan ini memberikan/Menghibahkan Sebidang{" "}
                <strong>{raw.jenis_tanah || "Tanah"}</strong> seluas ±{" "}
                <strong>{raw.luas_tanah || "-"}</strong> Meter Persegi (M²) yang
                terletak di {raw.alamat_tanah || "-"} Dusun{" "}
                {raw.dusun || "-"} Desa Batetangnga Kecamatan Binuang Kabupaten
                Polewali Mandar Kepada Pihak Kedua Pada tahun{" "}
                {raw.tahun_pemberian || "-"} Dengan batas-batas sebagai berikut :
              </>
            ) : isJualBeli ? (
              <>
                Pihak Pertama dengan ini menyatakan telah melakukan Pengoperan
                Hak Atas sebidang tanah ({raw.jenis_tanah || "Tanah"}) seluas
                Kurang Lebih ±{" "}
                <strong>
                  {/^\d+$/.test(String(raw.luas_tanah ?? "").trim())
                    ? Number(String(raw.luas_tanah).trim()).toLocaleString(
                        "id-ID"
                      )
                    : raw.luas_tanah || "-"}
                </strong>{" "}
                Meter Persegi (M²) yang terletak di {raw.alamat_tanah || "-"}{" "}
                Dusun {raw.dusun || "-"} Desa Batetangnga Kecamatan Binuang,
                Kabupaten Polewali Mandar kepada Pihak Kedua pada tahun{" "}
                {raw.tahun_pemberian || "-"} dengan batas-batas sebagai berikut :
              </>
            ) : (
              <>
                Dengan ini menyatakan pembagian/kepemilikan ahli waris atas
                Sebidang <strong>{raw.jenis_tanah || "Tanah"}</strong> seluas ±{" "}
                <strong>{raw.luas_tanah || "-"}</strong> Meter Persegi (M²) yang
                terletak di {raw.alamat_tanah || "-"} Dusun{" "}
                {raw.dusun || "-"} Desa Batetangnga Kecamatan Binuang Kabupaten
                Polewali Mandar peninggalan Almarhum{" "}
                <strong>{raw.almarhum_nama || "-"}</strong> Dengan batas-batas
                sebagai berikut :
              </>
            )}
          </p>

          {/* BATAS-BATAS */}
          <table className="w-full mb-3 text-[13px]">
            <tbody>
              <tr>
                <td className="w-44 py-0.5">Utara</td>
                <td className="w-4">:</td>
                <td>{formatBatas(raw.batas_utara)}</td>
              </tr>
              <tr>
                <td className="py-0.5">Timur</td>
                <td>:</td>
                <td>{formatBatas(raw.batas_timur)}</td>
              </tr>
              <tr>
                <td className="py-0.5">Selatan</td>
                <td>:</td>
                <td>{formatBatas(raw.batas_selatan)}</td>
              </tr>
              <tr>
                <td className="py-0.5">Barat</td>
                <td>:</td>
                <td>{formatBatas(raw.batas_barat)}</td>
              </tr>
            </tbody>
          </table>

          <p className="text-justify mb-2">
            {isHibah ? (
              "dan Pihak Kedua menerima pemberian/Hibah atas tanah tersebut."
            ) : isJualBeli ? (
              <>
                dan Pihak Kedua menerima Pengalihan Hak Milik Tanah tersebut
                dari Pihak Pertama dengan Senilai{" "}
                <strong>Rp {raw.harga_pembelian || "0"}</strong> (
                {raw.harga_terbilang || "Nol Rupiah"}), Pihak Kedua telah{" "}
                {raw.status_bayar === "BELUM LUNAS"
                  ? "melakukan transaksi (Belum Lunas)"
                  : "melunasi"}{" "}
                Pembelian Tanah tersebut dan Pihak Pertama mengaku telah
                menerima seluruh biaya Pembelian atas tanah tersebut.
              </>
            ) : (
              "dan para Ahli Waris menerima pembagian atas tanah tersebut."
            )}
          </p>

          <p className="text-justify mb-5">
            {isHibah
              ? "Demikian surat pernyataan Pemberian/Hibah ini kami buat dan kami tanda tangani bersama dihadapan 2 (dua) orang saksi yang tersebut namanya dibawah ini untuk dipergunakan seperlunya dan sebagai bukti dikemudian hari."
              : isJualBeli
              ? "Demikian Pernyataan Pengalihan Hak Milik tanah ini kami buat dan kami tanda tangani bersama dihadapan 2 (dua) orang Saksi yang tersebut namanya dibawah ini untuk dipergunakan seperlunya dan sebagai bukti dikemudian hari."
              : "Demikian surat pernyataan Ahli Waris ini kami buat dan kami tanda tangani bersama dihadapan 2 (dua) orang saksi yang tersebut namanya dibawah ini untuk dipergunakan seperlunya dan sebagai bukti dikemudian hari."}
          </p>

          {/* TANDA TANGAN PIHAK */}
          <div className="text-right mb-2">Batetangnga, {tanggalSurat}</div>

          <table className="w-full text-center mb-6 text-[13px]">
            <tbody>
              <tr>
                <td className="w-1/2 align-top">
                  <div>Pihak Kedua</div>
                  <div>
                    {isHibah
                      ? "Yang Menerima Hibah,"
                      : isJualBeli
                      ? "Yang Menerima Pengoperan,"
                      : "Ahli Waris,"}
                  </div>
                  <div className="h-16" />
                  <div className="font-bold uppercase">{p2Nama}</div>
                </td>
                <td className="w-1/2 align-top">
                  <div>Pihak Pertama</div>
                  <div>
                    {isHibah
                      ? "Yang Memberikan Hibah,"
                      : isJualBeli
                      ? "Yang Melakukan Pengoperan,"
                      : "Pihak Pertama,"}
                  </div>
                  <div className="h-16 flex items-center justify-start pl-6">
                    <div
                      style={{
                        border: "1px solid #000",
                        padding: "3px 8px",
                        fontSize: "10px",
                        lineHeight: "1.25",
                        textAlign: "center",
                        display: "inline-block",
                      }}
                    >
                      <div>Materai</div>
                      <div>Rp. 10000,-</div>
                    </div>
                  </div>
                  <div className="font-bold uppercase">{p1Nama}</div>
                </td>
              </tr>
            </tbody>
          </table>

          {/* SAKSI-SAKSI */}
          <div className="text-center mb-10">Saksi-Saksi :</div>
          <table className="w-full text-center mb-6 text-[13px]">
            <tbody>
              <tr>
                <td className="w-1/2 font-bold uppercase">
                  1. {raw.saksi1_nama || "........................"}
                </td>
                <td className="w-1/2 font-bold uppercase">
                  2. {raw.saksi2_nama || "........................"}
                </td>
              </tr>
            </tbody>
          </table>

          {/* DIKETAHUI KEPALA DESA (POSISI KANAN SESUAI CONTOH) */}
          <table className="w-full text-[13px]">
            <tbody>
              <tr>
                <td className="w-1/2" />
                <td className="w-1/2 align-top">
                  <table className="w-full text-left text-[13px]">
                    <tbody>
                      <tr>
                        <td className="w-16 py-0">Nomor</td>
                        <td className="w-3 py-0">:</td>
                        <td className="py-0">{nomorSurat}</td>
                      </tr>
                      <tr>
                        <td className="py-0">Tanggal</td>
                        <td className="py-0">:</td>
                        <td className="py-0">{tanggalSurat}</td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="text-center mt-1">
                    <div>Diketahui Oleh</div>
                    <div>Kepala Desa Batetangnga</div>
                    <div className="h-16" />
                    <div className="font-bold underline uppercase">
                      {kepalaDesa}
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
            </>
          )}
        </div>

        <div className="no-print flex flex-wrap justify-end gap-2 mt-6 pt-4 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-100 text-xs font-semibold"
          >
            Tutup
          </button>
          <button
            onClick={handleDownloadWord}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
          >
            📥 Download Word (.doc)
          </button>
          <button
            onClick={handlePrintPdf}
            className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            🖨️ Print / Simpan PDF
          </button>
        </div>
      </div>
    </div>
  );
}
