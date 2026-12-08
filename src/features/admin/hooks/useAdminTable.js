import { useMemo, useState } from 'react';
import { filterRows, paginate, sortRows } from '@/lib/adminTableOps';

/**
 * Client-side table helpers for admin list pages.
 * Ready to swap sort/filter/page params for server-side queries later.
 */
export function useAdminTable(rows = [], {
  pageSize = 10,
  defaultSortKey = null,
  defaultSortDir = 'asc',
  getSearchText = (row) => Object.values(row || {}).join(' '),
  getSortValue,
} = {}) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState(defaultSortKey);
  const [sortDir, setSortDir] = useState(defaultSortDir);
  const [page, setPage] = useState(0);
  const [selectedIds, setSelectedIds] = useState(() => new Set());

  const filtered = useMemo(
    () => filterRows(rows, search, getSearchText),
    [rows, search, getSearchText],
  );

  const sorted = useMemo(
    () => sortRows(filtered, sortKey, sortDir, getSortValue),
    [filtered, sortKey, sortDir, getSortValue],
  );

  const { page: safePage, pageCount, rows: pageRows } = useMemo(
    () => paginate(sorted, page, pageSize),
    [sorted, page, pageSize],
  );

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllPage = () => {
    const ids = pageRows.map((r) => r.id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allSelected = ids.every((id) => next.has(id));
      if (allSelected) ids.forEach((id) => next.delete(id));
      else ids.forEach((id) => next.add(id));
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  return {
    search,
    setSearch: (value) => {
      setSearch(value);
      setPage(0);
    },
    sortKey,
    sortDir,
    toggleSort,
    page: safePage,
    setPage,
    pageCount,
    pageSize,
    total: sorted.length,
    /** Every row that passes search + filters, in the current sort (what an export should contain). */
    viewRows: sorted,
    pageRows,
    selectedIds,
    toggleSelect,
    toggleSelectAllPage,
    clearSelection,
    selectedCount: selectedIds.size,
  };
}
