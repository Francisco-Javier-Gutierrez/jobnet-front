<template>
  <div
    class="bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/60 dark:border-slate-800 rounded-2xl p-6 flex flex-col gap-4 shadow-soft"
  >
    <div
      class="flex items-center justify-between border-b border-outline-variant/40 pb-3 flex-wrap gap-2"
    >
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-primary">key</span>
        <h2 class="text-base font-bold text-on-background dark:text-slate-100">
          Cambiar Contraseña
        </h2>
      </div>
      <span
        v-if="isStrictlyGoogleUser"
        class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800"
      >
        <span class="material-symbols-outlined text-xs">link</span>
        Cuenta Federada
      </span>
      <span
        v-else-if="isFederatedUser && effectiveIsLinkedAccount"
        class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
      >
        <span class="material-symbols-outlined text-xs">verified_user</span>
        Google Link (Con Clave Local)
      </span>
    </div>

    <!-- Strictly Federated Users Notice (Google Sign-In only) -->
    <div
      v-if="isStrictlyGoogleUser"
      data-testid="strict-google-password-notice"
      class="space-y-4 bg-surface-container-low/40 dark:bg-slate-800/40 p-5 rounded-2xl border border-outline-variant/50"
    >
      <div class="flex items-start gap-3.5">
        <div
          class="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 shadow-xs border border-outline-variant/40 flex items-center justify-center flex-shrink-0"
        >
          <span class="material-symbols-outlined text-primary text-xl"
            >key_off</span
          >
        </div>
        <div class="space-y-1.5 text-left">
          <div class="flex items-center gap-2 flex-wrap">
            <p class="text-xs font-bold text-on-background dark:text-slate-100">
              Contraseña administrada por Google
            </p>
            <span
              class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800"
            >
              Sin Contraseña Local
            </span>
          </div>
          <p
            class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed"
          >
            Tu cuenta no utiliza una contraseña independiente en JobNet porque
            inicias sesión mediante autenticación federada con Google. No es
            necesario ni posible modificar contraseñas en JobNet para este
            usuario.
          </p>
        </div>
      </div>

      <div
        class="p-3 bg-surface-container-lowest dark:bg-slate-900 rounded-xl border border-outline-variant/40 flex items-start gap-2.5 text-xs text-on-surface-variant dark:text-slate-300"
      >
        <span class="material-symbols-outlined text-primary text-base mt-0.5"
          >info</span
        >
        <span>
          Si deseas cambiar la contraseña de tu cuenta principal o configurar
          métodos de recuperación de acceso, dirígete a la configuración de
          seguridad de tu cuenta de Google.
        </span>
      </div>

      <div class="pt-1">
        <a
          href="https://myaccount.google.com/signinoptions/password"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex items-center gap-2 px-4 py-2.5 bg-surface-container hover:bg-surface-container-high dark:bg-slate-700/60 dark:hover:bg-slate-700 border border-outline-variant/60 dark:border-slate-600 text-on-surface dark:text-slate-100 font-bold text-xs rounded-xl transition shadow-xs active:scale-95"
        >
          <span>Gestionar Contraseña en Google</span>
          <span class="material-symbols-outlined text-xs">open_in_new</span>
        </a>
      </div>
    </div>

    <!-- Regular & Linked Google Password Change Form -->
    <template v-else>
      <div
        v-if="isFederatedUser && effectiveIsLinkedAccount"
        class="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/60 text-xs text-blue-800 dark:text-blue-200 leading-relaxed"
      >
        Tu cuenta está vinculada con Google, pero conserva contraseña local en
        JobNet. Puedes actualizarla aquí en cualquier momento.
      </div>
      <p
        class="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed"
      >
        Actualiza tu contraseña periódicamente para mantener tu cuenta segura.
      </p>

      <!-- Feedback message -->
      <div
        v-if="statusMsg"
        class="p-3 rounded-xl text-xs font-semibold flex items-center gap-2"
        :class="
          statusSuccess
            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200'
            : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200'
        "
      >
        <span class="material-symbols-outlined text-sm">{{
          statusSuccess ? "check_circle" : "error"
        }}</span>
        {{ statusMsg }}
      </div>

      <form @submit.prevent="handleChangePassword" class="space-y-4">
        <div>
          <label
            for="old-password"
            class="block text-xs font-bold text-on-surface mb-1.5"
            >Contraseña Actual</label
          >
          <AppPasswordInput
            id="old-password"
            v-model="oldPassword"
            required
            input-class="w-full bg-surface-container-low dark:bg-slate-800/80 border border-outline-variant/40 dark:border-slate-700 rounded-xl px-4 py-2.5 pr-11 text-sm text-on-background dark:text-slate-100 outline-none focus:border-primary transition"
          />
        </div>

        <div>
          <label
            for="new-password"
            class="block text-xs font-bold text-on-surface mb-1.5"
            >Nueva Contraseña</label
          >
          <AppPasswordInput
            id="new-password"
            v-model="newPassword"
            required
            input-class="w-full bg-surface-container-low dark:bg-slate-800/80 border border-outline-variant/40 dark:border-slate-700 rounded-xl px-4 py-2.5 pr-11 text-sm text-on-background dark:text-slate-100 outline-none focus:border-primary transition"
          />
          <p
            class="text-[10px] text-on-surface-variant dark:text-slate-400 mt-1"
          >
            La contraseña debe tener al menos 8 caracteres, incluyendo
            mayúsculas, minúsculas y un número.
          </p>
        </div>

        <div>
          <label
            for="confirm-password"
            class="block text-xs font-bold text-on-surface mb-1.5"
            >Confirmar Nueva Contraseña</label
          >
          <AppPasswordInput
            id="confirm-password"
            v-model="confirmPassword"
            required
            input-class="w-full bg-surface-container-low dark:bg-slate-800/80 border border-outline-variant/40 dark:border-slate-700 rounded-xl px-4 py-2.5 pr-11 text-sm text-on-background dark:text-slate-100 outline-none focus:border-primary transition"
          />
        </div>

        <div class="pt-2">
          <button
            type="submit"
            :disabled="isSubmitting"
            class="px-4 py-2.5 bg-primary hover:bg-primary-container disabled:opacity-50 text-white font-bold text-xs rounded-xl transition shadow-soft flex items-center gap-2 active:scale-95"
          >
            <span
              v-if="isSubmitting"
              class="w-5 h-5 border-2 border-current/20 border-t-current rounded-full animate-spin"
              aria-hidden="true"
            ></span>
            <span v-else class="material-symbols-outlined text-sm"
              >lock_reset</span
            >
            {{ isSubmitting ? "Actualizando..." : "Actualizar Contraseña" }}
          </button>
        </div>
      </form>
    </template>
  </div>
</template>

<script setup lang="ts">
import { extractApiErrorMessage } from "~/utils/apiError";
import { computed, onMounted, ref } from "vue";
import AppPasswordInput from "~/components/common/AppPasswordInput.vue";
const props = withDefaults(
  defineProps<{
    isFederated?: boolean;
    isLinkedAccount?: boolean;
  }>(),
  {
    isFederated: undefined,
    isLinkedAccount: undefined,
  },
);

const { data: sessionData } = useAuth();
const resolvedLinkedAccount = ref<boolean | null>(null);

const isFederatedUser = computed(() => {
  if (props.isFederated !== undefined) return props.isFederated;
  const user = sessionData?.value?.user;
  if (!user) return false;
  return Boolean(
    user.isFederated ||
    user.provider === "cognito" ||
    (typeof user.id === "string" &&
      user.id.toLowerCase().startsWith("google_")),
  );
});

const effectiveIsLinkedAccount = computed(() => {
  if (props.isLinkedAccount !== undefined) return props.isLinkedAccount;
  if (resolvedLinkedAccount.value !== null) return resolvedLinkedAccount.value;
  const user = sessionData?.value?.user;
  return Boolean(user?.isLinkedAccount);
});

const isStrictlyGoogleUser = computed(
  () => isFederatedUser.value && !effectiveIsLinkedAccount.value,
);

onMounted(async () => {
  if (props.isLinkedAccount === undefined && isFederatedUser.value) {
    try {
      const reqs = await $fetch<{
        requiresPassword?: boolean;
        isLinkedAccount?: boolean;
      }>("/api/account/delete-requirements");
      if (reqs && typeof reqs.isLinkedAccount === "boolean") {
        resolvedLinkedAccount.value = reqs.isLinkedAccount;
      }
    } catch {
      // Fall back to session flags when requirements check is unavailable
    }
  }
});

const oldPassword = ref("");
const newPassword = ref("");
const confirmPassword = ref("");
const isSubmitting = ref(false);
const statusMsg = ref("");
const statusSuccess = ref(true);

const handleChangePassword = async () => {
  if (isSubmitting.value) return;
  if (newPassword.value !== confirmPassword.value) {
    statusSuccess.value = false;
    statusMsg.value = "Las contraseñas nuevas no coinciden.";
    return;
  }

  isSubmitting.value = true;
  statusMsg.value = "";

  const s = sessionData?.value as Record<string, unknown> | null;
  const accessToken = s?.accessToken || s?.idToken;

  try {
    const res = (await $fetch("/api/change-password", {
      method: "POST",
      body: {
        oldPassword: oldPassword.value,
        newPassword: newPassword.value,
        accessToken,
      },
    })) as { success?: boolean; message?: string; error?: string } | null;

    if (res && res.success) {
      statusSuccess.value = true;
      statusMsg.value = "¡Contraseña actualizada exitosamente!";
      oldPassword.value = "";
      newPassword.value = "";
      confirmPassword.value = "";
    } else {
      statusSuccess.value = false;
      statusMsg.value =
        res?.message ||
        res?.error ||
        "No se pudo actualizar la contraseña. Verifica tu contraseña actual.";
    }
  } catch (error) {
    statusSuccess.value = false;
    statusMsg.value = extractApiErrorMessage(
      error,
      "Error al actualizar contraseña.",
    );
  } finally {
    isSubmitting.value = false;
  }
};
</script>
