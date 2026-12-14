"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Search, X } from "lucide-react"

interface BlogToolbarProps {
  categories: { id: string; name: string; slug: string | null; description?: string | null }[]
}

export function BlogToolbar({ categories }: BlogToolbarProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentSearch = searchParams.get("search") || ""
  const currentCategory = searchParams.get("category") || null

  const [search, setSearch] = useState(currentSearch)
  const [focused, setFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Sync state with URL if it changes externally
  useEffect(() => {
    setSearch(currentSearch)
  }, [currentSearch])

  // Debounced search → URL
  useEffect(() => {
    const timer = setTimeout(() => {
      if (search === currentSearch) return
      const params = new URLSearchParams(searchParams.toString())
      if (search) {
        params.set("search", search)
      } else {
        params.delete("search")
      }
      params.delete("page")
      router.push(`/blog?${params.toString()}`)
    }, 300)
    return () => clearTimeout(timer)
  }, [search, router, searchParams, currentSearch])

  const handleCategorySelect = (slug: string | null) => {
    if (!slug) return
    const params = new URLSearchParams(searchParams.toString())
    if (currentCategory === slug) {
      params.delete("category")
    } else {
      params.set("category", slug)
    }
    params.delete("page")
    router.push(`/blog?${params.toString()}`)
  }

  const clearSearch = () => {
    setSearch("")
    inputRef.current?.focus()
  }

  const clearAll = () => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete("category")
    params.delete("search")
    params.delete("page")
    router.push(`/blog?${params.toString()}`)
    setSearch("")
  }

  const hasActiveFilters = !!(currentCategory || currentSearch)

  return (
    <div className="space-y-4" dir="rtl">
      {/* ── Search bar ─────────────────────────────────────────────── */}
      <div
        className={`
          group relative flex items-center gap-3 px-4 py-3
          rounded-2xl border bg-white dark:bg-slate-900 transition-all duration-200
          ${focused
            ? "border-primary shadow-[0_0_0_3px_oklch(0.63_0.14_225_/_15%)] dark:shadow-[0_0_0_3px_oklch(0.70_0.12_225_/_20%)]"
            : "border-slate-300 dark:border-slate-700 hover:border-primary/50 shadow-sm"
          }
        `}
      >
        {/* Search icon */}
        <Search
          className={`h-4 w-4 shrink-0 transition-colors duration-200 ${
            focused ? "text-primary" : "text-muted-foreground"
          }`}
        />

        <input
          ref={inputRef}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="جستجو در مقالات..."
          suppressHydrationWarning
          className="
            flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500
            outline-none border-none ring-0 min-w-0
          "
        />

        {/* Clear search */}
        {search && (
          <button
            onClick={clearSearch}
            aria-label="پاک کردن جستجو"
            className="shrink-0 p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* ── Category chips + clear-all ──────────────────────────────── */}
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {/* "All" chip */}
          <button
            onClick={() => {
              const params = new URLSearchParams(searchParams.toString())
              params.delete("category")
              params.delete("page")
              router.push(`/blog?${params.toString()}`)
            }}
            className={`
              inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-medium
              border transition-all duration-150 select-none
              ${!currentCategory
                ? "bg-primary text-primary-foreground border-primary shadow-sm shadow-primary/20"
                : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground bg-background"
              }
            `}
          >
            همه
          </button>

          {categories.map((cat) => {
            if (!cat.slug) return null
            const isActive = currentCategory === cat.slug
            return (
              <button
                key={cat.id}
                onClick={() => handleCategorySelect(cat.slug)}
                className={`
                  inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-medium
                  border transition-all duration-150 select-none
                  ${isActive
                    ? "bg-primary text-primary-foreground border-primary shadow-sm shadow-primary/20"
                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground bg-background"
                  }
                `}
              >
                {cat.name}
              </button>
            )
          })}

          {/* Clear-all — only when filters are active */}
          {hasActiveFilters && (
            <button
              onClick={clearAll}
              className="
                inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium
                text-destructive border border-destructive/30 hover:bg-destructive/10
                bg-background transition-colors duration-150 ms-auto
              "
            >
              <X className="h-3 w-3" />
              پاک کردن
            </button>
          )}
        </div>
      )}
    </div>
  )
}
