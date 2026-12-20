import _CognitoProvider from "next-auth/providers/cognito";
import _CredentialsProvider from "next-auth/providers/credentials";

function resolveProvider<T>(mod: T): T {
  if (typeof mod === "function") return mod;
  return (mod as { default?: T }).default || mod;
}
const CognitoProvider = resolveProvider(_CognitoProvider);
const CredentialsProvider = resolveProvider(_CredentialsProvider);
import { NuxtAuthHandler } from "#auth";
import crypto from "crypto";
import { translateCognitoError } from "../../utils/cognito";
import { getErrorDebugMessage } from "../../utils/proxyError";
import type { JWT } from "next-auth/jwt";

type HkdfFn = (
  digest: string,
  ikm: Uint8Array | string,
  salt: Uint8Array | string,
  info: Uint8Array | string,
  keylen: number,
) => Promise<Uint8Array>;

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

interface SessionUserShape {
  id?: string;
  tipoUsuario?: string;
  role?: string | null;
  isFederated?: boolean;
  isLinkedAccount?: boolean;
  hasPrivilegedNativeAccount?: boolean;
  nativeRole?: string | null;
  provider?: string;
  name?: string | null;
  email?: string | null;
}

// Fail fast: nunca firmar sesiones con un secreto por defecto conocido.
function getAuthSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.NUXT_AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "Configuración de autenticación inválida: define NEXTAUTH_SECRET o NUXT_AUTH_SECRET.",
    );
  }
  return secret;
}

// Helper to compute Cognito Client Secret Hash
function calculateSecretHash(
  username: string,
  clientId: string,
  clientSecret: string,
): string {
  return crypto
    .createHmac("sha256", clientSecret)
    .update(username + clientId)
    .digest("base64");
}

// Helper to refresh Cognito tokens using RefreshToken
async function refreshCognitoToken(refreshToken: string, email?: string) {
  const clientId =
    process.env.COGNITO_CLIENT_ID || "4ef8k4tofjj4ounvo8nf7d9pep";
  const clientSecret = process.env.COGNITO_CLIENT_SECRET || "";
  const issuer =
    process.env.COGNITO_ISSUER ||
    "https://cognito-idp.us-east-1.amazonaws.com/us-east-1_trquL61F2";
  const region =
    process.env.COGNITO_REGION || issuer.split(".")[1] || "us-east-1";

  const authParameters: Record<string, string> = {
    REFRESH_TOKEN: refreshToken,
  };

  if (clientSecret && email) {
    authParameters.SECRET_HASH = calculateSecretHash(
      email,
      clientId,
      clientSecret,
    );
  }

  try {
    const res = await fetch(`https://cognito-idp.${region}.amazonaws.com/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-amz-json-1.1",
        "X-Amz-Target": "AWSCognitoIdentityProviderService.InitiateAuth",
      },
      body: JSON.stringify({
        AuthFlow: "REFRESH_TOKEN_AUTH",
        ClientId: clientId,
        AuthParameters: authParameters,
      }),
    });

    const data = await res.json();
    if (data.AuthenticationResult) {
      return {
        idToken: data.AuthenticationResult.IdToken,
        accessToken: data.AuthenticationResult.AccessToken,
      };
    }
  } catch (err) {
    console.error("Failed to refresh Cognito token:", err);
  }
  return null;
}

export default NuxtAuthHandler({
  providers: [
    CognitoProvider({
      clientId: process.env.COGNITO_CLIENT_ID || "4ef8k4tofjj4ounvo8nf7d9pep",
      clientSecret: process.env.COGNITO_CLIENT_SECRET || "",
      issuer:
        process.env.COGNITO_ISSUER ||
        "https://cognito-idp.us-east-1.amazonaws.com/us-east-1_trquL61F2",
      client: {
        token_endpoint_auth_method: process.env.COGNITO_CLIENT_SECRET
          ? "client_secret_basic"
          : "none",
      },
      checks: ["nonce"],
      authorization: {
        params: {
          identity_provider: "Google",
          scope: "openid email profile",
        },
      },
    }),
    CredentialsProvider({
      id: "credentials",
      name: "CognitoCredentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
        mfaCode: { label: "MfaCode", type: "text" },
        mfaSession: { label: "MfaSession", type: "text" },
        mfaChallenge: { label: "MfaChallenge", type: "text" },
      },
      async authorize(credentials: Record<string, string> | undefined) {
        if (!credentials?.email) {
          throw new Error("Email es requerido");
        }

        const clientId =
          process.env.COGNITO_CLIENT_ID || "4ef8k4tofjj4ounvo8nf7d9pep";
        const clientSecret = process.env.COGNITO_CLIENT_SECRET || "";
        const issuer =
          process.env.COGNITO_ISSUER ||
          "https://cognito-idp.us-east-1.amazonaws.com/us-east-1_trquL61F2";
        const region =
          process.env.COGNITO_REGION || issuer.split(".")[1] || "us-east-1";

        try {
          let responseData;

          // Check if we are responding to an MFA challenge
          if (
            credentials.mfaCode &&
            credentials.mfaSession &&
            credentials.mfaChallenge
          ) {
            const challengeResponses: Record<string, string> = {
              USERNAME: credentials?.email,
            };

            if (credentials.mfaChallenge === "SMS_MFA") {
              challengeResponses.SMS_MFA_CODE = credentials.mfaCode;
            } else if (credentials.mfaChallenge === "SOFTWARE_TOKEN_MFA") {
              challengeResponses.SOFTWARE_TOKEN_MFA_CODE = credentials.mfaCode;
            } else {
              // Generic fallback just in case
              challengeResponses.ANSWER = credentials.mfaCode;
            }

            if (clientSecret) {
              challengeResponses.SECRET_HASH = calculateSecretHash(
                credentials?.email,
                clientId,
                clientSecret,
              );
            }

            const response = await fetch(
              `https://cognito-idp.${region}.amazonaws.com/`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/x-amz-json-1.1",
                  "X-Amz-Target":
                    "AWSCognitoIdentityProviderService.RespondToAuthChallenge",
                },
                body: JSON.stringify({
                  ClientId: clientId,
                  ChallengeName: credentials.mfaChallenge,
                  Session: credentials.mfaSession,
                  ChallengeResponses: challengeResponses,
                }),
              },
            );

            responseData = await response.json();

            if (!response.ok) {
              const errorCode = responseData.__type
                ? responseData.__type.split("#")[1]
                : "MFAError";
              throw new Error(
                JSON.stringify({
                  code: errorCode,
                  message: translateCognitoError(
                    errorCode,
                    responseData.message ||
                      "Código de MFA incorrecto o expirado",
                  ),
                }),
              );
            }
          } else {
            // Standard InitiateAuth step
            if (!credentials.password) {
              throw new Error("Contraseña es requerida");
            }

            const authParams: Record<string, string> = {
              USERNAME: credentials?.email,
              PASSWORD: credentials.password,
            };

            if (clientSecret) {
              authParams.SECRET_HASH = calculateSecretHash(
                credentials?.email,
                clientId,
                clientSecret,
              );
            }

            const response = await fetch(
              `https://cognito-idp.${region}.amazonaws.com/`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/x-amz-json-1.1",
                  "X-Amz-Target":
                    "AWSCognitoIdentityProviderService.InitiateAuth",
                },
                body: JSON.stringify({
                  AuthFlow: "USER_PASSWORD_AUTH",
                  ClientId: clientId,
                  AuthParameters: authParams,
                }),
              },
            );

            responseData = await response.json();

            if (!response.ok) {
              const errorCode = responseData.__type
                ? responseData.__type.split("#")[1]
                : "AuthError";

              // Standard de la industria (Auth0, Okta, Firebase, Slack):
              // Si el usuario intenta iniciar sesión con contraseña pero su cuenta fue creada
              // mediante Google Sign-In y no tiene contraseña local, interceptar para orientarlo claramente.
              if (
                errorCode === "NotAuthorizedException" ||
                errorCode === "UserNotFoundException"
              ) {
                try {
                  const config = useRuntimeConfig();
                  const profiles = await $fetch<Array<Record<string, unknown>>>(
                    `${config.public.apiUrl}/profiles`,
                  ).catch(() => [] as Array<Record<string, unknown>>);
                  const matching = profiles.filter(
                    (p) =>
                      typeof p.email === "string" &&
                      typeof credentials?.email === "string" &&
                      p.email.toLowerCase() === credentials.email.toLowerCase(),
                  );
                  const isOnlyGoogle =
                    matching.length > 0 &&
                    matching.every(
                      (p) => p.origenRegistro === "GOOGLE_OAUTH",
                    ) &&
                    !matching.some(
                      (p) =>
                        p.origenRegistro === "LINKED_GOOGLE" ||
                        p.linkedGoogleSub,
                    );

                  if (isOnlyGoogle) {
                    throw new Error(
                      JSON.stringify({
                        code: "FederatedUserLoginException",
                        message:
                          "Tu cuenta está registrada a través de Google Sign-In. Por favor, ingresa utilizando el botón 'Continuar con Google'.",
                      }),
                    );
                  }
                } catch (lookupErr) {
                  if (
                    getErrorDebugMessage(lookupErr).includes(
                      "FederatedUserLoginException",
                    )
                  ) {
                    throw lookupErr;
                  }
                }
              }

              throw new Error(
                JSON.stringify({
                  code: errorCode,
                  message: translateCognitoError(
                    errorCode,
                    responseData.message || "Usuario o contraseña incorrectos",
                  ),
                }),
              );
            }
          }

          if (responseData.ChallengeName) {
            // Emit a stringified challenge payload that can be parsed on the frontend
            throw new Error(
              JSON.stringify({
                code: "ChallengeRequired",
                challengeName: responseData.ChallengeName,
                session: responseData.Session,
                email: credentials?.email,
              }),
            );
          }

          const authResult = responseData.AuthenticationResult;
          if (authResult) {
            return {
              id: credentials?.email,
              email: credentials?.email,
              name: credentials?.email.split("@")[0],
              idToken: authResult.IdToken,
              accessToken: authResult.AccessToken,
              refreshToken: authResult.RefreshToken,
            };
          }

          return null;
        } catch (error) {
          return {
            id: "error",
            error: getErrorDebugMessage(error),
          };
        }
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account }) {
      const authUser = user as unknown as {
        id?: string;
        email?: string | null;
        name?: string | null;
        image?: string | null;
        error?: string;
        idToken?: string;
        accessToken?: string;
        refreshToken?: string;
      } | null;
      if (authUser?.error) {
        throw new Error(authUser.error);
      }

      const idToken = authUser?.idToken || account?.id_token;

      if (idToken) {
        try {
          const payloadBase64 = idToken.split(".")[1] || "";
          const payload = JSON.parse(
            Buffer.from(payloadBase64, "base64").toString("ascii"),
          );
          const userId = payload.sub || authUser?.id;

          const isGoogleFederated =
            account?.provider === "cognito" ||
            payload["cognito:username"]?.toLowerCase().startsWith("google_") ||
            (typeof payload.identities === "string" &&
              payload.identities.includes("Google")) ||
            (Array.isArray(payload.identities) &&
              payload.identities.some(
                (i: unknown) =>
                  typeof i === "object" &&
                  i !== null &&
                  (i as { providerName?: string }).providerName === "Google",
              ));

          // Detect assigned Cognito Groups, Scopes or custom attributes in token
          const rawGroups = payload["cognito:groups"] || payload.groups || [];
          const groups = Array.isArray(rawGroups)
            ? rawGroups
            : typeof rawGroups === "string"
              ? [rawGroups]
              : [];
          const rawScope = payload.scope || payload.scp || "";
          const scopes = Array.isArray(rawScope)
            ? rawScope
            : typeof rawScope === "string"
              ? rawScope.split(" ")
              : [];
          const customRole = (
            payload["custom:role"] ||
            payload["custom:tipoUsuario"] ||
            payload["custom:groups"] ||
            ""
          )
            .toString()
            .toUpperCase();

          let cognitoRole = "";
          if (
            groups.some(
              (g: string) =>
                g.toUpperCase() === "ADMIN" ||
                g.toUpperCase().includes("ADMIN"),
            ) ||
            scopes.some((s: string) => s.includes("admin")) ||
            customRole === "ADMIN"
          )
            cognitoRole = "ADMIN";
          else if (
            groups.some(
              (g: string) =>
                g.toUpperCase() === "MODERATOR" ||
                g.toUpperCase().includes("MOD"),
            ) ||
            scopes.some(
              (s: string) => s.includes("moderator") || s.includes("mod"),
            ) ||
            customRole === "MODERATOR" ||
            customRole === "MODERADOR"
          )
            cognitoRole = "MODERATOR";
          else if (
            groups.some(
              (g: string) =>
                g.toUpperCase() === "ORGANIZACION" ||
                g.toUpperCase() === "EMPRESA" ||
                g.toUpperCase() === "COMPANY",
            ) ||
            scopes.some(
              (s: string) =>
                s.includes("organization") || s.includes("empresa"),
            ) ||
            customRole === "ORGANIZACION" ||
            customRole === "EMPRESA" ||
            customRole === "COMPANY"
          )
            cognitoRole = "ORGANIZACION";
          else if (
            isGoogleFederated ||
            groups.some(
              (g: string) =>
                g.toUpperCase() === "CANDIDATO" ||
                g.toUpperCase() === "CANDIDATE",
            ) ||
            scopes.some(
              (s: string) => s.includes("candidate") || s.includes("candidato"),
            ) ||
            customRole === "CANDIDATO" ||
            customRole === "CANDIDATE"
          )
            cognitoRole = "CANDIDATO";

          const config = useRuntimeConfig();
          const userEmail = payload.email || authUser?.email;
          let effectiveUserId = userId;

          // Interceptor de vinculación de cuentas:
          // Si el usuario ingresa con Google pero ya posee una cuenta nativa (correo + contraseña)
          // que no ha sido vinculada, interceptamos el flujo y redirigimos a /link-account
          if (isGoogleFederated && userEmail) {
            const allProfiles = await $fetch<Array<Record<string, unknown>>>(
              `${config.public.apiUrl}/profiles`,
            ).catch(() => [] as Array<Record<string, unknown>>);

            const matching = allProfiles.filter(
              (p) =>
                typeof p.email === "string" &&
                p.email.toLowerCase() === userEmail.toLowerCase(),
            );

            const alreadyLinked = matching.find(
              (p) =>
                p.linkedGoogleSub === userId ||
                (p.origenRegistro === "LINKED_GOOGLE" &&
                  p.id !== userId &&
                  p.PK !== `USER#${userId}`),
            );

            const nativeAccount = matching.find(
              (p) =>
                p.origenRegistro !== "GOOGLE_OAUTH" &&
                p.origenRegistro !== "LINKED_GOOGLE" &&
                p.linkedGoogleSub !== userId,
            );

            if (nativeAccount && !alreadyLinked) {
              const userName =
                payload.name || authUser?.name || userEmail.split("@")[0] || "";
              const nativeRole =
                asString(nativeAccount.tipoUsuario) || "CANDIDATO";
              return `/link-account?email=${encodeURIComponent(userEmail)}&googleSub=${encodeURIComponent(userId)}&name=${encodeURIComponent(userName)}&role=${encodeURIComponent(nativeRole)}`;
            }

            if (alreadyLinked) {
              effectiveUserId =
                asString(alreadyLinked.id) ||
                asString(alreadyLinked.PK).replace("USER#", "") ||
                userId;
            }
          }

          let userProfile = await $fetch<Record<string, unknown>>(
            `${config.public.apiUrl}/profile/${effectiveUserId}`,
          ).catch(() => null as Record<string, unknown> | null);

          // Auto-provision profile for first-time Google Sign-In candidates
          if (!userProfile && isGoogleFederated) {
            const userName =
              payload.name ||
              authUser?.name ||
              (payload.email || authUser?.email)?.split("@")[0] ||
              "Candidato";
            userProfile = await $fetch<Record<string, unknown>>(
              `${config.public.apiUrl}/profile/${effectiveUserId}`,
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${idToken}`,
                  "x-user-id": effectiveUserId,
                  "x-user-role": "CANDIDATO",
                },
                body: {
                  id: effectiveUserId,
                  nombre: userName,
                  email: userEmail,
                  tipoUsuario: "CANDIDATO",
                  estadoCuenta: "ACTIVO",
                  fotoPerfil: payload.picture || authUser?.image || "",
                  origenRegistro: "GOOGLE_OAUTH",
                  isFederated: true,
                },
              },
            ).catch(() => null);
          }

          if (userProfile) {
            if (userProfile.estadoCuenta === "SUSPENDIDA") {
              throw new Error(
                "Su cuenta ha sido suspendida definitivamente por infracción.",
              );
            }
            if (userProfile.estadoCuenta === "SUSPENDIDA_TEMPORAL") {
              const fin =
                typeof userProfile.fechaFinSuspension === "string"
                  ? new Date(userProfile.fechaFinSuspension)
                  : null;
              if (fin && new Date() < fin) {
                const diasRestantes = Math.ceil(
                  (fin.getTime() - new Date().getTime()) / (1000 * 3600 * 24),
                );
                throw new Error(
                  `Su cuenta está suspendida temporalmente. Restan ${diasRestantes} días.`,
                );
              } else {
                // Suspension expired, automatically restore profile status to ACTIVO!
                await $fetch(`${config.public.apiUrl}/profile/${userId}`, {
                  method: "POST",
                  headers: {
                    Authorization: `Bearer ${idToken}`,
                    "x-user-id": userId,
                    "x-user-role": cognitoRole || "CANDIDATO",
                  },
                  body: {
                    estadoCuenta: "ACTIVO",
                    fechaFinSuspension: null,
                  },
                }).catch(() => null);
              }
            }

            // Automatic reconciliation: If user was a blank user (PENDIENTE) and Admin assigned role in Cognito, sync DynamoDB!
            if (
              cognitoRole &&
              cognitoRole !== "CANDIDATO" &&
              (userProfile.tipoUsuario === "PENDIENTE" ||
                userProfile.estadoCuenta === "PENDIENTE_ROL" ||
                userProfile.tipoUsuario !== cognitoRole)
            ) {
              await $fetch(`${config.public.apiUrl}/profile/${userId}`, {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${idToken}`,
                  "x-user-id": userId,
                  "x-user-role": cognitoRole,
                },
                body: {
                  tipoUsuario: cognitoRole,
                  estadoCuenta: "ACTIVO",
                },
              }).catch(() => null);
              userProfile.tipoUsuario = cognitoRole;
              userProfile.estadoCuenta = "ACTIVO";
            }

            // Block access for accounts in pending/neutral state until authorized by AWS account owner
            if (
              userProfile.estadoCuenta === "PENDIENTE_ROL" ||
              userProfile.tipoUsuario === "PENDIENTE" ||
              customRole === "BLANK" ||
              customRole === "UNASSIGNED" ||
              customRole.includes("PENDING") ||
              customRole.includes("ASPIRANT")
            ) {
              const isMod =
                userProfile.solicitudRol === "MODERATOR" ||
                customRole.includes("MOD") ||
                (typeof userProfile.biografia === "string" &&
                  userProfile.biografia.includes("Moderador"));
              const roleTitle = isMod ? "de moderación" : "administrativo";

              throw new Error(
                JSON.stringify({
                  code: "AccountInactive",
                  message: `Su cuenta se encuentra en estado inactivo neutral. El titular de AWS Cognito debe autorizar y asignar explícitamente el rol ${roleTitle} para habilitar el acceso.`,
                }),
              );
            }
          }

          // Fallback check if profile could not be loaded but token indicates blank/pending role without assigned cognito role
          if (!cognitoRole) {
            if (
              customRole === "BLANK" ||
              customRole === "UNASSIGNED" ||
              customRole.includes("PENDING") ||
              customRole.includes("ASPIRANT")
            ) {
              const isMod = customRole.includes("MOD");
              throw new Error(
                JSON.stringify({
                  code: "AccountInactive",
                  message: `Su cuenta se encuentra en estado inactivo neutral. El titular de AWS Cognito debe autorizar y asignar explícitamente el rol ${isMod ? "de moderación" : "administrativo"} para habilitar el acceso.`,
                }),
              );
            }
          }
        } catch (e) {
          const errMsg = getErrorDebugMessage(e);
          if (
            errMsg.includes("suspendida") ||
            errMsg.includes("AccountInactive") ||
            errMsg.includes("inactivo") ||
            errMsg.includes("neutral") ||
            errMsg.includes("autorizar") ||
            errMsg.includes("Cognito") ||
            errMsg.includes("PENDIENTE")
          ) {
            throw e;
          }
          console.error("Error checking account status on login:", e);
        }
      }
      return true;
    },
    async redirect({ url, baseUrl }) {
      if (!url || url === "undefined") {
        return baseUrl;
      }
      if (url.startsWith("/")) {
        return `${baseUrl}${url}`;
      }
      try {
        const parsedUrl = new URL(url);
        if (parsedUrl.origin === baseUrl) {
          return url;
        }
      } catch (e) {
        // Fallback to baseUrl
      }
      return baseUrl;
    },
    async jwt({ token, user, account }) {
      const authUser = user as unknown as {
        email?: string | null;
        name?: string | null;
        idToken?: string;
        accessToken?: string;
        refreshToken?: string;
        error?: string;
      } | null;
      if (account) {
        token.idToken = account.id_token;
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.provider = account.provider;
      }

      if (user && authUser && !authUser.error) {
        token.email = user.email;
        token.idToken = authUser.idToken || token.idToken;
        token.accessToken = authUser.accessToken || token.accessToken;
        token.refreshToken = authUser.refreshToken || token.refreshToken;
        token.name = user.name || token.name;
      }

      // If we have an idToken, decode it to extract Cognito sub (id), name, roles and check expiration
      if (token.idToken) {
        try {
          const payloadBase64 = (token.idToken as string).split(".")[1];
          if (payloadBase64) {
            const payloadJson = Buffer.from(payloadBase64, "base64").toString(
              "ascii",
            );
            const payload = JSON.parse(payloadJson);

            token.id = payload.sub; // Real Cognito UUID sub

            // Extract fullname/company name registered in Cognito
            if (payload.name) {
              token.name = payload.name;
            }

            const isGoogleFederated =
              account?.provider === "cognito" ||
              token.provider === "cognito" ||
              payload["cognito:username"]
                ?.toLowerCase()
                .startsWith("google_") ||
              (typeof payload.identities === "string" &&
                payload.identities.includes("Google")) ||
              (Array.isArray(payload.identities) &&
                payload.identities.some(
                  (i: unknown) =>
                    typeof i === "object" &&
                    i !== null &&
                    (i as { providerName?: string }).providerName === "Google",
                ));

            token.isFederated = Boolean(isGoogleFederated);

            if (isGoogleFederated) {
              try {
                const config = useRuntimeConfig();
                const allProfiles = await $fetch<
                  Array<Record<string, unknown>>
                >(`${config.public.apiUrl}/profiles`).catch(
                  () => [] as Array<Record<string, unknown>>,
                );
                const linked = allProfiles.find(
                  (p) =>
                    p.linkedGoogleSub === payload.sub ||
                    (p.origenRegistro === "LINKED_GOOGLE" &&
                      typeof p.email === "string" &&
                      Boolean(token.email) &&
                      p.email.toLowerCase() ===
                        asString(token.email).toLowerCase()),
                );
                if (linked) {
                  token.id =
                    asString(linked.id) ||
                    asString(linked.PK).replace("USER#", "") ||
                    token.id;
                  if (asString(linked.nombre))
                    token.name = asString(linked.nombre);
                }
                token.isLinkedAccount = Boolean(linked);

                // Estatuto de Seguridad y Segregación de Roles:
                // Si la cuenta nativa posee un rol privilegiado o distinto a candidato,
                // detectamos dicha condición para notificar al usuario en el redirect URL.
                let nativeRole: string | null = null;
                if (
                  typeof linked?.tipoUsuario === "string" &&
                  linked.tipoUsuario !== "CANDIDATO"
                ) {
                  nativeRole = linked.tipoUsuario;
                } else {
                  const native = allProfiles.find(
                    (p) =>
                      typeof p.email === "string" &&
                      Boolean(token.email) &&
                      p.email.toLowerCase() ===
                        asString(token.email).toLowerCase() &&
                      typeof p.tipoUsuario === "string" &&
                      p.tipoUsuario !== "CANDIDATO",
                  );
                  if (typeof native?.tipoUsuario === "string") {
                    nativeRole = native.tipoUsuario;
                  }
                }

                token.hasPrivilegedNativeAccount = Boolean(
                  nativeRole && nativeRole !== "CANDIDATO",
                );
                token.nativeRole = nativeRole || null;
              } catch {
                // Fallback a token.id existente
              }
            }

            const rawGroups = payload["cognito:groups"] || payload.groups || [];
            const groups = Array.isArray(rawGroups)
              ? rawGroups
              : typeof rawGroups === "string"
                ? [rawGroups]
                : [];
            const rawScope = payload.scope || payload.scp || "";
            const scopes = Array.isArray(rawScope)
              ? rawScope
              : typeof rawScope === "string"
                ? rawScope.split(" ")
                : [];
            const customRole = (
              payload["custom:role"] ||
              payload["custom:tipoUsuario"] ||
              payload["custom:groups"] ||
              ""
            )
              .toString()
              .toUpperCase();

            if (
              groups.some(
                (g: string) =>
                  g.toUpperCase() === "ADMIN" ||
                  g.toUpperCase().includes("ADMIN"),
              ) ||
              scopes.some((s: string) => s.includes("admin")) ||
              customRole === "ADMIN" ||
              token.nativeRole === "ADMIN"
            ) {
              token.tipoUsuario = "ADMIN";
            } else if (
              groups.some(
                (g: string) =>
                  g.toUpperCase() === "MODERATOR" ||
                  g.toUpperCase() === "MODERADOR" ||
                  g.toUpperCase().includes("MOD"),
              ) ||
              scopes.some(
                (s: string) => s.includes("moderator") || s.includes("mod"),
              ) ||
              customRole === "MODERATOR" ||
              customRole === "MODERADOR" ||
              token.nativeRole === "MODERATOR" ||
              token.nativeRole === "MODERADOR"
            ) {
              token.tipoUsuario = "MODERATOR";
            } else if (
              groups.some(
                (g: string) =>
                  g.toUpperCase() === "ORGANIZACION" ||
                  g.toUpperCase() === "EMPRESA" ||
                  g.toUpperCase() === "COMPANY",
              ) ||
              scopes.some(
                (s: string) =>
                  s.includes("organization") || s.includes("empresa"),
              ) ||
              customRole === "ORGANIZACION" ||
              customRole === "EMPRESA" ||
              customRole === "COMPANY" ||
              token.nativeRole === "ORGANIZACION"
            ) {
              token.tipoUsuario = "ORGANIZACION";
            } else if (
              isGoogleFederated ||
              groups.some(
                (g: string) =>
                  g.toUpperCase() === "CANDIDATO" ||
                  g.toUpperCase() === "CANDIDATE",
              ) ||
              scopes.some(
                (s: string) =>
                  s.includes("candidate") || s.includes("candidato"),
              ) ||
              customRole === "CANDIDATO" ||
              customRole === "CANDIDATE"
            ) {
              token.tipoUsuario = "CANDIDATO";
            } else if (
              customRole === "BLANK" ||
              customRole === "UNASSIGNED" ||
              customRole === "PENDIENTE" ||
              customRole.includes("PENDING") ||
              customRole.includes("ASPIRANT")
            ) {
              token.tipoUsuario = "PENDIENTE";
            } else {
              // Crucial: Do not fallback to CANDIDATO without explicit role assignment
              token.tipoUsuario = "PENDIENTE";
            }

            // Check if Cognito idToken is expired or expiring in < 300 seconds
            const nowInSeconds = Math.floor(Date.now() / 1000);
            if (
              payload.exp &&
              payload.exp - nowInSeconds < 300 &&
              token.refreshToken
            ) {
              console.log(
                "Cognito idToken is expired or expiring soon. Refreshing via REFRESH_TOKEN_AUTH...",
              );
              const refreshed = await refreshCognitoToken(
                token.refreshToken as string,
                token.email as string,
              );
              if (refreshed?.idToken) {
                token.idToken = refreshed.idToken;
                if (refreshed.accessToken)
                  token.accessToken = refreshed.accessToken;
                console.log("Successfully refreshed Cognito idToken!");
              }
            }
          }
        } catch (e) {
          console.error(
            "Error decoding/refreshing Cognito IdToken payload:",
            e,
          );
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        const sessionExt = session as typeof session & {
          idToken?: string;
          accessToken?: string;
          refreshToken?: string;
          user: SessionUserShape & typeof session.user;
        };
        const tokenExt = token as unknown as Record<string, unknown>;
        sessionExt.idToken = asString(tokenExt.idToken) || undefined;
        sessionExt.accessToken = asString(tokenExt.accessToken) || undefined;
        sessionExt.refreshToken = asString(tokenExt.refreshToken) || undefined;

        // Expose id, name and role to the frontend useAuth() session user
        sessionExt.user.id = asString(tokenExt.id);
        sessionExt.user.tipoUsuario = asString(
          tokenExt.tipoUsuario,
        ) as typeof sessionExt.user.tipoUsuario;
        sessionExt.user.role = asString(tokenExt.tipoUsuario);
        sessionExt.user.isFederated = Boolean(tokenExt.isFederated);
        sessionExt.user.isLinkedAccount = Boolean(tokenExt.isLinkedAccount);
        sessionExt.user.hasPrivilegedNativeAccount = Boolean(
          tokenExt.hasPrivilegedNativeAccount,
        );
        sessionExt.user.nativeRole = asString(tokenExt.nativeRole) || null;
        sessionExt.user.provider =
          asString(tokenExt.provider) ||
          (tokenExt.isFederated ? "cognito" : "credentials");
        if (asString(tokenExt.name))
          sessionExt.user.name = asString(tokenExt.name);
        if (asString(tokenExt.email))
          sessionExt.user.email = asString(tokenExt.email);
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  jwt: {
    secret: getAuthSecret(),
    async encode({ token, secret }) {
      if (!token) return "";
      const hkdfModule = (await import("@panva/hkdf")) as unknown as {
        hkdf?: HkdfFn;
        default?: HkdfFn | { hkdf?: HkdfFn };
      };
      const hkdfFn: HkdfFn =
        hkdfModule.hkdf ||
        (typeof hkdfModule.default === "function"
          ? hkdfModule.default
          : hkdfModule.default?.hkdf) ||
        (hkdfModule as unknown as HkdfFn);
      const joseModule = await import("jose");
      const EncryptJWT = joseModule.EncryptJWT;

      const keySecret =
        typeof secret === "string" && secret ? secret : getAuthSecret();
      const encryptionSecret = await hkdfFn(
        "sha256",
        keySecret,
        "",
        "NextAuth.js Generated Encryption Key",
        32,
      );

      return await new EncryptJWT({ ...token })
        .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
        .setIssuedAt()
        .setExpirationTime("30d")
        .encrypt(encryptionSecret);
    },
    async decode({ token, secret }) {
      if (!token) return null;
      const hkdfModule = (await import("@panva/hkdf")) as unknown as {
        hkdf?: HkdfFn;
        default?: HkdfFn | { hkdf?: HkdfFn };
      };
      const hkdfFn: HkdfFn =
        hkdfModule.hkdf ||
        (typeof hkdfModule.default === "function"
          ? hkdfModule.default
          : hkdfModule.default?.hkdf) ||
        (hkdfModule as unknown as HkdfFn);
      const joseModule = await import("jose");
      const jwtDecrypt = joseModule.jwtDecrypt;

      const keySecret =
        typeof secret === "string" && secret ? secret : getAuthSecret();
      const encryptionSecret = await hkdfFn(
        "sha256",
        keySecret,
        "",
        "NextAuth.js Generated Encryption Key",
        32,
      );

      try {
        const { payload } = await jwtDecrypt(token, encryptionSecret);
        return payload as unknown as JWT;
      } catch (e) {
        return null;
      }
    },
  },
  secret: getAuthSecret(),
});
