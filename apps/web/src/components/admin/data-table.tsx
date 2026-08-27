"use client";

import React, { useState, useEffect } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MoreHorizontal,
  Search,
  Plus,
  Download,
  Trash2,
  Edit,
  Eye,
  ChevronDown,
  ChevronRight,
  Loader2
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

/**
 * Filter definition interface.
 */
interface Filter {
  /** The key in the data object to filter by. */
  key: string;
  /** The display title for the filter. */
  title: string;
  /** Options for the filter dropdown. */
  options: { label: string; value: string }[];
}

/**
 * Column definition interface.
 */
interface Column<T> {
  /** The key in the data object to display. */
  key: string;
  /** The display title for the column header. */
  title: string;
  /** Optional class names for the column. */
  className?: string;
  /** Optional custom render function for the cell content. */
  render?: (item: T) => React.ReactNode;
}

export interface CustomAction<T> {
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  className?: string;
  onClick: (item: T) => void;
}

/**
 * Props for the DataTable component.
 */
interface DataTableProps<T> {
  /** The title of the data table. */
  title: string;
  /** Configuration for the columns. */
  columns: Column<T>[];
  /** Configuration for the filters. */
  filters?: Filter[];
  /** Function to fetch data from the API. */
  fetchData: (params: any) => Promise<{ data: T[]; pagination: any }>;
  /** Callback function when the "View" action is clicked. */
  onView?: (item: T) => void;
  /** Callback function when the "Edit" action is clicked. */
  onEdit?: (item: T) => void;
  /** Callback function when the "Delete" action is clicked. */
  onDelete?: (item: T) => Promise<void>;
  /** Custom extra actions for the dropdown menu */
  customActions?: (item: T) => CustomAction<T>[];
  /** Callback function when the "Add" button is clicked. */
  onAdd?: () => void;
  /** Label for the "Add" button. */
  addButtonLabel?: string;
  /** Callback function when the "Export" button is clicked. */
  exportData?: () => void;
  /** Placeholder text for the search input. */
  searchPlaceholder?: string;
  /** Optional renderer for collapsible expanded row content. */
  expandableRowRender?: (item: T) => React.ReactNode;
}

/**
 * A reusable data table component with search, filtering, pagination, and actions.
 *
 * @template T The type of the data items.
 * @param {DataTableProps<T>} props - The component props.
 * @returns {JSX.Element} The rendered data table.
 */
function DataTableInner<T extends { id: string }>({
  title,
  columns,
  filters = [],
  fetchData,
  onView,
  onEdit,
  onDelete,
  customActions,
  onAdd,
  addButtonLabel = "افزودن جدید",
  exportData,
  searchPlaceholder = "جستجو...",
  expandableRowRender,
}: DataTableProps<T>) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState<any>(null);
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string>>({});
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<T | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  // Initial load
  useEffect(() => {
    loadData();
  }, [page, limit, search, selectedFilters]);

  /**
   * Loads data from the API based on current state (search, pagination, filters).
   */
  const loadData = async () => {
    setLoading(true);
    try {
      const params = {
        page,
        limit,
        search,
        ...selectedFilters,
      };
      const response = await fetchData(params);
      if (response && response.data) {
        setData(response.data);
        setPagination(response.pagination);
      } else {
        setData([]);
      }
    } catch (error) {
      console.error("Failed to load data:", error);
      toast.error("خطا در بارگذاری اطلاعات");
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handles search input changes with debounce.
   * @param {string} value - The new search value.
   */
  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1); // Reset to first page on search
  };

  /**
   * Handles filter changes.
   * @param {string} key - The filter key.
   * @param {string} value - The selected filter value.
   */
  const handleFilterChange = (key: string, value: string) => {
    setSelectedFilters((prev) => ({
      ...prev,
      [key]: value === "all" ? "" : value,
    }));
    setPage(1); // Reset to first page on filter change
  };

  /**
   * Initiates the delete confirmation process.
   * @param {T} item - The item to delete.
   */
  const handleDeleteItem = (item: T) => {
    setItemToDelete(item);
    setShowDeleteDialog(true);
  };

  /**
   * Confirms and executes the deletion of an item.
   */
  const confirmDelete = async () => {
    if (itemToDelete && onDelete) {
      setIsDeleting(true);
      try {
        await onDelete(itemToDelete);
        // Reload data after deletion
        await loadData();
      } catch (error) {
        console.error('Error deleting item:', error);
      } finally {
        setIsDeleting(false);
        setShowDeleteDialog(false);
        setItemToDelete(null);
      }
    }
  };

  /**
   * Renders the content of a table cell.
   * @param {T} item - The data item.
   * @param {Column<T>} column - The column definition.
   * @returns {React.ReactNode} The rendered cell content.
   */
  const renderCell = (item: T, column: any) => {
    if (column.render) {
      return column.render(item);
    }
    
    return (item as any)[column.key];
  };

  const hasActions = onEdit || onDelete || onView || customActions;

  return (
    <div className="space-y-4 w-full min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground truncate">{title}</h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            مدیریت و مشاهده لیست {title}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {exportData && (
            <Button variant="outline" size="sm" onClick={exportData} className="text-xs h-9">
              <Download className="h-4 w-4 ml-1.5" />
              خروجی اکسل
            </Button>
          )}
          {onAdd && (
            <Button size="sm" onClick={onAdd} className="text-xs h-9">
              <Plus className="h-4 w-4 ml-1.5" />
              {addButtonLabel || "افزودن جدید"}
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 items-stretch sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute right-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={searchPlaceholder || "جستجو..."}
            className="pr-8 text-xs h-9"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>

        {filters.map((filter) => (
          <div key={filter.key} className="w-full sm:w-auto shrink-0">
            <Select
              value={selectedFilters[filter.key] || ''}
              onValueChange={(value) => handleFilterChange(filter.key, value)}
            >
              <SelectTrigger className="w-full sm:w-44 text-xs h-9">
                <SelectValue placeholder={`فیلتر بر اساس ${filter.title}`} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">همه {filter.title}ها</SelectItem>
                {filter.options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>

      <div className="rounded-lg border bg-card overflow-hidden max-w-full">
        <div className="overflow-x-auto w-full">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                {expandableRowRender && <TableHead className="w-10" />}
                {columns.map((column) => (
                  <TableHead key={column.key} className={cn("text-xs font-semibold py-3", column.className)}>
                    {column.title}
                  </TableHead>
                ))}
                {hasActions && <TableHead className="w-16 sm:w-20 text-center text-xs font-semibold py-3">عملیات</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: Math.min(limit, 5) }).map((_, rIdx) => (
                  <TableRow key={`skeleton-row-${rIdx}`}>
                    {expandableRowRender && (
                      <TableCell className="w-10">
                        <Skeleton className="h-6 w-6 rounded" />
                      </TableCell>
                    )}
                    {columns.map((column, cIdx) => (
                      <TableCell key={`skeleton-col-${rIdx}-${cIdx}`} className={column.className}>
                        <Skeleton
                          className="h-5 rounded"
                          style={{
                            width: `${Math.max(40, 90 - (cIdx * 15) - (rIdx * 5))}%`,
                          }}
                        />
                      </TableCell>
                    ))}
                    {hasActions && (
                      <TableCell className="text-center">
                        <Skeleton className="h-8 w-8 rounded-md mx-auto" />
                      </TableCell>
                    )}
                  </TableRow>
                ))
              ) : data && data.length > 0 ? (
                data.map((item: any, index) => {
                  const isExpanded = !!expandedRows[item.id];
                  return (
                    <React.Fragment key={item.id || index}>
                      <TableRow className="hover:bg-muted/40 transition-colors">
                        {expandableRowRender && (
                          <TableCell className="w-10">
                            {item.isGroup && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 cursor-pointer"
                                type="button"
                                onClick={() =>
                                  setExpandedRows((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id],
                                  }))
                                }
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                              </Button>
                            )}
                          </TableCell>
                        )}
                        {columns.map((column) => (
                          <TableCell key={`${item.id || index}-${column.key}`} className={cn("text-xs py-2.5", column.className)}>
                            {renderCell(item, column)}
                          </TableCell>
                        ))}
                        {hasActions && (
                          <TableCell className="text-center py-2.5">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="h-8 w-8 p-0">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="start" className="text-xs min-w-[130px] text-right">
                                {onView && (
                                  <DropdownMenuItem onClick={() => onView(item)}>
                                    <Eye className="h-4 w-4 ml-2" />
                                    مشاهده
                                  </DropdownMenuItem>
                                )}
                                {onEdit && (
                                  <DropdownMenuItem onClick={() => onEdit(item)}>
                                    <Edit className="h-4 w-4 ml-2" />
                                    ویرایش
                                  </DropdownMenuItem>
                                )}
                                {customActions &&
                                  customActions(item)?.map((action, actionIdx) => {
                                    const IconComponent = action.icon;
                                    return (
                                      <DropdownMenuItem
                                        key={`custom-action-${actionIdx}`}
                                        onClick={() => action.onClick(item)}
                                        className={action.className}
                                      >
                                        {IconComponent && (
                                          <IconComponent className="h-4 w-4 ml-2" />
                                        )}
                                        {action.label}
                                      </DropdownMenuItem>
                                    );
                                  })}
                                {onDelete && (
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteItem(item)}
                                    className="text-red-600 focus:text-red-600"
                                  >
                                    <Trash2 className="h-4 w-4 ml-2" />
                                    حذف
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        )}
                      </TableRow>
                      {expandableRowRender && isExpanded && item.isGroup && (
                        <TableRow className="bg-slate-50/50 dark:bg-slate-900/10">
                          <TableCell
                            colSpan={columns.length + (hasActions ? 1 : 0) + 1}
                            className="p-3 sm:p-4"
                          >
                            {expandableRowRender(item)}
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={columns.length + (hasActions ? 1 : 0) + (expandableRowRender ? 1 : 0)} className="h-24 text-center text-xs text-muted-foreground">
                    داده‌ای برای نمایش یافت نشد.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-1">
          <div className="text-xs text-muted-foreground order-2 sm:order-1 text-center sm:text-right">
            نمایش {((pagination.page - 1) * pagination.limit) + 1} تا{' '}
            {Math.min(pagination.page * pagination.limit, pagination.totalCount)} از{' '}
            {pagination.totalCount} مورد
          </div>

          <div className="order-1 sm:order-2 flex items-center gap-1">
            <Pagination>
              <PaginationContent className="gap-1 flex-wrap justify-center">
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setPage(Math.max(1, page - 1))}
                    className={cn("h-8 px-2.5 text-xs", page <= 1 && "pointer-events-none opacity-40")}
                  />
                </PaginationItem>

                {/* Compact display on small mobile */}
                <div className="flex sm:hidden items-center px-2 text-xs text-muted-foreground">
                  صفحه {page} از {pagination.totalPages}
                </div>

                <div className="hidden sm:flex items-center gap-1">
                  {(() => {
                    const total = pagination.totalPages;
                    if (total <= 7) {
                      return Array.from({ length: total }, (_, i) => i + 1).map((pageNum) => (
                        <PaginationItem key={pageNum}>
                          <PaginationLink
                            onClick={() => setPage(pageNum)}
                            isActive={page === pageNum}
                            className="h-8 w-8 text-xs p-0"
                          >
                            {pageNum}
                          </PaginationLink>
                        </PaginationItem>
                      ));
                    }

                    const items: (number | "ellipsis-start" | "ellipsis-end")[] = [1];
                    const start = Math.max(2, page - 1);
                    const end = Math.min(total - 1, page + 1);

                    if (start > 2) {
                      items.push("ellipsis-start");
                    }
                    for (let p = start; p <= end; p++) {
                      items.push(p);
                    }
                    if (end < total - 1) {
                      items.push("ellipsis-end");
                    }
                    items.push(total);

                    return items.map((item) => {
                      if (item === "ellipsis-start" || item === "ellipsis-end") {
                        return (
                          <PaginationItem key={item}>
                            <span className="px-1.5 text-xs text-muted-foreground">...</span>
                          </PaginationItem>
                        );
                      }
                      return (
                        <PaginationItem key={item}>
                          <PaginationLink
                            onClick={() => setPage(item)}
                            isActive={page === item}
                            className="h-8 w-8 text-xs p-0"
                          >
                            {item}
                          </PaginationLink>
                        </PaginationItem>
                      );
                    });
                  })()}
                </div>

                <PaginationItem>
                  <PaginationNext
                    onClick={() => setPage(Math.min(pagination.totalPages, page + 1))}
                    className={cn("h-8 px-2.5 text-xs", page >= pagination.totalPages && "pointer-events-none opacity-40")}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent className="max-w-[95vw] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base sm:text-lg">تایید حذف آیتم</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              آیا از حذف این آیتم اطمینان دارید؟ این عملیات غیرقابل بازگشت است.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDeleteDialog(false)}
              disabled={isDeleting}
              className="text-xs"
            >
              انصراف
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={confirmDelete}
              loading={isDeleting}
              loadingText="در حال حذف..."
              className="text-xs"
            >
              تایید و حذف
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function DataTable<T extends { id: string }>(props: DataTableProps<T>) {
  return (
    <React.Suspense fallback={<div>در حال بارگذاری جدول...</div>}>
      <DataTableInner {...props} />
    </React.Suspense>
  );
}

