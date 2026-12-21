import { useRoute, useRouter, useRuntimeConfig } from "#imports";
import { useAuth } from "#imports";
import { getAuthHeaders } from "~/composables/useApiClient";
import type { ApplicantCandidate, ApplicantStage } from "~/types";
import { useCvInteraction } from "~/composables/useCvInteraction";
import { useS3Upload } from "~/composables/useS3Upload";

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function pickList<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function pickStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.map((entry) => String(entry)) : [];
}

// Global shared state for the applicants dashboard
const selectedJobId = ref("");
const myJobs = ref<Array<{ id: string; title: string }>>([]);
const allJobsList = ref<
  Array<{ id: string; title: string; empresaUuid: string }>
>([]);
const candidates = ref<ApplicantCandidate[]>([]);
const selectedCandidate = ref<ApplicantCandidate | null>(null);
const isLoading = ref(false);
const candidateDetailPanel = ref<HTMLElement | null>(null);

const selectedStageFilter = ref<ApplicantStage>("ALL");
const searchQuery = ref("");

const isMobileDetailModalOpen = ref(false);
const isPdfViewerOpen = ref(false);
const selectedPdfUrl = ref("");
const selectedPdfCandidateName = ref("");
const selectedPdfCandidateId = ref("");

export const useApplicants = () => {
  const route = useRoute();
  const router = useRouter();
  const config = useRuntimeConfig();
  const { data: session, status } = useAuth();

  const countByStatus = (st: string) => {
    return candidates.value.filter((c) => c.status === st).length;
  };

  const jobSelectOptions = computed(() => [
    { value: "", label: "Todas las vacantes publicadas", icon: "work_history" },
    ...myJobs.value.map((j) => ({ value: j.id, label: j.title, icon: "work" })),
  ]);

  const stageTabs = computed(() => [
    { id: "ALL", label: "Todas las etapas", count: candidates.value.length },
    { id: "PENDIENTE", label: "Pendientes", count: countByStatus("PENDIENTE") },
    {
      id: "EN_CONTACTO",
      label: "En Contacto",
      count: countByStatus("EN_CONTACTO"),
    },
    {
      id: "SELECCIONADO",
      label: "Seleccionados",
      count: countByStatus("SELECCIONADO"),
    },
    {
      id: "CONTRATADO",
      label: "Contratados",
      count: countByStatus("CONTRATADO"),
    },
    { id: "RECHAZADO", label: "Rechazados", count: countByStatus("RECHAZADO") },
  ]);

  const filteredCandidates = computed(() => {
    let result = candidates.value;
    if (selectedStageFilter.value !== "ALL") {
      result = result.filter((c) => c.status === selectedStageFilter.value);
    }
    if (searchQuery.value.trim()) {
      const q = searchQuery.value.toLowerCase().trim();
      result = result.filter((c) => {
        const nameMatch = (c.name || "").toLowerCase().includes(q);
        const emailMatch = (c.email || "").toLowerCase().includes(q);
        const skillMatch = (c.skills || []).some((s: string) =>
          s.toLowerCase().includes(q),
        );
        return nameMatch || emailMatch || skillMatch;
      });
    }
    return result;
  });

  watch(
    filteredCandidates,
    (newVal) => {
      if (newVal.length > 0) {
        const exists = newVal.find(
          (c) =>
            c.id === selectedCandidate.value?.id &&
            c.jobId === selectedCandidate.value?.jobId,
        );
        if (!exists) {
          selectedCandidate.value = newVal[0] ?? null;
        }
      } else {
        selectedCandidate.value = null;
      }
    },
    { immediate: true },
  );

  const fetchMyJobs = async () => {
    if (status.value !== "authenticated") {
      router.push("/login");
      return;
    }
    const companyId = session.value?.user?.id || "";

    try {
      let allJobs = await $fetch<Record<string, unknown>[]>(
        `${config.public.apiUrl}/jobs`,
        { headers: getAuthHeaders() },
      ).catch(() => []);
      if (!allJobs || allJobs.length === 0) {
        allJobs = [];
      }
      allJobsList.value = allJobs.map((j) => ({
        id: asString(j.id) || asString(j.uniqueId),
        title: asString(j.title) || asString(j.titulo) || "Vacante",
        empresaUuid: asString(j.empresaUuid),
      }));
      const matchedJobs = allJobsList.value.filter(
        (j) => Boolean(companyId) && j.empresaUuid === companyId,
      );
      // Never fall back to every published job: organizations must only see
      // applicants for vacancies they own.
      myJobs.value = matchedJobs;
      if (route.query.jobId) {
        selectedJobId.value = route.query.jobId as string;
      }
      await fetchApplicants();
    } catch (e) {
      console.error("Error fetching company jobs for ATS filtering:", e);
    }
  };

  const fetchApplicants = async () => {
    isLoading.value = true;
    try {
      let jobsToFetch = myJobs.value;
      if (selectedJobId.value) {
        const selectedJob = allJobsList.value.find(
          (j) => j.id === selectedJobId.value,
        );
        jobsToFetch = selectedJob ? [selectedJob] : myJobs.value;
      }
      const aggregatedApplicants: Record<string, unknown>[] = [];
      for (const job of jobsToFetch) {
        const apps = await $fetch<Record<string, unknown>[]>(
          `${config.public.apiUrl}/jobs/${job.id}/applicants`,
          { headers: getAuthHeaders() },
        ).catch(() => []);
        for (const app of apps) {
          aggregatedApplicants.push({ ...app, jobTitle: job.title });
        }
      }
      const resolvedCandidates: ApplicantCandidate[] = await Promise.all(
        aggregatedApplicants.map(async (app) => {
          const profile = await $fetch<Record<string, unknown>>(
            `${config.public.apiUrl}/profile/${app.candidateId}`,
            { headers: getAuthHeaders() },
          ).catch((): Record<string, unknown> => ({}));
          const candidateId = asString(app.candidateId);
          const appliedAt = asString(app.appliedAt);
          const skillsSource =
            profile.habilidades ||
            profile.skills ||
            profile.habilidadesRequeridas ||
            [];
          return {
            id: candidateId,
            name:
              asString(profile.nombre) ||
              asString(profile.name) ||
              asString(profile.nombreComercial) ||
              asString(app.candidateName) ||
              `Candidato (${candidateId.substring(0, 8)})`,
            email:
              asString(profile.email) ||
              asString(app.candidateEmail) ||
              candidateId,
            titularProfesional:
              asString(profile.titularProfesional) || "Sin titular",
            phone:
              asString(profile.telefono) ||
              asString(profile.phone) ||
              asString(profile.celular) ||
              "No especificado",
            bio:
              asString(profile.bio) ||
              asString(profile.descripcion) ||
              asString(profile.resumen) ||
              asString(profile.biografia) ||
              "Sin biografía ingresada.",
            skills: pickStringList(skillsSource),
            experience: pickList<ApplicantCandidate["experience"][number]>(
              profile.experiencia || profile.experience,
            ),
            education: pickList<ApplicantCandidate["education"][number]>(
              profile.educacion || profile.education,
            ),
            job: asString(app.jobTitle) || "Vacante",
            jobId: asString(app.jobId),
            status: asString(app.status) || "PENDIENTE",
            coverLetter:
              asString(app.coverLetter) || "Sin mensaje de presentación.",
            time: new Date(appliedAt || Date.now()).toLocaleDateString(),
            cvUrl:
              asString(profile.cvUrl) ||
              asString(profile.pdfUrl) ||
              asString(app.cvUrl) ||
              null,
          };
        }),
      );

      candidates.value = resolvedCandidates;
      if (resolvedCandidates.length > 0) {
        const stillExists = resolvedCandidates.find(
          (c) =>
            c.id === selectedCandidate.value?.id &&
            c.jobId === selectedCandidate.value?.jobId,
        );
        selectedCandidate.value = stillExists || resolvedCandidates[0] || null;
      } else {
        selectedCandidate.value = null;
      }
    } catch (e) {
      console.error("Error fetching job applicants:", e);
      candidates.value = [];
      selectedCandidate.value = null;
    } finally {
      isLoading.value = false;
    }
  };

  const openCandidateCv = async (
    candidate: ApplicantCandidate,
    action: "VIEW" | "DOWNLOAD" = "VIEW",
  ) => {
    if (!candidate) return;
    const rawCvUrl = candidate.cvUrl || "";
    let resolvedCvUrl = rawCvUrl;
    if (rawCvUrl) {
      const { getSecureViewUrl } = useS3Upload();
      resolvedCvUrl = (await getSecureViewUrl(rawCvUrl)) || rawCvUrl;
    }
    selectedPdfUrl.value = resolvedCvUrl;
    selectedPdfCandidateName.value = candidate.name || "";
    const candidateRecord = candidate as unknown as Record<string, unknown>;
    const candidateId =
      candidate.id ||
      candidate.userId ||
      asString(candidateRecord.candidateId) ||
      "";
    selectedPdfCandidateId.value = candidateId;
    isPdfViewerOpen.value = true;

    if (candidateId) {
      const { notifyCvInteraction } = useCvInteraction();
      const job = myJobs.value.find((j) => j.id === candidate.jobId);
      await notifyCvInteraction(candidateId, {
        action,
        vacancyTitle:
          job?.title || candidate.jobTitle || "Vacante seleccionada",
      });
    }
  };

  return {
    selectedJobId,
    myJobs,
    allJobsList,
    candidates,
    selectedCandidate,
    isLoading,
    candidateDetailPanel,
    selectedStageFilter,
    searchQuery,
    isMobileDetailModalOpen,
    isPdfViewerOpen,
    selectedPdfUrl,
    selectedPdfCandidateName,
    selectedPdfCandidateId,
    openCandidateCv,
    countByStatus,
    jobSelectOptions,
    stageTabs,
    filteredCandidates,
    fetchMyJobs,
    fetchApplicants,
  };
};
