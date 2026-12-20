import {
  useRoute,
  useRuntimeConfig,
  useLazyAsyncData,
  useAuth,
} from "#imports";
import { useShare } from "~/composables/useShare";
import { useConfirmDialog } from "~/composables/useConfirmDialog";
import { getAuthHeaders } from "~/composables/useApiClient";
import {
  isItemBookmarked,
  resolveItemId,
  useContentInteractions,
  type ContentItem,
} from "~/composables/useContentInteractions";
import {
  clearLocalBookmarkState,
  getRemoveBookmarkConfirmOptions,
  useSavedBookmarks,
} from "~/composables/useSavedBookmarks";

export type CompanyProfileTab =
  "ficha" | "vacancies" | "posts" | "verification" | "bookmarks";

type ContentInput = string | Record<string, unknown> | ContentItem;

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function asContentItem(value: unknown): ContentItem {
  return value as unknown as ContentItem;
}

export const useCompanyProfile = () => {
  const route = useRoute();
  const config = useRuntimeConfig();
  const { data: authData } = useAuth();
  const { sharePost, shareJob } = useShare();

  const companyId = route.params.id as string;

  // State
  const company = ref({
    id: companyId,
    companyId,
    name: "TechSolutions Inc.",
    nombre: "TechSolutions Inc.",
    nombreComercial: "TechSolutions Inc.",
    razonSocial: "TechSolutions S.A. de C.V.",
    rfc: "TSI210315AB1",
    telefono: "+52 55 4160 8900",
    email: "contacto@techsolutions.mx",
    tamanoEmpresa: "250 - 500 colaboradores",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuDSzjpaT0Ede7QLy3zl1zft4f4V9csQyhGIsAyNHyyg4lmk54ha7yMkfDw5hbVoBOME8PTGFax9iKrHHZjAmqwMRA4i1UpqhgebzJGIkwq1DS6PKK1G5jxCNSxxPjHi_ezhM-ik2qaFtqa9JYp6ruPrCozHQM4UvsZpk2HUAg07aFTdAk58De2NTtSjHaO49ddhrtHPFA-trQm7WZbFMHwS-NZ7jyJ7ZrGaZD9yxWogET6EbwJ_H8Tk0g",
    verified: true,
    organizacionVerificada: true,
    estatusVerificacion: "VERIFICADA",
    metodoVerificacion: "DOMINIO_CORPORATIVO",
    sector: "Desarrollo de Software y Cloud Computing",
    website: "https://techsolutions.com",
    websiteDisplay: "techsolutions.com",
    location: "Ciudad de México, CDMX",
    about:
      "Somos una organización líder en innovación tecnológica, dedicada a construir soluciones de software escalables que transforman industrias.",
    mision:
      "Impulsar la transformación digital empresarial a través de arquitecturas en la nube seguras, eficientes y de alto impacto.",
    vision:
      "Ser el referente tecnológico preferido en América Latina por nuestra excelencia técnica y compromiso con el talento humano.",
    beneficios:
      "• Seguro de Gastos Médicos Mayores\n• Esquema de trabajo flexible / remoto\n• Presupuesto anual para certificaciones cloud\n• Fondo de ahorro y vales de despensa",
    documents: [
      {
        id: "doc-iso",
        nombre: "Certificación ISO 27001 - Seguridad de la Información.pdf",
        tipo: "Seguridad y Calidad",
        url: "https://example.com/docs/iso-27001.pdf",
      },
      {
        id: "doc-sat",
        nombre: "Constancia de Situación Fiscal Acreditada.pdf",
        tipo: "Acreditación Fiscal",
        url: "https://example.com/docs/csf.pdf",
      },
    ] as Record<string, unknown>[],
    documentosVerificacion: [
      {
        nombre: "Constancia de Situación Fiscal (SAT).pdf",
        url: "https://example.com/docs/csf-verificacion.pdf",
        tipo: "Validación Fiscal",
        fecha: "2026-03-15",
      },
      {
        nombre: "Acta Constitutiva Notariada.pdf",
        url: "https://example.com/docs/acta-constitutiva.pdf",
        tipo: "Acreditación Legal",
        fecha: "2026-03-10",
      },
    ] as Record<string, unknown>[],
    vacancies: [] as Record<string, unknown>[],
    suspensionStatus: "",
    estatus: "",
    estadoCuenta: "",
  });

  const isOwner = computed(() => {
    const user = authData.value?.user;
    if (!user) return false;
    const uid = user.id ? String(user.id).toLowerCase() : "";
    const uemail = user.email ? String(user.email).toLowerCase() : "";
    const cidLower = String(companyId || "").toLowerCase();
    const compId = company.value.id
      ? String(company.value.id).toLowerCase()
      : "";
    const compEmail = company.value.email
      ? String(company.value.email).toLowerCase()
      : "";
    const compUuid = (company.value as Record<string, unknown>)?.usuarioUuid
      ? String(
          (company.value as Record<string, unknown>).usuarioUuid,
        ).toLowerCase()
      : "";

    return (
      (uid && uid === cidLower) ||
      (uemail && uemail === cidLower) ||
      (compId && uid === compId) ||
      (compUuid && uid === compUuid) ||
      (compEmail && uemail === compEmail)
    );
  });
  const currentUserId = computed(() => authData.value?.user?.id || "");
  const effectiveBookmarkUserId = computed(() => {
    const user = authData.value?.user;
    return (
      user?.id ||
      asString((company.value as Record<string, unknown>)?.usuarioUuid) ||
      company.value.id ||
      companyId
    );
  });

  // Fetch data
  const {
    data: profileData,
    pending: profilePending,
    refresh: refreshProfile,
  } = useLazyAsyncData(`company-profile-${companyId}`, () =>
    $fetch(`${config.public.apiUrl}/profile/${companyId}`)
      .then((res) => (typeof res === "string" ? JSON.parse(res) : res))
      .catch(() => null),
  );

  const {
    data: vacanciesData,
    pending: vacanciesPending,
    refresh: refreshVacancies,
  } = useLazyAsyncData(`company-vacancies-${companyId}`, () =>
    $fetch(`${config.public.apiUrl}/profile/${companyId}/vacancies`)
      .then((res) => (typeof res === "string" ? JSON.parse(res) : res))
      .catch(() => ({ data: [] })),
  );

  const { data: postsData, pending: postsPending } = useLazyAsyncData(
    `company-posts-${companyId}`,
    () =>
      $fetch(`${config.public.apiUrl}/profile/${companyId}/posts`)
        .then((res) => (typeof res === "string" ? JSON.parse(res) : res))
        .catch(() => ({ data: [] })),
  );

  const {
    data: bookmarksData,
    pending: bookmarksPending,
    refresh: refreshBookmarks,
  } = useLazyAsyncData(
    `company-bookmarks-${companyId}`,
    () => {
      // Directiva de privacidad: los elementos guardados son estrictamente privados del propietario
      if (!isOwner.value || !currentUserId.value)
        return Promise.resolve({ data: [] });
      const targetId = effectiveBookmarkUserId.value;
      const uid = currentUserId.value;
      return $fetch(
        `/api/profile/${encodeURIComponent(targetId)}/bookmarks?userId=${encodeURIComponent(uid)}`,
        {
          headers: getAuthHeaders(uid ? { "x-user-id": uid } : undefined),
        },
      )
        .then((res) => (typeof res === "string" ? JSON.parse(res) : res))
        .catch(() => ({ data: [] }));
    },
    { watch: [isOwner, effectiveBookmarkUserId] },
  );

  watch([isOwner, currentUserId], ([owner, uid]) => {
    if (owner && uid) {
      refreshBookmarks();
    }
  });

  const loading = computed(
    () => profilePending.value || vacanciesPending.value,
  );
  const loadingCompanyPosts = computed(
    () => postsPending.value || bookmarksPending.value,
  );

  const webLinks = computed(() => {
    const result: Array<{ name: string; url: string; icon: string }> = [];
    const p = profileData.value as Record<string, unknown>;
    if (!p) return result;

    const linksArray = p.links;
    const linksObj = p.enlacesWeb;

    const getIcon = (name: string) => {
      const lower = name.toLowerCase();
      if (lower.includes("facebook")) return "thumb_up";
      if (lower.includes("twitter") || lower.includes("x.com")) return "tag";
      if (lower.includes("instagram")) return "photo_camera";
      if (lower.includes("linkedin")) return "work";
      return "link";
    };

    if (Array.isArray(linksArray) && linksArray.length > 0) {
      linksArray.forEach((entry: unknown) => {
        const item = asRecord(entry);
        const name =
          asString(item.label) || asString(item.nombre) || "Red Oficial";
        const url = asString(item.url);
        if (url)
          result.push({
            name,
            url,
            icon: getIcon(name + " " + url),
          });
      });
    } else if (linksObj && typeof linksObj === "object") {
      Object.entries(linksObj).forEach(([name, url]) => {
        if (url && name !== "website") {
          result.push({
            name,
            url: url as string,
            icon: getIcon(name + " " + url),
          });
        }
      });
    }
    return result;
  });

  watch(
    [profileData, vacanciesData],
    () => {
      if (profileData.value) {
        const p = profileData.value as Record<string, unknown>;
        const ubicacion = asRecord(p.ubicacion);
        const enlacesWeb = asRecord(p.enlacesWeb);
        company.value.id = companyId;
        company.value.companyId = companyId;
        company.value.name =
          asString(p.nombre) ||
          asString(p.nombreComercial) ||
          asString(p.name) ||
          "Sin Nombre";
        company.value.nombre = company.value.name;
        company.value.nombreComercial =
          asString(p.nombreComercial) ||
          asString(p.nombre) ||
          asString(p.name) ||
          company.value.nombreComercial;
        company.value.razonSocial =
          asString(p.razonSocial) ||
          company.value.razonSocial ||
          company.value.name;
        company.value.rfc =
          asString(p.rfc) || company.value.rfc || "No registrado";
        company.value.telefono =
          asString(p.telefono) || company.value.telefono || "No especificado";
        company.value.email =
          asString(p.email) ||
          asString(p.correoContacto) ||
          company.value.email ||
          "";
        company.value.tamanoEmpresa =
          asString(p.tamanoEmpresa) ||
          company.value.tamanoEmpresa ||
          "50 - 200 colaboradores";
        company.value.suspensionStatus = asString(p.suspensionStatus) || "";
        company.value.estatus = asString(p.estatus) || "";
        company.value.estadoCuenta = asString(p.estadoCuenta) || "";
        company.value.logo =
          asString(p.fotoPerfil) || asString(p.logo) || company.value.logo;
        company.value.sector =
          asString(p.sector) ||
          company.value.sector ||
          "Sector no especificado";
        company.value.about =
          asString(p.biografia) ||
          asString(p.descripcion) ||
          company.value.about ||
          "Sin descripción corporativa.";
        company.value.mision = asString(p.mision) || company.value.mision || "";
        company.value.vision = asString(p.vision) || company.value.vision || "";
        company.value.beneficios =
          asString(p.beneficios) ||
          asString(p.culturaLaboral) ||
          company.value.beneficios ||
          "";
        company.value.documents =
          Array.isArray(p.documentosCorporativos) &&
          p.documentosCorporativos.length > 0
            ? p.documentosCorporativos
            : company.value.documents;
        company.value.documentosVerificacion =
          Array.isArray(p.documentosVerificacion) &&
          p.documentosVerificacion.length > 0
            ? p.documentosVerificacion
            : company.value.documentosVerificacion;
        company.value.location =
          typeof p.ubicacion === "string"
            ? p.ubicacion
            : asString(ubicacion.name) ||
              asString(ubicacion.city) ||
              asString(ubicacion.pais) ||
              company.value.location;
        company.value.verified =
          p.organizacionVerificada !== undefined
            ? Boolean(p.organizacionVerificada)
            : company.value.verified;
        company.value.organizacionVerificada = company.value.verified;
        company.value.estatusVerificacion =
          asString(p.estatusVerificacion) ||
          (company.value.verified ? "VERIFICADA" : "PENDIENTE");
        company.value.metodoVerificacion =
          asString(p.metodoVerificacion) ||
          (p.rfc ? "VALIDACION_SAT" : "DOMINIO_CORPORATIVO");
        company.value.website =
          asString(enlacesWeb.website) ||
          asString(p.website) ||
          company.value.website;
        company.value.websiteDisplay =
          company.value.website
            .replace("https://", "")
            .replace("http://", "")
            .split("/")[0] || "Sitio web";

        const rawJobs = (vacanciesData.value?.data || []) as Record<
          string,
          unknown
        >[];
        const companyAvatar = asString(
          (company.value as Record<string, unknown>).avatar,
        );
        company.value.vacancies = rawJobs.map((j: Record<string, unknown>) => {
          const jobLocation = asRecord(j.ubicacion);
          return {
            ...j,
            id: j.id || j.uniqueId,
            uniqueId: j.uniqueId || j.id,
            title: asString(j.title) || asString(j.titulo) || "Vacante",
            modalidad:
              asString(j.modalidad) || asString(j.type) || "Presencial",
            type: asString(j.type) || asString(j.modalidad) || "Presencial",
            schedule: asString(j.schedule) || "Tiempo Completo",
            salario: j.salario,
            salary: j.salary || j.salario,
            salarioFormatted:
              typeof j.salario === "number"
                ? `$${(j.salario / 1000).toFixed(0)}k MXN`
                : asString(j.salario) || "No especificado",
            company:
              asString(j.company) ||
              asString(j.empresaNombre) ||
              company.value.name,
            empresaNombre:
              asString(j.empresaNombre) ||
              asString(j.company) ||
              company.value.name,
            companyLogo:
              asString(j.companyLogo) ||
              asString(j.empresaLogo) ||
              companyAvatar,
            empresaLogo:
              asString(j.empresaLogo) ||
              asString(j.companyLogo) ||
              companyAvatar,
            empresaUuid: j.empresaUuid || companyId,
            companyId: j.companyId || j.empresaUuid || companyId,
            descripcion:
              asString(j.descripcion) || asString(j.description) || "",
            description:
              asString(j.description) || asString(j.descripcion) || "",
            location:
              typeof j.ubicacion === "string"
                ? j.ubicacion
                : asString(jobLocation.name) ||
                  asString(jobLocation.city) ||
                  asString(j.location) ||
                  company.value.location,
            sector: asString(j.sector) || company.value.sector,
            createdAt: j.createdAt,
            tags: j.tags || j.skills || [],
            skills: j.skills || j.tags || [],
            vacantesDisponibles: j.vacantesDisponibles || 1,
            likesCount:
              typeof j.likesCount === "number"
                ? j.likesCount
                : Array.isArray(j.likesList)
                  ? j.likesList.length
                  : 0,
            likesList: Array.isArray(j.likesList) ? j.likesList : [],
            isLiked:
              j.isLiked !== undefined
                ? Boolean(j.isLiked)
                : Array.isArray(j.likesList) && currentUserId.value
                  ? j.likesList.includes(currentUserId.value)
                  : false,
            bookmarksCount:
              typeof j.bookmarksCount === "number"
                ? j.bookmarksCount
                : Array.isArray(j.bookmarksList)
                  ? j.bookmarksList.length
                  : 0,
            bookmarksList: Array.isArray(j.bookmarksList)
              ? j.bookmarksList
              : [],
            isBookmarked:
              j.isBookmarked !== undefined
                ? Boolean(j.isBookmarked)
                : Array.isArray(j.bookmarksList) && currentUserId.value
                  ? j.bookmarksList.includes(currentUserId.value)
                  : false,
            commentsCount:
              typeof j.commentsCount === "number" ? j.commentsCount : 0,
            sharesCount: typeof j.sharesCount === "number" ? j.sharesCount : 0,
          };
        });
      }
    },
    { immediate: true },
  );

  const companyTab = ref<CompanyProfileTab>("vacancies");
  const allCompanyPosts = ref<Record<string, unknown>[]>([]);

  const {
    bookmarkedPosts: sharedBookmarkedPosts,
    bookmarkedJobs: sharedBookmarkedJobs,
    lastRemovedBookmark,
    syncBookmarksFromResponse,
    addBookmarkedItem,
    removeBookmarkedItem,
  } = useSavedBookmarks();

  const {
    isOpen: isConfirmOpen,
    isConfirming,
    title: confirmTitle,
    message: confirmMessage,
    confirmText: confirmConfirmText,
    cancelText: confirmCancelText,
    icon: confirmIcon,
    variant: confirmVariant,
    openConfirm,
    closeConfirm,
    handleConfirm,
  } = useConfirmDialog();

  const {
    getUserIdentifiers,
    toggleLike: toggleSharedLike,
    toggleBookmark: toggleSharedBookmark,
  } = useContentInteractions();

  const bookmarkUserIdentifiers = computed(() => {
    const user = authData.value?.user;
    const extras = [
      companyId,
      company.value.id,
      (company.value as Record<string, unknown>)?.usuarioUuid,
      company.value.email,
      user?.email,
    ]
      .filter(Boolean)
      .map(String);
    return getUserIdentifiers(currentUserId.value, extras);
  });

  watch(
    postsData,
    (val) => {
      const data = asRecord(val).data;
      if (Array.isArray(data)) {
        allCompanyPosts.value = data as Record<string, unknown>[];
      }
    },
    { immediate: true },
  );

  watch(
    [bookmarksData, isOwner],
    ([val, owner]) => {
      if (owner && val) {
        syncBookmarksFromResponse(
          val,
          effectiveBookmarkUserId.value,
          bookmarkUserIdentifiers.value,
        );
      }
    },
    { immediate: true },
  );

  watch(lastRemovedBookmark, (removed) => {
    if (!removed) return;
    if (removed.kind === "post") {
      const match = allCompanyPosts.value.find(
        (p) => resolveItemId(p, "post") === removed.id,
      );
      if (match) {
        clearLocalBookmarkState(match, bookmarkUserIdentifiers.value);
      }
    } else if (removed.kind === "job") {
      const match = (company.value.vacancies || []).find(
        (j: Record<string, unknown>) => resolveItemId(j, "job") === removed.id,
      );
      if (match) {
        clearLocalBookmarkState(match, bookmarkUserIdentifiers.value);
      }
    }
  });

  const companyPosts = computed(() => allCompanyPosts.value);
  const companyBookmarkedPosts = computed(() =>
    isOwner.value ? sharedBookmarkedPosts.value : [],
  );
  const companyBookmarkedJobs = computed(() =>
    isOwner.value ? sharedBookmarkedJobs.value : [],
  );

  const isBookmarked = (item: Record<string, unknown> | ContentItem) => {
    return isItemBookmarked(asContentItem(item), bookmarkUserIdentifiers.value);
  };

  // UI State Modals
  const showReportCompanyModal = ref(false);
  const isPdfModalOpen = ref(false);
  const activePreviewUrl = ref("");
  const activePreviewName = ref("");

  const previewCompanyDoc = (doc: Record<string, unknown>) => {
    activePreviewUrl.value = asString(doc.url);
    activePreviewName.value = asString(doc.nombre) || asString(doc.tipo);
    isPdfModalOpen.value = true;
  };

  const toggleLike = async (itemOrId: ContentInput) => {
    if (!currentUserId.value) return;

    const postId =
      typeof itemOrId === "string"
        ? itemOrId
        : asString(itemOrId?.uniqueId) || asString(itemOrId?.id);
    if (!postId) return;

    const targetPost = allCompanyPosts.value.find(
      (p) => (p.uniqueId || p.id) === postId,
    );
    const targetBookmark = sharedBookmarkedPosts.value.find(
      (p) => (p.uniqueId || p.id) === postId,
    );
    const primary =
      typeof itemOrId === "object" ? itemOrId : targetPost || targetBookmark;
    if (!primary) return;

    const extraTargets: ContentItem[] = [targetPost, targetBookmark]
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
      .map(asContentItem);
    await toggleSharedLike(asContentItem(primary), "post", {
      userId: currentUserId.value,
      extraTargets,
    });
  };

  const toggleBookmark = async (itemOrId: ContentInput) => {
    const uid = currentUserId.value || companyId;
    if (!uid) return;

    const postId =
      typeof itemOrId === "string"
        ? itemOrId
        : resolveItemId(asContentItem(itemOrId), "post");
    if (!postId) return;

    const targetPost = allCompanyPosts.value.find(
      (p) => resolveItemId(asContentItem(p), "post") === postId,
    );
    const targetBookmark = sharedBookmarkedPosts.value.find(
      (p) => resolveItemId(asContentItem(p), "post") === postId,
    );
    const primary =
      typeof itemOrId === "object" ? itemOrId : targetPost || targetBookmark;
    if (!primary) return;

    const extraTargets: ContentItem[] = [targetPost, targetBookmark]
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
      .map(asContentItem);
    const currentlyBookmarked =
      isBookmarked(primary) || Boolean(targetBookmark);
    const contentPrimary = asContentItem(primary);

    if (companyTab.value === "bookmarks" && currentlyBookmarked) {
      openConfirm(
        getRemoveBookmarkConfirmOptions(contentPrimary, "post", async () => {
          await removeBookmarkedItem(contentPrimary, "post", {
            userId: uid,
            userIdentifiers: bookmarkUserIdentifiers.value,
            extraTargets,
          });
        }),
      );
      return;
    }

    if (currentlyBookmarked) {
      await removeBookmarkedItem(contentPrimary, "post", {
        userId: uid,
        userIdentifiers: bookmarkUserIdentifiers.value,
        extraTargets,
      });
      return;
    }

    await toggleSharedBookmark(contentPrimary, "post", {
      userId: uid,
      userIdentifiers: bookmarkUserIdentifiers.value,
      extraTargets,
      onSuccess: () => {
        if (contentPrimary.isBookmarked) {
          addBookmarkedItem(
            contentPrimary,
            "post",
            bookmarkUserIdentifiers.value,
          );
        }
      },
    });
  };

  const toggleJobLike = async (itemOrJob: ContentInput) => {
    if (!currentUserId.value) return;
    const jobId =
      typeof itemOrJob === "string"
        ? itemOrJob
        : asString(itemOrJob?.id) || asString(itemOrJob?.uniqueId);

    const job =
      typeof itemOrJob === "object"
        ? itemOrJob
        : (company.value.vacancies || []).find(
            (j) => (j.id || j.uniqueId) === jobId,
          ) ||
          sharedBookmarkedJobs.value.find(
            (j) => (j.id || j.uniqueId) === jobId,
          );

    if (!job) return;
    await toggleSharedLike(asContentItem(job), "job", {
      userId: currentUserId.value,
    });
  };

  const toggleJobBookmark = async (itemOrJob: ContentInput) => {
    const uid = currentUserId.value || companyId;
    if (!uid) return;
    const jobId =
      typeof itemOrJob === "string"
        ? itemOrJob
        : resolveItemId(asContentItem(itemOrJob), "job");
    if (!jobId) return;

    const targetVacancy = (company.value.vacancies || []).find(
      (j) => resolveItemId(asContentItem(j), "job") === jobId,
    );
    const targetBookmark = sharedBookmarkedJobs.value.find(
      (j) => resolveItemId(asContentItem(j), "job") === jobId,
    );
    const job =
      typeof itemOrJob === "object"
        ? itemOrJob
        : targetVacancy || targetBookmark;

    if (!job) return;
    const contentJob = asContentItem(job);
    const extraTargets: ContentItem[] = [targetVacancy, targetBookmark]
      .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
      .map(asContentItem);
    const currentlyBookmarked = isBookmarked(job) || Boolean(targetBookmark);

    if (companyTab.value === "bookmarks" && currentlyBookmarked) {
      openConfirm(
        getRemoveBookmarkConfirmOptions(contentJob, "job", async () => {
          await removeBookmarkedItem(contentJob, "job", {
            userId: uid,
            userIdentifiers: bookmarkUserIdentifiers.value,
            extraTargets,
          });
        }),
      );
      return;
    }

    if (currentlyBookmarked) {
      await removeBookmarkedItem(contentJob, "job", {
        userId: uid,
        userIdentifiers: bookmarkUserIdentifiers.value,
        extraTargets,
      });
      return;
    }

    await toggleSharedBookmark(contentJob, "job", {
      userId: uid,
      userIdentifiers: bookmarkUserIdentifiers.value,
      extraTargets,
      onSuccess: () => {
        if (contentJob.isBookmarked) {
          addBookmarkedItem(contentJob, "job", bookmarkUserIdentifiers.value);
        }
      },
    });
  };

  const refresh = async () => {
    await Promise.all([
      refreshProfile(),
      refreshVacancies(),
      refreshBookmarks(),
    ]);
  };

  return {
    companyId,
    company,
    webLinks,
    isOwner,
    loading,
    companyTab,
    loadingCompanyPosts,
    companyPosts,
    companyBookmarkedPosts,
    companyBookmarkedJobs,
    currentUserId,
    showReportCompanyModal,
    isPdfModalOpen,
    activePreviewUrl,
    activePreviewName,
    previewCompanyDoc,
    isBookmarked,
    toggleLike,
    toggleBookmark,
    toggleJobLike,
    toggleJobBookmark,
    sharePost,
    shareJob,
    refresh,
    isConfirmOpen,
    isConfirming,
    confirmTitle,
    confirmMessage,
    confirmConfirmText,
    confirmCancelText,
    confirmIcon,
    confirmVariant,
    closeConfirm,
    handleConfirm,
  };
};
