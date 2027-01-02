"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  PlusCircle,
  FolderOpen,
  RefreshCw,
  Menu,
  X,
  Database,
  Landmark,
  LogOut,
  Wallet,
} from "lucide-react";
import { DashboardStats, PendaftaranRow } from "@/types/pendaftaran";
import { deleteData, fetchAdminData, getDetailData, getStatistics } from "@/lib/api";
import { isSupabaseConfigured } from "@/lib/supabase";
import LoginScreen from "@/components/LoginScreen";
import DashboardTab from "@/components/DashboardTab";
import DataTableTab from "@/components/DataTableTab";
import TambahDataTab from "@/components/TambahDataTab";
import FilesTab from "@/components/FilesTab";
import KeuanganPtslTab from "@/components/KeuanganPtslTab";
import {
  CetakSuratModal,
  EditModal,
  GroupByNikModal,
  RegFilesModal,
  RekapModal,
  StatusModal,
  TabelKosongModal,
} from "@/components/Modals";
import { BulkPesanModal, SinglePesanModal } from "@/components/KirimPesanModal";

type TabType = "dashboard" | "data" | "tambah" | "keuangan" | "files";

interface ToastItem {
  id: number;
  msg: string;
  type: "success" | "error" | "warning";
}

const EMPTY_STATS: DashboardStats = {
  total: 0,
  todayNew: 0,
  sudahCetak: 0,
  byStatus: {
    PENDING: 0,
    DIPROSES: 0,
    SELESAI: 0,
    DITOLAK: 0,
    TMS: 0,
    SUDAH_DIUKUR: 0,
    DIKIRIM_KE_PERTANAHAN: 0,
  },
  byType: { HIBAH: 0, JUALBELI: 0, AHLIWARIS: 0 },
  byDusun: [],
  byJenisTanah: {},
};

export default function AdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<"admin" | "bendahara">("admin");
  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const [visitedTabs, setVisitedTabs] = useState<Record<string, boolean>>({
    dashboard: true,
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [data, setData] = useState<PendaftaranRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const configured = isSupabaseConfigured();

  const [statusRow, setStatusRow] = useState<PendaftaranRow | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [filesRegId, setFilesRegId] = useState<string | null>(null);
  const [cetakRow, setCetakRow] = useState<PendaftaranRow | null>(null);
  const [rekapOpen, setRekapOpen] = useState(false);
  const [tabelKosongOpen, setTabelKosongOpen] = useState(false);
  const [groupNikOpen, setGroupNikOpen] = useState(false);
  const [pesanRow, setPesanRow] = useState<PendaftaranRow | null>(null);
  const [bulkPesanOpen, setBulkPesanOpen] = useState(false);

  const showToast = useCallback(
    (msg: string, type: "success" | "error" | "warning" = "success") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, msg, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    },
    []
  );

  const loadAll = useCallback(async () => {
    if (!configured || !authenticated) return;
    setLoading(true);
    try {
      const rows = await fetchAdminData({});
      const st = await getStatistics(rows);
      setData(rows);
      setStats(st);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal memuat data Supabase",
        "error"
      );
    } finally {
      setLoading(false);
    }
  }, [authenticated, configured, showToast]);

  useEffect(() => {
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d) => {
        setAuthenticated(Boolean(d?.authenticated));
        if (d?.role === "bendahara" || d?.role === "admin") {
          setUserRole(d.role);
        }
      })
      .catch(() => setAuthenticated(false))
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    setVisitedTabs((prev) =>
      prev[activeTab] ? prev : { ...prev, [activeTab]: true }
    );
  }, [activeTab]);

  useEffect(() => {
    if (authenticated) {
      loadAll();
    }
  }, [authenticated, loadAll]);

  useEffect(() => {
    getStatistics(data).then(setStats);
  }, [data]);

  const refreshSingleRow = useCallback(async (id: string) => {
    const updated = await getDetailData(id);
    if (!updated) return;
    setData((prev) => prev.map((r) => (r.id === id ? updated : r)));
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setData([]);
    setStats(EMPTY_STATS);
    setActiveTab("dashboard");
    setVisitedTabs({ dashboard: true });
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white gap-3">
        <div className="w-10 h-10 border-4 border-indigo-500/30 border-t-indigo-400 rounded-full animate-spin" />
        <p className="text-xs font-semibold text-slate-300">
          Memeriksa sesi login...
        </p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <LoginScreen
        onSuccess={(role) => {
          setUserRole(role);
          setAuthenticated(true);
        }}
      />
    );
  }

  async function handleDelete(id: string) {
    if (!confirm(`Yakin ingin menghapus data ${id}?`)) return;
    try {
      await deleteData(id);
      showToast(`Data ${id} berhasil dihapus`);
      setData((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menghapus data",
        "error"
      );
    }
  }

  const pageTitles: Record<TabType, { title: string; subtitle: string }> = {
    dashboard: {
      title: "Dashboard Utama",
      subtitle: "Ringkasan real-time layanan sertifikat tanah Desa Batetangnga",
    },
    data: {
      title: "Data Pendaftaran",
      subtitle: "Kelola seluruh berkas pemohon, status pengukuran, dan cetak surat",
    },
    tambah: {
      title: "Tambah Pendaftaran Baru",
      subtitle: "Input permohonan Hibah, Jual Beli, atau Ahli Waris",
    },
    keuangan: {
      title: "Keuangan PTSL",
      subtitle: "Catat pembayaran cicilan peserta, pemasukan, pengeluaran & kwitansi",
    },
    files: {
      title: "Arsip Dokumen Upload",
      subtitle: "Dokumen persyaratan (Google Drive & Supabase Storage)",
    },
  };

  const navItems: {
    id: TabType;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: "data",
      label: "Data Pendaftaran",
      icon: <FileText className="w-4 h-4" />,
      badge: stats.byStatus.PENDING,
    },
    {
      id: "tambah",
      label: "Tambah Data",
      icon: <PlusCircle className="w-4 h-4" />,
    },
    {
      id: "keuangan",
      label: "Keuangan PTSL",
      icon: <Wallet className="w-4 h-4" />,
    },
    {
      id: "files",
      label: "File Upload",
      icon: <FolderOpen className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Toasts */}
      <div className="no-print fixed top-4 right-4 z-[9999] flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl text-xs font-bold shadow-xl text-white backdrop-blur-sm ${
              t.type === "error"
                ? "bg-red-500/95"
                : t.type === "warning"
                ? "bg-amber-500/95"
                : "bg-emerald-600/95"
            }`}
          >
            {t.msg}
          </div>
        ))}
      </div>

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="no-print lg:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-30"
        />
      )}

      {/* Modern Dark Sidebar */}
      <aside
        className={`no-print fixed left-0 top-0 h-screen w-64 bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 text-slate-100 flex flex-col z-40 transition-transform duration-200 shadow-2xl border-r border-slate-800/80 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-500/30 ring-1 ring-white/20">
              <Landmark className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-wide text-white">
                SERTIFIKAT DESA
              </h1>
              <p className="text-[10px] font-semibold text-indigo-300 uppercase tracking-wider">
                Batetangnga • Admin
              </p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-1.5">
          <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            Menu Utama
          </div>
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white font-bold shadow-lg shadow-indigo-600/30 ring-1 ring-white/15"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="ml-auto bg-amber-400 text-slate-950 text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-sm">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5">
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <span className="relative flex h-2.5 w-2.5">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  configured ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              <span
                className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                  configured ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-200 flex items-center gap-1">
                <Database className="w-3 h-3 text-indigo-400" />
                {configured ? "Supabase Terhubung" : "Belum Terhubung"}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {stats.total} berkas •{" "}
                <span
                  className={
                    userRole === "bendahara"
                      ? "text-amber-300 font-bold"
                      : "text-indigo-300 font-bold"
                  }
                >
                  {userRole === "bendahara" ? "👑 Bendahara" : "👤 Admin"}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-300 hover:text-red-200 text-xs font-bold transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar (Logout)</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:ml-64 min-h-screen flex flex-col">
        {/* Sticky Top Header */}
        <header className="no-print sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-7 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
              aria-label="Toggle Menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                {pageTitles[activeTab].title}
              </h2>
              <p className="text-xs text-slate-500">
                {pageTitles[activeTab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeTab !== "tambah" && (
              <button
                onClick={() => setActiveTab("tambah")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
              >
                <PlusCircle className="w-3.5 h-3.5 text-indigo-600" />
                <span className="hidden sm:inline">Input Baru</span>
              </button>
            )}
            <button
              onClick={() => {
                loadAll();
                showToast("Data berhasil disegarkan!");
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-bold shadow-sm shadow-indigo-500/20 transition disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-7">
          {!configured && (
            <div className="mb-6 bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 text-xs text-amber-900 space-y-2">
              <div className="font-extrabold text-sm">
                ⚠️ Koneksi Supabase Belum Dikonfigurasi
              </div>
              <p>
                Salin file <code>.env.example</code> menjadi{" "}
                <code>.env.local</code>, lalu isi{" "}
                <code>NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
              </p>
            </div>
          )}

          {activeTab === "dashboard" && (
            <DashboardTab
              stats={stats}
              recentData={data}
              onSwitchTab={(t) => setActiveTab(t)}
              onOpenEdit={(id) => setEditId(id)}
              onRefresh={loadAll}
            />
          )}

          {activeTab === "data" && (
            <DataTableTab
              data={data}
              loading={loading}
              onRefresh={loadAll}
              onOpenStatus={(r) => setStatusRow(r)}
              onOpenEdit={(id) => setEditId(id)}
              onOpenFiles={(id) => setFilesRegId(id)}
              onOpenCetak={(r) => setCetakRow(r)}
              onOpenPesan={(r) => setPesanRow(r)}
              onOpenBulkPesan={() => setBulkPesanOpen(true)}
              onDelete={handleDelete}
              onOpenRekap={() => setRekapOpen(true)}
              onOpenTabelKosong={() => setTabelKosongOpen(true)}
              onOpenGroupByNik={() => setGroupNikOpen(true)}
            />
          )}

          {activeTab === "tambah" && (
            <TambahDataTab
              onSuccess={(m) => showToast(m, "success")}
              onError={(m) => showToast(m, "error")}
              onSaved={loadAll}
            />
          )}

          {visitedTabs.keuangan && (
            <div className={activeTab === "keuangan" ? "block" : "hidden"}>
              <KeuanganPtslTab
                pendaftaranList={data}
                userRole={userRole}
                onRoleChange={(r) => setUserRole(r)}
                onSuccess={(m) => showToast(m, "success")}
                onError={(m) => showToast(m, "error")}
              />
            </div>
          )}

          {visitedTabs.files && (
            <div className={activeTab === "files" ? "block" : "hidden"}>
              <FilesTab
                pendaftaranList={data}
                onSuccess={(m) => showToast(m, "success")}
                onError={(m) => showToast(m, "error")}
                onRefreshRow={(id) => refreshSingleRow(id)}
              />
            </div>
          )}
        </main>
      </div>

      {/* Modals */}
      <StatusModal
        row={statusRow}
        onClose={() => setStatusRow(null)}
        onSaved={(m) => {
          showToast(m);
          if (statusRow?.id) refreshSingleRow(statusRow.id);
        }}
        onError={(m) => showToast(m, "error")}
      />

      <EditModal
        editId={editId}
        initialRow={data.find((r) => r.id === editId) || null}
        onClose={() => setEditId(null)}
        onSaved={(m) => {
          showToast(m);
          if (editId) refreshSingleRow(editId);
        }}
        onError={(m) => showToast(m, "error")}
      />

      <RegFilesModal
        regId={filesRegId}
        onClose={() => setFilesRegId(null)}
        onSuccess={(m) => showToast(m)}
        onError={(m) => showToast(m, "error")}
      />

      <RekapModal
        open={rekapOpen}
        data={data}
        onClose={() => setRekapOpen(false)}
      />

      <TabelKosongModal
        open={tabelKosongOpen}
        data={data}
        onClose={() => setTabelKosongOpen(false)}
      />

      <GroupByNikModal
        open={groupNikOpen}
        data={data}
        onClose={() => setGroupNikOpen(false)}
      />

      <CetakSuratModal row={cetakRow} onClose={() => setCetakRow(null)} />

      <SinglePesanModal
        row={pesanRow}
        onClose={() => setPesanRow(null)}
        onToast={(m, t) => showToast(m, t)}
      />

      <BulkPesanModal
        open={bulkPesanOpen}
        data={data}
        onClose={() => setBulkPesanOpen(false)}
        onToast={(m, t) => showToast(m, t)}
      />
    </div>
  );
}
