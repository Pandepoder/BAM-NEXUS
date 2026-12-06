import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";

import { actorFromSession, unauthorized } from "@/lib/api-helpers";
import { writeFile, mkdir, unlink } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { registrarError } from "@/lib/registro";
import { getDatabaseClient } from "@/lib/db-client";
import { urlDeArchivo } from "@/lib/archivos";
import { schema } from "@tonala/shared/database";

const MAX_IMAGE_SIZE = 15 * 1024 * 1024; // 15 MB
const MAX_VIDEO_SIZE = 60 * 1024 * 1024; // 60 MB
const MAX_DOCUMENT_SIZE = 25 * 1024 * 1024; // 25 MB

const IMAGE_TYPE_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/heic": ".heic",
  "image/heif": ".heif",
  "image/heic-sequence": ".heic",
  "image/heif-sequence": ".heif",
  "image/gif": ".gif"
};

const VIDEO_TYPE_TO_EXT: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/3gpp": ".3gp",
  "video/3gpp2": ".3g2",
  "video/x-m4v": ".m4v",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/x-matroska": ".mkv",
  "video/avi": ".avi",
  "video/x-msvideo": ".avi"
};

// Documentos de trabajo digital (Diseño, Marketing, Multimedia, Programación, Soporte IT).
// Jamás se permiten .html, .svg, .js ni ejecutables.
const DOCUMENT_TYPE_TO_EXT: Record<string, string> = {
  "application/pdf": ".pdf",
  "application/zip": ".zip",
  "application/x-zip-compressed": ".zip",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
  "text/plain": ".txt",
  "text/csv": ".csv"
};

export interface UploadedFileResponse {
  url: string;
  type: "image" | "video" | "document";
  name: string;
  size: number;
}

export async function POST(req: Request) {
  const actor = await actorFromSession();
  if (!actor) return unauthorized();

  try {
    const formData = await req.formData();
    const files = formData.getAll("file") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No se enviaron archivos para subir." }, { status: 400 });
    }

    const aceptados: { file: File; ext: string; tipo: "image" | "video" | "document" }[] = [];
    for (const file of files) {
      if (!(file instanceof File) || file.size === 0) continue;

      const mimeType = file.type.toLowerCase().split(";")[0]?.trim() ?? "";
      const imageExt = IMAGE_TYPE_TO_EXT[mimeType];
      const videoExt = VIDEO_TYPE_TO_EXT[mimeType];
      const docExt = DOCUMENT_TYPE_TO_EXT[mimeType];

      if (!imageExt && !videoExt && !docExt) {
        return NextResponse.json(
          {
            error: `Tipo de archivo no soportado: ${file.name} (${file.type || "desconocido"}). Se permiten imágenes, videos, PDF, ZIP y documentos Office.`
          },
          { status: 400 }
        );
      }

      if (imageExt && file.size > MAX_IMAGE_SIZE) {
        return NextResponse.json(
          { error: `La imagen ${file.name} excede el límite máximo de 15 MB.` },
          { status: 400 }
        );
      }

      if (videoExt && file.size > MAX_VIDEO_SIZE) {
        return NextResponse.json(
          { error: `El video ${file.name} excede el límite máximo de 60 MB.` },
          { status: 400 }
        );
      }

      if (docExt && file.size > MAX_DOCUMENT_SIZE) {
        return NextResponse.json(
          { error: `El documento ${file.name} excede el límite máximo de 25 MB.` },
          { status: 400 }
        );
      }

      const tipo = videoExt ? "video" : docExt ? "document" : "image";
      aceptados.push({ file, ext: imageExt ?? videoExt ?? docExt ?? ".bin", tipo });
    }

    if (aceptados.length === 0) {
      return NextResponse.json({ error: "No se enviaron archivos para subir." }, { status: 400 });
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });

    const uploadedFiles: UploadedFileResponse[] = [];
    const escritos: string[] = [];
    try {
      for (const { file, ext, tipo } of aceptados) {
        const uniqueName = `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`;
        const filePath = path.join(uploadDir, uniqueName);

        const arrayBuffer = await file.arrayBuffer();
        await writeFile(filePath, Buffer.from(arrayBuffer));
        escritos.push(filePath);

        uploadedFiles.push({
          url: urlDeArchivo(uniqueName),
          type: tipo,
          name: file.name,
          size: file.size
        });
      }

      const db = getDatabaseClient();
      await db.insert(schema.uploadedFiles).values(
        uploadedFiles.map((f) => ({
          fileName: path.basename(f.url),
          uploadedByUserId: actor.actorId,
          mediaType: f.type,
          sizeBytes: f.size
        }))
      );
    } catch (error) {
      await Promise.all(escritos.map((ruta) => unlink(ruta).catch(() => {})));
      throw error;
    }

    return NextResponse.json({
      success: true,
      files: uploadedFiles,
      file: uploadedFiles[0]
    });
  } catch (error) {
    registrarError("Error uploading media:", error);
    return NextResponse.json(
      { error: "Error interno al procesar los archivos." },
      { status: 500 }
    );
  }
}
