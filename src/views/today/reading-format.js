import { locale, t } from '../../i18n.js';
import { localDay } from '../../utils/reading-history.js';

export function durationParts(ms = 0) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours) {
    return [
      [hours, t('小时')],
      [minutes % 60, t('分钟')]
    ];
  }
  if (minutes || !seconds) {
    return [[minutes, t('分钟')]];
  }
  return [[seconds, t('秒')]];
}

export function durationText(ms) {
  return durationParts(ms)
    .map(([number, unit]) => `${number} ${unit}`)
    .join(' ');
}

export function readingDate(timestamp, today) {
  const date = new Date(timestamp);
  if (localDay(today) === localDay(date)) {
    return new Intl.DateTimeFormat(locale.value, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).format(date);
  }
  return new Intl.DateTimeFormat(locale.value, {
    year: today.getFullYear() === date.getFullYear() ? undefined : 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(date);
}
