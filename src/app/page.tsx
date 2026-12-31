"use client";
import { useState } from "react";

const words = {
  es: { subtitle: "Base de la aplicación", body: "El entorno de desarrollo está listo.", privacy: "Todavía no se guardan documentos ni datos personales.", offline: "Preparado para Android sin conexión." },
  en: { subtitle: "Application foundation", body: "The development environment is ready.", privacy: "No documents or personal data are stored yet.", offline: "Prepared for offline Android." },
} as const;

export default function Home() {
  const [language, setLanguage] = useState<"es" | "en">("es");
  const copy = words[language];
  function changeLanguage(next: "es" | "en") {
    setLanguage(next);
    document.documentElement.lang = next;
  }
  return (
    <main className="shell">
      <header>
        <strong>Handy Docs</strong>
        <nav aria-label={language === "es" ? "Idioma" : "Language"}>
          <button type="button" lang="es" aria-pressed={language === "es"} onClick={() => changeLanguage("es")}>ES</button>
          <button type="button" lang="en" aria-pressed={language === "en"} onClick={() => changeLanguage("en")}>EN</button>
        </nav>
      </header>
      <section className="panel">
        <p className="eyebrow">{copy.subtitle}</p>
        <h1>Handy Docs</h1>
        <p>{copy.body}</p>
        <p>{copy.privacy}</p>
        <p className="notice">{copy.offline}</p>
      </section>
    </main>
  );
}
