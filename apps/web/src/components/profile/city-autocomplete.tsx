"use client"

import * as React from "react"
import { Check, ChevronsUpDown, Loader2, MapPin, Plus, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useBelowViewportScroll } from "@/components/profile/use-below-viewport-scroll"
import { Badge } from "@/components/ui/badge"
import { apiClient } from "@/lib/api-client"

type LocationOption = {
  name: string
  state: string
  country: string
  slug?: string
  label: string
  type?: string
  source: "osm" | "manual"
}

type CityAutocompleteProps = {
  city?: string
  state?: string
  citySlug?: string
  onCityChange: (value: {
    city: string
    state: string
    citySlug?: string
    country?: string
  }) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  className?: string
  disabled?: boolean
  stateFilter?: string
}

function useDebouncedValue<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = React.useState(value)

  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])

  return debounced
}

export function CityAutocomplete({
  city = "",
  state = "",
  citySlug,
  onCityChange,
  placeholder = "Search city or village…",
  searchPlaceholder = "Type city or village name…",
  emptyText = "No matching city or village found.",
  className,
  disabled,
  stateFilter,
}: CityAutocompleteProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState(city)
  const [results, setResults] = React.useState<LocationOption[]>([])
  const [loading, setLoading] = React.useState(false)
  const debouncedQuery = useDebouncedValue(query)
  const { contentRef, handleOpenChange } = useBelowViewportScroll()

  React.useEffect(() => {
    setQuery(city)
  }, [city])

  React.useEffect(() => {
    if (!open) return
    const trimmed = debouncedQuery.trim()
    if (trimmed.length < 2) {
      setResults([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    void (async () => {
      try {
        const res = await apiClient.locations.search(trimmed)
        if (cancelled) return
        const remote: LocationOption[] = (res?.results ?? [])
          .filter((item) =>
            stateFilter ? item.state.toLowerCase() === stateFilter.toLowerCase() : true,
          )
          .map((item) => ({ ...item, source: "osm" as const }))

        const seen = new Set<string>()
        const deduped: LocationOption[] = []
        for (const item of remote) {
          const key = `${item.name.trim().toLowerCase()}|${item.state.trim().toLowerCase()}`
          if (!item.name.trim() || seen.has(key)) continue
          seen.add(key)
          deduped.push(item)
          if (deduped.length >= 12) break
        }
        setResults(deduped)
      } catch {
        // Allow manual entry when API is unreachable.
        if (!cancelled) setResults([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [debouncedQuery, open, stateFilter])

  const displayValue = city ? (state ? `${city}, ${state}` : city) : ""
  const trimmed = debouncedQuery.trim()
  const hasExactMatch = results.some(
    (item) => item.name.trim().toLowerCase() === trimmed.toLowerCase(),
  )

  const selectManual = () => {
    if (trimmed.length < 2) return
    onCityChange({
      city: trimmed,
      state: state || stateFilter || "Tamil Nadu",
      citySlug: "",
      country: "India",
    })
    setQuery(trimmed)
    setOpen(false)
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        handleOpenChange(next, () => {
          if (!next) setQuery(city)
        })
        setOpen(next)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn(
            "h-12 w-full justify-between rounded-xl border-[1.5px] border-input bg-card px-4 font-normal text-[0.9375rem] hover:bg-card",
            !displayValue && "text-muted-foreground",
            className,
          )}
        >
          <span className="truncate">{displayValue || placeholder}</span>
          {loading ? (
            <Loader2 className="h-4 w-4 shrink-0 animate-spin opacity-50" />
          ) : (
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          )}
        </Button>
      </PopoverTrigger>
      {/* Always open below the trigger (never flip over the form) and keep the
          list capped to the space left under it so the panel stays on-screen. */}
      <PopoverContent
        ref={contentRef}
        side="bottom"
        avoidCollisions={false}
        className="w-[var(--radix-popover-trigger-width)] p-0"
        align="start"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={searchPlaceholder}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList className="min-h-0 max-h-[min(15rem,var(--vv-popover-max-h,15rem),max(0px,var(--radix-popover-content-available-height,15rem)-2.75rem))] overflow-y-auto">
            <CommandEmpty>
              <div className="space-y-2 py-2 text-center">
                <p className="text-xs text-muted-foreground">
                  {trimmed.length < 2
                    ? "Type at least 2 characters."
                    : loading
                      ? "Searching cities & villages…"
                      : emptyText}
                </p>
                {trimmed.length >= 2 && !loading && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={selectManual}
                    className="mx-auto h-8 gap-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Use &ldquo;{trimmed}&rdquo; (enter manually)
                  </Button>
                )}
              </div>
            </CommandEmpty>
            <CommandGroup>
              {results.map((item) => (
                <CommandItem
                  key={`${item.source}-${item.slug ?? item.label}`}
                  value={item.label}
                  onSelect={() => {
                    onCityChange({
                      city: item.name,
                      state: item.state,
                      citySlug: item.slug ?? "",
                      country: item.country,
                    })
                    setQuery(item.name)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4 shrink-0",
                      (citySlug && item.slug && item.slug === citySlug) ||
                        (city === item.name && state === item.state)
                        ? "opacity-100"
                        : "opacity-0",
                    )}
                  />
                  <MapPin className="mr-2 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.type && (
                    <span className="ml-2 shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium capitalize text-muted-foreground">
                      {item.type}
                    </span>
                  )}
                </CommandItem>
              ))}
              {trimmed.length >= 2 && !hasExactMatch && results.length > 0 && (
                <CommandItem value={`manual-${trimmed}`} onSelect={selectManual}>
                  <Plus className="mr-2 h-4 w-4 shrink-0 text-primary" />
                  <span className="truncate">
                    Use &ldquo;{trimmed}&rdquo; (enter village manually)
                  </span>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

/**
 * Multi-select of catalog cities. Stored values are city names (`item.name`),
 * the same string identity saves and the matcher compares to `profiles.city`.
 */
export function CityMultiSelect({
  values,
  onValuesChange,
  placeholder = "No preference",
  searchPlaceholder = "Type a city or village…",
  emptyText = "No matching cities found. Try another spelling.",
  className,
  ariaLabel = "Preferred locations",
}: {
  values: string[]
  onValuesChange: (values: string[]) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  className?: string
  ariaLabel?: string
}) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<LocationOption[]>([])
  const [loading, setLoading] = React.useState(false)
  const debouncedQuery = useDebouncedValue(query)
  const { contentRef, handleOpenChange } = useBelowViewportScroll()

  React.useEffect(() => {
    if (!open) return
    const trimmed = debouncedQuery.trim()
    if (trimmed.length < 2) {
      setResults([])
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    void (async () => {
      try {
        const res = await apiClient.locations.search(trimmed)
        if (cancelled) return
        const remote: LocationOption[] = (res?.results ?? []).map((item) => ({
          ...item,
          source: "osm" as const,
        }))
        const seen = new Set<string>()
        const deduped: LocationOption[] = []
        for (const item of remote) {
          const key = `${item.name.trim().toLowerCase()}|${item.state.trim().toLowerCase()}`
          if (!item.name.trim() || seen.has(key)) continue
          seen.add(key)
          deduped.push(item)
          if (deduped.length >= 12) break
        }
        setResults(deduped)
      } catch {
        if (!cancelled) setResults([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [debouncedQuery, open])

  const toggle = (name: string) => {
    const key = name.trim()
    if (!key) return
    const exists = values.some((value) => value.toLowerCase() === key.toLowerCase())
    onValuesChange(
      exists ? values.filter((value) => value.toLowerCase() !== key.toLowerCase()) : [...values, key],
    )
  }

  const trimmed = debouncedQuery.trim()

  return (
    <div className={cn("space-y-2", className)}>
      <Popover
        open={open}
        onOpenChange={(next) => {
          handleOpenChange(next, () => {
            if (!next) setQuery("")
          })
          setOpen(next)
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            aria-label={ariaLabel}
            className="h-auto min-h-12 w-full justify-between rounded-xl border-[1.5px] border-input bg-card px-4 py-2 font-normal hover:bg-card"
          >
            <span className={cn("truncate text-left", values.length === 0 && "text-muted-foreground")}>
              {values.length > 0 ? `${values.length} selected` : placeholder}
            </span>
            {loading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin opacity-50" />
            ) : (
              <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          ref={contentRef}
          side="bottom"
          avoidCollisions={false}
          className="w-[var(--radix-popover-trigger-width)] p-0"
          align="start"
        >
          <Command shouldFilter={false}>
            <CommandInput placeholder={searchPlaceholder} value={query} onValueChange={setQuery} />
            <CommandList className="min-h-0 max-h-[min(15rem,var(--vv-popover-max-h,15rem),max(0px,var(--radix-popover-content-available-height,15rem)-2.75rem))] overflow-y-auto">
              <CommandEmpty>
                <p className="py-2 text-center text-xs text-muted-foreground">
                  {trimmed.length < 2 ? "Type at least 2 characters." : loading ? "Searching…" : emptyText}
                </p>
              </CommandEmpty>
              <CommandGroup>
                <CommandItem
                  value="__any_location__"
                  onSelect={() => {
                    onValuesChange([])
                    setOpen(false)
                    setQuery("")
                  }}
                  className="font-medium"
                >
                  <Check className={cn("mr-2 h-4 w-4", values.length === 0 ? "opacity-100" : "opacity-0")} />
                  Any location (No preference)
                </CommandItem>
                {results.map((item) => {
                  const selected = values.some((value) => value.toLowerCase() === item.name.toLowerCase())
                  return (
                    <CommandItem
                      key={`${item.source}-${item.slug ?? item.label}`}
                      value={item.label}
                      onSelect={() => toggle(item.name)}
                    >
                      <Check className={cn("mr-2 h-4 w-4", selected ? "opacity-100" : "opacity-0")} />
                      <MapPin className="mr-2 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.type && (
                        <span className="ml-2 shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium capitalize text-muted-foreground">
                          {item.type}
                        </span>
                      )}
                    </CommandItem>
                  )
                })}
                {trimmed.length >= 2 && !loading && results.length > 0 && !results.some(
                  (item) => item.name.trim().toLowerCase() === trimmed.toLowerCase(),
                ) && (
                  <CommandItem
                    value={`manual-multi-${trimmed}`}
                    onSelect={() => {
                      toggle(trimmed)
                      setQuery("")
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate">
                      Use &ldquo;{trimmed}&rdquo; (enter manually)
                    </span>
                  </CommandItem>
                )}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {values.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {values.map((value) => (
            <Badge key={value} variant="secondary" className="gap-1 pr-1">
              {value}
              <button
                type="button"
                onClick={() => toggle(value)}
                className="rounded-full p-0.5 hover:bg-black/10"
                aria-label={`Remove ${value}`}
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
          <button
            type="button"
            onClick={() => onValuesChange([])}
            className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  )
}
