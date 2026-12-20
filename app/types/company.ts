export interface CompanyVerificationDoc {
  nombre: string;
  url: string;
  tipo: string;
  fecha?: string;
}

export interface CompanyProfile {
  id?: string;
  companyId?: string;
  userId?: string;
  usuarioUuid?: string;
  PK?: string;
  tipoUsuario?: string;
  nombre?: string;
  nombreComercial?: string;
  razonSocial?: string;
  name?: string;
  rfc?: string;
  taxId?: string;
  email?: string;
  telefono?: string;
  sitioWeb?: string;
  descripcion?: string;
  biografia?: string;
  logoUrl?: string;
  fotoPerfil?: string;
  bannerUrl?: string;
  ubicacion?: string | { city?: string; pais?: string; estado?: string };
  sector?: string;
  tamanoEmpresa?: string;
  organizacionVerificada?: boolean;
  estatusVerificacion?:
    | "PENDIENTE"
    | "VERIFICADA"
    | "RECHAZADA"
    | "EN_REVISION"
    | "En revisión"
    | string;
  metodoVerificacion?: "DOMINIO_CORPORATIVO" | "VALIDACION_SAT" | string;
  documentosVerificacion?: CompanyVerificationDoc[];
  suspensionStatus?: string;
  suspensionReason?: string;
  suspensionGracePeriodEnd?: string | null;
  estatus?: string;
  estadoCuenta?: string;
  origenRegistro?: string;
  linkedGoogleSub?: string;
  isFederated?: boolean;
  fechaCreacion?: string;
  fechaActualizacion?: string;
  [key: string]: unknown;
}

export interface AdminOrganization extends CompanyProfile {
  id: string;
  companyId: string;
  nombre: string;
}
