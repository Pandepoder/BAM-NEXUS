"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Image as ImageIcon, Video, FileText, Download, Play, X, Maximize2 } from "lucide-react";
import { GuardaFoco } from "@tonala/ui";
import { comoBoton } from "@/lib/como-boton";

export interface GalleryMediaItem {
  url: string;
  type?: "image" | "video" | "document" | undefined;
  name?: string | undefined;
  size?: number | undefined;
}

const ES_DOCUMENTO = (url: string) => /\.(pdf|zip|docx|xlsx|pptx|txt|csv)$/i.test(url);
const ES_VIDEO = (url: string) => /\.(mp4|webm|mov|3gp|3g2|m4v|mkv|avi)$/i.test(url);

export function MediaGallery({
  media = [],
  title = "Evidencia Multimedia"
}: {
  media: Array<GalleryMediaItem | string>;
  title?: string;
}) {
  const [activeItem, setActiveItem] = useState<GalleryMediaItem | null>(null);

  if (!media || media.length === 0) return null;

  const normalizedItems: GalleryMediaItem[] = media
    .filter(Boolean)
    .map((item) => {
      if (typeof item === "string") {
        const type = ES_DOCUMENTO(item) ? "document" : ES_VIDEO(item) ? "video" : "image";
        return { url: item, type, name: type === "document" ? item.split("/").pop() || "Documento" : "Evidencia" };
      }
      const type =
        item.type === "document" || ES_DOCUMENTO(item.url)
          ? "document"
          : item.type === "video" || ES_VIDEO(item.url)
            ? "video"
            : "image";
      return { ...item, type };
    });

  if (normalizedItems.length === 0) return null;

  return (
    <div style={{ marginTop: "10px", width: "100%" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "6px",
          marginBottom: "6px",
          fontSize: "var(--text-12)",
          fontWeight: "700",
          color: "var(--text-muted)"
        }}
      >
        <ImageIcon size={13} style={{ color: "var(--text-primary)" }} />
        <span>
          {title} ({normalizedItems.length})
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: normalizedItems.length === 1 ? "1fr" : "repeat(auto-fill, minmax(90px, 1fr))",
          gap: "6px"
        }}
      >
        {normalizedItems.map((item, idx) => {
          const isVideo = item.type === "video";
          const isDoc = item.type === "document";

          if (isDoc) {
            return (
              <a
                key={item.url + idx}
                href={item.url}
                target="_blank"
                rel="noreferrer"
                style={{
                  position: "relative",
                  borderRadius: "10px",
                  overflow: "hidden",
                  border: "1px solid var(--border-subtle)",
                  background: "var(--surface-sunken)",
                  color: "var(--text-primary)",
                  textDecoration: "none",
                  padding: "10px 8px",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  minHeight: "88px"
                }}
              >
                <FileText size={22} />
                <span
                  style={{
                    fontSize: "var(--text-12)",
                    fontWeight: "700",
                    textAlign: "center",
                    maxWidth: "100%",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap"
                  }}
                  title={item.name}
                >
                  {item.name || "Documento"}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "var(--text-12)", fontWeight: "700", color: "var(--status-warning-text)" }}>
                  <Download size={10} /> Descargar
                </span>
              </a>
            );
          }

          return (
            <div
              key={item.url + idx}
              {...comoBoton(() => setActiveItem(item))}
              aria-label={`Ver ${item.name || (isVideo ? "video" : "foto")}`}
              style={{
                position: "relative",
                borderRadius: "8px",
                overflow: "hidden",
                border: "1px solid var(--border-strong)",
                cursor: "pointer",
                background: "#0f172a",
                aspectRatio: normalizedItems.length === 1 ? "16/9" : "1",
                maxHeight: normalizedItems.length === 1 ? "180px" : "auto"
              }}
            >
              {isVideo ? (
                <div
                  style={{
                    width: "100%",
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
                    color: "white"
                  }}
                >
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "50%",
                      background: "rgba(37, 99, 235, 0.9)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: "4px"
                    }}
                  >
                    <Play size={16} fill="white" />
                  </div>
                  <span style={{ fontSize: "var(--text-12)", fontWeight: "700" }}>Ver Video</span>
                </div>
              ) : (
                <img
                  src={item.url}
                  alt={item.name || "Evidencia"}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    transition: "transform 0.2s"
                  }}
                />
              )}

              {/* Badge */}
              <div
                style={{
                  position: "absolute",
                  bottom: "3px",
                  left: "3px",
                  background: "rgba(0,0,0,0.7)",
                  backdropFilter: "blur(4px)",
                  borderRadius: "4px",
                  padding: "1px 5px",
                  display: "flex",
                  alignItems: "center",
                  gap: "3px",
                  color: "white",
                  fontSize: "var(--text-12)",
                  fontWeight: "700"
                }}
              >
                {isVideo ? <Video size={10} /> : <ImageIcon size={10} />}
                <span>{isVideo ? "Video" : "Foto"}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lightbox / Video Player Modal */}
      {/* Va al final del documento: dentro de una tarjeta de vidrio, `fixed` se mide contra la tarjeta. */}
      {activeItem && createPortal(
        <div
          onClick={() => setActiveItem(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            backgroundColor: "rgba(0, 0, 0, 0.88)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px"
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeItem.name || "Evidencia"}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              maxWidth: "92vw",
              maxHeight: "88vh",
              background: "#0f172a",
              borderRadius: "14px",
              overflow: "hidden",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.7)",
              display: "flex",
              flexDirection: "column"
            }}
          >
            <GuardaFoco alCerrar={() => setActiveItem(null)} />
            <div
              style={{
                position: "absolute",
                top: "10px",
                right: "10px",
                zIndex: 20,
                display: "flex",
                gap: "8px"
              }}
            >
              <button
                type="button"
                aria-label="Cerrar"
                className="nx-visor__cerrar"
                onClick={() => setActiveItem(null)}
                style={{
                  background: "rgba(0, 0, 0, 0.7)",
                  color: "white",
                  border: "none",
                  borderRadius: "50%",
                  width: "44px",
                  height: "44px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer"
                }}
              >
                <X size={20} />
              </button>
            </div>

            {activeItem.type === "video" ? (
              <video
                src={activeItem.url}
                controls
                autoPlay
                style={{
                  maxWidth: "90vw",
                  maxHeight: "82vh",
                  display: "block",
                  outline: "none"
                }}
              />
            ) : (
              <img
                src={activeItem.url}
                alt={activeItem.name || "Evidencia fotográfica"}
                style={{
                  maxWidth: "90vw",
                  maxHeight: "82vh",
                  objectFit: "contain",
                  display: "block"
                }}
              />
            )}

            <div
              style={{
                padding: "0 14px",
                background: "rgba(15, 23, 42, 0.95)",
                color: "#e2e8f0",
                fontSize: "var(--text-12)",
                fontWeight: "700",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between"
              }}
            >
              <span>{activeItem.name || "Evidencia Multimedia"}</span>
              <a
                href={activeItem.url}
                target="_blank"
                rel="noreferrer"
                style={{ color: "#38bdf8", textDecoration: "none", minHeight: "44px", display: "flex", alignItems: "center", gap: "4px" }}
              >
                <Maximize2 size={12} /> Abrir original
              </a>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
