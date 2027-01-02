"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  UploadCloud,
  ExternalLink,
  Trash2,
  CheckCircle2,
  RefreshCw,
  HardDrive,
  Printer,
  Users,
  FileCheck2,
  Send,
  Calendar,
  X,
  AlertTriangle,
} from "lucide-react";
import {
  LAYANAN_CONFIG,
  PendaftaranRow,
  STATUS_CONFIG,
  StatusBerkas,
  UploadRow,
} from "@/types/pendaftaran";
import {
  deleteUploadedFile,
  getAllUploadedFiles,
  updateStatus,
  uploadMultipleFiles,
} from "@/lib/api";
import { formatTanggalIndo, formatTanggalLengkap } from "@/lib/utils";
import { escapeHtml, printHtmlDocument } from "@/lib/printHelper";

interface FilesTabProps {
  pendaftaranList: PendaftaranRow[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  onRefreshRow?: (id: string) => Promise<void> | void;
}

const JENIS_DOKUMEN_LIST = [
  "KK",
  "KTP PEMBERI HIBAH",
  "KTP PENERIMA HIBAH",
  "KTP PENJUAL",
  "KTP PEMBELI",
  "KTP AHLI WARIS",
  "BUKTI BAYAR",
  "SURAT KEMATIAN",
  "DOKUMEN LAIN",
];

function formatTanggalWaktu(iso: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getLocalDateKey(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

interface GroupedPemohonUpload {
  regId: string;
  pemohon: PendaftaranRow | null;
  files: UploadRow[];
  latestUploadAt: string;
  earliestUploadAt: string;
}

export default function FilesTab({
  pendaftaranList,
  onSuccess,
  onError,
  onRefreshRow,
}: FilesTabProps) {
  const [files, setFiles] = useState<UploadRow[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [viewMode, setViewMode] = useState<"grouped" | "flat" | "empty_sent">("grouped");
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Form Upload Baru Berdasarkan ID Pemohon
  const [uploadRegId, setUploadRegId] = useState("");
  const [jenisUpload, setJenisUpload] = useState("KK");
  const [pickedFiles, setPickedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);

  const pendaftaranMap = useMemo(() => {
    const m: Record<string, PendaftaranRow> = {};
    for (const p of pendaftaranList) {
      m[p.id.trim().toUpperCase()] = p;
    }
    return m;
  }, [pendaftaranList]);

  const matchedPemohon = useMemo(() => {
    const q = uploadRegId.trim().toUpperCase();
    if (!q) return null;
    if (pendaftaranMap[q]) return pendaftaranMap[q];
    if (q.length >= 3) {
      return (
        pendaftaranList.find(
          (p) =>
            p.id.toUpperCase().includes(q) ||
            p.nama.toUpperCase() === q
        ) || null
      );
    }
    return null;
  }, [uploadRegId, pendaftaranList, pendaftaranMap]);

  async function loadFiles() {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await getAllUploadedFiles("");
      setFiles(list);
      setHasLoaded(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal memuat file";
      setLoadError(msg);
      onError(msg);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    const targetId = matchedPemohon?.id || uploadRegId.trim().toUpperCase();
    if (!targetId) {
      onError("Masukkan ID Pemohon terlebih dahulu (contoh: REG-215568)!");
      return;
    }
    if (pickedFiles.length === 0) {
      onError("Pilih minimal 1 file PDF atau gambar untuk diupload!");
      return;
    }

    setUploading(true);
    try {
      const saved = await uploadMultipleFiles(
        pickedFiles.map((file) => ({ file, jenisUpload })),
        targetId
      );
      const isDrive = saved.some((s) =>
        (s.file_url || "").includes("drive.google.com")
      );
      onSuccess(
        isDrive
          ? `${saved.length} file tersimpan di Google Drive & link dicatat ke Supabase (${targetId})!`
          : `${saved.length} file tersimpan & link dicatat ke Supabase (${targetId})!`
      );
      setPickedFiles([]);
      loadFiles();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal mengupload file");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(f: UploadRow) {
    if (!confirm(`Yakin hapus file "${f.file_name}"?`)) return;
    try {
      await deleteUploadedFile(f.id, f.storage_path, f.id_registrasi);
      onSuccess("File berhasil dihapus");
      loadFiles();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal menghapus file");
    }
  }

  async function handleQuickStatusChange(
    regId: string,
    newStatus: StatusBerkas
  ) {
    const pemohon = pendaftaranMap[regId.trim().toUpperCase()];
    const targetId = pemohon?.id || regId.trim();
    setUpdatingId(regId);
    try {
      await updateStatus(targetId, newStatus, pemohon?.catatan_admin || "");
      if (onRefreshRow) {
        await onRefreshRow(targetId);
      }
      onSuccess(
        `Status ${pemohon ? pemohon.nama : targetId} diubah menjadi "${STATUS_CONFIG[newStatus].label}"`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal mengubah status");
    } finally {
      setUpdatingId(null);
    }
  }

  // Filter file-level berdasarkan pencarian (ID / Nama / Nama File / Jenis) & tanggal
  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return files.filter((f) => {
      const pemohon = pendaftaranMap[f.id_registrasi.trim().toUpperCase()];
      if (q) {
        const hay = [
          f.id_registrasi,
          pemohon?.nama || "",
          pemohon?.data_raw?.dusun || "",
          f.jenis_upload,
          f.file_name,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterStatus !== "all") {
        const st = pemohon?.status_berkas || "";
        if (st !== filterStatus) return false;
      }
      if (dateFrom || dateTo) {
        const dKey = getLocalDateKey(f.created_at);
        if (!dKey) return false;
        if (dateFrom && dKey < dateFrom) return false;
        if (dateTo && dKey > dateTo) return false;
      }
      return true;
    });
  }, [files, searchQuery, filterStatus, dateFrom, dateTo, pendaftaranMap]);

  // Daftar pemohon berstatus DIKIRIM_KE_PERTANAHAN yang belum punya file upload sama sekali
  // Hanya dihitung setelah data upload berhasil dimuat penuh agar tidak terjadi false positive
  const sentWithoutFilesAll = useMemo(() => {
    if (!hasLoaded || loadError) return [];
    const uploadedIds = new Set<string>();
    for (const f of files) {
      uploadedIds.add(f.id_registrasi.trim().toUpperCase());
    }
    return pendaftaranList.filter(
      (p) =>
        p.status_berkas === "DIKIRIM_KE_PERTANAHAN" &&
        !uploadedIds.has(p.id.trim().toUpperCase())
    );
  }, [files, pendaftaranList, hasLoaded, loadError]);

  const filteredSentWithoutFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sentWithoutFilesAll.filter((p) => {
      if (q) {
        const hay = [p.id, p.nama, p.data_raw?.dusun || "", p.hp || ""]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (dateFrom || dateTo) {
        const dKey = getLocalDateKey(p.last_updated || p.created_at);
        if (!dKey) return false;
        if (dateFrom && dKey < dateFrom) return false;
        if (dateTo && dKey > dateTo) return false;
      }
      return true;
    });
  }, [sentWithoutFilesAll, searchQuery, dateFrom, dateTo]);

  // Group per pemohon
  const groupedPemohon = useMemo<GroupedPemohonUpload[]>(() => {
    const map = new Map<string, GroupedPemohonUpload>();
    for (const f of filteredFiles) {
      const key = f.id_registrasi.trim().toUpperCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          regId: f.id_registrasi.trim(),
          pemohon: pendaftaranMap[key] || null,
          files: [f],
          latestUploadAt: f.created_at,
          earliestUploadAt: f.created_at,
        });
      } else {
        existing.files.push(f);
        if (f.created_at > existing.latestUploadAt) {
          existing.latestUploadAt = f.created_at;
        }
        if (f.created_at < existing.earliestUploadAt) {
          existing.earliestUploadAt = f.created_at;
        }
      }
    }

    // Jika filter status sedang memilih DIKIRIM_KE_PERTANAHAN (tanpa filter tanggal upload),
    // ikutkan juga yang dokumennya kosong agar tidak tersembunyi
    if (filterStatus === "DIKIRIM_KE_PERTANAHAN" && !dateFrom && !dateTo) {
      for (const p of filteredSentWithoutFiles) {
        const key = p.id.trim().toUpperCase();
        if (!map.has(key)) {
          map.set(key, {
            regId: p.id,
            pemohon: p,
            files: [],
            latestUploadAt: p.last_updated || p.created_at || "",
            earliestUploadAt: p.created_at || "",
          });
        }
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      b.latestUploadAt.localeCompare(a.latestUploadAt)
    );
  }, [
    filteredFiles,
    pendaftaranMap,
    filterStatus,
    dateFrom,
    dateTo,
    filteredSentWithoutFiles,
  ]);

  // Ringkasan global (dari seluruh file yang ada)
  const summary = useMemo(() => {
    const uniqueReg = new Set<string>();
    const sentReg = new Set<string>();
    for (const f of files) {
      const key = f.id_registrasi.trim().toUpperCase();
      uniqueReg.add(key);
      const p = pendaftaranMap[key];
      if (p?.status_berkas === "DIKIRIM_KE_PERTANAHAN") {
        sentReg.add(key);
      }
    }
    return {
      totalPemohon: uniqueReg.size,
      totalFiles: files.length,
      totalDikirimDenganFile: sentReg.size,
      totalDikirimKosong: sentWithoutFilesAll.length,
    };
  }, [files, pendaftaranMap, sentWithoutFilesAll]);

  const hasActiveFilter =
    searchQuery.trim() !== "" ||
    filterStatus !== "all" ||
    dateFrom !== "" ||
    dateTo !== "";

  function resetFilters() {
    setSearchQuery("");
    setFilterStatus("all");
    setDateFrom("");
    setDateTo("");
  }

  function handlePrintReport() {
    const filterParts: string[] = [];
    if (viewMode !== "empty_sent" && filterStatus !== "all") {
      const cfg = STATUS_CONFIG[filterStatus as StatusBerkas];
      filterParts.push(`Status: ${cfg ? cfg.label : filterStatus}`);
    }
    if (dateFrom || dateTo) {
      filterParts.push(
        `Tanggal: ${dateFrom || "..."} s/d ${dateTo || "..."}`
      );
    }
    if (searchQuery.trim()) {
      filterParts.push(`Pencarian: "${searchQuery.trim()}"`);
    }
    const filterDesc =
      filterParts.length > 0 ? filterParts.join(" • ") : "Semua Data";

    const rowsHtml =
      viewMode === "empty_sent"
        ? filteredSentWithoutFiles
            .map((p, idx) => {
              const lay = LAYANAN_CONFIG[p.layanan] || LAYANAN_CONFIG.HIBAH;
              const st =
                STATUS_CONFIG[p.status_berkas] || STATUS_CONFIG.PENDING;
              return `<tr>
                <td align="center">${idx + 1}</td>
                <td>
                  <b>${escapeHtml(p.nama)}</b><br/>
                  <span style="font-family:monospace;font-size:8pt;color:#4338ca;">${escapeHtml(p.id)}</span>
                  ${p.hp ? `<br/><span style="font-size:8pt;color:#475569;">HP: ${escapeHtml(p.hp)}</span>` : ""}
                </td>
                <td>
                  ${escapeHtml(lay.label)}
                  ${p.data_raw?.dusun ? `<br/><span style="font-size:8pt;color:#475569;">Dusun ${escapeHtml(p.data_raw.dusun)}</span>` : ""}
                </td>
                <td><span style="color:#b91c1c;font-weight:bold;">0 File (Dokumen Kosong)</span></td>
                <td style="white-space:nowrap;">${escapeHtml(formatTanggalWaktu(p.last_updated || p.created_at))}</td>
                <td align="center"><b>${escapeHtml(st.label)}</b></td>
              </tr>`;
            })
            .join("")
        : viewMode === "grouped"
        ? groupedPemohon
            .map((g, idx) => {
              const p = g.pemohon;
              const lay = p
                ? LAYANAN_CONFIG[p.layanan] || LAYANAN_CONFIG.HIBAH
                : null;
              const st = p
                ? STATUS_CONFIG[p.status_berkas] || STATUS_CONFIG.PENDING
                : null;
              const docsList =
                g.files.length === 0
                  ? `<span style="color:#b91c1c;font-weight:bold;">0 File (Dokumen Kosong)</span>`
                  : g.files
                      .map(
                        (f) =>
                          `<div style="margin-bottom:2px;">• <b>[${escapeHtml(f.jenis_upload)}]</b> ${escapeHtml(f.file_name)} <span style="color:#64748b;">(${escapeHtml(formatTanggalWaktu(f.created_at))})</span></div>`
                      )
                      .join("");

              return `<tr>
                <td align="center">${idx + 1}</td>
                <td>
                  <b>${escapeHtml(p ? p.nama : "-")}</b><br/>
                  <span style="font-family:monospace;font-size:8pt;color:#4338ca;">${escapeHtml(g.regId)}</span>
                  ${p?.hp ? `<br/><span style="font-size:8pt;color:#475569;">HP: ${escapeHtml(p.hp)}</span>` : ""}
                </td>
                <td>
                  ${lay ? escapeHtml(lay.label) : "-"}
                  ${p?.data_raw?.dusun ? `<br/><span style="font-size:8pt;color:#475569;">Dusun ${escapeHtml(p.data_raw.dusun)}</span>` : ""}
                </td>
                <td>${docsList}</td>
                <td style="white-space:nowrap;">${
                  g.files.length === 0
                    ? `<span style="color:#64748b;">Update: ${escapeHtml(formatTanggalWaktu(g.latestUploadAt))}</span>`
                    : escapeHtml(formatTanggalWaktu(g.latestUploadAt))
                }</td>
                <td align="center"><b>${st ? escapeHtml(st.label) : "-"}</b></td>
              </tr>`;
            })
            .join("")
        : filteredFiles
            .map((f, idx) => {
              const p = pendaftaranMap[f.id_registrasi.trim().toUpperCase()];
              const st = p
                ? STATUS_CONFIG[p.status_berkas] || STATUS_CONFIG.PENDING
                : null;
              return `<tr>
                <td align="center">${idx + 1}</td>
                <td>
                  <b>${escapeHtml(p ? p.nama : "-")}</b><br/>
                  <span style="font-family:monospace;font-size:8pt;color:#4338ca;">${escapeHtml(f.id_registrasi)}</span>
                </td>
                <td>${escapeHtml(f.jenis_upload)}</td>
                <td>${escapeHtml(f.file_name)}</td>
                <td style="white-space:nowrap;">${escapeHtml(formatTanggalWaktu(f.created_at))}</td>
                <td align="center"><b>${st ? escapeHtml(st.label) : "-"}</b></td>
              </tr>`;
            })
            .join("");

    const theadHtml =
      viewMode === "empty_sent"
        ? `<tr>
            <th width="30" style="text-align:center;">No</th>
            <th width="160">Nama & ID Pemohon</th>
            <th width="105">Layanan & Dusun</th>
            <th>Keterangan Dokumen</th>
            <th width="120">Update Terakhir</th>
            <th width="125" style="text-align:center;">Status Berkas</th>
          </tr>`
        : viewMode === "grouped"
        ? `<tr>
            <th width="30" style="text-align:center;">No</th>
            <th width="160">Nama & ID Pemohon</th>
            <th width="105">Layanan & Dusun</th>
            <th>Dokumen Berhasil Terupload</th>
            <th width="115">Upload Terbaru</th>
            <th width="120" style="text-align:center;">Status Berkas</th>
          </tr>`
        : `<tr>
            <th width="30" style="text-align:center;">No</th>
            <th width="160">Nama & ID Pemohon</th>
            <th width="110">Jenis Dokumen</th>
            <th>Nama File</th>
            <th width="120">Tanggal Upload</th>
            <th width="120" style="text-align:center;">Status Berkas</th>
          </tr>`;

    const reportTitle =
      viewMode === "empty_sent"
        ? "DAFTAR BERKAS TERKIRIM KE PERTANAHAN YANG DOKUMENNYA KOSONG"
        : "REKAP DOKUMEN BERKAS YANG BERHASIL TERUPLOAD";

    const footerText =
      viewMode === "empty_sent"
        ? `Total: ${filteredSentWithoutFiles.length} berkas tanpa file dokumen`
        : `Total: ${groupedPemohon.length} pemohon • ${filteredFiles.length} file terupload`;

    const docHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Rekap Dokumen Terupload</title>
    <style>
      @page { size: A4 landscape; margin: 10mm; }
      body { font-family: Arial, sans-serif; font-size: 9pt; color: #111; margin: 0; }
      h2 { text-align: center; margin: 0 0 4px 0; font-size: 13pt; }
      p.sub { text-align: center; margin: 0 0 12px 0; font-size: 8.5pt; color: #475569; }
      table { width: 100%; border-collapse: collapse; }
      thead { display: table-header-group; }
      th { background: #1e293b; color: #fff; padding: 6px; border: 1px solid #334155; font-size: 8pt; text-align: left; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      td { padding: 5px 6px; border: 1px solid #cbd5e1; font-size: 8.5pt; vertical-align: top; }
      tr { page-break-inside: avoid; }
      .footer { margin-top: 10px; font-size: 8.5pt; text-align: right; color: #475569; }
    </style></head><body>
      <h2>${reportTitle}</h2>
      <p class="sub">Desa Batetangnga, Kec. Binuang, Kab. Polewali Mandar • Dicetak: ${escapeHtml(formatTanggalLengkap())} • Filter: ${escapeHtml(filterDesc)}</p>
      <table>
        <thead>${theadHtml}</thead>
        <tbody>${rowsHtml || `<tr><td colspan="6" align="center">Tidak ada data</td></tr>`}</tbody>
      </table>
      <div class="footer">${footerText}</div>
    </body></html>`;

    printHtmlDocument(docHtml);
  }

  return (
    <div className="space-y-5">
      {/* 1. Form Upload File Berdasarkan ID Pemohon */}
      <form
        onSubmit={handleUpload}
        className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 pb-3">
          <div className="p-2 rounded-xl bg-indigo-100 text-indigo-700 shrink-0">
            <UploadCloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Upload Dokumen Berdasarkan ID Pemohon
            </h3>
            <p className="text-[11px] text-slate-500">
              Masukkan <strong>ID Registrasi (`REG-...`)</strong> pemohon, pilih jenis berkas, lalu upload. Link file otomatis tersimpan di Supabase.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
          <div className="md:col-span-4">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              ID Pemohon Surat *
            </label>
            <input
              type="text"
              value={uploadRegId}
              onChange={(e) => setUploadRegId(e.target.value)}
              placeholder="Contoh: REG-215568"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-mono font-bold bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none"
            />
            {matchedPemohon && (
              <div className="mt-1.5 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {matchedPemohon.nama} ({matchedPemohon.id}) •{" "}
                  {matchedPemohon.layanan}
                </span>
              </div>
            )}
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Jenis Dokumen
            </label>
            <select
              value={jenisUpload}
              onChange={(e) => setJenisUpload(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none"
            >
              {JENIS_DOKUMEN_LIST.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Pilih File (PDF / Gambar) *
            </label>
            <input
              type="file"
              multiple
              accept=".pdf,image/*"
              onChange={(e) =>
                setPickedFiles(e.target.files ? Array.from(e.target.files) : [])
              }
              className="w-full text-[11px] text-slate-500 file:mr-2 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-[11px] file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
            />
          </div>

          <div className="md:col-span-2 md:pt-5">
            <button
              type="submit"
              disabled={uploading}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm transition"
            >
              {uploading ? "Mengupload..." : "Upload File"}
            </button>
          </div>
        </div>
      </form>

      {/* 2. Ringkasan Pemohon & Dokumen Terupload */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">
              Pemohon Sudah Upload
            </div>
            <div className="text-xl font-extrabold text-slate-900">
              {summary.totalPemohon} orang
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">
              Total File Terupload
            </div>
            <div className="text-xl font-extrabold text-slate-900">
              {summary.totalFiles} file
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-50 text-cyan-600">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase">
              Terkirim (Ada Dokumen)
            </div>
            <div className="text-xl font-extrabold text-cyan-700">
              {summary.totalDikirimDenganFile} berkas
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setViewMode("empty_sent")}
          className={`text-left rounded-2xl p-4 border shadow-xs flex items-center gap-3 transition ${
            summary.totalDikirimKosong > 0
              ? "bg-amber-50/80 border-amber-300 hover:bg-amber-100/70"
              : "bg-white border-slate-200/80 hover:bg-slate-50"
          }`}
        >
          <div
            className={`p-2.5 rounded-xl ${
              summary.totalDikirimKosong > 0
                ? "bg-amber-200/70 text-amber-800"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-600 uppercase">
              Terkirim (Dokumen Kosong)
            </div>
            <div
              className={`text-xl font-extrabold ${
                summary.totalDikirimKosong > 0
                  ? "text-amber-800"
                  : "text-slate-700"
              }`}
            >
              {!hasLoaded && loading
                ? "..."
                : loadError
                ? "Error"
                : `${summary.totalDikirimKosong} berkas`}
            </div>
          </div>
        </button>
      </div>

      {loadError && (
        <div className="bg-red-50 border border-red-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs text-red-900">
              <div className="font-extrabold">
                Gagal memuat daftar file dokumen terupload
              </div>
              <div className="text-[11px] text-red-700 mt-0.5">
                {loadError}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => loadFiles()}
            className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold shadow-xs transition shrink-0"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {hasLoaded && !loadError && summary.totalDikirimKosong > 0 && viewMode !== "empty_sent" && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900">
              <div className="font-extrabold">
                Ditemukan {summary.totalDikirimKosong} berkas berstatus &ldquo;Berkas dikirim ke Pertanahan&rdquo; tetapi belum memiliki file dokumen terupload!
              </div>
              <div className="text-[11px] text-amber-800 mt-0.5">
                Periksa daftar tersebut untuk mengupload dokumennya atau mengubah statusnya kembali agar tidak terjadi kesalahan.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              resetFilters();
              setViewMode("empty_sent");
            }}
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold shadow-xs transition shrink-0"
          >
            Tampilkan Data Kosong ({summary.totalDikirimKosong})
          </button>
        </div>
      )}

      {/* 3. Filter, Pencarian, Mode Tampilan & Cetak */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap bg-slate-100 p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setViewMode("grouped")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === "grouped"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Per Pemohon ({groupedPemohon.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("flat")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === "flat"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Detail Per File ({filteredFiles.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode("empty_sent")}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === "empty_sent"
                    ? "bg-amber-600 text-white shadow-xs"
                    : summary.totalDikirimKosong > 0
                    ? "text-amber-800 bg-amber-100/80 hover:bg-amber-200/70"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Terkirim tapi Dokumen Kosong ({filteredSentWithoutFiles.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrintReport}
                disabled={
                  viewMode === "empty_sent"
                    ? filteredSentWithoutFiles.length === 0
                    : viewMode === "grouped"
                    ? groupedPemohon.length === 0
                    : filteredFiles.length === 0
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak Laporan
              </button>
              <button
                type="button"
                onClick={() => loadFiles()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
            <div className="md:col-span-4 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama pemohon, ID, dusun, atau file..."
                className="w-full bg-transparent text-xs outline-none"
              />
            </div>

            <div className="md:col-span-3">
              <select
                disabled={viewMode === "empty_sent"}
                value={viewMode === "empty_sent" ? "DIKIRIM_KE_PERTANAHAN" : filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                title={
                  viewMode === "empty_sent"
                    ? "Tab ini khusus menampilkan status Berkas dikirim ke Pertanahan"
                    : "Filter berdasarkan status berkas"
                }
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold outline-none focus:border-indigo-500 disabled:opacity-60"
              >
                <option value="all">Semua Status Berkas</option>
                {(Object.keys(STATUS_CONFIG) as StatusBerkas[]).map((k) => (
                  <option key={k} value={k}>
                    {STATUS_CONFIG[k].emoji} {STATUS_CONFIG[k].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4 flex items-center gap-1.5">
              <div className="flex items-center gap-1 flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  title="Dari tanggal upload"
                  className="w-full bg-transparent text-[11px] outline-none"
                />
              </div>
              <span className="text-[11px] text-slate-400 font-bold">s/d</span>
              <div className="flex items-center gap-1 flex-1 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  title="Sampai tanggal upload"
                  className="w-full bg-transparent text-[11px] outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-1 flex justify-end">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  title="Reset filter"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold"
                >
                  <X className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 4. Tabel Data */}
        {viewMode === "grouped" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-slate-200 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-3.5 w-10 text-center">No</th>
                  <th className="py-3 px-3.5">Pemohon & ID</th>
                  <th className="py-3 px-3.5">Dokumen Berhasil Terupload</th>
                  <th className="py-3 px-3.5">Tanggal Upload</th>
                  <th className="py-3 px-3.5">Status Berkas & Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-slate-400">
                      ⏳ Memuat daftar dokumen terupload...
                    </td>
                  </tr>
                ) : groupedPemohon.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-slate-400">
                      📭 Tidak ada dokumen terupload yang cocok dengan filter
                    </td>
                  </tr>
                ) : (
                  groupedPemohon.map((g, idx) => {
                    const p = g.pemohon;
                    const lay = p
                      ? LAYANAN_CONFIG[p.layanan] || LAYANAN_CONFIG.HIBAH
                      : null;
                    const currentStatus: StatusBerkas =
                      p?.status_berkas || "PENDING";
                    const stCfg =
                      STATUS_CONFIG[currentStatus] || STATUS_CONFIG.PENDING;
                    const isUpdating = updatingId === g.regId;

                    return (
                      <tr
                        key={g.regId}
                        className="hover:bg-slate-50/80 align-top"
                      >
                        <td className="py-3 px-3.5 text-center font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3.5 min-w-[180px]">
                          <div className="font-extrabold text-slate-900 text-xs">
                            {p ? p.nama : "(Pemohon tidak ditemukan)"}
                          </div>
                          <div className="font-mono font-bold text-[11px] text-indigo-600 mt-0.5">
                            {g.regId}
                          </div>
                          {p && (
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              {lay && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${lay.badgeClass}`}
                                >
                                  {lay.emoji} {lay.label}
                                </span>
                              )}
                              {p.data_raw?.dusun && (
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                  📍 {p.data_raw.dusun}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3.5 min-w-[290px]">
                          {g.files.length === 0 ? (
                            <div className="flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                              <span className="text-[11px] font-bold text-red-700 inline-flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                0 File (Dokumen Kosong)
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setUploadRegId(g.regId);
                                  window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold shrink-0"
                              >
                                Upload Dokumen
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              {g.files.map((f) => {
                                const isDrive = (f.file_url || "").includes(
                                  "drive.google.com"
                                );
                                return (
                                  <div
                                    key={f.id}
                                    className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200/70 rounded-xl px-2.5 py-1.5"
                                  >
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-700 text-[10px] font-bold shrink-0">
                                          {f.jenis_upload}
                                        </span>
                                        <span className="font-semibold text-slate-800 truncate max-w-[180px]">
                                          {f.file_name}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-2">
                                        <span>
                                          🕒 {formatTanggalWaktu(f.created_at)}
                                        </span>
                                        <span>
                                          • {isDrive ? "Google Drive" : "Supabase"}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <a
                                        href={f.file_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        title="Lihat file"
                                        className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      </a>
                                      <button
                                        type="button"
                                        onClick={() => handleDelete(f)}
                                        title="Hapus file"
                                        className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {g.files.length === 0 ? (
                            <>
                              <div className="font-bold text-slate-600">
                                Belum ada upload
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Update: {formatTanggalWaktu(g.latestUploadAt)}
                              </div>
                              <div className="mt-1 inline-block px-2 py-0.5 rounded-full bg-red-50 text-red-700 text-[10px] font-bold">
                                0 file
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="font-bold text-slate-800">
                                {formatTanggalIndo(g.latestUploadAt)}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {formatTanggalWaktu(g.latestUploadAt)}
                              </div>
                              <div className="mt-1 inline-block px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                {g.files.length} file
                              </div>
                            </>
                          )}
                        </td>
                        <td className="py-3 px-3.5 min-w-[220px] space-y-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${stCfg.badgeClass}`}
                          >
                            {stCfg.emoji} {stCfg.label}
                          </span>
                          {p && (
                            <div className="space-y-1.5">
                              <select
                                disabled={isUpdating}
                                value={currentStatus}
                                onChange={(e) =>
                                  handleQuickStatusChange(
                                    g.regId,
                                    e.target.value as StatusBerkas
                                  )
                                }
                                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-[11px] font-semibold bg-white focus:border-indigo-500 outline-none disabled:opacity-50"
                              >
                                {(
                                  Object.keys(STATUS_CONFIG) as StatusBerkas[]
                                ).map((k) => (
                                  <option key={k} value={k}>
                                    {STATUS_CONFIG[k].emoji}{" "}
                                    {STATUS_CONFIG[k].label}
                                  </option>
                                ))}
                              </select>
                              {currentStatus !== "DIKIRIM_KE_PERTANAHAN" && (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() =>
                                    handleQuickStatusChange(
                                      g.regId,
                                      "DIKIRIM_KE_PERTANAHAN"
                                    )
                                  }
                                  className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white text-[11px] font-bold transition"
                                >
                                  <Send className="w-3 h-3" />
                                  {isUpdating
                                    ? "Menyimpan..."
                                    : "Tandai Terkirim ke Pertanahan"}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : viewMode === "empty_sent" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-amber-900 text-amber-50 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-3.5 w-10 text-center">No</th>
                  <th className="py-3 px-3.5">Pemohon & ID</th>
                  <th className="py-3 px-3.5">Status Dokumen</th>
                  <th className="py-3 px-3.5">Update Terakhir</th>
                  <th className="py-3 px-3.5">Ubah Status / Upload Dokumen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-slate-400">
                      ⏳ Memuat data...
                    </td>
                  </tr>
                ) : filteredSentWithoutFiles.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-emerald-700 font-semibold">
                      ✅ Tidak ada berkas &ldquo;Dikirim ke Pertanahan&rdquo; yang dokumennya kosong.
                    </td>
                  </tr>
                ) : (
                  filteredSentWithoutFiles.map((p, idx) => {
                    const lay = LAYANAN_CONFIG[p.layanan] || LAYANAN_CONFIG.HIBAH;
                    const stCfg =
                      STATUS_CONFIG[p.status_berkas] || STATUS_CONFIG.PENDING;
                    const isUpdating =
                      updatingId?.trim().toUpperCase() === p.id.trim().toUpperCase();
                    return (
                      <tr key={p.id} className="bg-amber-50/30 hover:bg-amber-50/70 align-top">
                        <td className="py-3 px-3.5 text-center font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3.5 min-w-[180px]">
                          <div className="font-extrabold text-slate-900 text-xs">
                            {p.nama}
                          </div>
                          <div className="font-mono font-bold text-[11px] text-indigo-600 mt-0.5">
                            {p.id}
                          </div>
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${lay.badgeClass}`}
                            >
                              {lay.emoji} {lay.label}
                            </span>
                            {p.data_raw?.dusun && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                📍 {p.data_raw.dusun}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3.5">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-100 text-red-800 border border-red-200 text-[11px] font-bold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            0 File (Dokumen Kosong)
                          </span>
                        </td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="font-bold text-slate-800">
                            {formatTanggalIndo(p.last_updated || p.created_at)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {formatTanggalWaktu(p.last_updated || p.created_at)}
                          </div>
                        </td>
                        <td className="py-3 px-3.5 min-w-[240px] space-y-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${stCfg.badgeClass}`}
                          >
                            {stCfg.emoji} {stCfg.label}
                          </span>
                          <select
                            disabled={isUpdating}
                            value={p.status_berkas}
                            onChange={(e) =>
                              handleQuickStatusChange(
                                p.id,
                                e.target.value as StatusBerkas
                              )
                            }
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-[11px] font-semibold bg-white focus:border-indigo-500 outline-none disabled:opacity-50"
                          >
                            {(Object.keys(STATUS_CONFIG) as StatusBerkas[]).map(
                              (k) => (
                                <option key={k} value={k}>
                                  {STATUS_CONFIG[k].emoji}{" "}
                                  {STATUS_CONFIG[k].label}
                                </option>
                              )
                            )}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadRegId(p.id);
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                            className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition"
                          >
                            <UploadCloud className="w-3.5 h-3.5" />
                            Upload Dokumen Sekarang
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-900 text-slate-200 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-3.5">ID & Pemohon</th>
                  <th className="py-3 px-3.5">Jenis Dokumen</th>
                  <th className="py-3 px-3.5">Nama File & Penyimpanan</th>
                  <th className="py-3 px-3.5">Tanggal Upload</th>
                  <th className="py-3 px-3.5">Status Berkas</th>
                  <th className="py-3 px-3.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-400">
                      ⏳ Memuat daftar file...
                    </td>
                  </tr>
                ) : filteredFiles.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-400">
                      📭 Tidak ada file ditemukan
                    </td>
                  </tr>
                ) : (
                  filteredFiles.map((f) => {
                    const pemohon =
                      pendaftaranMap[f.id_registrasi.trim().toUpperCase()];
                    const isDrive = (f.file_url || "").includes(
                      "drive.google.com"
                    );
                    const currentStatus: StatusBerkas =
                      pemohon?.status_berkas || "PENDING";
                    const isUpdating =
                      updatingId?.trim().toUpperCase() ===
                      f.id_registrasi.trim().toUpperCase();

                    return (
                      <tr key={f.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3.5">
                          <div className="font-mono font-bold text-indigo-600">
                            {f.id_registrasi}
                          </div>
                          <div className="text-[11px] text-slate-700 font-bold">
                            {pemohon ? pemohon.nama : "-"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                            {f.jenis_upload}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5">
                          <div className="font-medium text-slate-800">
                            {f.file_name}
                          </div>
                          <div className="inline-flex items-center gap-1 text-[10px] mt-0.5 font-semibold text-slate-500">
                            <HardDrive className="w-3 h-3" />
                            <span>
                              {isDrive ? "Google Drive" : "Supabase Storage"}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-600 whitespace-nowrap">
                          <div className="font-semibold">
                            {formatTanggalIndo(f.created_at)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {formatTanggalWaktu(f.created_at)}
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 min-w-[190px]">
                          {pemohon ? (
                            <select
                              disabled={isUpdating}
                              value={currentStatus}
                              onChange={(e) =>
                                handleQuickStatusChange(
                                  f.id_registrasi,
                                  e.target.value as StatusBerkas
                                )
                              }
                              className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-[11px] font-semibold bg-white focus:border-indigo-500 outline-none disabled:opacity-50"
                            >
                              {(
                                Object.keys(STATUS_CONFIG) as StatusBerkas[]
                              ).map((k) => (
                                <option key={k} value={k}>
                                  {STATUS_CONFIG[k].emoji}{" "}
                                  {STATUS_CONFIG[k].label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 text-center whitespace-nowrap space-x-1.5">
                          <a
                            href={f.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold"
                          >
                            <ExternalLink className="w-3 h-3" /> Lihat
                          </a>
                          <button
                            type="button"
                            onClick={() => handleDelete(f)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold"
                          >
                            <Trash2 className="w-3 h-3" /> Hapus
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
