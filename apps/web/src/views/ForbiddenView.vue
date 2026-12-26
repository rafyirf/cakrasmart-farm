<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { Lock } from '@lucide/vue'
import BaseButton from '@/components/ui/BaseButton.vue'
</script>

<template>
  <div class="mx-auto max-w-lg rounded-md border border-border bg-surface p-6">
    <div class="flex items-center gap-2.5 text-navy">
      <Lock :size="18" :stroke-width="1.75" />
      <h1 class="text-base font-semibold">Akses Dibatasi</h1>
    </div>
    <p class="mt-2 text-[13px] text-muted">
      Halaman ini hanya tersedia untuk peran <strong>Pemilik (Owner)</strong>. Kebijakan keamanan
      server (RLS) juga membatasi akses data sensitif dan keuangan bagi akun Operator.
    </p>
    <div class="mt-5">
      <RouterLink to="/dashboard">
        <BaseButton variant="primary" size="sm">Kembali ke Dashboard</BaseButton>
      </RouterLink>
    </div>
  </div>
</template>
