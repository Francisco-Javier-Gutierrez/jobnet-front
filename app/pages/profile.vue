<script setup lang="ts">
const { data, status } = useAuth();
const router = useRouter();

const handleRedirect = () => {
  if (status.value === "unauthenticated") {
    router.replace("/login");
    return;
  }

  if (status.value === "authenticated") {
    const user = data.value?.user;

    if (!user) {
      // No user data available — redirect to login
      router.replace("/login");
      return;
    }

    // Default to 'CANDIDATO' if tipoUsuario is not set (users without Cognito groups)
    const role = user.tipoUsuario || "CANDIDATO";
    // Use Cognito sub as primary ID, fall back to email
    const id = user.id || user.email;

    if (!id) {
      // Cannot determine user identity at all
      router.replace("/login");
      return;
    }

    if (role === "ORGANIZACION") {
      router.replace(`/company/${id}`);
    } else {
      // CANDIDATO, ADMIN, MODERATOR redirect to candidate profile page
      router.replace(`/candidate/${id}`);
    }
  }
};

onMounted(() => {
  handleRedirect();
});

watch([status, data], () => {
  handleRedirect();
});
</script>

<template>
  <div class="flex items-center justify-center min-h-screen bg-background">
    <div class="flex flex-col items-center gap-3">
      <BrandMark size="lg" />
      <span class="meridian-spinner" aria-hidden="true"></span>
      <p
        class="font-display text-sm font-semibold text-on-surface-variant dark:text-slate-300"
      >
        Cargando tu perfil...
      </p>
    </div>
  </div>
</template>
