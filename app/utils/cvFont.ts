/**
 * Familia tipográfica explícita del flujo CV (preview HTML, captura a PDF con
 * modern-screenshot y print nativo).
 *
 * Debe coincidir con la fuente base de la página (`--font-body` / Tailwind
 * `font-sans`): Inter, auto-hospedada en /fonts. Se usa un stack literal (sin
 * `var(--font-body)`) para que modern-screenshot pueda incrustar la fuente
 * dentro del SVG foreignObject y las métricas del PDF sean idénticas al HTML.
 */
export const CV_PAGE_FONT_FAMILY =
  '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
