"use client";

import { useMemo, useState } from "react";

const countries = [
  { code: "BR", flag: "🇧🇷", name: "Brasil", dial: "+55", maxDigits: 11 },
  { code: "AR", flag: "🇦🇷", name: "Argentina", dial: "+54", maxDigits: 11 },
  { code: "BO", flag: "🇧🇴", name: "Bolívia", dial: "+591", maxDigits: 8 },
  { code: "CL", flag: "🇨🇱", name: "Chile", dial: "+56", maxDigits: 9 },
  { code: "CO", flag: "🇨🇴", name: "Colômbia", dial: "+57", maxDigits: 10 },
  { code: "PY", flag: "🇵🇾", name: "Paraguai", dial: "+595", maxDigits: 9 },
  { code: "PE", flag: "🇵🇪", name: "Peru", dial: "+51", maxDigits: 9 },
  { code: "PT", flag: "🇵🇹", name: "Portugal", dial: "+351", maxDigits: 9 },
  { code: "UY", flag: "🇺🇾", name: "Uruguai", dial: "+598", maxDigits: 8 },
  { code: "US", flag: "🇺🇸", name: "Estados Unidos / Canadá", dial: "+1", maxDigits: 10 },
] as const;

type CountryCode = (typeof countries)[number]["code"];

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

function formatLocalNumber(country: (typeof countries)[number], rawValue: string) {
  const digits = onlyDigits(rawValue).slice(0, country.maxDigits);
  if (country.code === "BR") {
    if (digits.length <= 2) return digits ? `(${digits}` : "";
    const ddd = digits.slice(0, 2);
    const number = digits.slice(2);
    if (!number) return `(${ddd})`;
    if (number.length <= 5) return `(${ddd}) ${number}`;
    return `(${ddd}) ${number.slice(0, 5)}-${number.slice(5)}`;
  }
  if (country.code === "US") {
    if (digits.length <= 3) return digits ? `(${digits}` : "";
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return digits.replace(/(\d{2,3})(?=\d)/g, "$1 ").trim();
}

export function PhoneField() {
  const [countryCode, setCountryCode] = useState<CountryCode>("BR");
  const [digits, setDigits] = useState("");
  const country = useMemo(() => countries.find((item) => item.code === countryCode) ?? countries[0], [countryCode]);
  const formatted = formatLocalNumber(country, digits);

  return <label className="grid gap-2 text-sm font-bold text-slate-700">
    WhatsApp/Celular <span className="font-normal text-slate-500">(opcional)</span>
    <div className="flex overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-100">
      <select aria-label="País e DDI" value={countryCode} onChange={(event) => { setCountryCode(event.target.value as CountryCode); setDigits(""); }} className="max-w-32 border-r border-slate-300 bg-slate-50 px-3 py-3 font-semibold text-slate-800 outline-none" title="Selecione o país e o DDI">
        {countries.map((item) => <option key={item.code} value={item.code}>{item.flag} {item.dial} · {item.name}</option>)}
      </select>
      <span aria-hidden="true" className="flex items-center bg-white pl-3 font-bold text-slate-700">{country.dial}</span>
      <input type="tel" inputMode="tel" autoComplete="tel-national" value={formatted} onChange={(event) => setDigits(onlyDigits(event.target.value))} placeholder={country.code === "BR" ? "(65) 99999-9999" : "Número"} title="Digite o DDD e o número do celular" className="min-w-0 flex-1 border-0 px-3 py-3 outline-none" />
    </div>
    <input type="hidden" name="whatsappPhone" value={digits ? `${country.dial}${digits}` : ""} />
    <span className="text-xs font-normal text-slate-500">Escolha o país e digite o número. A formatação é aplicada automaticamente.</span>
  </label>;
}
