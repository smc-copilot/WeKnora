<template>
  <div
    class="knowledge-embed-shell"
    data-weknora-app="knowledge-embed"
    data-testid="knowledge-embed-layout"
    ref="dropzone"
  >
    <div v-if="isRouterAlive" class="knowledge-embed-outlet">
      <RouterView />
    </div>
    <div class="upload-mask" v-show="ismask">
      <UploadMask />
    </div>
    <UploadTasksPanel />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick, provide } from 'vue'
import { useRoute } from 'vue-router'
import { MessagePlugin } from 'tdesign-vue-next'
import { useI18n } from 'vue-i18n'
import UploadMask from '@/components/upload-mask.vue'
import UploadTasksPanel from '@/components/upload-tasks/UploadTasksPanel.vue'
import { getKnowledgeBaseById } from '@/api/knowledge-base/index'
import { collectDroppedFiles } from '@/views/platform/collectDroppedFiles'

const route = useRoute()
const { t } = useI18n()
const ismask = ref(false)
const isRouterAlive = ref(true)

const reloadApp = () => {
  isRouterAlive.value = false
  nextTick(() => {
    isRouterAlive.value = true
  })
}
provide('app:reload', reloadApp)

let dragCounter = 0

const getCurrentKbId = (): string | null => {
  return (route.params as { kbId?: string })?.kbId || null
}

const checkKnowledgeBaseInitialization = async (): Promise<boolean> => {
  const currentKbId = getCurrentKbId()
  if (!currentKbId) {
    MessagePlugin.error(t('knowledgeBase.missingId'))
    return false
  }
  try {
    const kbResponse = await getKnowledgeBaseById(currentKbId)
    const kb = kbResponse.data
    if (!kb.summary_model_id) {
      MessagePlugin.warning(t('knowledgeBase.notInitialized'))
      return false
    }
    const strategy = kb.indexing_strategy
    const needsEmbedding = !strategy || strategy.vector_enabled || strategy.keyword_enabled
    if (needsEmbedding && !kb.embedding_model_id) {
      MessagePlugin.warning(t('knowledgeBase.notInitialized'))
      return false
    }
    return true
  } catch {
    MessagePlugin.error(t('knowledgeBase.getInfoFailed'))
    return false
  }
}

const isFileDrag = (event: DragEvent): boolean => {
  const types = event.dataTransfer?.types
  if (!types) return false
  return Array.from(types).includes('Files')
}

const shouldHandleGlobalFileDrag = (event: DragEvent): boolean => {
  if (!isFileDrag(event)) return false
  event.preventDefault()
  const enabled = route.name === 'knowledgeBaseDetail' && !!getCurrentKbId()
  if (!enabled) {
    dragCounter = 0
    ismask.value = false
  }
  return enabled
}

const handleGlobalDragEnter = (event: DragEvent) => {
  if (!shouldHandleGlobalFileDrag(event)) return
  dragCounter++
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'all'
  ismask.value = true
}

const handleGlobalDragOver = (event: DragEvent) => {
  if (!shouldHandleGlobalFileDrag(event)) return
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
}

const handleGlobalDragLeave = (event: DragEvent) => {
  if (!shouldHandleGlobalFileDrag(event)) return
  dragCounter--
  if (dragCounter === 0) ismask.value = false
}

const handleGlobalDrop = async (event: DragEvent) => {
  if (!shouldHandleGlobalFileDrag(event)) return
  dragCounter = 0
  ismask.value = false
  const droppedFiles = await collectDroppedFiles(event)
  if (droppedFiles.length === 0) {
    MessagePlugin.warning(t('knowledgeBase.dragFileNotText'))
    return
  }
  const isInitialized = await checkKnowledgeBaseInitialization()
  if (!isInitialized) return
  window.dispatchEvent(new CustomEvent('weknora:knowledge-file-drop', {
    detail: { kbId: getCurrentKbId(), files: droppedFiles },
  }))
}

onMounted(() => {
  document.addEventListener('dragenter', handleGlobalDragEnter, true)
  document.addEventListener('dragover', handleGlobalDragOver, true)
  document.addEventListener('dragleave', handleGlobalDragLeave, true)
  document.addEventListener('drop', handleGlobalDrop, true)
})

onUnmounted(() => {
  document.removeEventListener('dragenter', handleGlobalDragEnter, true)
  document.removeEventListener('dragover', handleGlobalDragOver, true)
  document.removeEventListener('dragleave', handleGlobalDragLeave, true)
  document.removeEventListener('drop', handleGlobalDrop, true)
  dragCounter = 0
})
</script>

<style lang="less">
.knowledge-embed-shell {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  background: var(--td-bg-color-container);
}

.knowledge-embed-outlet {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.upload-mask {
  background-color: rgba(255, 255, 255, 0.8);
  position: fixed;
  width: 100%;
  height: 100%;
  z-index: 999;
  display: flex;
  justify-content: center;
  align-items: center;
}
</style>
