<script setup>
import '../../components/workbench/workbench.css';

import { provide, ref } from 'vue';

import MLectureCover from '../../components/book/MLectureCover.vue';
import MLoadingMask from '../../components/feedback/MLoadingMask.vue';
import MButton from '../../components/form/MButton.vue';
import MFilePicker from '../../components/form/MFilePicker.vue';
import MInput from '../../components/form/MInput.vue';
import MSelect from '../../components/form/MSelect.vue';
import MTextarea from '../../components/form/MTextarea.vue';
import MModal from '../../components/overlay/MModal.vue';
import TypstEditorPreview from '../../components/typst/TypstEditorPreview.vue';
import WorkbenchPanel from '../../components/workbench/WorkbenchPanel.vue';
import { t } from '../../i18n.js';
import BookWorkbenchTopbar from './BookWorkbenchTopbar.vue';
import { useBookWorkbench } from './useBookWorkbench.js';

const topbarActions = ref(null);
provide('workbenchActionsTarget', topbarActions);

const {
  topbarRef,
  bookGroup,
  selectBookGroup,
  sectionPanel,
  coverInput,
  treeNodes,
  currentDirectory,
  bookTitle,
  contentsTitle,
  canBrowseOnline,
  selectedKey,
  treeLoading,
  treeErrors,
  loading,
  contentLoading,
  saving,
  createOpen,
  downloadOpen,
  importOpen,
  archiveBusy,
  selectTreeNode,
  expandTreeNode,
  refreshTree,
  addTreeNode,
  openLectureImport,
  openArchive,
  moveTreeNode,
  askRemoveTreeNode,
  summaryId,
  canManageAll,
  summaryItem,
  summaryLoading,
  summaryError,
  openManagedEditor,
  retryManageSummary,
  publicationStatus,
  revisionLabel,
  revisionStatus,
  revision,
  lecture,
  ownsContext,
  selected,
  dirty,
  canEdit,
  readOnlyMessage,
  save,
  discard,
  isArchived,
  exportLecture,
  currentUser,
  restoreLecture,
  openDeleteLecture,
  onlineConflict,
  reloadConflictedLecture,
  openDownload,
  canEditOnline,
  pendingSnapshotId,
  openSubmit,
  cover,
  coverLoading,
  changeCover,
  removeCover,
  coverError,
  loadCover,
  bookKind,
  kindLabel,
  selectedCategory,
  categories,
  animationBaseBusy,
  animationBase,
  importAnimationBase,
  animationBaseError,
  setAnimationBase,
  selectedChapter,
  sectionImportReading,
  editorBusy,
  selectSectionFiles,
  readSectionFiles,
  sectionImportOpen,
  closeSectionImport,
  confirmSectionImport,
  sectionImportItems,
  selectedSection,
  animationLoading,
  animationPackage,
  chooseAnimation,
  animationError,
  importSource,
  closeLectureImport,
  importName,
  importReading,
  importUncertain,
  readLectureImport,
  importFile,
  importSlug,
  importError,
  submitLectureImport,
  deleteLectureTarget,
  deleteStep,
  closeDeleteConfirm,
  confirmDeleteLecture,
  archiveTarget,
  archiveStep,
  closeArchiveConfirm,
  advanceArchiveConfirm,
  archiveImpact,
  submitOpen,
  closeSubmit,
  submitTarget,
  submitCountdown,
  submitDraft,
  downloadLecture,
  downloadSlug,
  leaveOpen,
  finishLeave,
  createSource,
  createLecture,
  createForm,
  removeTarget,
  treeBusy,
  confirmRemoveTreeNode
} = useBookWorkbench();
</script>

<template>
  <div class="workbench-workspace">
    <BookWorkbenchTopbar
      ref="topbarRef"
      :nodes="treeNodes"
      :directory="contentLoading ? null : currentDirectory"
      :group-id="bookGroup"
      :book-title="bookTitle"
      :contents-title="contentsTitle"
      :show-online="canBrowseOnline"
      :selected-key="selectedKey"
      :list-loading="treeLoading"
      :list-errors="treeErrors"
      :busy="contentLoading || saving || createOpen || downloadOpen || importOpen || archiveBusy"
      @select-group="selectBookGroup"
      @select="selectTreeNode"
      @expand="expandTreeNode"
      @refresh="refreshTree"
      @add="addTreeNode"
      @import="openLectureImport"
      @archive="openArchive"
      @move="moveTreeNode"
      @remove="askRemoveTreeNode"
    >
      <div
        ref="topbarActions"
        class="workbench-topbar-actions"
        :inert="archiveBusy || contentLoading"
      >
        <span
          v-if="dirty"
          class="workbench-dirty-dot"
          role="img"
          :aria-label="t('有未保存的改动')"
          :title="t('有未保存的改动')"
        ></span>
      </div>
    </BookWorkbenchTopbar>
    <main
      class="workbench-main"
      :inert="archiveBusy"
      :aria-busy="contentLoading"
    >
      <WorkbenchPanel
        v-if="summaryId != null && canManageAll"
        :inert="contentLoading"
        hide-heading
        kind="BOOK"
        :title="summaryItem?.latest_revision?.title || t('图书信息')"
        :editable="false"
      >
        <template #actions>
          <MButton
            v-if="!summaryLoading && !summaryError && summaryItem?.latest_revision"
            size="sm"
            @click="openManagedEditor"
            >{{ t('打开图书') }}</MButton
          >
        </template>
        <p
          v-if="summaryLoading"
          class="summary-note"
        >
          {{ t('正在加载图书信息…') }}
        </p>
        <p
          v-else-if="summaryError"
          class="summary-error"
          role="alert"
        >
          {{ summaryError }}
          <MButton
            size="sm"
            variant="ghost"
            @click="retryManageSummary"
            >重试</MButton
          >
        </p>
        <div
          v-else-if="summaryItem"
          class="summary-fields"
        >
          <div>
            <span>{{ t('所有者') }}</span
            ><strong>{{ summaryItem.owner_username || t('未提供') }}</strong>
          </div>
          <div>
            <span>{{ t('图书状态') }}</span
            ><strong>{{ publicationStatus(summaryItem.publication_status) }}</strong>
          </div>
          <div>
            <span>{{ t('最新版本') }}</span
            ><strong>{{ revisionLabel(summaryItem.latest_revision) }}</strong>
          </div>
          <div v-if="summaryItem.latest_revision">
            <span>{{ t('版本审核状态') }}</span
            ><strong>{{ revisionStatus(summaryItem.latest_revision.status) }}</strong>
          </div>
        </div>
      </WorkbenchPanel>
      <div
        v-else-if="revision && lecture && !ownsContext"
        class="workbench-empty"
      >
        <h2>{{ t('当前账号无法访问此编辑内容') }}</h2>
        <p>{{ t('请使用原账号重新登录，或离开后选择其他图书。') }}</p>
      </div>
      <WorkbenchPanel
        v-else-if="revision && lecture && selected.type === 'lecture'"
        :inert="contentLoading"
        hide-heading
        :dirty="dirty"
        :saving="saving || loading || createOpen"
        :editable="canEdit"
        :read-only-message="readOnlyMessage"
        @save="save"
        @reset="discard"
        :title="revision.title || lecture.slug"
        :submitted-at="revision.submitted_at || ''"
        :review-status="revision.status || ''"
        :reviewed-at="revision.reviewed_at || ''"
        :can-save="dirty"
      >
        <template #actions>
          <MButton
            v-if="!isArchived"
            size="sm"
            :mono="true"
            :disabled="saving || loading"
            @click="exportLecture"
            >{{ t('导出 JSON') }}</MButton
          >
          <MButton
            v-if="
              isArchived &&
              (currentUser?.role === 'super_admin' || lecture.lectureOwnerId === currentUser?.id)
            "
            size="sm"
            :mono="true"
            :disabled="archiveBusy || saving"
            @click="restoreLecture"
            >{{ t('恢复归档') }}</MButton
          >
          <MButton
            v-if="isArchived && currentUser?.role === 'super_admin'"
            variant="danger"
            size="sm"
            :mono="true"
            :disabled="saving || loading"
            @click="openDeleteLecture"
            >{{ t('永久删除') }}</MButton
          >
          <MButton
            v-if="onlineConflict"
            size="sm"
            :mono="true"
            :disabled="saving"
            :title="t('重新读取会放弃未保存的修改')"
            @click="reloadConflictedLecture"
            >{{ t('重新读取') }}</MButton
          >
          <MButton
            v-if="!lecture.isLocal && !isArchived"
            size="sm"
            :mono="true"
            :disabled="saving"
            @click="openDownload"
            >{{ t('下载到本地') }}</MButton
          >
          <MButton
            v-if="canEditOnline && revision.status === 'draft'"
            size="sm"
            :mono="true"
            :disabled="saving || dirty || !!pendingSnapshotId || onlineConflict"
            :title="
              t(
                dirty
                  ? '请先保存所有修改'
                  : pendingSnapshotId
                    ? '已有待审核快照'
                    : '提交已保存的草稿'
              )
            "
            @click="openSubmit"
            >{{ t(pendingSnapshotId ? '审核中' : '提交审核') }}</MButton
          >
        </template>
        <div
          class="course-panel-content"
          :inert="!canEdit"
        >
          <div class="course-layout">
            <div class="cover-field">
              <span class="cover-label">{{ t('图书封面') }}</span>
              <div class="cover-editor">
                <div
                  class="cover-preview"
                  aria-hidden="true"
                  inert
                >
                  <MLectureCover
                    :title="revision.title || t('图书封面')"
                    :image="cover"
                    :show-caption="false"
                  />
                </div>
                <div class="cover-controls">
                  <input
                    ref="coverInput"
                    class="cover-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    :disabled="!canEdit || saving || coverLoading"
                    @change="changeCover"
                  />
                  <MButton
                    size="sm"
                    :disabled="!canEdit || saving || coverLoading"
                    @click="coverInput?.click()"
                    >{{ t(cover ? '更换封面' : '选择封面') }}</MButton
                  >
                  <MButton
                    v-if="cover"
                    size="sm"
                    variant="ghost"
                    :disabled="!canEdit || saving || coverLoading"
                    @click="removeCover"
                    >{{ t('删除封面') }}</MButton
                  >
                  <span class="cover-hint">{{
                    lecture.isLocal
                      ? t('支持 JPG、PNG、WebP，最大 5 MB，选择后请保存图书')
                      : t('支持 JPG、PNG、WebP，最大 512 KB，修改后立即保存')
                  }}</span>
                  <span
                    v-if="coverError"
                    class="cover-error"
                    role="alert"
                    >{{ coverError }}
                    <button
                      type="button"
                      @click="loadCover"
                    >
                      重试
                    </button></span
                  >
                </div>
              </div>
            </div>
            <div class="course-details wb-form-grid">
              <div class="wb-span-2">
                <MInput
                  v-model="revision.title"
                  :label="t('图书名称')"
                  required
                />
              </div>
              <div class="wb-span-2">
                <MInput
                  v-model="revision.subtitle"
                  :label="t('副标题')"
                />
              </div>
              <div class="wb-span-2">
                <MSelect
                  :model-value="bookKind"
                  :label="t('图书类型')"
                  :hint="t('图书类型创建后不可修改')"
                  disabled
                  :options="[
                    {
                      value: 'lecture',
                      label: t('讲义')
                    },
                    {
                      value: 'workbook',
                      label: t('题目册')
                    }
                  ]"
                />
              </div>
              <MInput
                v-if="lecture.isLocal"
                v-model="lecture.slug"
                :label="
                  t('{kind}标识', {
                    kind: kindLabel
                  })
                "
                :hint="t('修改后图书地址会改变')"
                required
              />
              <MInput
                v-else
                :model-value="lecture.slug"
                :label="
                  t('{kind}标识', {
                    kind: kindLabel
                  })
                "
                disabled
              />
              <MSelect
                v-model="selectedCategory"
                :label="
                  t('{kind}分类', {
                    kind: kindLabel
                  })
                "
                :options="[
                  {
                    value: '',
                    label: t('未分类')
                  },
                  ...categories.map((item) => ({
                    value: String(item.id),
                    label: item.name
                  }))
                ]"
              />
              <div class="wb-span-2">
                <MTextarea
                  v-model="revision.descr"
                  :label="t('简介')"
                  :rows="3"
                />
              </div>
              <div class="wb-span-2">
                <MTextarea
                  v-model="revision.change_note"
                  :label="t('修改说明')"
                  :rows="2"
                />
              </div>
            </div>
          </div>
        </div>
        <div
          class="wb-block animation-base"
          :inert="!canEdit"
        >
          <div class="wb-block-head">
            <span class="wb-block-title">{{ t('图书动画基础资源') }}</span>
          </div>
          <p class="animation-base-hint">
            {{ t('在这里配置所有小节共用的脚本、字体和图片；播放器和数学公式依赖由平台提供。') }}
          </p>
          <MFilePicker
            :title="t(animationBaseBusy ? '正在读取动画基础包…' : '动画基础包')"
            :detail="t('共用脚本、字体与图片，最大 22 MB')"
            :action="t(animationBase.files ? '替换文件夹' : '选择文件夹')"
            directory
            :disabled="!canEdit || animationBaseBusy"
            @change="importAnimationBase"
          />
          <p
            v-if="animationBaseError"
            class="animation-base-error"
          >
            {{ animationBaseError }}
          </p>
          <details
            v-if="animationBase.files"
            class="animation-base-files"
          >
            <summary>
              {{
                t('已导入 {count} 个基础文件', {
                  count: Object.keys(animationBase.files).length
                })
              }}
            </summary>
            <ul>
              <li
                v-for="path in Object.keys(animationBase.files).sort()"
                :key="path"
              >
                {{ path }}
              </li>
            </ul>
          </details>
          <MButton
            v-if="animationBase.files"
            size="sm"
            variant="ghost"
            @click="
              setAnimationBase({
                files: null
              })
            "
            >{{ t('移除动画基础资源') }}</MButton
          >
        </div>
      </WorkbenchPanel>
      <WorkbenchPanel
        v-else-if="revision && lecture && selected.type === 'chapter' && selectedChapter"
        :inert="contentLoading"
        hide-heading
        :dirty="dirty"
        :saving="saving || loading || createOpen"
        :editable="canEdit"
        :read-only-message="readOnlyMessage"
        :submitted-at="revision.submitted_at || ''"
        :review-status="revision.status || ''"
        :reviewed-at="revision.reviewed_at || ''"
        @save="save"
        @reset="discard"
        kind="CHAPTER"
        :title="selectedChapter.title || selectedChapter.slug || t('未命名章节')"
        :can-save="dirty"
      >
        <template #actions>
          <MButton
            v-if="onlineConflict"
            size="sm"
            :mono="true"
            :disabled="saving"
            :title="t('重新读取会放弃未保存的修改')"
            @click="reloadConflictedLecture"
            >{{ t('重新读取') }}</MButton
          >
          <MButton
            v-if="!lecture.isLocal && !isArchived"
            size="sm"
            :mono="true"
            :disabled="saving"
            @click="openDownload"
            >{{ t('下载到本地') }}</MButton
          >
          <MButton
            v-if="canEditOnline && revision.status === 'draft'"
            size="sm"
            :mono="true"
            :disabled="saving || dirty || !!pendingSnapshotId || onlineConflict"
            :title="
              t(
                dirty
                  ? '请先保存所有修改'
                  : pendingSnapshotId
                    ? '已有待审核快照'
                    : '提交已保存的草稿'
              )
            "
            @click="openSubmit"
            >{{ t(pendingSnapshotId ? '审核中' : '提交审核') }}</MButton
          >
        </template>
        <div
          class="wb-block"
          :inert="!canEdit"
        >
          <div class="wb-form-grid">
            <MInput
              v-model="selectedChapter.title"
              :label="t('章节名称')"
              required
            />
            <MInput
              v-model="selectedChapter.slug"
              :label="t('章节标识')"
              :hint="t('课程内唯一')"
              required
            />
            <MInput
              v-model="selectedChapter.tag"
              :label="t('标签')"
            />
            <div class="wb-span-2">
              <MTextarea
                v-model="selectedChapter.summary"
                :label="t('摘要')"
                :rows="2"
              />
            </div>
          </div>
        </div>
        <div
          v-if="canEdit"
          class="wb-block section-import"
        >
          <div class="wb-block-head">
            <span class="wb-block-title">{{ t('批量导入小节') }}</span>
          </div>
          <MFilePicker
            :title="t('Typst 文件')"
            :detail="
              t(
                sectionImportReading
                  ? '正在读取文件…'
                  : '可选择一个或多个 .typ 文件，导入后请保存图书'
              )
            "
            accept=".typ"
            multiple
            :disabled="editorBusy || sectionImportReading"
            @choose="selectSectionFiles"
            @change="readSectionFiles"
          />
        </div>
        <MModal
          :open="sectionImportOpen"
          :title="t('批量导入小节')"
          :desc="t('请确认每个文件的小节标题和小节标识，导入后保存图书生效。')"
          width="720px"
          :confirm-text="t('添加小节')"
          :busy="editorBusy || !canEdit"
          @close="closeSectionImport"
          @confirm="confirmSectionImport"
        >
          <div class="import-list">
            <div
              v-for="item in sectionImportItems"
              :key="item.key"
              class="import-item"
            >
              <div
                class="import-filename"
                :title="item.filename"
              >
                {{ item.filename }}
              </div>
              <div class="import-fields">
                <MInput
                  v-model="item.title"
                  :label="t('小节标题')"
                  required
                />
                <MInput
                  v-model="item.slug"
                  :label="t('小节标识')"
                  :hint="t('章节内唯一')"
                  required
                />
              </div>
            </div>
          </div>
        </MModal>
      </WorkbenchPanel>
      <WorkbenchPanel
        v-else-if="revision && lecture && selected.type === 'section' && selectedSection"
        :inert="contentLoading"
        hide-heading
        :dirty="dirty"
        :saving="saving || loading || createOpen"
        :editable="canEdit"
        :read-only-message="readOnlyMessage"
        :submitted-at="revision.submitted_at || ''"
        :review-status="revision.status || ''"
        :reviewed-at="revision.reviewed_at || ''"
        @save="save"
        @reset="discard"
        kind="SECTION"
        :title="selectedSection.title || selectedSection.slug || t('未命名小节')"
        :can-save="dirty"
      >
        <template #actions>
          <MButton
            v-if="onlineConflict"
            size="sm"
            :mono="true"
            :disabled="saving"
            :title="t('重新读取会放弃未保存的修改')"
            @click="reloadConflictedLecture"
            >{{ t('重新读取') }}</MButton
          >
          <MButton
            v-if="!lecture.isLocal && !isArchived"
            size="sm"
            :mono="true"
            :disabled="saving"
            @click="openDownload"
            >{{ t('下载到本地') }}</MButton
          >
          <MButton
            v-if="canEditOnline && revision.status === 'draft'"
            size="sm"
            :mono="true"
            :disabled="saving || dirty || !!pendingSnapshotId || onlineConflict"
            :title="
              t(
                dirty
                  ? '请先保存所有修改'
                  : pendingSnapshotId
                    ? '已有待审核快照'
                    : '提交已保存的草稿'
              )
            "
            @click="openSubmit"
            >{{ t(pendingSnapshotId ? '审核中' : '提交审核') }}</MButton
          >
        </template>
        <div
          class="wb-block"
          :inert="!canEdit"
        >
          <div class="wb-form-grid">
            <MInput
              v-model="selectedSection.title"
              :label="t('小节标题')"
              required
            />
            <MInput
              v-model="selectedSection.slug"
              :label="t('小节标识')"
              :hint="t('章节内唯一')"
              required
            />
            <MInput
              v-model="selectedSection.tag"
              :label="t('标签')"
            />
            <div class="wb-span-2">
              <MTextarea
                v-model="selectedSection.summary"
                :label="t('摘要')"
                :rows="2"
              />
            </div>
          </div>
        </div>
        <div
          class="wb-block"
          :inert="!canEdit"
        >
          <div class="wb-block-head">
            <span class="wb-block-title">{{ t('分步动画') }}</span>
          </div>
          <MFilePicker
            :title="t(animationLoading ? '正在检查动画文件…' : '小节动画资源')"
            :detail="t('包含 animation.json 和场景资源，最大 22 MB')"
            :action="t(animationPackage ? '替换文件夹' : '选择文件夹')"
            directory
            :disabled="animationLoading || !canEdit"
            @change="chooseAnimation"
          />
          <p
            v-if="animationError"
            class="animation-error"
          >
            {{ animationError }}
          </p>
          <template v-if="animationPackage">
            <details class="animation-files">
              <summary>
                {{
                  t('已导入 {count} 个文件', {
                    count: Object.keys(animationPackage.files).length
                  })
                }}
              </summary>
              <ul>
                <li
                  v-for="path in Object.keys(animationPackage.files).sort()"
                  :key="path"
                >
                  {{ path }}
                </li>
              </ul>
            </details>
            <button
              class="animation-remove"
              type="button"
              @click="selectedSection.animation_source = ''"
            >
              {{ t('移除动画') }}
            </button>
          </template>
          <p
            v-else-if="selectedSection.animation_source"
            class="animation-error"
          >
            {{ t('当前动画不是资源包，请选择动画文件夹替换。') }}
          </p>
        </div>
        <div class="wb-block">
          <div class="wb-block-head">
            <span class="wb-block-title">{{ t('小节内容') }}</span>
          </div>
          <TypstEditorPreview
            ref="sectionPanel"
            :key="selectedSection.occurrence_id"
            v-model="selectedSection.source"
            :editable="canEdit"
            knowledge-references
            @save="save"
          />
        </div>
      </WorkbenchPanel>
      <div
        v-else
        class="workbench-empty"
      >
        <h2>{{ t('选择一份图书') }}</h2>
        <p>{{ t('点击顶部的「图书」选择要编辑的图书。') }}</p>
      </div>
      <MLoadingMask
        :visible="contentLoading"
        role="status"
      />
    </main>
    <MModal
      :open="importOpen"
      :title="t(importSource === 'local' ? '导入本地图书' : '导入在线图书')"
      width="480px"
      hide-footer
      :show-close="!saving"
      @close="!saving && closeLectureImport()"
    >
      <div class="lecture-import">
        <MFilePicker
          :title="importName || t('图书 JSON 文件')"
          :detail="t(importReading ? '正在读取文件…' : '选择一份完整图书文件')"
          :action="t(importName ? '重新选择' : '选择文件')"
          accept=".json,application/json"
          :disabled="saving || importUncertain"
          @choose="$event.target.value = ''"
          @change="readLectureImport"
        />
        <MInput
          v-if="importFile"
          v-model="importSlug"
          :label="t(importFile.book.kind === 'workbook' ? '题目册标识' : '讲义标识')"
          :hint="t('导入将新建图书，标识不能与已有图书重复')"
          required
          :disabled="saving || importUncertain"
        />
        <p
          v-if="importFile"
          class="lecture-import-note"
        >
          {{ importFile.book.title }} ·
          {{ importFile.chapters.length }} 个章节。图书分类需要导入后重新选择。
        </p>
        <p
          v-if="importError"
          class="lecture-import-error"
          role="alert"
        >
          {{ importError }}
        </p>
        <div class="lecture-import-actions">
          <MButton
            variant="secondary"
            :disabled="saving"
            @click="closeLectureImport"
            >{{ t(importUncertain ? '关闭并核对' : '取消') }}</MButton
          ><MButton
            variant="primary"
            :disabled="saving || importReading || importUncertain || !importFile"
            @click="submitLectureImport"
            >{{ t(saving ? '导入中…' : '确认导入') }}</MButton
          >
        </div>
      </div>
    </MModal>
    <MModal
      :open="Boolean(deleteLectureTarget)"
      :title="`永久删除图书 · 第 ${deleteStep} / 3 步`"
      hide-footer
      @close="!archiveBusy && closeDeleteConfirm()"
    >
      <p
        v-if="deleteStep === 1"
        class="delete-copy"
      >
        确定要永久删除这份已归档图书吗？
      </p>
      <template v-else-if="deleteStep === 2">
        <p class="delete-copy">
          请核对图书名称：<strong>{{ deleteLectureTarget?.title }}</strong>
        </p>
        <p class="delete-copy">
          将永久删除图书、草稿、所有审核快照、章节、小节、审核记录和协作者关系。
        </p>
      </template>
      <template v-else>
        <p class="delete-copy">此操作不可撤销，删除后无法恢复。</p>
      </template>
      <div class="delete-actions">
        <MButton
          variant="ghost"
          size="sm"
          mono
          :disabled="archiveBusy"
          @click="closeDeleteConfirm()"
          >{{ t('取消') }}</MButton
        >
        <MButton
          v-if="deleteStep < 3"
          variant="primary"
          size="sm"
          mono
          @click="deleteStep++"
          >{{ t('下一步') }}</MButton
        >
        <MButton
          v-else
          variant="danger"
          size="sm"
          mono
          :disabled="archiveBusy"
          @click="confirmDeleteLecture()"
          >{{ archiveBusy ? '删除中...' : '永久删除' }}</MButton
        >
      </div>
    </MModal>
    <MModal
      :open="Boolean(archiveTarget)"
      :title="`归档图书 · 第 ${archiveStep} / 3 步`"
      :busy="archiveBusy"
      :confirm-text="archiveStep === 3 ? '确认归档' : '下一步'"
      cancel-text="取消"
      @close="closeArchiveConfirm"
      @confirm="advanceArchiveConfirm"
    >
      <p
        v-if="archiveStep === 1"
        class="archive-copy"
      >
        确定要归档这份图书吗？
      </p>
      <p
        v-else-if="archiveStep === 2"
        class="archive-copy"
      >
        请核对图书名称：<strong>{{ archiveTarget?.title || '未命名图书' }}</strong>
      </p>
      <template v-else>
        <p class="archive-copy">将归档整本图书，并移入已归档图书列表。</p>
        <p class="archive-copy">{{ archiveImpact }}</p>
      </template>
    </MModal>
    <MModal
      :open="submitOpen"
      :title="t('确认提交审核')"
      hide-footer
      show-close
      @close="closeSubmit"
    >
      <p>图书：{{ submitTarget?.title }}</p>
      <p>
        预计提交版本：{{
          submitTarget?.expectedVersion == null
            ? '提交后由系统分配'
            : `V${submitTarget.expectedVersion}`
        }}
      </p>
      <p>已保存内容：{{ submitTarget?.chapterCount }} 章，{{ submitTarget?.sectionCount }} 小节</p>
      <p>{{ t('提交会基于已保存内容创建独立且不可修改的审核快照，原草稿仍可继续编辑。') }}</p>
      <div class="submit-actions">
        <MButton
          variant="ghost"
          size="sm"
          @click="closeSubmit"
          >{{ t(saving ? '关闭' : '取消') }}</MButton
        >
        <MButton
          variant="primary"
          size="sm"
          :disabled="
            saving || submitCountdown > 0 || dirty || !!pendingSnapshotId || onlineConflict
          "
          @click="submitDraft"
          >{{
            saving ? '提交中' : submitCountdown > 0 ? `确认提交（${submitCountdown}）` : '确认提交'
          }}</MButton
        >
      </div>
    </MModal>
    <MModal
      :open="downloadOpen"
      :title="t('下载到本地')"
      :busy="saving"
      @close="!saving && (downloadOpen = false)"
      @confirm="downloadLecture"
      ><MInput
        v-model="downloadSlug"
        :label="t('本地图书标识')"
        :hint="t('本地图书标识需在本浏览器中唯一')"
        required
    /></MModal>
    <MModal
      :open="leaveOpen"
      :title="t('放弃未保存的修改')"
      :desc="t('离开后当前修改将丢失')"
      :confirm-text="t('放弃修改')"
      confirm-variant="danger"
      @close="finishLeave(false)"
      @confirm="finishLeave(true)"
    />
    <MModal
      :open="createOpen"
      :title="t(createSource === 'local' ? '新建本地图书' : '新建在线图书')"
      :busy="saving"
      @close="!saving && (createOpen = false)"
      @confirm="createLecture"
      ><MInput
        v-model="createForm.title"
        :label="t('图书名称')"
        required /><MSelect
        v-model="createForm.kind"
        :label="t('图书类型')"
        :options="[
          {
            value: 'lecture',
            label: t('讲义')
          },
          {
            value: 'workbook',
            label: t('题目册')
          }
        ]" /><MInput
        v-model="createForm.slug"
        :label="t(createForm.kind === 'workbook' ? '题目册标识' : '讲义标识')"
        :hint="t(createSource === 'local' ? '需在本浏览器的本地图书中唯一' : '创建后不能修改')"
        required
    /></MModal>
    <MModal
      :open="Boolean(removeTarget)"
      :title="t('确认移除')"
      :desc="
        removeTarget?.type === 'lecture'
          ? t('本地课程及其章节和小节将被删除，此操作无法撤销。')
          : t('移除将在保存草稿后生效，保存前可放弃修改。')
      "
      :confirm-text="t('移除')"
      confirm-variant="danger"
      :busy="treeBusy"
      @close="!treeBusy && (removeTarget = null)"
      @confirm="confirmRemoveTreeNode"
    />
  </div>
</template>

<style scoped>
.workbench-workspace {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
.workbench-topbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  max-width: 65%;
  margin-inline-start: auto;
  padding-inline-start: 8px;
  overflow-x: auto;
  scrollbar-width: none;
}
.workbench-dirty-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: var(--radius-full);
  background: var(--tag-amber);
}
.workbench-main {
  position: relative;
  z-index: 0;
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.workbench-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 32px 24px;
  text-align: center;
}
.workbench-empty h2 {
  margin: 0;
  color: var(--text-primary);
  font-size: var(--font-size-larger);
  font-weight: var(--font-weight-medium);
}
.workbench-empty p {
  margin: 12px 0 0;
  color: var(--text-secondary);
  font-size: var(--font-size);
  line-height: 1.6;
}
.submit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}
.lecture-import {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.lecture-import-note {
  margin: 0;
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.lecture-import-error {
  margin: 0;
  color: var(--tag-red);
  font-size: var(--font-size-smaller);
  overflow-wrap: anywhere;
}
.lecture-import-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.animation-base-hint {
  color: var(--text-muted);
  font-size: var(--font-size-smaller);
  line-height: 1.5;
}
.animation-base-error {
  color: var(--tag-red);
  font-size: var(--font-size-smaller);
}
.animation-base-files {
  margin: 8px 0;
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
}
.animation-base-files ul {
  max-height: 180px;
  overflow: auto;
  padding-left: 20px;
  overflow-wrap: anywhere;
}
.course-panel-content {
  container-type: inline-size;
}
.course-layout {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  align-items: start;
  gap: clamp(24px, 4vw, 48px);
}
.course-details {
  min-width: 0;
  align-content: start;
}
.cover-field {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cover-label {
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
}
.cover-editor {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}
.cover-preview {
  width: 100%;
}
.cover-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.cover-input {
  display: none;
}
.cover-hint {
  flex-basis: 100%;
  color: var(--text-muted);
  font-size: var(--font-size-smaller);
}
.cover-error {
  flex-basis: 100%;
  color: var(--tag-red);
  font-size: var(--font-size-smaller);
}
.cover-error button {
  color: var(--accent-primary);
}
@container (max-width: 620px) {
  .course-layout {
    grid-template-columns: 1fr;
    gap: 24px;
  }
  .cover-editor {
    flex-direction: row;
    align-items: flex-start;
  }
  .cover-preview {
    width: min(150px, 40%);
    flex: none;
  }
  .course-details {
    grid-template-columns: 1fr;
  }
}

.animation-error {
  color: var(--tag-red);
  font-size: var(--font-size-smaller);
}
.animation-files {
  margin: 8px 0;
  font-size: var(--font-size-smaller);
  color: var(--text-secondary);
}
.animation-files ul {
  max-height: 180px;
  overflow: auto;
  padding-left: 20px;
  overflow-wrap: anywhere;
}
.animation-remove {
  margin-top: 10px;
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
}

.import-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}
.import-item {
  min-width: 0;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--border-subtle);
}
.import-item:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}
.import-filename {
  margin-bottom: 10px;
  overflow-wrap: anywhere;
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
}
.import-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
@media (max-width: 600px) {
  .import-fields {
    grid-template-columns: 1fr;
  }
}

.summary-fields {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 18px;
}
.summary-fields > div {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.summary-fields span,
.summary-note {
  color: var(--text-secondary);
  font-size: var(--font-size-smaller);
}
.summary-fields strong {
  color: var(--text-primary);
  font-weight: var(--font-weight-medium);
}
.summary-error {
  color: var(--tag-red);
}

.archive-copy {
  margin: 0;
  color: var(--text-primary);
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.delete-copy {
  margin: 0;
  color: var(--text-primary);
  line-height: 1.7;
  overflow-wrap: anywhere;
}
.delete-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
