import { describe, it, expect } from "vitest"
import {
  parseBirthTime,
  formatBirthTime,
  maskClockInput,
  parseWeight,
  formatWeight,
  convertWeightAmount,
  maskWeightInput,
  parseHeightToCm,
  formatHeightCm,
  cmToFeetInches,
  feetInchesToCm,
  displayHeight,
  weightToKg,
  formatWeightFromKg,
  HEIGHT_OPTIONS,
} from "./input-units"

describe("parseBirthTime", () => {
  it("parses 12-hour with am/pm", () => {
    expect(parseBirthTime("10:30 AM")).toEqual({ clock: "10:30", meridiem: "AM" })
    expect(parseBirthTime("10:30 pm")).toEqual({ clock: "10:30", meridiem: "PM" })
  })
  it("converts 24-hour 13:45 to 01:45 PM", () => {
    expect(parseBirthTime("13:45")).toEqual({ clock: "01:45", meridiem: "PM" })
  })
  it("treats 00:30 as 12:30 AM", () => {
    expect(parseBirthTime("00:30")).toEqual({ clock: "12:30", meridiem: "AM" })
  })
  it("returns empty clock for blank input", () => {
    expect(parseBirthTime("")).toEqual({ clock: "", meridiem: "AM" })
  })
  it("keeps dot notation as colon", () => {
    expect(parseBirthTime("9.30 PM")).toEqual({ clock: "9:30", meridiem: "PM" })
  })
})

describe("formatBirthTime", () => {
  it("joins clock and meridiem", () => {
    expect(formatBirthTime("10:30", "AM")).toBe("10:30 AM")
  })
  it("returns empty for blank clock", () => {
    expect(formatBirthTime("", "AM")).toBe("")
  })
})

describe("maskClockInput", () => {
  it("masks 4 digits into HH:MM", () => {
    expect(maskClockInput("1030")).toBe("10:30")
  })
  it("keeps <=2 digits as-is", () => {
    expect(maskClockInput("1")).toBe("1")
    expect(maskClockInput("12")).toBe("12")
  })
  it("strips non-digits and caps at 4", () => {
    expect(maskClockInput("1a0b3c0d")).toBe("10:30")
  })
})

describe("parseWeight", () => {
  it("detects lbs unit", () => {
    expect(parseWeight("140 lbs")).toEqual({ amount: "140", unit: "lbs" })
    expect(parseWeight("140 pounds")).toEqual({ amount: "140", unit: "lbs" })
  })
  it("defaults to kg", () => {
    expect(parseWeight("65 kg")).toEqual({ amount: "65", unit: "kg" })
    expect(parseWeight("65")).toEqual({ amount: "65", unit: "kg" })
  })
  it("returns empty for blank", () => {
    expect(parseWeight("")).toEqual({ amount: "", unit: "kg" })
  })
})

describe("formatWeight", () => {
  it("formats amount with unit", () => {
    expect(formatWeight("65", "kg")).toBe("65 kg")
  })
  it("returns empty for blank amount", () => {
    expect(formatWeight("", "kg")).toBe("")
  })
})

describe("convertWeightAmount", () => {
  it("is identity when units match", () => {
    expect(convertWeightAmount("65", "kg", "kg")).toBe("65")
  })
  it("converts kg to lbs (rounded)", () => {
    expect(convertWeightAmount("65", "kg", "lbs")).toBe("143")
  })
  it("converts lbs to kg (rounded)", () => {
    expect(convertWeightAmount("143", "lbs", "kg")).toBe("65")
  })
  it("passes through non-numeric", () => {
    expect(convertWeightAmount("", "kg", "lbs")).toBe("")
  })
})

describe("maskWeightInput", () => {
  it("keeps up to 3 whole digits", () => {
    expect(maskWeightInput("123")).toBe("123")
  })
  it("allows one decimal place", () => {
    expect(maskWeightInput("65.5")).toBe("65.5")
  })
  it("strips non-numeric", () => {
    expect(maskWeightInput("a6b5.c5d")).toBe("65.5")
  })
})

describe("parseHeightToCm", () => {
  it("parses cm string directly", () => {
    expect(parseHeightToCm("165")).toBe(165)
  })
  it("parses feet'inches", () => {
    expect(parseHeightToCm("5'11\"")).toBe(180)
    expect(parseHeightToCm("5'11")).toBe(180)
    expect(parseHeightToCm("5 11")).toBe(180)
  })
  it("returns null for empty", () => {
    expect(parseHeightToCm("")).toBeNull()
    expect(parseHeightToCm(null)).toBeNull()
    expect(parseHeightToCm(undefined)).toBeNull()
  })
  it("returns null for out-of-range cm", () => {
    expect(parseHeightToCm("100")).toBeNull()
    expect(parseHeightToCm("119")).toBeNull()
    expect(parseHeightToCm("221")).toBeNull()
    expect(parseHeightToCm("225")).toBeNull()
    expect(parseHeightToCm("250")).toBeNull()
  })
  it("accepts boundary cm values 120 and 220", () => {
    expect(parseHeightToCm("120")).toBe(120)
    expect(parseHeightToCm("220")).toBe(220)
  })
  it("returns null when inches > 11", () => {
    expect(parseHeightToCm("5'12")).toBeNull()
  })
})

describe("HEIGHT_OPTIONS", () => {
  it("spans every inch from 4'0\" to 7'2\"", () => {
    expect(HEIGHT_OPTIONS).toHaveLength(39)
    expect(HEIGHT_OPTIONS[0]).toEqual({ cm: 122, label: `4'0" (122 cm)` })
    expect(HEIGHT_OPTIONS[HEIGHT_OPTIONS.length - 1]).toEqual({ cm: 218, label: `7'2" (218 cm)` })
  })
  it("stays inside the backend 120-220 range with unique cm values", () => {
    for (const option of HEIGHT_OPTIONS) {
      expect(option.cm).toBeGreaterThanOrEqual(120)
      expect(option.cm).toBeLessThanOrEqual(220)
    }
    expect(new Set(HEIGHT_OPTIONS.map((o) => o.cm)).size).toBe(HEIGHT_OPTIONS.length)
  })
  it("round-trips every label back to its cm value", () => {
    for (const option of HEIGHT_OPTIONS) {
      expect(parseHeightToCm(String(option.cm))).toBe(option.cm)
    }
  })
})

describe("cmToFeetInches and feetInchesToCm", () => {
  it("converts cm to feet and inches", () => {
    expect(cmToFeetInches(180)).toEqual({ feet: 5, inches: 11 })
    expect(cmToFeetInches(165)).toEqual({ feet: 5, inches: 5 })
  })
  it("converts feet and inches to rounded integer cm", () => {
    expect(feetInchesToCm(5, 11)).toBe(180)
    expect(feetInchesToCm(5, 5)).toBe(165)
  })
})

describe("formatHeightCm and displayHeight", () => {
  it("returns empty for blank", () => {
    expect(displayHeight("")).toBe("")
    expect(displayHeight(null)).toBe("")
    expect(formatHeightCm(null)).toBe("")
  })
  it("displays both units for cm values", () => {
    expect(displayHeight("180")).toBe(`5'11" (180 cm)`)
    expect(formatHeightCm(180)).toBe(`5'11" (180 cm)`)
    expect(formatHeightCm(170)).toBe(`5'7" (170 cm)`)
  })
  it("converts feet/inches strings to both units", () => {
    expect(displayHeight(`5'11"`)).toBe(`5'11" (180 cm)`)
    expect(formatHeightCm(`5'9"`)).toBe(`5'9" (175 cm)`)
  })
  it("passes through non-parseable text unchanged", () => {
    expect(formatHeightCm("junk")).toBe("junk")
  })
})

describe("weightToKg", () => {
  it("converts kg strings", () => {
    expect(weightToKg("65 kg")).toBe(65)
  })
  it("converts lbs strings", () => {
    expect(weightToKg("143 lbs")).toBe(65)
  })
  it("returns null for empty", () => {
    expect(weightToKg("")).toBeNull()
    expect(weightToKg(null)).toBeNull()
  })
  it("returns null for out-of-range", () => {
    expect(weightToKg("10 kg")).toBeNull()
    expect(weightToKg("500 kg")).toBeNull()
  })
})

describe("formatWeightFromKg", () => {
  it("formats kg as string", () => {
    expect(formatWeightFromKg(65)).toBe("65 kg")
  })
  it("returns empty for null/zero", () => {
    expect(formatWeightFromKg(null)).toBe("")
    expect(formatWeightFromKg(0)).toBe("")
  })
})
