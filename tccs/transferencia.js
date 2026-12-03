/* Passa uma cópia (.json) da página dos TCCs para o assistente, pelo IndexedDB do próprio site. */
window.TransfTCC = function (op, valor) {
  return new Promise((res, rej) => {
    const r = indexedDB.open('tcc-transferencia', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('c');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const tx = r.result.transaction('c', op === 'get' ? 'readonly' : 'readwrite');
      const st = tx.objectStore('c');
      const q = op === 'get' ? st.get('copia') : op === 'put' ? st.put(valor, 'copia') : st.delete('copia');
      q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
    };
  });
};
