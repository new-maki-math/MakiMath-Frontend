import { shallowRef, watch } from 'vue';

import { authStatus, currentUser } from './auth.js';

export const AI_CREDENTIALS_DATABASE = 'MakiMath_AiCredentials';
export const AI_PROVIDERS = {
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1'
  },
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com'
  },
  other: {
    label: '其他',
    baseUrl: ''
  }
};

const sessions = new Map();
const configuration = shallowRef(null);
export const aiPinLock = shallowRef(null);
const pinRecordId = 'ai-pin-vault';
const pinIterations = 600000;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', {
  fatal: true
});
let unlockedRevision = null;
let sessionGeneration = 0;
let database;

watch(
  [() => currentUser.value?.id, () => authStatus.value === 'expired'],
  () => {
    sessionGeneration++;
    sessions.clear();
    configuration.value = null;
    if (unlockedRevision) {
      unlockedRevision = null;
      refreshAiPinLock().catch(() => {});
    }
  },
  {
    flush: 'sync'
  }
);

export function resolveAiBaseUrl(provider, value = '') {
  if (!Object.hasOwn(AI_PROVIDERS, provider)) {
    throw new Error('请选择服务商');
  }
  let url;
  try {
    url = new URL(provider === 'other' ? value.trim() : AI_PROVIDERS[provider].baseUrl);
  } catch {
    throw new Error('请输入有效的 HTTPS Base URL');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error('Base URL 必须使用 HTTPS，且不能包含凭据、查询参数或片段');
  }
  return url.href.replace(/\/+$/, '');
}

function identity(provider, baseUrl) {
  return `${provider}\n${resolveAiBaseUrl(provider, baseUrl)}`;
}

function openDatabase() {
  if (!globalThis.indexedDB) {
    throw new Error('当前浏览器无法读取本地凭证');
  }
  if (!database) {
    database = new Promise((resolve, reject) => {
      let blocked = false;
      const request = indexedDB.open(AI_CREDENTIALS_DATABASE, 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore('credentials', {
          keyPath: 'id'
        });
      request.onsuccess = () => {
        if (blocked) {
          request.result.close();
          return;
        }
        request.result.onversionchange = () => {
          request.result.close();
          database = null;
        };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => {
        blocked = true;
        reject(new Error('凭证数据库被其他标签页占用'));
      };
    }).catch((error) => {
      database = null;
      throw error;
    });
  }
  return database;
}

async function transact(mode, operation) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('credentials', mode);
    const request = operation(tx.objectStore('credentials'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error || new Error('凭证操作已取消'));
    tx.onerror = () => reject(tx.error || new Error('凭证操作失败'));
  });
}

function validateCredential(credential) {
  if (
    typeof credential !== 'string' ||
    !credential ||
    credential.length > 16384 ||
    /[\r\n]/.test(credential)
  ) {
    throw new Error('请输入有效的 API Key');
  }
}

export function setSessionCredential(provider, baseUrl, credential) {
  validateCredential(credential);
  sessions.set(identity(provider, baseUrl), credential);
}

export function hasSessionCredential(provider, baseUrl) {
  try {
    return sessions.has(identity(provider, baseUrl));
  } catch {
    return false;
  }
}

export function useSessionCredential(provider, baseUrl, callback) {
  const credential = sessions.get(identity(provider, baseUrl));
  if (!credential) {
    throw new Error('请在 AI 设置中输入 API Key');
  }
  return callback(credential);
}

function normalizeConfiguration(provider, baseUrl, models) {
  const normalized = resolveAiBaseUrl(provider, baseUrl);
  if (
    !Array.isArray(models) ||
    !models.length ||
    models.some(
      (item) =>
        typeof item.id !== 'string' ||
        !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,255}$/.test(item.id) ||
        typeof item.name !== 'string' ||
        item.name.length > 128
    )
  ) {
    throw new Error('请选择有效的模型');
  }
  return {
    provider,
    baseUrl: normalized,
    models: models.map((item) => ({
      id: item.id,
      name: item.name.trim() || item.id
    }))
  };
}

export function setAiConfiguration(provider, baseUrl, models) {
  configuration.value = normalizeConfiguration(provider, baseUrl, models);
}

export function getAiConfiguration() {
  const current = configuration.value;
  return current
    ? {
        ...current,
        models: current.models.map((item) => ({
          ...item
        }))
      }
    : null;
}

export async function getSavedAiConfiguration() {
  const records = await transact('readonly', (store) => store.getAll());
  const record = records
    .filter((item) => typeof item.id === 'string' && item.id.includes('\n'))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
  if (!record) {
    return null;
  }
  if (record.configuration && Array.isArray(record.configuration.models)) {
    return record.configuration;
  }
  const [provider, baseUrl] = record.id.split('\n');
  return {
    provider,
    baseUrl,
    models: []
  };
}

export async function hasSavedAiCredential(provider, baseUrl) {
  return (
    (await transact('readonly', (store) => store.getKey(identity(provider, baseUrl)))) !== undefined
  );
}

export async function deleteAiCredential(provider, baseUrl) {
  await transact('readwrite', (store) => store.delete(identity(provider, baseUrl)));
}

async function changePinRecord(update) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('credentials', 'readwrite');
    const store = transaction.objectStore('credentials');
    const request = store.get(pinRecordId);
    let next;
    let failure;
    request.onsuccess = () => {
      try {
        next = update(request.result);
        if (next) {
          store.put(next);
        } else {
          store.delete(pinRecordId);
        }
      } catch (error) {
        failure = error;
        transaction.abort();
      }
    };
    transaction.oncomplete = () => resolve(next);
    transaction.onabort = () => reject(failure || transaction.error || new Error('凭证操作失败'));
    transaction.onerror = () => reject(transaction.error || new Error('凭证操作失败'));
  });
}

function validatePin(pin) {
  if (typeof pin !== 'string' || !/^[0-9]{6}$/.test(pin)) {
    throw new Error('请输入 6 位数字 PIN');
  }
}

async function derivePinKey(pin, bindingKey, salt) {
  const bytes = encoder.encode(pin);
  let bound;
  try {
    bound = new Uint8Array(await crypto.subtle.sign('HMAC', bindingKey, bytes));
    const material = await crypto.subtle.importKey('raw', bound, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        hash: 'SHA-256',
        salt,
        iterations: pinIterations
      },
      material,
      {
        name: 'AES-GCM',
        length: 256
      },
      false,
      ['encrypt', 'decrypt']
    );
  } finally {
    bytes.fill(0);
    bound?.fill(0);
  }
}

function pinEncryption(record) {
  return {
    name: 'AES-GCM',
    iv: record.iv,
    additionalData: encoder.encode(JSON.stringify([record.schemaVersion, record.revision])),
    tagLength: 128
  };
}

export async function refreshAiPinLock() {
  const record = await transact('readonly', (store) => store.get(pinRecordId));
  aiPinLock.value =
    record && record.revision !== unlockedRevision
      ? {
          revision: record.revision,
          retryAt: record.retryAt
        }
      : null;
}

export async function saveAiPinCredential({ provider, baseUrl, credential, models, pin }) {
  validatePin(pin);
  validateCredential(credential);
  const settings = normalizeConfiguration(provider, baseUrl, models);
  const host = new URL(settings.baseUrl).hostname.toLowerCase();
  if (host === 'openrouter.ai' || host.endsWith('.openrouter.ai')) {
    throw new Error('OpenRouter 凭证仅支持本次会话');
  }
  if (!globalThis.isSecureContext || !globalThis.crypto?.subtle) {
    throw new Error('加密保存需要安全的浏览器环境');
  }
  const generation = sessionGeneration;
  const record = {
    id: pinRecordId,
    schemaVersion: 2,
    revision: crypto.randomUUID(),
    bindingKey: await crypto.subtle.generateKey(
      {
        name: 'HMAC',
        hash: 'SHA-256',
        length: 256
      },
      false,
      ['sign']
    ),
    salt: crypto.getRandomValues(new Uint8Array(16)),
    iv: crypto.getRandomValues(new Uint8Array(12)),
    attempts: 0,
    retryAt: 0
  };
  const key = await derivePinKey(pin, record.bindingKey, record.salt);
  const plaintext = encoder.encode(
    JSON.stringify({
      credential,
      settings
    })
  );
  try {
    record.ciphertext = await crypto.subtle.encrypt(pinEncryption(record), key, plaintext);
    await changePinRecord((current) => {
      if (generation !== sessionGeneration || (current && current.revision !== unlockedRevision)) {
        throw new Error('请解锁现有凭证后再保存');
      }
      return record;
    });
    if (generation !== sessionGeneration) {
      await refreshAiPinLock();
      return;
    }
    unlockedRevision = record.revision;
    aiPinLock.value = null;
    setSessionCredential(provider, baseUrl, credential);
    configuration.value = settings;
  } finally {
    plaintext.fill(0);
  }
}

export async function unlockAiPinCredential(pin, revision) {
  validatePin(pin);
  const generation = sessionGeneration;
  const record = await changePinRecord((current) => {
    if (current?.revision !== revision || current.schemaVersion !== 2) {
      throw new Error('本地凭证已变更，请重新打开页面');
    }
    const now = Date.now();
    if (current.retryAt > now) {
      throw new Error('请等待后再试');
    }
    const attempts = Math.min(current.attempts + 1, 16);
    return {
      ...current,
      attempts,
      retryAt: now + (attempts < 5 ? 1000 : Math.min(300000, 30000 * 2 ** (attempts - 5)))
    };
  });
  let plaintext;
  let credential;
  let settings;
  try {
    const key = await derivePinKey(pin, record.bindingKey, record.salt);
    plaintext = new Uint8Array(
      await crypto.subtle.decrypt(pinEncryption(record), key, record.ciphertext)
    );
    const payload = JSON.parse(decoder.decode(plaintext));
    credential = payload.credential;
    validateCredential(credential);
    const { provider, baseUrl, models } = payload.settings;
    settings = normalizeConfiguration(provider, baseUrl, models);
  } catch {
    throw new Error('PIN 不正确或凭证无法读取');
  } finally {
    plaintext?.fill(0);
  }
  await changePinRecord((current) => {
    if (
      generation !== sessionGeneration ||
      current?.revision !== record.revision ||
      current.attempts !== record.attempts
    ) {
      throw new Error('凭证状态已变更，请重试');
    }
    return {
      ...current,
      attempts: 0,
      retryAt: 0
    };
  });
  if (generation !== sessionGeneration) {
    throw new Error('登录状态已变更，请重试');
  }
  unlockedRevision = record.revision;
  setSessionCredential(settings.provider, settings.baseUrl, credential);
  configuration.value = settings;
  aiPinLock.value = null;
}

export async function clearAiPinCredential(revision) {
  await changePinRecord((current) => {
    if (current && current.revision !== revision) {
      throw new Error('凭证已变更，请重试');
    }
    return null;
  });
  sessionGeneration++;
  sessions.clear();
  configuration.value = null;
  unlockedRevision = null;
  aiPinLock.value = null;
}
