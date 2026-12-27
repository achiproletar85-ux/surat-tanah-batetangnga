import XLSX from "xlsx";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

const envPath = path.resolve(".env.local");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*([^#=]+?)\s*=\s*(.*)\s*$/);
    if (m) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("❌ NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY wajib diisi di .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const DEFAULT_XLSX =
  "C:/Users/Lenovo LOQ/.gemini/antigravity/brain/8e4893d9-83dc-4b85-8933-07c6f8f46b20/scratch/keuangan_ptsl.xlsx";
const inputPath = process.argv[2] || DEFAULT_XLSX;

function parseDateVal(val) {
  if (!val) return new Date().toISOString();
  if (val instanceof Date && !isNaN(val.getTime())) return val.toISOString();
  const d = new Date(String(val).trim());
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

async function main() {
  console.log("📖 Membaca file Keuangan PTSL:", inputPath);
  const wb = XLSX.readFile(inputPath, { cellDates: true });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets["TRANSAKSI"], { defval: "" });

  const payload = rows
    .filter((r) => String(r["ID_TRANSAKSI"] || "").trim() !== "")
    .map((r) => ({
      id_transaksi: String(r["ID_TRANSAKSI"]).trim(),
      tanggal: parseDateVal(r["TANGGAL"]),
      jenis: String(r["JENIS"] || "Pemasukan Cicilan").trim(),
      id_pemohon: String(r["ID_PEMOHON"] || "").trim(),
      nominal: Math.round(Number(String(r["NOMINAL"] || "0").replace(/[^0-9.-]/g, "")) || 0),
      keterangan: String(r["KETERANGAN"] || "").trim(),
      url_bukti: String(r["URL_BUKTI"] || "-").trim() || "-",
      modified_at: r["MODIFIED_AT"] ? parseDateVal(r["MODIFIED_AT"]) : null,
    }));

  console.log(`Total transaksi ditemukan: ${payload.length}`);

  for (let i = 0; i < payload.length; i += 200) {
    const chunk = payload.slice(i, i + 200);
    const { error } = await supabase
      .from("keuangan_ptsl")
      .upsert(chunk, { onConflict: "id_transaksi" });
    if (error) {
      console.error("❌ Gagal impor batch:", error.message);
      process.exit(1);
    }
    console.log(`✅ keuangan_ptsl: ${Math.min(i + 200, payload.length)} / ${payload.length}`);
  }

  console.log("🎉 Impor Keuangan PTSL ke Supabase selesai!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
