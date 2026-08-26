"use client";

import { useState } from "react";

type Requirement = { label: string; met: boolean };

export function PasswordFields() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const requirements: Requirement[] = [
    { label: "Pelo menos 10 caracteres", met: password.length >= 10 },
    { label: "Uma letra maiúscula", met: /[A-Z]/.test(password) },
    { label: "Uma letra minúscula", met: /[a-z]/.test(password) },
    { label: "Um número", met: /[0-9]/.test(password) },
    { label: "As senhas são iguais", met: password.length > 0 && password === confirmation },
  ];

  return <div className="grid gap-4 sm:col-span-2">
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="grid gap-2 text-sm font-bold text-slate-700">Senha
        <input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="input" />
      </label>
      <label className="grid gap-2 text-sm font-bold text-slate-700">Confirmar senha
        <input name="passwordConfirmation" type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="input" />
      </label>
    </div>
    <div aria-live="polite" className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
      <p className="font-bold text-slate-800">Critérios para uma senha segura</p>
      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {requirements.map((requirement) => <li key={requirement.label} className={`flex items-center gap-2 font-medium ${requirement.met ? "text-emerald-700" : "text-slate-600"}`}>
          <span aria-hidden="true" className={`grid h-5 w-5 place-items-center rounded-full text-xs font-black ${requirement.met ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-500"}`}>{requirement.met ? "✓" : "•"}</span>
          {requirement.label}
        </li>)}
      </ul>
    </div>
  </div>;
}
