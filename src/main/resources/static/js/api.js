export async function send(url, data, method = 'POST') {
  let response;
  try {
    response = await fetch(url, {
      method, headers: { 'Content-Type':'application/json' },
      body: JSON.stringify(data), signal: AbortSignal.timeout(7000)
    });
  } catch {
    throw new Error('连接中断，请检查本地服务');
  }
  const reply = await response.json().catch(() => null);
  if (!response.ok || reply?.code !== 0) throw new Error(reply?.message || '服务暂不可用');
  return reply.data;
}

// 自定义资源只放入本机浏览器的 IndexedDB，不向 Java 上传。
export function mediaStore(changes) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('orbit-custom', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('media');
    request.onerror = () => reject(new Error('浏览器存储不可用'));
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('media', changes ? 'readwrite' : 'readonly');
      const store = tx.objectStore('media');
      const result = {};
      if (changes) {
        for (const [name,file] of Object.entries(changes)) {
          if (file) store.put(file, name);
          else store.delete(name);
        }
      } else {
        for (const key of ['pilot','bot','song']) {
          const read = store.get(key);
          read.onsuccess = () => { result[key] = read.result; };
        }
      }
      tx.oncomplete = () => { db.close();resolve(result); };
      tx.onabort = () => { db.close();reject(new Error('请检查浏览器存储空间')); };
    };
  });
}

export async function checkFile(file, type) {
  const music = type === 'song';
  if (file.size > (music ? 20 : 3)*1024*1024) throw new Error('文件过大');
  const url = URL.createObjectURL(file);
  try {
    if (!music) {
      if (!['image/png','image/jpeg','image/webp'].includes(file.type)) throw new Error();
      const image = new Image();
      image.src = url;
      await image.decode();
      if (!image.naturalWidth || image.naturalWidth*image.naturalHeight>16000000) throw new Error();
      return image;
    }
    await new Promise((ok, fail) => {
      const clip = new Audio();
      const timer = setTimeout(fail, 5000);
      clip.oncanplay = () => {clearTimeout(timer);ok();};
      clip.onerror = () => {clearTimeout(timer);fail();};
      clip.src = url;
    });
  } catch {
    throw new Error('文件无法读取');
  } finally { URL.revokeObjectURL(url); }
}
