import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import AppTermsContent from "./AppTermsContent.vue";

describe("AppTermsContent", () => {
  it("documents account deletion rules for strictly-Google vs linked and native accounts", () => {
    const wrapper = mount(AppTermsContent);
    const text = wrapper.text();

    expect(text).toContain("3.2 Eliminación de Cuenta");
    expect(text).toContain("correo electrónico de confirmación y despedida");
    expect(text).toContain("Google Link");
    expect(text).toContain(
      "será obligatorio ingresar la contraseña actual de JobNet",
    );
    expect(text).toContain("Google Sign-In");
    expect(text).toContain(
      "no almacena ni posee facultades técnicas para solicitar o validar la contraseña personal de Google",
    );
  });
});
