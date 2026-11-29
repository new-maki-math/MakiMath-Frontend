import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';

import { bookApi, bookSaveBody } from '../../api/books.js';
import { managementApi } from '../../api/management.js';
import { notify } from '../../components/feedback/MNotice.vue';
import { useWorkbenchGuard } from '../../composables/useWorkbenchGuard.js';
import { t } from '../../i18n.js';
import {
  createAnimationPackage,
  parseAnimationAssets,
  readAnimationFiles,
  validateAnimationAssets
} from '../../utils/animation-package.js';
import { authStatus, currentUser, initAuth } from '../../utils/auth.js';
import {
  checkExportMetadata,
  localLectureToPortable,
  portableToLocalLecture,
  validatePortableLecture
} from '../../utils/lecture-portable.js';
import {
  createLocalLecture,
  deleteLocalLecture,
  listLocalLectures,
  saveLocalLecture
} from '../../utils/local-lectures.js';

function useCourseFields({ lecture, revision, editable, dirty, onCoverChange, courseOpen }) {
  const bookKind = computed(() => lecture.value?.kind ?? 'lecture');
  const kindLabel = computed(() => t(bookKind.value === 'workbook' ? '题目册' : '讲义'));
  const selectedCategory = computed({
    get: () => (revision.value?.category_id == null ? '' : String(revision.value.category_id)),
    set: (value) => {
      revision.value.category_id = value ? Number(value) : null;
    }
  });
  const animationBase = computed(() => revision.value?.metadata?.animation_base || {});
  const animationBaseBusy = ref(false);
  const animationBaseError = ref('');
  function setAnimationBase(patch) {
    revision.value.metadata = {
      ...(revision.value.metadata || {}),
      animation_base: {
        ...animationBase.value,
        ...patch
      }
    };
  }
  async function importAnimationBase(event) {
    const files = event.target.files;
    if (!files?.length) {
      return;
    }
    const target = revision.value;
    animationBaseBusy.value = true;
    animationBaseError.value = '';
    try {
      const content = await readAnimationFiles(files);
      if (active && target === revision.value) {
        setAnimationBase({
          files: content
        });
      }
    } catch (error) {
      animationBaseError.value = error.message || '无法读取动画基础包';
    } finally {
      animationBaseBusy.value = false;
      event.target.value = '';
    }
  }
  const coverInput = ref(null);
  const coverLoading = ref(false);
  const onlineCover = ref('');
  const coverError = ref('');
  let active = true;
  let coverSequence = 0;
  onUnmounted(() => {
    active = false;
    coverSequence++;
  });
  const cover = computed(() =>
    lecture.value?.isLocal
      ? typeof revision.value?.metadata?.cover === 'string'
        ? revision.value.metadata.cover
        : ''
      : onlineCover.value
  );

  async function loadCover() {
    const current = ++coverSequence;
    onlineCover.value = '';
    coverError.value = '';
    coverLoading.value = false;
    if (
      !courseOpen.value ||
      lecture.value?.isLocal ||
      !revision.value?.id ||
      !revision.value.has_cover
    ) {
      return;
    }
    coverLoading.value = true;
    try {
      const result = await bookApi.getCover(revision.value.id, revision.value.cover_hash);
      if (current !== coverSequence) {
        return;
      }
      if (
        String(result.revision_id) !== String(revision.value.id) ||
        typeof result.cover !== 'string'
      ) {
        throw new Error('封面数据不完整');
      }
      onlineCover.value = result.cover;
    } catch (error) {
      if (current === coverSequence) {
        coverError.value = error.message || '封面加载失败';
      }
    } finally {
      if (current === coverSequence) {
        coverLoading.value = false;
      }
    }
  }
  watch(
    () => [
      lecture.value?.isLocal,
      courseOpen.value,
      revision.value?.id,
      revision.value?.edit_version,
      revision.value?.has_cover,
      revision.value?.cover_hash
    ],
    loadCover,
    {
      immediate: true
    }
  );

  async function changeCover(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !editable.value || coverLoading.value) {
      return;
    }
    const limit = lecture.value?.isLocal ? 5 * 1024 * 1024 : 512 * 1024;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > limit) {
      notify(
        `请选择不超过 ${lecture.value?.isLocal ? '5 MB' : '512 KB'} 的 JPG、PNG 或 WebP 图片`,
        'warn'
      );
      return;
    }
    if (!lecture.value?.isLocal && dirty.value) {
      notify('请先保存或放弃图书修改，再更换封面', 'warn');
      return;
    }
    const targetRevision = revision.value;
    coverLoading.value = true;
    try {
      const url = URL.createObjectURL(file);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
      } finally {
        URL.revokeObjectURL(url);
      }
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error || new Error('读取图片失败'));
        reader.readAsDataURL(file);
      });
      if (!active || targetRevision !== revision.value || !editable.value) {
        return;
      }
      if (lecture.value?.isLocal) {
        targetRevision.metadata = {
          ...(targetRevision.metadata || {}),
          cover: data
        };
      } else {
        onCoverChange(data);
      }
    } catch (error) {
      if (active) {
        notify(error.message || '读取封面失败', 'error');
      }
    } finally {
      if (active) {
        coverLoading.value = false;
      }
    }
  }

  function removeCover() {
    if (!editable.value || coverLoading.value) {
      return;
    }
    if (!lecture.value?.isLocal) {
      if (dirty.value) {
        notify('请先保存或放弃图书修改，再删除封面', 'warn');
        return;
      }
      onCoverChange('');
      return;
    }
    const metadata = {
      ...(revision.value.metadata || {})
    };
    delete metadata.cover;
    revision.value.metadata = metadata;
  }
  return {
    bookKind,
    kindLabel,
    selectedCategory,
    animationBase,
    animationBaseBusy,
    animationBaseError,
    setAnimationBase,
    importAnimationBase,
    coverInput,
    coverLoading,
    coverError,
    loadCover,
    cover,
    changeCover,
    removeCover
  };
}
function useSectionFields(section, animationBase) {
  const animationPackage = computed(() =>
    parseAnimationAssets(section.value?.animation_source || '')
  );
  const animationError = ref('');
  const animationLoading = ref(false);
  async function chooseAnimation(event) {
    const selectedSection = section.value;
    const selectedBase = animationBase.value;
    const files = event.target.files;
    if (!files?.length) {
      return;
    }
    animationLoading.value = true;
    animationError.value = '';
    try {
      const pkg = await createAnimationPackage(files);
      if (section.value !== selectedSection || animationBase.value !== selectedBase) {
        throw new Error('图书或基础包已变化，请重新导入动画');
      }
      validateAnimationAssets(selectedBase, pkg);
      selectedSection.animation_source = JSON.stringify(pkg);
    } catch (error) {
      animationError.value = error.message || '无法读取动画资源';
    } finally {
      animationLoading.value = false;
      event.target.value = '';
    }
  }
  return {
    animationPackage,
    animationError,
    animationLoading,
    chooseAnimation
  };
}
function useSectionImport(chapter, editable, saving, onImported) {
  const open = ref(false);
  const reading = ref(false);
  const items = ref([]);
  let sequence = 0;
  let pickerChapter = null;

  function close() {
    open.value = false;
    items.value = [];
  }

  watch(
    () => chapter.value,
    () => {
      if (open.value || reading.value) {
        notify(t('章节已变化，请重新选择要导入的文件'), 'warn');
      }
      sequence++;
      reading.value = false;
      close();
    }
  );
  onUnmounted(() => {
    sequence++;
  });

  function selectFiles() {
    if (!editable.value || saving.value || reading.value) {
      return;
    }
    pickerChapter = chapter.value;
  }

  async function readFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length || !editable.value || saving.value) {
      return;
    }
    if (pickerChapter !== chapter.value) {
      notify(t('章节已变化，请重新选择要导入的文件'), 'warn');
      return;
    }
    if (files.some((file) => !/\.typ$/i.test(file.name))) {
      notify(t('请选择 .typ 文件'), 'warn');
      return;
    }
    const current = ++sequence;
    const targetChapter = chapter.value;
    reading.value = true;
    try {
      const results = [];
      for (const file of files) {
        const name = file.name.replace(/\.typ$/i, '').trim();
        let source;
        try {
          source = new TextDecoder('utf-8', {
            fatal: true
          }).decode(await file.arrayBuffer());
        } catch {
          throw new Error(
            t('无法读取 {name}，请确认文件为 UTF-8 编码', {
              name: file.name
            })
          );
        }
        if (current !== sequence || targetChapter !== chapter.value) {
          return;
        }
        results.push({
          key: crypto.randomUUID(),
          filename: file.name,
          title: name,
          slug: name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, ''),
          source
        });
      }
      if (current !== sequence || targetChapter !== chapter.value) {
        return;
      }
      items.value = results;
      open.value = true;
    } catch (err) {
      if (current === sequence) {
        notify(err.message || t('读取文件失败'), 'error');
      }
    } finally {
      if (current === sequence) {
        reading.value = false;
      }
    }
  }

  function confirmImport() {
    if (!editable.value || saving.value || !items.value.length) {
      return;
    }
    const slugs = new Set(chapter.value.sections.map((section) => section.slug.trim()));
    const sections = [];
    for (const item of items.value) {
      const title = item.title.trim();
      const slug = item.slug.trim();
      if (!title || !slug) {
        notify(
          t('请填写 {name} 的小节标题和小节标识', {
            name: item.filename
          }),
          'warn'
        );
        return;
      }
      if (slugs.has(slug)) {
        notify(
          t('小节标识 {slug} 与章节内已有或待导入的小节重复', {
            slug
          }),
          'warn'
        );
        return;
      }
      slugs.add(slug);
      sections.push({
        occurrence_id: crypto.randomUUID(),
        title,
        slug,
        tag: '',
        summary: '',
        source: item.source
      });
    }
    for (const section of sections) {
      chapter.value.sections.push(section);
    }
    onImported();
    close();
    notify(
      t('已添加 {count} 个小节，请保存图书', {
        count: sections.length
      }),
      'success'
    );
  }
  return {
    sectionImportOpen: open,
    sectionImportReading: reading,
    sectionImportItems: items,
    closeSectionImport: close,
    selectSectionFiles: selectFiles,
    readSectionFiles: readFiles,
    confirmSectionImport: confirmImport
  };
}
function publicationStatus(value) {
  return t(
    {
      published: '已上架',
      unpublished: '未上架',
      withdrawn: '已下架',
      archived: '已归档'
    }[value] || '状态未知'
  );
}
function revisionStatus(value) {
  return t(
    {
      draft: '草稿',
      pending: '审核中',
      approved: '已通过',
      rejected: '已驳回'
    }[value] || '状态未知'
  );
}
function revisionLabel(revision) {
  if (!revision) {
    return t('暂无版本');
  }
  const kind = t(
    {
      working_draft: '草稿版本',
      snapshot: '快照版本'
    }[revision.kind] || '版本类型未知'
  );
  return revision.revision_no == null
    ? t('{kind} · 版本号未提供', {
        kind
      })
    : `${kind} · V${revision.revision_no}`;
}

export function useBookWorkbench() {
  const lectures = ref([]);
  const managedLectures = ref([]);
  const managedLoading = ref(false);
  const managedError = ref('');
  const summaryId = ref(null);
  const summaryItem = ref(null);
  const summaryLoading = ref(false);
  const summaryError = ref('');
  const listLoading = ref({
    local: true,
    online: true
  });
  const listErrors = ref({
    local: '',
    online: ''
  });
  const topbarRef = ref(null);
  const bookGroup = ref('local');
  const sectionPanel = ref(null);
  const localLectures = ref([]);
  const lectureTrees = ref(new Map());
  const lectureVersions = ref(new Map());
  const versionNameErrors = ref(new Set());
  const treeLoadingKeys = ref(new Set());
  const lecture = ref(null);
  const revision = ref(null);
  const chapters = ref([]);
  const categories = ref([]);
  const selected = ref({
    type: 'lecture',
    id: ''
  });
  const baseline = ref('');
  const loading = ref(false);
  const loadingKey = ref('');
  const pendingSelection = shallowRef(null);
  const contentLoading = computed(
    () => !!pendingSelection.value || loading.value || summaryLoading.value
  );
  const saving = ref(false);
  const onlineConflict = ref(false);
  const pendingSnapshotId = ref(null);
  const submitOpen = ref(false);
  const submitCountdown = ref(5);
  const submitTarget = ref(null);
  let submitTimer = null;
  let submitDeadline = 0;
  const importOpen = ref(false);
  const importSource = ref('local');
  const importFile = ref(null);
  const importName = ref('');
  const importSlug = ref('');
  const importError = ref('');
  const importReading = ref(false);
  const importUncertain = ref(false);
  let importSequence = 0;
  const createOpen = ref(false);
  const downloadOpen = ref(false);
  const downloadSlug = ref('');
  const createSource = ref('local');
  const createForm = ref({
    title: '',
    slug: '',
    kind: 'lecture'
  });
  const removeTarget = ref(null);
  const treeBusy = ref(false);
  const archiveTarget = ref(null);
  const deleteLectureTarget = ref(null);
  const archiveBusy = ref(false);
  let loadSequence = 0;
  let listSequence = 0;
  let treeEpoch = 0;
  let draftRefreshSequence = 0;
  let identityEpoch = 0;
  let summarySequence = 0;
  const versionRequests = new Map();

  const snapshot = () =>
    JSON.stringify({
      revision: revision.value,
      chapters: chapters.value,
      slug: lecture.value?.isLocal ? lecture.value.slug : null
    });
  const dirty = computed(() =>
    Boolean(
      sectionPanel.value?.hasUnconvertedChanges ||
      (revision.value && baseline.value && snapshot() !== baseline.value)
    )
  );
  const ownsContext = computed(() =>
    Boolean(
      lecture.value?.isLocal ||
      (lecture.value &&
        lecture.value.ownerUserId === (currentUser.value?.id ?? null) &&
        (lecture.value.ownerUserId === null || authStatus.value === 'authenticated'))
    )
  );
  const isArchived = computed(() =>
    Boolean(
      lecture.value &&
      !lecture.value.isLocal &&
      (lectures.value.find((item) => item.id === lecture.value.id)?.publication_status ??
        lecture.value.publicationStatus) === 'archived'
    )
  );
  watch(isArchived, (archived) => {
    if (archived) {
      downloadOpen.value = false;
    }
  });
  const canEditOnline = computed(() =>
    Boolean(
      !isArchived.value &&
      ownsContext.value &&
      lecture.value &&
      !lecture.value.isLocal &&
      lecture.value.permissionValid &&
      lecture.value.canEdit &&
      authStatus.value === 'authenticated' &&
      ['editor', 'super_admin'].includes(currentUser.value?.role)
    )
  );
  const canEdit = computed(() =>
    Boolean(
      !loading.value &&
      !createOpen.value &&
      (lecture.value?.isLocal || (canEditOnline.value && revision.value?.status === 'draft'))
    )
  );
  const readOnlyMessage = computed(() =>
    isArchived.value
      ? '图书已归档，当前内容只供查看。'
      : canEditOnline.value && revision.value?.status !== 'draft'
        ? '当前版本只供查看，请选择草稿继续编辑。'
        : '当前账号无法编辑此图书，可下载到本地查看。'
  );
  const canBrowseOnline = computed(
    () => authStatus.value === 'authenticated' && Boolean(currentUser.value)
  );
  const canCreateOnline = computed(
    () =>
      authStatus.value === 'authenticated' &&
      ['editor', 'super_admin'].includes(currentUser.value?.role)
  );
  const canManageAll = computed(
    () => canBrowseOnline.value && currentUser.value?.role === 'super_admin'
  );
  const treeLoading = computed(() => ({
    ...listLoading.value,
    all: managedLoading.value
  }));
  const treeErrors = computed(() => ({
    ...listErrors.value,
    all: managedError.value
  }));
  const treeNodes = computed(() =>
    ['local', 'online', 'archived', ...(canManageAll.value ? ['all'] : [])].map((group) => ({
      type: 'group',
      id: group,
      label: {
        local: '本地图书',
        online: '我创作的图书',
        archived: '已归档图书',
        all: '全部图书'
      }[group],
      actions:
        group === 'local' || (group === 'online' && canCreateOnline.value)
          ? {
              add: true,
              import: true
            }
          : false,
      children: (group === 'local'
        ? localLectures.value
        : group === 'all'
          ? managedLectures.value.map((item) => ({
              ...lectures.value.find((entry) => entry.id === item.id),
              ...item,
              title: item.latest_revision?.title || '',
              canViewPrivate: true
            }))
          : lectures.value.filter(
              (item) =>
                item.owner_id === currentUser.value?.id &&
                (group === 'archived'
                  ? item.publication_status === 'archived'
                  : item.publication_status !== 'archived')
            )
      ).map((item) => {
        const source = group === 'local' ? 'local' : 'online';
        const key = `${source}:${item.id}`;
        const active = ownsContext.value && lecture.value?.key === key;
        const editable = active && canEdit.value && !saving.value;
        const versions = lectureVersions.value.get(key) || [];
        const canAddChapter =
          item.publication_status !== 'archived' &&
          !saving.value &&
          !treeBusy.value &&
          (source === 'local' ||
            (active
              ? canEditOnline.value && versions.some((version) => version.status === 'draft')
              : canCreateOnline.value &&
                item.canViewPrivate &&
                (currentUser.value?.role === 'super_admin' ||
                  item.owner_id === currentUser.value?.id)));
        const versionTitle =
          versions.find((version) => version.status === 'draft' && version.title)?.title ||
          versions.find((version) => version.title)?.title;
        const draftTitle =
          active && revision.value?.status === 'draft' ? revision.value.title : versionTitle;
        const title =
          source === 'local'
            ? active
              ? revision.value?.title
              : item.revision?.title
            : draftTitle || item.title || (active ? revision.value?.title : '');
        const bookKind =
          source === 'local' ? (item.kind ?? item.revision?.kind ?? 'lecture') : item.kind;
        const canArchive =
          source === 'online' &&
          item.publication_status !== 'archived' &&
          Boolean(title) &&
          item.canViewPrivate &&
          canBrowseOnline.value &&
          (currentUser.value?.role === 'super_admin' || item.owner_id === currentUser.value?.id) &&
          !archiveBusy.value &&
          !saving.value;
        return {
          type: 'lecture',
          id: key,
          label: title
            ? `${title} · ${bookKind === 'workbook' ? '题目册' : bookKind === 'lecture' ? '讲义' : '类型未知'}`
            : versionNameErrors.value.has(key)
              ? '图书名称加载失败'
              : item.canViewPrivate && !lectureVersions.value.has(key)
                ? '正在加载图书名称'
                : '图书名称未提供',
          item,
          source,
          group,
          loading: loadingKey.value === key || treeLoadingKeys.value.has(key),
          actions:
            source === 'local'
              ? {
                  add: canAddChapter,
                  addLabel: '新建章节',
                  remove: !saving.value && !treeBusy.value
                }
              : canAddChapter || canArchive
                ? {
                    add: canAddChapter,
                    addLabel: '新建章节',
                    archive: canArchive
                  }
                : false,
          children:
            source === 'online' && item.canViewPrivate
              ? [
                  ...versions.filter((version) => version.status === 'draft'),
                  ...versions.filter((version) => version.status !== 'draft')
                ].map((version) => ({
                  type: 'version',
                  id: `${key}:version:${version.id}`,
                  courseKey: key,
                  revisionId: version.id,
                  item,
                  source,
                  version,
                  label: `${
                    version.status === 'draft'
                      ? '草稿版本'
                      : `${version.revision_no == null ? '版本号未提供' : `V${version.revision_no}`} · ${versionStatus(version.status)}`
                  } · ${item.kind === 'workbook' ? '题目册' : item.kind === 'lecture' ? '讲义' : '类型未知'}`,
                  actions:
                    canAddChapter && version.status === 'draft'
                      ? {
                          add: true,
                          addLabel: '新建章节'
                        }
                      : false,
                  loading: treeLoadingKeys.value.has(`${key}:version:${version.id}`),
                  children: makeChapterNodes(
                    item,
                    source,
                    key,
                    ownsContext.value &&
                      lecture.value?.key === key &&
                      revision.value?.id === version.id
                      ? chapters.value
                      : lectureTrees.value.get(`${key}:version:${version.id}`) || [],
                    ownsContext.value &&
                      lecture.value?.key === key &&
                      revision.value?.id === version.id &&
                      canEdit.value &&
                      !saving.value,
                    version.id
                  )
                }))
              : makeChapterNodes(
                  item,
                  source,
                  key,
                  active
                    ? chapters.value
                    : source === 'local'
                      ? item.chapters
                      : lectureTrees.value.get(key) || [],
                  editable
                )
        };
      })
    }))
  );

  function versionStatus(status) {
    return (
      {
        draft: '草稿',
        pending: '待审核',
        approved: '已通过',
        rejected: '已驳回'
      }[status] ||
      status ||
      '状态未知'
    );
  }

  function makeChapterNodes(item, source, key, tree, editable, versionId = null) {
    const versionKey = versionId == null ? key : `${key}:version:${versionId}`;
    return tree.map((chapter) => ({
      type: 'chapter',
      id: `${versionKey}:${chapter.occurrence_id}`,
      occurrenceId: chapter.occurrence_id,
      label: chapter.title || chapter.slug || '未命名章节',
      courseKey: key,
      versionId,
      item,
      source,
      actions: editable
        ? {
            add: true,
            move: true,
            remove: true
          }
        : false,
      children: chapter.sections.map((section) => ({
        type: 'section',
        id: `${versionKey}:${section.occurrence_id}`,
        occurrenceId: section.occurrence_id,
        label: section.title || section.slug || '未命名小节',
        courseKey: key,
        versionId,
        item,
        source,
        actions: editable
          ? {
              move: true,
              remove: true
            }
          : false
      }))
    }));
  }
  const selectedKey = computed(() => {
    if (summaryId.value != null) {
      return `lecture:online:${summaryId.value}`;
    }
    const key = lecture.value?.key;
    const versionKey =
      lecture.value?.hasPrivateAccess && revision.value?.id
        ? `${key}:version:${revision.value.id}`
        : key;
    return selected.value.type === 'lecture'
      ? versionKey === key
        ? `lecture:${key}`
        : `version:${versionKey}`
      : `${selected.value.type}:${versionKey}:${selected.value.id}`;
  });
  const selectedChapter = computed({
    get: () =>
      chapters.value.find((item) => item.occurrence_id === selected.value.id) ||
      chapters.value.find((item) =>
        item.sections.some((section) => section.occurrence_id === selected.value.id)
      ),
    set: (chapter) => {
      const index = chapters.value.findIndex(
        (item) => item.occurrence_id === chapter.occurrence_id
      );
      if (index >= 0) {
        chapters.value[index] = chapter;
      }
    }
  });
  const selectedSection = computed({
    get: () =>
      selectedChapter.value?.sections.find((item) => item.occurrence_id === selected.value.id),
    set: (section) => {
      const sections = selectedChapter.value?.sections;
      const index =
        sections?.findIndex((item) => item.occurrence_id === section.occurrence_id) ?? -1;
      if (index >= 0) {
        sections[index] = section;
      }
    }
  });

  const bookTitle = computed(() => {
    if (pendingSelection.value) {
      return pendingSelection.value.book;
    }
    if (summaryId.value != null && canManageAll.value) {
      return summaryItem.value?.latest_revision?.title || t('图书信息');
    }
    if (!revision.value || !ownsContext.value) {
      return '';
    }
    const title = revision.value.title || lecture.value?.slug || t('未命名图书');
    if (!lecture.value?.hasPrivateAccess) {
      return title;
    }
    if (revision.value.status === 'draft') {
      return title + ' · ' + t('草稿');
    }
    return revision.value.revision_no == null ? title : title + ' · V' + revision.value.revision_no;
  });
  const contentsTitle = computed(() => {
    if (pendingSelection.value) {
      return pendingSelection.value.contents;
    }
    if (!ownsContext.value || !selectedChapter.value) {
      return '';
    }
    const chapter = selectedChapter.value.title || selectedChapter.value.slug || t('未命名章节');
    const section = selectedSection.value;
    return section ? chapter + ' / ' + (section.title || section.slug || t('未命名小节')) : chapter;
  });
  const currentDirectory = computed(() => {
    if (!revision.value || !ownsContext.value || summaryId.value != null) {
      return null;
    }
    const book = treeNodes.value
      .flatMap((group) => group.children)
      .find((node) => node.id === lecture.value?.key);
    if (!book) {
      return null;
    }
    const version = book.children?.find(
      (node) => node.type === 'version' && node.revisionId === revision.value.id
    );
    if (!version) {
      return book;
    }
    return {
      ...version,
      label: revision.value.title || book.label
    };
  });

  const { leaveOpen, confirmLeave, finishLeave } = useWorkbenchGuard({
    dirty,
    saving,
    busy: () => archiveBusy.value,
    blocked: () => contentLoading.value
  });

  async function loadLectures() {
    const sequence = ++listSequence;
    if (canManageAll.value) {
      loadManagedLectures(sequence);
    }
    listLoading.value = {
      local: true,
      online: true
    };
    listErrors.value = {
      local: '',
      online: ''
    };
    let publicItems = null;
    let privateItems = null;
    const updateOnline = () => {
      if (sequence !== listSequence || !privateItems) {
        return;
      }
      const publicById = new Map((publicItems || []).map((item) => [item.id, item]));
      const previousById = new Map(lectures.value.map((item) => [item.id, item]));
      lectures.value = privateItems.map((item) => ({
        ...publicById.get(item.id),
        ...item,
        isPublic: publicItems
          ? publicById.has(item.id)
          : Boolean(previousById.get(item.id)?.isPublic),
        canViewPrivate: true
      }));
    };
    const localPromise = listLocalLectures().then((items) => {
      if (sequence === listSequence) {
        localLectures.value = items;
      }
      return items;
    });
    const onlinePromise = (canBrowseOnline.value ? bookApi.list() : Promise.resolve([])).then(
      (items) => {
        publicItems = items;
        updateOnline();
        return items;
      }
    );
    const minePromise = (canBrowseOnline.value ? bookApi.mine() : Promise.resolve([])).then(
      (items) => {
        privateItems = items;
        updateOnline();
        if (sequence === listSequence) {
          preloadCourseVersions(items, sequence);
        }
        return items;
      }
    );
    localPromise.then(
      () => {
        if (sequence === listSequence) {
          listLoading.value = {
            ...listLoading.value,
            local: false
          };
        }
      },
      () => {
        if (sequence !== listSequence) {
          return;
        }
        listLoading.value = {
          ...listLoading.value,
          local: false
        };
        listErrors.value = {
          ...listErrors.value,
          local: '本地图书加载失败'
        };
      }
    );
    Promise.allSettled([onlinePromise, minePromise]).then(([online, mine]) => {
      if (sequence !== listSequence) {
        return;
      }
      let error = '';
      if (online.status === 'rejected' && mine.status === 'rejected') {
        error = '我创作的图书加载失败';
      } else if (online.status === 'rejected') {
        error = '我创作的图书加载失败';
      } else if (mine.status === 'rejected') {
        error = '我创作的图书加载失败';
      }
      listLoading.value = {
        ...listLoading.value,
        online: false
      };
      listErrors.value = {
        ...listErrors.value,
        online: error
      };
    });
    const [local, online, mine, categoryList] = await Promise.allSettled([
      localPromise,
      onlinePromise,
      minePromise,
      managementApi.categories('book')
    ]);
    if (sequence !== listSequence) {
      return;
    }
    const errors = [];
    const sectionErrors = {
      local: '',
      online: ''
    };
    if (local.status === 'fulfilled') {
      localLectures.value = local.value;
    } else {
      sectionErrors.local = '本地图书加载失败';
      errors.push(sectionErrors.local);
    }
    if (online.status === 'rejected') {
      sectionErrors.online = '我创作的图书加载失败';
      errors.push(sectionErrors.online);
    }
    if (mine.status === 'rejected') {
      sectionErrors.online = '我创作的图书加载失败';
      errors.push('我创作的图书加载失败');
    }
    listErrors.value = sectionErrors;
    listLoading.value = {
      local: false,
      online: false
    };
    if (categoryList.status === 'fulfilled') {
      categories.value = categoryList.value;
    }
    if (errors.length) {
      notify(errors.join('；'), 'error');
    }
  }

  async function loadManagedLectures(sequence) {
    managedLoading.value = true;
    managedError.value = '';
    try {
      const result = await bookApi.manage();
      if (!Array.isArray(result)) {
        throw new Error('全部图书列表格式不正确');
      }
      if (sequence === listSequence && canManageAll.value) {
        managedLectures.value = result;
      }
    } catch (error) {
      if (sequence === listSequence && canManageAll.value) {
        managedError.value = error.message || '全部图书加载失败';
      }
    } finally {
      if (sequence === listSequence) {
        managedLoading.value = false;
      }
    }
  }

  async function openManageSummary(item, skipConfirm = false, onAccepted) {
    if (!canManageAll.value || loading.value || saving.value || createOpen.value) {
      return;
    }
    if (!skipConfirm && !(await confirmLeave())) {
      return;
    }
    onAccepted?.();
    const current = ++summarySequence;
    summaryError.value = '';
    summaryLoading.value = true;
    try {
      const result = await bookApi.manage();
      if (!Array.isArray(result)) {
        throw new Error('全部图书列表格式不正确');
      }
      const found = result.find((entry) => entry.id === item.id);
      if (!found) {
        throw new Error('图书不存在或已被删除');
      }
      if (current !== summarySequence || !canManageAll.value) {
        return;
      }
      summaryId.value = item.id;
      managedLectures.value = result;
      summaryItem.value = found;
      lecture.value = null;
      revision.value = null;
      chapters.value = [];
      baseline.value = '';
    } catch (error) {
      if (current === summarySequence) {
        const message = error.message || '图书信息加载失败';
        if (summaryId.value === item.id) {
          summaryError.value = message;
        } else {
          notify(message, 'error');
        }
      }
    } finally {
      if (current === summarySequence) {
        summaryLoading.value = false;
      }
    }
  }

  async function openManagedEditor() {
    if (!summaryItem.value) {
      return;
    }
    const managed = summaryItem.value;
    const item = {
      ...lectures.value.find((entry) => entry.id === managed.id),
      ...managed,
      canViewPrivate: true
    };
    if (await selectLecture(item, 'online')) {
      summarySequence++;
      summaryId.value = null;
    }
  }

  async function getCourseVersions(item) {
    const key = `online:${item.id}`;
    if (lectureVersions.value.has(key)) {
      return lectureVersions.value.get(key);
    }
    if (versionRequests.has(key)) {
      return versionRequests.get(key);
    }
    const epoch = treeEpoch;
    const promise = bookApi
      .revisions(item.id)
      .then((versions) => {
        if (!Array.isArray(versions)) {
          throw new Error('课程版本列表不完整');
        }
        if (epoch === treeEpoch) {
          lectureVersions.value = new Map(lectureVersions.value).set(key, versions);
          const errors = new Set(versionNameErrors.value);
          errors.delete(key);
          versionNameErrors.value = errors;
        }
        return versions;
      })
      .catch((err) => {
        if (epoch === treeEpoch) {
          versionNameErrors.value = new Set(versionNameErrors.value).add(key);
        }
        throw err;
      })
      .finally(() => {
        if (versionRequests.get(key) === promise) {
          versionRequests.delete(key);
        }
      });
    versionRequests.set(key, promise);
    return promise;
  }

  function preloadCourseVersions(items, sequence) {
    let index = 0;
    const loadNext = async () => {
      while (sequence === listSequence && index < items.length) {
        const item = items[index++];
        try {
          await getCourseVersions(item);
        } catch {
          // 节点会显示加载错误并允许重试
        }
      }
    };
    for (let i = 0; i < Math.min(4, items.length); i++) {
      loadNext();
    }
  }

  async function selectLecture(item, source, force = false, discardConfirmed = false, onAccepted) {
    if (source === 'online' && !canBrowseOnline.value) {
      return false;
    }
    if (loading.value || saving.value || createOpen.value) {
      return false;
    }
    const key = `${source}:${item.id}`;
    if (
      !force &&
      ownsContext.value &&
      lecture.value?.key === key &&
      revision.value &&
      (source === 'local' || lecture.value.hasPrivateAccess || !item.canViewPrivate)
    ) {
      onAccepted?.();
      return true;
    }
    if (!discardConfirmed && !(await confirmLeave())) {
      return false;
    }
    onAccepted?.();
    const sequence = ++loadSequence;
    draftRefreshSequence++;
    loading.value = true;
    loadingKey.value = key;
    try {
      let data;
      let canEditLecture = false;
      let pending = null;
      if (source === 'local') {
        data = JSON.parse(JSON.stringify(item));
        data.revision.metadata = {
          ...(data.revision.metadata || {})
        };
        if (typeof data.cover === 'string') {
          if (data.cover) {
            data.revision.metadata.cover = data.cover;
          } else {
            delete data.revision.metadata.cover;
          }
        }
        for (const chapter of data.chapters) {
          for (const section of chapter.sections) {
            if (typeof section.source === 'string') {
              continue;
            }
            const blocks = section.blocks;
            if (
              !Array.isArray(blocks) ||
              blocks.length > 1 ||
              blocks.some(
                (block) =>
                  block.block_type !== 'author' ||
                  block.animation != null ||
                  typeof block.source !== 'string'
              )
            ) {
              throw new Error('本地课程包含旧版引用或动画，暂不能安全转换，原数据已保留');
            }
            section.source = blocks[0]?.source || '';
            delete section.blocks;
          }
        }
      } else if (item.canViewPrivate && authStatus.value === 'authenticated') {
        const [versions, collaborators] = await Promise.all([
          force ? bookApi.revisions(item.id) : getCourseVersions(item),
          bookApi.collaborators(item.id)
        ]);
        if (!versions.length) {
          throw new Error('该在线课程暂无版本');
        }
        if (sequence !== loadSequence) {
          return false;
        }
        lectureVersions.value = new Map(lectureVersions.value).set(key, versions);
        pending = versions.find((version) => version.status === 'pending')?.id || null;
        canEditLecture =
          currentUser.value?.role === 'super_admin' ||
          item.owner_id === currentUser.value?.id ||
          collaborators.some(
            (entry) => entry.user_id === currentUser.value?.id && entry.permission === 'edit'
          );
        if (!canEditLecture && item.isPublic) {
          data = await bookApi.outline(item.slug);
        } else {
          data = await bookApi.outline(
            item.slug,
            (canEditLecture
              ? versions.find((version) => version.status === 'draft') || versions[0]
              : versions[0]
            ).id
          );
        }
      } else {
        data = await bookApi.outline(item.slug);
      }
      if (sequence !== loadSequence) {
        return false;
      }
      if (
        source === 'online' &&
        (String(data.book?.id) !== String(item.id) ||
          !['lecture', 'workbook'].includes(data.book?.kind))
      ) {
        throw new Error('图书信息不完整或不匹配，请刷新后重试');
      }
      lecture.value = {
        id: item.id,
        slug: item.slug || data.book?.slug,
        kind: source === 'local' ? (item.kind ?? item.revision?.kind ?? 'lecture') : data.book.kind,
        key,
        isLocal: source === 'local',
        ownerUserId: source === 'online' ? (currentUser.value?.id ?? null) : null,
        lectureOwnerId: item.owner_id,
        publicationStatus: item.publication_status,
        editVersion: item.editVersion,
        canEdit: canEditLecture,
        permissionValid: true,
        hasPrivateAccess: source === 'online' && Boolean(item.canViewPrivate)
      };
      revision.value = JSON.parse(JSON.stringify(data.revision));
      pendingSnapshotId.value = pending;
      chapters.value = JSON.parse(JSON.stringify(data.chapters));
      const treeKey =
        source === 'online' && item.canViewPrivate ? `${key}:version:${data.revision.id}` : key;
      lectureTrees.value = new Map(lectureTrees.value).set(
        treeKey,
        JSON.parse(JSON.stringify(data.chapters))
      );
      selected.value = {
        type: 'lecture',
        id: ''
      };
      baseline.value = snapshot();
      onlineConflict.value = false;
      return true;
    } catch (err) {
      if (sequence === loadSequence) {
        notify(err.message || '图书加载失败', 'error');
      }
      return false;
    } finally {
      if (sequence === loadSequence) {
        loading.value = false;
        loadingKey.value = '';
      }
    }
  }

  async function selectRevision(node, onAccepted) {
    if (!canBrowseOnline.value) {
      return false;
    }
    if (loading.value || saving.value || createOpen.value) {
      return false;
    }
    if (
      ownsContext.value &&
      lecture.value?.key === node.courseKey &&
      revision.value?.id === node.revisionId
    ) {
      onAccepted?.();
      return true;
    }
    if (!(await confirmLeave())) {
      return false;
    }
    onAccepted?.();
    const sequence = ++loadSequence;
    draftRefreshSequence++;
    loading.value = true;
    loadingKey.value = node.courseKey;
    try {
      const [data, collaborators] = await Promise.all([
        bookApi.outline(node.item.slug, node.revisionId),
        bookApi.collaborators(node.item.id)
      ]);
      if (sequence !== loadSequence) {
        return false;
      }
      if (
        data.revision?.id !== node.revisionId ||
        data.revision?.book_id !== node.item.id ||
        data.book?.id !== node.item.id ||
        !['lecture', 'workbook'].includes(data.book?.kind) ||
        !Array.isArray(data.chapters)
      ) {
        throw new Error('版本数据不匹配');
      }
      const editable =
        currentUser.value?.role === 'super_admin' ||
        node.item.owner_id === currentUser.value?.id ||
        collaborators.some(
          (entry) => entry.user_id === currentUser.value?.id && entry.permission === 'edit'
        );
      lecture.value = {
        id: node.item.id,
        slug: node.item.slug,
        kind: data.book.kind,
        key: node.courseKey,
        isLocal: false,
        ownerUserId: currentUser.value?.id ?? null,
        lectureOwnerId: node.item.owner_id,
        publicationStatus: node.item.publication_status,
        canEdit: editable,
        permissionValid: true,
        hasPrivateAccess: true
      };
      revision.value = data.revision;
      chapters.value = data.chapters;
      lectureTrees.value = new Map(lectureTrees.value).set(
        node.id,
        JSON.parse(JSON.stringify(data.chapters))
      );
      pendingSnapshotId.value =
        (lectureVersions.value.get(node.courseKey) || []).find(
          (version) => version.status === 'pending'
        )?.id || null;
      selected.value = {
        type: 'lecture',
        id: ''
      };
      baseline.value = snapshot();
      onlineConflict.value = false;
      return true;
    } catch (err) {
      if (sequence === loadSequence) {
        notify(err.message || '版本加载失败', 'error');
      }
      return false;
    } finally {
      if (sequence === loadSequence) {
        loading.value = false;
        loadingKey.value = '';
      }
    }
  }

  function closeLectureImport() {
    importSequence++;
    importOpen.value = false;
    importFile.value = null;
    importName.value = '';
    importSlug.value = '';
    importError.value = '';
    importReading.value = false;
    importUncertain.value = false;
  }
  function openLectureImport(node) {
    if (
      node.type !== 'group' ||
      !['local', 'online'].includes(node.id) ||
      (node.id === 'online' && !canCreateOnline.value) ||
      saving.value
    ) {
      return;
    }
    closeLectureImport();
    importSource.value = node.id;
    importOpen.value = true;
  }
  async function readLectureImport(event) {
    if (saving.value || importUncertain.value) {
      return;
    }
    const sequence = ++importSequence;
    try {
      const file = event?.target?.files?.[0];
      if (!file) {
        return;
      }
      importFile.value = null;
      importName.value = file.name;
      importSlug.value = '';
      importError.value = '';
      importReading.value = true;
      let data;
      try {
        data = JSON.parse(await file.text());
      } catch (error) {
        if (error instanceof SyntaxError) {
          throw new Error('文件不是有效的 JSON，请选择图书导出文件');
        }
        throw error;
      }
      if (sequence !== importSequence) {
        return;
      }
      importFile.value = validatePortableLecture(data);
      importSlug.value = importFile.value.book.slug;
    } catch (error) {
      if (sequence === importSequence) {
        importFile.value = null;
        importError.value = `无法导入图书：${error?.message || '文件读取失败'}`;
      }
    } finally {
      if (sequence === importSequence) {
        importReading.value = false;
      }
    }
  }
  async function submitLectureImport() {
    if (
      !importOpen.value ||
      !importFile.value ||
      importReading.value ||
      importUncertain.value ||
      saving.value
    ) {
      return;
    }
    if (importSource.value === 'online' && !canCreateOnline.value) {
      return;
    }
    let data = {
      ...importFile.value,
      book: {
        ...importFile.value.book,
        slug: importSlug.value.trim()
      }
    };
    try {
      data = validatePortableLecture(data);
    } catch (error) {
      importError.value = error.message;
      return;
    }
    const source = importSource.value;
    const epoch = identityEpoch;
    saving.value = true;
    importError.value = '';
    try {
      if (source === 'local') {
        await createLocalLecture(portableToLocalLecture(data));
        closeLectureImport();
        notify('本地图书已导入', 'success');
        await loadLectures();
      } else {
        const result = await bookApi.importBook(data);
        if (epoch !== identityEpoch) {
          notify('导入请求已完成，账号已变化，请核对图书列表', 'warn', 0);
          return;
        }
        if (!result?.book?.id || !result?.revision?.id) {
          importUncertain.value = true;
          importError.value = '导入结果未确认，请刷新列表核对后再操作';
          return;
        }
        closeLectureImport();
        notify('图书已导入为新草稿', 'success');
        await loadLectures();
      }
      topbarRef.value?.expand('group', source);
    } catch (error) {
      if (source === 'online' && epoch !== identityEpoch) {
        notify('导入结果未确认，请重新核对图书列表', 'warn', 0);
      } else if (
        source === 'online' &&
        ![400, 401, 403, 404, 409, 413, 422].includes(error.status)
      ) {
        importUncertain.value = true;
        importError.value = '导入结果未确认，请刷新列表核对后再操作';
      } else {
        importError.value =
          error.status === 409 ? '图书标识已存在，请修改后重试' : error.message || '导入失败';
      }
    } finally {
      saving.value = false;
    }
  }
  async function exportLecture() {
    if (
      !lecture.value ||
      !revision.value ||
      !ownsContext.value ||
      isArchived.value ||
      saving.value ||
      loading.value
    ) {
      return;
    }
    if (dirty.value) {
      notify('请先保存所有修改，再导出图书', 'warn');
      return;
    }
    const context = lecture.value;
    const revisionId = revision.value.id;
    const epoch = identityEpoch;
    saving.value = true;
    try {
      let data;
      if (context.isLocal) {
        const stored = (await listLocalLectures()).find((item) => item.id === context.id);
        if (!stored || stored.editVersion !== context.editVersion) {
          throw new Error('本地图书已发生变化，请重新读取后导出');
        }
        data = localLectureToPortable(stored);
      } else {
        data = validatePortableLecture(await bookApi.exportRevision(revisionId));
      }
      checkExportMetadata(data.book.metadata);
      if (epoch !== identityEpoch || lecture.value !== context || dirty.value) {
        throw new Error('图书状态已变化，请重新确认后导出');
      }
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], {
          type: 'application/json'
        })
      );
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = `${data.book.slug}.json`;
        link.click();
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) {
      notify(error.message || '导出失败', 'error');
    } finally {
      saving.value = false;
    }
  }

  async function openCreate(source) {
    if (source === 'online' && !canCreateOnline.value) {
      return;
    }
    if (!(await confirmLeave())) {
      return;
    }
    createSource.value = source;
    createForm.value = {
      title: '',
      slug: '',
      kind: 'lecture'
    };
    createOpen.value = true;
  }

  async function createLecture() {
    if (saving.value) {
      return;
    }
    if (createSource.value === 'online' && !canCreateOnline.value) {
      notify('当前账号无权新建在线课程', 'warn');
      return;
    }
    const title = createForm.value.title.trim();
    const slug = createForm.value.slug.trim();
    if (!title || !slug || !['lecture', 'workbook'].includes(createForm.value.kind)) {
      notify('请填写图书名称、标识并选择有效类型', 'warn');
      return;
    }
    saving.value = true;
    const source = createSource.value;
    const epoch = identityEpoch;
    listSequence++;
    try {
      let item;
      if (source === 'local') {
        item = {
          id: crypto.randomUUID(),
          slug,
          kind: createForm.value.kind,
          editVersion: 1,
          sourceLectureId: null,
          sourceRevisionId: null,
          revision: {
            title,
            subtitle: '',
            descr: '',
            category_id: null,
            metadata: {},
            change_note: ''
          },
          chapters: []
        };
        await createLocalLecture(item);
        localLectures.value = [...localLectures.value, item];
      } else {
        const result = await bookApi.create({
          title,
          slug,
          kind: createForm.value.kind
        });
        if (epoch !== identityEpoch) {
          notify('课程已创建，账号状态已变化，请重新加载列表', 'warn');
          return;
        }
        if (
          !result?.book?.id ||
          result.book.kind !== createForm.value.kind ||
          !result?.revision?.id
        ) {
          throw new Error('图书创建结果不完整，请刷新列表核对');
        }
        item = {
          ...result.book,
          title: result.revision.title,
          canViewPrivate: true
        };
        lectures.value = [...lectures.value.filter((entry) => entry.id !== item.id), item];
      }
      createOpen.value = false;
      topbarRef.value?.expand('group', source);
      loadLectures();
      saving.value = false;
      await selectLecture(item, source, false, true);
      notify(source === 'local' ? '本地课程已创建' : '在线课程草稿已创建', 'success');
    } catch (err) {
      notify(err.message || '创建课程失败', 'error');
    } finally {
      saving.value = false;
    }
  }

  function openDownload() {
    if (
      !lecture.value ||
      !ownsContext.value ||
      lecture.value.isLocal ||
      isArchived.value ||
      saving.value ||
      loading.value ||
      createOpen.value
    ) {
      return;
    }
    downloadSlug.value = lecture.value.slug || '';
    downloadOpen.value = true;
  }

  async function downloadLecture() {
    if (
      !downloadOpen.value ||
      !lecture.value ||
      !ownsContext.value ||
      lecture.value.isLocal ||
      isArchived.value ||
      saving.value ||
      loading.value ||
      createOpen.value
    ) {
      return;
    }
    if (dirty.value) {
      notify('请先保存所有修改，再下载图书', 'warn');
      return;
    }
    const context = lecture.value;
    const revisionId = revision.value.id;
    saving.value = true;
    try {
      const data = await bookApi.exportRevision(revisionId);
      if (lecture.value !== context || revision.value?.id !== revisionId || dirty.value) {
        throw new Error('图书状态已变化，请重新确认后下载');
      }
      const record = portableToLocalLecture(data);
      record.slug = downloadSlug.value.trim();
      record.sourceLectureId = context.id;
      record.sourceRevisionId = revisionId;
      await createLocalLecture(record);
      localLectures.value = await listLocalLectures();
      downloadOpen.value = false;
      topbarRef.value?.expand('group', 'local');
      notify('已下载到本地，可选择本地课程进行修改', 'success');
    } catch (err) {
      notify(err.message || '下载图书失败', 'error');
    } finally {
      saving.value = false;
    }
  }

  function validateDraft() {
    const issues = [];
    const value = (input) => (typeof input === 'string' ? input.trim() : '');
    const counts = (items) => {
      const result = new Map();
      for (const item of items) {
        const slug = value(item.slug);
        if (slug) {
          result.set(slug, (result.get(slug) || 0) + 1);
        }
      }
      return result;
    };
    if (!value(revision.value.title)) {
      issues.push('图书：请填写图书名称');
    }
    if (!['lecture', 'workbook'].includes(lecture.value?.kind)) {
      issues.push('图书：请选择有效的图书类型');
    }
    if (lecture.value?.isLocal && !value(lecture.value.slug)) {
      issues.push('图书：请填写图书标识');
    }
    const chapterCounts = counts(chapters.value);
    chapters.value.forEach((chapter, chapterIndex) => {
      const chapterTitle = value(chapter.title);
      const chapterName = `第 ${chapterIndex + 1} 章${chapterTitle ? `「${chapterTitle}」` : ''}`;
      const chapterSlug = value(chapter.slug);
      const missing = [];
      if (!chapterTitle) {
        missing.push('章节名称');
      }
      if (!chapterSlug) {
        missing.push('章节标识');
      }
      if (missing.length) {
        issues.push(`${chapterName}：请填写${missing.join('、')}`);
      }
      if (chapterSlug && chapterCounts.get(chapterSlug) > 1) {
        issues.push(`${chapterName}：章节标识「${chapterSlug}」重复`);
      }
      const sectionCounts = counts(chapter.sections);
      chapter.sections.forEach((section, sectionIndex) => {
        const sectionTitle = value(section.title);
        const sectionName = `${chapterName} / 第 ${sectionIndex + 1} 小节${sectionTitle ? `「${sectionTitle}」` : ''}`;
        const sectionSlug = value(section.slug);
        const sectionMissing = [];
        if (!sectionTitle) {
          sectionMissing.push('小节标题');
        }
        if (!sectionSlug) {
          sectionMissing.push('小节标识');
        }
        if (sectionMissing.length) {
          issues.push(`${sectionName}：请填写${sectionMissing.join('、')}`);
        }
        if (sectionSlug && sectionCounts.get(sectionSlug) > 1) {
          issues.push(`${sectionName}：小节标识「${sectionSlug}」在本章节中重复`);
        }
      });
    });
    return issues;
  }

  async function save() {
    if (!canEdit.value || saving.value || !dirty.value) {
      return;
    }
    if (sectionPanel.value?.validateForSave() === false) {
      return;
    }
    if (!lecture.value.isLocal && selected.value.type === 'section') {
      await saveCurrentSection();
      return;
    }
    const issues = validateDraft();
    if (issues.length) {
      notify(
        `保存会检查整份图书，请补齐所有必填项并解决图书、章节或小节标识重复：\n${issues.join('\n')}`,
        'warn',
        0
      );
      return;
    }
    const submitted = snapshot();
    const data = JSON.parse(submitted);
    const epoch = identityEpoch;
    draftRefreshSequence++;
    saving.value = true;
    try {
      if (lecture.value.isLocal) {
        const current = localLectures.value.find((item) => item.id === lecture.value.id);
        if (!current) {
          throw new Error('本地课程不存在，请先备份当前内容');
        }
        const record = {
          ...current,
          slug: data.slug,
          cover:
            typeof data.revision.metadata?.cover === 'string' ? data.revision.metadata.cover : '',
          revision: Object.fromEntries(
            Object.entries(data.revision).filter(([key]) => key !== 'typst_version')
          ),
          chapters: data.chapters
        };
        const version = await saveLocalLecture(record, lecture.value.editVersion);
        lecture.value.editVersion = version;
        localLectures.value = localLectures.value.map((item) =>
          item.id === record.id
            ? {
                ...record,
                editVersion: version
              }
            : item
        );
        baseline.value = submitted;
      } else {
        if (onlineConflict.value) {
          throw new Error('请先备份并重新读取在线版本');
        }
        const payload = bookSaveBody(data.revision, data.chapters);
        const saved = JSON.parse(baseline.value);
        const savedSections = new Map(
          saved.chapters
            .flatMap((chapter) => chapter.sections)
            .map((section) => [section.occurrence_id, section])
        );
        for (const chapter of payload.chapters) {
          for (const section of chapter.sections) {
            const previous = savedSections.get(section.occurrence_id);
            if (previous && section.source === previous.source) {
              delete section.source;
            }
            if (previous && section.animation_source === previous.animation_source) {
              delete section.animation_source;
            }
          }
        }
        const result = await bookApi.saveRevision(data.revision.id, payload);
        if (epoch !== identityEpoch) {
          onlineConflict.value = true;
          notify('账号状态已变化，当前修改已保留，请重新核对保存结果', 'warn', 0);
          return;
        }
        if (
          !Number.isInteger(result?.revision?.edit_version) ||
          !Array.isArray(result.chapters) ||
          result.chapters.some(
            (chapter) =>
              !chapter.occurrence_id ||
              !Array.isArray(chapter.sections) ||
              chapter.sections.some((section) => !section.occurrence_id)
          )
        ) {
          onlineConflict.value = true;
          notify('保存请求已成功，但响应不完整，请先备份当前修改并重新读取', 'warn', 0);
          return;
        }
        lectureTrees.value = new Map(lectureTrees.value).set(
          `${lecture.value.key}:version:${result.revision.id}`,
          JSON.parse(JSON.stringify(result.chapters))
        );
        const versions = lectureVersions.value.get(lecture.value.key);
        if (versions) {
          lectureVersions.value = new Map(lectureVersions.value).set(
            lecture.value.key,
            versions.map((version) =>
              version.id === result.revision.id
                ? {
                    ...version,
                    ...result.revision
                  }
                : version
            )
          );
        }
        if (snapshot() === submitted) {
          const sources = new Map(
            data.chapters
              .flatMap((chapter) => chapter.sections)
              .filter((section) => typeof section.source === 'string')
              .map((section) => [section.occurrence_id, section.source])
          );
          const animations = new Map(
            data.chapters
              .flatMap((chapter) => chapter.sections)
              .filter((section) => typeof section.animation_source === 'string')
              .map((section) => [section.occurrence_id, section.animation_source])
          );
          for (const chapter of result.chapters) {
            for (const section of chapter.sections) {
              if (sources.has(section.occurrence_id)) {
                section.source = sources.get(section.occurrence_id);
              }
              if (animations.has(section.occurrence_id)) {
                section.animation_source = animations.get(section.occurrence_id);
              }
            }
          }
          revision.value = result.revision;
          chapters.value = result.chapters;
          baseline.value = snapshot();
        } else {
          onlineConflict.value = true;
          notify('保存期间内容发生变化，当前修改已保留，请备份后重新读取在线版本', 'warn', 0);
          return;
        }
      }
      notify(lecture.value.isLocal ? '本地课程已保存' : '在线草稿已保存', 'success');
    } catch (err) {
      if (err.status === 409 && !lecture.value.isLocal) {
        onlineConflict.value = true;
      }
      notify(
        err.status === 409
          ? `${err.message || '保存冲突'}，当前修改已保留，请核对后重新读取版本`
          : err.message || '保存失败，当前修改已保留',
        'error'
      );
    } finally {
      saving.value = false;
    }
  }

  async function saveCurrentSection() {
    const section = selectedSection.value;
    const saved = JSON.parse(baseline.value);
    const oldChapter = saved.chapters.find((chapter) =>
      chapter.sections.some((item) => item.occurrence_id === section?.occurrence_id)
    );
    const oldSection = oldChapter?.sections.find(
      (item) => item.occurrence_id === section?.occurrence_id
    );
    if (!section || !oldSection) {
      notify('请先保存新建的小节目录', 'warn');
      return;
    }
    if (selectedChapter.value?.occurrence_id !== oldChapter.occurrence_id) {
      notify('请先保存小节目录的调整', 'warn');
      return;
    }
    if (!section.slug?.trim() || !section.title?.trim()) {
      notify('请填写小节标识和名称', 'warn');
      return;
    }
    if (onlineConflict.value) {
      notify('请先备份并重新读取在线版本', 'warn');
      return;
    }
    const sent = JSON.parse(JSON.stringify(section));
    const epoch = identityEpoch;
    saving.value = true;
    draftRefreshSequence++;
    try {
      const result = await bookApi.saveSection(revision.value.id, sent.occurrence_id, {
        edit_version: revision.value.edit_version,
        slug: sent.slug,
        tag: sent.tag || '',
        title: sent.title,
        summary: sent.summary || '',
        source: sent.source,
        animation_source: sent.animation_source || ''
      });
      if (
        epoch !== identityEpoch ||
        !Number.isInteger(result?.edit_version) ||
        result?.section?.occurrence_id !== sent.occurrence_id
      ) {
        onlineConflict.value = true;
        notify('保存结果需要重新核对，请先备份当前修改', 'warn', 0);
        return;
      }
      revision.value.edit_version = result.edit_version;
      saved.revision.edit_version = result.edit_version;
      Object.assign(oldSection, result.section);
      if (JSON.stringify(section) === JSON.stringify(sent)) {
        Object.assign(section, result.section);
      }
      baseline.value = JSON.stringify(saved);
      notify('当前小节已保存', 'success');
    } catch (err) {
      if (err.status === 409) {
        onlineConflict.value = true;
      }
      notify(
        err.status === 409
          ? `${err.message || '保存冲突'}，当前修改已保留，请核对后重新读取版本`
          : err.message || '保存失败，当前修改已保留',
        'error'
      );
    } finally {
      saving.value = false;
    }
  }

  async function updateOnlineCover(cover) {
    if (
      !canEditOnline.value ||
      revision.value?.status !== 'draft' ||
      saving.value ||
      loading.value
    ) {
      return;
    }
    if (dirty.value) {
      notify('请先保存或放弃图书修改，再修改封面', 'warn');
      return;
    }
    if (onlineConflict.value) {
      notify('请先备份并重新读取在线版本', 'warn');
      return;
    }
    const context = lecture.value;
    const currentRevision = revision.value;
    const epoch = identityEpoch;
    const version = currentRevision.edit_version;
    saving.value = true;
    draftRefreshSequence++;
    try {
      const result = cover
        ? await bookApi.setCover(currentRevision.id, version, cover)
        : await bookApi.removeCover(currentRevision.id, version);
      if (
        epoch !== identityEpoch ||
        lecture.value !== context ||
        revision.value !== currentRevision ||
        String(result?.revision_id) !== String(currentRevision.id) ||
        !Number.isInteger(result?.edit_version) ||
        result.edit_version <= version ||
        result.has_cover !== Boolean(cover)
      ) {
        onlineConflict.value = true;
        notify('封面保存结果需要重新核对，请重新读取图书', 'warn', 0);
        return;
      }
      currentRevision.edit_version = result.edit_version;
      currentRevision.has_cover = result.has_cover;
      currentRevision.cover_hash = result.cover_hash || '';
      if (currentRevision.metadata?.cover !== undefined) {
        const metadata = {
          ...currentRevision.metadata
        };
        delete metadata.cover;
        currentRevision.metadata = metadata;
      }
      baseline.value = snapshot();
      notify(cover ? '封面已保存' : '封面已删除', 'success');
    } catch (error) {
      if (error.status === 409 || !error.status) {
        onlineConflict.value = true;
      }
      notify(
        error.status === 409
          ? '图书已发生变化，请重新读取后再修改封面'
          : !error.status
            ? '封面保存结果未能确认，请重新读取图书'
            : error.message || '封面保存失败，请重试',
        'error'
      );
    } finally {
      saving.value = false;
    }
  }

  async function reloadConflictedLecture() {
    const item = lectures.value.find((entry) => entry.id === lecture.value?.id);
    if (item) {
      await selectLecture(item, 'online', true);
    }
  }

  function discard() {
    sectionPanel.value?.resetLatexDraft();
    if (!baseline.value) {
      return;
    }
    const saved = JSON.parse(baseline.value);
    revision.value = saved.revision;
    chapters.value = saved.chapters;
    if (lecture.value?.isLocal) {
      lecture.value.slug = saved.slug;
    }
    selected.value = {
      type: 'lecture',
      id: ''
    };
  }

  function closeSubmit() {
    submitOpen.value = false;
    clearInterval(submitTimer);
    submitTimer = null;
  }

  function openSubmit() {
    if (
      !canEditOnline.value ||
      !canEdit.value ||
      saving.value ||
      pendingSnapshotId.value ||
      onlineConflict.value
    ) {
      return;
    }
    if (dirty.value) {
      notify('请先保存所有修改，再提交审核', 'warn');
      return;
    }
    const versions = lectureVersions.value.get(lecture.value.key);
    const versionNumbers = versions?.map((version) => version.revision_no);
    const expectedVersion =
      versionNumbers?.length &&
      versionNumbers.every((number) => Number.isSafeInteger(number) && number > 0)
        ? Math.max(...versionNumbers) + 1
        : null;
    submitTarget.value = {
      id: revision.value.id,
      editVersion: revision.value.edit_version,
      title: revision.value.title,
      expectedVersion,
      chapterCount: chapters.value.length,
      sectionCount: chapters.value.reduce((count, chapter) => count + chapter.sections.length, 0)
    };
    submitCountdown.value = 5;
    submitDeadline = Date.now() + 5000;
    submitOpen.value = true;
    clearInterval(submitTimer);
    submitTimer = setInterval(() => {
      submitCountdown.value = Math.max(0, Math.ceil((submitDeadline - Date.now()) / 1000));
      if (!submitCountdown.value) {
        clearInterval(submitTimer);
        submitTimer = null;
      }
    }, 200);
  }

  async function submitDraft() {
    if (
      !submitOpen.value ||
      Date.now() < submitDeadline ||
      !submitTarget.value ||
      !canEditOnline.value ||
      !canEdit.value ||
      dirty.value ||
      saving.value ||
      pendingSnapshotId.value ||
      onlineConflict.value
    ) {
      return;
    }
    if (
      revision.value.id !== submitTarget.value.id ||
      revision.value.edit_version !== submitTarget.value.editVersion
    ) {
      closeSubmit();
      notify('草稿状态已变化，请重新检查后提交', 'warn');
      return;
    }
    draftRefreshSequence++;
    const epoch = identityEpoch;
    saving.value = true;
    try {
      const result = await bookApi.submitRevision(revision.value.id, revision.value.edit_version);
      if (epoch !== identityEpoch) {
        onlineConflict.value = true;
        notify('账号状态已变化，请重新核对提交结果', 'warn', 0);
        return;
      }
      const submittedRevision = result?.snapshot?.revision || result?.snapshot;
      if (!submittedRevision?.id || !Number.isInteger(result.draft_edit_version)) {
        onlineConflict.value = true;
        notify('提交请求已成功，但响应不完整，请重新读取草稿状态', 'warn', 0);
        return;
      }
      pendingSnapshotId.value = submittedRevision.id;
      treeEpoch++;
      treeLoadingKeys.value = new Set();
      const versions = lectureVersions.value.get(lecture.value.key) || [];
      lectureVersions.value = new Map(lectureVersions.value).set(lecture.value.key, [
        submittedRevision,
        ...versions.filter((item) => item.id !== submittedRevision.id)
      ]);
      revision.value.edit_version = result.draft_edit_version;
      baseline.value = snapshot();
      closeSubmit();
      try {
        const updated = await bookApi.revisions(lecture.value.id);
        lectureVersions.value = new Map(lectureVersions.value).set(lecture.value.key, updated);
        const versionLabel = Number.isSafeInteger(submittedRevision.revision_no)
          ? ` V${submittedRevision.revision_no}`
          : '';
        notify(`审核快照${versionLabel}已提交，草稿可继续编辑`, 'success');
      } catch {
        const versionLabel = Number.isSafeInteger(submittedRevision.revision_no)
          ? ` V${submittedRevision.revision_no}`
          : '';
        notify(`审核快照${versionLabel}已提交，但版本列表刷新失败，请稍后刷新`, 'warn');
      }
    } catch (err) {
      notify(err.message || '提交审核失败', 'error');
    } finally {
      saving.value = false;
    }
  }

  async function refreshDraftOnVisible() {
    if (
      document.visibilityState !== 'visible' ||
      !ownsContext.value ||
      !lecture.value?.hasPrivateAccess ||
      authStatus.value !== 'authenticated' ||
      saving.value ||
      loading.value
    ) {
      return;
    }
    const id = revision.value.id;
    const courseKey = lecture.value.key;
    const sequence = ++draftRefreshSequence;
    try {
      const [latest, versions] = await Promise.all([
        canEditOnline.value && revision.value?.status === 'draft'
          ? bookApi.outline(lecture.value.slug, id)
          : Promise.resolve(null),
        bookApi.revisions(lecture.value.id)
      ]);
      if (
        sequence !== draftRefreshSequence ||
        lecture.value?.key !== courseKey ||
        revision.value?.id !== id ||
        saving.value
      ) {
        return;
      }
      lectureVersions.value = new Map(lectureVersions.value).set(courseKey, versions);
      pendingSnapshotId.value =
        versions.find((version) => version.status === 'pending')?.id || null;
      if (!latest) {
        return;
      }
      if (latest.book?.kind !== lecture.value.kind || latest.book?.id !== lecture.value.id) {
        throw new Error('图书版本类型缺失，请更新服务后重试');
      }
      if (latest.revision.edit_version === revision.value.edit_version) {
        return;
      }
      if (dirty.value) {
        onlineConflict.value = true;
        notify('在线草稿已更新，当前修改已保留，请备份后重新读取', 'warn', 0);
        return;
      }
      revision.value = latest.revision;
      chapters.value = latest.chapters;
      baseline.value = snapshot();
      lectureTrees.value = new Map(lectureTrees.value).set(
        `${courseKey}:version:${latest.revision.id}`,
        JSON.parse(JSON.stringify(latest.chapters))
      );
      selected.value = {
        type: 'lecture',
        id: ''
      };
      notify('在线草稿已更新', 'info');
    } catch (err) {
      if (sequence === draftRefreshSequence) {
        notify(err.message || '检查在线草稿更新失败', 'error');
      }
    }
  }

  async function refreshTree() {
    await loadLectures();
    if (lecture.value?.hasPrivateAccess && authStatus.value === 'authenticated') {
      await refreshDraftOnVisible();
    }
  }

  function addChapter() {
    topbarRef.value?.expand('group', lecture.value.isLocal ? 'local' : 'online');
    topbarRef.value?.expand('lecture', lecture.value.key);
    if (lecture.value.hasPrivateAccess) {
      topbarRef.value?.expand('version', `${lecture.value.key}:version:${revision.value.id}`);
    }
    const item = {
      occurrence_id: crypto.randomUUID(),
      slug: '',
      title: '',
      tag: '',
      summary: '',
      sections: []
    };
    chapters.value.push(item);
    selected.value = {
      type: 'chapter',
      id: item.occurrence_id
    };
  }
  function addSection(chapter) {
    const key = lecture.value.hasPrivateAccess
      ? `${lecture.value.key}:version:${revision.value.id}`
      : lecture.value.key;
    topbarRef.value?.expand('chapter', `${key}:${chapter.occurrence_id}`);
    const item = {
      occurrence_id: crypto.randomUUID(),
      slug: '',
      title: '',
      tag: '',
      summary: '',
      source: '',
      animation_source: ''
    };
    chapter.sections.push(item);
    selected.value = {
      type: 'section',
      id: item.occurrence_id
    };
  }
  function showImportedSections() {
    if (!lecture.value || !selectedChapter.value) {
      return;
    }
    const key = lecture.value.hasPrivateAccess
      ? `${lecture.value.key}:version:${revision.value.id}`
      : lecture.value.key;
    topbarRef.value?.expand('chapter', `${key}:${selectedChapter.value.occurrence_id}`);
  }
  function move(list, index, offset) {
    const target = index + offset;
    if (index < 0 || index >= list.length || target < 0 || target >= list.length) {
      return;
    }
    [list[index], list[target]] = [list[target], list[index]];
  }
  function removeChapter(chapter) {
    chapters.value.splice(chapters.value.indexOf(chapter), 1);
    selected.value = {
      type: 'lecture',
      id: ''
    };
  }
  function removeSection(chapter, section) {
    chapter.sections.splice(chapter.sections.indexOf(section), 1);
    selected.value = {
      type: 'chapter',
      id: chapter.occurrence_id
    };
  }

  async function selectBookGroup(groupId) {
    if (bookGroup.value === groupId) {
      topbarRef.value?.close();
      return;
    }
    if (!(await confirmLeave())) {
      return;
    }
    if (
      (groupId !== 'local' && !canBrowseOnline.value) ||
      (groupId === 'all' && !canManageAll.value)
    ) {
      return;
    }
    summarySequence++;
    draftRefreshSequence++;
    bookGroup.value = groupId;
    summaryId.value = null;
    summaryItem.value = null;
    summaryError.value = '';
    summaryLoading.value = false;
    lecture.value = null;
    revision.value = null;
    chapters.value = [];
    baseline.value = '';
    pendingSnapshotId.value = null;
    onlineConflict.value = false;
    selected.value = {
      type: 'lecture',
      id: ''
    };
    topbarRef.value?.close();
  }

  async function selectTreeNode(node) {
    if (contentLoading.value || saving.value || createOpen.value) {
      return;
    }
    const preview = previewTreeSelection(node);
    function acceptSelection() {
      pendingSelection.value = preview;
      topbarRef.value?.close();
    }
    try {
      await applyTreeSelection(node, acceptSelection);
    } finally {
      if (pendingSelection.value === preview) {
        pendingSelection.value = null;
      }
    }
  }

  function previewTreeSelection(node) {
    if (node.type === 'chapter' || node.type === 'section') {
      const chapter = chapters.value.find((item) =>
        item.sections.some((section) => section.occurrence_id === node.occurrenceId)
      );
      const chapterTitle = chapter?.title || chapter?.slug;
      return {
        book: bookTitle.value,
        contents: chapterTitle ? `${chapterTitle} / ${node.label}` : node.label
      };
    }
    const item = node.item;
    const versions =
      node.source === 'online' && node.group !== 'all'
        ? lectureVersions.value.get(`online:${item.id}`) || []
        : [];
    const version =
      node.version || versions.find((entry) => entry.status === 'draft') || versions[0];
    const title =
      version?.title ||
      item.revision?.title ||
      item.latest_revision?.title ||
      item.title ||
      item.slug ||
      t('未命名图书');
    const versionLabel =
      version?.status === 'draft'
        ? t('草稿')
        : version?.revision_no == null
          ? ''
          : `V${version.revision_no}`;
    return {
      book: versionLabel ? `${title} · ${versionLabel}` : title,
      contents: ''
    };
  }

  async function applyTreeSelection(node, onAccepted) {
    if (node.type === 'lecture' && node.group === 'all') {
      await openManageSummary(node.item, false, onAccepted);
      return;
    }
    if (node.type === 'lecture') {
      if (await selectLecture(node.item, node.source, false, false, onAccepted)) {
        summarySequence++;
        summaryId.value = null;
        selected.value = {
          type: 'lecture',
          id: ''
        };
      }
    } else if (node.type === 'version') {
      if (await selectRevision(node, onAccepted)) {
        summarySequence++;
        summaryId.value = null;
        selected.value = {
          type: 'lecture',
          id: ''
        };
      }
    } else if (node.type === 'chapter' || node.type === 'section') {
      if (node.versionId != null) {
        if (
          !(await selectRevision(
            {
              ...node,
              id: `${node.courseKey}:version:${node.versionId}`,
              revisionId: node.versionId
            },
            onAccepted
          ))
        ) {
          return;
        }
      } else if (!(await selectLecture(node.item, node.source, false, false, onAccepted))) {
        return;
      }
      if (node.type === 'section' && !lecture.value.isLocal) {
        const section = chapters.value
          .flatMap((chapter) => chapter.sections)
          .find((item) => item.occurrence_id === node.occurrenceId);
        if (section && typeof section.source !== 'string') {
          const saved = JSON.parse(baseline.value);
          const chapter = saved.chapters.find((item) =>
            item.sections.some((entry) => entry.occurrence_id === node.occurrenceId)
          );
          const original = chapter?.sections.find(
            (item) => item.occurrence_id === node.occurrenceId
          );
          if (!original) {
            notify('小节目录已变化，请先保存目录', 'warn');
            return;
          }
          const sequence = loadSequence;
          loading.value = true;
          try {
            const result = await bookApi.section(
              lecture.value.slug,
              revision.value.id,
              chapter.slug,
              original.slug,
              revision.value.edit_version
            );
            if (sequence !== loadSequence) {
              return;
            }
            if (
              result.occurrence_id !== node.occurrenceId ||
              result.edit_version !== revision.value.edit_version ||
              typeof result.source !== 'string'
            ) {
              throw new Error('小节内容与目录不一致');
            }
            section.source = result.source;
            section.animation_source = result.animation_source || '';
            original.source = result.source;
            original.animation_source = result.animation_source || '';
            baseline.value = JSON.stringify(saved);
          } catch (err) {
            if (sequence !== loadSequence) {
              return;
            }
            if (err.status === 409) {
              onlineConflict.value = true;
            }
            notify(err.message || '小节加载失败', 'error');
            return;
          } finally {
            if (sequence === loadSequence) {
              loading.value = false;
            }
          }
        }
      }
      selected.value = {
        type: node.type,
        id: node.occurrenceId
      };
      summarySequence++;
      summaryId.value = null;
    }
  }

  function expandTreeNode(node) {
    if (!canBrowseOnline.value) {
      return;
    }
    if (
      !['lecture', 'version'].includes(node.type) ||
      node.source !== 'online' ||
      treeLoadingKeys.value.has(node.id)
    ) {
      return;
    }
    if (node.type === 'lecture' && node.item.canViewPrivate && lectureVersions.value.has(node.id)) {
      return;
    }
    if (
      node.type === 'lecture' &&
      !node.item.canViewPrivate &&
      (lecture.value?.key === node.id || lectureTrees.value.has(node.id))
    ) {
      return;
    }
    if (
      node.type === 'version' &&
      ((lecture.value?.key === node.courseKey && revision.value?.id === node.revisionId) ||
        lectureTrees.value.has(node.id))
    ) {
      return;
    }
    const epoch = treeEpoch;
    treeLoadingKeys.value = new Set(treeLoadingKeys.value).add(node.id);
    requestAnimationFrame(async () => {
      if (epoch !== treeEpoch) {
        return;
      }
      try {
        if (node.type === 'lecture' && node.item.canViewPrivate) {
          const versions = await getCourseVersions(node.item);
          if (epoch === treeEpoch) {
            lectureVersions.value = new Map(lectureVersions.value).set(node.id, versions);
          }
        } else {
          const data = await bookApi.outline(
            node.item.slug,
            node.type === 'version' ? node.revisionId : undefined
          );
          if (epoch === treeEpoch) {
            lectureTrees.value = new Map(lectureTrees.value).set(node.id, data.chapters);
          }
        }
      } catch (err) {
        if (epoch === treeEpoch) {
          notify(err.message || '加载在线课程目录失败', 'error');
        }
      } finally {
        if (epoch === treeEpoch) {
          const next = new Set(treeLoadingKeys.value);
          next.delete(node.id);
          treeLoadingKeys.value = next;
        }
      }
    });
  }

  function openDeleteLecture() {
    const item = lectures.value.find((entry) => entry.id === lecture.value?.id);
    if (
      !item ||
      item.publication_status !== 'archived' ||
      !canBrowseOnline.value ||
      currentUser.value?.role !== 'super_admin' ||
      saving.value
    ) {
      return;
    }
    if (lecture.value?.id === item.id && dirty.value) {
      notify('请先保存或放弃该图书的未保存修改，再删除', 'warn');
      return;
    }
    deleteLectureTarget.value = {
      id: item.id,
      title: revision.value?.title || item.title || item.slug,
      userId: currentUser.value.id
    };
  }

  async function confirmDeleteLecture() {
    const target = deleteLectureTarget.value;
    const item = lectures.value.find((entry) => entry.id === target?.id);
    if (
      !target ||
      !item ||
      item.publication_status !== 'archived' ||
      !canBrowseOnline.value ||
      currentUser.value?.role !== 'super_admin' ||
      currentUser.value?.id !== target.userId ||
      archiveBusy.value ||
      saving.value
    ) {
      return;
    }
    if (lecture.value?.id === target.id && dirty.value) {
      notify('当前图书有未保存的修改，请先处理后再删除', 'warn');
      return;
    }
    const epoch = identityEpoch;
    archiveBusy.value = true;
    try {
      await bookApi.remove(target.id);
      deleteLectureTarget.value = null;
      if (epoch !== identityEpoch) {
        notify('删除请求已完成，账号状态已变化，请重新核对图书列表', 'warn', 0);
        return;
      }
      listSequence++;
      treeEpoch++;
      versionRequests.clear();
      treeLoadingKeys.value = new Set();
      lectureTrees.value = new Map();
      lectureVersions.value = new Map();
      versionNameErrors.value = new Set();
      lectures.value = lectures.value.filter((entry) => entry.id !== target.id);
      if (lecture.value?.id === target.id && !lecture.value.isLocal) {
        lecture.value = null;
        revision.value = null;
        chapters.value = [];
        baseline.value = '';
        selected.value = {
          type: 'lecture',
          id: ''
        };
        pendingSnapshotId.value = null;
        onlineConflict.value = false;
      }
      notify('图书已永久删除', 'success');
      await loadLectures();
    } catch (err) {
      if (epoch !== identityEpoch) {
        notify('删除结果未能确认，请重新核对图书列表', 'warn', 0);
      } else if (err.status === 404 || err.status === 409) {
        deleteLectureTarget.value = null;
        notify(
          err.status === 404 ? '图书不存在，正在刷新列表' : '图书不再处于归档状态，正在刷新列表',
          'warn'
        );
        await loadLectures();
      } else {
        notify(err.message || '删除失败，请稍后重试', 'error');
      }
    } finally {
      archiveBusy.value = false;
    }
  }

  async function restoreLecture() {
    const context = lecture.value;
    const item = lectures.value.find((entry) => entry.id === context?.id);
    if (
      !context ||
      !item ||
      !isArchived.value ||
      !canBrowseOnline.value ||
      archiveBusy.value ||
      saving.value
    ) {
      return;
    }
    if (currentUser.value?.role !== 'super_admin' && item.owner_id !== currentUser.value?.id) {
      return;
    }
    const epoch = identityEpoch;
    archiveBusy.value = true;
    try {
      const result = await bookApi.restore(item.id);
      if (epoch !== identityEpoch) {
        notify('恢复请求已完成，账号状态已变化，请重新核对图书列表', 'warn', 0);
        return;
      }
      if (
        result?.id === item.id &&
        ['withdrawn', 'unpublished'].includes(result.publication_status)
      ) {
        context.publicationStatus = result.publication_status;
        lectures.value = lectures.value.map((entry) =>
          entry.id === item.id
            ? {
                ...entry,
                ...result,
                isPublic: false
              }
            : entry
        );
        notify('图书已恢复，当前未公开', 'success');
      } else {
        notify('恢复请求已完成，正在重新读取图书状态', 'warn', 0);
      }
      await loadLectures();
    } catch (err) {
      notify(
        epoch === identityEpoch
          ? err.message || '恢复失败，请稍后重试'
          : '恢复结果未能确认，请重新核对图书列表',
        'error'
      );
    } finally {
      archiveBusy.value = false;
    }
  }

  function openArchive(node) {
    const item = lectures.value.find((entry) => entry.id === node.item?.id);
    if (
      !item ||
      item.publication_status === 'archived' ||
      !canBrowseOnline.value ||
      archiveBusy.value
    ) {
      return;
    }
    if (currentUser.value?.role !== 'super_admin' && item.owner_id !== currentUser.value?.id) {
      return;
    }
    if (lecture.value?.key === node.id && dirty.value) {
      notify('请先保存或放弃该图书的未保存修改，再归档', 'warn');
      return;
    }
    archiveTarget.value = {
      id: item.id,
      title: node.label,
      ownerId: item.owner_id,
      userId: currentUser.value.id
    };
  }

  async function confirmArchive() {
    const target = archiveTarget.value;
    if (
      !target ||
      archiveBusy.value ||
      !canBrowseOnline.value ||
      currentUser.value?.id !== target.userId
    ) {
      return;
    }
    if (currentUser.value?.role !== 'super_admin' && currentUser.value?.id !== target.ownerId) {
      return;
    }
    if (lecture.value?.key === `online:${target.id}` && dirty.value) {
      notify('请先保存或放弃该图书的未保存修改，再归档', 'warn');
      return;
    }
    const epoch = identityEpoch;
    archiveBusy.value = true;
    try {
      const result = await bookApi.setPublication(target.id, {
        publication_status: 'archived'
      });
      if (epoch !== identityEpoch) {
        archiveTarget.value = null;
        notify('归档请求已完成，账号状态已变化，请重新核对图书列表', 'warn', 0);
        return;
      }
      listSequence++;
      archiveTarget.value = null;
      if (result?.id !== target.id || result?.publication_status !== 'archived') {
        notify('归档请求已成功，但返回数据不完整，正在重新读取图书列表', 'warn', 0);
        await loadLectures();
        return;
      }
      if (lecture.value?.id === target.id && !lecture.value.isLocal) {
        lecture.value.publicationStatus = 'archived';
      }
      lectures.value = lectures.value.map((item) =>
        item.id === target.id
          ? {
              ...item,
              ...result,
              isPublic: false
            }
          : item
      );
      topbarRef.value?.expand('group', 'archived');
      if (lecture.value?.key === `online:${target.id}`) {
        topbarRef.value?.expand('lecture', lecture.value.key);
        if (lecture.value.hasPrivateAccess && revision.value?.id) {
          topbarRef.value?.expand('version', `${lecture.value.key}:version:${revision.value.id}`);
        }
      }
      notify('图书已归档', 'success');
      await loadLectures();
    } catch (err) {
      if (epoch === identityEpoch) {
        notify(err.message || '归档失败，请稍后重试', 'error');
      } else {
        notify('归档结果未能确认，账号状态已变化，请重新核对图书列表', 'warn', 0);
      }
    } finally {
      if (epoch !== identityEpoch) {
        archiveTarget.value = null;
      }
      archiveBusy.value = false;
    }
  }

  async function addTreeNode(node) {
    if (node.type === 'group') {
      openCreate(node.id);
      return;
    }
    if (node.type === 'lecture' && lecture.value?.key !== node.id) {
      if (!(await selectLecture(node.item, node.source))) {
        return;
      }
    }
    if (node.type === 'lecture' && node.source === 'online' && revision.value?.status !== 'draft') {
      const draft = (lectureVersions.value.get(node.id) || []).find(
        (version) => version.status === 'draft'
      );
      if (!draft) {
        notify('该课程暂无可编辑的草稿', 'warn');
        return;
      }
      if (
        !(await selectRevision({
          id: `${node.id}:version:${draft.id}`,
          courseKey: node.id,
          revisionId: draft.id,
          item: node.item
        }))
      ) {
        return;
      }
    }
    if (
      node.type === 'version' &&
      node.version?.status === 'draft' &&
      (lecture.value?.key !== node.courseKey || revision.value?.id !== node.revisionId)
    ) {
      if (!(await selectRevision(node))) {
        return;
      }
    }
    if (!canEdit.value || saving.value || lecture.value?.key !== (node.courseKey || node.id)) {
      return;
    }
    if (node.versionId != null && node.versionId !== revision.value?.id) {
      return;
    }
    summarySequence++;
    summaryId.value = null;
    if (node.type === 'lecture' || node.type === 'version') {
      topbarRef.value?.expand(
        'group',
        node.group === 'all' ? 'all' : lecture.value.isLocal ? 'local' : 'online'
      );
      topbarRef.value?.expand('lecture', lecture.value.key);
      addChapter();
    } else if (node.type === 'chapter') {
      const chapter = chapters.value.find((item) => item.occurrence_id === node.occurrenceId);
      if (chapter) {
        topbarRef.value?.expand('chapter', node.id);
        addSection(chapter);
      }
    }
  }

  function moveTreeNode({ node, delta }) {
    if (!canEdit.value || saving.value || lecture.value?.key !== node.courseKey) {
      return;
    }
    if (node.versionId != null && node.versionId !== revision.value?.id) {
      return;
    }
    if (node.type === 'chapter') {
      move(
        chapters.value,
        chapters.value.findIndex((item) => item.occurrence_id === node.occurrenceId),
        delta
      );
    } else if (node.type === 'section') {
      const chapter = chapters.value.find((item) =>
        item.sections.some((section) => section.occurrence_id === node.occurrenceId)
      );
      if (chapter) {
        move(
          chapter.sections,
          chapter.sections.findIndex((item) => item.occurrence_id === node.occurrenceId),
          delta
        );
      }
    }
  }

  async function askRemoveTreeNode(node) {
    if (treeBusy.value || saving.value || loading.value || createOpen.value || removeTarget.value) {
      return;
    }
    if (node.versionId != null && node.versionId !== revision.value?.id) {
      return;
    }
    if (node.type === 'lecture' && node.source === 'local') {
      if (lecture.value?.key === node.id && !(await confirmLeave())) {
        return;
      }
      removeTarget.value = node;
    } else if (canEdit.value && lecture.value?.key === node.courseKey) {
      removeTarget.value = node;
    }
  }

  async function confirmRemoveTreeNode() {
    const node = removeTarget.value;
    if (!node || treeBusy.value) {
      return;
    }
    if (node.type === 'lecture' && node.source === 'local') {
      treeBusy.value = true;
      try {
        await deleteLocalLecture(node.item.id);
        localLectures.value = localLectures.value.filter((item) => item.id !== node.item.id);
        if (lecture.value?.key === node.id) {
          lecture.value = null;
          revision.value = null;
          chapters.value = [];
          baseline.value = '';
        }
        removeTarget.value = null;
      } catch (err) {
        notify(err.message || '删除本地课程失败', 'error');
      } finally {
        treeBusy.value = false;
      }
      return;
    }
    if (!canEdit.value || saving.value || lecture.value?.key !== node.courseKey) {
      removeTarget.value = null;
      return;
    }
    if (node.versionId != null && node.versionId !== revision.value?.id) {
      removeTarget.value = null;
      return;
    }
    const chapter = chapters.value.find(
      (item) =>
        item.occurrence_id === node.occurrenceId ||
        item.sections.some((section) => section.occurrence_id === node.occurrenceId)
    );
    if (chapter && node.type === 'chapter') {
      removeChapter(chapter);
    } else if (chapter && node.type === 'section') {
      const section = chapter.sections.find((item) => item.occurrence_id === node.occurrenceId);
      if (section) {
        removeSection(chapter, section);
      }
    }
    removeTarget.value = null;
  }

  async function revalidatePermission(epoch) {
    const context = lecture.value;
    if (!context?.hasPrivateAccess || !ownsContext.value || !canBrowseOnline.value) {
      return;
    }
    try {
      const [items, collaborators] = await Promise.all([
        bookApi.mine(),
        bookApi.collaborators(context.id)
      ]);
      if (epoch !== identityEpoch || lecture.value !== context || !ownsContext.value) {
        return;
      }
      const item = items.find((entry) => entry.id === context.id);
      if (!item) {
        throw new Error('图书访问权限已变化');
      }
      context.publicationStatus = item.publication_status;
      context.canEdit =
        currentUser.value?.role === 'super_admin' ||
        item.owner_id === currentUser.value?.id ||
        collaborators.some(
          (entry) => entry.user_id === currentUser.value?.id && entry.permission === 'edit'
        );
      context.permissionValid = true;
    } catch {
      if (epoch === identityEpoch && lecture.value === context) {
        notify('无法确认图书编辑权限，请重新读取图书', 'error');
      }
    }
  }

  watch(
    [authStatus, () => currentUser.value?.id, () => currentUser.value?.role],
    () => {
      identityEpoch++;
      loadSequence++;
      listSequence++;
      draftRefreshSequence++;
      pendingSelection.value = null;
      loading.value = false;
      loadingKey.value = '';
      lectures.value = [];
      managedLectures.value = [];
      managedLoading.value = false;
      managedError.value = '';
      summarySequence++;
      summaryId.value = null;
      summaryItem.value = null;
      closeSubmit();
      closeLectureImport();
      removeTarget.value = null;
      deleteLectureTarget.value = null;
      if (!archiveBusy.value) {
        archiveTarget.value = null;
      }
      if (createSource.value === 'online') {
        createOpen.value = false;
      }
      downloadOpen.value = false;
      if (lecture.value && !lecture.value.isLocal) {
        lecture.value.permissionValid = false;
      }
      treeEpoch++;
      treeLoadingKeys.value = new Set();
      lectureTrees.value = new Map();
      lectureVersions.value = new Map();
      versionNameErrors.value = new Set();
      versionRequests.clear();
      loadLectures();
      revalidatePermission(identityEpoch);
    },
    {
      immediate: true,
      flush: 'sync'
    }
  );
  onMounted(() => {
    initAuth();
    document.addEventListener('visibilitychange', refreshDraftOnVisible);
  });
  onUnmounted(() => {
    summarySequence++;
    importSequence++;
    loadSequence++;
    listSequence++;
    treeEpoch++;
    closeSubmit();
    draftRefreshSequence++;
    document.removeEventListener('visibilitychange', refreshDraftOnVisible);
  });
  const courseOpen = computed(
    () => !!revision.value && ownsContext.value && selected.value.type === 'lecture'
  );
  const editorBusy = computed(() => saving.value || loading.value || createOpen.value);
  const courseFields = useCourseFields({
    lecture,
    revision,
    editable: canEdit,
    dirty,
    onCoverChange: updateOnlineCover,
    courseOpen
  });
  const {
    bookKind,
    kindLabel,
    selectedCategory,
    animationBase,
    animationBaseBusy,
    animationBaseError,
    setAnimationBase,
    importAnimationBase,
    coverInput,
    coverLoading,
    coverError,
    loadCover,
    cover,
    changeCover,
    removeCover
  } = courseFields;
  const { animationPackage, animationError, animationLoading, chooseAnimation } = useSectionFields(
    selectedSection,
    computed(() => revision.value?.metadata?.animation_base || null)
  );
  const {
    sectionImportOpen,
    sectionImportReading,
    sectionImportItems,
    closeSectionImport,
    selectSectionFiles,
    readSectionFiles,
    confirmSectionImport
  } = useSectionImport(selectedChapter, canEdit, editorBusy, showImportedSections);

  const archiveStep = ref(1);
  const deleteStep = ref(1);
  const archiveImpact =
    '归档后图书只供查看，各版本及内容会保留，推荐状态会清除。归档期间不能提交、审核或上架；恢复后也不会自动公开。';
  watch(archiveTarget, (target) => {
    if (target) {
      archiveStep.value = 1;
    }
  });
  watch(deleteLectureTarget, (target) => {
    if (target) {
      deleteStep.value = 1;
    }
  });
  function closeArchiveConfirm() {
    if (!archiveBusy.value) {
      archiveTarget.value = null;
    }
  }
  function closeDeleteConfirm() {
    if (!archiveBusy.value) {
      deleteLectureTarget.value = null;
    }
  }
  function advanceArchiveConfirm() {
    if (archiveBusy.value) {
      return;
    }
    if (archiveStep.value < 3) {
      archiveStep.value++;
    } else {
      confirmArchive();
    }
  }
  function retryManageSummary() {
    openManageSummary(
      {
        id: summaryId.value
      },
      true
    );
  }

  return {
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
  };
}
