/**
 * Utilities for formatting and building redirect actions (Call, WhatsApp) for contact numbers.
 */

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`
  }
  return phone.startsWith("+") ? phone : `+${phone}`
}

export function getPhoneCallUrl(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  return `tel:${digits}`
}

export function getWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.length === 10) {
    return `91${digits}`
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`
  }
  return digits
}

export function getWhatsAppUrl(phone: string, message?: string): string {
  const waDigits = getWhatsAppDigits(phone)
  const base = `https://wa.me/${waDigits}`
  if (!message) return base
  return `${base}?text=${encodeURIComponent(message)}`
}

