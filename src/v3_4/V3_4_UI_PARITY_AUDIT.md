# Portfolio V3.4 — UI Parity Audit vs Portfolio V2

Reference source inspected directly before implementation:
- `Portfolio-V2/src/pages/HomePage.tsx` (Hero, Curtain Slides, `ProjectsPage`, `CredentialsPage`, `AcademicsPage`, `SkillsPage`, `ResumePage`, Lightbox & `/resume` modal)
- `Portfolio-V2/src/components/RotaryDialModal.tsx`
- `Portfolio-V2/src/styles/tokens.css` & `Portfolio-V2/src/styles/app.css`

Implemented in V3.4 inside:
- `Portfolio-V3/src/v3_4/components/PocketV2Banner.tsx`
- `Portfolio-V3/src/v3_4/styles/v2Popups.css`
- `Portfolio-V3/src/v3_4/components/PocketModals.tsx`

| Portfolio-V2 Feature / Element | V2 Reference Implementation | V3.4 Implementation (`PocketV2Banner` & `PocketModals`) | Status |
|---|---|---|---|
| **Color & Surface Tokens** | Parchment Cream `#EDE3D2`, Velvet Maroon `#622430`, Deep Charcoal `#19181A`, Forest Olive `#4A6B41`, Sunlit Ochre `#ECA413` | Mirrored into `.v2p-theme-scope` & `.v2s-*` variables and pill states in `v2Popups.css` | Matched |
| **Header & Slide Navigation** | Top eyebrow, crisp serif display title, slide number pills, prev/next controls, close button | `.v2s-header` with `PORTFOLIO V2.0 • <Island Label>`, `1. Profile`..`6. Resume` pills (`aria-current="page"`), `Prev`, `Next`, `3D Dial` toggle (Projects), and `×` close | Matched |
| **Keyboard & Touch Navigation** | `ArrowLeft` / `ArrowRight` slide switching, `Escape` close, focus rings, scrollable interior | `window` keydown listener (`ArrowLeft`, `ArrowRight`, `Escape`), `:focus-visible` states, touch swipe threshold (`>= 48px`) in `PocketV2Banner.tsx` | Matched |
| **Custom Scrollbar Styling** | Styled 8px themed scrollbar inside slide body | `.v2s-scroll-body` custom WebKit scrollbar thumb (`rgba(98, 36, 48, 0.38)`) & track | Matched |
| **Slide 1 — Profile** | Identity hero summary, tagline, status pills, core bio & focus areas | Renders live `data.profile` name, role, bio, education highlight, and status badges | Matched |
| **Slide 2 — Projects** | Category filters (`ALL` + dynamic categories), card grid with cover thumbnails & metadata, plus 3D Rotary Dial showcase | Category filter bar, specimen card grid using live `/media/projects/<image_name>`, plus inline `3D Dial` view switching to `HingedDialCard` (`RotaryDialShowcase`) and 16:9 detail modal | Matched |
| **Slide 3 — Certifications** | Category filter pills + credential cards with issuer logo, issue date, and full-document inspection | Filter pills + certificate cards (`/media/logos/<logo_name>`) + inline Document Inspector Lightbox supporting both images and `/media/certificates/<file_name>` PDF `<iframe>` | Matched |
| **Slide 4 — Education & Experience** | 3-column academic & career cards plus semester CGPA summary table | Structured academic/experience cards plus full `data.cgpaHistory` table with Semester & CGPA columns | Matched |
| **Slide 5 — Skills & Achievements** | Categorized technical capability pillars & milestone summary | 3-column domain capability cards & technical stack overview derived directly from V2 taxonomy and live portfolio data | Matched |
| **Slide 6 — Resume & Contact** | Direct email/GitHub/LinkedIn action buttons + live `/resume` preview & download | Action links + live embedded `/resume` document preview container + Open/Download action | Matched |
| **Mirrored 3D Card Fix** | Correct upright & readable card orientation in rotary showcase | Removed unintended 180-degree Y-flip / mirror transform on `HingedDialCard`; verified `translateY(-radiusPx)` radial placement in `PocketModals.tsx` & `runPocketWorldTests.ts` | Fixed & Verified |
