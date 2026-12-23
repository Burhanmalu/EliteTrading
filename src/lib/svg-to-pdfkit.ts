import React from "react";
import type PDFKit from "pdfkit";

const SVG_ATTR_MAP: Record<string, string> = {
  strokeWidth: "stroke-width",
  strokeDasharray: "stroke-dasharray",
  strokeLinecap: "stroke-linecap",
  strokeLinejoin: "stroke-linejoin",
  strokeOpacity: "stroke-opacity",
  fillOpacity: "fill-opacity",
  fontSize: "font-size",
  fontWeight: "font-weight",
  fontFamily: "font-family",
  textAnchor: "text-anchor",
  markerStart: "marker-start",
  markerEnd: "marker-end",
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Pure React-element-to-SVG-string serializer (avoids importing react-dom/server
 * in Next.js App Router while executing the exact same TechnicalDrawingSvgCore tree).
 */
export function renderReactElementToSvg(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return escapeXml(String(node));
  if (Array.isArray(node)) return node.map(renderReactElementToSvg).join("");

  if (React.isValidElement(node)) {
    const el = node as React.ReactElement<Record<string, unknown>>;
    if (el.type === React.Fragment) {
      return renderReactElementToSvg(el.props.children as React.ReactNode);
    }
    if (typeof el.type === "function") {
      const fn = el.type as (props: Record<string, unknown>) => React.ReactNode;
      return renderReactElementToSvg(fn(el.props));
    }
    if (typeof el.type === "string") {
      const tag = el.type;
      const attrs: string[] = [];
      for (const [k, v] of Object.entries(el.props || {})) {
        if (k === "children" || k === "key" || k === "ref" || k === "style" || v === undefined || v === null || typeof v === "function" || typeof v === "boolean") {
          continue;
        }
        const attrName = SVG_ATTR_MAP[k] || k;
        attrs.push(`${attrName}="${escapeXml(String(v))}"`);
      }
      const open = attrs.length > 0 ? `<${tag} ${attrs.join(" ")}>` : `<${tag}>`;
      const children = renderReactElementToSvg(el.props.children as React.ReactNode);
      return `${open}${children}</${tag}>`;
    }
  }
  return "";
}

interface SvgStyleState {
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeDasharray: number[] | null;
  fillOpacity: number;
  strokeOpacity: number;
  fontSize: number;
  fontWeight: string;
  fontFamily: string;
  textAnchor: string;
}

const DEFAULT_STYLE: SvgStyleState = {
  fill: "#000000",
  stroke: "none",
  strokeWidth: 1,
  strokeDasharray: null,
  fillOpacity: 1,
  strokeOpacity: 1,
  fontSize: 10,
  fontWeight: "normal",
  fontFamily: "sans-serif",
  textAnchor: "start",
};

function decodeEntities(str: string): string {
  return str
    .replace(/&times;/g, "×")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function parseAttrs(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1]] = m[2] !== undefined ? m[2] : (m[3] ?? "");
  }
  return attrs;
}

function parsePoints(pointsStr: string): Array<[number, number]> {
  const nums = (pointsStr.match(/-?\d*\.?\d+(?:e[+-]?\d+)?/gi) || []).map(Number);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pts.push([nums[i], nums[i + 1]]);
  }
  return pts;
}

function applyTransform(doc: PDFKit.PDFDocument, transformStr?: string) {
  if (!transformStr) return;
  const re = /(translate|rotate|scale)\s*\(([^)]+)\)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(transformStr)) !== null) {
    const fn = m[1].toLowerCase();
    const args = m[2]
      .split(/[\s,]+/)
      .map((v) => parseFloat(v.trim()))
      .filter((n) => Number.isFinite(n));
    if (fn === "translate" && args.length >= 1) {
      doc.translate(args[0], args[1] ?? 0);
    } else if (fn === "rotate" && args.length >= 1) {
      if (args.length >= 3) {
        doc.rotate(args[0], { origin: [args[1], args[2]] });
      } else {
        doc.rotate(args[0]);
      }
    } else if (fn === "scale" && args.length >= 1) {
      doc.scale(args[0], args[1] ?? args[0]);
    }
  }
}

function isNone(val?: string): boolean {
  return !val || val === "none" || val === "transparent";
}

function mergeStyle(parent: SvgStyleState, attrs: Record<string, string>): SvgStyleState {
  const next = { ...parent };
  if (attrs.fill !== undefined) next.fill = attrs.fill;
  if (attrs.stroke !== undefined) next.stroke = attrs.stroke;
  if (attrs["stroke-width"] !== undefined) {
    const sw = parseFloat(attrs["stroke-width"]);
    if (Number.isFinite(sw)) next.strokeWidth = sw;
  }
  if (attrs["stroke-dasharray"] !== undefined) {
    const da = attrs["stroke-dasharray"].trim();
    if (da === "none" || !da) {
      next.strokeDasharray = null;
    } else {
      const nums = da.split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0);
      next.strokeDasharray = nums.length > 0 ? nums : null;
    }
  }
  if (attrs["fill-opacity"] !== undefined) {
    const fo = parseFloat(attrs["fill-opacity"]);
    if (Number.isFinite(fo)) next.fillOpacity = fo;
  }
  if (attrs["stroke-opacity"] !== undefined) {
    const so = parseFloat(attrs["stroke-opacity"]);
    if (Number.isFinite(so)) next.strokeOpacity = so;
  }
  if (attrs.opacity !== undefined) {
    const op = parseFloat(attrs.opacity);
    if (Number.isFinite(op)) {
      next.fillOpacity *= op;
      next.strokeOpacity *= op;
    }
  }
  if (attrs["font-size"] !== undefined) {
    const fs = parseFloat(attrs["font-size"]);
    if (Number.isFinite(fs)) next.fontSize = fs;
  }
  if (attrs["font-weight"] !== undefined) next.fontWeight = attrs["font-weight"];
  if (attrs["font-family"] !== undefined) next.fontFamily = attrs["font-family"];
  if (attrs["text-anchor"] !== undefined) next.textAnchor = attrs["text-anchor"];
  return next;
}

function drawMeshFill(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number
) {
  doc.save();
  doc.rect(x, y, w, h).clip();
  doc.rect(x, y, w, h).fill("#f8fafc");
  doc.strokeColor("#94a3b8").lineWidth(0.35).strokeOpacity(0.75);
  const step = 4;
  for (let mx = x; mx <= x + w; mx += step) {
    doc.moveTo(mx, y).lineTo(mx, y + h).stroke();
  }
  for (let my = y; my <= y + h; my += step) {
    doc.moveTo(x, my).lineTo(x + w, my).stroke();
  }
  doc.restore();
}

function drawArrowHead(
  doc: PDFKit.PDFDocument,
  tipX: number,
  tipY: number,
  fromX: number,
  fromY: number,
  color: string
) {
  const dx = tipX - fromX;
  const dy = tipY - fromY;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return;
  const ux = dx / len;
  const uy = dy / len;
  const size = 4;
  const wing = 2;
  const bx = tipX - ux * size;
  const by = tipY - uy * size;
  doc
    .save()
    .moveTo(tipX, tipY)
    .lineTo(bx - uy * wing, by + ux * wing)
    .lineTo(bx + uy * wing, by - ux * wing)
    .closePath()
    .fillColor(color)
    .fill()
    .restore();
}

function paintShape(doc: PDFKit.PDFDocument, style: SvgStyleState) {
  const hasFill = !isNone(style.fill) && !style.fill.startsWith("url(");
  const hasStroke = !isNone(style.stroke) && style.strokeWidth > 0;

  if (style.strokeDasharray && hasStroke) {
    doc.dash(style.strokeDasharray[0], {
      space: style.strokeDasharray[1] ?? style.strokeDasharray[0],
    });
  }

  if (hasFill && hasStroke) {
    doc
      .fillColor(style.fill)
      .fillOpacity(style.fillOpacity)
      .strokeColor(style.stroke)
      .strokeOpacity(style.strokeOpacity)
      .lineWidth(style.strokeWidth)
      .fillAndStroke();
  } else if (hasFill) {
    doc.fillColor(style.fill).fillOpacity(style.fillOpacity).fill();
  } else if (hasStroke) {
    doc
      .strokeColor(style.stroke)
      .strokeOpacity(style.strokeOpacity)
      .lineWidth(style.strokeWidth)
      .stroke();
  }

  if (style.strokeDasharray && hasStroke) {
    doc.undash();
  }
}

/**
 * Extracts the first `<svg ...>...</svg>` block from rendered markup and draws
 * all vector primitives and text into PDFKit preserving aspect ratio.
 */
export function drawSvgToPdfKit(
  doc: PDFKit.PDFDocument,
  markup: string,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
): boolean {
  const svgMatch = markup.match(/<svg\b[^>]*>[\s\S]*<\/svg>/i);
  if (!svgMatch) return false;
  const svgStr = svgMatch[0];

  const openMatch = svgStr.match(/^<svg\b([^>]*)>/i);
  if (!openMatch) return false;
  const svgAttrs = parseAttrs(openMatch[1]);

  let vbX = 0;
  let vbY = 0;
  let vbW = parseFloat(svgAttrs.width || "360") || 360;
  let vbH = parseFloat(svgAttrs.height || "320") || 320;
  if (svgAttrs.viewBox) {
    const parts = svgAttrs.viewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      [vbX, vbY, vbW, vbH] = parts;
    }
  }
  if (vbW <= 0 || vbH <= 0) return false;

  const scale = Math.min(boxW / vbW, boxH / vbH);
  const offsetX = boxX + (boxW - vbW * scale) / 2 - vbX * scale;
  const offsetY = boxY + (boxH - vbH * scale) / 2 - vbY * scale;

  doc.save();
  doc.rect(boxX, boxY, boxW, boxH).clip();
  doc.translate(offsetX, offsetY);
  doc.scale(scale);

  // Tokenize tags & text
  const tokenRe = /<(\/?)([a-zA-Z0-9:_-]+)([^>]*?)(\/?)>|([^<]+)/g;
  const styleStack: SvgStyleState[] = [{ ...DEFAULT_STYLE }];
  const transformStack: boolean[] = [];
  let skipDepth = 0;
  let inText = false;
  let textAttrs: Record<string, string> = {};
  let textStyle: SvgStyleState = DEFAULT_STYLE;
  let textBuffer = "";

  let tok: RegExpExecArray | null;
  while ((tok = tokenRe.exec(svgStr)) !== null) {
    const [, closingSlash, rawTag, rawAttrs, selfClosing, textNode] = tok;

    if (textNode !== undefined) {
      if (inText && skipDepth === 0) {
        textBuffer += textNode;
      }
      continue;
    }

    const tag = rawTag.toLowerCase();
    const isClose = closingSlash === "/";
    const isSelfClose = selfClosing === "/";

    if (tag === "defs" || tag === "pattern" || tag === "marker" || tag === "title" || tag === "desc") {
      if (!isSelfClose) {
        if (isClose) skipDepth = Math.max(0, skipDepth - 1);
        else skipDepth += 1;
      }
      continue;
    }

    if (skipDepth > 0) continue;

    if (tag === "svg") continue;

    if (isClose) {
      if (tag === "text" && inText) {
        const content = decodeEntities(textBuffer).trim();
        if (content) {
          const x = parseFloat(textAttrs.x || "0") || 0;
          const y = parseFloat(textAttrs.y || "0") || 0;
          const isBold =
            textStyle.fontWeight === "bold" ||
            parseInt(textStyle.fontWeight, 10) >= 600;
          const isMono = (textStyle.fontFamily || "").toLowerCase().includes("mono");
          const fontName = isMono
            ? isBold
              ? "Courier-Bold"
              : "Courier"
            : isBold
            ? "Helvetica-Bold"
            : "Helvetica";

          doc.save();
          if (textAttrs.transform) {
            applyTransform(doc, textAttrs.transform);
          }
          doc.font(fontName).fontSize(textStyle.fontSize);
          const textW = doc.widthOfString(content);
          let drawX = x;
          if (textStyle.textAnchor === "middle") drawX = x - textW / 2;
          else if (textStyle.textAnchor === "end") drawX = x - textW;

          const fillColor = isNone(textStyle.fill) ? "#0f172a" : textStyle.fill;
          doc
            .fillColor(fillColor)
            .fillOpacity(textStyle.fillOpacity)
            .text(content, drawX, y - textStyle.fontSize * 0.82, {
              lineBreak: false,
            });
          doc.restore();
        }
        inText = false;
        textBuffer = "";
      } else if (tag === "g") {
        styleStack.pop();
        const hadTransform = transformStack.pop();
        if (hadTransform) doc.restore();
      }
      continue;
    }

    const attrs = parseAttrs(rawAttrs || "");
    const parentStyle = styleStack[styleStack.length - 1] || DEFAULT_STYLE;
    const style = mergeStyle(parentStyle, attrs);

    if (tag === "g") {
      if (!isSelfClose) {
        styleStack.push(style);
        if (attrs.transform) {
          doc.save();
          applyTransform(doc, attrs.transform);
          transformStack.push(true);
        } else {
          transformStack.push(false);
        }
      }
      continue;
    }

    if (tag === "text") {
      if (!isSelfClose) {
        inText = true;
        textAttrs = attrs;
        textStyle = style;
        textBuffer = "";
      }
      continue;
    }

    if (tag === "rect") {
      const x = parseFloat(attrs.x || "0") || 0;
      const y = parseFloat(attrs.y || "0") || 0;
      const w = parseFloat(attrs.width || "0") || 0;
      const h = parseFloat(attrs.height || "0") || 0;
      const rx = parseFloat(attrs.rx || "0") || 0;
      if (w <= 0 || h <= 0) continue;

      if (style.fill.startsWith("url(#mesh")) {
        drawMeshFill(doc, x, y, w, h);
      }

      doc.save();
      if (attrs.transform) applyTransform(doc, attrs.transform);
      if (rx > 0) doc.roundedRect(x, y, w, h, rx);
      else doc.rect(x, y, w, h);
      paintShape(doc, style);
      doc.restore();
      continue;
    }

    if (tag === "line") {
      const x1 = parseFloat(attrs.x1 || "0") || 0;
      const y1 = parseFloat(attrs.y1 || "0") || 0;
      const x2 = parseFloat(attrs.x2 || "0") || 0;
      const y2 = parseFloat(attrs.y2 || "0") || 0;
      if (!isNone(style.stroke) && style.strokeWidth > 0) {
        doc.save();
        if (attrs.transform) applyTransform(doc, attrs.transform);
        doc.moveTo(x1, y1).lineTo(x2, y2);
        paintShape(doc, { ...style, fill: "none" });
        if (attrs["marker-start"]) {
          drawArrowHead(doc, x1, y1, x2, y2, style.stroke);
        }
        if (attrs["marker-end"]) {
          drawArrowHead(doc, x2, y2, x1, y1, style.stroke);
        }
        doc.restore();
      }
      continue;
    }

    if (tag === "circle") {
      const cx = parseFloat(attrs.cx || "0") || 0;
      const cy = parseFloat(attrs.cy || "0") || 0;
      const r = parseFloat(attrs.r || "0") || 0;
      if (r <= 0) continue;
      doc.save();
      if (attrs.transform) applyTransform(doc, attrs.transform);
      doc.circle(cx, cy, r);
      paintShape(doc, style);
      doc.restore();
      continue;
    }

    if (tag === "polyline" || tag === "polygon") {
      const pts = parsePoints(attrs.points || "");
      if (pts.length < 2) continue;
      doc.save();
      if (attrs.transform) applyTransform(doc, attrs.transform);
      doc.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        doc.lineTo(pts[i][0], pts[i][1]);
      }
      if (tag === "polygon") doc.closePath();
      paintShape(doc, style);
      doc.restore();
      continue;
    }

    if (tag === "path" && attrs.d) {
      doc.save();
      if (attrs.transform) applyTransform(doc, attrs.transform);
      doc.path(attrs.d);
      paintShape(doc, style);
      doc.restore();
      continue;
    }
  }

  doc.restore();
  return true;
}
