import { useRoute, useRuntimeConfig, useAuth } from "#imports";
import { useAppFeedback } from "~/composables/useAppFeedback";
import { useS3Upload } from "~/composables/useS3Upload";
import { useActionLoading } from "~/composables/useActionLoading";
import { getAuthHeaders } from "~/composables/useApiClient";
import { WebSocketClient, type WebSocketStatus } from "~/utils/wsClient";
import type { ChatConversation, ChatMessage } from "~/types";
import { extractApiErrorMessage } from "~/utils/apiError";

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export interface StagedFile {
  file: File;
  previewUrl: string;
  name: string;
  sizeFormatted: string;
  isImage: boolean;
  isPdf: boolean;
}

export interface FilePreviewModalState {
  isOpen: boolean;
  type: "image" | "pdf";
  url: string;
  name: string;
  isLoading: boolean;
}

export function getMessageDateKey(isoString?: string): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatChatDayLabel(
  isoString?: string,
  now: Date = new Date(),
): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "";

  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round(
    (today.getTime() - msgDay.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return "Hoy";
  if (diffDays === 1) return "Ayer";

  const options: Intl.DateTimeFormatOptions =
    d.getFullYear() === now.getFullYear()
      ? { day: "numeric", month: "short" }
      : { day: "numeric", month: "short", year: "numeric" };

  return d.toLocaleDateString("es-MX", options);
}

export function formatFullDateTime(isoString?: string): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const useMessages = () => {
  const { showError, showInfo } = useAppFeedback();
  const route = useRoute();
  const config = useRuntimeConfig();
  const { data: session, status } = useAuth();
  const { uploadFile, getSecureViewUrl } = useS3Upload();

  const fileInput = ref<HTMLInputElement | null>(null);
  const isUploading = ref(false);
  const isSending = ref(false);
  const stagedFile = ref<StagedFile | null>(null);

  // In-app modal viewer state for images and PDFs
  const previewModal = ref<FilePreviewModalState>({
    isOpen: false,
    type: "image",
    url: "",
    name: "",
    isLoading: false,
  });

  const userId = computed(() => session.value?.user?.id || "");
  const userRole = computed(() => session.value?.user?.tipoUsuario || "");

  const isCompanyRole = computed(() => {
    const role = (userRole.value || "").toUpperCase();
    return (
      role === "ORGANIZACION" ||
      role === "ADMIN" ||
      role === "MODERATOR" ||
      role === "MODERADOR"
    );
  });

  const searchQuery = ref("");
  const activeChat = ref<ChatConversation | null>(null);
  const newMessage = ref("");
  const chats = ref<ChatConversation[]>([]);
  const messages = ref<ChatMessage[]>([]);

  const isLoadingChats = ref(true);
  const isLoadingMessages = ref(false);
  const {
    isPending: isDownloadPending,
    runWithLoading: runDownloadWithLoading,
  } = useActionLoading();
  const isDownloadingAttachment = (url?: string | null) =>
    Boolean(url && isDownloadPending(`download-${url}`));

  const messageContainer = ref<HTMLElement | null>(null);

  // WebSocket Client with exponential backoff
  const wsStatus = ref<WebSocketStatus>("disconnected");
  let wsClient: WebSocketClient | null = null;
  let activeAbortController: AbortController | null = null;

  const filteredChats = computed(() => {
    if (!searchQuery.value.trim()) return chats.value;
    const q = searchQuery.value.toLowerCase();
    return chats.value.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.jobTitle.toLowerCase().includes(q),
    );
  });

  const scrollToBottom = async () => {
    await nextTick();
    if (messageContainer.value) {
      messageContainer.value.scrollTop = messageContainer.value.scrollHeight;
    }
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return "";
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  };

  const formatChatListTime = (isoString?: string, now: Date = new Date()) => {
    if (!isoString) return "";
    const msgKey = getMessageDateKey(isoString);
    if (!msgKey) return "";
    const todayKey = getMessageDateKey(now.toISOString());
    if (msgKey === todayKey) {
      return formatTime(isoString);
    }
    return formatChatDayLabel(isoString, now);
  };

  // Select and load chat messages with AbortController to prevent race conditions
  const selectChat = async (chat: ChatConversation) => {
    // 1. Cancel previous in-flight chat request
    if (activeAbortController) {
      activeAbortController.abort();
    }
    activeAbortController = new AbortController();
    const currentSignal = activeAbortController.signal;

    activeChat.value = chat;
    isLoadingMessages.value = true;
    messages.value = [];

    try {
      const token = session.value?.idToken || session.value?.accessToken || "";
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const data = await $fetch<Record<string, unknown>[]>(
        `${config.public.apiUrl}/chats/${chat.jobId}/${chat.candidateId}/messages`,
        {
          headers,
          signal: currentSignal,
        },
      ).catch((err) => {
        if (err?.name === "AbortError") return null;
        console.error("Error loading chat messages:", err);
        return [];
      });

      // If user switched to another chat while fetching, ignore stale result
      if (currentSignal.aborted || activeChat.value?.id !== chat.id) {
        return;
      }

      messages.value = Array.isArray(data)
        ? (data as unknown as ChatMessage[])
        : [];

      // Update last message in sidebar
      if (messages.value.length > 0) {
        const last = messages.value[messages.value.length - 1];
        if (last) {
          chat.lastMessage =
            last.text || last.attachmentName || "Archivo adjunto";
          chat.time = formatChatListTime(last.createdAt);
        }
      }

      await scrollToBottom();
    } catch (e) {
      const errorName =
        typeof e === "object" && e !== null
          ? (e as { name?: unknown }).name
          : undefined;
      if (errorName !== "AbortError") {
        console.error("Error loading chat messages:", e);
        messages.value = [];
      }
    } finally {
      if (activeChat.value?.id === chat.id) {
        isLoadingMessages.value = false;
      }
    }
  };

  // Helper to dynamically add conversation if new message arrives for unknown chat
  const fetchNewChatDetails = async (
    jobId: string,
    candidateId: string,
    lastMsg: string,
    timeIso: string,
  ) => {
    const targetId = `${jobId}#${candidateId}`;
    if (chats.value.some((c) => c.id === targetId)) return;

    try {
      const [jobDetail, profile] = await Promise.all([
        $fetch<Record<string, unknown>>(
          `${config.public.apiUrl}/jobs/${jobId}`,
        ).catch((): Record<string, unknown> => ({})),
        $fetch<Record<string, unknown>>(
          `${config.public.apiUrl}/profile/${candidateId}`,
        ).catch((): Record<string, unknown> => ({})),
      ]);

      const isCand = !isCompanyRole.value;
      const conversationName = isCand
        ? asString(jobDetail?.company) ||
          asString(jobDetail?.nombreEmpresa) ||
          "Organización"
        : asString(profile?.nombre) ||
          asString(profile?.name) ||
          `Candidato (${candidateId.substring(0, 8)})`;

      const newConv: ChatConversation = {
        id: targetId,
        jobId,
        candidateId,
        companyId:
          asString(jobDetail?.empresaUuid) ||
          asString(jobDetail?.companyId) ||
          "",
        name: conversationName,
        jobTitle:
          asString(jobDetail?.title) ||
          asString(jobDetail?.titulo) ||
          "Vacante",
        status: "En Contacto",
        lastMessage: lastMsg,
        time: formatChatListTime(timeIso),
      };

      chats.value.unshift(newConv);
    } catch (err) {
      console.warn(
        "Could not dynamically resolve new conversation metadata:",
        err,
      );
    }
  };

  // Fetch active chats for authenticated user strictly scoped to their own jobs/applications
  const fetchConversations = async () => {
    if (status.value !== "authenticated" || !userId.value) return;
    isLoadingChats.value = true;

    try {
      const headers = getAuthHeaders();

      const list: ChatConversation[] = [];
      const allJobs = await $fetch<Record<string, unknown>[]>(
        `${config.public.apiUrl}/jobs`,
        {
          headers,
        },
      ).catch(() => []);

      const role = (userRole.value || "").toUpperCase();

      if (role === "CANDIDATO" || role === "CANDIDATE") {
        const apps = await $fetch<Record<string, unknown>[]>(
          `${config.public.apiUrl}/applications?candidateId=${userId.value}`,
          { headers },
        ).catch(() => []);

        for (const app of apps) {
          const appJobId = asString(app.jobId);
          const appStatus = asString(app.status);
          const appliedAt = asString(app.appliedAt);
          const job = allJobs.find((j) => asString(j.id) === appJobId);
          const statusMap: Record<string, string> = {
            PENDIENTE: "Pendiente",
            EN_CONTACTO: "En Contacto",
            SELECCIONADO: "Seleccionado",
            CONTRATADO: "Contratado",
            RECHAZADO: "Rechazado",
          };
          list.push({
            id: `${appJobId}#${userId.value}`,
            jobId: appJobId,
            candidateId: userId.value,
            companyId:
              asString(job?.empresaUuid) || asString(job?.companyId) || "",
            name:
              asString(job?.company) ||
              asString(job?.nombreEmpresa) ||
              "Organización",
            jobTitle:
              asString(job?.title) || asString(job?.titulo) || "Vacante",
            status: statusMap[appStatus] || appStatus || "Pendiente",
            lastMessage: "",
            time: new Date(appliedAt || Date.now()).toLocaleDateString(),
          });
        }
      } else {
        // Scoped strictly to vacancies belonging to THIS company
        const myCompanyJobs = allJobs.filter(
          (j) => j.empresaUuid === userId.value,
        );

        for (const job of myCompanyJobs) {
          const jobIdStr = asString(job.id);
          const apps = await $fetch<Record<string, unknown>[]>(
            `${config.public.apiUrl}/jobs/${jobIdStr}/applicants`,
            { headers },
          ).catch(() => []);

          for (const app of apps) {
            const appCandidateId = asString(app.candidateId);
            const appStatus = asString(app.status);
            const appliedAt = asString(app.appliedAt);
            const profile = await $fetch<Record<string, unknown>>(
              `${config.public.apiUrl}/profile/${appCandidateId}`,
              { headers },
            ).catch((): Record<string, unknown> => ({}));

            const statusMap: Record<string, string> = {
              PENDIENTE: "Pendiente",
              EN_CONTACTO: "En Contacto",
              SELECCIONADO: "Seleccionado",
              CONTRATADO: "Contratado",
              RECHAZADO: "Rechazado",
            };

            list.push({
              id: `${jobIdStr}#${appCandidateId}`,
              jobId: jobIdStr,
              candidateId: appCandidateId,
              companyId:
                asString(job.empresaUuid) ||
                asString(job.companyId) ||
                userId.value,
              name:
                asString(profile.nombre) ||
                asString(profile.name) ||
                `Candidato (${appCandidateId.substring(0, 8)})`,
              jobTitle:
                asString(job.title) || asString(job.titulo) || "Vacante",
              status: statusMap[appStatus] || appStatus || "Pendiente",
              lastMessage: "",
              time: new Date(appliedAt || Date.now()).toLocaleDateString(),
            });
          }
        }
      }

      chats.value = list;

      // Handle redirect query params if directed from another view
      if (route.query.jobId && route.query.candidateId) {
        const qJobId = route.query.jobId as string;
        const qCandidateId = route.query.candidateId as string;
        const targetId = `${qJobId}#${qCandidateId}`;

        let found = chats.value.find((c) => c.id === targetId);

        if (!found) {
          await fetchNewChatDetails(
            qJobId,
            qCandidateId,
            "",
            new Date().toISOString(),
          );
          found = chats.value.find((c) => c.id === targetId);
        }

        if (found) {
          await selectChat(found);
        }
      } else if (chats.value.length > 0 && !activeChat.value) {
        const firstChat = chats.value[0];
        if (firstChat) {
          await selectChat(firstChat);
        }
      }
    } catch (e) {
      console.error("Error fetching conversations:", e);
    } finally {
      isLoadingChats.value = false;
    }
  };

  // Handle incoming real-time WebSocket messages
  const handleWsMessage = (payload: Record<string, unknown>) => {
    if (payload.action === "receiveMessage") {
      const {
        messageId,
        jobId,
        candidateId,
        senderId,
        text,
        attachmentUrl,
        attachmentType,
        attachmentName,
        createdAt,
      } = payload;

      const targetChatId = `${jobId}#${candidateId}`;

      // If viewing the conversation right now, append to chat history
      if (
        activeChat.value &&
        activeChat.value.jobId === jobId &&
        activeChat.value.candidateId === candidateId
      ) {
        // Reconcile by messageId or exact timestamp + sender
        const isDuplicate = messages.value.some((m) => {
          if (messageId && m.messageId && m.messageId === messageId)
            return true;
          if (
            m.createdAt &&
            createdAt &&
            m.createdAt === createdAt &&
            m.senderId === senderId
          )
            return true;
          return false;
        });

        if (!isDuplicate) {
          messages.value.push({
            messageId: asString(messageId) || null,
            senderId: asString(senderId),
            text: asString(text) || "",
            attachmentUrl: asString(attachmentUrl) || null,
            attachmentType: asString(attachmentType) || null,
            attachmentName: asString(attachmentName) || null,
            createdAt: asString(createdAt),
          } as unknown as ChatMessage);
          scrollToBottom();
        }
      }

      // Update sidebar
      const existingChat = chats.value.find((c) => c.id === targetChatId);
      if (existingChat) {
        existingChat.lastMessage =
          asString(text) || asString(attachmentName) || "Archivo adjunto";
        existingChat.time = formatChatListTime(
          typeof createdAt === "string" ? createdAt : undefined,
        );
        // Bump conversation to the top
        chats.value = [
          existingChat,
          ...chats.value.filter((c) => c.id !== targetChatId),
        ];
      } else {
        // Conversation not yet in list; fetch metadata and insert
        fetchNewChatDetails(
          asString(jobId),
          asString(candidateId),
          asString(text) || asString(attachmentName) || "Archivo adjunto",
          asString(createdAt),
        );
      }
    }
  };

  // Connect to WebSocket using resilient WebSocketClient
  const connectWebSocket = () => {
    if (status.value !== "authenticated") return;
    const token = session.value?.idToken || session.value?.accessToken || "";

    if (!token) return;

    if (wsClient) {
      wsClient.disconnect();
    }

    const wsUrl = `${config.public.wsUrl}?token=${token}`;
    wsClient = new WebSocketClient({
      url: wsUrl,
      reconnect: true,
      maxReconnectAttempts: 10,
      baseReconnectDelay: 2000,
      onMessage: handleWsMessage,
      onStatusChange: (s) => {
        wsStatus.value = s;
      },
    });

    wsClient.connect();
  };

  // Trigger file picker
  const triggerFileInput = () => {
    fileInput.value?.click();
  };

  // Two-step file selection (Staged preview before sending)
  const handleFileUpload = (event: Event) => {
    const target = event.target as HTMLInputElement;
    if (!target.files || target.files.length === 0) return;

    const file = target.files[0];
    if (!file) return;

    // Strict 5MB limit
    if (file.size > 5 * 1024 * 1024) {
      showError(
        "Límite de Tamaño Excedido",
        `El archivo supera el límite de 5MB (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
      );
      if (fileInput.value) fileInput.value.value = "";
      return;
    }

    // Restrict to images and PDFs (SVGs excluded for security)
    const isImg =
      file.type.startsWith("image/") ||
      /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name);
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);

    if (!isImg && !isPdf) {
      showInfo(
        "Formato no admitido",
        "Solo se permiten archivos en formato PDF o Imágenes (JPG, PNG, WebP, GIF).",
      );
      if (fileInput.value) fileInput.value.value = "";
      return;
    }

    const sizeFormatted =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.round(file.size / 1024)} KB`;

    const previewUrl = isImg ? URL.createObjectURL(file) : "";

    stagedFile.value = {
      file,
      previewUrl,
      name: file.name,
      sizeFormatted,
      isImage: isImg,
      isPdf,
    };

    if (fileInput.value) fileInput.value.value = "";
  };

  const cancelStagedFile = () => {
    if (stagedFile.value?.previewUrl) {
      URL.revokeObjectURL(stagedFile.value.previewUrl);
    }
    stagedFile.value = null;
  };

  const isImageUrl = (url?: string) => {
    if (!url) return false;
    const cleanUrl = url.split("?")[0] ?? url;
    return /\.(jpg|jpeg|png|webp|gif)$/i.test(cleanUrl);
  };

  // Open In-App Lightbox or PDF Viewer using signed view URLs
  const openImagePreview = async (url: string, name: string = "Imagen") => {
    previewModal.value = {
      isOpen: true,
      type: "image",
      url,
      name,
      isLoading: true,
    };

    try {
      const secureUrl = await getSecureViewUrl(url);
      if (previewModal.value.isOpen && previewModal.value.url === url) {
        previewModal.value.url = secureUrl || url;
      }
    } catch {
      // Fallback to original URL
    } finally {
      previewModal.value.isLoading = false;
    }
  };

  const openPdfViewer = async (url: string, name: string = "Documento PDF") => {
    previewModal.value = {
      isOpen: true,
      type: "pdf",
      url,
      name,
      isLoading: true,
    };

    try {
      const secureUrl = await getSecureViewUrl(url);
      if (previewModal.value.isOpen && previewModal.value.url === url) {
        previewModal.value.url = secureUrl || url;
      }
    } catch {
      // Fallback to original URL
    } finally {
      previewModal.value.isLoading = false;
    }
  };

  const closePreviewModal = () => {
    previewModal.value.isOpen = false;
    previewModal.value.url = "";
  };

  const downloadAttachment = async (
    url: string,
    filename: string = "archivo",
  ) => {
    await runDownloadWithLoading(`download-${url}`, async () => {
      try {
        const secureUrl = await getSecureViewUrl(url);
        const link = document.createElement("a");
        link.href = secureUrl || url;
        link.download = filename;
        link.target = "_blank";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (e) {
        window.open(url, "_blank");
      }
    });
  };

  // Handle message sending (combining text and staged attachment)
  const handleSend = async () => {
    if (
      (!newMessage.value.trim() && !stagedFile.value) ||
      !activeChat.value ||
      isUploading.value ||
      isSending.value
    )
      return;

    isSending.value = true;
    try {
      const text = newMessage.value.trim();
      const timestamp = new Date().toISOString();
      const messageId = crypto.randomUUID();
      let attachmentData: Record<string, unknown> | null = null;

      // 1. If a file is staged, upload to S3 first
      if (stagedFile.value) {
        isUploading.value = true;
        try {
          const uploadRes = await uploadFile(stagedFile.value.file, {
            folder: "chat",
            userId: userId.value || "user",
          });

          if (uploadRes && uploadRes.url) {
            attachmentData = {
              url: uploadRes.url,
              type: stagedFile.value.isImage ? "image" : "file",
              name: stagedFile.value.name,
            };
          } else {
            showError(
              "Error al adjuntar",
              "No se pudo subir el archivo adjunto.",
            );
            return;
          }
        } catch (err) {
          showError(
            "Error al adjuntar",
            `Error al subir archivo: ${extractApiErrorMessage(err, "Error desconocido")}`,
          );
          return;
        } finally {
          cancelStagedFile();
          isUploading.value = false;
        }
      }

      const msgPayload: ChatMessage = {
        messageId,
        senderId: userId.value,
        text,
        createdAt: timestamp,
        ...(attachmentData
          ? {
              attachmentUrl: asString(attachmentData.url) || null,
              attachmentType: asString(attachmentData.type) || null,
              attachmentName: asString(attachmentData.name) || null,
            }
          : {}),
      };

      // Optimistically push to local UI
      messages.value.push(msgPayload);
      activeChat.value.lastMessage =
        text || asString(attachmentData?.name) || "Archivo adjunto";
      activeChat.value.time = formatChatListTime(timestamp);

      newMessage.value = "";
      await scrollToBottom();

      // Send payload
      const sendPayload = {
        action: "sendMessage",
        messageId,
        jobId: activeChat.value.jobId,
        candidateId: activeChat.value.candidateId,
        text,
        attachmentUrl: attachmentData?.url,
        attachmentType: attachmentData?.type,
        attachmentName: attachmentData?.name,
      };

      if (wsClient && wsClient.getStatus() === "connected") {
        const sent = wsClient.send(sendPayload);
        if (!sent) {
          await sendRestHttpFallback(text, attachmentData, messageId);
        }
      } else {
        await sendRestHttpFallback(text, attachmentData, messageId);
      }
    } finally {
      isSending.value = false;
    }
  };

  const sendRestHttpFallback = async (
    text: string,
    attachment: Record<string, unknown> | null,
    messageId: string,
  ) => {
    if (!activeChat.value) return;
    try {
      const token = session.value?.idToken || session.value?.accessToken || "";
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      await $fetch(
        `${config.public.apiUrl}/chats/${activeChat.value.jobId}/${activeChat.value.candidateId}/messages`,
        {
          method: "POST",
          headers,
          body: {
            messageId,
            senderId: userId.value,
            text,
            attachmentUrl: attachment?.url,
            attachmentType: attachment?.type,
            attachmentName: attachment?.name,
          },
        },
      );
    } catch (restErr) {
      console.error("Failed to send message via REST API fallback:", restErr);
      messages.value = messages.value.filter((m) => m.messageId !== messageId);
      showError(
        "Error al enviar mensaje",
        extractApiErrorMessage(
          restErr,
          "No se pudo enviar el mensaje. Intenta nuevamente.",
        ),
      );
    }
  };

  onMounted(async () => {
    await fetchConversations();
    connectWebSocket();
  });

  onUnmounted(() => {
    if (activeAbortController) {
      activeAbortController.abort();
    }
    if (wsClient) {
      wsClient.disconnect();
      wsClient = null;
    }
    cancelStagedFile();
  });

  return {
    userId,
    userRole,
    isCompanyRole,
    searchQuery,
    activeChat,
    newMessage,
    chats,
    messages,
    isLoadingChats,
    isLoadingMessages,
    wsStatus,
    filteredChats,
    fileInput,
    isUploading,
    isSending,
    stagedFile,
    previewModal,
    messageContainer,
    selectChat,
    handleSend,
    handleFileUpload,
    cancelStagedFile,
    triggerFileInput,
    isImageUrl,
    openImagePreview,
    openPdfViewer,
    closePreviewModal,
    downloadAttachment,
    isDownloadingAttachment,
    formatTime,
    formatChatListTime,
    formatDayLabel: formatChatDayLabel,
    formatFullDateTime,
    getMessageDateKey,
  };
};
