<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { Lock } from '@lucide/vue'
import BaseButton from '@/components/ui/BaseButton.vue'
</script>

<template>
  <div class="card-surface mx-auto max-w-lg p-6">
    <div class="flex items-center gap-2.5 text-brand">
      <Lock :size="18" :stroke-width="1.75" />
      <h1 class="text-base font-semibold">Akses Dibatasi</h1>
    </div>
    <p class="mt-2 text-[13px] text-muted">
      Halaman ini hanya tersedia untuk peran <strong>Pemilik</strong>. Hubungi pemilik farm jika Anda memerlukan akses tambahan.
    </p>
    <div class="mt-5">
      <RouterLink to="/dashboard">
        <BaseButton variant="primary" size="sm">Kembali ke Dashboard</BaseButton>
      </RouterLink>
    </div>
  </div>
</template>
