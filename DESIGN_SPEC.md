# DocuBrief AI — 2026 Calm & Grounded Design System (`DESIGN_SPEC.md`)

Geïnspireerd op **NotebookLM**, **Linear Light**, **Perplexity** en **Attio**. Het ontwerp volgt het principe van *"Invisible AI"*: rustig, datagedreven, zonder drukke gradients of decoratieve AI-gimmicks.

## 1. Kleurenpalet
- **App-canvas**: `#F8FAFC` (`slate-50`)
- **Werkpanelen**: `#FFFFFF` met `1px solid #E2E8F0` (`slate-200`) scheidingslijnen
- **Primaire tekst**: `#0F172A` (`slate-900`)
- **Secundaire tekst & metadata**: `#475569` (`slate-600`)
- **Primaire accentkleur**: `#1D4ED8` (`blue-700`) / `#3730A3` (`indigo-800`) voor actieve bronnen, geselecteerde citaties en verzendacties
- **Trust State kleuren**:
  - *Geverifieerde bron*: `#EEF2FF` achtergrond, `#3730A3` tekst
  - *Ontbrekende bron / Lage dekking*: `#FFFBEB` achtergrond, `#B45309` tekst, `1px solid #FDE68A` rand

## 2. Typografie & Cijfers
- **Font**: `Plus Jakarta Sans` (via `next/font/google`)
- **Leesbaarheid**: `leading-relaxed` en `max-w-prose` op AI-antwoorden
- **Tabulaire cijfers**: `tabular-nums` (`font-variant-numeric: tabular-nums`) verplicht op usage-tellers, passage-aantallen, paginanummers, timestamps en relevantiescores

## 3. Geometrie & Diepte
- **Buttons / Inputs / Pills**: `rounded-lg` (`8px`)
- **Kaarten & Panelen**: `rounded-xl` (`12px`)
- **Sticky Headers & Zwevende Prompt Bar**: `backdrop-blur-md bg-white/85`
