"use client";

import {
  Check,
  Cloud,
  FolderPlus,
  Sparkles,
  StickyNote,
} from "lucide-react";
import { useId, useState } from "react";

import { Modal, modalButtonClasses } from "@/components/ui/Modal";
import type { UpgradeReason } from "@/domain/notes";
import { useNotesStore } from "@/store/notes-store";

const COPY: Record<
  UpgradeReason,
  { title: string; description: string; icon: typeof Sparkles }
> = {
  folders: {
    title: "Límite de carpetas alcanzado",
    description:
      "El modo invitado permite guardar hasta 1 carpeta en este navegador. Crea una cuenta gratuita para organizar tus notas en más carpetas.",
    icon: FolderPlus,
  },
  notes: {
    title: "Límite de notas alcanzado",
    description:
      "El modo invitado permite guardar hasta 2 notas en este navegador. Crea una cuenta gratuita para escribir sin límites y tener tus notas siempre contigo.",
    icon: StickyNote,
  },
  general: {
    title: "Lleva tus notas más lejos",
    description:
      "Estás explorando el modo invitado: tus notas viven solo en este navegador, con espacio para 1 carpeta y 2 notas. Con una cuenta gratuita podrás guardar más y sincronizarlas.",
    icon: Sparkles,
  },
};

const BENEFITS = [
  "Carpetas y notas sin límite",
  "Sincronización en tiempo real entre dispositivos",
  "Acceso desde cualquier navegador con tu cuenta",
];

export function GuestUpgradeModal() {
  const reason = useNotesStore((state) => state.upgradeModal?.reason ?? null);
  const closeUpgradeModal = useNotesStore((state) => state.closeUpgradeModal);
  const [requestedAccount, setRequestedAccount] = useState(false);
  const titleId = useId();

  const open = reason !== null;
  const copy = COPY[reason ?? "general"];
  const Icon = copy.icon;

  function handleClose() {
    setRequestedAccount(false);
    closeUpgradeModal();
  }

  return (
    <Modal open={open} onClose={handleClose} labelledBy={titleId}>
      {requestedAccount ? (
        <div className="pt-1 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Cloud className="size-6" strokeWidth={1.8} aria-hidden="true" />
          </div>
          <h2
            id={titleId}
            className="mt-4 text-lg font-semibold tracking-tight text-ink"
          >
            Cuentas en la nube, muy pronto
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
            La creación de cuentas y la sincronización con Supabase se activan
            en la siguiente fase del proyecto. Tus notas locales siguen
            guardadas en este navegador.
          </p>
          <button
            type="button"
            onClick={handleClose}
            className={modalButtonClasses("primary", "mt-6 w-full")}
          >
            Entendido
          </button>
        </div>
      ) : (
        <>
          <div className="flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Icon className="size-6" strokeWidth={1.8} aria-hidden="true" />
          </div>

          <h2
            id={titleId}
            className="mt-4 pr-6 text-lg font-semibold tracking-tight text-ink"
          >
            {copy.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {copy.description}
          </p>

          <ul className="mt-5 space-y-2.5 rounded-xl border border-line bg-raised/60 p-4">
            {BENEFITS.map((benefit) => (
              <li
                key={benefit}
                className="flex items-start gap-2.5 text-sm text-ink-soft"
              >
                <span className="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Check className="size-3" strokeWidth={2.6} aria-hidden="true" />
                </span>
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handleClose}
              className={modalButtonClasses("secondary", "flex-1")}
            >
              Seguir como invitado
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => setRequestedAccount(true)}
              className={modalButtonClasses("primary", "flex-1")}
            >
              <Sparkles className="size-4" strokeWidth={2} aria-hidden="true" />
              Crear cuenta gratis
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
