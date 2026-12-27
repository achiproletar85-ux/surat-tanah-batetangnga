import XLSX from "xlsx";
import fs from "fs";
import path from "path";

const DEFAULT_XLSX =
  "C:/Users/Lenovo LOQ/.gemini/antigravity/brain/8e4893d9-83dc-4b85-8933-07c6f8f46b20/.user_uploaded/media_1798275587062_6c6d9c1d.xlsx";

const inputPath = process.argv[2] || DEFAULT_XLSX;
const outPath = path.resolve("supabase/seed.sql");

function sqlStr(val) {
  if (val === null || val === undefined) return "''";
  const s = String(val).replace(/'/g, "''");
  return `'${s}'`;
}

function parseIndoOrIsoDate(val) {
  if (!val) return new Date().toISOString();
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString();
  }
  const str = String(val).trim();
  // ISO string
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const d = new Date(str);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  // Format Indonesia: "21/6/2026, 21.34.18" or "10/5/2026, 17.48.18"
  const m = str.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,\s*(\d{1,2})[.:](\d{1,2})(?:[.:](\d{1,2}))?)?/
  );
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    const year = Number(m[3]);
    const hh = Number(m[4] || 0);
    const mm = Number(m[5] || 0);
    const ss = Number(m[6] || 0);
    const d = new Date(Date.UTC(year, month, day, hh - 8, mm, ss));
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

const wb = XLSX.readFile(inputPath, { cellDates: true });
console.log("Sheets ditemukan:", wb.SheetNames);

const dbSheet = wb.Sheets["Database_Pendaftaran"];
const uploadSheet = wb.Sheets["Uploads"];
const logSheet = wb.Sheets["Log_Aktivitas"];

const dbRows = dbSheet ? XLSX.utils.sheet_to_json(dbSheet, { defval: "" }) : [];
const uploadRows = uploadSheet ? XLSX.utils.sheet_to_json(uploadSheet, { defval: "" }) : [];
const logRows = logSheet ? XLSX.utils.sheet_to_json(logSheet, { defval: "" }) : [];

console.log(`Database_Pendaftaran: ${dbRows.length} baris`);
console.log(`Uploads: ${uploadRows.length} baris`);
console.log(`Log_Aktivitas: ${logRows.length} baris`);

const lines = [];
lines.push("-- =====================================================================");
lines.push("-- SEED DATA HASIL MIGRASI DARI TANAH_FINAL.xlsx");
lines.push(`-- Dihasilkan otomatis pada: ${new Date().toISOString()}`);
lines.push("-- =====================================================================");
lines.push("");

const validIds = new Set();
const stats = { layanan: {}, status: {}, jenisTanah: {}, dusun: {} };

for (const row of dbRows) {
  const id = String(row["ID"] || "").trim();
  if (!id) continue;
  validIds.add(id);

  const createdAt = parseIndoOrIsoDate(row["TIMESTAMP"]);
  const layanan = normalizeLayanan(row["LAYANAN"]);
  const nama = String(row["NAMA"] || "-").trim();
  const hp = normalizePhone(row["HP"]);
  const pembayaran = String(row["PEMBAYARAN"] || "LUNAS").trim() || "LUNAS";
  const status = normalizeStatus(row["STATUS_BERKAS"]);
  const catatan = String(row["CATATAN_ADMIN"] || "").trim();
  const lastUpdated = row["LAST_UPDATED"]
    ? parseIndoOrIsoDate(row["LAST_UPDATED"])
    : createdAt;

  let rawObj = {};
  const rawStr = row["DATA_RAW"];
  if (rawStr && typeof rawStr === "string") {
    try {
      rawObj = JSON.parse(rawStr);
    } catch {
      rawObj = { _raw_fallback: rawStr };
    }
  } else if (rawStr && typeof rawStr === "object") {
    rawObj = rawStr;
  }

  stats.layanan[layanan] = (stats.layanan[layanan] || 0) + 1;
  stats.status[status] = (stats.status[status] || 0) + 1;
  const jt = rawObj.jenis_tanah || "Kosong";
  stats.jenisTanah[jt] = (stats.jenisTanah[jt] || 0) + 1;
  const ds = rawObj.dusun || "Kosong";
  stats.dusun[ds] = (stats.dusun[ds] || 0) + 1;

  const jsonSql = sqlStr(JSON.stringify(rawObj));

  lines.push(
    `INSERT INTO public.pendaftaran (id, created_at, layanan, nama, hp, pembayaran, data_raw, status_berkas, catatan_admin, last_updated) VALUES (` +
      `${sqlStr(id)}, ${sqlStr(createdAt)}, ${sqlStr(layanan)}, ${sqlStr(nama)}, ${sqlStr(hp)}, ${sqlStr(pembayaran)}, ${jsonSql}::jsonb, ${sqlStr(status)}, ${sqlStr(catatan)}, ${sqlStr(lastUpdated)}` +
      `) ON CONFLICT (id) DO UPDATE SET ` +
      `layanan = EXCLUDED.layanan, nama = EXCLUDED.nama, hp = EXCLUDED.hp, pembayaran = EXCLUDED.pembayaran, data_raw = EXCLUDED.data_raw, status_berkas = EXCLUDED.status_berkas, catatan_admin = EXCLUDED.catatan_admin, last_updated = EXCLUDED.last_updated;`
  );
}

lines.push("");
lines.push("-- DATA UPLOADS");
let skippedUploads = 0;
for (const row of uploadRows) {
  const regId = String(row["ID_REGISTRASI"] || "").trim();
  if (!regId || !validIds.has(regId)) {
    skippedUploads++;
    continue;
  }
  const jenis = String(row["JENIS_UPLOAD"] || "DOKUMEN").trim();
  const fileName = String(row["FILE_NAME"] || "dokumen.pdf").trim();
  const fileUrl = String(row["FILE_URL"] || "").trim();
  const fileId = String(row["FILE_ID"] || "").trim();
  const createdAt = parseIndoOrIsoDate(row["TIMESTAMP"]);

  lines.push(
    `INSERT INTO public.uploads (id_registrasi, jenis_upload, file_name, file_url, file_id, created_at) VALUES (` +
      `${sqlStr(regId)}, ${sqlStr(jenis)}, ${sqlStr(fileName)}, ${sqlStr(fileUrl)}, ${sqlStr(fileId)}, ${sqlStr(createdAt)}` +
      `);`
  );
}

lines.push("");
lines.push("-- DATA LOG AKTIVITAS");
for (const row of logRows) {
  const ts = parseIndoOrIsoDate(row["TIMESTAMP"]);
  const aksi = String(row["AKSI"] || "").trim();
  if (!aksi) continue;
  const regId = String(row["ID_REGISTRASI"] || "").trim();
  const detail = String(row["DETAIL"] || "").trim();
  const admin = String(row["ADMIN"] || "SISTEM").trim();

  lines.push(
    `INSERT INTO public.log_aktivitas (timestamp, aksi, id_registrasi, detail, admin) VALUES (` +
      `${sqlStr(ts)}, ${sqlStr(aksi)}, ${sqlStr(regId)}, ${sqlStr(detail)}, ${sqlStr(admin)}` +
      `);`
  );
}

fs.writeFileSync(outPath, lines.join("\n"), "utf8");
console.log(`Seed SQL berhasil dibuat: ${outPath}`);
console.log(`Uploads dilewati (ID tidak ada di Database_Pendaftaran): ${skippedUploads}`);
console.log("Statistik Layanan:", stats.layanan);
console.log("Statistik Status:", stats.status);
console.log("Statistik Jenis Tanah:", stats.jenisTanah);
console.log("Statistik Dusun:", stats.dusun);
