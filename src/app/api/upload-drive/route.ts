import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

function getServiceAccountCreds(): {
  client_email: string;
  private_key: string;
  folder_id: string;
} | null {
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID || "";
  const rawJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON || "";

  if (rawJson && folderId) {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed.client_email && parsed.private_key) {
        return {
          client_email: parsed.client_email,
          private_key: String(parsed.private_key).replace(/\\n/g, "\n"),
          folder_id: folderId,
        };
      }
    } catch {
      return null;
    }
  }

  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "";
  const pk = (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  if (email && pk && folderId) {
    return { client_email: email, private_key: pk, folder_id: folderId };
  }
  return null;
}

function base64Url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input) : input;
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getGoogleAccessToken(
  clientEmail: string,
  privateKey: string
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64Url(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/drive.file",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    })
  );
  const unsigned = `${header}.${claim}`;
  const sign = crypto.createSign("RSA-SHA256");
  sign.update(unsigned);
  const signature = base64Url(sign.sign(privateKey));
  const jwt = `${unsigned}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || "Gagal auth Google Drive");
  }
  return tokenJson.access_token;
}

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const { valid } = verifySessionToken(token);
    if (!valid) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const gasUrl = (process.env.GOOGLE_APPS_SCRIPT_UPLOAD_URL || "").trim();
    const creds = getServiceAccountCreds();

    if (!gasUrl && !creds) {
      return NextResponse.json(
        {
          success: false,
          needsConfig: true,
          message: "Kredensial Google Drive belum dikonfigurasi.",
        },
        { status: 200 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const regId = String(formData.get("regId") || "").trim();
    const jenisUpload = String(formData.get("jenisUpload") || "DOKUMEN").trim();
    const skipDbInsert = String(formData.get("skipDbInsert") || "") === "true";

    if (!file || !regId) {
      return NextResponse.json(
        { success: false, message: "File dan ID Registrasi wajib diisi." },
        { status: 400 }
      );
    }

    const fileName = `${regId}_${jenisUpload.replace(/\s+/g, "_")}_${file.name}`;
    const fileBuffer = Buffer.from(await file.arrayBuffer());

    let driveFileId = "";
    let fileUrl = "";

    if (gasUrl) {
      // Jalur 1: Google Apps Script Mini (memakai kuota Google Drive akun pribadi Anda)
      const gasRes = await fetch(gasUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "follow",
        body: JSON.stringify({
          fileName,
          mimeType: file.type || "application/pdf",
          base64: fileBuffer.toString("base64"),
          folderId: process.env.GOOGLE_DRIVE_FOLDER_ID || "",
        }),
      });
      const gasJson = await gasRes.json();
      if (!gasRes.ok || !gasJson?.success || !gasJson?.id) {
        throw new Error(gasJson?.message || "Gagal upload lewat Apps Script");
      }
      driveFileId = gasJson.id;
      fileUrl =
        gasJson.url || `https://drive.google.com/file/d/${driveFileId}/view`;
    } else if (creds) {
      // Jalur 2: Google Service Account
      const accessToken = await getGoogleAccessToken(
        creds.client_email,
        creds.private_key
      );

      const metadata = {
        name: fileName,
        parents: [creds.folder_id],
      };

      const boundary = "-------314159265358979323846";
      const part1 = Buffer.from(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
          metadata
        )}\r\n--${boundary}\r\nContent-Type: ${
          file.type || "application/pdf"
        }\r\n\r\n`
      );
      const part2 = Buffer.from(`\r\n--${boundary}--`);
      const bodyBuffer = Buffer.concat([part1, fileBuffer, part2]);

      const uploadRes = await fetch(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": `multipart/related; boundary=${boundary}`,
          },
          body: bodyBuffer,
        }
      );

      const uploaded = await uploadRes.json();
      if (!uploadRes.ok || !uploaded.id) {
        throw new Error(
          uploaded?.error?.message || "Gagal upload ke Google Drive"
        );
      }

      await fetch(
        `https://www.googleapis.com/drive/v3/files/${uploaded.id}/permissions`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ role: "reader", type: "anyone" }),
        }
      );

      driveFileId = uploaded.id;
      fileUrl =
        uploaded.webViewLink ||
        `https://drive.google.com/file/d/${uploaded.id}/view`;
    }

    if (skipDbInsert) {
      return NextResponse.json({
        success: true,
        target: gasUrl ? "google_drive_gas" : "google_drive",
        fileUrl,
        fileId: driveFileId,
        fileName,
      });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "";
    const sb = createClient(supabaseUrl, supabaseKey);

    const { data: row, error: dbErr } = await sb
      .from("uploads")
      .insert({
        id_registrasi: regId,
        jenis_upload: jenisUpload,
        file_name: fileName,
        file_url: fileUrl,
        file_id: driveFileId,
        storage_path: "",
      })
      .select()
      .single();

    if (dbErr) throw new Error(dbErr.message);

    return NextResponse.json({
      success: true,
      target: gasUrl ? "google_drive_gas" : "google_drive",
      row,
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        message:
          err instanceof Error ? err.message : "Gagal upload ke Google Drive",
      },
      { status: 500 }
    );
  }
}
