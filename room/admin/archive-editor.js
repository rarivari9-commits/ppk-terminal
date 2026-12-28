(() => {
  'use strict';
  window.PPKArchiveEditor = function mount(request) {
    const byId = id => document.getElementById(id);
    const form = byId('record-form');
    const fields = byId('record-fields');
    const list = byId('record-list');
    const container = byId('record-blocks');
    const jump = byId('record-jump');
    const preview = byId('record-preview-dialog');
    const previewPick = byId('record-preview-disk');
    const back = byId('record-preview-back');
    const codec = window.PPKRecords;
    const diskFilter = byId('record-filter');
    const blockLabels = {text:'Абзац', heading:'Заголовок', image:'Иллюстрация', link:'Ссылка', person:'Участник', file:'Файл'};
    const normalize = codec.norm;
    const controls = form.elements;
    const notice = byId('record-notice');
    const reload = byId('record-reload');
    const maxImageBytes = 6 * 1024 * 1024;
    const imageTypes = ['image/png','image/jpeg','image/webp'];
    const builtInIds = new Set(['world','convoys','outposts','map']);
    const statusLabels = {hidden:'Скрыта',deleted:'В корзине',draft:'Черновик',published:'В эфире',changes:'Есть черновик'};
    let records = [], article = null, bin = false;
    const sourceRows = new Map();
    const binToggle=byId('record-bin'), hide=byId('record-hide'), deleteRecord=byId('record-delete');
    let active = false, loading = false, saving = false, dirty = false, generation = 0;

    function node(tag, text, className) {
      const result = document.createElement(tag);
      if (text !== undefined) result.textContent = text;
      if (className) result.className = className;
      return result;
    }
    function button(text, fn, className) {
      const result = node('button', text, className);
      result.type = 'button';
      result.addEventListener('click', fn);
      return result;
    }
    function report(text = '', error = false) {
      notice.textContent = text;
      notice.hidden = !text;
      notice.toggleAttribute('data-error', error);
      reload.hidden = true;
    }
    function releaseBlock(block) {
      if (block.localImage) URL.revokeObjectURL(block.localImage);
    }
    function releaseArticle() {
      article?.blocks.forEach(releaseBlock);
      window.PPKDossiers.close();
      if (preview.open) preview.close();
    }
    function reset() {
      generation++;
      closeDisk(); diskOpen.disabled = true;
      releaseArticle();
      records = []; article = null; bin=false;
      sourceRows.clear();
      active = false; loading = false; saving = false; dirty = false;
      fields.disabled = false;
      form.reset(); form.hidden = true; byId('record-empty').hidden = false;
      byId('record-search').value = ''; diskFilter.value = '';
      list.replaceChildren(); container.replaceChildren(); jump.replaceChildren(); report();
    }
    function markChanged() {
      dirty = true;
      byId('record-state').textContent = 'Не сохранено';
      byId('record-state').className = 'badge off';
    }
    function canReplace() {
      return !saving && !loading && (!dirty || window.confirm('Отбросить несохранённые изменения этой записи?'));
    }
    function drawList() {
      list.replaceChildren();
      const query = normalize(byId('record-search').value);
      binToggle.textContent=(bin ? '← Все записи' : 'Корзина · '+records.filter(r=>r.status==='deleted').length);
      binToggle.setAttribute('aria-pressed',String(bin));
      for (const record of records) {
        if ((record.status==='deleted')!==bin) continue;
        if (diskFilter.value && !record.meta.disks.includes(diskFilter.value)) continue;
        if (![record.command, record.title, record.meta.section, ...record.meta.aliases].some(text => normalize(text).includes(query))) continue;
        const pick = button('', () => {
          if (record.id !== article?.id && canReplace()) { report(); edit(record); }
        });
        pick.setAttribute('aria-current', String(article?.id === record.id));
        const label = node('span', undefined, 'record-label');
        label.append(node('strong', [record.command,...record.meta.aliases].join(' · ')), node('small', record.title));
        pick.append(label, node('span', statusLabels[record.status] || 'Черновик', record.status === 'published' ? 'badge' : 'badge off'));
        list.append(pick);
      }
      if (!list.childElementCount) list.append(node('p', query || diskFilter.value ? 'Совпадений нет.' : 'Записей пока нет.', 'empty'));
    }
    async function load(target, preserveDraft = false, committed = null) {
      if (loading) return;
      const current = generation;
      loading = true;
      fields.disabled = true;
      diskOpen.disabled = byId('record-new').disabled = true;
      list.setAttribute('aria-busy','true');
      try {
        // A failed follow-up read must not make a successful publication
        // look unsaved. Replay the server-confirmed row over our last snapshot.
        let rows, delayed = false;
        try {
          const response = await request('/api/admin/archive');
          rows = response.records;
        } catch (error) {
          if (!committed) throw error;
          rows = Array.from(sourceRows.values());
          delayed = true;
        }
        if (generation !== current) return;
        if (committed && !(rows.find(r => r.id === codec.catalogId)?.version >= committed.version)) {
          rows = rows.filter(r => r.id !== codec.catalogId).concat(committed);
        }
        const entries = codec.prepare(rows,true);
        sourceRows.clear();
        for (const row of entries) sourceRows.set(row.id,row);
        records = entries.map(codec.decode);
        refreshDiskInputs();
        active = true;
        report();
        drawList();
        if (target && !(preserveDraft && (dirty || !article?.version))) {
          const latest = records.find(record => record.id === target);
          if (latest) edit(latest);
          else report('Этой записи больше нет в архиве.', true);
        }
        if (delayed) {
          report('Дискета опубликована. Список других записей пока не удалось обновить.');
          reload.textContent = 'Обновить список'; reload.hidden = false;
          return false;
        }
        return true;
      } catch (error) {
        if (generation !== current) return;
        report(error.message, true);
        reload.textContent = 'Повторить загрузку'; reload.hidden = false;
      } finally {
        if (generation === current) {
          loading = false; fields.disabled = false; diskOpen.disabled = byId('record-new').disabled = !active;
          list.removeAttribute('aria-busy');
        }
      }
    }
    function safeSource(block) {
      if (block.localImage) return block.localImage;
      if (/^[a-z0-9][a-z0-9_-]*\.(?:webp|png|jpe?g)$/i.test(block.src)) return '../media/' + block.src;
      try {
        const url = new URL(block.src), server = new URL(window.PPK_COLLECTION_API);
        if (url.protocol === 'https:' && url.origin === server.origin && url.pathname.startsWith('/storage/v1/object/public/')) return url.href;
      } catch {}
      return '';
    }
    function labeled(text, field) {
      const label = node('label', text);
      label.append(field);
      return label;
    }
    function textField(block, key, label, maxLength, multiline = false, required = false) {
      const field = node(multiline ? 'textarea' : 'input');
      field.value = block[key] || ''; field.maxLength = maxLength;
      field.required = required;
      if (multiline) field.rows = Math.max(3, Math.min(7, Math.ceil(field.value.length / 90)));
      field.addEventListener('input', () => {
        block[key] = field.value;
        field.setCustomValidity(required && !field.value.trim() ? 'Заполните поле.' : '');
        markChanged();
      });
      return labeled(label, field);
    }
    function blockFocus(index) {
      const row = container.children[index];
      (row?.querySelector('label :is(textarea,input,select)') || byId('record-add-text')).focus();
    }
    function blockSummary(block,index) {
      const target = block.type === 'link' && records.find(record => record.id === block.target);
      const summary = (block.name || block.label || target?.title || block.caption || block.alt || block.text || '').trim().replace(/\s+/g,' ');
      const short = summary.length > 55 ? summary.slice(0,55)+'…' : summary;
      return (index+1)+'. '+blockLabels[block.type]+(short ? ' · '+short : '');
    }
    jump.addEventListener('change', () => {
      if (!jump.value) return;
      const index = Number(jump.value);
      jump.value = '';
      blockFocus(index);
      container.children[index].scrollIntoView({block:'center'});
    });
    function insert(type, index) {
      if (!article || saving) return;
      if (article.blocks.length >= 127) {
        report('Нет места для нового блока. Разделите запись на несколько статей.',true);
        notice.scrollIntoView({block:'nearest'}); return;
      }
      const defaults = {
        text:{text:''}, heading:{text:''}, image:{src:'',caption:'',alt:''}, link:{target:'',label:''},
        person:{src:'',name:'',role:'',text:'',lead:false}, file:{src:'',name:'',role:'',text:''}
      };
      article.blocks.splice(index, 0, {type,...defaults[type]});
      markChanged(); drawBlocks(); blockFocus(index);
    }
    function move(index, step) {
      const next = index + step;
      if (next < 0 || next >= article.blocks.length) return;
      const [moved] = article.blocks.splice(index,1);
      article.blocks.splice(next,0,moved);
      markChanged(); drawBlocks();
      container.children[next].querySelector('.block-toolbar h4').focus();
    }
    function remove(index) {
      const block = article.blocks[index];
      if ((block.text || block.src || block.file || block.name || block.role || block.target || block.label)
          && !window.confirm('Удалить этот блок из редактируемой записи?')) return;
      releaseBlock(block); article.blocks.splice(index,1);
      markChanged(); drawBlocks(); blockFocus(Math.min(index,article.blocks.length-1));
    }
    function imageFields(block, row) {
      const attachment = node('div', undefined, 'record-attachment');
      const img = new Image();
      const src = safeSource(block);
      img.alt = ''; img.loading = 'lazy'; img.hidden = !src;
      if (src) img.src = src;
      const fileInput = node('input');
      fileInput.type = 'file'; fileInput.accept = imageTypes.join(',');
      const optional = block.type !== 'image';
      fileInput.required = !optional && !block.file && !src;
      const removeImage = button('Убрать изображение', () => {
        releaseBlock(block); delete block.file; delete block.localImage; block.src = '';
        fileInput.value = ''; img.removeAttribute('src'); removeImage.hidden = img.hidden = true;
        markChanged();
      },'small');
      removeImage.hidden = !src;
      fileInput.addEventListener('change', () => {
        const file = fileInput.files[0];
        if (!file) return;
        if (!imageTypes.includes(file.type) || !file.size || file.size > maxImageBytes) {
          fileInput.value = '';
          report('Выберите PNG, JPEG или WebP размером до 6 МиБ.',true);
          notice.scrollIntoView({block:'nearest'});
          return;
        }
        releaseBlock(block);
        block.file = file; block.localImage = URL.createObjectURL(file);
        fileInput.required = false;
        img.src = block.localImage; img.hidden = false;
        removeImage.hidden = false;
        markChanged();
      });
      const caption = block.type === 'person' ? 'Портрет' : 'Изображение';
      attachment.append(img, labeled(caption + (optional ? ' по желанию' : '') + ' · PNG, JPEG, WebP до 6 МиБ',fileInput));
      if (optional) attachment.append(removeImage);
      row.append(attachment);
      if (!optional) row.append(textField(block,'caption','Подпись под изображением',500),
        textField(block,'alt','Описание для незрячих читателей',350));
    }
    function cardFields(block, row) {
      const person = block.type === 'person';
      const names = node('div', undefined, 'record-metadata');
      names.append(textField(block,'name',person ? 'Имя' : 'Название файла',150,false,true),
        textField(block,'role',person ? 'Должность' : 'Подзаголовок',150));
      row.append(names);
      if (person) {
        const lead = node('input');
        lead.type = 'checkbox'; lead.checked = block.lead;
        lead.addEventListener('change', () => { block.lead = lead.checked; markChanged(); });
        const label = labeled('Выделить как руководителя',lead);
        label.className = 'record-check';
        row.append(label);
      }
      imageFields(block,row);
      row.append(textField(block,'text',person ? 'Досье' : 'Содержание файла',5200,true));
    }
    function linkFields(block, row) {
      const target = node('select');
      target.required = true;
      target.add(new Option('Выберите запись…',''));
      for (const record of records) {
        if (record.id === article.id || record.status === 'deleted') continue;
        const state = record.status === 'published' ? '' : ' · '+statusLabels[record.status];
        target.add(new Option(record.command+' — '+record.title+state,record.id));
      }
      target.value = block.target;
      if (!target.value) target.value = '';
      const hint = node('small',undefined,'muted');
      function describeTarget() {
        const record = records.find(r => r.id === target.value);
        if (!record) {
          hint.textContent = block.target ? 'Запись недоступна. Выберите другую.' : 'Сохраните новую запись в черновиках, чтобы она появилась в списке.';
          return;
        }
        hint.textContent = 'Дискеты · ' + record.meta.disks.map(id => codec.disks[id]).join(', ') +
          (['hidden','draft'].includes(record.status) ? '. Ссылка заработает после публикации.' : '');
      }
      target.addEventListener('change', () => { block.target = target.value; describeTarget(); markChanged(); });
      describeTarget();
      row.append(labeled('Переход к записи',target), hint, textField(block,'label','Текст ссылки · по умолчанию название записи',150));
    }
    function drawBlocks() {
      container.replaceChildren();
      jump.replaceChildren(new Option('К блоку…',''));
      jump.disabled = !article.blocks.length;
      article.blocks.forEach((block,index) => {
        const row = node('section',undefined,'record-block');
        const option = new Option(blockSummary(block,index),index);
        jump.add(option);
        row.addEventListener('change', () => { option.text = blockSummary(block,index); });
        const toolbar = node('div',undefined,'block-toolbar');
        const heading = node('h4',(index+1) + '. ' + blockLabels[block.type]);
        heading.tabIndex = -1;
        const actions = node('div', undefined, 'block-actions');
        const add = node('select');
        add.setAttribute('aria-label','Вставить блок после блока ' + (index+1));
        add.add(new Option('Вставить ниже…',''));
        for (const [type,label] of Object.entries(blockLabels)) add.add(new Option(label,type));
        add.addEventListener('change', () => { if (add.value) insert(add.value,index+1); });
        const up = button('↑', () => move(index,-1)), down = button('↓', () => move(index,1));
        up.setAttribute('aria-label','Переместить блок вверх'); down.setAttribute('aria-label','Переместить блок вниз');
        up.title = 'Переместить вверх'; down.title = 'Переместить вниз';
        up.disabled = index === 0; down.disabled = index === article.blocks.length-1;
        actions.append(add,up,down,button('Удалить', () => remove(index),'danger'));
        toolbar.append(heading,actions); row.append(toolbar);
        if (block.type === 'text') row.append(textField(block,'text','Текст',12000,true,true));
        else if (block.type === 'heading') row.append(textField(block,'text','Заголовок',150,false,true));
        else if (block.type === 'link') linkFields(block,row);
        else if (block.type === 'image') imageFields(block,row);
        else cardFields(block,row);
        container.append(row);
      });
    }
    let diskInputs = [];
    function refreshDiskInputs() {
      const current = diskFilter.value;
      const selected = new Set(diskInputs.filter(check => check.checked).map(check => check.value));
      const group = byId('record-disks');
      group.replaceChildren(group.querySelector('legend'));
      diskFilter.replaceChildren(new Option('Все дискеты',''));
      diskInputs = codec.volumes.map(({id,title}) => {
        diskFilter.add(new Option(title,id));
        const check = node('input');
        check.type = 'checkbox'; check.value = id; check.name = 'disk';
        check.checked = selected.has(id);
        const label = labeled(title,check);
        label.className = 'record-check';
        group.append(label);
        return check;
      });
      if (Object.hasOwn(codec.disks,current)) diskFilter.value = current;
      if (article) validateMetadata();
    }
    byId('record-disks').addEventListener('input', () => { markChanged(); validateMetadata(); });

    // A disk edit publishes one versioned directory entry; article content,
    // draft versions and unsaved controls stay in the manuscript editor.
    const diskDialog = byId('disk-editor'), diskForm = byId('disk-form');
    const diskOpen = byId('disk-open'), diskPick = byId('disk-select'), diskNew = byId('disk-new');
    const diskStatus = byId('disk-status'), publishDisk = byId('disk-publish');
    const diskReload = byId('disk-reload'), diskSearch = byId('disk-search');
    const diskTone = byId('disk-tone');
    const diskNames = ['title','name','note','plastic','foil','icon','tone'];
    let volume, eligible, chosen, autoLabel, diskDirty = false, drawJob = 0;
    function announce() {
      try { const channel = new BroadcastChannel('ppk-archive'); channel.postMessage('published'); channel.close(); } catch {}
    }
    function diskMessage(text = '', error = false) {
      diskStatus.textContent = text;
      diskStatus.toggleAttribute('data-error',error);
    }
    function readDisk() {
      const item = {...volume};
      for (const key of diskNames) item[key] = byId('disk-'+key).value.trim();
      return item;
    }
    function previewDisk() {
      drawJob = 0;
      const item = readDisk();
      byId('disk-preview').replaceChildren(window.PPKDiskModel.faces([item])[item.id]);
    }
    function assigned(record) { return record.meta.disks.includes(volume.id); }
    function changedBinding(record) { return assigned(record) !== chosen.has(record.id); }
    function updateDisk() {
      const item = readDisk();
      diskTone.dataset.tone = item.tone;
      diskDirty = diskNames.some(key => item[key] !== volume[key]) || eligible.some(changedBinding);
      byId('disk-count').textContent = 'Выбрано ' + chosen.size + ' из ' + eligible.length;
      publishDisk.disabled = saving || !diskDirty || !diskReload.hidden;
      if (!diskReload.hidden) return;
      const orphan = eligible.find(r => changedBinding(r) && !chosen.has(r.id) && r.meta.disks.length === 1);
      if (orphan) {
        diskMessage('Сначала добавьте «'+orphan.title+'» на другую дискету.',true);
        publishDisk.disabled = true;
      } else diskMessage(diskDirty ? 'Изменения появятся в картотеке сразу после публикации.' : '');
    }
    function filterContents() {
      const box = byId('disk-records');
      const query = normalize(diskSearch.value);
      box.replaceChildren();
      for (const record of eligible) {
        if (![record.command,record.title,record.meta.section,...record.meta.aliases].some(s => normalize(s).includes(query))) continue;
        const label = node('label'), check = node('input'), name = node('span',record.title);
        check.type = 'checkbox'; check.checked = chosen.has(record.id); check.value = record.id;
        name.append(node('small',[record.command,...record.meta.aliases].join(' · ')));
        label.append(check,name); box.append(label);
      }
      if (!box.childElementCount) box.append(node('p',query?'Совпадений нет.':'Нет опубликованных записей без черновиков.','empty'));
      box.scrollTop = 0;
    }
    function selectDisk(id) {
      const existing = codec.volumes.find(v => v.id === id);
      autoLabel = !existing;
      volume = existing || {
        id:'disk-'+crypto.randomUUID(), serial:String(codec.volumes.length+1).padStart(2,'0'),
        title:'',name:'',note:'',plastic:'#443238',foil:'#efaa7f',icon:'star',tone:'default'
      };
      diskPick.replaceChildren(...codec.volumes.map(v => new Option(v.serial+' · '+v.title,v.id)));
      if (!existing) diskPick.add(new Option(volume.serial+' · Новая дискета',volume.id));
      diskPick.value = volume.id;
      diskNew.disabled = !existing || codec.volumes.length >= 99;
      diskReload.hidden = true;
      for (const key of diskNames) byId('disk-'+key).value = volume[key];
      // A locally modified record can be attached in its own form after
      // creation of the disk, without silently publishing that form here.
      eligible = records.filter(r => r.status === 'published' && !(dirty && article?.id === r.id));
      eligible.sort((a,b) => Number(assigned(b))-Number(assigned(a)) || a.title.localeCompare(b.title,'ru'));
      chosen = new Set(eligible.filter(assigned).map(r => r.id));
      byId('disk-fields').disabled = false;
      diskSearch.value = '';
      filterContents(); updateDisk(); previewDisk();
      diskDialog.scrollTop = 0;
    }
    function discardDisk() {
      return !saving && (!diskDirty || confirm('Отбросить несохранённые изменения дискеты?'));
    }
    function closeDisk() {
      cancelAnimationFrame(drawJob); drawJob = 0;
      diskDialog.close();
      diskDirty = false; eligible = chosen = volume = null;
      diskForm.reset();
      for (const key of ['records','preview','select']) byId('disk-'+key).replaceChildren();
    }
    diskOpen.onclick = () => {
      if (!active || saving || loading) return;
      selectDisk(diskFilter.value || codec.volumes[0].id);
      diskDialog.showModal();
    };
    byId('disk-close').onclick = () => { if (discardDisk()) closeDisk(); };
    diskDialog.oncancel = event => { event.preventDefault(); if (discardDisk()) closeDisk(); };
    diskPick.onchange = () => {
      if (discardDisk()) selectDisk(diskPick.value);
      else diskPick.value = volume.id;
    };
    diskNew.onclick = () => {
      if (!discardDisk()) return;
      selectDisk(null);
      byId('disk-title').focus();
    };
    diskSearch.oninput = filterContents;
    byId('disk-records').onchange = event => {
      const check = event.target;
      if (check.checked) chosen.add(check.value); else chosen.delete(check.value);
      updateDisk();
    };
    for (const key of diskNames) byId('disk-'+key).oninput = () => {
      if (key === 'name') autoLabel = false;
      if (key === 'title' && autoLabel) {
        const name = byId('disk-title').value.trim().toLocaleUpperCase('ru').slice(0,16);
        byId('disk-name').value = name;
      }
      updateDisk();
      if (key !== 'tone' && !drawJob) drawJob = requestAnimationFrame(previewDisk);
    };
    diskReload.onclick = async () => {
      if (!discardDisk()) return;
      const id = volume.id;
      closeDisk();
      if (await load(article?.id,true)) {
        selectDisk(Object.hasOwn(codec.disks,id) ? id : codec.volumes[0].id);
        diskDialog.showModal();
      }
    };
    diskForm.addEventListener('submit',async event => {
      event.preventDefault();
      if (!diskDirty || loading || saving || publishDisk.disabled) return;
      const current = generation, item = readDisk();
      if (!item.name || !item.title) return diskMessage('Укажите название и текст этикетки.',true);
      saving = true; byId('disk-fields').disabled = publishDisk.disabled = true;
      diskMessage('Публикация…');
      try {
        const payload = codec.catalogChange(item,eligible,chosen);
        const changed = eligible.filter(changedBinding);
        if (changed.length) {
          // The server locks the catalog version. Also catch article edits
          // made elsewhere since this list was loaded, especially new drafts.
          const latest = await request('/api/admin/archive');
          if (current !== generation) return;
          const rows = new Map(latest.records.map(r => [r.id,r]));
          if (changed.some(r => rows.get(r.id)?.version !== r.version || rows.get(r.id)?.status !== 'published')) {
            throw Object.assign(Error('Состав записей изменился. Обновите список перед публикацией.'),{status:409});
          }
        }
        const published = await request('/api/admin/archive',payload);
        if (current !== generation) return;
        announce();
        closeDisk();
        if (await load(article?.id,true,published.record)) report('Дискета «'+item.title+'» опубликована в картотеке.');
      } catch (error) {
        if (current !== generation) return;
        diskMessage(error.message,true);
        diskReload.hidden = error.status !== 409;
      } finally {
        if (current === generation) {
          saving = false;
          byId('disk-fields').disabled = false;
          publishDisk.disabled = !diskDirty || !diskReload.hidden;
        }
      }
    });
    for (const [id,label] of Object.entries(codec.themes)) {
      controls.theme.add(new Option(label,id));
      const option = new Option(id === 'default' ? 'Стандартный' : label,id);
      option.dataset.tone = id;
      diskTone.add(option);
    }
    for (const label of codec.sections) controls.section.add(new Option(label,label));
    function metadata() {
      return {
        disks:diskInputs.filter(input => input.checked).map(input => input.value),
        section:controls.section.value,
        theme:controls.theme.value,
        aliases:controls.aliases.value.split(/[,;]/).map(value => value.trim().normalize('NFC')).filter(Boolean)
      };
    }
    function validateMetadata() {
      const {aliases,disks} = metadata();
      diskInputs[0].setCustomValidity(disks.length ? '' : 'Выберите хотя бы одну дискету.');
      controls.command.setCustomValidity(''); controls.aliases.setCustomValidity('');
      if (aliases.length > 12) { controls.aliases.setCustomValidity('Можно указать до 12 дополнительных команд.'); return; }
      const used = new Map(codec.reserved.map(word => [normalize(word),'служебная команда']));
      for (const record of records) {
        if (record.id === article.id) continue;
        const owner = (record.status === 'deleted' ? 'в корзине' : 'запись')+' «'+record.title+'»';
        for (const word of [record.command,...record.meta.aliases]) used.set(normalize(word),owner);
      }
      const words = [controls.command.value.trim().normalize('NFC'), ...aliases];
      for (const [index,word] of words.entries()) {
        const key = normalize(word);
        const field = index ? controls.aliases : controls.command;
        const format = index ? /^[«»"\p{L}\p{N}]+(?:[ -][«»"\p{L}\p{N}]+)*$/u : /^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u;
        if (word.length > 40 || !format.test(word) || !/[\p{L}\p{N}]/u.test(word)) {
          field.setCustomValidity('До 40 символов на команду. Используйте буквы, цифры и одиночные пробелы или дефисы между словами.');
          return;
        }
        if (used.has(key)) {
          field.setCustomValidity('Команда «'+word+'» уже занята ('+used.get(key)+').');
          return;
        }
        used.set(key,'повтор в этой записи');
      }
    }
    function edit(record) {
      releaseArticle();
      article = record ? structuredClone(record) : {
        id:crypto.randomUUID(), version:0, status:'draft', command:'',title:'',description:'',blocks:[{type:'text',text:''}],
        meta:{aliases:[],disks:[diskFilter.value || 'atlas'],section:codec.sections[0],theme:'default'}
      };
      dirty = false;
      form.hidden = false; byId('record-empty').hidden = true;
      for (const name of ['command','title','description']) form.elements[name].value = article[name];
      for (const check of diskInputs) check.checked = article.meta.disks.includes(check.value);
      controls.theme.value = article.meta.theme;
      controls.section.value = article.meta.section;
      if (!controls.section.value) controls.section.add(new Option(article.meta.section,article.meta.section,false,true));
      controls.aliases.value = article.meta.aliases.join(', ');
      validateMetadata();
      form.elements.command.readOnly = builtInIds.has(article.id);
      form.elements.command.title = form.elements.command.readOnly ? 'Встроенная команда терминала.' : '';
      byId('record-heading').textContent = record ? record.title : 'Новая запись';
      byId('record-state').textContent = record ? statusLabels[record.status] : 'Не сохранено';
      byId('record-state').className = 'badge' + (record?.status === 'published' ? '' : ' off');
      bin = article.status==='deleted';
      byId('record-life').hidden = !article.version;
      hide.hidden = article.status==='draft';
      hide.textContent = bin ? (article.hasPublished?'Восстановить и показать':'Восстановить в черновики') : article.status==='hidden' ? 'Показать в терминале' : 'Скрыть';
      deleteRecord.hidden = bin;
      for(const field of fields.children) {
        if (field.id!=='record-life' && !field.classList.contains('player-head')) field.hidden=bin;
      }
      drawBlocks(); drawList();
      if (!record) form.elements.command.focus();
    }
    function previewImage(body, block) {
      const src = safeSource(block);
      if (!src) return;
      const figure = node('figure'), image = new Image();
      image.alt = block.alt || ''; image.src = src;
      figure.append(image);
      if (block.caption) {
        const caption=node('figcaption');
        window.PPKArchiveCaption(caption,block.caption);
        figure.append(caption);
      }
      body.append(figure);
    }
    function previewArticle() {
      const body = byId('record-preview-body');
      const close = byId('record-preview-close');
      const draft = {...article,title:controls.title.value || 'Новая запись',command:controls.command.value,meta:metadata()};
      const history = [];
      const lookup = id => id === draft.id ? draft : records.find(r => r.id === id && r.status !== 'deleted');
      function show(record,scrollTop = 0,preferred = diskFilter.value,focus = history.length ? back : close) {
        const title = node('h2', record.title);
        title.id = 'record-preview-title'; body.replaceChildren(title);
        const {disks,theme} = record.meta;
        const disk = disks.includes(preferred) ? preferred : disks[0];
        preview.dataset.tone = codec.toneFor(disk,theme);
        previewPick.hidden = disks.length < 2;
        byId('record-preview-label').hidden = !previewPick.hidden;
        previewPick.replaceChildren(...disks.map(id => new Option(codec.disks[id],id)));
        previewPick.value = disk;
        previewPick.onchange = () => show(record,preview.scrollTop,previewPick.value,previewPick);
        back.hidden = !history.length;
        window.PPKDossiers.render(body,record.blocks,{
          record, print:previewImage, source:safeSource,
          resolve(id) {
            const target = lookup(id);
            if (!target) return null;
            return {title:target.title,command:target.command,...target.meta,
              accessible:target.meta.disks.includes(disk)};
          },
          navigate(id) {
            const target = lookup(id);
            if (!target) return;
            history.push([record,preview.scrollTop,disk]);
            show(target,0,disk);
          }
        });
        preview.scrollTop = scrollTop;
        focus.focus({preventScroll:true});
      }
      back.onclick = () => { if (history.length) show(...history.pop()); };
      preview.showModal(); show(draft);
    }
    preview.addEventListener('close', () => {
      back.onclick = null;
      previewPick.onchange = null;
      previewPick.replaceChildren();
      byId('record-preview-body').replaceChildren();
    });
    async function payload(action, current) {
      const record = {
        id:article.id,version:article.version,action,command:controls.command.value.trim(),
        title:controls.title.value.trim(),description:controls.description.value.trim(),meta:metadata(),blocks:article.blocks
      };
      if (!record.title || !record.description) throw Error('Заполните название и описание записи.');
      for (const [index,block] of article.blocks.entries()) {
        if (block.type === 'file' && !block.text.trim() && !block.src && !block.file) {
          throw Error('Добавьте в файл «'+block.name+'» текст или изображение (блок '+(index+1)+').');
        }
      }
      // Check the encoded size before uploading. A portrait occupies one extra image block.
      if (article.blocks.some(block => block.file)) {
        codec.encode({...record,blocks:article.blocks.map(b => b.file ? {...b,src:b.localImage} : b)});
      }
      for (const block of article.blocks) {
        if (!block.file) continue;
        const result = await request('/api/admin/archive/images', undefined, block.file, block.file.type);
        if (generation !== current) return;
        block.src = result.src; delete block.file;
      }
      return codec.encode(record);
    }
    async function save(event) {
      event.preventDefault();
      if (saving || !article || bin) return;
      if (!article.blocks.length) {
        report('Добавьте в запись хотя бы один блок.',true);
        notice.scrollIntoView({block:'nearest'}); return;
      }
      const current = generation;
      const action = event.submitter?.value === 'publish' ? 'publish' : 'draft';
      saving = true; fields.disabled = true;
      report('Сохранение…');
      try {
        const data = await payload(action,current);
        if (generation !== current) return;
        const response = await request('/api/admin/archive',data);
        if (generation !== current) return;
        sourceRows.set(response.record.id,response.record);
        const record = codec.decode(response.record);
        const index = records.findIndex(item => item.id === record.id);
        if (index === -1) records.push(record); else records[index] = record;
        edit(record);
        report(action === 'publish' ? 'Запись опубликована. ' : 'Черновик сохранён.');
        if (action === 'publish') {
          const link = node('a','Открыть в терминале');
          link.href = '../terminal/?disk=' + encodeURIComponent(record.meta.disks[0]) + '#' + encodeURIComponent(record.id);
          link.target = '_blank'; link.rel = 'noopener';
          notice.append(link);
          announce();
        }
      } catch (error) {
        if (generation !== current) return;
        report(error.message,true);
        if (error.status === 409 && article.version) {
          reload.textContent = 'Загрузить сохранённую версию'; reload.hidden = false;
        }
      } finally {
        if (generation === current) {
          fields.disabled = false; saving = false;
          notice.scrollIntoView({block:'nearest'});
        }
      }
    }
    binToggle.addEventListener('click',()=>{
      if (!canReplace()) return;
      releaseArticle(); article=null; dirty=false; bin=!bin;
      byId('record-search').value=''; form.hidden=true; byId('record-empty').hidden=false;
      report(); drawList();
    });
    async function changeStatus(action) {
      if (!article?.version || !canReplace()) return;
      if (action==='delete' && !confirm('Переместить «'+article.title+'» в корзину? Запись исчезнет из терминала. Её можно будет восстановить.')) return;
      const current=generation;
      saving=true; fields.disabled=true; report('Обновление…');
      try {
        const response=await request('/api/admin/archive',{action,id:article.id,version:article.version});
        if(current!==generation)return;
        sourceRows.set(response.record.id,response.record);
        const record=codec.decode(response.record);
        records=records.map(r=>r.id===record.id?record:r);
        edit(record);
        report(action==='delete'?'Запись в корзине.':action==='hide'?'Запись скрыта.':'Запись восстановлена. '+statusLabels[record.status]+'.');
        announce();
      } catch(error) {
        if(current!==generation)return;
        report(error.message,true);
        if(error.status===409){reload.textContent='Загрузить сохранённую версию';reload.hidden=false;}
      } finally {
        if(current===generation){saving=false;fields.disabled=false;notice.scrollIntoView({block:'nearest'});}
      }
    }
    hide.addEventListener('click',()=>changeStatus(['deleted','hidden'].includes(article.status)?'restore':'hide'));
    deleteRecord.addEventListener('click',()=>changeStatus('delete'));
    form.addEventListener('submit',save);
    for (const input of [controls.command,controls.title,controls.description,controls.aliases,controls.section,controls.theme]) {
      input.addEventListener('input', () => { markChanged(); validateMetadata(); });
    }
    byId('record-search').addEventListener('input',drawList);
    diskFilter.addEventListener('change',drawList);
    byId('record-new').addEventListener('click', () => {
      if (!canReplace()) return;
      report(); edit(null);
    });
    for (const [type,label] of Object.entries(blockLabels)) {
      const add = button('+ '+label, () => insert(type,article.blocks.length),'small');
      add.id = 'record-add-'+type;
      byId('record-add').append(add);
    }
    byId('record-preview').addEventListener('click',previewArticle);
    byId('record-preview-close').addEventListener('click', () => preview.close());
    reload.addEventListener('click', () => { if (canReplace()) load(article?.id); });
    window.addEventListener('beforeunload',event => {
      if (dirty || diskDirty || saving) { event.preventDefault(); event.returnValue = ''; }
    });
    return {open() { if (!active && !loading) load(); }, reset,busy:()=>dirty||diskDirty||diskDialog.open||saving||loading};
  };
})();
