"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  RotateCcw,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  Users,
  Edit3,
  Paperclip,
  Printer,
  Trash2,
  CheckSquare,
  LayoutGrid,
  List,
  MapPin,
  Phone,
  ArrowUpDown,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
} from "lucide-react";
import {
  DUSUN_LIST,
  JENIS_TANAH_LIST,
  LAYANAN_CONFIG,
  PendaftaranRow,
  STATUS_CONFIG,
} from "@/types/pendaftaran";
import {
  formatTanggalIndo,
  getPihakPertama,
  isDataLengkap,
} from "@/lib/utils";

interface DataTableTabProps {
  data: PendaftaranRow[];
  loading: boolean;
  onRefresh: () => void;
  onOpenStatus: (row: PendaftaranRow) => void;
  onOpenEdit: (id: string) => void;
  onOpenFiles: (id: string) => void;
  onOpenCetak: (row: PendaftaranRow) => void;
  onOpenPesan: (row: PendaftaranRow) => void;
  onOpenBulkPesan: () => void;
  onDelete: (id: string) => void;
  onOpenRekap: () => void;
  onOpenTabelKosong: () => void;
  onOpenGroupByNik: () => void;
}

type SortKey =
  | "created_at_desc"
  | "created_at_asc"
  | "nama_asc"
  | "id_desc"
  | "status_asc";

export default function DataTableTab({
  data,
  loading,
  onRefresh,
  onOpenStatus,
  onOpenEdit,
  onOpenFiles,
  onOpenCetak,
  onOpenPesan,
  onOpenBulkPesan,
  onDelete,
  onOpenRekap,
  onOpenTabelKosong,
  onOpenGroupByNik,
}: DataTableTabProps) {
  const [viewMode, setViewMode] = useState<"table" | "grid">(() =>
    typeof window !== "undefined" && window.innerWidth < 1024 ? "grid" : "table"
  );
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterDusun, setFilterDusun] = useState("all");
  const [filterJenisTanah, setFilterJenisTanah] = useState("all");
  const [sortBy, setSortBy] = useState<SortKey>("created_at_desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const statusCounts = useMemo(() => {
    const counts = {
      all: data.length,
      PENDING: 0,
      SUDAH_DIUKUR: 0,
      DIKIRIM_KE_PERTANAHAN: 0,
      DIPROSES: 0,
      SELESAI: 0,
      DITOLAK: 0,
      TMS: 0,
    };
    for (const r of data) {
      if (counts[r.status_berkas] !== undefined) {
        counts[r.status_berkas]++;
      }
    }
    return counts;
  }, [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.filter((r) => {
      if (filterType !== "all" && r.layanan !== filterType) return false;
      if (filterStatus !== "all" && r.status_berkas !== filterStatus) return false;
      if (filterDusun !== "all" && (r.data_raw?.dusun || "") !== filterDusun)
        return false;
      if (
        filterJenisTanah !== "all" &&
        (r.data_raw?.jenis_tanah || "") !== filterJenisTanah
      )
        return false;

      if (q) {
        const raw = r.data_raw || {};
        const hit =
          r.id.toLowerCase().includes(q) ||
          r.nama.toLowerCase().includes(q) ||
          (r.hp || "").toLowerCase().includes(q) ||
          (raw.nik || "").toLowerCase().includes(q) ||
          (raw._nomorSuratTercetak || "").toLowerCase().includes(q) ||
          (raw.alamat_tanah || "").toLowerCase().includes(q) ||
          (raw.dusun || "").toLowerCase().includes(q) ||
          getPihakPertama(r).toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "created_at_desc") {
        return (b.created_at || "").localeCompare(a.created_at || "");
      }
      if (sortBy === "created_at_asc") {
        return (a.created_at || "").localeCompare(b.created_at || "");
      }
      if (sortBy === "nama_asc") {
        return (a.nama || "").localeCompare(b.nama || "", "id");
      }
      if (sortBy === "id_desc") {
        return b.id.localeCompare(a.id);
      }
      return a.status_berkas.localeCompare(b.status_berkas);
    });

    return list;
  }, [
    data,
    search,
    filterType,
    filterStatus,
    filterDusun,
    filterJenisTanah,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedData = filtered.slice(startIdx, startIdx + pageSize);

  const hasActiveFilter =
    search.trim() !== "" ||
    filterType !== "all" ||
    filterStatus !== "all" ||
    filterDusun !== "all" ||
    filterJenisTanah !== "all";

  function resetFilters() {
    setSearch("");
    setFilterType("all");
    setFilterStatus("all");
    setFilterDusun("all");
    setFilterJenisTanah("all");
    setPage(1);
  }

  function getTanahBadgeClass(jt: string) {
    if (jt === "Pekarangan")
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    if (jt === "Kebun")
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    if (jt === "Sawah")
      return "bg-sky-50 text-sky-700 ring-1 ring-sky-200";
    return "bg-slate-100 text-slate-500";
  }

  return (
    <div className="space-y-4">
      {/* 1. Segmented Status Tabs + View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-xs">
          {[
            { val: "all", label: "Semua", count: statusCounts.all, dot: "bg-indigo-500" },
            { val: "PENDING", label: "Pending", count: statusCounts.PENDING, dot: "bg-amber-500" },
            { val: "SUDAH_DIUKUR", label: "Sudah Diukur", count: statusCounts.SUDAH_DIUKUR, dot: "bg-violet-500" },
            { val: "DIKIRIM_KE_PERTANAHAN", label: "Berkas dikirim ke Pertanahan", count: statusCounts.DIKIRIM_KE_PERTANAHAN, dot: "bg-cyan-500" },
            { val: "DIPROSES", label: "Diproses", count: statusCounts.DIPROSES, dot: "bg-blue-500" },
            { val: "SELESAI", label: "Selesai", count: statusCounts.SELESAI, dot: "bg-emerald-500" },
            { val: "DITOLAK", label: "Ditolak", count: statusCounts.DITOLAK, dot: "bg-red-500" },
          ].map((tab) => {
            const active = filterStatus === tab.val;
            return (
              <button
                key={tab.val}
                onClick={() => {
                  setFilterStatus(tab.val);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${tab.dot}`} />
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* View Mode Switcher */}
        <div className="inline-flex items-center bg-white p-1 rounded-xl border border-slate-200/80 shadow-xs">
          <button
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              viewMode === "table"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Tabel</span>
          </button>
          <button
            onClick={() => setViewMode("grid")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              viewMode === "grid"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Kartu</span>
          </button>
        </div>
      </div>

      {/* 2. Modern Search, Filters & Export Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          {/* Search Input */}
          <div className="md:col-span-4 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/15 transition">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, ID, NIK, dusun, no. surat..."
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 outline-none"
            />
          </div>

          {/* Filter Dropdowns */}
          <div className="md:col-span-8 flex flex-wrap gap-2 items-center">
            <select
              value={filterType}
              onChange={(e) => {
                setFilterType(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 hover:bg-white font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="all">Semua Layanan</option>
              <option value="HIBAH">🎁 Hibah</option>
              <option value="JUALBELI">🤝 Jual Beli</option>
              <option value="AHLIWARIS">👨‍👩‍👧 Ahli Waris</option>
            </select>

            <select
              value={filterDusun}
              onChange={(e) => {
                setFilterDusun(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 hover:bg-white font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="all">Semua Dusun</option>
              {DUSUN_LIST.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={filterJenisTanah}
              onChange={(e) => {
                setFilterJenisTanah(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 hover:bg-white font-semibold text-slate-700 outline-none focus:border-indigo-500"
            >
              <option value="all">Semua Jenis Tanah</option>
              {JENIS_TANAH_LIST.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center gap-1 px-2.5 py-2 border border-slate-200 rounded-xl bg-slate-50 text-xs font-semibold text-slate-700">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="bg-transparent outline-none cursor-pointer"
              >
                <option value="created_at_desc">Terbaru</option>
                <option value="created_at_asc">Terlama</option>
                <option value="nama_asc">Nama A–Z</option>
                <option value="id_desc">ID Terbaru</option>
                <option value="status_asc">Status</option>
              </select>
            </div>

            {hasActiveFilter && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            )}

            <button
              onClick={onRefresh}
              className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>

        {/* Report / Utility Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-1">
            Laporan & Cetak:
          </span>
          <button
            onClick={onOpenRekap}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 ring-1 ring-violet-200 text-xs font-bold transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Rekap Alamat / Dusun
          </button>
          <button
            onClick={onOpenTabelKosong}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 ring-1 ring-pink-200 text-xs font-bold transition"
          >
            <FileText className="w-3.5 h-3.5" /> Tabel Pengukuran PDF
          </button>
          <button
            onClick={onOpenGroupByNik}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 ring-1 ring-indigo-200 text-xs font-bold transition"
          >
            <Users className="w-3.5 h-3.5" /> Group by NIK / Nama
          </button>
          <button
            onClick={onOpenBulkPesan}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
          >
            <MessageCircle className="w-3.5 h-3.5" /> Kirim Pesan Pengingat
          </button>

          <span className="ml-auto text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
            {filtered.length} berkas ditemukan
          </span>
        </div>
      </div>

      {/* 3. Content: Modern Compact Table (Zero Horizontal Scroll) OR Card Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center text-slate-400 text-xs">
          <div className="w-8 h-8 border-3 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-3" />
          Memuat data pendaftaran dari Supabase...
        </div>
      ) : pagedData.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center">
          <div className="text-3xl mb-2">📭</div>
          <div className="text-sm font-bold text-slate-700">
            Tidak ada berkas yang cocok
          </div>
          <div className="text-xs text-slate-400 mt-1">
            Coba ubah kata kunci pencarian atau reset filter di atas.
          </div>
        </div>
      ) : viewMode === "table" ? (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-slate-900 text-slate-200 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-3 px-3.5">Berkas & Layanan</th>
                  <th className="py-3 px-3.5">Pemohon & Pihak I</th>
                  <th className="py-3 px-3.5">Tanah & Lokasi</th>
                  <th className="py-3 px-3.5">No. Surat & Kelengkapan</th>
                  <th className="py-3 px-3.5 text-center">Status</th>
                  <th className="py-3 px-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pagedData.map((item) => {
                  const lay =
                    LAYANAN_CONFIG[item.layanan] || LAYANAN_CONFIG.HIBAH;
                  const st =
                    STATUS_CONFIG[item.status_berkas] || STATUS_CONFIG.PENDING;
                  const raw = item.data_raw || {};
                  const jenisTanah = raw.jenis_tanah || "-";
                  const nomor = raw._nomorSuratTercetak || "";
                  const pihak1 = getPihakPertama(item);
                  const lengkap = isDataLengkap(item);
                  const rowBg =
                    item.status_berkas === "DITOLAK"
                      ? "bg-red-50/60 hover:bg-red-50"
                      : item.status_berkas === "TMS"
                      ? "bg-slate-100/70 hover:bg-slate-100"
                      : "hover:bg-indigo-50/35";

                  return (
                    <tr
                      key={item.id}
                      onClick={() => onOpenEdit(item.id)}
                      className={`${rowBg} cursor-pointer transition-colors group`}
                    >
                      {/* Col 1: Berkas & Layanan */}
                      <td className="py-3 px-3.5 align-top">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-extrabold text-[11px] text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                            {item.id}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${lay.badgeClass}`}
                          >
                            {lay.emoji} {lay.label}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatTanggalIndo(item.created_at)}
                          </span>
                        </div>
                      </td>

                      {/* Col 2: Pemohon & Pihak I */}
                      <td className="py-3 px-3.5 align-top">
                        <div className="font-bold text-slate-900 text-[13px] leading-snug">
                          {item.nama}
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{item.hp || "-"}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-1 truncate max-w-[220px]">
                          <span className="text-slate-400">Pihak I:</span>{" "}
                          <span className="font-semibold">{pihak1}</span>
                        </div>
                      </td>

                      {/* Col 3: Tanah & Lokasi */}
                      <td className="py-3 px-3.5 align-top">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getTanahBadgeClass(
                              jenisTanah
                            )}`}
                          >
                            {jenisTanah !== "-" ? jenisTanah : "Belum diisi"}
                          </span>
                          {raw.luas_tanah && (
                            <span className="text-[11px] font-bold text-slate-700">
                              ± {raw.luas_tanah} M²
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-700 flex items-center gap-1 mt-1">
                          <MapPin className="w-3 h-3 text-indigo-500 shrink-0" />
                          <span className="truncate max-w-[180px]">
                            {raw.dusun || "-"}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[200px]">
                          {raw.alamat_tanah || raw.alamat || "-"}
                        </div>
                      </td>

                      {/* Col 4: No Surat & Catatan */}
                      <td className="py-3 px-3.5 align-top">
                        {nomor ? (
                          <div className="font-mono text-[11px] font-bold text-indigo-700 bg-indigo-50/70 px-2 py-0.5 rounded inline-block">
                            {nomor}
                          </div>
                        ) : (
                          <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded inline-block">
                            Belum bernomor
                          </span>
                        )}
                        <div className="mt-1.5 flex items-start gap-1 text-[10px]">
                          {lengkap ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                              Siap cetak
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <AlertCircle className="w-3 h-3 text-amber-500 shrink-0" />
                              <span className="line-clamp-1 max-w-[170px]">
                                {item.catatan_admin || "Data belum lengkap"}
                              </span>
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Col 5: Status */}
                      <td className="py-3 px-3.5 align-middle text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border whitespace-nowrap ${st.badgeClass}`}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{ backgroundColor: st.color }}
                          />
                          {st.label}
                        </span>
                      </td>

                      {/* Col 6: Aksi */}
                      <td
                        className="py-3 px-3.5 align-middle text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl">
                          <button
                            onClick={() => onOpenStatus(item)}
                            title="Ubah Status"
                            className="p-1.5 rounded-lg hover:bg-amber-100 text-amber-700 transition"
                          >
                            <CheckSquare className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onOpenEdit(item.id)}
                            title="Edit Data"
                            className="p-1.5 rounded-lg hover:bg-blue-100 text-blue-700 transition"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onOpenFiles(item.id)}
                            title="Lihat File"
                            className="p-1.5 rounded-lg hover:bg-indigo-100 text-indigo-700 transition"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onOpenPesan(item)}
                            title="Kirim Pesan Pengingat (WA)"
                            className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-600 transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onOpenCetak(item)}
                            title="Cetak Surat"
                            className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-700 transition"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDelete(item.id)}
                            title="Hapus Data"
                            className="p-1.5 rounded-lg hover:bg-red-100 text-red-600 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Modern Card Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {pagedData.map((item) => {
            const lay = LAYANAN_CONFIG[item.layanan] || LAYANAN_CONFIG.HIBAH;
            const st =
              STATUS_CONFIG[item.status_berkas] || STATUS_CONFIG.PENDING;
            const raw = item.data_raw || {};
            const jenisTanah = raw.jenis_tanah || "-";
            const nomor = raw._nomorSuratTercetak || "";
            const pihak1 = getPihakPertama(item);

            return (
              <div
                key={item.id}
                onClick={() => onOpenEdit(item.id)}
                className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs hover:shadow-md hover:border-indigo-300 transition cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-extrabold text-[11px] text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-lg">
                      {item.id}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${st.badgeClass}`}
                    >
                      {st.emoji} {st.label}
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {item.nama}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      📱 {item.hp || "-"} • Pihak I:{" "}
                      <span className="font-semibold text-slate-700">
                        {pihak1}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${lay.badgeClass}`}
                    >
                      {lay.emoji} {lay.label}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${getTanahBadgeClass(
                        jenisTanah
                      )}`}
                    >
                      {jenisTanah}
                    </span>
                    {raw.luas_tanah && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold">
                        {raw.luas_tanah} M²
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-600 bg-slate-50 rounded-xl p-2.5 space-y-1">
                    <div className="flex items-center gap-1 font-semibold">
                      <MapPin className="w-3 h-3 text-indigo-500 shrink-0" />
                      <span>
                        {raw.dusun || "-"} — {raw.alamat_tanah || "-"}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-indigo-700">
                      📄 {nomor || "Belum bernomor surat"}
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-center justify-between pt-2 border-t border-slate-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="text-[10px] text-slate-400">
                    {formatTanggalIndo(item.created_at)}
                  </span>
                  <div className="inline-flex gap-1">
                    <button
                      onClick={() => onOpenStatus(item)}
                      title="Ubah Status"
                      className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onOpenEdit(item.id)}
                      title="Edit Data"
                      className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onOpenFiles(item.id)}
                      title="Lihat File"
                      className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onOpenPesan(item)}
                      title="Kirim Pesan Pengingat (WA)"
                      className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onOpenCetak(item)}
                      title="Cetak Surat"
                      className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDelete(item.id)}
                      title="Hapus"
                      className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Modern Pagination */}
      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl px-4 py-3 border border-slate-200/80 text-xs shadow-xs">
          <div className="flex items-center gap-2 text-slate-500">
            <span>
              Menampilkan{" "}
              <strong className="text-slate-800">
                {startIdx + 1}–{Math.min(startIdx + pageSize, filtered.length)}
              </strong>{" "}
              dari <strong className="text-slate-800">{filtered.length}</strong>{" "}
              berkas
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="ml-2 border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-700 bg-slate-50"
            >
              <option value={25}>25 / hal</option>
              <option value={50}>50 / hal</option>
              <option value={100}>100 / hal</option>
              <option value={1000}>Semua</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 font-extrabold">
              {safePage} / {totalPages}
            </span>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
