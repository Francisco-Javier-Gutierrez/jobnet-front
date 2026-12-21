import { useRouter, useRoute, useRuntimeConfig } from "#imports";
import { useAuth } from "#imports"; // or wherever it comes from
import { useCatalogStore } from "~/stores/catalog";
import { useUploadStore } from "~/stores/upload";
import { useAppFeedback } from "~/composables/useAppFeedback";
import { extractApiErrorMessage } from "~/utils/apiError";
import {
  EDO_MEX_FEATURES,
  EDO_MEX_MUNICIPALITIES,
} from "~/utils/edoMexGeoJSON";

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return NaN;
}

function toNumberOrNull(value: unknown): number | null {
  const parsed = asNumber(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export interface VacancyFormState {
  title: string;
  modality: string;
  description: string;
  skills: string[];
  sectors: string[];
  sector: string;
  aptitudes: string;
  experienceYears: number | null;
  vacantesDisponibles: number;
  maxPostulantes: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salarioConfidencial: boolean;
  municipio: string;
  lat: number;
  lng: number;
  preguntasFiltro: string[];
  fechaCierre?: string;
}

export function useVacancyForm(options: { isEdit?: boolean } = {}) {
  const router = useRouter();
  const route = useRoute();
  const config = useRuntimeConfig();
  const { data: session, status } = useAuth();
  const catalogStore = useCatalogStore();
  const { showSuccess, showError, showWarning } = useAppFeedback();

  // Form fields state
  const form = ref<VacancyFormState>({
    title: "",
    modality: "Remoto",
    description: "",
    skills: [],
    sectors: [],
    sector: "Tecnología",
    aptitudes: "",
    experienceYears: null,
    vacantesDisponibles: 1,
    maxPostulantes: null,
    salaryMin: null,
    salaryMax: null,
    salarioConfidencial: false,
    municipio: "Toluca",
    lat: 19.2826,
    lng: -99.6557,
    preguntasFiltro: [],
    fechaCierre: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0],
  });

  const showVacancyPdfModal = ref(false);
  const vacancyPdfPreviewUrl = ref("");
  const selectedVacancyFile = ref<File | null>(null);
  const vacancyFileInput = ref<HTMLInputElement | null>(null);
  const existingVacancyPdfUrl = ref("");
  const existingVacancyPdfName = ref("");

  const loading = ref(Boolean(options.isEdit));
  const submitting = ref(false);
  const successMessage = ref("");
  const errorMessage = ref("");
  const companyName = ref("Organización Corporativa");

  const skillSearchQuery = ref("");
  const sectorSearchQuery = ref("");

  const hasDraft = ref(false);
  let isRestoring = false;

  const revokeVacancyPdfPreview = () => {
    if (vacancyPdfPreviewUrl.value.startsWith("blob:")) {
      URL.revokeObjectURL(vacancyPdfPreviewUrl.value);
    }
  };

  const openVacancyPdfPreview = () => {
    revokeVacancyPdfPreview();
    if (selectedVacancyFile.value) {
      vacancyPdfPreviewUrl.value = URL.createObjectURL(
        selectedVacancyFile.value,
      );
    } else if (existingVacancyPdfUrl.value) {
      vacancyPdfPreviewUrl.value = existingVacancyPdfUrl.value;
    } else {
      return;
    }
    showVacancyPdfModal.value = true;
  };

  const triggerVacancyFileSelect = () => {
    vacancyFileInput.value?.click();
  };

  const handleVacancyFileSelect = (e: Event) => {
    const target = e.target as HTMLInputElement;
    if (target.files && target.files.length > 0) {
      const file = target.files[0];
      if (!file) return;
      const isPdf =
        file.type === "application/pdf" ||
        file.type === "application/x-pdf" ||
        file.name.toLowerCase().endsWith(".pdf");

      if (!isPdf) {
        target.value = "";
        showWarning(
          "Formato No Permitido",
          "Por favor selecciona un archivo en formato PDF.",
          4000,
        );
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        target.value = "";
        const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
        const msg = `El archivo PDF "${file.name}" (${sizeMb} MB) supera el límite máximo permitido de 5MB.`;
        showError("Límite de Tamaño Excedido", msg, null);
        return;
      }
      selectedVacancyFile.value = file;
      revokeVacancyPdfPreview();
      vacancyPdfPreviewUrl.value = "";
      showSuccess(
        "Documento Adjuntado",
        "El archivo PDF de especificaciones fue seleccionado correctamente.",
        2500,
      );
    }
  };

  const clearVacancyFile = () => {
    selectedVacancyFile.value = null;
    revokeVacancyPdfPreview();
    vacancyPdfPreviewUrl.value = "";
    if (vacancyFileInput.value) vacancyFileInput.value.value = "";
  };

  const saveDraft = () => {
    if (process.client && !isRestoring && !options.isEdit) {
      const f = form.value;
      if (
        f.title ||
        f.description ||
        f.skills.length > 0 ||
        f.sectors.length > 0 ||
        f.aptitudes ||
        f.experienceYears ||
        f.salaryMin ||
        f.salaryMax
      ) {
        localStorage.setItem("jobnet_draft_vacancy", JSON.stringify(f));
      }
    }
  };

  const loadDraft = () => {
    if (process.client && !options.isEdit) {
      const saved = localStorage.getItem("jobnet_draft_vacancy");
      if (saved) {
        try {
          const draft = JSON.parse(saved);
          if (
            draft.title ||
            draft.description ||
            draft.skills?.length > 0 ||
            draft.sectors?.length > 0 ||
            draft.aptitudes
          ) {
            isRestoring = true;
            Object.assign(form.value, draft);
            hasDraft.value = true;
            isRestoring = false;
          }
        } catch (e) {
          console.error("Error loading vacancy draft:", e);
        }
      }
    }
  };

  const discardDraft = () => {
    if (process.client && !options.isEdit) {
      localStorage.removeItem("jobnet_draft_vacancy");
      hasDraft.value = false;
      isRestoring = true;
      form.value = {
        title: "",
        modality: "Remoto",
        description: "",
        skills: [],
        sectors: [],
        sector: "Tecnología",
        aptitudes: "",
        experienceYears: null,
        vacantesDisponibles: 1,
        maxPostulantes: null,
        salaryMin: null,
        salaryMax: null,
        salarioConfidencial: false,
        municipio: "Toluca",
        lat: 19.2826,
        lng: -99.6557,
        preguntasFiltro: [],
      };
      isRestoring = false;
    }
  };

  if (!options.isEdit) {
    watch(
      () => form.value,
      () => {
        saveDraft();
      },
      { deep: true },
    );
  }

  const filteredCatalogSkills = computed(() => {
    const query = skillSearchQuery.value.toLowerCase().trim();
    return catalogStore.skills.filter((skill) => {
      const matchesQuery = skill.name.toLowerCase().includes(query);
      const notSelectedYet = !form.value.skills.some(
        (s) => s.toLowerCase() === skill.name.toLowerCase(),
      );
      return matchesQuery && notSelectedYet;
    });
  });

  const filteredCatalogSectors = computed(() => {
    const query = sectorSearchQuery.value.toLowerCase().trim();
    return catalogStore.sectors.filter((sector) => {
      const matchesQuery = sector.name.toLowerCase().includes(query);
      const notSelectedYet = !form.value.sectors.some(
        (s) => s.toLowerCase() === sector.name.toLowerCase(),
      );
      return matchesQuery && notSelectedYet;
    });
  });

  const fetchCompanyName = async () => {
    if (status.value !== "authenticated" || !session.value?.user?.id) {
      router.push("/login");
      return;
    }

    try {
      const profile = await $fetch<Record<string, unknown>>(
        `${config.public.apiUrl}/profile/${session.value.user.id}`,
      );
      if (profile) {
        companyName.value =
          asString(profile.nombre) || "Organización Corporativa";
      }
    } catch (e) {
      console.error("Error fetching company name for vacancy posting:", e);
    }
  };

  onMounted(async () => {
    try {
      await fetchCompanyName();
      await catalogStore.fetchCatalog();

      if (options.isEdit && route.params.id) {
        try {
          const job = await $fetch<Record<string, unknown>>(
            `${config.public.apiUrl}/jobs/${route.params.id}`,
          );
          if (job) {
            const jobSectors = Array.isArray(job.sectores)
              ? job.sectores.map((sector) => String(sector))
              : [];
            const jobSkills = Array.isArray(job.habilidadesRequeridas)
              ? job.habilidadesRequeridas.map((skill) => String(skill))
              : [];
            const location = asString(job.location);
            const rawQuestions = Array.isArray(job.preguntasFiltro)
              ? job.preguntasFiltro
              : Array.isArray(job.screeningQuestions)
                ? job.screeningQuestions
                : [];
            const closingDate =
              asString(job.fechaCierre) || asString(job.fechaVigencia);

            form.value.title = asString(job.title) || "";
            form.value.modality = asString(job.modalidad) || "Remoto";
            form.value.description = asString(job.descripcion) || "";
            form.value.skills = jobSkills;
            form.value.sectors = jobSectors;
            form.value.sector =
              asString(job.sector) || asString(jobSectors[0]) || "Tecnología";
            form.value.aptitudes = asString(job.aptitudes) || "";
            form.value.experienceYears =
              toNumberOrNull(job.experienciaAnos) || null;
            form.value.vacantesDisponibles =
              toNumberOrNull(job.vacantesDisponibles) || 1;
            form.value.maxPostulantes =
              toNumberOrNull(job.maxPostulantes) || null;
            form.value.salaryMin = toNumberOrNull(job.salarioMinimo) || null;
            form.value.salaryMax = toNumberOrNull(job.salarioMaximo) || null;
            form.value.salarioConfidencial = Boolean(
              job.salarioConfidencial || job.isSalaryConfidential,
            );
            form.value.municipio =
              asString(job.municipio) ||
              (location
                ? location.replace(", Estado de México", "").trim()
                : "Toluca");
            form.value.lat = toNumberOrNull(job.lat) || 19.2826;
            form.value.lng = toNumberOrNull(job.lng) || -99.6557;
            form.value.preguntasFiltro = rawQuestions
              .slice(0, 3)
              .map((question) => String(question));
            if (closingDate) {
              form.value.fechaCierre = closingDate.split("T")[0] ?? closingDate;
            }
            existingVacancyPdfUrl.value =
              asString(job.pdfUrl) || asString(job.archivoPdfUrl);
            existingVacancyPdfName.value =
              asString(job.pdfName) || asString(job.archivoPdfName);
          }
        } catch (e) {
          console.error("Error loading job:", e);
          showError("Error", "No se pudo cargar la vacante", 3000);
        }
      } else {
        loadDraft();
      }
    } finally {
      loading.value = false;
    }
  });

  const addSkill = (skillName: string) => {
    if (
      !form.value.skills.some(
        (s) => s.toLowerCase() === skillName.toLowerCase(),
      )
    ) {
      form.value.skills.push(skillName);
    }
    skillSearchQuery.value = "";
  };

  const removeSkill = (skillName: string) => {
    form.value.skills = form.value.skills.filter((s) => s !== skillName);
  };

  const addSector = (sectorName: string) => {
    if (
      !form.value.sectors.some(
        (s) => s.toLowerCase() === sectorName.toLowerCase(),
      )
    ) {
      form.value.sectors.push(sectorName);
    }
    sectorSearchQuery.value = "";
  };

  const removeSector = (sectorName: string) => {
    form.value.sectors = form.value.sectors.filter((s) => s !== sectorName);
  };

  const addPreguntaFiltro = () => {
    if (form.value.preguntasFiltro.length < 3) {
      form.value.preguntasFiltro.push("");
    }
  };

  const removePreguntaFiltro = (index: number) => {
    form.value.preguntasFiltro.splice(index, 1);
  };

  const setMunicipio = (muniName: string) => {
    form.value.municipio = muniName;
    const clean = muniName.toLowerCase().trim();
    const found = EDO_MEX_FEATURES.find((m) =>
      m.name.toLowerCase().includes(clean),
    );
    if (found) {
      form.value.lat = found.center[1];
      form.value.lng = found.center[0];
    }
  };

  const handleQuickAddSector = async () => {
    const queryName = sectorSearchQuery.value.trim();
    if (!queryName) return;
    await catalogStore.suggestSector(queryName);
    addSector(queryName);
    sectorSearchQuery.value = "";
  };

  const handleQuickAddSkill = async () => {
    const queryName = skillSearchQuery.value.trim();
    if (!queryName) return;
    await catalogStore.suggestSkill(queryName);
    addSkill(queryName);
    skillSearchQuery.value = "";
  };

  const handleSubmit = async () => {
    if (submitting.value) return;
    if (!session.value?.user?.id) return;
    if (!form.value.title.trim()) {
      errorMessage.value = "El título de la vacante es obligatorio.";
      return;
    }
    if (!form.value.description.trim()) {
      errorMessage.value = "La descripción de la vacante es obligatoria.";
      return;
    }
    if (form.value.skills.length === 0) {
      errorMessage.value =
        "La selección de al menos una habilidad técnica vinculada al catálogo es obligatoria.";
      return;
    }
    if (form.value.sectors.length === 0 && !form.value.sector.trim()) {
      errorMessage.value =
        "Debes indicar o seleccionar el sector de la vacante.";
      return;
    }

    submitting.value = true;
    successMessage.value = "";
    errorMessage.value = "";

    try {
      // Auto-dispatch skills not currently in the master catalog to moderator inbox
      for (const skill of form.value.skills) {
        const isApproved = catalogStore.skills.some(
          (cs) => cs.name.toLowerCase() === skill.toLowerCase().trim(),
        );
        if (!isApproved) {
          try {
            await catalogStore.suggestSkill(skill.trim());
          } catch (e) {
            console.warn("Auto-suggestion to skill mailbox:", e);
          }
        }
      }

      let specPdfUrl = existingVacancyPdfUrl.value;
      let specPdfName =
        existingVacancyPdfName.value ||
        (existingVacancyPdfUrl.value ? "Especificacion_Vacante.pdf" : "");
      if (selectedVacancyFile.value) {
        const uploadStore = useUploadStore();
        const companyId = session.value?.user?.id || "anonymous";
        const uploadResult = await uploadStore.uploadFile(
          selectedVacancyFile.value,
          "jobs",
          companyId,
        );
        if (!uploadResult.success) {
          errorMessage.value =
            "Error al subir el documento PDF de especificaciones a S3.";
          submitting.value = false;
          return;
        }
        specPdfUrl = uploadResult.url;
        specPdfName = selectedVacancyFile.value.name;
      }

      const validFilterQuestions = form.value.preguntasFiltro
        .map((q) => q.trim())
        .filter((q) => q.length > 0)
        .slice(0, 3);

      const resolvedSectors =
        form.value.sectors.length > 0
          ? form.value.sectors
          : [form.value.sector.trim() || "Tecnología"];

      const payload: Record<string, unknown> = {
        title: form.value.title.trim(),
        company: companyName.value,
        empresaUuid: session.value.user.id,
        modalidad: form.value.modality,
        salarioMinimo: form.value.salaryMin || 0,
        salarioMaximo: form.value.salaryMax || 0,
        salario: form.value.salaryMin || 0,
        salarioConfidencial: Boolean(form.value.salarioConfidencial),
        isSalaryConfidential: Boolean(form.value.salarioConfidencial),
        descripcion: form.value.description.trim(),
        habilidadesRequeridas: form.value.skills,
        sectores: resolvedSectors,
        sector: form.value.sector || resolvedSectors[0],
        aptitudes: form.value.aptitudes,
        experienciaAnos: form.value.experienceYears || 0,
        vacantesDisponibles: form.value.vacantesDisponibles || 1,
        maxPostulantes: form.value.maxPostulantes || null,
        municipio: form.value.municipio || "Toluca",
        location: form.value.municipio
          ? `${form.value.municipio}, Estado de México`
          : "Estado de México",
        lat: form.value.lat,
        lng: form.value.lng,
        preguntasFiltro: validFilterQuestions,
        screeningQuestions: validFilterQuestions,
        pdfUrl: specPdfUrl || undefined,
        pdfName: specPdfName || undefined,
        fechaCierre: form.value.fechaCierre
          ? new Date(`${form.value.fechaCierre}T23:59:59.999Z`).toISOString()
          : undefined,
        fechaVigencia: form.value.fechaCierre
          ? new Date(`${form.value.fechaCierre}T23:59:59.999Z`).toISOString()
          : undefined,
      };

      const token = session.value?.idToken || session.value?.accessToken || "";
      const userId = session.value.user.id || session.value?.user?.sub || "";
      const userRole =
        session.value?.user?.role ||
        session.value?.user?.tipoUsuario ||
        "ORGANIZACION";

      const reqHeaders: Record<string, string> = {
        "x-user-id": userId,
        "x-user-role": userRole,
      };
      if (token) {
        reqHeaders.Authorization = `Bearer ${token}`;
      }

      let response;
      if (options.isEdit && route.params.id) {
        response = await $fetch<Record<string, unknown>>(
          `${config.public.apiUrl}/jobs/${route.params.id}`,
          {
            method: "PUT",
            headers: reqHeaders,
            body: payload,
          },
        );
        if (response) {
          successMessage.value = "¡Vacante de empleo actualizada con éxito!";
        }
      } else {
        response = await $fetch<Record<string, unknown>>(
          `${config.public.apiUrl}/jobs`,
          {
            method: "POST",
            headers: reqHeaders,
            body: payload,
          },
        );
        if (response) {
          successMessage.value =
            "¡Vacante de empleo publicada y registrada con éxito!";
          if (process.client) {
            localStorage.removeItem("jobnet_draft_vacancy");
          }
        }
      }

      if (response) {
        form.value = {
          title: "",
          modality: "Remoto",
          description: "",
          skills: [],
          sectors: [],
          sector: "Tecnología",
          aptitudes: "",
          experienceYears: null,
          vacantesDisponibles: 1,
          maxPostulantes: null,
          salaryMin: null,
          salaryMax: null,
          salarioConfidencial: false,
          municipio: "Toluca",
          lat: 19.2826,
          lng: -99.6557,
          preguntasFiltro: [],
        };
        selectedVacancyFile.value = null;

        setTimeout(() => {
          router.push("/my-vacancies");
        }, 1500);
      }
    } catch (error) {
      console.error("Error creating/updating vacancy:", error);
      errorMessage.value = extractApiErrorMessage(
        error,
        options.isEdit
          ? "Ocurrió un error al intentar actualizar la vacante."
          : "Ocurrió un error al intentar publicar la vacante.",
      );
    } finally {
      submitting.value = false;
    }
  };

  return {
    form,
    loading,
    submitting,
    successMessage,
    errorMessage,
    hasDraft,
    showVacancyPdfModal,
    vacancyPdfPreviewUrl,
    selectedVacancyFile,
    vacancyFileInput,
    existingVacancyPdfUrl,
    existingVacancyPdfName,
    skillSearchQuery,
    sectorSearchQuery,
    filteredCatalogSkills,
    filteredCatalogSectors,
    EDO_MEX_MUNICIPALITIES,
    openVacancyPdfPreview,
    triggerVacancyFileSelect,
    handleVacancyFileSelect,
    clearVacancyFile,
    discardDraft,
    addSkill,
    removeSkill,
    addSector,
    removeSector,
    addPreguntaFiltro,
    removePreguntaFiltro,
    setMunicipio,
    handleQuickAddSector,
    handleQuickAddSkill,
    handleSubmit,
  };
}
