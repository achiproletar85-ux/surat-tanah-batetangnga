"use client";

import React from "react";
import {
  Files,
  CalendarPlus,
  Clock,
  CheckCircle2,
  Ruler,
  Printer,
  BarChart3,
  PieChart,
  MapPin,
  Activity,
  ArrowUpRight,
} from "lucide-react";
import {
  DashboardStats,
  LAYANAN_CONFIG,
  PendaftaranRow,
  STATUS_CONFIG,
  StatusBerkas,
} from "@/types/pendaftaran";
import { formatTanggalIndo } from "@/lib/utils";

interface DashboardTabProps {
  stats: DashboardStats;
  recentData: PendaftaranRow[];
  onSwitchTab: (tab: "dashboard" | "data" | "tambah" | "files") => void;
  onOpenEdit: (id: string) => void;
  onRefresh: () => void;
}

export default function DashboardTab({
  stats,
  recentData,
  onSwitchTab,
  onOpenEdit,
  onRefresh,
}: DashboardTabProps) {
  const totalSafe = stats.total || 1;
  const statusKeys: StatusBerkas[] = [
    "PENDING",
    "DIPROSES",
    "SELESAI",
    "DITOLAK",
    "SUDAH_DIUKUR",
    "DIKIRIM_KE_PERTANAHAN",
    "TMS",
  ];

  const maxStatusCount = Math.max(
    ...statusKeys.map((k) => stats.byStatus[k] || 0),
    1
  );

  const maxDusunCount = stats.byDusun.length > 0 ? stats.byDusun[0].count : 1;

  const hibah = stats.byType.HIBAH || 0;
  const jualbeli = stats.byType.JUALBELI || 0;
  const ahliwaris = stats.byType.AHLIWARIS || 0;
  const totalLayanan = hibah + jualbeli + ahliwaris || 1;

  const pHibah = (hibah / totalLayanan) * 100;
  const pJualBeli = (jualbeli / totalLayanan) * 100;
  const pAhliWaris = (ahliwaris / totalLayanan) * 100;

  const statCards = [
    {
      label: "Total Pendaftaran",
      value: stats.total,
      sub: "Semua berkas terdaftar",
      icon: <Files className="w-5 h-5 text-indigo-600" />,
      iconBg: "bg-indigo-100",
      accent: "border-t-4 border-t-indigo-500",
      valColor: "text-indigo-700",
      onClick: () => onSwitchTab("data"),
    },
    {
      label: "Hari Ini",
      value: stats.todayNew,
      sub: "Masuk hari ini",
      icon: <CalendarPlus className="w-5 h-5 text-blue-600" />,
      iconBg: "bg-blue-100",
      accent: "border-t-4 border-t-blue-500",
      valColor: "text-blue-700",
    },
    {
      label: "Pending",
      value: stats.byStatus.PENDING,
      sub: "Menunggu verifikasi",
      icon: <Clock className="w-5 h-5 text-amber-600" />,
      iconBg: "bg-amber-100",
      accent: "border-t-4 border-t-amber-500",
      valColor: "text-amber-600",
    },
    {
      label: "Selesai",
      value: stats.byStatus.SELESAI,
      sub: "Berkas tuntas",
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600" />,
      iconBg: "bg-emerald-100",
      accent: "border-t-4 border-t-emerald-500",
      valColor: "text-emerald-600",
    },
    {
      label: "Sudah Diukur",
      value: stats.byStatus.SUDAH_DIUKUR,
      sub: `${Math.round((stats.byStatus.SUDAH_DIUKUR / totalSafe) * 100)}% dari total`,
      icon: <Ruler className="w-5 h-5 text-violet-600" />,
      iconBg: "bg-violet-100",
      accent: "border-t-4 border-t-violet-500",
      valColor: "text-violet-700",
    },
    {
      label: "Sudah Cetak",
      value: stats.sudahCetak,
      sub: `${Math.round((stats.sudahCetak / totalSafe) * 100)}% bernomor surat`,
      icon: <Printer className="w-5 h-5 text-fuchsia-600" />,
      iconBg: "bg-fuchsia-100",
      accent: "border-t-4 border-t-fuchsia-500",
      valColor: "text-fuchsia-700",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-violet-900 p-6 text-white shadow-lg">
        <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-indigo-500/20 blur-2xl" />
        <div className="absolute right-24 -bottom-12 h-36 w-36 rounded-full bg-fuchsia-500/20 blur-2xl" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-indigo-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Sistem Pertanahan Digital • Desa Batetangnga
            </div>
            <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Panel Kontrol Sertifikat Tanah
            </h3>
            <p className="text-xs text-slate-300 max-w-xl">
              Pantau progres pengukuran, verifikasi berkas Hibah, Jual Beli, dan Ahli Waris, serta cetak surat resmi secara instan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              onClick={() => onSwitchTab("tambah")}
              className="px-4 py-2.5 rounded-xl bg-white text-indigo-950 hover:bg-indigo-50 text-xs font-extrabold shadow-md transition"
            >
              ➕ Tambah Permohonan
            </button>
            <button
              onClick={() => onSwitchTab("data")}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold backdrop-blur-sm transition"
            >
              📋 Kelola {stats.total} Berkas
            </button>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((c) => (
          <div
            key={c.label}
            onClick={c.onClick}
            className={`bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 ${c.accent} ${
              c.onClick ? "cursor-pointer hover:-translate-y-1 hover:shadow-md" : ""
            } transition-all`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  {c.label}
                </div>
                <div className={`text-2xl font-extrabold mt-1 ${c.valColor}`}>
                  {c.value.toLocaleString("id-ID")}
                </div>
              </div>
              <div className={`p-2 rounded-xl ${c.iconBg}`}>{c.icon}</div>
            </div>
            <div className="text-[10px] font-medium text-slate-400 mt-2">
              {c.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Status Bar Chart */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                <BarChart3 className="w-4 h-4" />
              </span>
              Status Pendaftaran
            </h3>
            <span className="text-[11px] font-semibold text-slate-400">
              Distribusi Status
            </span>
          </div>
          <div className="flex items-end gap-3 h-52 pt-4 px-2 border-b border-slate-100 pb-3">
            {statusKeys.map((key) => {
              const cfg = STATUS_CONFIG[key];
              const count = stats.byStatus[key] || 0;
              const heightPx = Math.max(
                6,
                Math.round((count / maxStatusCount) * 145)
              );
              return (
                <div
                  key={key}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group"
                >
                  <span className="text-xs font-extrabold text-slate-700 group-hover:scale-110 transition-transform">
                    {count}
                  </span>
                  <div
                    className="w-full max-w-[46px] rounded-t-xl transition-all duration-500 shadow-sm group-hover:opacity-90"
                    style={{
                      height: `${heightPx}px`,
                      background: `linear-gradient(180deg, ${cfg.color} 0%, ${cfg.color}cc 100%)`,
                    }}
                  />
                  <span className="text-[10px] font-semibold text-slate-500 text-center leading-tight">
                    {cfg.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Jenis Layanan & Tanah */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-rose-50 text-rose-600">
                <PieChart className="w-4 h-4" />
              </span>
              Jenis Layanan & Jenis Tanah
            </h3>
            <span className="text-[11px] font-semibold text-slate-400">
              Proporsi Berkas
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
            <div
              className="w-36 h-36 rounded-full flex items-center justify-center shadow-md shrink-0"
              style={{
                background: `conic-gradient(#e11d48 0% ${pHibah}%, #ea580c ${pHibah}% ${pHibah + pJualBeli}%, #f59e0b ${pHibah + pJualBeli}% 100%)`,
              }}
            >
              <div className="w-22 h-22 w-[88px] h-[88px] rounded-full bg-white flex flex-col items-center justify-center shadow-inner">
                <span className="text-xl font-extrabold text-slate-900">
                  {stats.total}
                </span>
                <span className="text-[9px] font-bold text-slate-400 tracking-wider">
                  TOTAL
                </span>
              </div>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              <div className="flex items-center justify-between p-2 rounded-xl bg-rose-50/70 border border-rose-100 text-xs">
                <div className="flex items-center gap-2 font-bold text-rose-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#e11d48]" />
                  Hibah
                </div>
                <span className="font-extrabold text-rose-900">
                  {hibah} ({pHibah.toFixed(0)}%)
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-xl bg-orange-50/70 border border-orange-100 text-xs">
                <div className="flex items-center gap-2 font-bold text-orange-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#ea580c]" />
                  Jual Beli
                </div>
                <span className="font-extrabold text-orange-900">
                  {jualbeli} ({pJualBeli.toFixed(0)}%)
                </span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-xl bg-amber-50/70 border border-amber-100 text-xs">
                <div className="flex items-center gap-2 font-bold text-amber-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" />
                  Ahli Waris
                </div>
                <span className="font-extrabold text-amber-900">
                  {ahliwaris} ({pAhliWaris.toFixed(0)}%)
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px] font-bold text-center">
                <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-100">
                  🌱 Pekarangan: {stats.byJenisTanah["Pekarangan"] || 0}
                </div>
                <div className="p-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-100">
                  🌳 Kebun: {stats.byJenisTanah["Kebun"] || 0}
                </div>
                <div className="p-1.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-100">
                  🌾 Sawah: {stats.byJenisTanah["Sawah"] || 0}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Distribusi Per Dusun (2 kolom rapi di desktop) */}
      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
              <MapPin className="w-4 h-4" />
            </span>
            Distribusi Berdasarkan Dusun
          </h3>
          <span className="text-[11px] font-semibold text-slate-400">
            {stats.byDusun.length} Wilayah
          </span>
        </div>

        {stats.byDusun.length === 0 ? (
          <p className="text-center text-slate-400 text-xs py-6">
            Belum ada data dusun
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
            {stats.byDusun.map((d) => {
              const pct = Math.max(
                6,
                Math.round((d.count / maxDusunCount) * 100)
              );
              return (
                <div key={d.dusun} className="flex items-center gap-3">
                  <div className="w-32 text-right text-xs font-semibold text-slate-700 truncate">
                    {d.dusun}
                  </div>
                  <div className="flex-1 h-5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full flex items-center pl-2.5 text-[10px] font-bold text-white whitespace-nowrap overflow-hidden transition-all duration-700"
                      style={{ width: `${pct}%`, backgroundColor: d.color }}
                    >
                      {pct > 28 ? `${d.count} data` : ""}
                    </div>
                  </div>
                  <div className="w-10 text-right text-xs font-extrabold text-slate-700">
                    {d.count}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Grid: Recent + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-violet-50 text-violet-600">
                <Activity className="w-4 h-4" />
              </span>
              Aktivitas Pendaftaran Terbaru
            </h3>
            <button
              onClick={() => onSwitchTab("data")}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
            >
              Lihat semua <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {recentData.slice(0, 8).map((item) => {
              const lay = LAYANAN_CONFIG[item.layanan] || LAYANAN_CONFIG.HIBAH;
              const st =
                STATUS_CONFIG[item.status_berkas] || STATUS_CONFIG.PENDING;
              return (
                <div
                  key={item.id}
                  onClick={() => onOpenEdit(item.id)}
                  className="py-2.5 px-2.5 flex items-center gap-3 hover:bg-slate-50 rounded-xl cursor-pointer transition"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: lay.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-800 truncate">
                      {item.nama}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {lay.emoji} {lay.label} • {formatTanggalIndo(item.created_at)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] font-mono font-bold text-indigo-600">
                      {item.id}
                    </div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold border ${st.badgeClass}`}
                    >
                      {st.label}
                    </span>
                  </div>
                </div>
              );
            })}
            {recentData.length === 0 && (
              <p className="text-center text-slate-400 text-xs py-8">
                Belum ada data pendaftaran
              </p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80">
            <h3 className="text-sm font-bold text-slate-800 mb-3">
              📊 Ringkasan Status
            </h3>
            <div className="space-y-3">
              {statusKeys.map((k) => {
                const cfg = STATUS_CONFIG[k];
                const count = stats.byStatus[k] || 0;
                const pct = Math.round((count / totalSafe) * 100);
                return (
                  <div key={k}>
                    <div className="flex justify-between text-[11px] font-semibold mb-1">
                      <span>
                        {cfg.emoji} {cfg.label}
                      </span>
                      <span className="font-bold">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: cfg.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => onSwitchTab("tambah")}
              className="p-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold hover:opacity-95 shadow-sm transition"
            >
              ➕ Tambah Data
            </button>
            <button
              onClick={() => onSwitchTab("data")}
              className="p-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-indigo-500 transition"
            >
              📋 Lihat Semua
            </button>
            <button
              onClick={() => onSwitchTab("files")}
              className="p-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-indigo-500 transition"
            >
              📁 File Upload
            </button>
            <button
              onClick={onRefresh}
              className="p-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:border-indigo-500 transition"
            >
              🔄 Refresh
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
