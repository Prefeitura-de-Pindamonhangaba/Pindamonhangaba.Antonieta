<template>
  <n-card class="filter-card" title="Filtros do relatório">
    <div class="filters-grid">
      <div class="filter-item">
        <label class="filter-label" for="report-start-date">Período inicial</label>
        <n-input
          id="report-start-date"
          v-model:value="startDate"
          type="date"
          :disabled="loading"
        />
      </div>

      <div class="filter-item">
        <label class="filter-label" for="report-end-date">Período final</label>
        <n-input
          id="report-end-date"
          v-model:value="endDate"
          type="date"
          :disabled="loading"
        />
      </div>

      <div class="filter-item">
        <label class="filter-label" for="report-category">Categoria (tipo de ração)</label>
        <n-select
          id="report-category"
          v-model:value="rationId"
          :options="rationOptions"
          placeholder="Todas as categorias"
          clearable
          :disabled="loading"
        />
      </div>
    </div>

    <n-alert v-if="validationError" type="error" :show-icon="false" class="filter-error">
      {{ validationError }}
    </n-alert>

    <n-space class="filter-actions" align="center">
      <n-button type="primary" :loading="loading" @click="handleSubmit">
        <template #icon>
          <n-icon><IconFilter /></n-icon>
        </template>
        Gerar relatório
      </n-button>
      <n-button :disabled="loading" @click="handleReset">
        <template #icon>
          <n-icon><IconRefresh /></n-icon>
        </template>
        Limpar filtros
      </n-button>
    </n-space>
  </n-card>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { NAlert, NButton, NCard, NIcon, NInput, NSelect, NSpace } from 'naive-ui'
import { IconFilter, IconRefresh } from '@tabler/icons-vue'
import type { ReportFilterValues } from '~/utils/reportFilters'
import { defaultReportFilters, validateReportFilters } from '~/utils/reportFilters'

const props = defineProps<{
  modelValue: ReportFilterValues
  rationTypes: { id: number; name: string }[]
  loading?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [ReportFilterValues]
  submit: [ReportFilterValues]
}>()

const validationError = ref<string | null>(null)

const startDate = computed({
  get: () => props.modelValue.startDate,
  set: (value: string) => emit('update:modelValue', { ...props.modelValue, startDate: value || '' }),
})
const endDate = computed({
  get: () => props.modelValue.endDate,
  set: (value: string) => emit('update:modelValue', { ...props.modelValue, endDate: value || '' }),
})
const rationId = computed<number | null>({
  get: () => props.modelValue.rationId,
  set: (value: number | null) => emit('update:modelValue', { ...props.modelValue, rationId: value ?? null }),
})

const rationOptions = computed(() => [
  { label: 'Todas as categorias', value: null as number | null },
  ...props.rationTypes.map(ration => ({ label: ration.name, value: ration.id as number | null })),
])

watch(
  () => [props.modelValue.startDate, props.modelValue.endDate, props.modelValue.rationId],
  () => { validationError.value = null },
)

function handleSubmit() {
  const error = validateReportFilters(props.modelValue)
  validationError.value = error
  if (error) return
  emit('submit', { ...props.modelValue })
}

function handleReset() {
  validationError.value = null
  const defaults = defaultReportFilters()
  emit('update:modelValue', defaults)
  emit('submit', { ...defaults })
}
</script>

<style scoped>
.filters-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.filter-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.filter-label {
  font-size: 13px;
  color: #555;
}

.filter-error {
  margin-top: 12px;
}

.filter-actions {
  margin-top: 16px;
}

@media (max-width: 900px) {
  .filters-grid {
    grid-template-columns: 1fr;
  }
}
</style>
