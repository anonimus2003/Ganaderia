export const VIAS_APLICACION = [
  "Intramuscular",
  "Subcutánea",
  "Oral",
  "Tópica",
  "Intrauterina",
  "Local",
  "Intravenosa",
  "Rectal",
  "Intramamaria",
  "Intraruminal",
  "Intraperitonial",
  "Ocular",
  "Intradermica",
  "Endovenosa",
] as const

export type ViaAplicacion = (typeof VIAS_APLICACION)[number]