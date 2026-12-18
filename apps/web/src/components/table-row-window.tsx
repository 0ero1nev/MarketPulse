import { useCallback, useLayoutEffect, useRef, useState } from "react";

const overscan = 3;
const visibleRows = 8;

export function useTableRowWindow(
  count: number,
  focusedIndex: number,
  viewKey?: string,
) {
  const scroller = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLTableSectionElement>(null);
  const previousView = useRef(viewKey);
  const [window, setWindow] = useState({
    start: 0,
    end: visibleRows + overscan,
  });
  const virtualized = count > visibleRows;

  const updateWindow = useCallback(() => {
    const viewport = scroller.current;
    if (!virtualized || !viewport || !header.current) return;
    const rowHeight = Number.parseFloat(
      getComputedStyle(viewport).getPropertyValue("--table-row-height"),
    );
    if (!rowHeight) return;
    const offset = Math.max(0, viewport.scrollTop);
    const height = viewport.clientHeight - header.current.offsetHeight;
    const start = Math.max(0, Math.floor(offset / rowHeight) - overscan);
    const end = Math.ceil((offset + height) / rowHeight) + overscan;
    setWindow((current) =>
      current.start === start && current.end === end ? current : { start, end },
    );
  }, [virtualized]);

  useLayoutEffect(() => {
    const viewport = scroller.current;
    if (!viewport) return;
    if (previousView.current !== viewKey) {
      previousView.current = viewKey;
      viewport.scrollTop = 0;
    }
    if (!virtualized) return;
    updateWindow();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateWindow);
    observer.observe(viewport);
    if (header.current) observer.observe(header.current);
    return () => observer.disconnect();
  }, [count, updateWindow, viewKey, virtualized]);

  const start = virtualized ? Math.min(window.start, count - 1) : 0;
  const end = virtualized ? Math.min(window.end, count) : count;
  const indices = Array.from({ length: end - start }, (_, i) => start + i);
  // Keep the active control mounted when pointer or touch scrolling moves it offscreen.
  if (focusedIndex >= 0 && focusedIndex < start) indices.unshift(focusedIndex);
  if (focusedIndex >= end) indices.push(focusedIndex);

  return { scroller, header, virtualized, indices, updateWindow };
}

export function TableRowSpacer({
  rows,
  columns,
}: {
  rows: number;
  columns: number;
}) {
  if (!rows) return null;
  return (
    <tr className="table-row-spacer" aria-hidden="true">
      <td
        colSpan={columns}
        style={{ height: `calc(${rows} * var(--table-row-height))` }}
      />
    </tr>
  );
}
