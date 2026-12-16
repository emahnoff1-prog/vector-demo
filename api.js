(() => {
  const tokenKey = 'vector-session-token';
  const enabled = false;
  let token = sessionStorage.getItem(tokenKey) || '';

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
      options.body = JSON.stringify(options.body);
    }
    const response = await fetch(`/api${path}`, { ...options, headers });
    if (response.status === 401) {
      clearToken();
      const dialog = document.getElementById('loginDialog');
      if (dialog.open) document.getElementById('loginError').textContent = 'Сеанс завершён. Войдите снова.';
      else { document.getElementById('loginError').textContent = 'Сеанс завершён. Войдите снова.'; dialog.showModal(); }
      throw new Error('Требуется вход в систему');
    }
    const result = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || 'Не удалось выполнить запрос');
    return result;
  }

  function setToken(value) {
    token = value;
    if (value) sessionStorage.setItem(tokenKey, value);
    else sessionStorage.removeItem(tokenKey);
  }

  function clearToken() { setToken(''); }

  async function login(email, password) {
    const body = new URLSearchParams({ username: email, password });
    const response = await fetch('/api/auth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || 'Не удалось войти');
    setToken(result.access_token);
  }

  async function download(path, filename) {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const response = await fetch(`/api${path}`, { headers });
    if (!response.ok) throw new Error('Не удалось скачать файл');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');link.href=url;link.download=filename||'файл';link.click();
    URL.revokeObjectURL(url);
  }

  window.vectorApi = { enabled, request, login, download, logout: clearToken, get hasToken() { return Boolean(token); } };
})();
