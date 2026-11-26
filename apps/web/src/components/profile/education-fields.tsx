"use client"

import * as React from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SearchableSelect } from "@/components/profile/searchable-select"
import { cn } from "@/lib/utils"
import { EDUCATION_LEVELS } from "@/lib/profile-store"

/**
 * Education pairs a shared `educationLevel` enum (`Bachelors`, `Masters`,
 * `Doctorate`, `Diploma`, `Professional`, `High School`) with a conditional
 * `degree` (specialization / qualification) string.
 *
 * Selecting "Others" clears `educationLevel` and shows a single custom
 * qualification input stored in `degree` so users are never forced to enter
 * the same value in two fields.
 */
type EducationFieldsProps = {
  educationLevel?: string
  degree?: string
  onEducationChange: (value: { educationLevel: string; degree: string }) => void
  educationClassName?: string
  degreeClassName?: string
  educationMissing?: boolean
  educationError?: string
}

export const OTHER_OPTION_VALUE = "__other__"

type SpecializationMeta = {
  label: string
  placeholder: string
  searchPlaceholder: string
  suggestions: string[]
}

const SPECIALIZATION_BY_LEVEL: Record<string, SpecializationMeta> = {
  "High School": {
    label: "Stream / specialization (optional)",
    placeholder: "e.g. Science, Commerce, Arts (optional)",
    searchPlaceholder: "Search or type stream…",
    suggestions: [],
  },
  Diploma: {
    label: "Diploma name (optional)",
    placeholder: "e.g. Diploma in Civil Engineering",
    searchPlaceholder: "Search or type diploma…",
    suggestions: ["Diploma in Engineering", "Polytechnic Diploma", "PG Diploma", "ITI"],
  },
  Bachelors: {
    label: "Degree / specialization (optional)",
    placeholder: "e.g. B.Com, B.Tech, BA",
    searchPlaceholder: "Search or type degree…",
    suggestions: ["B.Tech", "B.E.", "B.Com", "B.Sc", "BA", "BBA", "BCA", "B.Arch", "MBBS", "LLB"],
  },
  Masters: {
    label: "Degree / specialization (optional)",
    placeholder: "e.g. MBA, M.Com, M.Tech",
    searchPlaceholder: "Search or type degree…",
    suggestions: ["MBA", "M.Tech", "M.E.", "M.Com", "M.Sc", "MA", "MCA", "M.Arch", "MD", "MS"],
  },
  Doctorate: {
    label: "Degree / specialization (optional)",
    placeholder: "e.g. PhD",
    searchPlaceholder: "Search or type doctorate…",
    suggestions: ["PhD", "M.Phil"],
  },
  Professional: {
    label: "Professional qualification (optional)",
    placeholder: "e.g. CA, CS, CMA, CFA",
    searchPlaceholder: "Search or type qualification…",
    suggestions: [
      "Chartered Accountancy (CA)",
      "Company Secretary (CS)",
      "Cost & Management Accountant (CMA)",
      "Chartered Financial Analyst (CFA)",
      "ICWA",
      "CPA",
      "ACCA",
      "Actuary",
    ],
  },
}

export function EducationFields({
  educationLevel = "",
  degree = "",
  onEducationChange,
  educationClassName,
  degreeClassName,
  educationMissing,
  educationError,
}: EducationFieldsProps) {
  const [customSelected, setCustomSelected] = React.useState(false)
  const isOtherEducation = customSelected || (!educationLevel && Boolean(degree.trim()))

  const levelOptions = [
    ...EDUCATION_LEVELS.map((level) => ({ value: level, label: level })),
    { value: OTHER_OPTION_VALUE, label: "Others" },
  ]

  const educationSelectValue = educationLevel
    ? educationLevel
    : isOtherEducation
      ? OTHER_OPTION_VALUE
      : undefined

  const specializationMeta = educationLevel ? SPECIALIZATION_BY_LEVEL[educationLevel] : undefined

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label
          className={cn(
            "text-xs font-semibold tracking-wide text-muted-foreground uppercase",
            educationMissing && "text-destructive",
          )}
        >
          Highest education
          <span className="ml-0.5 text-destructive">*</span>
        </Label>
        <SearchableSelect
          value={educationSelectValue}
          onValueChange={(value) => {
            if (value === OTHER_OPTION_VALUE) {
              setCustomSelected(true)
              onEducationChange({ educationLevel: "", degree: degree || "" })
              return
            }
            setCustomSelected(false)
            onEducationChange({ educationLevel: value, degree })
          }}
          options={levelOptions}
          allowCustom={false}
          placeholder="Select highest education"
          searchPlaceholder="Search education…"
          className={educationClassName}
        />
        {educationError ? <p className="text-xs text-destructive">{educationError}</p> : null}
      </div>

      {isOtherEducation ? (
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Custom qualification
            <span className="ml-0.5 text-destructive">*</span>
          </Label>
          <Input
            value={degree}
            onChange={(e) => onEducationChange({ educationLevel: "", degree: e.target.value })}
            placeholder="Enter your highest education"
            className={cn(educationClassName, degreeClassName)}
            aria-invalid={educationMissing}
          />
        </div>
      ) : specializationMeta ? (
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {specializationMeta.label}
          </Label>
          {specializationMeta.suggestions.length > 0 ? (
            <SearchableSelect
              value={degree || undefined}
              onValueChange={(nextDegree) =>
                onEducationChange({ educationLevel, degree: nextDegree })
              }
              options={specializationMeta.suggestions}
              allowCustom={true}
              placeholder={specializationMeta.placeholder}
              searchPlaceholder={specializationMeta.searchPlaceholder}
              emptyText="Type to add a custom degree or specialization."
              className={degreeClassName}
            />
          ) : (
            <Input
              value={degree}
              onChange={(e) =>
                onEducationChange({
                  educationLevel,
                  degree: e.target.value,
                })
              }
              placeholder={specializationMeta.placeholder}
              className={degreeClassName}
            />
          )}
        </div>
      ) : null}
    </div>
  )
}
