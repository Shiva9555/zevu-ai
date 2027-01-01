# Zevu AI — 10-line console test

Open https://shiva9555.github.io/zevu-ai/ , press F12 → Console, paste:

```js
console.log('model', ZevuDebug.getActiveModel());
console.log('tasks before', ZevuDebug.tasks().length);
console.log('approvals', ZevuDebug.approvals().length);
console.log('google flag', localStorage.getItem('zevu_google_connected_v1'));
console.log('save buttons', document.querySelectorAll('.zevu-save-goals').length);
console.log('goals badge', document.querySelector('[data-view="code"]')?.textContent);
console.log('profile visible', !!document.querySelector('.zevu-profile-card, .profile'));
console.log('drawer', !!document.getElementById('zevu-approvals-drawer'));
console.log('worker url set', !!localStorage.getItem('zevu_worker_url_v1'));
console.log('Zevu v25 OK');
```

Manual: send a message → tap **+ Save to Goals** under reply → open 🎯 Goals, task must show; reload, task stays.
