import { useRuntimeConfig, navigateTo } from "#imports";
import { useAuth } from "#imports";
import { useAppFeedback } from "#imports";
import { extractApiErrorMessage, getApiErrorStatus } from "~/utils/apiError";

export interface JobApplicationRef {
  value?: Record<string, unknown> | null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

export function useJobApplication(jobId: string, jobRef: JobApplicationRef) {
  const config = useRuntimeConfig();
  const { data: session, status } = useAuth();
  const { showError, showWarning } = useAppFeedback();

  const profileCvUrl = ref("");
  const profileCvName = ref("");
  const showMissingCvModal = ref(false);
  const candidateProfile = ref<Record<string, unknown> | null>(null);
  const coverLetterInput = ref("");
  const selectedProfileLinks = ref<string[]>([]);
  const selectedProfileDocs = ref<string[]>([]);
  const filterAnswers = ref<Record<string, string>>({});

  const isApplying = ref(false);
  const hasApplied = ref(false);
  const applicationStatus = ref<string | null>(null);

  const candidateProfileLinks = computed(() => {
    if (!candidateProfile.value) return [];
    const links: { label: string; url: string }[] = [];
    const p = candidateProfile.value;
    const linkedin = asString(p.linkedin);
    const github = asString(p.github);
    const portfolio =
      asString(p.portfolioUrl) || asString(p.sitioWeb) || asString(p.website);
    if (linkedin) links.push({ label: "LinkedIn", url: linkedin });
    if (github) links.push({ label: "GitHub", url: github });
    if (portfolio) {
      links.push({
        label: "Portafolio / Web",
        url: portfolio,
      });
    }
    if (Array.isArray(p.links)) {
      p.links.forEach((l: unknown) => {
        if (typeof l === "string") {
          links.push({ label: "Enlace", url: l });
          return;
        }
        const rec = asRecord(l);
        if (!rec) return;
        const url = asString(rec.url);
        if (url) {
          links.push({ label: asString(rec.nombre) || "Enlace", url });
        }
      });
    }
    return links;
  });

  const candidateProfileDocs = computed(() => {
    if (!candidateProfile.value) return [];
    const docs: { name: string; url: string }[] = [];
    const p = candidateProfile.value;
    if (Array.isArray(p.documentosAdicionales)) {
      p.documentosAdicionales.forEach((entry: unknown) => {
        const d = asRecord(entry);
        if (!d) return;
        const url = asString(d.url);
        if (url) {
          docs.push({
            name: asString(d.nombre) || asString(d.name) || "Documento",
            url,
          });
        }
      });
    }
    if (Array.isArray(p.certificados)) {
      p.certificados.forEach((entry: unknown) => {
        const c = asRecord(entry);
        if (!c) return;
        const url = asString(c.url) || asString(c.pdfUrl);
        if (url) {
          docs.push({
            name: asString(c.titulo) || asString(c.name) || "Certificado",
            url,
          });
        }
      });
    }
    return docs;
  });

  const fetchCandidateProfile = async () => {
    if (status.value !== "authenticated" || !session.value?.user?.id) return;
    try {
      const headers: Record<string, string> = {};
      if (session.value?.idToken) {
        headers.Authorization = `Bearer ${session.value.idToken}`;
      } else if (session.value?.accessToken) {
        headers.Authorization = `Bearer ${session.value.accessToken}`;
      }
      const profile = await $fetch<Record<string, unknown>>(
        `${config.public.apiUrl}/profile/${session.value.user.id}`,
        { headers },
      );
      candidateProfile.value = profile;
      const professionalDocs = asRecord(profile?.documentosProfesionales);
      const foundCv =
        asString(profile?.cvUrl) ||
        asString(professionalDocs?.cvUrl) ||
        asString(profile?.cvPath) ||
        asString(profile?.curriculumUrl);

      if (profile && foundCv) {
        profileCvUrl.value = foundCv;
        profileCvName.value =
          asString(profile.cvFileName) ||
          asString(professionalDocs?.cvFileName) ||
          "Mi_Curriculum_Vitae.pdf";
      } else {
        profileCvUrl.value = "";
        profileCvName.value = "";
      }
    } catch (e) {
      console.error("Error fetching candidate profile for easy apply:", e);
    }
  };

  const handleEasyApplyClick = () => {
    if (status.value !== "authenticated") {
      navigateTo(
        "/login?redirect=" + encodeURIComponent(window.location.pathname),
      );
      return;
    }
    if (!profileCvUrl.value) {
      showMissingCvModal.value = true;
      return;
    }

    const screeningQuestions = getScreeningQuestions();
    if (screeningQuestions.length > 0) {
      const missing = screeningQuestions.some((q: string) => {
        const answer = filterAnswers.value[q];
        return !answer || !answer.trim();
      });
      if (missing) {
        showWarning(
          "Preguntas Obligatorias",
          "Debes responder todas las preguntas filtro de precalificación antes de enviar tu candidatura.",
          4000,
        );
        return;
      }
    }

    submitEasyApplication();
  };

  const getScreeningQuestions = (): string[] => {
    const raw =
      jobRef.value?.preguntasFiltro || jobRef.value?.screeningQuestions || [];
    return Array.isArray(raw) ? raw.map((question) => String(question)) : [];
  };

  const submitEasyApplication = async () => {
    if (isApplying.value) return;
    if (!profileCvUrl.value) {
      showMissingCvModal.value = true;
      return;
    }

    const screeningQuestions = getScreeningQuestions();
    if (screeningQuestions.length > 0) {
      const missing = screeningQuestions.some((q: string) => {
        const answer = filterAnswers.value[q];
        return !answer || !answer.trim();
      });
      if (missing) {
        showWarning(
          "Preguntas Obligatorias",
          "Debes responder todas las preguntas filtro de precalificación antes de enviar tu candidatura.",
          4000,
        );
        return;
      }
    }

    isApplying.value = true;
    const candidateId = session.value?.user?.id;
    const appliedStorageKey = candidateId
      ? `job-applied-${candidateId}-${jobId}`
      : "";

    try {
      const headers: Record<string, string> = {};
      if (session.value?.idToken) {
        headers.Authorization = `Bearer ${session.value.idToken}`;
      } else if (session.value?.accessToken) {
        headers.Authorization = `Bearer ${session.value.accessToken}`;
      }

      const candidateName = session.value?.user?.name || "Candidato";

      let finalMessage = coverLetterInput.value.trim()
        ? coverLetterInput.value.trim()
        : `Hola, mi nombre es ${candidateName}. Me complace presentar mi candidatura a la vacante de ${asString(jobRef.value?.title) || "Empleo"} en ${asString(jobRef.value?.company) || "su organización"}. Adjunto mi Currículum Vitae cargado en mi perfil.`;

      const respuestasFiltro = screeningQuestions.map((q: string) => ({
        pregunta: q,
        respuesta: (filterAnswers.value[q] || "").trim(),
      }));

      if (respuestasFiltro.length > 0) {
        finalMessage +=
          `\n\n📋 Respuestas a Preguntas de Precalificación:\n` +
          respuestasFiltro
            .map(
              (item, idx) =>
                `P${idx + 1}: ${item.pregunta}\nR: ${item.respuesta}`,
            )
            .join("\n\n");
      }

      if (selectedProfileLinks.value.length > 0) {
        finalMessage +=
          `\n\n🔗 Enlaces profesionales adjuntos:\n` +
          selectedProfileLinks.value.map((l) => `• ${l}`).join("\n");
      }
      if (selectedProfileDocs.value.length > 0) {
        finalMessage +=
          `\n\n📄 Documentos/Certificados adicionales adjuntos:\n` +
          selectedProfileDocs.value.map((d) => `• ${d}`).join("\n");
      }

      await $fetch(`${config.public.apiUrl}/jobs/${jobId}/apply`, {
        method: "POST",
        headers,
        body: {
          candidateId,
          coverLetter: finalMessage,
          cvUrl: profileCvUrl.value,
          cvFileName: profileCvName.value,
          respuestasFiltro,
        },
      });

      hasApplied.value = true;
      applicationStatus.value = "PENDIENTE";
      if (jobRef?.value) {
        jobRef.value.userContext = {
          ...(asRecord(jobRef.value.userContext) || {}),
          isApplied: true,
          applicationStatus: "PENDIENTE",
        };
      }
      if (process.client && appliedStorageKey) {
        localStorage.setItem(appliedStorageKey, "true");
      }

      navigateTo(`/messages?jobId=${jobId}&candidateId=${candidateId}`);
    } catch (e) {
      console.error("Error submitting application:", e);
      const statusCode = getApiErrorStatus(e) ?? 0;
      const backendMessage = extractApiErrorMessage(e, "");

      const isDuplicate =
        statusCode === 409 ||
        String(backendMessage).toLowerCase().includes("ya postulaste") ||
        String(backendMessage).toLowerCase().includes("duplicad");

      if (isDuplicate) {
        hasApplied.value = true;
        applicationStatus.value = applicationStatus.value || "PENDIENTE";
        if (jobRef?.value) {
          jobRef.value.userContext = {
            ...(asRecord(jobRef.value.userContext) || {}),
            isApplied: true,
          };
        }
        if (process.client && appliedStorageKey) {
          localStorage.setItem(appliedStorageKey, "true");
        }
        showError(
          "Postulación duplicada",
          backendMessage || "Ya te has postulado anteriormente a esta vacante.",
        );
      } else {
        showError(
          "Error al postularse",
          backendMessage ||
            "Hubo un inconveniente al registrar la postulación. Intenta nuevamente.",
        );
      }
    } finally {
      isApplying.value = false;
    }
  };

  const checkAppliedStatus = async () => {
    const candidateId = session.value?.user?.id;
    const appliedStorageKey = candidateId
      ? `job-applied-${candidateId}-${jobId}`
      : "";
    const currentContext = asRecord(jobRef?.value?.userContext);
    if (currentContext?.isApplied) {
      hasApplied.value = true;
      applicationStatus.value =
        asString(currentContext.applicationStatus) || "PENDIENTE";
    } else if (process.client && appliedStorageKey) {
      hasApplied.value = localStorage.getItem(appliedStorageKey) === "true";
    }

    if (status.value !== "authenticated" || !candidateId) return;

    try {
      const headers: Record<string, string> = {};
      if (session.value?.idToken) {
        headers.Authorization = `Bearer ${session.value.idToken}`;
      } else if (session.value?.accessToken) {
        headers.Authorization = `Bearer ${session.value.accessToken}`;
      }

      const jobDetail = await $fetch<Record<string, unknown>>(
        `${config.public.apiUrl}/jobs/${encodeURIComponent(jobId)}?candidateId=${encodeURIComponent(candidateId)}`,
        { headers },
      );

      const userContext = asRecord(jobDetail?.userContext);
      if (userContext) {
        if (jobRef?.value) {
          jobRef.value.userContext = userContext;
        }
        if (userContext.isApplied) {
          hasApplied.value = true;
          applicationStatus.value =
            asString(userContext.applicationStatus) || "PENDIENTE";
          if (process.client && appliedStorageKey) {
            localStorage.setItem(appliedStorageKey, "true");
          }
        } else {
          hasApplied.value = false;
          applicationStatus.value = null;
          if (process.client && appliedStorageKey) {
            localStorage.removeItem(appliedStorageKey);
          }
        }
      }
    } catch (e) {
      console.error("Error checking applied status:", e);
    }
  };

  watch(
    () => session.value?.user?.id,
    (newId, oldId) => {
      if (newId && newId !== oldId) {
        checkAppliedStatus();
      }
    },
  );

  return {
    profileCvUrl,
    profileCvName,
    showMissingCvModal,
    candidateProfile,
    coverLetterInput,
    selectedProfileLinks,
    selectedProfileDocs,
    candidateProfileLinks,
    candidateProfileDocs,
    filterAnswers,
    isApplying,
    hasApplied,
    applicationStatus,
    fetchCandidateProfile,
    handleEasyApplyClick,
    submitEasyApplication,
    checkAppliedStatus,
    session,
    status,
  };
}
