import { describe, it, expect, vi, beforeEach } from "vitest";
import { ref } from "vue";
import {
  useCvGenerator,
  CV_COLOR_THEMES,
  QUICK_STAR_VERBS,
  getCvBaseFontSize,
  hasActionVerb,
  appendActionVerb,
  waitForElementAssets,
  resolveCvPrintTarget,
  cleanupNativePrintRoot,
  sanitizePdfCloneNode,
  sanitizePdfCloneEachNode,
  buildLetterPdfFromCanvas,
  PRINT_ROOT_ID,
} from "./useCvGenerator";

// Setup global mocks for Nuxt auto-imports
const mockShowSuccess = vi.fn();
const mockShowError = vi.fn();
const mockUploadFile = vi.fn();
const mockFetch = vi.fn();
const mockWindowPrint = vi.fn();

vi.mock("~/stores/upload", () => ({
  useUploadStore: () => ({
    uploadFile: mockUploadFile,
  }),
}));

vi.mock("~/composables/useAppFeedback", () => ({
  useAppFeedback: () => ({
    showSuccess: mockShowSuccess,
    showError: mockShowError,
  }),
}));

// Mock modern-screenshot & jspdf (Option A Blob pipeline)
const mockDomToCanvas = vi.fn();
const mockSetProperties = vi.fn();
const mockAddPage = vi.fn();
const mockAddImage = vi.fn();
const mockPdfOutput = vi.fn();

let currentPdfInstance: any;
const mockJsPdfCtor = vi.fn(function () {
  return currentPdfInstance;
});

vi.mock("modern-screenshot", () => ({
  domToCanvas: (...args: any[]) => mockDomToCanvas(...args),
}));

vi.mock("jspdf", () => ({
  jsPDF: mockJsPdfCtor,
}));

// Nuxt globals
(globalThis as any).ref = ref;
(globalThis as any).useRuntimeConfig = () => ({
  public: { apiUrl: "https://api.jobnet.test" },
});
(globalThis as any).$fetch = mockFetch;

describe("useCvGenerator & RF-123 Anonymous Mode", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanupNativePrintRoot("JobNet Test");

    currentPdfInstance = {
      internal: {
        pageSize: {
          getWidth: () => 215.9,
          getHeight: () => 279.4,
        },
      },
      setProperties: mockSetProperties,
      addPage: mockAddPage,
      addImage: mockAddImage,
      output: mockPdfOutput,
    };

    mockPdfOutput.mockReturnValue(
      new Blob(["mock-pdf"], { type: "application/pdf" }),
    );

    const mockCapturedCanvas = document.createElement("canvas");
    mockCapturedCanvas.width = 1632;
    mockCapturedCanvas.height = 2108;
    mockDomToCanvas.mockResolvedValue(mockCapturedCanvas);

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () =>
        ({
          fillStyle: "#ffffff",
          fillRect: vi.fn(),
          drawImage: vi.fn(),
        }) as any,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:image/jpeg;base64,/9j/mock",
    );

    Object.defineProperty(window, "print", {
      configurable: true,
      writable: true,
      value: mockWindowPrint,
    });
  });

  describe("CV_COLOR_THEMES", () => {
    it("should export valid preconfigured color themes", () => {
      expect(CV_COLOR_THEMES.length).toBeGreaterThanOrEqual(6);
      const harvardOrIndigo = CV_COLOR_THEMES.find(
        (t) => t.id === "indigo-jobnet",
      );
      expect(harvardOrIndigo).toBeDefined();
      expect(harvardOrIndigo?.primary).toBe("#4f46e5");
    });
  });

  describe("normalizeProfileToCvData", () => {
    const { normalizeProfileToCvData } = useCvGenerator();

    it("should correctly normalize a complete profile in standard mode", () => {
      const mockProfile: any = {
        nombre: "Ana Gómez",
        tituloProfesional: "Senior Frontend Engineer",
        email: "ana@ejemplo.com",
        telefono: "+52 55 1234 5678",
        ubicacion: "Guadalajara, Jalisco, México",
        biografia: "Desarrolladora apasionada por Vue y Nuxt.",
        fotoPerfil: "https://jobnet.test/photo.jpg",
        habilidades: ["Vue.js", "TypeScript", "Tailwind CSS"],
        idiomas: ["Español", "Inglés"],
        educacion: [
          {
            institucion: "ITESM",
            titulo: "Ingeniería en Software",
            periodo: "2018-2022",
          },
        ],
        experiencia: [
          {
            empresa: "Tech Corp",
            puesto: "Lead Dev",
            periodo: "2022-Presente",
          },
        ],
        links: [{ label: "GitHub", url: "https://github.com/anagomez" }],
      };

      const result = normalizeProfileToCvData(mockProfile);

      expect(result.name).toBe("Ana Gómez");
      expect(result.title).toBe("Senior Frontend Engineer");
      expect(result.email).toBe("ana@ejemplo.com");
      expect(result.phone).toBe("+52 55 1234 5678");
      expect(result.location).toBe("Guadalajara, Jalisco, México");
      expect(result.bio).toBe("Desarrolladora apasionada por Vue y Nuxt.");
      expect(result.photoUrl).toBe("https://jobnet.test/photo.jpg");
      expect(result.skills).toEqual(["Vue.js", "TypeScript", "Tailwind CSS"]);
      expect(result.links).toHaveLength(1);
      expect(result.links[0]!.label).toBe("GitHub");
    });

    it("should map profile settings education (grado, anioInicio, anioGraduacion, enCurso) and experience (organización, fechaInicio, fechaFin, actualmente)", () => {
      const mockProfile: any = {
        nombre: "Luis Pérez",
        educacion: [
          {
            grado: "Ingeniería en Sistemas",
            institucion: "IPN",
            anioInicio: 2017,
            anioGraduacion: 2021,
            enCurso: false,
          },
          {
            grado: "Maestría en IA",
            institucion: "UNAM",
            anioInicio: 2024,
            enCurso: true,
          },
        ],
        experiencia: [
          {
            puesto: "Frontend Dev",
            organización: "Acme MX",
            fechaInicio: "2021-06",
            fechaFin: "2023-12",
            actualmente: false,
            descripcion: "Desarrollo en Vue 3",
          },
          {
            puesto: "Tech Lead",
            organizacion: "JobNet",
            fechaInicio: "2024-01",
            actualmente: true,
          },
        ],
      };

      const result = normalizeProfileToCvData(mockProfile);

      expect(result.education).toEqual([
        {
          titulo: "Ingeniería en Sistemas",
          grado: "Ingeniería en Sistemas",
          institucion: "IPN",
          anioInicio: 2017,
          anioGraduacion: 2021,
          enCurso: false,
          periodo: "2017 - 2021",
          descripcion: "",
        },
        {
          titulo: "Maestría en IA",
          grado: "Maestría en IA",
          institucion: "UNAM",
          anioInicio: 2024,
          anioGraduacion: "",
          enCurso: true,
          periodo: "2024 - En curso",
          descripcion: "",
        },
      ]);

      expect(result.experience).toEqual([
        {
          puesto: "Frontend Dev",
          empresa: "Acme MX",
          organización: "Acme MX",
          fechaInicio: "2021-06",
          fechaFin: "2023-12",
          actualmente: false,
          periodo: "2021-06 - 2023-12",
          descripcion: "Desarrollo en Vue 3",
        },
        {
          puesto: "Tech Lead",
          empresa: "JobNet",
          organización: "JobNet",
          fechaInicio: "2024-01",
          fechaFin: "",
          actualmente: true,
          periodo: "2024-01 - Presente",
          descripcion: "",
        },
      ]);
    });

    it("should handle location as an object and enlacesWeb as an object in standard mode", () => {
      const mockProfile: any = {
        name: "Carlos Ruiz",
        titular: "Backend Architect",
        correo: "carlos@test.com",
        telefonoContacto: "555-9876",
        ubicacion: { city: "Monterrey", pais: "México" },
        descripcion: "Arquitecto de microservicios.",
        avatarUrl: "https://jobnet.test/carlos.jpg",
        skills: ["Node.js", "DynamoDB"],
        enlacesWeb: {
          Portfolio: "https://carlos.dev",
        },
      };

      const result = normalizeProfileToCvData(mockProfile);

      expect(result.name).toBe("Carlos Ruiz");
      expect(result.title).toBe("Backend Architect");
      expect(result.location).toBe("Monterrey, México");
      expect(result.links).toEqual([
        { label: "Portfolio", url: "https://carlos.dev" },
      ]);
    });

    it("should fallback to fallbackUser or defaults when fields are missing", () => {
      const emptyProfile: any = {};
      const fallbackUser = {
        name: "User Fallback",
        email: "fallback@jobnet.test",
        image: "https://jobnet.test/avatar.png",
      };

      const result = normalizeProfileToCvData(emptyProfile, fallbackUser);

      expect(result.name).toBe("User Fallback");
      expect(result.email).toBe("fallback@jobnet.test");
      expect(result.photoUrl).toBe("https://jobnet.test/avatar.png");
      expect(result.title).toBe("Profesional");
      expect(result.location).toBe("México");
    });

    describe("RF-123 Modo Anónimo", () => {
      it("should deliberately omit photo, real name, email, phone, and links", () => {
        const fullProfile: any = {
          id: "usr-987654321",
          nombre: "Laura Méndez",
          tituloProfesional: "Especialista en Ciberseguridad",
          email: "laura.mendez@empresa.com",
          telefono: "55 9999 8888",
          ubicacion: "Colonia Roma, Ciudad de México, México",
          biografia: "Experta en ethical hacking.",
          fotoPerfil: "https://jobnet.test/laura.jpg",
          habilidades: ["CISSP", "Penetration Testing"],
          links: [
            { label: "LinkedIn", url: "https://linkedin.com/in/laura-mendez" },
          ],
        };

        const result = normalizeProfileToCvData(fullProfile, undefined, {
          anonymousMode: true,
          anonymousId: "usr-987654321",
        });

        // RF-123 Verifications
        expect(result.name).toBe("Candidato #654321"); // Masked with short ID
        expect(result.photoUrl).toBe(""); // Photo omitted
        expect(result.email).toBe(""); // Email omitted to prevent identification
        expect(result.phone).toBe(""); // Phone omitted
        expect(result.links).toEqual([]); // External links omitted
        expect(result.location).toBe("México"); // Sanitized to general country/region

        // Skills, bio, and title must remain intact for unbiased evaluation
        expect(result.title).toBe("Especialista en Ciberseguridad");
        expect(result.bio).toBe("Experta en ethical hacking.");
        expect(result.skills).toEqual(["CISSP", "Penetration Testing"]);
      });

      it("should sanitize object location to country in anonymous mode", () => {
        const profile: any = {
          id: "usr-12",
          ubicacion: { city: "Zapopan", pais: "México" },
        };

        const result = normalizeProfileToCvData(profile, undefined, {
          anonymousMode: true,
        });

        expect(result.name).toBe("Candidato #USR-12");
        expect(result.location).toBe("México");
      });

      it("should fallback to ANON when no ID is provided in anonymous mode", () => {
        const profile: any = {};

        const result = normalizeProfileToCvData(profile, undefined, {
          anonymousMode: true,
        });

        expect(result.name).toBe("Candidato #ANON");
      });
    });
  });

  describe("generatePdfBlob & metadata sanitization (Option A)", () => {
    const { generatePdfBlob } = useCvGenerator();

    it("should generate a blob and set sanitized PDF properties when metadata is provided", async () => {
      const dummyElement = document.createElement("div");
      const blob = await generatePdfBlob(dummyElement, "CV_Anonimo.pdf", {
        title: "Curriculum Vitae Anónimo",
        author: "JobNet Anonymous System",
        subject: "Postulación Imparcial",
      });

      expect(blob).toBeInstanceOf(Blob);
      expect(mockDomToCanvas).toHaveBeenCalledWith(
        dummyElement,
        expect.objectContaining({
          width: 816,
          height: 1054,
          scale: 2,
          backgroundColor: "#ffffff",
        }),
      );
      expect(mockSetProperties).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Curriculum Vitae Anónimo",
          author: "JobNet Anonymous System",
          subject: "Postulación Imparcial",
          creator: "JobNet Dynamic CV Builder",
        }),
      );
    });

    it("should throw error when called on server without window", async () => {
      const originalWindow = (globalThis as any).window;
      // @ts-ignore
      delete (globalThis as any).window;
      const dummy = document.createElement("div");
      await expect(generatePdfBlob(dummy)).rejects.toThrow(
        "PDF generation is only supported in browser client.",
      );
      (globalThis as any).window = originalWindow;
    });

    it("should generate blob with defaults and without pdfMeta", async () => {
      const dummy = document.createElement("div");
      const blob = await generatePdfBlob(dummy);
      expect(blob).toBeInstanceOf(Blob);
      expect(mockSetProperties).not.toHaveBeenCalled();
    });

    it("should handle pdf instance without setProperties or internal pageSize gracefully", async () => {
      currentPdfInstance = {
        addPage: mockAddPage,
        addImage: mockAddImage,
        output: mockPdfOutput,
      };
      const dummy = document.createElement("div");
      const blob = await generatePdfBlob(dummy, "test.pdf", { title: "Test" });
      expect(blob).toBeInstanceOf(Blob);
    });

    it("should fallback to default metadata strings when empty strings are passed in pdfMeta", async () => {
      const dummy = document.createElement("div");
      await generatePdfBlob(dummy, "test.pdf", {
        title: "",
        author: "",
        subject: "",
      });
      expect(mockSetProperties).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Curriculum Vitae",
          author: "JobNet Platform",
          subject: "CV Profesional",
          creator: "JobNet Dynamic CV Builder",
        }),
      );
    });

    it("should resolve .cv-letter-page child and use explicit unscaled dimensions when available", async () => {
      const wrapper = document.createElement("div");
      const page = document.createElement("div");
      page.className = "cv-letter-page";
      Object.defineProperty(page, "offsetWidth", { value: 820 });
      Object.defineProperty(page, "scrollHeight", { value: 1120 });
      wrapper.appendChild(page);

      const blob = await generatePdfBlob(wrapper, "Exact.pdf");
      expect(blob).toBeInstanceOf(Blob);
      expect(mockDomToCanvas).toHaveBeenCalledWith(
        page,
        expect.objectContaining({ width: 820, height: 1120 }),
      );
    });

    it("should fall back to offsetHeight when scrollHeight is 0", async () => {
      const page = document.createElement("div");
      page.className = "cv-letter-page";
      Object.defineProperty(page, "offsetWidth", { value: 816 });
      Object.defineProperty(page, "scrollHeight", { value: 0 });
      Object.defineProperty(page, "offsetHeight", { value: 1060 });

      await generatePdfBlob(page, "FallbackHeight.pdf");
      expect(mockDomToCanvas).toHaveBeenCalledWith(
        page,
        expect.objectContaining({ width: 816, height: 1060 }),
      );
    });
  });

  describe("downloadPdf (Direct Carta PDF Download)", () => {
    const { downloadPdf } = useCvGenerator();

    it("should throw error when called on server without window", async () => {
      const originalWindow = (globalThis as any).window;
      // @ts-ignore
      delete (globalThis as any).window;
      const dummy = document.createElement("div");
      await expect(downloadPdf(dummy)).rejects.toThrow(
        "PDF generation is only supported in browser client.",
      );
      (globalThis as any).window = originalWindow;
    });

    it("should generate and trigger direct download with default filename without opening window.print", async () => {
      const createObjectURLSpy = vi
        .spyOn(URL, "createObjectURL")
        .mockReturnValue("blob:mock-cv-url");
      const revokeObjectURLSpy = vi
        .spyOn(URL, "revokeObjectURL")
        .mockImplementation(() => {});
      const clickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(() => {});

      const dummyElement = document.createElement("div");
      dummyElement.className = "cv-letter-page";

      await downloadPdf(dummyElement);

      expect(mockWindowPrint).not.toHaveBeenCalled();
      expect(mockDomToCanvas).toHaveBeenCalledTimes(1);
      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:mock-cv-url");
      expect(mockShowSuccess).toHaveBeenCalledWith(
        "CV Descargado",
        expect.stringContaining("tamaño Carta"),
        expect.any(Number),
      );

      createObjectURLSpy.mockRestore();
      revokeObjectURLSpy.mockRestore();
      clickSpy.mockRestore();
    });

    it("should download standard PDF with candidate name in filename", async () => {
      const createObjectURLSpy = vi
        .spyOn(URL, "createObjectURL")
        .mockReturnValue("blob:mock-cv-url");
      const revokeObjectURLSpy = vi
        .spyOn(URL, "revokeObjectURL")
        .mockImplementation(() => {});
      let downloadedName = "";
      const clickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(function (this: HTMLAnchorElement) {
          downloadedName = this.download;
        });

      const dummyElement = document.createElement("div");
      await downloadPdf(dummyElement, "María López", false);

      expect(mockWindowPrint).not.toHaveBeenCalled();
      expect(downloadedName).toBe("CV_María_López_Carta.pdf");
      expect(mockShowSuccess).toHaveBeenCalledWith(
        "CV Descargado",
        expect.stringContaining("tamaño Carta"),
        expect.any(Number),
      );

      createObjectURLSpy.mockRestore();
      revokeObjectURLSpy.mockRestore();
      clickSpy.mockRestore();
    });

    it("should download anonymous PDF with sanitized filename and impartial feedback (RF-123)", async () => {
      const createObjectURLSpy = vi
        .spyOn(URL, "createObjectURL")
        .mockReturnValue("blob:mock-cv-url");
      const revokeObjectURLSpy = vi
        .spyOn(URL, "revokeObjectURL")
        .mockImplementation(() => {});
      let downloadedName = "";
      const clickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(function (this: HTMLAnchorElement) {
          downloadedName = this.download;
        });

      const dummyElement = document.createElement("div");
      await downloadPdf(dummyElement, "María López", true);

      expect(mockWindowPrint).not.toHaveBeenCalled();
      expect(downloadedName).toBe("CV_Anonimo_Carta.pdf");
      expect(mockShowSuccess).toHaveBeenCalledWith(
        "CV Anónimo Descargado",
        expect.stringContaining("Modo Anónimo"),
        expect.any(Number),
      );

      createObjectURLSpy.mockRestore();
      revokeObjectURLSpy.mockRestore();
      clickSpy.mockRestore();
    });

    it("handles errors during PDF generation gracefully without leaking object URLs", async () => {
      const revokeObjectURLSpy = vi
        .spyOn(URL, "revokeObjectURL")
        .mockImplementation(() => {});
      const badEl = {
        querySelector: () => {
          throw new Error("Capture target failure");
        },
      } as unknown as HTMLElement;

      await expect(downloadPdf(badEl, "Ana", false)).rejects.toThrow(
        "Capture target failure",
      );
      expect(revokeObjectURLSpy).not.toHaveBeenCalled();
      revokeObjectURLSpy.mockRestore();
    });
  });

  describe("uploadCvToProfile", () => {
    const { uploadCvToProfile } = useCvGenerator();

    it("should successfully upload anonymous CV with default name", async () => {
      mockUploadFile.mockResolvedValue({
        success: true,
        url: "https://s3.aws.com/resumes/CV_Anonimo.pdf",
      });
      mockFetch.mockResolvedValue({ ok: true });

      const dummyElement = document.createElement("div");
      const res = await uploadCvToProfile(
        dummyElement,
        "user-123",
        undefined,
        true,
      );

      expect(res.success).toBe(true);
      expect(mockShowSuccess).toHaveBeenCalledWith(
        "CV Anónimo Guardado",
        expect.stringContaining("Modo Anónimo"),
        expect.any(Number),
      );
    });

    it("should successfully upload anonymous CV and update profile (RF-123)", async () => {
      mockUploadFile.mockResolvedValue({
        success: true,
        url: "https://s3.aws.com/resumes/CV_Anonimo.pdf",
      });
      mockFetch.mockResolvedValue({ ok: true });

      const dummyElement = document.createElement("div");
      const res = await uploadCvToProfile(
        dummyElement,
        "user-123",
        "María López",
        true,
      );

      expect(res.success).toBe(true);
      expect(res.url).toBe("https://s3.aws.com/resumes/CV_Anonimo.pdf");
      expect(mockShowSuccess).toHaveBeenCalledWith(
        "CV Anónimo Guardado",
        expect.stringContaining("Modo Anónimo"),
        expect.any(Number),
      );
    });

    it("should successfully upload standard CV and update profile", async () => {
      mockUploadFile.mockResolvedValue({
        success: true,
        url: "https://s3.aws.com/resumes/CV_Standard.pdf",
      });
      mockFetch.mockResolvedValue({ ok: true });

      const dummyElement = document.createElement("div");
      const res = await uploadCvToProfile(
        dummyElement,
        "user-123",
        "María López",
        false,
      );

      expect(res.success).toBe(true);
      expect(mockShowSuccess).toHaveBeenCalledWith(
        "CV Guardado",
        expect.stringContaining("currículum principal"),
        expect.any(Number),
      );
    });

    it("should handle S3 upload failure with default error message", async () => {
      mockUploadFile.mockResolvedValue({
        success: false,
      });

      const dummyElement = document.createElement("div");
      const res = await uploadCvToProfile(
        dummyElement,
        "user-123",
        "María López",
        false,
      );

      expect(res.success).toBe(false);
      expect(res.error).toBe("No se pudo subir el archivo PDF.");
      expect(mockShowError).toHaveBeenCalledWith(
        "Error al Guardar CV",
        "No se pudo subir el archivo PDF.",
      );
    });

    it("should handle unexpected exception without message", async () => {
      mockUploadFile.mockResolvedValue({
        success: true,
        url: "https://s3.aws.com/resumes/CV.pdf",
      });
      mockFetch.mockRejectedValue({});

      const dummyElement = document.createElement("div");
      const res = await uploadCvToProfile(
        dummyElement,
        "user-123",
        "María López",
        false,
      );

      expect(res.success).toBe(false);
      expect(res.error).toBe("Error al actualizar CV en el perfil.");
      expect(mockShowError).toHaveBeenCalledWith(
        "Error",
        "Error al actualizar CV en el perfil.",
      );
    });
  });

  describe("additional edge case branches", () => {
    const { normalizeProfileToCvData } = useCvGenerator();

    it("should cover links labels, titular, sector, biografia fallbacks", () => {
      const p1: any = {
        links: [
          null,
          { url: "" },
          { nombre: "Mi Web", url: "https://web.com" },
          { name: "Portfolio", url: "https://port.com" },
          { url: "https://onlyurl.com" },
        ],
        sector: "Tecnología",
        bio: "Bio texto",
        avatar: "https://img.com/avatar.jpg",
      };
      const res1 = normalizeProfileToCvData(p1);
      expect(res1.links).toHaveLength(3);
      expect(res1.title).toBe("Tecnología");
      expect(res1.bio).toBe("Bio texto");
      expect(res1.photoUrl).toBe("https://img.com/avatar.jpg");

      const p2: any = {
        puestoDeseado: "Frontend",
        resumenProfesional: "Resumen texto",
        enlacesWeb: {
          Valid: "https://valid.com",
          Invalid: 12345,
        },
      };
      const res2 = normalizeProfileToCvData(p2);
      expect(res2.title).toBe("Frontend");
      expect(res2.bio).toBe("Resumen texto");
      expect(res2.links).toEqual([
        { label: "Valid", url: "https://valid.com" },
      ]);

      // Anonymous location without pais in object
      const p3: any = {
        ubicacion: { city: "Colima" },
      };
      const res3 = normalizeProfileToCvData(p3, undefined, {
        anonymousMode: true,
      });
      expect(res3.location).toBe("México");

      // Anonymous location as string without comma
      const p4: any = {
        ubicacion: "Argentina",
      };
      const res4 = normalizeProfileToCvData(p4, undefined, {
        anonymousMode: true,
      });
      expect(res4.location).toBe("Argentina");

      // Anonymous location as string with empty comma split
      const p5: any = {
        ubicacion: " , ",
      };
      const res5 = normalizeProfileToCvData(p5, undefined, {
        anonymousMode: true,
      });
      expect(res5.location).toBe("México");

      // Anonymous location with falsy string
      const p6: any = {
        ubicacion: "",
      };
      const res6 = normalizeProfileToCvData(p6, undefined, {
        anonymousMode: true,
      });
      expect(res6.location).toBe("México");
    });
  });

  describe("Generación Dinámica de CV Multiformato: Plantillas y Paletas", () => {
    it("should provide exactly the 6 standardized color palettes", () => {
      expect(CV_COLOR_THEMES).toHaveLength(6);
      const paletteNames = CV_COLOR_THEMES.map((p) => p.name);
      expect(paletteNames).toEqual([
        "JobNet Indigo",
        "Slate Modern",
        "Azul Ejecutivo",
        "Verde Esmeralda",
        "Burdeos Elegante",
        "Ámbar Cálido",
      ]);
    });

    it("should mask candidate identity under alphanumeric identifier in anonymous mode", () => {
      const { normalizeProfileToCvData } = useCvGenerator();
      const profile: any = {
        id: "usr-a1b2c3d4",
        nombre: "Alejandro Morales",
        email: "alejandro@test.com",
        telefono: "+52 55 1111 2222",
        biografia: "Desarrollador Full Stack con 5 años de experiencia.",
        fotoPerfil: "https://jobnet.test/alex.png",
        skills: ["Node.js", "Vue.js", "PostgreSQL"],
      };

      const anonData = normalizeProfileToCvData(profile, undefined, {
        anonymousMode: true,
        anonymousId: "usr-a1b2c3d4",
      });

      // Debe enmascarar bajo identificador alfanumérico
      expect(anonData.name).toBe("Candidato #B2C3D4");
      // Debe omitir datos personales que puedan generar sesgos
      expect(anonData.photoUrl).toBe("");
      expect(anonData.email).toBe("");
      expect(anonData.phone).toBe("");
      // Debe conservar biografía técnica y habilidades
      expect(anonData.bio).toBe(
        "Desarrollador Full Stack con 5 años de experiencia.",
      );
      expect(anonData.skills).toEqual(["Node.js", "Vue.js", "PostgreSQL"]);
    });
  });

  describe("STAR Verbs Deduplication Helpers", () => {
    it("exports accented Spanish STAR verbs including Automaticé", () => {
      expect(QUICK_STAR_VERBS).toContain("Lideré");
      expect(QUICK_STAR_VERBS).toContain("Automaticé");
    });

    it("detects existing action verbs accent- and case-insensitively without false substring matches", () => {
      expect(hasActionVerb(undefined, "Lideré")).toBe(false);
      expect(hasActionVerb("Texto", "")).toBe(false);
      expect(hasActionVerb("• Lideré equipo de 5 devs", "Lideré")).toBe(true);
      expect(hasActionVerb("• Automaticé pipelines CI/CD", "automatice")).toBe(
        true,
      );
      expect(hasActionVerb("• Automatice pruebas E2E", "Automaticé")).toBe(
        true,
      );
      expect(hasActionVerb("• Colaboré con QA", "Lideré")).toBe(false);
    });

    it("appends verb once and prevents duplicate insertion", () => {
      const first = appendActionVerb("", "Lideré");
      expect(first).toEqual({ text: "• Lideré ", inserted: true });

      const second = appendActionVerb(first.text, "Lideré");
      expect(second).toEqual({ text: "• Lideré ", inserted: false });

      const third = appendActionVerb("• Diseñé API REST\n  ", "Automaticé");
      expect(third).toEqual({
        text: "• Diseñé API REST\n• Automaticé ",
        inserted: true,
      });

      expect(appendActionVerb(undefined, "")).toEqual({
        text: "",
        inserted: false,
      });
    });
  });

  describe("getCvBaseFontSize", () => {
    it("returns proportional base font sizes for standard and compact templates", () => {
      expect(getCvBaseFontSize("sm")).toBe("10.5px");
      expect(getCvBaseFontSize("base")).toBe("12px");
      expect(getCvBaseFontSize("lg")).toBe("13.5px");
      expect(getCvBaseFontSize()).toBe("12px");

      expect(getCvBaseFontSize("sm", true)).toBe("9.5px");
      expect(getCvBaseFontSize("base", true)).toBe("11px");
      expect(getCvBaseFontSize("lg", true)).toBe("12.5px");
      expect(getCvBaseFontSize(undefined, true)).toBe("11px");
    });
  });

  describe("PDF 1:1 Fidelity Helpers", () => {
    it("waits for document fonts and pending images before PDF capture", async () => {
      const origFonts = Object.getOwnPropertyDescriptor(document, "fonts");
      Object.defineProperty(document, "fonts", {
        configurable: true,
        value: { ready: Promise.resolve() },
      });

      const container = document.createElement("div");
      const completeImg = document.createElement("img");
      Object.defineProperty(completeImg, "complete", { value: true });

      const loadingImg = document.createElement("img");
      Object.defineProperty(loadingImg, "complete", { value: false });

      const brokenImg = document.createElement("img");
      Object.defineProperty(brokenImg, "complete", { value: false });

      container.append(completeImg, loadingImg, brokenImg);

      const pending = waitForElementAssets(container);
      loadingImg.dispatchEvent(new Event("load"));
      brokenImg.dispatchEvent(new Event("error"));
      await expect(pending).resolves.toBeUndefined();

      if (origFonts) {
        Object.defineProperty(document, "fonts", origFonts);
      } else {
        delete (document as any).fonts;
      }
    });

    it("resolves print target, normalizes cloned nodes, and cleans print host safely", () => {
      const page = document.createElement("div");
      page.className = "cv-letter-page";
      expect(resolveCvPrintTarget(page)).toBe(page);

      const wrapper = document.createElement("div");
      wrapper.appendChild(page);
      expect(resolveCvPrintTarget(wrapper)).toBe(page);

      const plain = document.createElement("div");
      expect(resolveCvPrintTarget(plain)).toBe(plain);

      page.style.margin = "20px";
      page.style.boxShadow = "0 4px 10px black";
      page.style.transform = "scale(0.75)";
      sanitizePdfCloneNode(page);
      expect(page.style.margin).toBe("0px");
      expect(page.style.boxShadow).toBe("none");
      expect(page.style.transform).toBe("none");

      // Safely ignores non-HTMLElement nodes
      sanitizePdfCloneNode(document.createTextNode("text"));

      const origDocument = globalThis.document;
      // @ts-ignore
      delete (globalThis as any).document;
      expect(() => cleanupNativePrintRoot()).not.toThrow();
      (globalThis as any).document = origDocument;
    });

    it("releases computed pixel dimensions on cloned text and layout nodes while preserving fixed elements", () => {
      const chip = document.createElement("span");
      chip.className = "px-2.5 py-0.5 whitespace-nowrap";
      chip.style.width = "28.5px";
      chip.style.inlineSize = "28.5px";
      chip.style.height = "18px";
      chip.style.blockSize = "18px";
      chip.style.fontKerning = "normal";

      const titleSpan = document.createElement("span");
      titleSpan.className = "text-xs font-bold min-w-0";
      titleSpan.style.width = "190px";
      titleSpan.style.inlineSize = "190px";
      titleSpan.style.height = "16px";
      titleSpan.style.blockSize = "16px";

      const flexRow = document.createElement("div");
      flexRow.className = "flex justify-between items-baseline gap-4";
      flexRow.style.width = "640px";
      flexRow.style.height = "16px";
      flexRow.style.blockSize = "16px";

      const dot = document.createElement("span");
      dot.className = "w-2 h-2 rounded-full";
      dot.style.width = "8px";
      dot.style.height = "8px";

      const avatar = document.createElement("img");
      avatar.style.width = "80px";
      avatar.style.height = "80px";

      const page = document.createElement("div");
      page.className = "cv-letter-page";
      page.style.width = "816px";
      page.style.height = "1056px";

      sanitizePdfCloneEachNode(chip);
      sanitizePdfCloneEachNode(titleSpan);
      sanitizePdfCloneEachNode(flexRow);
      sanitizePdfCloneEachNode(dot);
      sanitizePdfCloneEachNode(avatar);
      sanitizePdfCloneEachNode(page);
      sanitizePdfCloneEachNode(document.createTextNode("plain"));

      expect(chip.style.width).toBe("");
      expect(chip.style.inlineSize).toBe("");
      expect(chip.style.height).toBe("");
      expect(chip.style.blockSize).toBe("");
      expect(chip.style.fontKerning).toBe("auto");

      expect(titleSpan.style.width).toBe("");
      expect(titleSpan.style.inlineSize).toBe("");
      expect(titleSpan.style.height).toBe("");
      expect(titleSpan.style.blockSize).toBe("");

      expect(flexRow.style.height).toBe("");
      expect(flexRow.style.blockSize).toBe("");
      expect(flexRow.style.width).toBe("640px");

      expect(dot.style.width).toBe("8px");
      expect(dot.style.height).toBe("8px");
      expect(avatar.style.width).toBe("80px");
      expect(avatar.style.height).toBe("80px");
      expect(page.style.width).toBe("816px");
      expect(page.style.height).toBe("1056px");
    });

    it("slices single, tolerance-adjusted, and multi-page Carta PDFs cleanly via buildLetterPdfFromCanvas", () => {
      const smallOverflowCanvas = document.createElement("canvas");
      smallOverflowCanvas.width = 1632;
      // rawPxPageHeight = floor(279.4 * (1632 / 215.9)) = 2112; 2116 is within 6px tolerance -> fits 1 page
      smallOverflowCanvas.height = 2116;

      buildLetterPdfFromCanvas(mockJsPdfCtor as any, smallOverflowCanvas);
      expect(mockAddPage).not.toHaveBeenCalled();
      expect(mockAddImage).toHaveBeenCalledTimes(1);

      vi.clearAllMocks();
      const multiPageCanvas = document.createElement("canvas");
      multiPageCanvas.width = 1632;
      multiPageCanvas.height = 4200;

      buildLetterPdfFromCanvas(mockJsPdfCtor as any, multiPageCanvas);
      expect(mockAddPage).toHaveBeenCalledTimes(1);
      expect(mockAddImage).toHaveBeenCalledTimes(2);

      // Handles unavailable 2D context & zero width gracefully
      vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValueOnce(
        null,
      );
      const zeroWidthCanvas = { width: 0, height: 100 } as HTMLCanvasElement;
      const fallbackBlob = buildLetterPdfFromCanvas(
        mockJsPdfCtor as any,
        zeroWidthCanvas,
      );
      expect(fallbackBlob).toBeInstanceOf(Blob);
    });
  });
});
