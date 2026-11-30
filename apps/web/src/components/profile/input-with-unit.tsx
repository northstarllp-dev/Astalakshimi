"use client"

import * as React from "react"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import {
  cmToFeetInches,
  convertWeightAmount,
  formatBirthTime,
  formatWeight,
  HEIGHT_OPTIONS,
  maskClockInput,
  maskWeightInput,
  parseBirthTime,
  parseHeightToCm,
  parseWeight,
  type Meridiem,
  type WeightUnit,
} from "@/lib/input-units"

type InputWithUnitProps = {
  value: string
  onChange: (value: string) => void
  unit: string
  units?: string[]
  onUnitChange?: (unit: string) => void
  placeholder?: string
  unitAriaLabel?: string
  disabled?: boolean
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
  maxLength?: number
  autoComplete?: string
  "aria-label"?: string
  className?: string
  onBlur?: () => void
}

export function InputWithUnit({
  value,
  onChange,
  unit,
  units,
  onUnitChange,
  placeholder,
  unitAriaLabel,
  disabled,
  inputMode,
  maxLength,
  autoComplete = "off",
  "aria-label": ariaLabel,
  className,
  onBlur,
}: InputWithUnitProps) {
  const selectable = Boolean(onUnitChange && units && units.length > 1)

  return (
    <div
      className={cn(
        "flex h-12 w-full items-stretch overflow-hidden rounded-xl border-[1.5px] border-input bg-card transition-all duration-150",
        "focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(124,21,53,0.10)]",
        disabled && "cursor-not-allowed opacity-50",
        className
      )}
    >
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        inputMode={inputMode}
        maxLength={maxLength}
        autoComplete={autoComplete}
        aria-label={ariaLabel}
        onBlur={onBlur}
        className="min-w-0 flex-1 bg-transparent px-4 text-base outline-none placeholder:text-muted-foreground/60 md:text-sm"
      />
      <div className="my-2.5 w-px shrink-0 bg-border" aria-hidden />
      {selectable ? (
        <Select value={unit} onValueChange={onUnitChange} disabled={disabled}>
          <SelectTrigger
            size="sm"
            aria-label={unitAriaLabel}
            className="h-full w-20 shrink-0 rounded-none border-0 bg-transparent px-2 text-sm font-semibold shadow-none focus-visible:border-transparent focus-visible:ring-0 data-[size=sm]:h-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end">
            {units!.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : (
        <span className="flex w-20 shrink-0 items-center justify-center px-2 text-sm font-semibold text-foreground">
          {unit}
        </span>
      )}
    </div>
  )
}

export function BirthTimeInput({
  value,
  onChange,
  className,
}: {
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  const { clock, meridiem } = parseBirthTime(value)

  return (
    <InputWithUnit
      value={clock}
      onChange={(next) => onChange(formatBirthTime(maskClockInput(next), meridiem))}
      placeholder="08:30"
      inputMode="numeric"
      maxLength={5}
      aria-label="Birth time"
      unit={meridiem}
      units={["AM", "PM"]}
      onUnitChange={(next) => onChange(formatBirthTime(clock, next as Meridiem))}
      unitAriaLabel="AM or PM"
      className={className}
    />
  )
}

export function WeightInput({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const { amount, unit } = parseWeight(value)

  return (
    <InputWithUnit
      value={amount}
      onChange={(next) => onChange(formatWeight(maskWeightInput(next), unit))}
      placeholder="58"
      inputMode="decimal"
      aria-label="Weight"
      unit={unit}
      units={["kg", "lbs"]}
      onUnitChange={(next) => {
        const to = next as WeightUnit
        onChange(formatWeight(convertWeightAmount(amount, unit, to), to))
      }}
      unitAriaLabel="Weight unit"
    />
  )
}

type HeightOption = { value: string; label: string }

/** Dropdown options, with any stored cm value that isn't an inch step prepended. */
function buildHeightOptions(valueCm: number | null): HeightOption[] {
  const options: HeightOption[] = HEIGHT_OPTIONS.map((option) => ({
    value: String(option.cm),
    label: option.label,
  }))
  if (valueCm != null && !options.some((option) => option.value === String(valueCm))) {
    const { feet, inches } = cmToFeetInches(valueCm)
    options.unshift({ value: String(valueCm), label: `${feet}'${inches}" (${valueCm} cm)` })
  }
  return options
}

/**
 * Single dropdown labelled with both units (5'6" (168 cm)) so members never do
 * unit math or type decimal feet by mistake. Emits the selected height as a cm
 * string — the same form contract the previous cm/ft-in toggle had.
 */
export function HeightSelect({
  value,
  onChange,
  className,
}: {
  value: string
  onChange: (cm: string) => void
  className?: string
}) {
  const parsed = parseHeightToCm(value)
  const current = parsed != null ? String(parsed) : ""
  const options = buildHeightOptions(parsed)

  return (
    <Select value={current} onValueChange={onChange}>
      <SelectTrigger aria-label="Height" className={className}>
        <SelectValue placeholder="Select height" />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Partner-preference bound; includes an explicit "Any" option that clears the value. */
export function HeightRangeSelect({
  valueCm,
  onChangeCm,
  ariaLabel,
  className,
}: {
  valueCm?: number
  onChangeCm: (cm: number | undefined) => void
  ariaLabel: string
  className?: string
}) {
  const current = typeof valueCm === "number" ? String(valueCm) : ""
  const options: HeightOption[] = [
    { value: "any", label: "Any" },
    ...buildHeightOptions(valueCm ?? null),
  ]

  return (
    <Select
      value={current || "any"}
      onValueChange={(next) => onChangeCm(next === "any" ? undefined : parseInt(next, 10))}
    >
      <SelectTrigger aria-label={ariaLabel} className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
