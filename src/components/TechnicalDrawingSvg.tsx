"use client";

import React, { useState, useEffect } from "react";
import { DrawingConfig } from "@/lib/drawing-types";
import { TechnicalDrawingSvgCore } from "./TechnicalDrawingSvgCore";

interface TechnicalDrawingSvgProps {
  widthMm: number;
  heightMm: number;
  drawingType: string;
  drawingConfigJson?: string | null;
  defaultPanelsJson?: string | null;
  drawingConfig?: DrawingConfig | null;
  customImageUrl?: string | null;
  backgroundCadUrl?: string | null;
  backgroundCadFormat?: string | null;
  showOverlay?: boolean;
  showValidationErrors?: boolean;
  profileColour?: string | null;
  location?: string;
  code?: string;
  compact?: boolean;
  className?: string;
}

export function TechnicalDrawingSvg(props: TechnicalDrawingSvgProps) {
  const [activeViewTab, setActiveViewTab] = useState<"ALL" | "FRONT" | "TOP">("ALL");
  const [bgDxfState, setBgDxfState] = useState<{
    url: string;
    data: { viewBox: string; paths: string[]; circles: Array<{ cx: number; cy: number; r: number }> } | null;
  } | null>(null);

  const bgFmt = (
    props.backgroundCadFormat ||
    (props.backgroundCadUrl || "").split("?")[0].split(".").pop() ||
    ""
  ).toUpperCase();

  const bgDxf =
    props.backgroundCadUrl && bgFmt === "DXF" && bgDxfState?.url === props.backgroundCadUrl
      ? bgDxfState.data
      : null;

  useEffect(() => {
    const backgroundCadUrl = props.backgroundCadUrl;
    if (!backgroundCadUrl || bgFmt !== "DXF") return;
    let cancelled = false;
    fetch(backgroundCadUrl)
      .then((r) => r.text())
      .then((txt) => {
        const lines = txt.split(/\r?\n/);
        const paths: string[] = [];
        const circles: Array<{ cx: number; cy: number; r: number }> = [];
        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        const track = (x: number, y: number) => {
          if (!Number.isFinite(x) || !Number.isFinite(y)) return;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        };
        let inEntities = false;
        let i = 0;
        while (i + 1 < lines.length) {
          const c = lines[i].trim();
          const v = lines[i + 1].trim();
          i += 2;
          if (c === "2" && v === "ENTITIES") {
            inEntities = true;
            continue;
          }
          if (c === "0" && v === "ENDSEC" && inEntities) break;
          if (!inEntities) continue;
          if (c === "0" && v === "LINE") {
            let x1 = 0,
              y1 = 0,
              x2 = 0,
              y2 = 0;
            while (i + 1 < lines.length && lines[i].trim() !== "0") {
              const lc = lines[i].trim();
              const lv = parseFloat(lines[i + 1].trim());
              i += 2;
              if (lc === "10") x1 = lv;
              else if (lc === "20") y1 = lv;
              else if (lc === "11") x2 = lv;
              else if (lc === "21") y2 = lv;
            }
            track(x1, -y1);
            track(x2, -y2);
            paths.push(`M ${x1} ${-y1} L ${x2} ${-y2}`);
          } else if (c === "0" && v === "CIRCLE") {
            let cx = 0,
              cy = 0,
              r = 0;
            while (i + 1 < lines.length && lines[i].trim() !== "0") {
              const cc = lines[i].trim();
              const cv = parseFloat(lines[i + 1].trim());
              i += 2;
              if (cc === "10") cx = cv;
              else if (cc === "20") cy = cv;
              else if (cc === "40") r = cv;
            }
            if (r > 0) {
              track(cx - r, -cy - r);
              track(cx + r, -cy + r);
              circles.push({ cx, cy: -cy, r });
            }
          }
        }
        if (cancelled) return;
        if ((paths.length > 0 || circles.length > 0) && Number.isFinite(minX)) {
          const w = Math.max(1, maxX - minX);
          const h = Math.max(1, maxY - minY);
          const pad = Math.max(w, h) * 0.05;
          setBgDxfState({
            url: backgroundCadUrl,
            data: {
              viewBox: `${minX - pad} ${minY - pad} ${w + pad * 2} ${h + pad * 2}`,
              paths,
              circles,
            },
          });
        } else {
          setBgDxfState({ url: backgroundCadUrl, data: null });
        }
      })
      .catch(() => {
        if (!cancelled) setBgDxfState({ url: backgroundCadUrl, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [props.backgroundCadUrl, bgFmt]);

  return (
    <TechnicalDrawingSvgCore
      {...props}
      activeViewTab={activeViewTab}
      onViewTabChange={setActiveViewTab}
      bgDxf={bgDxf}
    />
  );
}
