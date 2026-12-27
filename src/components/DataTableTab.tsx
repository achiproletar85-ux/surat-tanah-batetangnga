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
  onDelete: (id: string) => void;
  onOpenRekap: () => void;
  onOpenTabelKosong: () => void;
  onOpenGroupByNik: () => void;
}

type SortKey =
  | "id"
  | "created_at"
  | "layanan"
  | "jenis_tanah"
  | "nama"
  | "pihak"
  | "nomor"
  | "alamat"
  | "status";

export default function DataTableTab({
  data,
  loading,
  onRefresh,
  onOpenStatus,
  onOpenEdit,
  onOpenFiles,
  onOpenCetak,
  onDelete,
  onOpenRekap,
  onOpenTabelKosong,
  onOpenGroupByNik,
}: DataTableTabProps) {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterDusun, setFilterDusun] = useState("all");
  const [filterJenisTanah, setFilterJenisTanah] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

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
      let va = "";
      let vb = "";
      if (sortKey === "id") {
        va = a.id;
        vb = b.id;
      } else if (sortKey === "created_at") {
        va = a.created_at || "";
        vb = b.created_at || "";
      } else if (sortKey === "layanan") {
        va = a.layanan;
        vb = b.layanan;
      } else if (sortKey === "jenis_tanah") {
        va = a.data_raw?.jenis_tanah || "";
        vb = b.data_raw?.jenis_tanah || "";
      } else if (sortKey === "nama") {
        va = a.nama;
        vb = b.nama;
      } else if (sortKey === "pihak") {
        va = getPihakPertama(a);
        vb = getPihakPertama(b);
      } else if (sortKey === "nomor") {
        va = a.data_raw?._nomorSuratTercetak || "";
        vb = b.data_raw?._nomorSuratTercetak || "";
      } else if (sortKey === "alamat") {
        va = a.data_raw?.alamat_tanah || a.data_raw?.dusun || "";
        vb = b.data_raw?.alamat_tanah || b.data_raw?.dusun || "";
      } else if (sortKey === "status") {
        va = a.status_berkas;
        vb = b.status_berkas;
      }
      const cmp = va.localeCompare(vb, "id");
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [
    data,
    search,
    filterType,
    filterStatus,
    filterDusun,
    filterJenisTanah,
    sortKey,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedData = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  }

  function resetFilters() {
    setSearch("");
    setFilterType("all");
    setFilterStatus("all");
    setFilterDusun("all");
    setFilterJenisTanah("all");
    setPage(1);
  }

  return (
    <div className="space-y-4">
      {/* Quick Status Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { val: "all", label: "Semua Berkas", count: data.length },
          {
            val: "PENDING",
            label: "⏳ Pending",
            count: data.filter((d) => d.status_berkas === "PENDING").length,
          },
          {
            val: "SUDAH_DIUKUR",
            label: "📏 Sudah Diukur",
            count: data.filter((d) => d.status_berkas === "SUDAH_DIUKUR").length,
          },
          {
            val: "SELESAI",
            label: "✅ Selesai",
            count: data.filter((d) => d.status_berkas === "SELESAI").length,
          },
          {
            val: "DITOLAK",
            label: "❌ Ditolak",
            count: data.filter((d) => d.status_berkas === "DITOLAK").length,
          },
        ].map((pill) => {
          const active = filterStatus === pill.val;
          return (
            <button
              key={pill.val}
              onClick={() => {
                setFilterStatus(pill.val);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition shadow-xs ${
                active
                  ? "bg-indigo-600 text-white shadow-indigo-500/20"
                  : "bg-white text-slate-600 border border-slate-200 hover:border-indigo-300 hover:text-indigo-700"
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  active
                    ? "bg-white/25 text-white"
                    : "bg-slate-200 text-slate-800"
                }`}
              >
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 flex flex-wrap gap-2.5 items-center">
        <div className="flex items-center gap-2 flex-1 min-w-[230px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 focus-within:border-indigo-500 focus-within:bg-white transition">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari ID, Nama, HP, NIK, Dusun, atau No. Surat..."
            className="w-full bg-transparent text-xs outline-none"
          />
        </div>

        <select
          value={filterType}
          onChange={(e) => {
            setFilterType(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white font-semibold text-slate-700"
        >
          <option value="all">Semua Layanan</option>
          <option value="HIBAH">Hibah</option>
          <option value="JUALBELI">Jual Beli</option>
          <option value="AHLIWARIS">Ahli Waris</option>
        </select>

        <select
          value={filterStatus}
          onChange={(e) => {
            setFilterStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white font-semibold text-slate-700"
        >
          <option value="all">Semua Status</option>
          <option value="PENDING">Pending</option>
          <option value="DIPROSES">Diproses</option>
          <option value="SELESAI">Selesai</option>
          <option value="DITOLAK">Ditolak</option>
          <option value="TMS">TMS</option>
          <option value="SUDAH_DIUKUR">Sudah Diukur</option>
        </select>

        <select
          value={filterDusun}
          onChange={(e) => {
            setFilterDusun(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white font-semibold text-slate-700"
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
          className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white font-semibold text-slate-700"
        >
          <option value="all">Semua Jenis Tanah</option>
          {JENIS_TANAH_LIST.map((j) => (
            <option key={j} value={j}>
              {j}
            </option>
          ))}
        </select>

        <button
          onClick={resetFilters}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>

        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Muat Ulang
        </button>

        <div className="w-full flex flex-wrap gap-2 pt-2.5 border-t border-slate-100 items-center">
          <button
            onClick={onOpenRekap}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold transition"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Rekap Alamat / Dusun
          </button>
          <button
            onClick={onOpenTabelKosong}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-xs font-semibold transition"
          >
            <FileText className="w-3.5 h-3.5" /> Tabel Pengukuran PDF
          </button>
          <button
            onClick={onOpenGroupByNik}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold transition"
          >
            <Users className="w-3.5 h-3.5" /> Group by NIK / Nama
          </button>

          <span className="ml-auto text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-full">
            Menampilkan {filtered.length} dari {data.length} berkas
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-x-auto">
        <table className="w-full border-collapse min-w-[1280px] text-left">
          <thead>
            <tr className="bg-slate-900 text-slate-100 text-[10px] font-bold uppercase tracking-wider">
              <th
                onClick={() => toggleSort("id")}
                className="p-3.5 cursor-pointer hover:bg-slate-800"
              >
                ID ↕
              </th>
              <th
                onClick={() => toggleSort("created_at")}
                className="p-3.5 cursor-pointer hover:bg-slate-800"
              >
                Tanggal ↕
              </th>
              <th
                onClick={() => toggleSort("layanan")}
                className="p-3.5 cursor-pointer hover:bg-slate-800"
              >
                Layanan ↕
              </th>
              <th
                onClick={() => toggleSort("jenis_tanah")}
                className="p-3.5 cursor-pointer hover:bg-slate-800"
              >
                Jenis Tanah ↕
              </th>
              <th
                onClick={() => toggleSort("nama")}
                className="p-3.5 cursor-pointer hover:bg-slate-800"
              >
                Pemohon ↕
              </th>
              <th
                onClick={() => toggleSort("pihak")}
                className="p-3.5 cursor-pointer hover:bg-slate-800"
              >
                Pihak Pertama ↕
              </th>
              <th
                onClick={() => toggleSort("nomor")}
                className="p-3.5 cursor-pointer hover:bg-slate-800"
              >
                No. Surat ↕
              </th>
              <th
                onClick={() => toggleSort("alamat")}
                className="p-3.5 cursor-pointer hover:bg-slate-800"
              >
                Alamat / Dusun ↕
              </th>
              <th className="p-3.5">Catatan</th>
              <th
                onClick={() => toggleSort("status")}
                className="p-3.5 cursor-pointer hover:bg-slate-800 text-center"
              >
                Status ↕
              </th>
              <th className="p-3.5 text-center">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading ? (
              <tr>
                <td colSpan={11} className="p-12 text-center text-slate-400">
                  ⏳ Memuat data dari Supabase...
                </td>
              </tr>
            ) : pagedData.length === 0 ? (
              <tr>
                <td colSpan={11} className="p-12 text-center text-slate-400">
                  📭 Tidak ada data yang cocok dengan filter
                </td>
              </tr>
            ) : (
              pagedData.map((item) => {
                const lay = LAYANAN_CONFIG[item.layanan] || LAYANAN_CONFIG.HIBAH;
                const st =
                  STATUS_CONFIG[item.status_berkas] || STATUS_CONFIG.PENDING;
                const raw = item.data_raw || {};
                const jenisTanah = raw.jenis_tanah || "-";
                const jtClass =
                  jenisTanah === "Pekarangan"
                    ? "bg-emerald-100 text-emerald-800"
                    : jenisTanah === "Kebun"
                    ? "bg-amber-100 text-amber-800"
                    : jenisTanah === "Sawah"
                    ? "bg-blue-100 text-blue-800"
                    : "bg-slate-100 text-slate-500";
                const nomor = raw._nomorSuratTercetak || "";
                const pihak1 = getPihakPertama(item);
                const lengkap = isDataLengkap(item);
                const rowBg =
                  item.status_berkas === "DITOLAK"
                    ? "bg-red-50/70 hover:bg-red-100/70"
                    : item.status_berkas === "TMS"
                    ? "bg-slate-100/80 hover:bg-slate-200/70"
                    : "hover:bg-indigo-50/40";

                return (
                  <tr
                    key={item.id}
                    onClick={() => onOpenEdit(item.id)}
                    className={`${rowBg} cursor-pointer transition`}
                  >
                    <td className="p-3 font-mono font-bold text-[11px] text-indigo-600 whitespace-nowrap">
                      {item.id}
                    </td>
                    <td className="p-3 text-[11px] text-slate-500 whitespace-nowrap">
                      {formatTanggalIndo(item.created_at)}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${lay.badgeClass}`}
                      >
                        {lay.emoji} {lay.label}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${jtClass}`}
                      >
                        {jenisTanah !== "-" ? jenisTanah : "-"}
                      </span>
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-slate-800">{item.nama}</div>
                      <div className="text-[10px] text-slate-500">
                        📱 {item.hp || "-"}
                      </div>
                    </td>
                    <td className="p-3 text-[11px] font-medium text-slate-700">
                      {pihak1}
                    </td>
                    <td className="p-3 font-mono text-[11px] font-semibold text-indigo-700 whitespace-nowrap">
                      {nomor || <span className="text-red-400 italic">-</span>}
                    </td>
                    <td className="p-3 text-[11px] text-slate-600 max-w-[180px]">
                      <div className="truncate font-semibold text-slate-700">
                        {raw.dusun || "-"}
                      </div>
                      <div className="truncate text-[10px] text-slate-400">
                        {raw.alamat_tanah || raw.alamat || "-"}
                      </div>
                    </td>
                    <td className="p-3 text-[11px] text-slate-600 max-w-[180px]">
                      <div className="line-clamp-2 whitespace-pre-line">
                        {item.catatan_admin || "-"}
                      </div>
                    </td>
                    <td className="p-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${st.badgeClass}`}
                      >
                        {st.emoji} {st.label}
                      </span>
                    </td>
                    <td
                      className="p-3 text-center whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex gap-1">
                        <button
                          onClick={() => onOpenStatus(item)}
                          title="Ubah Status"
                          className="p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 transition"
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onOpenEdit(item.id)}
                          title="Edit Data"
                          className="p-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 transition"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onOpenFiles(item.id)}
                          title="Lihat File"
                          className="p-1.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-800 transition"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onOpenCetak(item)}
                          title={
                            lengkap
                              ? "Cetak Surat"
                              : "Cetak Surat (Data belum lengkap)"
                          }
                          className={`p-1.5 rounded-lg transition ${
                            lengkap
                              ? "bg-emerald-100 hover:bg-emerald-200 text-emerald-800"
                              : "bg-slate-100 hover:bg-slate-200 text-slate-500"
                          }`}
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDelete(item.id)}
                          title="Hapus Data"
                          className="p-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl p-3.5 border border-slate-200/80 text-xs shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Baris per halaman:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="border border-slate-200 rounded-lg px-2.5 py-1 font-semibold"
            >
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={1000}>Semua</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold hover:bg-slate-50 disabled:opacity-40"
            >
              ← Sebelumnya
            </button>
            <span className="font-bold text-slate-700 px-2">
              Hal {safePage} / {totalPages}
            </span>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold hover:bg-slate-50 disabled:opacity-40"
            >
              Berikutnya →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
