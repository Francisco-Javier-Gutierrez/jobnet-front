import type { DefaultSession } from "next-auth";

/**
 * Roles emitidos por Cognito (`custom:tipoUsuario` / `custom:role`) y
 * normalizados por el backend. `"PENDIENTE"` cubre cuentas recién registradas
 * que aún no eligen rol; `"MODERADOR"` se acepta por compatibilidad con
 * tokens antiguos (el valor canónico es `"MODERATOR"`).
 */
export type AppRole =
  | "CANDIDATO"
  | "ORGANIZACION"
  | "ADMIN"
  | "MODERATOR"
  | "MODERADOR"
  | "PENDIENTE";

export interface AppSessionUser {
  id: string;
  uuid?: string;
  sub?: string;
  tipoUsuario?: AppRole;
  role?: AppRole | string | null;
  nombre?: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  fotoPerfil?: string;
  avatarUrl?: string;
  avatar?: string;
  picture?: string;
  companyName?: string;
  nombreComercial?: string;
  empresa?: string;
  isFederated?: boolean;
  isLinkedAccount?: boolean;
  hasPrivilegedNativeAccount?: boolean;
  nativeRole?: AppRole | string | null;
  provider?: string;
}

export interface AppSession {
  idToken?: string;
  accessToken?: string;
  refreshToken?: string;
  user: AppSessionUser & DefaultSession["user"];
}

declare module "next-auth" {
  interface Session {
    idToken?: string;
    accessToken?: string;
    refreshToken?: string;
    tipoUsuario?: AppRole;
    user: {
      id: string;
      uuid?: string;
      sub?: string;
      tipoUsuario?: AppRole;
      role?: AppRole | string | null;
      nombre?: string;
      fotoPerfil?: string;
      avatarUrl?: string;
      avatar?: string;
      companyName?: string;
      nombreComercial?: string;
      empresa?: string;
      isFederated?: boolean;
      isLinkedAccount?: boolean;
      hasPrivilegedNativeAccount?: boolean;
      nativeRole?: AppRole | string | null;
      provider?: string;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    tipoUsuario?: AppRole;
    role?: AppRole | string | null;
    nombre?: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    fotoPerfil?: string;
    idToken?: string;
    accessToken?: string;
    isFederated?: boolean;
    isLinkedAccount?: boolean;
    hasPrivilegedNativeAccount?: boolean;
    nativeRole?: AppRole | string | null;
    provider?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    tipoUsuario?: AppRole;
    role?: AppRole | string | null;
    nombre?: string;
    name?: string | null;
    email?: string | null;
    picture?: string | null;
    fotoPerfil?: string;
    idToken?: string;
    accessToken?: string;
    refreshToken?: string;
    isFederated?: boolean;
    isLinkedAccount?: boolean;
    hasPrivilegedNativeAccount?: boolean;
    nativeRole?: AppRole | string | null;
    provider?: string;
  }
}
