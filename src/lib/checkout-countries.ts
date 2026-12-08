export interface CountryOption {
  name: string;
  iso: string;
  dialCode: string;
}

export const CHECKOUT_COUNTRIES: CountryOption[] = [
  { name: "India", iso: "IN", dialCode: "+91" },
  { name: "United States", iso: "US", dialCode: "+1" },
  { name: "United Kingdom", iso: "GB", dialCode: "+44" },
  { name: "United Arab Emirates", iso: "AE", dialCode: "+971" },
  { name: "Singapore", iso: "SG", dialCode: "+65" },
  { name: "Australia", iso: "AU", dialCode: "+61" },
  { name: "Canada", iso: "CA", dialCode: "+1" },
  { name: "Germany", iso: "DE", dialCode: "+49" },
  { name: "Saudi Arabia", iso: "SA", dialCode: "+966" },
  { name: "Qatar", iso: "QA", dialCode: "+974" },
  { name: "Malaysia", iso: "MY", dialCode: "+60" },
  { name: "Netherlands", iso: "NL", dialCode: "+31" },
  { name: "France", iso: "FR", dialCode: "+33" },
  { name: "Japan", iso: "JP", dialCode: "+81" },
  { name: "South Africa", iso: "ZA", dialCode: "+27" },
  { name: "New Zealand", iso: "NZ", dialCode: "+64" },
  { name: "Other International", iso: "OTHER", dialCode: "+" },
];

export const PHONE_COUNTRY_CODES: Array<{ label: string; dialCode: string; iso: string }> = [
  { label: "IN +91", dialCode: "+91", iso: "IN" },
  { label: "US/CA +1", dialCode: "+1", iso: "US" },
  { label: "UK +44", dialCode: "+44", iso: "GB" },
  { label: "UAE +971", dialCode: "+971", iso: "AE" },
  { label: "SG +65", dialCode: "+65", iso: "SG" },
  { label: "AU +61", dialCode: "+61", iso: "AU" },
  { label: "DE +49", dialCode: "+49", iso: "DE" },
  { label: "SA +966", dialCode: "+966", iso: "SA" },
  { label: "QA +974", dialCode: "+974", iso: "QA" },
  { label: "MY +60", dialCode: "+60", iso: "MY" },
  { label: "NL +31", dialCode: "+31", iso: "NL" },
  { label: "FR +33", dialCode: "+33", iso: "FR" },
  { label: "JP +81", dialCode: "+81", iso: "JP" },
  { label: "ZA +27", dialCode: "+27", iso: "ZA" },
  { label: "NZ +64", dialCode: "+64", iso: "NZ" },
  { label: "Other +", dialCode: "+", iso: "OTHER" },
];

export function isIndiaCountry(country?: string | null): boolean {
  if (!country) return true;
  const norm = country.trim().toLowerCase();
  return norm === "" || norm === "india" || norm === "in";
}

export function getDialCodeForCountry(country?: string | null): string {
  if (!country) return "+91";
  const match = CHECKOUT_COUNTRIES.find(
    (c) => c.name.toLowerCase() === country.trim().toLowerCase() || c.iso.toLowerCase() === country.trim().toLowerCase()
  );
  return match?.dialCode || "+";
}

export function formatPhoneWithCountryCode(dialCode: string, rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("+")) return trimmed;
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  if (dialCode === "+") return `+${digits}`;
  return `${dialCode} ${digits}`;
}

export function splitPhoneCountryCode(fullPhone?: string | null): { dialCode: string; localNumber: string } {
  const raw = (fullPhone || "").trim();
  if (!raw) return { dialCode: "+91", localNumber: "" };
  if (!raw.startsWith("+")) {
    return { dialCode: "+91", localNumber: raw.replace(/\D/g, "") };
  }
  const compact = raw.replace(/\s+/g, "");
  const sorted = [...PHONE_COUNTRY_CODES]
    .filter((c) => c.dialCode.length > 1)
    .sort((a, b) => b.dialCode.length - a.dialCode.length);
  for (const entry of sorted) {
    if (compact.startsWith(entry.dialCode)) {
      return {
        dialCode: entry.dialCode,
        localNumber: compact.slice(entry.dialCode.length).replace(/\D/g, ""),
      };
    }
  }
  return { dialCode: "+", localNumber: raw.slice(1).replace(/\D/g, "") };
}
