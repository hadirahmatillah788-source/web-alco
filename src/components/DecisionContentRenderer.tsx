"use client";

import React from "react";

interface DecisionContentRendererProps {
  content: string;
}

interface CellSpan {
  text: string;
  colSpan: number;
  rowSpan: number;
}

function parseTableCells(line: string): string[] {
  const parts = line.split("|");
  const start = parts[0].trim() === "" ? 1 : 0;
  const end = parts.length > 1 && parts[parts.length - 1].trim() === "" ? parts.length - 1 : parts.length;
  return parts.slice(start, end).map((s) => s.trim());
}

function isSeparatorLine(line: string): boolean {
  const cells = parseTableCells(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function normalizeGrid(rows: string[][], colCount: number): string[][] {
  return rows.map((row) => {
    if (row.length >= colCount) return row.slice(0, colCount);
    return [...row, ...Array(colCount - row.length).fill("")];
  });
}

function buildCellSpans(grid: string[][]): (CellSpan | null)[][] {
  const numRows = grid.length;
  if (numRows === 0) return [];
  const numCols = grid[0].length;
  const visited: boolean[][] = Array.from({ length: numRows }, () => Array(numCols).fill(false));
  const spans: (CellSpan | null)[][] = Array.from({ length: numRows }, () => Array(numCols).fill(null));

  for (let r = 0; r < numRows; r++) {
    for (let c = 0; c < numCols; c++) {
      if (visited[r][c]) continue;
      const rawVal = grid[r][c];

      let colSpan = 1;
      while (c + colSpan < numCols && !visited[r][c + colSpan] && grid[r][c + colSpan] === "<<") {
        colSpan++;
      }

      let rowSpan = 1;
      while (r + rowSpan < numRows) {
        let allVerticalMerge = true;
        for (let k = c; k < c + colSpan; k++) {
          if (visited[r + rowSpan][k] || grid[r + rowSpan][k] !== "^") {
            allVerticalMerge = false;
            break;
          }
        }
        if (!allVerticalMerge) break;
        rowSpan++;
      }

      for (let rr = r; rr < r + rowSpan; rr++) {
        for (let cc = c; cc < c + colSpan; cc++) {
          visited[rr][cc] = true;
        }
      }

      spans[r][c] = {
        text: rawVal === "^" || rawVal === "<<" ? "" : rawVal,
        colSpan,
        rowSpan,
      };
    }
  }

  return spans;
}

export function DecisionContentRenderer({ content }: DecisionContentRendererProps) {
  if (!content) return null;

  // Split lines into blocks: tables, headers, lists, paragraphs
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];

  let inTable = false;
  let tableLines: string[] = [];

  const flushTable = (indexKey: number) => {
    if (tableLines.length >= 2) {
      const sepIdx = tableLines.findIndex(isSeparatorLine);
      let rawHeaders: string[][] = [];
      let rawBody: string[][] = [];

      if (sepIdx >= 0) {
        rawHeaders = tableLines.slice(0, sepIdx).map(parseTableCells);
        rawBody = tableLines.slice(sepIdx + 1).map(parseTableCells);
      } else {
        rawHeaders = [parseTableCells(tableLines[0])];
        rawBody = tableLines.slice(1).map(parseTableCells);
      }

      // If single header row has only empty cells (headerless spreadsheet table), omit <thead>
      const isHeaderless = rawHeaders.length === 1 && rawHeaders[0].every((h) => h === "");
      const effectiveHeaders = isHeaderless ? [] : rawHeaders;

      const colCount = Math.max(
        1,
        ...effectiveHeaders.map((r) => r.length),
        ...rawBody.map((r) => r.length)
      );

      const headerSpans = buildCellSpans(normalizeGrid(effectiveHeaders, colCount));
      const bodySpans = buildCellSpans(normalizeGrid(rawBody, colCount));

      blocks.push(
        <div key={`table-${indexKey}`} className="my-4 border border-slate-200/90 rounded-xl overflow-x-auto shadow-2xs">
          <table className="min-w-full text-left text-xs border-collapse">
            {headerSpans.length > 0 && (
              <thead>
                {headerSpans.map((row, hRowIdx) => (
                  <tr key={hRowIdx} className="bg-slate-100/90 text-slate-700 font-semibold">
                    {row.map((cell, cIdx) => {
                      if (!cell) return null;
                      return (
                        <th
                          key={cIdx}
                          colSpan={cell.colSpan > 1 ? cell.colSpan : undefined}
                          rowSpan={cell.rowSpan > 1 ? cell.rowSpan : undefined}
                          className={`px-3.5 py-2.5 font-bold text-[11px] text-slate-800 border border-slate-200/90 ${
                            cell.rowSpan > 1 ? "align-middle" : ""
                          } ${cell.colSpan > 1 ? "text-center" : ""}`}
                        >
                          {formatInline(cell.text)}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
            )}
            <tbody className="bg-white">
              {bodySpans.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={rIdx % 2 === 0 ? "bg-white hover:bg-slate-50/70 transition-colors" : "bg-slate-50/40 hover:bg-slate-50/80 transition-colors"}
                >
                  {row.map((cell, cIdx) => {
                    if (!cell) return null;
                    return (
                      <td
                        key={cIdx}
                        colSpan={cell.colSpan > 1 ? cell.colSpan : undefined}
                        rowSpan={cell.rowSpan > 1 ? cell.rowSpan : undefined}
                        className={`px-3.5 py-2 text-xs text-slate-800 font-normal border border-slate-200/80 ${
                          cell.rowSpan > 1 ? "align-middle font-medium bg-white" : "align-top"
                        } ${cell.colSpan >= colCount ? "font-semibold bg-slate-50/80" : ""}`}
                      >
                        {formatInline(cell.text)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    tableLines = [];
    inTable = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Check if table row
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      inTable = true;
      tableLines.push(trimmed);
      continue;
    } else if (inTable) {
      flushTable(i);
    }

    // Skip empty lines
    if (!trimmed) {
      blocks.push(<div key={`spacer-${i}`} className="h-3" />);
      continue;
    }

    // Headers
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h4 key={`h3-${i}`} className="text-base font-bold text-slate-900 mt-5 mb-2 flex items-center gap-2">
          <span className="w-1.5 h-4 bg-blue-600 rounded-full inline-block" />
          {formatInline(trimmed.replace(/^###\s*/, ""))}
        </h4>
      );
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h3 key={`h2-${i}`} className="text-lg font-bold text-slate-900 mt-6 mb-3 border-b border-slate-200 pb-1.5">
          {formatInline(trimmed.replace(/^##\s*/, ""))}
        </h3>
      );
      continue;
    }

    // Bullet lists
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      blocks.push(
        <li key={`li-${i}`} className="ml-5 list-disc text-sm text-slate-700 leading-relaxed mb-1.5 marker:text-blue-500">
          {formatInline(trimmed.replace(/^[-*]\s*/, ""))}
        </li>
      );
      continue;
    }

    // Numbered lists
    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      blocks.push(
        <div key={`num-${i}`} className="flex items-start gap-2 text-sm text-slate-700 leading-relaxed mb-1.5 ml-2">
          <span className="font-semibold text-blue-600 min-w-5">{numMatch[1]}.</span>
          <div>{formatInline(numMatch[2])}</div>
        </div>
      );
      continue;
    }

    // Regular paragraph
    blocks.push(
      <p key={`p-${i}`} className="text-sm text-slate-700 leading-relaxed mb-3">
        {formatInline(trimmed)}
      </p>
    );
  }

  if (inTable) {
    flushTable(lines.length);
  }

  return <div className="space-y-0.5 text-slate-800">{blocks}</div>;
}

// Inline formatting for **bold** and `code`
function formatInline(text: string): React.ReactNode {
  if (!text) return "";

  // Split by **bold**
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}
