(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const state = { section: 'animais', animais: [], depoimentos: [], editId: null, deleteId: null };
  const schemas = {
    animais: [
      ['nome', 'Nome', 'text', true, 100], ['raca', 'Raça', 'text', true, 100],
      ['cor', 'Cor', 'text', true, 100], ['sexo', 'Sexo', ['Macho', 'Fêmea'], true],
      ['idadeMeses', 'Idade (meses)', 'number', true], ['pesoKg', 'Peso (kg)', 'number', true],
      ['preco', 'Preço (R$)', 'number', true], ['status', 'Disponibilidade', ['Disponível', 'Reservado', 'Vendido'], true],
      ['imagem', 'Foto do filhote', 'photo', false],
    ],
    depoimentos: [
      ['nome', 'Nome do cliente', 'text', true, 100], ['legenda', 'Legenda', 'text', false, 160],
      ['texto', 'Depoimento', 'textarea', true, 3000], ['estrelas', 'Estrelas', ['1', '2', '3', '4', '5'], true],
      ['autorizado', 'Tenho autorização para publicar este depoimento', 'checkbox', false],
    ],
  };
  // ---------- Foto: arrastar e soltar (ou clicar), reduzida e comprimida aqui no navegador ----------
  const MAX_SIDE = 1000;       // maior lado, em pixels
  const MAX_CHARS = 200000;    // tamanho alvo do texto da imagem (~150 KB)
  const MAX_FILE = 20 * 1024 * 1024;

  async function openBitmap(file) {
    if (window.createImageBitmap) { try { return await createImageBitmap(file); } catch (_) { /* tenta o outro caminho */ } }
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file);
    });
    return new Promise((resolve, reject) => {
      const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = url;
    });
  }
  async function compressImage(file) {
    if (!file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem (JPG, PNG ou WebP).');
    if (file.size > MAX_FILE) throw new Error('Esse arquivo é muito grande. Escolha uma foto de até 20 MB.');
    let bitmap;
    try { bitmap = await openBitmap(file); } catch (_) { throw new Error('Não consegui abrir essa imagem. Use JPG, PNG ou WebP.'); }
    let scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 6; attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.75, 0.65, 0.55]) {
        const url = canvas.toDataURL('image/jpeg', quality);
        if (url.length <= MAX_CHARS) return url;
      }
      scale *= 0.8;
    }
    throw new Error('A foto ficou pesada demais. Tente uma imagem menor.');
  }
  // Impede o navegador de abrir a foto numa nova página se ela for solta fora da área certa.
  window.addEventListener('dragover', event => event.preventDefault());
  window.addEventListener('drop', event => event.preventDefault());

  function photoField(current) {
    const wrap = node('div', undefined, 'full-width photo-field');
    const value = document.createElement('input'); value.type = 'hidden'; value.name = 'imagem'; value.value = current || '';
    const picker = document.createElement('input'); picker.type = 'file'; picker.accept = 'image/*'; picker.hidden = true;
    const zone = node('div', undefined, 'dropzone'); zone.tabIndex = 0; zone.setAttribute('role', 'button');
    const preview = document.createElement('img'); preview.className = 'photo-preview'; preview.alt = 'Pré-visualização da foto';
    const hint = node('p', undefined, 'dropzone-hint');
    const remove = node('button', 'Remover foto', 'btn btn--outline'); remove.type = 'button';
    const message = node('p', '', 'photo-message'); message.setAttribute('role', 'status');
    function refresh() {
      const has = Boolean(value.value);
      preview.hidden = !has; remove.hidden = !has;
      if (has) preview.src = value.value;
      hint.textContent = has ? 'Para trocar, arraste outra foto aqui ou clique' : 'Arraste a foto do computador até aqui, ou clique para escolher';
      zone.setAttribute('aria-label', has ? 'Trocar a foto do filhote' : 'Escolher a foto do filhote');
    }
    async function handle(file) {
      if (!file) return;
      message.classList.remove('error'); message.textContent = 'Preparando a foto…';
      try { value.value = await compressImage(file); message.textContent = ''; }
      catch (error) { message.classList.add('error'); message.textContent = error.message; }
      refresh();
    }
    zone.addEventListener('click', () => picker.click());
    zone.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); picker.click(); } });
    ['dragenter', 'dragover'].forEach(name => zone.addEventListener(name, event => { event.preventDefault(); zone.classList.add('over'); }));
    zone.addEventListener('dragleave', () => zone.classList.remove('over'));
    zone.addEventListener('drop', event => { event.preventDefault(); zone.classList.remove('over'); handle(event.dataTransfer.files[0]); });
    picker.addEventListener('change', () => { handle(picker.files[0]); picker.value = ''; });
    remove.addEventListener('click', () => { value.value = ''; message.textContent = ''; refresh(); });
    zone.append(preview, hint);
    wrap.append(node('span', 'Foto do filhote'), zone, remove, message, value, picker);
    refresh();
    return wrap;
  }

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
  }
  function notice(message = '', error = false) {
    $('#notice').textContent = message;
    $('#notice').classList.toggle('error', error);
  }
  function showLogin() {
    $('#dashboard').hidden = true;
    $('#login').hidden = false;
    $('#editor').close();
    $('#delete-dialog').close();
    state.animais = [];
    state.depoimentos = [];
    $('#records').replaceChildren();
    $('#stats').replaceChildren();
    $('#identity').textContent = '';
    $('#password-form').reset();
  }
  async function api(url, { method = 'GET', body } = {}) {
    const response = await fetch(url, {
      method, credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Request': '1' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && !url.includes('/sign-in/')) showLogin();
      if (response.status === 429) throw new Error('Muitas tentativas. Aguarde um minuto e tente novamente.');
      if (url.includes('/sign-in/') && response.status !== 503) throw new Error('E-mail ou senha incorretos.');
      throw new Error(data?.erro || (response.status === 503 ? 'Acesso ainda não configurado. Contate o responsável pelo site.' : 'Não foi possível concluir a operação. Confira os dados e tente novamente.'));
    }
    return data;
  }
  async function busy(button, action) {
    button.disabled = true;
    try { await action(); } finally { button.disabled = false; }
  }
  async function load() {
    [state.animais, state.depoimentos] = await Promise.all([api('/api/admin/animais'), api('/api/admin/depoimentos')]);
    render();
  }
  function render() {
    $('#stats').replaceChildren(...[
      [state.animais.length, 'Filhotes cadastrados'],
      [state.animais.filter(a => a.status === 'Disponível').length, 'Disponíveis'],
      [state.depoimentos.filter(d => d.autorizado).length, 'Depoimentos publicados'],
    ].map(([count, label]) => {
      const element = node('div', undefined, 'stat');
      element.append(node('strong', count), node('span', label));
      return element;
    }));
    $('#new-record').textContent = state.section === 'animais' ? '+ Novo filhote' : '+ Novo depoimento';
    const records = state[state.section];
    $('#records').replaceChildren(...records.map(record => {
      const article = node('article', undefined, 'record');
      const content = node('div', undefined, 'record-content');
      content.append(node('h3', record.nome), node('p', state.section === 'animais'
        ? `${record.raca} · ${record.sexo} · ${record.idadeMeses} meses · ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(record.preco)}`
        : record.texto));
      content.append(node('span', state.section === 'animais' ? record.status : (record.autorizado ? 'Publicado com autorização' : 'Não publicado'), 'record-status'));
      const actions = node('div', undefined, 'record-actions');
      const edit = node('button', 'Editar', 'btn btn--outline');
      edit.type = 'button'; edit.setAttribute('aria-label', `Editar ${record.nome}`);
      edit.addEventListener('click', () => openEditor(record));
      const remove = node('button', 'Excluir', 'btn btn--outline');
      remove.type = 'button'; remove.setAttribute('aria-label', `Excluir ${record.nome}`);
      remove.addEventListener('click', () => {
        state.deleteId = record._id;
        $('#delete-description').textContent = `“${record.nome}” será excluído. Esta ação não pode ser desfeita.`;
        $('#delete-error').textContent = '';
        $('#delete-dialog').showModal();
      });
      actions.append(edit, remove); article.append(content, actions);
      return article;
    }));
    if (!records.length) $('#records').append(node('p', 'Nenhum registro por aqui. Use o botão acima para começar.', 'record'));
  }
  function openEditor(record = {}) {
    state.editId = record._id || null;
    $('#editor-title').textContent = state.section === 'animais' ? (state.editId ? 'Editar filhote' : 'Novo filhote') : (state.editId ? 'Editar depoimento' : 'Novo depoimento');
    $('#editor-error').textContent = '';
    $('#fields').replaceChildren(...schemas[state.section].map(([key, title, type, required, max]) => {
      if (type === 'photo') return photoField(record[key]);
      const label = node('label');
      const input = document.createElement(Array.isArray(type) ? 'select' : type === 'textarea' ? 'textarea' : 'input');
      input.name = key; input.required = required;
      if (Array.isArray(type)) {
        type.forEach(value => { const option = node('option', value); option.value = value; input.append(option); });
      } else if (type !== 'textarea') input.type = type;
      if (max) input.maxLength = max;
      if (type === 'number') { input.min = '0'; input.step = 'any'; }
      if (type === 'checkbox') { input.checked = record[key] === true; label.className = 'checkbox-label full-width'; label.append(input, node('span', title)); }
      else {
        input.value = record[key] ?? (key === 'estrelas' ? '5' : key === 'status' ? 'Disponível' : Array.isArray(type) ? type[0] : '');
        label.append(node('span', title), input);
      }
      if (['imagem', 'texto'].includes(key)) label.classList.add('full-width');
      return label;
    }));
    $('#editor').showModal();
  }
  $('#login-form').addEventListener('submit', event => {
    event.preventDefault();
    busy(event.submitter, async () => {
      try {
        const data = Object.fromEntries(new FormData(event.target));
        await api('/api/auth/sign-in/email', { method: 'POST', body: { ...data, rememberMe: false } });
        event.target.reset(); await initialize();
      } catch (error) { notice(error.message, true); }
    });
  });
  $('#logout').addEventListener('click', event => busy(event.target, async () => {
    try { await api('/api/auth/sign-out', { method: 'POST', body: {} }); showLogin(); notice('Você saiu da conta.'); }
    catch (error) { notice(error.message, true); }
  }));
  document.querySelectorAll('[data-section]').forEach(button => button.addEventListener('click', () => {
    state.section = button.dataset.section;
    document.querySelectorAll('[data-section]').forEach(item => {
      item.classList.toggle('active', item === button); item.setAttribute('aria-pressed', String(item === button));
    });
    render();
  }));
  $('#new-record').addEventListener('click', () => openEditor());
  $('#close-editor').addEventListener('click', () => $('#editor').close());
  $('#cancel-editor').addEventListener('click', () => $('#editor').close());
  $('#cancel-delete').addEventListener('click', () => $('#delete-dialog').close());
  $('#record-form').addEventListener('submit', event => {
    event.preventDefault();
    busy(event.submitter, async () => {
      try {
        const form = new FormData(event.target), body = {};
        schemas[state.section].forEach(([key, , type]) => {
          body[key] = type === 'checkbox' ? form.has(key) : (type === 'number' || key === 'estrelas' ? Number(form.get(key)) : form.get(key));
        });
        await api(`/api/admin/${state.section}${state.editId ? '/' + state.editId : ''}`, { method: state.editId ? 'PATCH' : 'POST', body });
        $('#editor').close(); notice('Registro salvo. A vitrine já pode exibir a atualização.'); await load();
      } catch (error) { $('#editor-error').textContent = error.message; notice(error.message, true); }
    });
  });
  $('#confirm-delete').addEventListener('click', event => busy(event.target, async () => {
    try {
      await api(`/api/admin/${state.section}/${state.deleteId}`, { method: 'DELETE' });
      $('#delete-dialog').close(); notice('Registro excluído.'); await load();
    } catch (error) { $('#delete-error').textContent = error.message; notice(error.message, true); }
  }));
  $('#password-form').addEventListener('submit', event => {
    event.preventDefault();
    busy(event.submitter, async () => {
      try {
        await api('/api/auth/change-password', { method: 'POST', body: { ...Object.fromEntries(new FormData(event.target)), revokeOtherSessions: true } });
        event.target.reset(); notice('Senha atualizada. As outras sessões foram encerradas.');
      } catch (error) { notice(error.message, true); }
    });
  });
  async function initialize() {
    try {
      const me = await api('/api/admin/me');
      await load();
      $('#identity').textContent = `Olá, ${me.nome}.`;
      $('#login').hidden = true; $('#dashboard').hidden = false; notice();
    } catch (error) { showLogin(); notice(error.message === 'Entre como administrador para continuar.' ? '' : error.message, true); }
  }
  initialize();
})();
