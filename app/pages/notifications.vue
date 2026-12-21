<template>
  <div
    class="max-w-xl mx-auto px-4 py-8 w-full bg-background dark:bg-slate-950 dark:text-slate-100 min-h-screen transition-colors duration-200"
  >
    <!-- Header -->
    <div class="mb-6">
      <div
        class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
      >
        <div>
          <h1 class="text-2xl font-bold text-on-background">Notificaciones</h1>
          <p class="text-xs text-on-surface-variant dark:text-slate-300">
            Mantente al tanto de tus ofertas, comentarios y comunidad.
          </p>
        </div>
        <div
          v-if="notifications.length > 0 && !loading"
          class="flex flex-wrap items-center gap-3 flex-shrink-0"
        >
          <AppActionButton
            type="button"
            :loading="isMarkingAll"
            label="Marcar todas como leídas"
            loading-text="Marcando..."
            spinner-size="xs"
            @click="markAllAsRead"
            class="text-xs text-primary font-bold hover:underline cursor-pointer"
          />
          <AppActionButton
            type="button"
            :loading="isDeletingAll"
            label="Eliminar todas"
            loading-text="Eliminando..."
            spinner-size="xs"
            icon="delete_sweep"
            @click="requestDeleteAll"
            class="text-xs text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
          />
        </div>
      </div>

      <!-- Web Push Notification Banner -->
      <div
        v-if="isPushSupported"
        class="mt-4 p-4 rounded-2xl border transition-all duration-200"
        :class="[
          isPushSubscribed
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-950 dark:text-emerald-200'
            : pushPermission === 'denied'
              ? 'bg-amber-500/10 border-amber-500/20 text-amber-950 dark:text-amber-200'
              : 'bg-primary/5 border-primary/20 text-on-surface',
        ]"
      >
        <div class="flex items-start gap-3">
          <span
            class="material-symbols-outlined text-2xl flex-shrink-0"
            :class="[
              isPushSubscribed
                ? 'text-emerald-600 dark:text-emerald-400'
                : pushPermission === 'denied'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-primary',
            ]"
          >
            {{
              isPushSubscribed
                ? "notifications_active"
                : pushPermission === "denied"
                  ? "notifications_off"
                  : "add_alert"
            }}
          </span>

          <div class="flex-grow min-w-0">
            <h3 class="text-xs font-bold leading-tight">
              {{
                isPushSubscribed
                  ? "Notificaciones Push activadas"
                  : pushPermission === "denied"
                    ? "Notificaciones bloqueadas en el navegador"
                    : "Activa las notificaciones en tu navegador"
              }}
            </h3>
            <p class="text-[11px] opacity-80 mt-0.5 leading-normal">
              {{
                isPushSubscribed
                  ? "Recibirás alertas en segundo plano cuando recibas mensajes o cambios en tus vacantes."
                  : pushPermission === "denied"
                    ? "Has bloqueado los permisos de notificación. Para recibirlas, permite las notificaciones en los ajustes de tu navegador."
                    : "Entérate al instante de nuevas respuestas, mensajes y postulaciones incluso con la pestaña cerrada."
              }}
            </p>
          </div>

          <div class="flex-shrink-0 self-center">
            <button
              v-if="!isPushSubscribed && pushPermission !== 'denied'"
              @click="subscribePush(userId ?? undefined)"
              :disabled="loadingPush"
              class="px-3 py-1.5 bg-primary text-white text-xs font-semibold rounded-xl hover:bg-primary/90 transition shadow-sm disabled:opacity-50 flex items-center gap-1.5"
            >
              <span
                v-if="loadingPush"
                class="material-symbols-outlined text-sm animate-spin"
                >progress_activity</span
              >
              <span>Activar</span>
            </button>

            <button
              v-else-if="isPushSubscribed"
              type="button"
              @click="unsubscribePush(userId ?? undefined)"
              :disabled="loadingPush"
              class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant hover:text-rose-600 dark:hover:text-rose-400 transition disabled:opacity-50"
            >
              <span
                v-if="loadingPush"
                class="w-3 h-3 border-2 border-current/25 border-t-current rounded-full animate-spin"
                aria-hidden="true"
              ></span>
              <span>{{ loadingPush ? "Desactivando..." : "Desactivar" }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Filter Dropdown & Counter -->
      <div
        v-if="!loading && notifications.length > 0"
        class="mt-4 flex items-center justify-between gap-3"
      >
        <div class="w-48">
          <AppSelect
            v-model="filterState"
            :options="filterOptions"
            placeholder="Filtrar por..."
          />
        </div>
        <span
          class="text-xs font-semibold text-on-surface-variant dark:text-slate-400"
        >
          {{ filteredNotifications.length }}
          {{
            filteredNotifications.length === 1
              ? "notificación"
              : "notificaciones"
          }}
        </span>
      </div>
    </div>

    <!-- Skeletons loading state -->
    <div v-if="loading" class="space-y-4 animate-pulse">
      <div
        v-for="i in 4"
        :key="i"
        class="p-4 bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 rounded-2xl flex gap-3 h-20 items-center"
      >
        <div class="w-10 h-10 rounded-full bg-outline/20"></div>
        <div class="flex-grow space-y-2">
          <div class="h-3.5 w-2/3 bg-outline/20 rounded"></div>
          <div class="h-2.5 w-1/3 bg-outline/10 rounded"></div>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="filteredNotifications.length === 0"
      class="flex flex-col items-center justify-center py-16 text-center bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border border-outline-variant/60 rounded-2xl shadow-sm px-6"
    >
      <div
        class="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-3"
      >
        <span class="material-symbols-outlined text-[28px]">
          {{
            filterState === "unread" ? "mark_email_read" : "notifications_off"
          }}
        </span>
      </div>
      <h2 class="text-sm font-bold text-on-background mb-1">
        {{
          filterState === "unread"
            ? "Sin notificaciones no leídas"
            : filterState === "read"
              ? "Sin notificaciones leídas"
              : "Sin notificaciones"
        }}
      </h2>
      <p class="text-xs text-on-surface-variant dark:text-slate-300 max-w-xs">
        {{
          filterState === "unread"
            ? "¡Estás al día! No tienes notificaciones pendientes por leer."
            : "No tienes notificaciones en esta categoría."
        }}
      </p>
    </div>

    <!-- List of Notifications -->
    <div v-else class="space-y-3">
      <div
        v-for="notif in filteredNotifications"
        :key="notif.id"
        @click="handleNotificationClick(notif)"
        :class="[
          'p-4 rounded-2xl border transition duration-200 flex gap-3 items-start',
          resolveNotificationTarget(notif)
            ? 'cursor-pointer hover:border-primary/40 hover:shadow-sm'
            : '',
          !notif.read
            ? 'bg-primary/5 border-primary/20 shadow-sm'
            : 'bg-surface-container-lowest dark:bg-slate-900 dark:border-slate-800 border-outline-variant/40',
        ]"
      >
        <!-- Icon / Avatar -->
        <div
          class="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
          :class="getIconBgClass(notif.type)"
        >
          <span
            class="material-symbols-outlined text-lg"
            :class="getIconTextClass(notif.type)"
          >
            {{ getIconName(notif.type) }}
          </span>
        </div>

        <!-- Content -->
        <div class="flex-grow min-w-0 text-left">
          <div class="flex items-start justify-between gap-2">
            <h4 class="text-xs font-bold text-on-background">
              {{ notif.title }}
            </h4>
            <span
              class="text-[9px] text-on-surface-variant dark:text-slate-300 font-mono flex-shrink-0"
              >{{ formatTime(notif.createdAt) }}</span
            >
          </div>
          <p
            class="text-xs text-on-surface-variant dark:text-slate-300 mt-0.5 leading-relaxed"
          >
            {{ notif.message }}
          </p>
          <div class="mt-2.5 flex flex-wrap items-center gap-3">
            <AppActionButton
              v-if="notif.type === 'SUSPENSION_NOTICE'"
              type="button"
              :loading="isAppealActionPending(notif.id)"
              icon="forum"
              label="Apelar Decisión"
              loading-text="Abriendo..."
              spinner-size="xs"
              @click.stop="joinAppealAction(notif)"
              class="bg-amber-600 hover:bg-amber-500 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-sm cursor-pointer"
            />
            <button
              v-else-if="resolveNotificationTarget(notif)"
              type="button"
              @click.stop="handleNotificationClick(notif)"
              class="bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-primary border border-indigo-200 dark:border-primary/20 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <span class="material-symbols-outlined text-sm">{{
                getActionIcon(notif)
              }}</span>
              {{ getActionLabel(notif) }}
            </button>
            <button
              v-if="!notif.read"
              @click.stop="markAsRead(notif.id)"
              :disabled="isMarkingRead(notif.id)"
              class="inline-flex items-center gap-1.5 text-[10px] text-primary font-extrabold hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span
                v-if="isMarkingRead(notif.id)"
                class="w-3 h-3 border-2 border-current/25 border-t-current rounded-full animate-spin"
                aria-hidden="true"
              ></span>
              <span>{{
                isMarkingRead(notif.id) ? "Marcando..." : "Marcar como leída"
              }}</span>
            </button>
            <button
              type="button"
              :disabled="isDeletingNotification(notif.id)"
              @click.stop="deleteNotification(notif.id)"
              class="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition disabled:opacity-50 cursor-pointer"
              title="Eliminar notificación"
            >
              <span
                v-if="isDeletingNotification(notif.id)"
                class="w-3 h-3 border-2 border-current/25 border-t-current rounded-full animate-spin"
              ></span>
              <span v-else class="material-symbols-outlined text-[16px]"
                >delete</span
              >
              <span>Eliminar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <AppAppealModal
    :is-open="isAppealModalOpen"
    :company-id="selectedCompanyId"
    :reason="selectedReason"
    @close="isAppealModalOpen = false"
  />

  <AppConfirmModal
    v-model="confirmOpen"
    :title="confirmTitle"
    :message="confirmMessage"
    :confirm-text="confirmText"
    :cancel-text="cancelText"
    :variant="confirmVariant"
    :is-loading="isConfirming"
    @confirm="handleConfirm"
    @cancel="closeConfirm"
  />
</template>

<script setup lang="ts">
import { apiFetch, getAuthHeaders } from "~/composables/useApiClient";
import { useActionLoading } from "~/composables/useActionLoading";

useSeoMeta({
  title: "Notificaciones - JobNet",
  description:
    "Bandeja de notificaciones persistentes y alertas de actividad en la plataforma JobNet",
});

interface NotificationItem {
  id: string;
  type:
    | "like"
    | "comment"
    | "application"
    | "APPLICATION_UPDATE"
    | "high_demand"
    | "expiration_reminder"
    | "cv_interaction"
    | "TERMS_UPDATE"
    | "NEW_INCIDENT_REPORT"
    | "NEW_SUPPORT_TICKET"
    | "SUPPORT_TICKET_USER_MESSAGE"
    | "SUPPORT_TICKET_REPLY"
    | "SUPPORT_TICKET_RESOLVED"
    | "NEW_VERIFICATION_REQUEST"
    | "NEW_APPEAL"
    | "NEW_SKILL_SUGGESTION"
    | "admin_custom_broadcast"
    | "system"
    | "SUSPENSION_NOTICE"
    | "SUSPENSION_CANCELLED"
    | "SUSPENSION_CANCELED"
    | "SUSPENSION_CONFIRMED"
    | "AUDIT_CHANNEL_SUPERVISED"
    | "AUDIT_RESOLVED"
    | "FORMAL_WARNING"
    | "INCIDENT_REPORTED"
    | "INCIDENT_UNDER_REVIEW"
    | string;
  title: string;
  message: string;
  url?: string | null;
  postId?: string | null;
  jobId?: string | null;
  incidentId?: string | null;
  ticketId?: string | null;
  candidateId?: string | null;
  vacancyTitle?: string | null;
  createdAt: string;
  read: boolean;
  actionRequired?: boolean;
  actionType?: string;
  companyId?: string;
  reason?: string | null;
  gracePeriodEnd?: string | null;
}

const loading = ref(true);
const isMarkingAll = ref(false);
const isDeletingAll = ref(false);
const { isPending: isAppealActionPending, runWithLoading: runAppealAction } =
  useActionLoading();
const { isPending: isDeletePending, runWithLoading: runDeleteAction } =
  useActionLoading();
const isDeletingNotification = (id: string) =>
  isDeletePending(`delete-notif-${id}`);
const { isPending: isReadPending, runWithLoading: runReadAction } =
  useActionLoading();
const isMarkingRead = (id: string) => isReadPending(`read-notif-${id}`);
const {
  isOpen: confirmOpen,
  isConfirming,
  title: confirmTitle,
  message: confirmMessage,
  confirmText,
  cancelText,
  variant: confirmVariant,
  openConfirm,
  closeConfirm,
  handleConfirm,
} = useConfirmDialog();
const { showError, showSuccess } = useAppFeedback();
const notifications = ref<NotificationItem[]>([]);
const filterState = ref<"all" | "unread" | "read">("all");

const filterOptions = [
  { label: "Todas", value: "all", icon: "notifications" },
  { label: "No leídas", value: "unread", icon: "mark_email_unread" },
  { label: "Leídas", value: "read", icon: "drafts" },
];

const filteredNotifications = computed(() => {
  if (filterState.value === "unread") {
    return notifications.value.filter((n) => !n.read);
  }
  if (filterState.value === "read") {
    return notifications.value.filter((n) => n.read);
  }
  return notifications.value;
});
const config = useRuntimeConfig();
const { data: authSession } = useAuth();
const router = useRouter();

const userId = computed(() => authSession.value?.user?.id || null);

const {
  isSupported: isPushSupported,
  permission: pushPermission,
  isSubscribed: isPushSubscribed,
  loading: loadingPush,
  subscribe: subscribePush,
  unsubscribe: unsubscribePush,
} = useWebPush();

const getIconName = (type: NotificationItem["type"]) => {
  switch (type) {
    case "like":
      return "favorite";
    case "comment":
    case "SUPPORT_TICKET_REPLY":
    case "SUPPORT_TICKET_USER_MESSAGE":
      return "forum";
    case "application":
    case "APPLICATION_UPDATE":
    case "high_demand":
    case "expiration_reminder":
      return "work";
    case "cv_interaction":
      return "description";
    case "TERMS_UPDATE":
    case "NEW_APPEAL":
    case "AUDIT_RESOLVED":
      return "gavel";
    case "NEW_SUPPORT_TICKET":
      return "support_agent";
    case "SUPPORT_TICKET_RESOLVED":
    case "SUSPENSION_CANCELLED":
    case "SUSPENSION_CANCELED":
      return "task_alt";
    case "NEW_VERIFICATION_REQUEST":
      return "verified_user";
    case "NEW_SKILL_SUGGESTION":
      return "psychology";
    case "SUSPENSION_NOTICE":
    case "FORMAL_WARNING":
      return "warning";
    case "SUSPENSION_CONFIRMED":
      return "block";
    case "AUDIT_CHANNEL_SUPERVISED":
    case "INCIDENT_UNDER_REVIEW":
      return "policy";
    case "INCIDENT_REPORTED":
    case "NEW_INCIDENT_REPORT":
      return "flag";
    default:
      return "info";
  }
};

const normalizeAppRoute = (rawUrl?: string | null): string | null => {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://dsty3j5u0b31g.cloudfront.net";
    const parsed = new URL(trimmed, origin);
    if (
      parsed.origin === origin ||
      parsed.hostname === "dsty3j5u0b31g.cloudfront.net"
    ) {
      const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
      if (path === "/notifications") return null;
      return path;
    }
    return parsed.href;
  } catch {
    if (trimmed === "/notifications") return null;
    return trimmed;
  }
};

const resolveNotificationTarget = (notif: NotificationItem): string | null => {
  if (notif.type === "SUSPENSION_NOTICE") {
    return null;
  }

  const normalized = normalizeAppRoute(notif.url);
  if (normalized) {
    if (normalized === "/feed" && notif.postId) {
      return `/posts/${notif.postId}`;
    }
    return normalized;
  }

  switch (notif.type) {
    case "like":
      return notif.postId ? `/posts/${notif.postId}` : "/";
    case "comment":
      if (notif.postId) return `/posts/${notif.postId}`;
      if (notif.jobId) return `/jobs/${notif.jobId}`;
      return "/messages";
    case "application":
      if (
        notif.candidateId ||
        notif.title?.toLowerCase().includes("recibida")
      ) {
        return notif.jobId ? `/applicants?jobId=${notif.jobId}` : "/applicants";
      }
      return "/candidate/my-applications";
    case "high_demand":
      return notif.jobId ? `/applicants?jobId=${notif.jobId}` : "/applicants";
    case "APPLICATION_UPDATE":
      return "/candidate/my-applications";
    case "expiration_reminder":
      return "/my-vacancies";
    case "cv_interaction":
      return notif.vacancyTitle && notif.vacancyTitle !== "Vacante seleccionada"
        ? "/candidate/my-applications"
        : "/profile";
    case "TERMS_UPDATE":
      return "/terms";
    case "NEW_INCIDENT_REPORT":
      return "/mod/incidents";
    case "NEW_SUPPORT_TICKET":
    case "SUPPORT_TICKET_USER_MESSAGE":
      return "/mod/support";
    case "NEW_VERIFICATION_REQUEST":
      return "/mod/verifications";
    case "NEW_APPEAL":
      return "/mod/appeals";
    case "NEW_SKILL_SUGGESTION":
      return "/mod/skills";
    case "SUPPORT_TICKET_REPLY":
    case "SUPPORT_TICKET_RESOLVED":
      return "/support";
    case "AUDIT_CHANNEL_SUPERVISED":
    case "AUDIT_RESOLVED":
    case "FORMAL_WARNING":
    case "INCIDENT_REPORTED":
    case "INCIDENT_UNDER_REVIEW":
      return "/messages";
    case "system":
      if (
        notif.title?.includes("Verificada") ||
        notif.title?.includes("Verificación")
      ) {
        return "/company/verification";
      }
      return null;
    default:
      return null;
  }
};

const getActionLabel = (notif: NotificationItem): string => {
  const target = resolveNotificationTarget(notif) || "";
  if (target.startsWith("/posts/")) return "Ver Publicación";
  if (target.startsWith("/jobs/")) return "Ver Vacante";
  if (target.startsWith("/applicants")) return "Ver Postulantes";
  if (target.startsWith("/candidate/my-applications"))
    return "Ver Mis Postulaciones";
  if (target.startsWith("/my-vacancies")) return "Ir a Mis Vacantes";
  if (target.startsWith("/messages")) return "Ver Conversación";
  if (target.startsWith("/mod/incidents")) return "Revisar Incidencias";
  if (target.startsWith("/mod/support")) return "Atender Soporte";
  if (target.startsWith("/mod/verifications")) return "Revisar Verificaciones";
  if (target.startsWith("/mod/appeals")) return "Revisar Apelaciones";
  if (target.startsWith("/mod/skills")) return "Revisar Catálogo";
  if (target.startsWith("/support")) return "Ir a Soporte";
  if (target.startsWith("/company/verification")) return "Ver Verificación";
  if (target.startsWith("/terms")) return "Ver Términos";
  if (target.startsWith("/profile")) return "Ver Mi Perfil";
  return "Abrir";
};

const getActionIcon = (notif: NotificationItem): string => {
  const target = resolveNotificationTarget(notif) || "";
  if (target.startsWith("/messages")) return "chat";
  if (target.startsWith("/posts/")) return "article";
  if (target.startsWith("/jobs/") || target.startsWith("/my-vacancies"))
    return "work";
  if (target.startsWith("/applicants")) return "groups";
  if (target.startsWith("/mod/")) return "admin_panel_settings";
  if (target.startsWith("/support")) return "support_agent";
  return "open_in_new";
};

const handleNotificationClick = async (notif: NotificationItem) => {
  const target = resolveNotificationTarget(notif);
  if (!target) return;
  if (!notif.read) {
    void markAsRead(notif.id);
  }
  if (/^https?:\/\//i.test(target)) {
    window.open(target, "_blank", "noopener,noreferrer");
  } else {
    await router.push(target);
  }
};

const getIconBgClass = (type: NotificationItem["type"]) => {
  switch (type) {
    case "like":
      return "bg-rose-50 border border-rose-100 dark:bg-rose-950/40 dark:border-rose-900";
    case "comment":
      return "bg-emerald-50 border border-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-900";
    case "application":
      return "bg-tertiary/10 border border-tertiary/10 dark:bg-blue-950/40 dark:border-blue-900";
    case "SUSPENSION_NOTICE":
    case "FORMAL_WARNING":
      return "bg-amber-50 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-800";
    case "SUSPENSION_CANCELLED":
      return "bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800";
    case "SUSPENSION_CONFIRMED":
      return "bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-800";
    case "AUDIT_CHANNEL_SUPERVISED":
    case "INCIDENT_UNDER_REVIEW":
      return "bg-indigo-50 border border-indigo-200 dark:bg-indigo-950/40 dark:border-primary/20";
    case "INCIDENT_REPORTED":
      return "bg-amber-50 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-800";
    case "AUDIT_RESOLVED":
      return "bg-purple-50 border border-purple-200 dark:bg-purple-950/40 dark:border-purple-800";
    default:
      return "bg-slate-50 border border-slate-100 dark:bg-slate-900 dark:border-slate-800";
  }
};

const getIconTextClass = (type: NotificationItem["type"]) => {
  switch (type) {
    case "like":
      return "text-rose-600 dark:text-rose-400";
    case "comment":
      return "text-emerald-600 dark:text-emerald-400";
    case "application":
      return "text-tertiary dark:text-inverse-primary";
    case "SUSPENSION_NOTICE":
    case "FORMAL_WARNING":
      return "text-amber-600 dark:text-amber-400";
    case "SUSPENSION_CANCELLED":
      return "text-emerald-600 dark:text-emerald-400";
    case "SUSPENSION_CONFIRMED":
      return "text-rose-600 dark:text-rose-400";
    case "AUDIT_CHANNEL_SUPERVISED":
    case "INCIDENT_UNDER_REVIEW":
      return "text-indigo-600 dark:text-primary";
    case "INCIDENT_REPORTED":
      return "text-amber-600 dark:text-amber-400";
    case "AUDIT_RESOLVED":
      return "text-purple-600 dark:text-purple-400";
    default:
      return "text-slate-600 dark:text-slate-400";
  }
};

const formatTime = (isoDate: string) => {
  if (!isoDate) return "";
  const now = new Date();
  const date = new Date(isoDate);
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Ahora";
  if (diffMin < 60) return `Hace ${diffMin}m`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `Hace ${diffHrs}h`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) return `Hace ${diffDays}d`;
  return date.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
};

const loadNotifications = async () => {
  if (!userId.value) {
    loading.value = false;
    return;
  }

  try {
    const res = await apiFetch<NotificationItem[]>(
      `/profile/${userId.value}/notifications`,
    );
    notifications.value = Array.isArray(res) ? res : [];
  } catch (e) {
    console.error("Error loading notifications:", e);
    notifications.value = [];
  } finally {
    loading.value = false;
  }
};

const markAsRead = async (id: string) => {
  if (isMarkingRead(id)) return;
  const notif = notifications.value.find((n) => n.id === id);
  if (!notif || notif.read) return;

  await runReadAction(`read-notif-${id}`, async () => {
    const previousRead = notif.read;
    notif.read = true;
    try {
      if (userId.value) {
        await apiFetch(`/profile/${userId.value}/notifications/${id}/read`, {
          method: "POST",
        });
      }
    } catch (e) {
      console.error("Error marking notification as read:", e);
      notif.read = previousRead;
      showError(
        "Error al marcar notificación",
        extractApiErrorMessage(
          e,
          "No se pudo marcar la notificación como leída.",
        ),
      );
    }
  });
};

const markAllAsRead = async () => {
  if (isMarkingAll.value) return;
  isMarkingAll.value = true;
  notifications.value.forEach((n) => {
    n.read = true;
  });

  try {
    if (userId.value) {
      await apiFetch(`/profile/${userId.value}/notifications/read-all`, {
        method: "POST",
      });
    }
  } catch (e) {
    console.error("Error marking all notifications as read:", e);
  } finally {
    isMarkingAll.value = false;
  }
};

const deleteNotification = async (id: string) => {
  await runDeleteAction(`delete-notif-${id}`, async () => {
    const previous = [...notifications.value];
    notifications.value = notifications.value.filter((n) => n.id !== id);

    if (userId.value) {
      try {
        await apiFetch(`/profile/${userId.value}/notifications/${id}`, {
          method: "DELETE",
        });
      } catch (e) {
        console.error("Error deleting notification:", e);
        notifications.value = previous;
        showError("Error", "No se pudo eliminar la notificación.");
      }
    }
  });
};

const requestDeleteAll = () => {
  if (notifications.value.length === 0 || isDeletingAll.value) return;
  openConfirm({
    title: "Eliminar todas las notificaciones",
    message:
      "¿Estás seguro de que deseas eliminar permanentemente todas tus notificaciones de la bandeja?",
    confirmText: "Sí, eliminar todas",
    cancelText: "Cancelar",
    variant: "danger",
    onConfirm: async () => {
      isDeletingAll.value = true;
      const previous = [...notifications.value];
      notifications.value = [];

      try {
        if (userId.value) {
          await apiFetch(`/profile/${userId.value}/notifications`, {
            method: "DELETE",
          });
        }
        showSuccess(
          "Bandeja limpia",
          "Se eliminaron todas tus notificaciones.",
          2500,
        );
      } catch (e) {
        console.error("Error deleting all notifications:", e);
        notifications.value = previous;
        showError("Error", "No se pudieron eliminar las notificaciones.");
      } finally {
        isDeletingAll.value = false;
      }
    },
  });
};

const isAppealModalOpen = ref(false);
const selectedCompanyId = ref("");
const selectedReason = ref("");

const joinAppealAction = async (notif: NotificationItem) => {
  const companyId = notif.companyId || userId.value;
  if (!companyId) return;

  await runAppealAction(notif.id, async () => {
    selectedCompanyId.value = companyId;
    selectedReason.value = notif.reason || notif.message || "";

    try {
      await $fetch(
        `${config.public.apiUrl}/moderator/organizations/${companyId}/join-appeal`,
        { method: "POST", headers: getAuthHeaders() },
      ).catch(() => {});
    } catch (e) {
      console.error("Error joining appeal:", e);
    }

    isAppealModalOpen.value = true;
  });
};

onMounted(() => {
  loadNotifications();
});
</script>
