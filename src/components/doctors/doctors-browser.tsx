"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Filter, RotateCcw, Search, SlidersHorizontal, Stethoscope } from "lucide-react";
import { DoctorCard } from "@/components/doctors/doctor-card";
import { Button, EmptyState, Field, Input, Select, SkeletonCard } from "@/components/ui";
import { buttonClass } from "@/components/button-class";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import type { DoctorDTO } from "@/types";

type Filters = {
  search: string;
  department: string;
  location: string;
  minFee: string;
  maxFee: string;
  minRating: string;
  sort: string;
  page: number;
};

type Meta = { departments: string[]; locations: string[]; minFee: number; maxFee: number };

const DEFAULT_FILTERS: Filters = {
  search: "",
  department: "All",
  location: "All",
  minFee: "",
  maxFee: "",
  minRating: "",
  sort: "rating",
  page: 1,
};

export function DoctorsBrowser() {
  const sp = useSearchParams();
  const initial = useMemo<Filters>(
    () => ({
      search: sp.get("search") || "",
      department: sp.get("department") || "All",
      location: sp.get("location") || "All",
      minFee: sp.get("minFee") || "",
      maxFee: sp.get("maxFee") || "",
      minRating: sp.get("minRating") || "",
      sort: sp.get("sort") || "rating",
      page: Math.max(1, Number(sp.get("page") || 1) || 1),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [filters, setFilters] = useState<Filters>(initial);
  const [searchInput, setSearchInput] = useState(initial.search);
  const [doctors, setDoctors] = useState<DoctorDTO[]>([]);
  const [meta, setMeta] = useState<Meta>({ departments: [], locations: [], minFee: 0, maxFee: 5000 });
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [limit, setLimit] = useState(9);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const requestRef = useRef(0);

  // Debounce the free-text search box.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => (prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 }));
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const requestId = ++requestRef.current;
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.department !== "All") params.set("department", filters.department);
    if (filters.location !== "All") params.set("location", filters.location);
    if (filters.minFee) params.set("minFee", filters.minFee);
    if (filters.maxFee) params.set("maxFee", filters.maxFee);
    if (filters.minRating) params.set("minRating", filters.minRating);
    if (filters.sort) params.set("sort", filters.sort);
    params.set("page", String(filters.page));
    params.set("limit", "9");

    setLoading(true);
    setError("");

    // Keep the URL shareable without triggering a navigation.
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `/doctors?${qs}` : "/doctors");

    api<{ doctors: DoctorDTO[]; total: number; pages: number; limit: number; filters: Meta }>(`/api/doctors?${qs}`)
      .then((data) => {
        if (requestRef.current !== requestId) return;
        setDoctors(data.doctors || []);
        setTotal(data.total || 0);
        setPages(data.pages || 1);
        setLimit(data.limit || 9);
        if (data.filters) setMeta(data.filters);
      })
      .catch((err) => {
        if (requestRef.current !== requestId) return;
        setError(err.message || "Could not load specialists.");
        setDoctors([]);
      })
      .finally(() => {
        if (requestRef.current === requestId) setLoading(false);
      });
  }, [filters]);

  const setFilter = useCallback(<K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: key === "page" ? (value as number) : 1 }));
  }, []);

  function clearFilters() {
    setSearchInput("");
    setFilters(DEFAULT_FILTERS);
  }

  const activeChips: { label: string; clear: () => void }[] = [];
  if (filters.search) activeChips.push({ label: `“${filters.search}”`, clear: () => { setSearchInput(""); setFilter("search", ""); } });
  if (filters.department !== "All") activeChips.push({ label: filters.department, clear: () => setFilter("department", "All") });
  if (filters.location !== "All") activeChips.push({ label: filters.location, clear: () => setFilter("location", "All") });
  if (filters.minFee) activeChips.push({ label: `Min ৳${filters.minFee}`, clear: () => setFilter("minFee", "") });
  if (filters.maxFee) activeChips.push({ label: `Max ৳${filters.maxFee}`, clear: () => setFilter("maxFee", "") });
  if (filters.minRating) activeChips.push({ label: `${filters.minRating}★ & above`, clear: () => setFilter("minRating", "") });

  const from = total === 0 ? 0 : (filters.page - 1) * limit + 1;
  const to = Math.min(total, filters.page * limit);

  const pageNumbers = useMemo(() => {
    const list: number[] = [];
    const start = Math.max(1, Math.min(filters.page - 2, pages - 4));
    const end = Math.min(pages, start + 4);
    for (let i = start; i <= end; i++) list.push(i);
    return list;
  }, [filters.page, pages]);

  const filterControls = (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-12">
      <Field label="Search" className="sm:col-span-2 lg:col-span-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Doctor, specialty, clinic…"
            className="pl-10"
            aria-label="Search specialists"
          />
        </div>
      </Field>

      <Field label="Department" className="lg:col-span-2">
        <Select value={filters.department} onChange={(e) => setFilter("department", e.target.value)}>
          <option value="All">All departments</option>
          {meta.departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </Select>
      </Field>

      <Field label="City" className="lg:col-span-2">
        <Select value={filters.location} onChange={(e) => setFilter("location", e.target.value)}>
          <option value="All">All cities</option>
          {meta.locations.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </Select>
      </Field>

      <Field label="Fee range (৳)" className="lg:col-span-2">
        <div className="flex items-center gap-1.5">
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            placeholder={`${meta.minFee}`}
            value={filters.minFee}
            onChange={(e) => setFilter("minFee", e.target.value)}
            aria-label="Minimum fee"
          />
          <span className="text-muted">–</span>
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            placeholder={`${meta.maxFee}`}
            value={filters.maxFee}
            onChange={(e) => setFilter("maxFee", e.target.value)}
            aria-label="Maximum fee"
          />
        </div>
      </Field>

      <Field label="Rating" className="lg:col-span-1">
        <Select value={filters.minRating} onChange={(e) => setFilter("minRating", e.target.value)} aria-label="Minimum rating">
          <option value="">Any</option>
          <option value="4.5">4.5★+</option>
          <option value="4">4.0★+</option>
          <option value="3.5">3.5★+</option>
        </Select>
      </Field>

      <Field label="Sort by" className="sm:col-span-2 lg:col-span-2">
        <Select value={filters.sort} onChange={(e) => setFilter("sort", e.target.value)} aria-label="Sort specialists">
          <option value="rating">Top rated</option>
          <option value="experience">Most experienced</option>
          <option value="fee-asc">Fee: low to high</option>
          <option value="fee-desc">Fee: high to low</option>
          <option value="name">Name (A–Z)</option>
        </Select>
      </Field>
    </div>
  );

  return (
    <div>
      {/* Filter panel */}
      <div className="card p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="inline-flex items-center gap-2 text-sm font-bold text-fg">
            <SlidersHorizontal className="h-4 w-4 text-primary" /> Refine your search
          </p>
          <div className="flex items-center gap-2">
            {(activeChips.length > 0 || filters.sort !== "rating") && (
              <button
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold text-muted transition hover:bg-surface-2 hover:text-fg"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset all
              </button>
            )}
            <button
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-[12.5px] font-semibold text-fg lg:hidden"
            >
              <Filter className="h-3.5 w-3.5" /> {showFilters ? "Hide" : "Show"} filters
            </button>
          </div>
        </div>

        <div className={cn("lg:block", showFilters ? "block" : "hidden")}>{filterControls}</div>

        {activeChips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
            <span className="text-[12px] font-semibold text-muted">Active:</span>
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                onClick={chip.clear}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-1 text-[12px] font-semibold text-primary-strong transition hover:bg-primary/20 dark:text-primary"
                title={`Remove ${chip.label}`}
              >
                {chip.label} <span aria-hidden>×</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results header */}
      <div className="mt-7 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {loading ? (
            "Finding specialists…"
          ) : total > 0 ? (
            <>
              Showing <strong className="font-bold text-fg">{from}–{to}</strong> of{" "}
              <strong className="font-bold text-fg">{total}</strong>{" "}
              {total === 1 ? "specialist" : "specialists"}
            </>
          ) : (
            "No specialists found"
          )}
        </p>
        {total > limit && !loading && (
          <p className="text-[12.5px] text-muted">
            Page {filters.page} of {pages}
          </p>
        )}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} className="min-h-[330px]" />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          className="mt-4"
          icon={<Stethoscope className="h-5 w-5" />}
          title="We couldn't load specialists"
          description="Please check your connection and try again."
          action={<Button onClick={() => setFilters((f) => ({ ...f }))}>Try again</Button>}
        />
      ) : doctors.length === 0 ? (
        <EmptyState
          className="mt-4"
          icon={<Search className="h-5 w-5" />}
          title="No specialists match these filters"
          description="Try widening your fee range, choosing another city, or clearing the search term."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              <RotateCcw className="h-4 w-4" /> Clear all filters
            </Button>
          }
        />
      ) : (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {doctors.map((doctor) => (
            <DoctorCard key={doctor._id} doctor={doctor} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && !error && pages > 1 && (
        <nav className="mt-9 flex items-center justify-center gap-1.5" aria-label="Specialist results pages">
          <button
            onClick={() => setFilter("page", Math.max(1, filters.page - 1))}
            disabled={filters.page <= 1}
            className={buttonClass("secondary", "sm", "px-3")}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          {pageNumbers.map((p) => (
            <button
              key={p}
              onClick={() => setFilter("page", p)}
              aria-current={p === filters.page ? "page" : undefined}
              className={cn(
                "h-9 w-9 rounded-xl text-[13px] font-bold transition",
                p === filters.page
                  ? "bg-primary text-primary-fg shadow-sm"
                  : "border border-line bg-surface text-muted hover:border-primary/40 hover:text-fg"
              )}
            >
              {p}
            </button>
          ))}
          <button
            onClick={() => setFilter("page", Math.min(pages, filters.page + 1))}
            disabled={filters.page >= pages}
            className={buttonClass("secondary", "sm", "px-3")}
            aria-label="Next page"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      )}
    </div>
  );
}
