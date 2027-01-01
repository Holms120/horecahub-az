// Numbers are stored the way PhoneInput builds them: +994 followed by the local
// form with its leading zero (+9940501234567). That zero must not be dialled
// after the country code, so wa.me and tel: links need it removed.
export function phoneDigits(raw) {
  const d = String(raw || '').replace(/\D/g, '')
  const local = /^(?:9940?|0)([1-9]\d{8})$/.exec(d)
  if (local) return `994${local[1]}`
  return d.length >= 10 ? d : ''
}

export function telHref(raw) {
  const d = phoneDigits(raw)
  return d ? `tel:+${d}` : undefined
}

export function whatsappHref(raw, text) {
  const d = phoneDigits(raw)
  return d ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : undefined
}

// +994 50 123 45 67
export function formatPhone(raw) {
  const m = /^994(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phoneDigits(raw))
  return m ? `+994 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : String(raw || '')
}
