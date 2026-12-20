<template>
  <div
    class="min-h-screen bg-background dark:bg-slate-950 text-on-background dark:text-slate-100 transition-colors duration-200 relative overflow-x-hidden lg:grid lg:grid-cols-[minmax(0,46%)_minmax(0,1fr)]"
  >
    <!-- Panel de marca Meridian (solo escritorio) -->
    <aside
      class="hidden lg:flex relative overflow-hidden flex-col justify-between p-10 xl:p-14 text-white"
      style="
        background:
          radial-gradient(
            520px 360px at 85% 12%,
            rgba(245, 158, 11, 0.38),
            transparent 62%
          ),
          radial-gradient(
            620px 420px at 12% 96%,
            rgba(34, 211, 238, 0.42),
            transparent 65%
          ),
          linear-gradient(135deg, #0b1b33 0%, #1b3fa8 52%, #0891b2 100%);
      "
      aria-label="JobNet Meridian"
    >
      <div class="relative z-10 flex items-center gap-3">
        <BrandMark size="md" />
        <div class="leading-none">
          <p class="font-display text-xl font-bold tracking-tight">JobNet</p>
          <p
            class="mt-1 text-[10px] font-bold uppercase tracking-[0.22em] text-white/70"
          >
            Meridian
          </p>
        </div>
      </div>

      <div class="relative z-10 max-w-md space-y-6">
        <span
          class="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85"
        >
          Talento · Oportunidades · Comunidad
        </span>
        <h1
          class="font-display text-4xl xl:text-[44px] font-bold leading-[1.08] tracking-tight"
        >
          Tu próxima oportunidad empieza aquí.
        </h1>
        <p class="text-sm xl:text-base leading-relaxed text-white/80">
          Conecta con empresas verificadas de todo México, postúlate en minutos
          y haz crecer tu red profesional.
        </p>
        <ul class="space-y-3 text-sm text-white/90">
          <li class="flex items-center gap-3">
            <span
              class="flex h-6 w-6 items-center justify-center rounded-full bg-white/15"
            >
              <span class="material-symbols-outlined text-[16px]">check</span>
            </span>
            Vacantes verificadas y alertas personalizadas
          </li>
          <li class="flex items-center gap-3">
            <span
              class="flex h-6 w-6 items-center justify-center rounded-full bg-white/15"
            >
              <span class="material-symbols-outlined text-[16px]">check</span>
            </span>
            Postulación con tu CV en un solo clic
          </li>
          <li class="flex items-center gap-3">
            <span
              class="flex h-6 w-6 items-center justify-center rounded-full bg-white/15"
            >
              <span class="material-symbols-outlined text-[16px]">check</span>
            </span>
            Comunidad profesional y mensajería directa
          </li>
        </ul>
      </div>

      <div class="relative z-10 flex items-center gap-6 text-white/75">
        <div>
          <p class="font-display text-2xl font-bold text-white">+1,200</p>
          <p class="text-[11px] uppercase tracking-wider">empresas activas</p>
        </div>
        <div class="h-8 w-px bg-white/20"></div>
        <div>
          <p class="font-display text-2xl font-bold text-white">100%</p>
          <p class="text-[11px] uppercase tracking-wider">
            gratis para candidatos
          </p>
        </div>
      </div>

      <div
        class="pointer-events-none absolute -right-24 top-1/3 h-72 w-72 rounded-full border border-white/10"
        aria-hidden="true"
      ></div>
      <div
        class="pointer-events-none absolute -right-10 top-1/4 h-56 w-56 rounded-full border border-white/10"
        aria-hidden="true"
      ></div>
    </aside>

    <!-- Columna de contenido -->
    <div class="relative flex min-h-screen flex-col justify-between">
      <!-- Background Ambient Glow -->
      <div
        class="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(36,80,230,0.08),transparent_45%)] dark:bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.1),transparent_50%)] pointer-events-none"
        aria-hidden="true"
      ></div>

      <!-- Header: marca en móvil + ThemeToggle -->
      <header
        class="w-full h-16 px-4 sm:px-8 flex items-center justify-between lg:justify-end relative z-20 bg-transparent"
      >
        <NuxtLink
          to="/"
          class="flex items-center gap-2 lg:hidden"
          aria-label="JobNet"
        >
          <BrandMark size="sm" />
          <span
            class="font-display text-base font-bold tracking-tight text-on-surface dark:text-slate-100"
            >JobNet</span
          >
        </NuxtLink>
        <ThemeToggle />
      </header>

      <!-- Main Auth Content Area -->
      <main
        class="flex-grow flex items-center justify-center p-4 sm:p-6 pt-0 sm:pt-0 mb-0 sm:mb-8 relative z-10"
      >
        <slot />
      </main>

      <!-- Minimal Auth Footer -->
      <footer
        class="py-3 text-center text-xs text-on-surface-variant/80 dark:text-slate-400/80 relative z-10 bg-transparent"
      >
        <p>
          © {{ new Date().getFullYear() }} JobNet · Hecho para conectar talento
          en México.
        </p>
      </footer>
    </div>
  </div>
</template>
