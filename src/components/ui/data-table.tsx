import * as React from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: "left" | "right" | "center";
  sortable?: boolean;
  stickyLeft?: boolean;
  stickyRight?: boolean;
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
}

interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  initialSortKey?: string;
  initialSortDir?: "asc" | "desc";
  footerRow?: React.ReactNode;
  maxHeightClass?: string;
  className?: string;
}

export function DataTable<T>({
  data,
  columns,
  getRowKey,
  onRowClick,
  initialSortKey,
  initialSortDir = "desc",
  footerRow,
  maxHeightClass,
  className,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = React.useState<string | undefined>(initialSortKey);
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">(initialSortDir);

  const sortedData = React.useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;
    const getter = col.sortValue;
    return [...data].sort((a, b) => {
      const va = getter(a);
      const vb = getter(b);
      const cmp =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb));
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [data, columns, sortKey, sortDir]);

  const handleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable || !col.sortValue) return;
    if (sortKey === col.key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(col.key);
      setSortDir("desc");
    }
  };

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card shadow-card overflow-hidden",
        className,
      )}
    >
      <div className={cn("overflow-x-auto custom-scrollbar", maxHeightClass)}>
        <table className="w-full border-collapse text-[15px]">
          <thead className="sticky top-0 z-10 border-b border-border bg-secondary text-sm font-semibold text-muted-foreground">
            <tr>
              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={cn(
                      "px-4 py-3.5 whitespace-nowrap select-none",
                      col.align === "right" && "text-right",
                      col.align === "center" && "text-center",
                      (!col.align || col.align === "left") && "text-left",
                      col.stickyLeft && "sticky left-0 z-20 bg-secondary",
                      col.stickyRight && "sticky right-0 z-20 bg-secondary",
                      col.headerClassName,
                    )}
                  >
                    {col.sortable && col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className={cn(
                          "inline-flex items-center gap-1.5 font-semibold uppercase tracking-wide hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 -mx-1 cursor-pointer min-h-8",
                          col.align === "right" && "flex-row-reverse",
                        )}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDir === "asc" ? (
                            <ArrowUp className="h-3.5 w-3.5 text-primary" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-primary" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {sortedData.map((row) => (
              <tr
                key={getRowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  "transition-colors hover:bg-secondary/50",
                  onRowClick && "cursor-pointer",
                )}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      "px-4 py-3.5 text-[15px] text-foreground",
                      col.align === "right" && "text-right tabular-nums",
                      col.align === "center" && "text-center",
                      col.stickyLeft && "sticky left-0 z-10 bg-card",
                      col.stickyRight && "sticky right-0 z-10 bg-card",
                      col.cellClassName,
                    )}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>

          {footerRow && (
            <tfoot className="sticky bottom-0 z-10 border-t border-border bg-secondary font-semibold text-foreground text-[15px]">
              {footerRow}
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
