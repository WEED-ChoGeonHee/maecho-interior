function showToast(msg, type = 'info') { const c = document.getElementById('toastContainer'); if (!c) return; const t = document.createElement('div'); t.className = `toast ${type}`; t.textContent = msg; c.appendChild(t); setTimeout(() => t.remove(), 3000) }
async function checkAuth() { try { const r = await fetch('/api/auth/me'); if (!r.ok) { window.location.href = '/index.html'; return null } return (await r.json()).user } catch (e) { window.location.href = '/index.html'; return null } }
function logout() { fetch('/api/auth/logout', { method: 'POST' }).finally(() => window.location.href = '/index.html') }
function formatDate(d) { if (!d) return '-'; return new Date(d).toLocaleDateString('ko-KR', { year: 'numeric', month: 'short', day: 'numeric' }) }
function formatFileSize(b) { if (!b) return '-'; if (b < 1024) return b + 'B'; if (b < 1048576) return (b / 1024).toFixed(1) + 'KB'; return (b / 1048576).toFixed(1) + 'MB' }
