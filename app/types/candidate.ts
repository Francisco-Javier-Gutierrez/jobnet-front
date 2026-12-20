export interface EducacionItem {
  id?: string;
  institucion?: string;
  institution?: string;
  escuela?: string;
  titulo?: string;
  degree?: string;
  carrera?: string;
  grado?: string;
  campoEstudio?: string;
  anioInicio?: string | number;
  anioGraduacion?: string | number;
  enCurso?: boolean;
  anoInicio?: string | number;
  anoFin?: string | number;
  actualmente?: boolean;
  fecha?: string;
  dates?: string;
  periodo?: string;
  descripcion?: string;
  description?: string;
}

export interface ExperienciaItem {
  id?: string;
  empresa?: string;
  company?: string;
  organización?: string;
  puesto?: string;
  role?: string;
  title?: string;
  fechaInicio?: string;
  fechaFin?: string;
  anoInicio?: string | number;
  anoFin?: string | number;
  fecha?: string;
  dates?: string;
  actualmente?: boolean;
  periodo?: string;
  descripcion?: string;
  description?: string;
}

export interface WebLinkItem {
  name?: string;
  nombre?: string;
  label?: string;
  url: string;
  icon?: string;
}

export interface AdditionalDoc {
  id?: string;
  name: string;
  nombre?: string;
  url: string;
  s3Key?: string;
  type: string;
  tipoDocumento?: "CERTIFICACION" | "DIPLOMA" | "CONSTANCIA" | "OTRO";
  meta?: string;
  fechaSubida?: string;
  tamano?: number;
  institucion?: string;
  esEnlaceExterno?: boolean;
}

export interface CandidateProfile {
  id?: string;
  userId?: string;
  nombre?: string;
  name?: string;
  email?: string;
  telefono?: string;
  phone?: string;
  celular?: string;
  fotoPerfil?: string;
  avatarUrl?: string;
  titularProfesional?: string;
  titular?: string;
  bio?: string;
  descripcion?: string;
  resumen?: string;
  biografia?: string;
  ubicacion?: string | { city?: string; pais?: string; estado?: string };
  habilidades?: string[];
  habilidadesCertificadas?: string[];
  skills?: string[];
  idiomas?: Array<string | { idioma?: string; nivel?: string }>;
  sectores?: string[];
  links?: Array<{
    label?: string;
    nombre?: string;
    name?: string;
    url: string;
  }>;
  enlacesWeb?: Record<string, string>;
  cvUrl?: string;
  cvFileName?: string;
  cvName?: string;
  hasCv?: boolean;
  completenessPercentage?: number;
  portafolio?: unknown[];
  certificados?: AdditionalDoc[];
  documentosAdicionales?: AdditionalDoc[];
  documentosProfesionales?: AdditionalDoc[];
  educacion?: EducacionItem[];
  educacionOtros?: unknown[];
  experiencia?: ExperienciaItem[];
  experienciaOtros?: unknown[];
  [key: string]: unknown;
}

export type ApplicantStage =
  | "ALL"
  | "PENDIENTE"
  | "EN_CONTACTO"
  | "SELECCIONADO"
  | "CONTRATADO"
  | "RECHAZADO";

export interface ApplicantCandidate {
  id: string;
  name: string;
  email: string;
  titularProfesional?: string;
  phone?: string;
  bio?: string;
  skills: string[];
  experience: ExperienciaItem[];
  education: EducacionItem[];
  job: string;
  jobTitle?: string;
  jobId: string;
  status: ApplicantStage | string;
  coverLetter?: string;
  time?: string;
  appliedAt?: string;
  cvUrl?: string | null;
  userId?: string;
}

export interface ApplicantApplication {
  candidateId: string;
  jobId: string;
  status?: string;
  coverLetter?: string;
  appliedAt?: string;
  updatedAt?: string;
  motivoRechazo?: string | null;
  detallesEntrevista?: string | null;
  jobTitle?: string;
  candidateName?: string;
  candidateEmail?: string;
}
