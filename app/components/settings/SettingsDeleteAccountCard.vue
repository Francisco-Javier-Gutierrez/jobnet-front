<template>
  <div
    class="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-6 sm:p-8 shadow-soft border border-red-200/80 dark:border-red-900/40"
  >
    <div
      class="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div>
        <h2
          class="text-xl font-bold text-red-600 dark:text-red-400 flex items-center gap-2"
        >
          <span class="material-symbols-outlined">delete_forever</span>
          Zona de Peligro: Eliminar Cuenta
        </h2>
        <p class="text-sm text-on-surface-variant dark:text-slate-400 mt-1">
          Elimina permanentemente tu perfil, publicaciones, marcadores, vacantes
          y acceso en JobNet. Esta acción no se puede deshacer.
        </p>
      </div>

      <button
        type="button"
        data-testid="open-delete-account-btn"
        @click="openModal"
        class="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow-soft transition cursor-pointer"
      >
        <span class="material-symbols-outlined text-lg">delete_forever</span>
        Eliminar cuenta
      </button>
    </div>

    <AppModal
      v-model="isModalOpen"
      title="Eliminar cuenta permanentemente"
      subtitle="Esta acción es irreversible"
      icon="warning"
      icon-bg-class="bg-red-500/10 text-red-600 dark:text-red-400"
      max-width="md"
      :close-on-overlay="!loading"
      :close-on-esc="!loading"
      :show-close-button="!loading"
    >
      <div
        class="space-y-4 text-sm text-on-surface-variant dark:text-slate-300"
      >
        <p>
          Al confirmar, se eliminará de forma permanente toda tu información en
          JobNet:
        </p>
        <ul class="list-disc pl-5 space-y-1 text-xs sm:text-sm">
          <li>Tu perfil, configuración y notificaciones</li>
          <li>Tus publicaciones, comentarios y elementos guardados</li>
          <li>Tus vacantes o postulaciones registradas</li>
          <li>Tus credenciales de acceso y cuentas vinculadas</li>
          <li>
            Recibirás un correo electrónico de confirmación y despedida tras la
            baja definitiva
          </li>
        </ul>

        <div
          v-if="checkingRequirements"
          class="p-3 bg-surface-container-low dark:bg-slate-800/60 border border-outline-variant/40 dark:border-slate-700 rounded-xl text-xs flex items-center gap-2"
        >
          <span
            class="w-3.5 h-3.5 border-2 border-primary/30 border-t-primary rounded-full animate-spin"
            aria-hidden="true"
          ></span>
          Verificando método de autenticación de tu cuenta...
        </div>

        <div v-else-if="needsPassword" class="pt-1 space-y-3">
          <div class="space-y-2">
            <label
              for="delete-account-password"
              class="block text-xs font-bold tracking-wider text-on-background dark:text-slate-200"
            >
              Contraseña actual de JobNet
            </label>
            <AppPasswordInput
              id="delete-account-password"
              v-model="password"
              autocomplete="current-password"
              :disabled="loading"
              input-class="w-full bg-surface-container-low dark:bg-slate-800/80 border border-outline-variant/40 dark:border-slate-700 rounded-xl px-4 py-2.5 pr-11 text-sm text-on-background dark:text-slate-100 outline-none focus:border-red-500 transition"
            />
            <p
              v-if="effectiveIsLinkedAccount"
              class="text-[11px] text-amber-700 dark:text-amber-300"
            >
              Tu cuenta está vinculada con Google, pero conserva contraseña
              local en JobNet y es obligatorio validarla.
            </p>
          </div>

          <div
            v-if="mfaRequired"
            data-testid="delete-account-mfa-section"
            class="space-y-2"
          >
            <label
              for="delete-account-mfa-code"
              class="block text-xs font-bold tracking-wider text-on-background dark:text-slate-200"
            >
              Código de verificación MFA
            </label>
            <input
              id="delete-account-mfa-code"
              v-model="mfaCode"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="8"
              :disabled="loading"
              placeholder="123456"
              class="w-full bg-surface-container-low dark:bg-slate-800/80 border border-outline-variant/40 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-on-background dark:text-slate-100 outline-none focus:border-red-500 transition tracking-[0.3em]"
            />
            <p class="text-[11px] text-amber-700 dark:text-amber-300">
              Tu cuenta tiene MFA activo. Ingresa el código de tu aplicación de
              autenticación o SMS para confirmar la eliminación.
            </p>
          </div>
        </div>

        <div
          v-else
          data-testid="strict-google-delete-notice"
          class="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs text-amber-900 dark:text-amber-200 leading-relaxed"
        >
          Tu cuenta utiliza exclusivamente <strong>Google Sign-In</strong> y no
          cuenta con contraseña local en JobNet. Conforme a los Términos y
          Condiciones (Cláusula 3.2), la eliminación se autorizará directamente
          desde tu sesión activa mediante la confirmación de abajo.
        </div>

        <div class="pt-1">
          <label
            for="confirm-delete-account"
            class="block text-xs font-bold tracking-wider text-on-background dark:text-slate-200 mb-2"
          >
            Escribe <span class="text-red-600 dark:text-red-400">ELIMINAR</span>
            para confirmar
          </label>
          <input
            id="confirm-delete-account"
            v-model="confirmText"
            type="text"
            autocomplete="off"
            :disabled="loading"
            placeholder="ELIMINAR"
            class="w-full bg-surface-container-low dark:bg-slate-800/80 border border-outline-variant/40 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-on-background dark:text-slate-100 outline-none focus:border-red-500 transition"
          />
        </div>

        <div
          v-if="errorMessage"
          role="alert"
          class="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400"
        >
          {{ errorMessage }}
        </div>
      </div>

      <template #footer>
        <button
          type="button"
          :disabled="loading"
          @click="closeModal"
          class="px-4 py-2 rounded-xl border border-outline-variant/40 dark:border-slate-700 text-sm font-semibold text-on-surface-variant dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          data-testid="confirm-delete-account-btn"
          :disabled="!canConfirm || loading || checkingRequirements"
          @click="handleDeleteAccount"
          class="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow-soft transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {{ loading ? "Eliminando cuenta..." : "Eliminar permanentemente" }}
        </button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import AppModal from "~/components/common/AppModal.vue";
import AppPasswordInput from "~/components/common/AppPasswordInput.vue";
import { extractApiErrorMessage } from "~/utils/apiError";

const props = withDefaults(
  defineProps<{
    requiresPassword?: boolean;
    isFederated?: boolean;
    isLinkedAccount?: boolean;
  }>(),
  {
    requiresPassword: undefined,
    isFederated: undefined,
    isLinkedAccount: undefined,
  },
);

const { data: sessionData, signOut } = useAuth();

const isModalOpen = ref(false);
const confirmText = ref("");
const password = ref("");
const mfaCode = ref("");
const mfaRequired = ref(false);
const loading = ref(false);
const checkingRequirements = ref(false);
const errorMessage = ref("");
const remoteRequirements = ref<{
  requiresPassword: boolean;
  isFederated: boolean;
  isLinkedAccount: boolean;
} | null>(null);

const inferredIsLinkedAccount = computed(() => {
  const user = sessionData?.value?.user;
  return Boolean(props.isLinkedAccount || user?.isLinkedAccount);
});

const inferredNeedsPassword = computed(() => {
  if (props.requiresPassword !== undefined) {
    return props.requiresPassword;
  }
  const user = sessionData?.value?.user;
  const role = String(user?.tipoUsuario || "").toUpperCase();
  const isPrivilegedOrOrg =
    role === "ORGANIZACION" || role === "ADMIN" || role === "MODERATOR";
  const isFed = Boolean(
    props.isFederated !== undefined ? props.isFederated : user?.isFederated,
  );
  const isStrictlyGoogle =
    isFed && !inferredIsLinkedAccount.value && !isPrivilegedOrOrg;
  return !isStrictlyGoogle;
});

const needsPassword = computed(() => {
  if (props.requiresPassword !== undefined) {
    return props.requiresPassword;
  }
  if (remoteRequirements.value !== null) {
    return remoteRequirements.value.requiresPassword;
  }
  return inferredNeedsPassword.value;
});

const effectiveIsLinkedAccount = computed(
  () =>
    remoteRequirements.value?.isLinkedAccount ?? inferredIsLinkedAccount.value,
);

const canConfirm = computed(() => {
  const phraseValid = confirmText.value.trim().toUpperCase() === "ELIMINAR";
  const passwordValid =
    !needsPassword.value || password.value.trim().length > 0;
  const mfaValid = !mfaRequired.value || mfaCode.value.trim().length >= 6;
  return phraseValid && passwordValid && mfaValid;
});

const isMfaRequiredError = (err: unknown): boolean => {
  const record = err as Record<string, unknown> | null | undefined;
  const candidates = [
    (record?.data as Record<string, unknown> | undefined)?.data,
    record?.data,
    (record as { response?: { _data?: Record<string, unknown> } } | undefined)
      ?.response?._data,
    (
      (record as { response?: { _data?: { data?: Record<string, unknown> } } })
        ?.response?._data as Record<string, unknown> | undefined
    )?.data,
  ];
  return candidates.some(
    (candidate) =>
      typeof candidate === "object" &&
      candidate !== null &&
      (candidate as Record<string, unknown>).code === "MFA_REQUIRED",
  );
};

const openModal = async () => {
  confirmText.value = "";
  password.value = "";
  mfaCode.value = "";
  mfaRequired.value = false;
  errorMessage.value = "";
  remoteRequirements.value = null;
  isModalOpen.value = true;

  if (props.requiresPassword === undefined) {
    checkingRequirements.value = true;
    try {
      const res = await $fetch<{
        requiresPassword: boolean;
        isFederated: boolean;
        isLinkedAccount: boolean;
      }>("/api/account/delete-requirements");
      if (res && typeof res.requiresPassword === "boolean") {
        remoteRequirements.value = res;
      }
    } catch {
      // Fall back to local/session inference if check endpoint fails
    } finally {
      checkingRequirements.value = false;
    }
  }
};

const closeModal = () => {
  if (loading.value) return;
  isModalOpen.value = false;
  confirmText.value = "";
  password.value = "";
  mfaCode.value = "";
  mfaRequired.value = false;
  errorMessage.value = "";
};

const handleDeleteAccount = async () => {
  if (!canConfirm.value || loading.value || checkingRequirements.value) return;
  loading.value = true;
  errorMessage.value = "";

  try {
    const res = await $fetch<{
      farewellEmailSent?: boolean;
      farewellEmailWarning?: string;
    }>("/api/account/delete", {
      method: "POST",
      body: needsPassword.value
        ? {
            password: password.value,
            ...(mfaRequired.value && mfaCode.value.trim()
              ? { mfaCode: mfaCode.value.trim() }
              : {}),
          }
        : {},
    });

    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem("jobnet_profile_settings_draft");
        window.localStorage.removeItem("jobnet_draft_company_edit");
      } catch {
        // Ignore storage errors during sign-out cleanup
      }
    }

    const callbackUrl =
      res?.farewellEmailSent === false
        ? "/login?deleted=1&email_warning=1"
        : "/login?deleted=1";
    await signOut({ callbackUrl });
  } catch (err) {
    if (isMfaRequiredError(err)) {
      mfaRequired.value = true;
      mfaCode.value = "";
      errorMessage.value =
        extractApiErrorMessage(
          err,
          "Tu cuenta requiere un código MFA para confirmar la eliminación.",
        ) || "Tu cuenta requiere un código MFA para confirmar la eliminación.";
      return;
    }
    errorMessage.value = extractApiErrorMessage(
      err,
      "No se pudo eliminar la cuenta. Por favor, inténtalo más tarde.",
    );
  } finally {
    loading.value = false;
  }
};
</script>
