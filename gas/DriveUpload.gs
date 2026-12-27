/**
 * =====================================================================
 * GOOGLE APPS SCRIPT MINI - KHUSUS UPLOAD FILE KE GOOGLE DRIVE
 * =====================================================================
 * Cara pasang:
 * 1. Buka https://script.google.com -> New project
 * 2. Paste kode ini ke Code.gs
 * 3. Isi DEFAULT_FOLDER_ID dengan ID folder Google Drive tujuan Anda
 * 4. Klik Deploy -> New deployment -> Type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin Web App URL (https://script.google.com/macros/s/.../exec)
 *    lalu masukkan ke .env.local dan Netlify: GOOGLE_APPS_SCRIPT_UPLOAD_URL
 * =====================================================================
 */

var DEFAULT_FOLDER_ID = ""; // Opsional: isi ID folder Drive tujuan Anda di sini

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var fileName = data.fileName || "dokumen.pdf";
    var mimeType = data.mimeType || "application/pdf";
    var base64 = data.base64 || "";
    var folderId = data.folderId || DEFAULT_FOLDER_ID;

    if (!base64) {
      return jsonOut({ success: false, message: "File kosong" });
    }

    var bytes = Utilities.base64Decode(base64);
    var blob = Utilities.newBlob(bytes, mimeType, fileName);

    var file;
    if (folderId) {
      var folder = DriveApp.getFolderById(folderId);
      file = folder.createFile(blob);
    } else {
      file = DriveApp.createFile(blob);
    }

    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

    return jsonOut({
      success: true,
      id: file.getId(),
      url: "https://drive.google.com/file/d/" + file.getId() + "/view",
      name: file.getName(),
    });
  } catch (err) {
    return jsonOut({
      success: false,
      message: err && err.message ? err.message : String(err),
    });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
