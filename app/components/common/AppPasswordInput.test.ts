import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import AppPasswordInput from "./AppPasswordInput.vue";

describe("AppPasswordInput", () => {
  it("renders password input hidden by default and toggles visibility on click", async () => {
    const wrapper = mount(AppPasswordInput, {
      props: {
        modelValue: "Secret123!",
      },
      attrs: {
        id: "pwd-field",
        placeholder: "Tu clave",
      },
    });

    const input = wrapper.find("input");
    const button = wrapper.find("button");

    expect(input.attributes("id")).toBe("pwd-field");
    expect(input.attributes("placeholder")).toBe("Tu clave");
    expect(input.attributes("type")).toBe("password");
    expect(button.attributes("aria-label")).toBe("Ver contraseña");
    expect(button.attributes("aria-pressed")).toBe("false");
    expect(button.text()).toContain("visibility");

    await button.trigger("click");

    expect(input.attributes("type")).toBe("text");
    expect(button.attributes("aria-label")).toBe("Ocultar contraseña");
    expect(button.attributes("aria-pressed")).toBe("true");
    expect(button.text()).toContain("visibility_off");

    await button.trigger("click");
    expect(input.attributes("type")).toBe("password");
  });

  it("emits update:modelValue when typing and applies custom inputClass", async () => {
    const wrapper = mount(AppPasswordInput, {
      props: {
        modelValue: "",
        inputClass: "custom-pwd-class",
      },
    });

    const input = wrapper.find("input");
    expect(input.classes()).toContain("custom-pwd-class");

    await input.setValue("NewPass99!");
    expect(wrapper.emitted("update:modelValue")).toEqual([["NewPass99!"]]);
  });
});
