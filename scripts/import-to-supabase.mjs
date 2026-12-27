import XLSX from "xlsx";
import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

// Baca .env.local secara manual agar tidak butuh package dotenv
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
  console.error(
    "❌ NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY harus diisi di .env.local"
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const DEFAULT_XLSX =
  "C:/Users/Lenovo LOQ/.gemini/antigravity/brain/8e4893d9-83dc-4b85-8933-07c6f8f46b20/.user_uploaded/media_1798275587062_6c6d9c1d.xlsx";
const inputPath = process.argv[2] || DEFAULT_XLSX;

function parseIndoOrIsoDate(val) {
  if (!val) return new Date().toISOString();
  if (val instanceof Date && !isNaN(val.getTime())) return val.toISOString();
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  const m = str.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,\s*(\d{1,2})[.:](\d{1,2})(?:[.:](\d{1,2}))?)?/
  );
  if (m) {
    const d = new Date(
      Date.UTC(
        Number(m[3]),
        Number(m[2]) - 1,
        Number(m[1]),
        Number(m[4] || 0) - 8,
        Number(m[5] || 0),
        Number(m[6] || 0)
      )
    );
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  const fallback = new Date(str);
  return isNaN(fallback.getTime()) ? new Date().toISOString() : fallback.toISOString();
}

function normalizePhone(hp) {
  if (!hp) return "";
  let s = String(hp).trim();
  if (/^8\d+$/.test(s)) s = "0" + s;
  return s;
}

function normalizeLayanan(val) {
  const s = String(val || "HIBAH").trim().toUpperCase();
  if (s === "JUALBELI" || s === "JUAL BELI") return "JUALBELI";
  if (s === "AHLIWARIS" || s === "AHLI WARIS") return "AHLIWARIS";
  return "HIBAH";
}

function normalizeStatus(val) {
  const s = String(val || "PENDING").trim().toUpperCase().replace(/\s+/g, "_");
  const valid = ["PENDING", "DIPROSES", "SELESAI", "DITOLAK", "TMS", "SUDAH_DIUKUR"];
  return valid.includes(s) ? s : "PENDING";
}

async function upsertInBatches(table, rows, batchSize = 200, onConflict) {
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const query = onConflict
      ? supabase.from(table).upsert(chunk, { onConflict })
      : supabase.from(table).insert(chunk);
    const { error } = await query;
    if (error) {
      console.error(`❌ Gagal di ${table} batch ${i}:`, error.message);
      throw error;
    }
    console.log(`✅ ${table}: ${Math.min(i + batchSize, rows.length)} / ${rows.length}`);
  }
}

async function main() {
  console.log("📖 Membaca file:", inputPath);
  const wb = XLSX.readFile(inputPath, { cellDates: true });

  const dbRows = XLSX.utils.sheet_to_json(wb.Sheets["Database_Pendaftaran"], { defval: "" });
  const uploadRows = XLSX.utils.sheet_to_json(wb.Sheets["Uploads"], { defval: "" });
  const logRows = XLSX.utils.sheet_to_json(wb.Sheets["Log_Aktivitas"], { defval: "" });

  const validIds = new Set();
  const pendaftaranPayload = [];

  for (const row of dbRows) {
    const id = String(row["ID"] || "").trim();
    if (!id) continue;
    validIds.add(id);

    let rawObj = {};
    const rawStr = row["DATA_RAW"];
    if (rawStr && typeof rawStr === "string") {
      try {
        rawObj = JSON.parse(rawStr);
      } catch {
        rawObj = { _raw_fallback: rawStr };
      }
    }

    const createdAt = parseIndoOrIsoDate(row["TIMESTAMP"]);
    pendaftaranPayload.push({
      id,
      created_at: createdAt,
      layanan: normalizeLayanan(row["LAYANAN"]),
      nama: String(row["NAMA"] || "-").trim(),
      hp: normalizePhone(row["HP"]),
      pembayaran: String(row["PEMBAYARAN"] || "LUNAS").trim() || "LUNAS",
      data_raw: rawObj,
      status_berkas: normalizeStatus(row["STATUS_BERKAS"]),
      catatan_admin: String(row["CATATAN_ADMIN"] || "").trim(),
      last_updated: row["LAST_UPDATED"] ? parseIndoOrIsoDate(row["LAST_UPDATED"]) : createdAt,
    });
  }

  await upsertInBatches("pendaftaran", pendaftaranPayload, 200, "id");

  const uploadsPayload = uploadRows
    .filter((r) => validIds.has(String(r["ID_REGISTRASI"] || "").trim()))
    .map((r) => ({
      id_registrasi: String(r["ID_REGISTRASI"]).trim(),
      jenis_upload: String(r["JENIS_UPLOAD"] || "DOKUMEN").trim(),
      file_name: String(r["FILE_NAME"] || "dokumen.pdf").trim(),
      file_url: String(r["FILE_URL"] || "").trim(),
      file_id: String(r["FILE_ID"] || "").trim(),
      created_at: parseIndoOrIsoDate(r["TIMESTAMP"]),
    }));

  if (uploadsPayload.length > 0) {
    await upsertInBatches("uploads", uploadsPayload, 200);
  }

  const logPayload = logRows
    .filter((r) => String(r["AKSI"] || "").trim() !== "")
    .map((r) => ({
      timestamp: parseIndoOrIsoDate(r["TIMESTAMP"]),
      aksi: String(r["AKSI"]).trim(),
      id_registrasi: String(r["ID_REGISTRASI"] || "").trim(),
      detail: String(r["DETAIL"] || "").trim(),
      admin: String(r["ADMIN"] || "SISTEM").trim(),
    }));

  if (logPayload.length > 0) {
    await upsertInBatches("log_aktivitas", logPayload, 500);
  }

  console.log("🎉 Migrasi TANAH_FINAL.xlsx ke Supabase selesai!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
