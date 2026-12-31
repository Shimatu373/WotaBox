<script setup>
const props = defineProps({
  id: { type: String, required: true },
  title: { type: String, required: true },
  summary: { type: String, default: '' },
  defaultOpen: { type: Boolean, default: true },
})

// The mobile shell switches visible panels and keeps their state mounted.
</script>

<template>
  <section class="card panel open" :data-wb="props.id" :aria-label="props.title">
    <div class="body">
      <div class="inner">
        <div class="content">
          <slot />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.panel {
  padding: 0;
  overflow: hidden;
}

.body {
  display: grid;
  grid-template-rows: 1fr;
}

.inner {
  overflow: hidden;
  min-height: 0;
}

.content {
  padding: 0 16px 16px;
}
</style>
