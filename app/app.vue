<template>
  <div>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <ClientOnly>
      <AppProtectedModal />
      <AppFeedbackModal />
      <AppCommandPalette />
      <AppGoogleRoleNoticeModal />
      <AppTermsNoticeBanner />
    </ClientOnly>
  </div>
</template>
