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
  feetInchesToCm,
  formatBirthTime,
  formatWeight,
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

type HeightUnit = "cm" | "ft/in"

export function HeightInput({
  value,
  onChange,
  className,
}: {
  value: string
  onChange: (value: string) => void
  className?: string
}) {
  const [unit, setUnit] = React.useState<HeightUnit>("cm")
  const [cmText, setCmText] = React.useState<string>(() => {
    const parsed = parseHeightToCm(value)
    return parsed != null ? String(parsed) : value
  })
  const [feetText, setFeetText] = React.useState<string>(() => {
    const parsed = parseHeightToCm(value)
    return parsed != null ? String(cmToFeetInches(parsed).feet) : ""
  })
  const [inchesText, setInchesText] = React.useState<string>(() => {
    const parsed = parseHeightToCm(value)
    return parsed != null ? String(cmToFeetInches(parsed).inches) : ""
  })

  // Sync external value changes (e.g. profile data loaded async) when not editing
  React.useEffect(() => {
    const trimmed = (value ?? "").trim()
    if (!trimmed) return
    const parsed = parseHeightToCm(trimmed)
    if (unit === "cm") {
      if (parsed != null && String(parsed) !== cmText && trimmed !== cmText) {
        setCmText(String(parsed))
      } else if (parsed == null && /^\d+$/.test(trimmed) && trimmed !== cmText) {
        setCmText(trimmed)
      }
    } else if (parsed != null) {
      const currentFt = parseInt(feetText, 10)
      const currentIn = parseInt(inchesText || "0", 10)
      const currentCm = Number.isFinite(currentFt) ? feetInchesToCm(currentFt, currentIn) : null
      if (currentCm !== parsed) {
        const { feet, inches } = cmToFeetInches(parsed)
        setFeetText(String(feet))
        setInchesText(String(inches))
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  const switchUnit = (nextUnit: HeightUnit) => {
    if (nextUnit === unit) return
    if (nextUnit === "ft/in") {
      const rawNum = parseInt(cmText, 10)
      const cm = parseHeightToCm(cmText) ?? (Number.isFinite(rawNum) && rawNum > 0 ? rawNum : null)
      if (cm != null) {
        const { feet, inches } = cmToFeetInches(cm)
        setFeetText(String(feet))
        setInchesText(String(inches))
      } else {
        setFeetText("")
        setInchesText("")
      }
      setUnit("ft/in")
    } else {
      const f = parseInt(feetText, 10)
      const i = parseInt(inchesText || "0", 10)
      if (Number.isFinite(f) && f > 0 && Number.isFinite(i)) {
        const cm = feetInchesToCm(f, Math.min(11, Math.max(0, i)))
        const nextCm = String(cm)
        setCmText(nextCm)
        onChange(nextCm)
      } else {
        setCmText("")
      }
      setUnit("cm")
    }
  }

  const handleCmChange = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 3)
    setCmText(digits)
    onChange(digits)
  }

  const handleFeetInchesChange = (nextFeet: string, nextInches: string) => {
    const fDigits = nextFeet.replace(/\D/g, "").slice(0, 1)
    let iDigits = nextInches.replace(/\D/g, "").slice(0, 2)
    if (iDigits !== "" && parseInt(iDigits, 10) > 11) {
      iDigits = "11"
    }
    setFeetText(fDigits)
    setInchesText(iDigits)

    if (!fDigits && !iDigits) {
      onChange("")
      return
    }
    if (fDigits) {
      const f = parseInt(fDigits, 10)
      const i = iDigits ? parseInt(iDigits, 10) : 0
      if (Number.isFinite(f) && Number.isFinite(i)) {
        onChange(String(feetInchesToCm(f, i)))
        return
      }
    }
    onChange("")
  }

  return (
    <div
      className={cn(
        "flex h-12 w-full items-stretch overflow-hidden rounded-xl border-[1.5px] border-input bg-card transition-all duration-150",
        "focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(124,21,53,0.10)]",
        className
      )}
    >
      {unit === "cm" ? (
        <input
          value={cmText}
          onChange={(e) => handleCmChange(e.target.value)}
          placeholder="165"
          inputMode="numeric"
          maxLength={3}
          aria-label="Height in centimetres"
          className="min-w-0 flex-1 bg-transparent px-4 text-base outline-none placeholder:text-muted-foreground/60 md:text-sm"
        />
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-2 px-3">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <input
              value={feetText}
              onChange={(e) => handleFeetInchesChange(e.target.value, inchesText)}
              placeholder="5"
              inputMode="numeric"
              maxLength={1}
              aria-label="Height feet"
              className="w-full min-w-0 bg-transparent text-center text-base outline-none placeholder:text-muted-foreground/60 md:text-sm"
            />
            <span className="shrink-0 text-xs font-medium text-muted-foreground">ft</span>
          </div>
          <div className="h-5 w-px shrink-0 bg-border" aria-hidden />
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <input
              value={inchesText}
              onChange={(e) => handleFeetInchesChange(feetText, e.target.value)}
              placeholder="5"
              inputMode="numeric"
              maxLength={2}
              aria-label="Height inches"
              className="w-full min-w-0 bg-transparent text-center text-base outline-none placeholder:text-muted-foreground/60 md:text-sm"
            />
            <span className="shrink-0 text-xs font-medium text-muted-foreground">in</span>
          </div>
        </div>
      )}
      <div className="my-2.5 w-px shrink-0 bg-border" aria-hidden />
      <div
        role="group"
        aria-label="Height unit"
        className="flex shrink-0 items-center gap-0.5 p-1"
      >
        {(["cm", "ft/in"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => switchUnit(option)}
            aria-pressed={unit === option}
            className={cn(
              "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
              unit === option
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Integer centimetre field for partner height ranges. */
export function HeightCmInput({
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
  const [draft, setDraft] = React.useState<string | null>(null)
  const shown = draft ?? (typeof valueCm === "number" ? String(valueCm) : "")

  return (
    <InputWithUnit
      value={shown}
      onChange={(next) => {
        const digits = next.replace(/\D/g, "").slice(0, 3)
        setDraft(digits)
        if (!digits) {
          onChangeCm(undefined)
          return
        }
        const cm = parseInt(digits, 10)
        if (Number.isFinite(cm)) onChangeCm(cm)
      }}
      onBlur={() => setDraft(null)}
      placeholder="165"
      inputMode="numeric"
      maxLength={3}
      aria-label={ariaLabel}
      unit="cm"
      className={className}
    />
  )
}
