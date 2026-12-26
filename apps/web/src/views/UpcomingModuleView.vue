<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { CalendarClock } from '@lucide/vue'
import BaseButton from '@/components/ui/BaseButton.vue'

defineProps<{
  title: string
  phase: string
  description: string
}>()
</script>

<template>
  <div class="space-y-4">
    <div>
      <p class="text-[11px] font-semibold uppercase tracking-wider text-accent">{{ phase }}</p>
      <h1 class="mt-0.5 text-lg font-semibold text-navy">{{ title }}</h1>
    </div>

    <div class="rounded-[8px] border border-dashed border-border-strong bg-surface p-6">
      <div class="flex items-start gap-3">
        <CalendarClock :size="20" :stroke-width="1.75" class="mt-0.5 shrink-0 text-subtle" />
        <div>
          <h2 class="text-sm font-semibold text-ink">Belum Diimplementasikan pada Fase 1</h2>
          <p class="mt-1 max-w-2xl text-[13px] text-muted">{{ description }}</p>
          <p class="mt-2 text-xs text-muted">
            Sesuai rencana pengembangan bertahap, halaman ini sengaja tidak menampilkan data
            tiruan agar tidak menyerupai fitur yang sudah aktif.
          </p>
          <div class="mt-4 flex flex-wrap gap-2">
            <RouterLink to="/dashboard">
              <BaseButton variant="secondary" size="sm">Kembali ke Dashboard</BaseButton>
            </RouterLink>
            <RouterLink to="/ponds">
              <BaseButton variant="ghost" size="sm">Lihat Data Kolam</BaseButton>
            </RouterLink>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
