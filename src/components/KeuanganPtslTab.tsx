"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Receipt,
  Search,
  CheckCircle2,
  Printer,
  Trash2,
  PlusCircle,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { KeuanganPtslRow, PendaftaranRow } from "@/types/pendaftaran";
import {
  deleteTransaksiKeuangan,
  fetchKeuanganPtsl,
  saveTransaksiKeuangan,
} from "@/lib/api";
import { formatRupiahInput, formatTanggalIndo, terbilang } from "@/lib/utils";
import { escapeHtml, printHtmlDocument } from "@/lib/printHelper";

interface KeuanganPtslTabProps {
  pendaftaranList: PendaftaranRow[];
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const QUICK_NOMINALS = [50000, 100000, 150000, 200000, 300000, 500000];

export default function KeuanganPtslTab({
  pendaftaranList,
  onSuccess,
  onError,
}: KeuanganPtslTabProps) {
  const [rows, setRows] = useState<KeuanganPtslRow[]>([]);
  const [tableMissing, setTableMissing] = useState(false);
  const [loading, setLoading] = useState(false);

  // Form Input Pembayaran
  const [jenis, setJenis] = useState<
    "Pemasukan Cicilan" | "Pemasukan Lainnya" | "Pengeluaran"
  >("Pemasukan Cicilan");
  const [idInput, setIdInput] = useState("");
  const [nominalStr, setNominalStr] = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  // Filter Tabel
  const [search, setSearch] = useState("");
  const [filterJenis, setFilterJenis] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchKeuanganPtsl();
      setRows(res.rows);
      setTableMissing(res.tableMissing);
    } catch (e) {
      onError(e instanceof Error ? e.message : "Gagal memuat data keuangan");
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pendaftaranMap = useMemo(() => {
    const m: Record<string, PendaftaranRow> = {};
    for (const p of pendaftaranList) {
      m[p.id.toUpperCase()] = p;
    }
    return m;
  }, [pendaftaranList]);

  // Lookup peserta otomatis berdasarkan ID yang diketik
  const matchedPeserta = useMemo(() => {
    const q = idInput.trim().toUpperCase();
    if (!q) return null;
    if (pendaftaranMap[q]) return pendaftaranMap[q];
    // Coba cari juga jika mengetik bagian angka atau nama
    if (q.length >= 3) {
      return (
        pendaftaranList.find(
          (p) =>
            p.id.toUpperCase() === q ||
            p.id.toUpperCase().includes(q) ||
            p.nama.toUpperCase() === q
        ) || null
      );
    }
    return null;
  }, [idInput, pendaftaranList, pendaftaranMap]);

  // Riwayat & total bayar peserta yang sedang dipilih
  const pesertaHistory = useMemo(() => {
    if (!matchedPeserta) return { count: 0, total: 0, list: [] as KeuanganPtslRow[] };
    const list = rows.filter(
      (r) =>
        r.id_pemohon.toUpperCase() === matchedPeserta.id.toUpperCase() &&
        !r.jenis.toLowerCase().includes("pengeluaran")
    );
    const total = list.reduce((acc, r) => acc + (Number(r.nominal) || 0), 0);
    return { count: list.length, total, list };
  }, [matchedPeserta, rows]);

  // Statistik Kas
  const stats = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    for (const r of rows) {
      const nom = Number(r.nominal) || 0;
      if (r.jenis.toLowerCase().includes("pengeluaran")) keluar += nom;
      else masuk += nom;
    }
    return {
      masuk,
      keluar,
      saldo: masuk - keluar,
      count: rows.length,
    };
  }, [rows]);

  // Filter tabel transaksi
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterJenis !== "all" && r.jenis !== filterJenis) return false;
      if (q) {
        const p = pendaftaranMap[r.id_pemohon.toUpperCase()];
        const hit =
          r.id_transaksi.toLowerCase().includes(q) ||
          r.id_pemohon.toLowerCase().includes(q) ||
          (r.keterangan || "").toLowerCase().includes(q) ||
          (p?.nama || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [rows, filterJenis, search, pendaftaranMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nominal = parseInt(nominalStr.replace(/\D/g, ""), 10) || 0;
    if (nominal <= 0) {
      onError("Masukkan nominal pembayaran yang valid!");
      return;
    }
    if (jenis === "Pemasukan Cicilan" && !idInput.trim()) {
      onError("Masukkan ID Peserta (contoh: REG-775892)!");
      return;
    }

    const finalIdPemohon =
      jenis === "Pengeluaran"
        ? "Pengeluaran"
        : matchedPeserta?.id || idInput.trim().toUpperCase();

    const defaultKet =
      jenis === "Pemasukan Cicilan"
        ? pesertaHistory.count === 0
          ? "Pembayaran Pertama"
          : `Pembayaran Ke-${pesertaHistory.count + 1}`
        : jenis;

    setSaving(true);
    try {
      const saved = await saveTransaksiKeuangan({
        jenis,
        id_pemohon: finalIdPemohon,
        nominal,
        keterangan: keterangan.trim() || defaultKet,
        buktiFile,
      });
      onSuccess(
        `Transaksi ${saved.id_transaksi} (Rp ${nominal.toLocaleString("id-ID")}) berhasil disimpan!`
      );
      setIdInput("");
      setNominalStr("");
      setKeterangan("");
      setBuktiFile(null);
      loadData();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Gagal menyimpan transaksi");
    } finally {
      setSaving(false);
    }
  }

  function handleCetakKwitansi(r: KeuanganPtslRow) {
    const peserta = pendaftaranMap[r.id_pemohon.toUpperCase()];
    const nama = peserta?.nama || r.id_pemohon;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Kwitansi ${escapeHtml(r.id_transaksi)}</title>
    <style>
      @page { size: A5 landscape; margin: 12mm; }
      body { font-family: Arial, sans-serif; font-size: 10.5pt; color: #111; margin: 0; }
      .box { border: 2px solid #1e293b; padding: 14px 18px; border-radius: 8px; }
      .head { text-align: center; border-bottom: 2px solid #1e293b; padding-bottom: 8px; margin-bottom: 12px; }
      table { width: 100%; border-collapse: collapse; font-size: 10pt; }
      td { padding: 4px 6px; vertical-align: top; }
      .nom { font-size: 13pt; font-weight: bold; background: #ecfdf5; padding: 6px 12px; border: 1px solid #10b981; display: inline-block; margin-top: 6px; }
    </style></head><body>
      <div class="box">
        <div class="head">
          <div style="font-weight:bold; font-size:12pt;">KWITANSI PEMBAYARAN PTSL DESA BATETANGNGA</div>
          <div style="font-size:9pt; color:#475569;">No. Transaksi: ${escapeHtml(r.id_transaksi)} • Tanggal: ${escapeHtml(formatTanggalIndo(r.tanggal))}</div>
        </div>
        <table>
          <tr><td width="150"><b>Telah Terima Dari</b></td><td width="12">:</td><td><b>${escapeHtml(nama)}</b> (${escapeHtml(r.id_pemohon)})</td></tr>
          <tr><td><b>Jenis Transaksi</b></td><td>:</td><td>${escapeHtml(r.jenis)}</td></tr>
          <tr><td><b>Untuk Pembayaran</b></td><td>:</td><td>${escapeHtml(r.keterangan || "-")}</td></tr>
          <tr><td><b>Terbilang</b></td><td>:</td><td><i>${escapeHtml(terbilang(r.nominal))} Rupiah</i></td></tr>
        </table>
        <div style="display:flex; justify-content:space-between; align-items:flex-end; margin-top:16px;">
          <div class="nom">Rp ${r.nominal.toLocaleString("id-ID")},-</div>
          <div style="text-align:center; font-size:9.5pt;">
            <div>Batetangnga, ${escapeHtml(formatTanggalIndo(r.tanggal))}</div>
            <div>Penerima / Bendahara PTSL</div>
            <div style="height:40px;"></div>
            <div>( .................................... )</div>
          </div>
        </div>
      </div>
    </body></html>`;
    printHtmlDocument(html);
  }

  function handleCetakLaporan() {
    const rowsHtml = filtered
      .map((r, i) => {
        const p = pendaftaranMap[r.id_pemohon.toUpperCase()];
        const isOut = r.jenis.toLowerCase().includes("pengeluaran");
        return `<tr style="${isOut ? "background:#fef2f2;" : ""}">
          <td align="center">${i + 1}</td>
          <td>${escapeHtml(formatTanggalIndo(r.tanggal))}</td>
          <td><b>${escapeHtml(r.id_transaksi)}</b></td>
          <td>${escapeHtml(r.jenis)}</td>
          <td>${escapeHtml(r.id_pemohon)}${p ? ` (${escapeHtml(p.nama)})` : ""}</td>
          <td align="right"><b>Rp ${r.nominal.toLocaleString("id-ID")}</b></td>
          <td>${escapeHtml(r.keterangan || "-")}</td>
        </tr>`;
      })
      .join("");

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Laporan Keuangan PTSL</title>
    <style>
      @page { size: A4 landscape; margin: 10mm; }
      body { font-family: Arial, sans-serif; font-size: 9pt; color: #111; margin: 0; }
      h2 { text-align: center; margin: 0 0 4px 0; font-size: 13pt; }
      p.sub { text-align: center; margin: 0 0 10px 0; font-size: 9pt; color: #475569; }
      table { width: 100%; border-collapse: collapse; }
      thead { display: table-header-group; }
      th { background: #1e293b; color: #fff; padding: 5px; border: 1px solid #334155; font-size: 8pt; text-align: left; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      td { padding: 4px 5px; border: 1px solid #cbd5e1; font-size: 8pt; }
      tr { page-break-inside: avoid; }
    </style></head><body>
      <h2>LAPORAN KEUANGAN PTSL DESA BATETANGNGA</h2>
      <p class="sub">Total Pemasukan: Rp ${stats.masuk.toLocaleString("id-ID")} • Total Pengeluaran: Rp ${stats.keluar.toLocaleString("id-ID")} • Saldo: Rp ${stats.saldo.toLocaleString("id-ID")}</p>
      <table>
        <thead><tr>
          <th width="28" style="text-align:center;">No</th>
          <th width="80">Tanggal</th>
          <th width="120">ID Transaksi</th>
          <th width="110">Jenis</th>
          <th>ID Pemohon / Nama</th>
          <th width="95" style="text-align:right;">Nominal</th>
          <th>Keterangan</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </body></html>`;
    printHtmlDocument(html);
  }

  return (
    <div className="space-y-5">
      {tableMissing && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 text-xs text-amber-900 space-y-2">
          <div className="font-extrabold text-sm">
            ⚠️ Tabel <code>keuangan_ptsl</code> Belum Dibuat di Supabase
          </div>
          <p>
            Jalankan isi file <code>supabase/keuangan_schema.sql</code> di{" "}
            <strong>Supabase SQL Editor</strong>, lalu jalankan{" "}
            <code>node scripts/import-keuangan.mjs</code> untuk mengimpor 359
            transaksi dari Google Sheets PTSL.
          </p>
        </div>
      )}

      {/* 1. Ringkasan Kas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 border-t-4 border-t-emerald-500 shadow-xs">
          <div className="flex justify-between items-start">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Total Pemasukan
              </div>
              <div className="text-xl font-extrabold text-emerald-600 mt-1">
                Rp {stats.masuk.toLocaleString("id-ID")}
              </div>
            </div>
            <div className="p-2 rounded-xl bg-emerald-100 text-emerald-600">
              <ArrowDownCircle className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 border-t-4 border-t-rose-500 shadow-xs">
          <div className="flex justify-between items-start">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Total Pengeluaran
              </div>
              <div className="text-xl font-extrabold text-rose-600 mt-1">
                Rp {stats.keluar.toLocaleString("id-ID")}
              </div>
            </div>
            <div className="p-2 rounded-xl bg-rose-100 text-rose-600">
              <ArrowUpCircle className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 border-t-4 border-t-indigo-500 shadow-xs">
          <div className="flex justify-between items-start">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Saldo Kas PTSL
              </div>
              <div className="text-xl font-extrabold text-indigo-700 mt-1">
                Rp {stats.saldo.toLocaleString("id-ID")}
              </div>
            </div>
            <div className="p-2 rounded-xl bg-indigo-100 text-indigo-600">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/80 border-t-4 border-t-violet-500 shadow-xs">
          <div className="flex justify-between items-start">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Total Transaksi
              </div>
              <div className="text-xl font-extrabold text-violet-700 mt-1">
                {stats.count.toLocaleString("id-ID")}
              </div>
            </div>
            <div className="p-2 rounded-xl bg-violet-100 text-violet-600">
              <Receipt className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Form Input Pembayaran Cepat */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-indigo-100 text-indigo-700">
              <PlusCircle className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Input Pembayaran / Transaksi Baru
              </h3>
              <p className="text-[11px] text-slate-500">
                Masukkan ID peserta yang sudah ada (mis. <code>REG-775892</code>) lalu tulis nominalnya
              </p>
            </div>
          </div>

          <div className="inline-flex bg-slate-100 p-1 rounded-xl text-xs font-bold">
            {(
              [
                "Pemasukan Cicilan",
                "Pemasukan Lainnya",
                "Pengeluaran",
              ] as const
            ).map((j) => (
              <button
                key={j}
                type="button"
                onClick={() => setJenis(j)}
                className={`px-3 py-1.5 rounded-lg transition ${
                  jenis === j
                    ? j === "Pengeluaran"
                      ? "bg-rose-600 text-white shadow-xs"
                      : "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {j}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {jenis !== "Pengeluaran" && (
            <div className="md:col-span-4">
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                ID Peserta / Nama *
              </label>
              <input
                type="text"
                value={idInput}
                onChange={(e) => setIdInput(e.target.value)}
                placeholder="Contoh: REG-775892"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-mono font-bold bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none"
              />
              {matchedPeserta && (
                <div className="mt-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 space-y-0.5">
                  <div className="font-extrabold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    {matchedPeserta.nama} ({matchedPeserta.id})
                  </div>
                  <div className="text-[10px] text-emerald-700">
                    📍 {matchedPeserta.data_raw?.dusun || "-"} • 🌱{" "}
                    {matchedPeserta.data_raw?.jenis_tanah || "-"}
                  </div>
                  <div className="text-[10px] font-bold text-indigo-700">
                    Sudah bayar {pesertaHistory.count}x (Total: Rp{" "}
                    {pesertaHistory.total.toLocaleString("id-ID")})
                  </div>
                </div>
              )}
            </div>
          )}

          <div className={jenis === "Pengeluaran" ? "md:col-span-4" : "md:col-span-4"}>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Nominal (Rp) *
            </label>
            <input
              type="text"
              value={nominalStr}
              onChange={(e) => setNominalStr(formatRupiahInput(e.target.value))}
              placeholder="Contoh: 100.000"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-extrabold text-indigo-700 bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none"
            />
            <div className="flex flex-wrap gap-1 mt-1.5">
              {QUICK_NOMINALS.map((nom) => (
                <button
                  key={nom}
                  type="button"
                  onClick={() => setNominalStr(nom.toLocaleString("id-ID"))}
                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-indigo-100 text-slate-700 hover:text-indigo-700 text-[10px] font-bold transition"
                >
                  +{(nom / 1000).toFixed(0)}rb
                </button>
              ))}
            </div>
          </div>

          <div className={jenis === "Pengeluaran" ? "md:col-span-5" : "md:col-span-4"}>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Keterangan & Bukti (Opsional)
            </label>
            <input
              type="text"
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder={
                jenis === "Pemasukan Cicilan"
                  ? "Otomatis: Pembayaran Pertama / Ke-2..."
                  : "Keterangan transaksi..."
              }
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none mb-2"
            />
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={(e) =>
                setBuktiFile(e.target.files ? e.target.files[0] : null)
              }
              className="text-[10px] text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-bold file:bg-slate-100 file:text-slate-700"
            />
          </div>

          {jenis === "Pengeluaran" && (
            <div className="md:col-span-3 flex items-end h-full">
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-sm transition"
              >
                {saving ? "Menyimpan..." : "💸 Catat Pengeluaran"}
              </button>
            </div>
          )}
        </div>

        {jenis !== "Pengeluaran" && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-extrabold shadow-md transition"
            >
              {saving ? "Menyimpan..." : "💾 Simpan Pembayaran"}
            </button>
          </div>
        )}
      </form>

      {/* 3. Riwayat Transaksi */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 flex-1 min-w-[220px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <Search className="w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari ID transaksi, REG-..., nama peserta, keterangan..."
              className="w-full bg-transparent text-xs outline-none"
            />
          </div>

          <select
            value={filterJenis}
            onChange={(e) => {
              setFilterJenis(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-slate-50"
          >
            <option value="all">Semua Jenis</option>
            <option value="Pemasukan Cicilan">Pemasukan Cicilan</option>
            <option value="Pemasukan Lainnya">Pemasukan Lainnya</option>
            <option value="Pengeluaran">Pengeluaran</option>
          </select>

          <button
            onClick={handleCetakLaporan}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 ring-1 ring-violet-200 text-xs font-bold"
          >
            <Printer className="w-3.5 h-3.5" /> Cetak Laporan PDF
          </button>

          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-slate-900 text-slate-200 text-[10px] font-bold uppercase tracking-wider">
                <th className="py-3 px-3.5">Tanggal & ID</th>
                <th className="py-3 px-3.5">Jenis</th>
                <th className="py-3 px-3.5">Peserta / ID Pemohon</th>
                <th className="py-3 px-3.5 text-right">Nominal</th>
                <th className="py-3 px-3.5">Keterangan</th>
                <th className="py-3 px-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-slate-400">
                    ⏳ Memuat transaksi Keuangan PTSL...
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-slate-400">
                    📭 Belum ada data transaksi
                  </td>
                </tr>
              ) : (
                paged.map((r) => {
                  const p = pendaftaranMap[r.id_pemohon.toUpperCase()];
                  const isOut = r.jenis.toLowerCase().includes("pengeluaran");
                  return (
                    <tr
                      key={r.id_transaksi}
                      className={
                        isOut
                          ? "bg-rose-50/40 hover:bg-rose-50"
                          : "hover:bg-slate-50"
                      }
                    >
                      <td className="py-2.5 px-3.5">
                        <div className="font-mono font-bold text-[11px] text-slate-700">
                          {r.id_transaksi}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {formatTanggalIndo(r.tanggal)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isOut
                              ? "bg-rose-100 text-rose-800"
                              : r.jenis.includes("Cicilan")
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {r.jenis}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-bold text-slate-800">
                          {p ? p.nama : r.id_pemohon}
                        </div>
                        <div className="text-[10px] font-mono text-indigo-600">
                          {r.id_pemohon}
                        </div>
                      </td>
                      <td
                        className={`py-2.5 px-3.5 text-right font-extrabold whitespace-nowrap ${
                          isOut ? "text-rose-600" : "text-emerald-700"
                        }`}
                      >
                        {isOut ? "-" : "+"} Rp{" "}
                        {(Number(r.nominal) || 0).toLocaleString("id-ID")}
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-600 max-w-[240px]">
                        <div className="line-clamp-2">{r.keterangan || "-"}</div>
                      </td>
                      <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                        <div className="inline-flex gap-1">
                          {r.url_bukti && r.url_bukti !== "-" && (
                            <a
                              href={r.url_bukti}
                              target="_blank"
                              rel="noreferrer"
                              title="Lihat Bukti"
                              className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            onClick={() => handleCetakKwitansi(r)}
                            title="Cetak Kwitansi"
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async () => {
                              if (!confirm(`Hapus transaksi ${r.id_transaksi}?`))
                                return;
                              try {
                                await deleteTransaksiKeuangan(r.id_transaksi);
                                onSuccess("Transaksi dihapus");
                                loadData();
                              } catch (e) {
                                onError(
                                  e instanceof Error ? e.message : "Gagal hapus"
                                );
                              }
                            }}
                            title="Hapus"
                            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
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

        {filtered.length > 0 && (
          <div className="p-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              {filtered.length} transaksi • Hal {safePage} / {totalPages}
            </span>
            <div className="flex gap-1.5">
              <button
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 font-semibold disabled:opacity-40"
              >
                ← Prev
              </button>
              <button
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 font-semibold disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
