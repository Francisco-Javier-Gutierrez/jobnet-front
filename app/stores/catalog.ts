import { defineStore } from "pinia";
import { extractApiErrorMessage } from "~/utils/apiError";
import { getAuthHeaders } from "~/composables/useApiClient";

export interface CatalogItem {
  id: string;
  name: string;
  category: "Habilidad" | "Sector";
  createdAt: string;
}

export const useCatalogStore = defineStore("catalog", {
  state: () => ({
    items: [] as CatalogItem[],
    loaded: false,
    pendingSuggestionsQueue: [] as { name: string; category: string }[],
    isProcessingQueue: false,
  }),
  getters: {
    skills: (state) =>
      state.items
        .filter((item) => item.category === "Habilidad")
        .sort((a, b) => a.name.localeCompare(b.name)),
    sectors: (state) =>
      state.items
        .filter((item) => item.category === "Sector")
        .sort((a, b) => a.name.localeCompare(b.name)),
  },
  actions: {
    async fetchCatalog() {
      const config = useRuntimeConfig();
      try {
        const data = await $fetch<CatalogItem[]>(
          `${config.public.apiUrl}/catalog`,
          { headers: getAuthHeaders() },
        );
        if (Array.isArray(data)) {
          this.items = data;
        } else {
          this.items = [];
        }
        this.loaded = true;
      } catch (error) {
        console.warn("Could not fetch catalog items:", error);
        this.items = [];
        this.loaded = true;
      }
    },

    async addItem(
      name: string,
      category: "Habilidad" | "Sector",
    ): Promise<{ success: boolean; error?: string }> {
      const cleanName = name.trim();
      if (!cleanName) {
        return { success: false, error: "El nombre no puede estar vacío" };
      }

      const duplicate = this.items.some(
        (item) =>
          item.category === category &&
          item.name.toLowerCase() === cleanName.toLowerCase(),
      );

      if (duplicate) {
        return {
          success: false,
          error: `Ya existe este ${category.toLowerCase()} en el catálogo`,
        };
      }

      const config = useRuntimeConfig();
      try {
        const response = await $fetch<CatalogItem>(
          `${config.public.apiUrl}/catalog`,
          {
            method: "POST",
            headers: getAuthHeaders(),
            body: { name: cleanName, category },
          },
        );
        this.items.push(response);
        return { success: true };
      } catch (error: unknown) {
        return {
          success: false,
          error: extractApiErrorMessage(
            error,
            "No se pudo agregar el elemento al catálogo. Intenta de nuevo.",
          ),
        };
      }
    },

    async suggestSkill(
      name: string,
    ): Promise<{ success: boolean; error?: string }> {
      return this.suggestItem(name, "Habilidad");
    },

    async suggestSector(
      name: string,
    ): Promise<{ success: boolean; error?: string }> {
      return this.suggestItem(name, "Sector");
    },

    async suggestItem(
      name: string,
      category: "Habilidad" | "Sector" = "Habilidad",
    ): Promise<{ success: boolean; error?: string }> {
      const cleanName = name.trim();
      if (!cleanName) {
        return { success: false, error: "El nombre no puede estar vacío" };
      }

      this.pendingSuggestionsQueue.push({ name: cleanName, category });
      this.processQueue();
      return { success: true };
    },

    async processQueue() {
      if (this.isProcessingQueue || this.pendingSuggestionsQueue.length === 0)
        return;
      this.isProcessingQueue = true;
      const config = useRuntimeConfig();

      while (this.pendingSuggestionsQueue.length > 0) {
        const item = this.pendingSuggestionsQueue[0];
        try {
          await $fetch(`${config.public.apiUrl}/moderator/skills/suggestions`, {
            method: "POST",
            headers: getAuthHeaders(),
            body: item,
          });
          this.pendingSuggestionsQueue.shift();
        } catch (error) {
          console.error(
            "Error processing suggestion queue, will retry later",
            error,
          );
          setTimeout(() => {
            this.isProcessingQueue = false;
            this.processQueue();
          }, 5000);
          return;
        }
      }
      this.isProcessingQueue = false;
    },

    async updateItem(
      id: string,
      newName: string,
    ): Promise<{ success: boolean; error?: string }> {
      const cleanName = newName.trim();
      if (!cleanName) {
        return { success: false, error: "El nombre no puede estar vacío" };
      }

      const itemIndex = this.items.findIndex((item) => item.id === id);
      if (itemIndex === -1) {
        return { success: false, error: "Elemento no encontrado" };
      }

      const item = this.items[itemIndex];
      if (!item) {
        return { success: false, error: "Elemento no encontrado" };
      }
      const duplicate = this.items.some(
        (other) =>
          other.id !== id &&
          other.category === item.category &&
          other.name.toLowerCase() === cleanName.toLowerCase(),
      );

      if (duplicate) {
        return {
          success: false,
          error: `Ya existe otro ${item.category.toLowerCase()} con ese nombre`,
        };
      }

      const config = useRuntimeConfig();
      try {
        const response = await $fetch<CatalogItem>(
          `${config.public.apiUrl}/catalog/${id}`,
          {
            method: "PUT",
            headers: getAuthHeaders(),
            body: { name: cleanName },
          },
        );
        item.name = response.name;
        return { success: true };
      } catch (error: unknown) {
        return {
          success: false,
          error: extractApiErrorMessage(
            error,
            "No se pudo actualizar el elemento del catálogo. Intenta de nuevo.",
          ),
        };
      }
    },

    async deleteItem(id: string): Promise<boolean> {
      const config = useRuntimeConfig();
      try {
        await $fetch(`${config.public.apiUrl}/catalog/${id}`, {
          method: "DELETE",
          headers: getAuthHeaders(),
        });
        this.items = this.items.filter((item) => item.id !== id);
        return true;
      } catch (error: unknown) {
        console.warn("No se pudo eliminar el elemento del catálogo:", error);
        return false;
      }
    },
  },
});
