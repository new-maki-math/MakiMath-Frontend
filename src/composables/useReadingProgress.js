import { computed, ref, watch } from 'vue';

import { authStatus, currentUser } from '../utils/auth.js';
import { readPositions } from '../utils/reading-history.js';

export const readingScope = computed(() => {
  if (authStatus.value === 'initializing') {
    return '';
  }
  return authStatus.value === 'authenticated' && currentUser.value?.id != null
    ? `user:${currentUser.value.id}`
    : 'guest';
});

// 目录可能已经修改，续读入口只关联仍存在的小节。
export function useLastReading(book, source, revisionId, chapters) {
  const lastSection = ref(null);
  watch(
    [readingScope, book, source, revisionId, chapters],
    async ([scope, current, origin, revision, list], _, onCleanup) => {
      let active = true;
      onCleanup(() => {
        active = false;
      });
      lastSection.value = null;
      if (!scope || !current || !list.length) {
        return;
      }
      const positions = await readPositions(scope, {
        bookId: current.id,
        source: origin,
        revisionId: revision
      }).catch(() => []);
      if (!active) {
        return;
      }
      for (const position of positions) {
        const chapter = list.find((item) => item.slug === position.chapterSlug);
        const section = chapter?.sections.find((item) => item.slug === position.sectionSlug);
        if (section) {
          lastSection.value = {
            chapter,
            section
          };
          return;
        }
      }
    },
    {
      immediate: true
    }
  );
  return lastSection;
}
