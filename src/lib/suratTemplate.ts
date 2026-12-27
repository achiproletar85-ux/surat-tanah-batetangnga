import { PendaftaranRow } from "@/types/pendaftaran";
import {
  formatBatas,
  formatTanggalSurat,
  getPihakKedua,
  getPihakPertama,
  hitungUmur,
  terbilang,
} from "./utils";

function esc(val?: string): string {
  return String(val || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function generateSuratHtml(
  row: PendaftaranRow,
  tanggalSurat: string,
  kepalaDesa: string
): string {
  const raw = row.data_raw || {};
  const isHibah = row.layanan === "HIBAH";
  const isJualBeli = row.layanan === "JUALBELI";
  const isAhliWaris = row.layanan === "AHLIWARIS";

  const judul = isHibah
    ? "SURAT PERNYATAAN PEMBERIAN/HIBAH"
    : isJualBeli
    ? "SURAT PERNYATAAN PENGOPERAN/PENGALIHAN HAK"
    : "SURAT KETERANGAN dan PERNYATAAN AHLI WARIS";

  const nomorSurat = raw._nomorSuratTercetak || ".... /Des.Bat/140.1/..../2026";

  const p1Nama =
    (isHibah
      ? raw.pemberi_nama
      : isJualBeli
      ? raw.penjual_nama
      : raw.almarhum_nama) || getPihakPertama(row);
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

  const p2Nama =
    (isHibah
      ? raw.penerima_nama
      : isJualBeli
      ? raw.pembeli_nama
      : raw.pasangan_nama || row.nama) || getPihakKedua(row);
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

  const p1Ttl = `${p1Tempat || "-"} / ${p1Tgl ? formatTanggalSurat(p1Tgl) : "-"}`;
  const p2Ttl = `${p2Tempat || "-"} / ${p2Tgl ? formatTanggalSurat(p2Tgl) : "-"}`;

  let bodyHtml = "";

  if (isAhliWaris) {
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

    // Buat tabel 2 kolom untuk daftar anak
    let anakRowsHtml = "";
    for (let i = 0; i < anakList.length; i += 2) {
      const a1 = anakList[i];
      const a2 = anakList[i + 1];
      const renderCell = (a: typeof a1 | undefined) =>
        a
          ? `<td width="50%" valign="top" style="padding:4px 8px 8px 0;">
              <table width="100%" cellspacing="0" cellpadding="1" style="font-size:11pt;">
                <tr><td width="82"><b>${a.no}. Nama</b></td><td width="10">:</td><td><b>${esc(a.nama).toUpperCase()}</b></td></tr>
                <tr><td style="padding-left:14px;">TTL</td><td>:</td><td>${esc(a.tempat)}, ${esc(a.tgl)}</td></tr>
                <tr><td style="padding-left:14px;">Pekerjaan</td><td>:</td><td>${esc(a.pekerjaan)}</td></tr>
                <tr><td style="padding-left:14px;">Alamat</td><td>:</td><td>${esc(a.alamat)}</td></tr>
              </table>
            </td>`
          : `<td width="50%"></td>`;
      anakRowsHtml += `<tr>${renderCell(a1)}${renderCell(a2)}</tr>`;
    }

    const ttdAnakHtml =
      anakList.length > 0
        ? anakList
            .map(
              (a) =>
                `<tr>
                  <td style="padding:10px 0; font-weight:bold; text-transform:uppercase;">${a.no}. ${esc(a.nama)}</td>
                  <td align="right" style="padding:10px 0;">( ............................ )</td>
                </tr>`
            )
            .join("")
        : `<tr>
            <td style="padding:10px 0; font-weight:bold; text-transform:uppercase;">1. ${esc(raw.nama_lengkap || row.nama)}</td>
            <td align="right" style="padding:10px 0;">( ............................ )</td>
          </tr>`;

    bodyHtml = `
      <p style="margin:0 0 6px 0;">Kami yang bertanda tangan dibawah ini adalah para ahli waris dari Almarhum/mah :</p>
      <p align="center" style="margin:6px 0 10px 0; font-size:12.5pt; font-weight:bold; text-transform:uppercase;">= ${esc(raw.almarhum_nama || "-")} =</p>
      <p style="text-align:justify; margin:0 0 12px 0;">
        menerangkan dengan sesungguhnya dan sanggup diangkat sumpah, bahwa Almarhumah/Mah
        <b>${esc(raw.almarhum_nama || "-").toUpperCase()}</b>, yang telah meninggal dunia di Desa/Kel Batetangnga,
        pada Tahun ${esc(raw.tahun_pemberian || "-")} dari perkawinannya dengan Istri/Suami:
        <b>${esc(raw.pasangan_nama || "-").toUpperCase()}</b> dilahirkan
        <b>${jumlahAnak} (${esc(raw.jumlah_anak_terbilang || terbilang(jumlahAnak))})</b> Orang anak yaitu :
      </p>

      <table width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:10px;">
        ${anakRowsHtml}
      </table>

      <p style="text-align:justify; margin:0 0 8px 0;">
        Demikian kami Anak dengan jumlah <b>${jumlahAnak} (${esc(raw.jumlah_anak_terbilang || terbilang(jumlahAnak))})</b> anak
        adalah ahli waris dari mendiang <b>${esc(raw.almarhum_nama || "-").toUpperCase()}</b>,
        telah sepakat untuk membagi harta warisan dengan pembagian sebagai berikut :
      </p>
      <p style="text-align:justify; margin:0 0 10px 0;">
        Memberikan kepada ahli waris An. <b>${esc(raw.nama_lengkap || row.nama).toUpperCase()}</b>,
        atas seluruh harta warisan berupa tanah <b>${esc(raw.jenis_tanah || "-")}</b> seluas &plusmn;
        <b>${esc(raw.luas_tanah || "-")}</b> M&sup2; yang terletak di ${esc(raw.alamat_tanah || "-")}
        Dusun ${esc(raw.dusun || "-")} Desa Batetangnga, Kecamatan Binuang, Kabupaten Polewali Mandar,
        dengan batas-batas sbb :
      </p>

      <table width="100%" cellspacing="0" cellpadding="2" style="margin-bottom:10px;">
        <tr><td width="150">Sebelah Utara</td><td width="12">:</td><td>${esc(formatBatas(raw.batas_utara))}</td></tr>
        <tr><td>Sebelah Timur</td><td>:</td><td>${esc(formatBatas(raw.batas_timur))}</td></tr>
        <tr><td>Sebelah Selatan</td><td>:</td><td>${esc(formatBatas(raw.batas_selatan))}</td></tr>
        <tr><td>Sebelah Barat</td><td>:</td><td>${esc(formatBatas(raw.batas_barat))}</td></tr>
      </table>

      <p style="text-align:justify; margin:0 0 14px 0;">
        Demikian surat keterangan dan pernyataan ahli waris ini kami buat dengan sebenar-benarnya atas dasar kesepakatan
        dan tanpa ada paksaan atau tekanan baik dari sesama ahli waris maupun dari pihak lain.
      </p>

      <p align="right" style="margin:0 0 8px 0;">Batetangnga, ${esc(tanggalSurat)}</p>

      <p style="margin:0 0 4px 0; font-weight:bold;">Para Ahli Waris,</p>
      <table width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:14px;">
        ${ttdAnakHtml}
      </table>

      <p align="center" style="margin:0 0 8px 0;">Saksi-Saksi :</p>
      <table width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:18px;">
        <tr>
          <td width="50%" align="center" style="font-weight:bold; text-transform:uppercase;">1. ${esc(raw.saksi1_nama || "........................")}</td>
          <td width="50%" align="center" style="font-weight:bold; text-transform:uppercase;">2. ${esc(raw.saksi2_nama || "........................")}</td>
        </tr>
      </table>

      <table width="100%" cellspacing="0" cellpadding="0">
        <tr>
          <td width="50%"></td>
          <td width="50%" valign="top">
            <table width="100%" cellspacing="0" cellpadding="1">
              <tr><td width="65">Nomor</td><td width="10">:</td><td>${esc(nomorSurat)}</td></tr>
              <tr><td>Tanggal</td><td>:</td><td>${esc(tanggalSurat)}</td></tr>
            </table>
            <div align="center" style="margin-top:6px;">
              <div>Disaksikan dan Dibenarkan Oleh</div>
              <div>Kepala Desa Batetangnga</div>
              <div style="height:56px;">&nbsp;</div>
              <div style="font-weight:bold; text-decoration:underline; text-transform:uppercase;">${esc(kepalaDesa)}</div>
            </div>
          </td>
        </tr>
      </table>
    `;
  } else {
    const formatLuas = (val?: string | number | null) => {
      const s = String(val ?? "").trim();
      if (!s) return "-";
      return /^\d+$/.test(s) ? Number(s).toLocaleString("id-ID") : s;
    };

    const isiPernyataan = isHibah
      ? `Pihak Pertama dengan ini memberikan/Menghibahkan Sebidang <b>${esc(raw.jenis_tanah || "Tanah")}</b> seluas &plusmn; <b>${esc(raw.luas_tanah || "-")}</b> Meter Persegi (M&sup2;) yang terletak di ${esc(raw.alamat_tanah || "-")} Dusun ${esc(raw.dusun || "-")} Desa Batetangnga Kecamatan Binuang Kabupaten Polewali Mandar Kepada Pihak Kedua Pada tahun ${esc(raw.tahun_pemberian || "-")} Dengan batas-batas sebagai berikut :`
      : `Pihak Pertama dengan ini menyatakan telah melakukan Pengoperan Hak Atas sebidang tanah (${esc(raw.jenis_tanah || "Tanah")}) seluas Kurang Lebih &plusmn; <b>${esc(formatLuas(raw.luas_tanah))}</b> Meter Persegi (M&sup2;) yang terletak di ${esc(raw.alamat_tanah || "-")} Dusun ${esc(raw.dusun || "-")} Desa Batetangnga Kecamatan Binuang, Kabupaten Polewali Mandar kepada Pihak Kedua pada tahun ${esc(raw.tahun_pemberian || "-")} dengan batas-batas sebagai berikut :`;

    const isiPenerimaan = isHibah
      ? `dan Pihak Kedua menerima pemberian/Hibah atas tanah tersebut.`
      : `dan Pihak Kedua menerima Pengalihan Hak Milik Tanah tersebut dari Pihak Pertama dengan Senilai <b>Rp ${esc(raw.harga_pembelian || "0")}</b> (${esc(raw.harga_terbilang || "Nol Rupiah")}), Pihak Kedua telah ${raw.status_bayar === "BELUM LUNAS" ? "melakukan transaksi (Belum Lunas)" : "melunasi"} Pembelian Tanah tersebut dan Pihak Pertama mengaku telah menerima seluruh biaya Pembelian atas tanah tersebut.`;

    const penutup = isHibah
      ? `Demikian surat pernyataan Pemberian/Hibah ini kami buat dan kami tanda tangani bersama dihadapan 2 (dua) orang saksi yang tersebut namanya dibawah ini untuk dipergunakan seperlunya dan sebagai bukti dikemudian hari.`
      : `Demikian Pernyataan Pengalihan Hak Milik tanah ini kami buat dan kami tanda tangani bersama dihadapan 2 (dua) orang Saksi yang tersebut namanya dibawah ini untuk dipergunakan seperlunya dan sebagai bukti dikemudian hari.`;

    bodyHtml = `
      <p style="margin:0 0 5px 0;">Yang bertanda tangan dibawah ini :</p>

      <table width="100%" cellspacing="0" cellpadding="1" style="margin-bottom:2px;">
        <tr><td width="160">N a m a</td><td width="12">:</td><td><b>${esc(p1Nama).toUpperCase()}</b></td></tr>
        <tr><td>Tempat/Tanggal Lahir</td><td>:</td><td>${esc(p1Ttl)}</td></tr>
        <tr><td>Umur</td><td>:</td><td>${esc(hitungUmur(p1Tgl))}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${esc(p1Pekerjaan || "-")}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${esc(p1Alamat || "-")}</td></tr>
      </table>
      <p style="margin:2px 0 8px 115px; font-weight:bold;">Selanjutnya disebut PIHAK PERTAMA</p>

      <table width="100%" cellspacing="0" cellpadding="1" style="margin-bottom:2px;">
        <tr><td width="160">N a m a</td><td width="12">:</td><td><b>${esc(p2Nama).toUpperCase()}</b></td></tr>
        <tr><td>Tempat/Tanggal Lahir</td><td>:</td><td>${esc(p2Ttl)}</td></tr>
        <tr><td>Umur</td><td>:</td><td>${esc(hitungUmur(p2Tgl))}</td></tr>
        <tr><td>Pekerjaan</td><td>:</td><td>${esc(p2Pekerjaan || "-")}</td></tr>
        <tr><td>Alamat</td><td>:</td><td>${esc(p2Alamat || "-")}</td></tr>
      </table>
      <p style="margin:2px 0 8px 115px; font-weight:bold;">Selanjutnya disebut PIHAK KEDUA</p>

      <p style="text-align:justify; margin:0 0 6px 0;">${isiPernyataan}</p>

      <table width="100%" cellspacing="0" cellpadding="1" style="margin-bottom:6px;">
        <tr><td width="160">Utara</td><td width="12">:</td><td>${esc(formatBatas(raw.batas_utara))}</td></tr>
        <tr><td>Timur</td><td>:</td><td>${esc(formatBatas(raw.batas_timur))}</td></tr>
        <tr><td>Selatan</td><td>:</td><td>${esc(formatBatas(raw.batas_selatan))}</td></tr>
        <tr><td>Barat</td><td>:</td><td>${esc(formatBatas(raw.batas_barat))}</td></tr>
      </table>

      <p style="text-align:justify; margin:0 0 4px 0;">${isiPenerimaan}</p>
      <p style="text-align:justify; margin:0 0 10px 0;">${penutup}</p>

      <p align="right" style="margin:0 0 4px 0;">Batetangnga, ${esc(tanggalSurat)}</p>

      <table width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:10px;">
        <tr>
          <td width="50%" align="center" valign="top">
            <div>Pihak Kedua</div>
            <div>${isHibah ? "Yang Menerima Hibah," : "Yang Menerima Pengoperan,"}</div>
            <div style="height:46px;">&nbsp;</div>
            <div style="font-weight:bold; text-transform:uppercase;">${esc(p2Nama)}</div>
          </td>
          <td width="50%" align="center" valign="top">
            <div>Pihak Pertama</div>
            <div>${isHibah ? "Yang Memberikan Hibah," : "Yang Melakukan Pengoperan,"}</div>
            <table width="100%" cellspacing="0" cellpadding="0" style="height:46px;">
              <tr>
                <td align="left" valign="middle" style="padding-left:28px;">
                  <table cellspacing="0" cellpadding="2" style="border:1px solid #000; font-size:8.5pt; line-height:1.15;">
                    <tr><td align="center">Materai<br/>Rp. 10000,-</td></tr>
                  </table>
                </td>
              </tr>
            </table>
            <div style="font-weight:bold; text-transform:uppercase;">${esc(p1Nama)}</div>
          </td>
        </tr>
      </table>

      <p align="center" style="margin:4px 0 38px 0;">Saksi-Saksi :</p>
      <table width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:18px;">
        <tr>
          <td width="50%" align="center" style="font-weight:bold; text-transform:uppercase;">1. ${esc(raw.saksi1_nama || "........................")}</td>
          <td width="50%" align="center" style="font-weight:bold; text-transform:uppercase;">2. ${esc(raw.saksi2_nama || "........................")}</td>
        </tr>
      </table>

      <table width="100%" cellspacing="0" cellpadding="0">
        <tr>
          <td width="50%"></td>
          <td width="50%" valign="top">
            <table width="100%" cellspacing="0" cellpadding="1">
              <tr><td width="65">Nomor</td><td width="10">:</td><td>${esc(nomorSurat)}</td></tr>
              <tr><td>Tanggal</td><td>:</td><td>${esc(tanggalSurat)}</td></tr>
            </table>
            <div align="center" style="margin-top:4px;">
              <div>Diketahui Oleh</div>
              <div>Kepala Desa Batetangnga</div>
              <div style="height:44px;">&nbsp;</div>
              <div style="font-weight:bold; text-decoration:underline; text-transform:uppercase;">${esc(kepalaDesa)}</div>
            </div>
          </td>
        </tr>
      </table>
    `;
  }

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${esc(judul)}</title>
  <style>
    @page {
      size: 8.5in 13in;
      margin: 10mm 12mm 10mm 12mm;
    }
    @page Section1 {
      size: 8.5in 13in;
      margin: 10mm 12mm 10mm 12mm;
      mso-header-margin: 10mm;
      mso-footer-margin: 10mm;
    }
    div.Section1 {
      page: Section1;
    }
    body {
      font-family: "Times New Roman", Times, serif;
      font-size: ${isAhliWaris ? "11.5pt" : "11pt"};
      line-height: ${isAhliWaris ? "1.45" : "1.32"};
      color: #000000;
      margin: 0;
      padding: 0;
    }
    table {
      border-collapse: collapse;
    }
  </style>
</head>
<body>
  <div class="Section1">
    <div align="center" style="font-size:13pt; font-weight:bold; text-decoration:underline; margin-bottom:${isAhliWaris ? "16px" : "10px"};">
      ${esc(judul)}
    </div>
    ${bodyHtml}
  </div>
</body>
</html>`;
}
