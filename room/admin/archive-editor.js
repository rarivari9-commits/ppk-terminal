(() => {
  'use strict';
  window.PPKArchiveEditor = function mount(request) {
    const byId = id => document.getElementById(id);
    const form = byId('record-form');
    const fields = byId('record-fields');
    const list = byId('record-list');
    const container = byId('record-blocks');
    const preview = byId('record-preview-dialog');
    const notice = byId('record-notice');
    const reload = byId('record-reload');
    const maxImageBytes = 6 * 1024 * 1024;
    const imageTypes = ['image/png','image/jpeg','image/webp'];
    const builtInIds = new Set(['world','convoys','outposts','map']);
    const statusLabels = {hidden:'Скрыта',deleted:'В корзине',draft:'Черновик',published:'В эфире',changes:'Есть черновик'};
    let records = [], article = null, bin = false;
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
      if (preview.open) preview.close();
    }
    function reset() {
      generation++;
      releaseArticle();
      records = []; article = null; bin=false;
      active = false; loading = false; saving = false; dirty = false;
      fields.disabled = false;
      form.reset(); form.hidden = true; byId('record-empty').hidden = false;
      byId('record-search').value = '';
      list.replaceChildren(); container.replaceChildren(); report();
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
      const query = byId('record-search').value.trim().toLocaleLowerCase('ru');
      binToggle.textContent=(bin ? '← Все записи' : 'Корзина · '+records.filter(r=>r.status==='deleted').length);
      binToggle.setAttribute('aria-pressed',String(bin));
      for (const record of records) {
        if ((record.status==='deleted')!==bin) continue;
        if (![record.command, record.title].some(text => text.toLocaleLowerCase('ru').includes(query))) continue;
        const pick = button('', () => {
          if (record.id !== article?.id && canReplace()) { report(); edit(record); }
        });
        pick.setAttribute('aria-current', String(article?.id === record.id));
        const label = node('span', undefined, 'record-label');
        label.append(node('strong', record.command), node('small', record.title));
        pick.append(label, node('span', statusLabels[record.status] || 'Черновик', record.status === 'published' ? 'badge' : 'badge off'));
        list.append(pick);
      }
      if (!list.childElementCount) list.append(node('p', query ? 'Совпадений нет.' : 'Записей пока нет.', 'empty'));
    }
    async function load(target) {
      if (loading) return;
      const current = generation;
      loading = true;
      fields.disabled = true;
      byId('record-new').disabled = true;
      list.setAttribute('aria-busy','true');
      try {
        const response = await request('/api/admin/archive');
        if (generation !== current) return;
        records = response.records;
        active = true;
        report();
        drawList();
        if (target) {
          const latest = records.find(record => record.id === target);
          if (latest) edit(latest);
          else report('Этой записи больше нет в архиве.', true);
        }
      } catch (error) {
        if (generation !== current) return;
        report(error.message, true);
        reload.textContent = 'Повторить загрузку'; reload.hidden = false;
      } finally {
        if (generation === current) {
          loading = false; fields.disabled = false; byId('record-new').disabled = !active;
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
    function textField(block, key, label, maxLength, multiline = false) {
      const field = node(multiline ? 'textarea' : 'input');
      field.value = block[key] || ''; field.maxLength = maxLength;
      if (multiline) {
        field.rows = Math.max(3, Math.min(7, Math.ceil(field.value.length / 90)));
        field.required = true;
      }
      field.addEventListener('input', () => { block[key] = field.value; markChanged(); });
      return labeled(label, field);
    }
    function blockFocus(index) {
      const row = container.children[index];
      (row?.querySelector('textarea,input') || byId('record-add-text')).focus();
    }
    function insert(type, index) {
      if (!article || saving) return;
      if (article.blocks.length >= 128) { report('В записи уже 128 блоков.',true); return; }
      article.blocks.splice(index, 0, type === 'text' ? {type,text:''} : {type,src:'',caption:'',alt:''});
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
      if ((block.text || block.src || block.file) && !window.confirm('Удалить этот блок из редактируемой записи?')) return;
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
      fileInput.required = !block.file && !src;
      fileInput.addEventListener('change', () => {
        const file = fileInput.files[0];
        if (!file) return;
        if (!imageTypes.includes(file.type) || !file.size || file.size > maxImageBytes) {
          fileInput.value = '';
          report('Выберите PNG, JPEG или WebP размером до 6 МиБ.',true);
          return;
        }
        releaseBlock(block);
        block.file = file; block.localImage = URL.createObjectURL(file);
        fileInput.required = false;
        img.src = block.localImage; img.hidden = false;
        markChanged();
      });
      attachment.append(img, labeled('Файл · PNG, JPEG, WebP до 6 МиБ',fileInput));
      row.append(attachment, textField(block,'caption','Подпись под изображением',500),
        textField(block,'alt','Описание для незрячих читателей',350));
    }
    function drawBlocks() {
      container.replaceChildren();
      article.blocks.forEach((block,index) => {
        const row = node('section',undefined,'record-block');
        const toolbar = node('div',undefined,'block-toolbar');
        const heading = node('h4',(index+1) + '. ' + (block.type === 'text' ? 'Абзац' : 'Иллюстрация'));
        heading.tabIndex = -1;
        const actions = node('div', undefined, 'block-actions');
        const add = node('select');
        add.setAttribute('aria-label','Вставить блок после блока ' + (index+1));
        for (const [label,value] of [['Вставить ниже…',''],['Абзац','text'],['Иллюстрацию','image']]) add.add(new Option(label,value));
        add.addEventListener('change', () => { if (add.value) insert(add.value,index+1); });
        const up = button('↑', () => move(index,-1)), down = button('↓', () => move(index,1));
        up.setAttribute('aria-label','Переместить блок вверх'); down.setAttribute('aria-label','Переместить блок вниз');
        up.title = 'Переместить вверх'; down.title = 'Переместить вниз';
        up.disabled = index === 0; down.disabled = index === article.blocks.length-1;
        actions.append(add,up,down,button('Удалить', () => remove(index),'danger'));
        toolbar.append(heading,actions); row.append(toolbar);
        if (block.type === 'text') row.append(textField(block,'text','Текст',12000,true));
        else imageFields(block,row);
        container.append(row);
      });
    }
    function edit(record) {
      releaseArticle();
      article = record ? structuredClone(record) : {
        id:crypto.randomUUID(), version:0, status:'draft', command:'',title:'',description:'',blocks:[{type:'text',text:''}]
      };
      dirty = false;
      form.hidden = false; byId('record-empty').hidden = true;
      for (const name of ['command','title','description']) form.elements[name].value = article[name];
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
    function previewArticle() {
      const body = byId('record-preview-body');
      const title = node('h2', form.elements.title.value || 'Новая запись');
      title.id = 'record-preview-title'; body.replaceChildren(title);
      for (const block of article.blocks) {
        if (block.type === 'text') {
          if (block.text) body.append(node('p',block.text));
        } else {
          const src = safeSource(block);
          if (!src) continue;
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
      }
      preview.showModal(); byId('record-preview-close').focus();
    }
    async function payload(action, current) {
      const blocks = [];
      for (const block of article.blocks) {
        if (block.type === 'text') {
          blocks.push({type:'text',text:block.text.trim()});
        } else {
          if (block.file) {
            const result = await request('/api/admin/archive/images', undefined, block.file, block.file.type);
            if (generation !== current) return;
            block.src = result.src; delete block.file;
          }
          blocks.push({type:'image',src:block.src,caption:block.caption.trim(),alt:block.alt.trim()});
        }
      }
      return {id:article.id,version:article.version,action,command:form.elements.command.value.trim(),
        title:form.elements.title.value.trim(),description:form.elements.description.value.trim(),blocks};
    }
    async function save(event) {
      event.preventDefault();
      if (saving || !article || bin) return;
      if (!article.blocks.length) { report('Добавьте в запись абзац или иллюстрацию.',true); return; }
      const current = generation;
      const action = event.submitter?.value === 'publish' ? 'publish' : 'draft';
      saving = true; fields.disabled = true;
      report('Сохранение…');
      try {
        const data = await payload(action,current);
        if (generation !== current) return;
        const {record} = await request('/api/admin/archive',data);
        if (generation !== current) return;
        const index = records.findIndex(item => item.id === record.id);
        if (index === -1) records.push(record); else records[index] = record;
        edit(record);
        report(action === 'publish' ? 'Запись опубликована. ' : 'Черновик сохранён.');
        if (action === 'publish') {
          const link = node('a','Открыть в терминале');
          link.href = '../terminal/#' + encodeURIComponent(record.id); link.target = '_blank'; link.rel = 'noopener';
          notice.append(link);
          try { const channel = new BroadcastChannel('ppk-archive'); channel.postMessage('published'); channel.close(); } catch {}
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
        const {record}=await request('/api/admin/archive',{action,id:article.id,version:article.version});
        if(current!==generation)return;
        records=records.map(r=>r.id===record.id?record:r);
        edit(record);
        report(action==='delete'?'Запись в корзине.':action==='hide'?'Запись скрыта.':'Запись восстановлена. '+statusLabels[record.status]+'.');
        try { const channel=new BroadcastChannel('ppk-archive'); channel.postMessage('published'); channel.close(); } catch {}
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
    for (const name of ['command','title','description']) form.elements[name].addEventListener('input',markChanged);
    byId('record-search').addEventListener('input',drawList);
    byId('record-new').addEventListener('click', () => {
      if (!canReplace()) return;
      report(); edit(null);
    });
    byId('record-add-text').addEventListener('click', () => insert('text',article.blocks.length));
    byId('record-add-image').addEventListener('click', () => insert('image',article.blocks.length));
    byId('record-preview').addEventListener('click',previewArticle);
    byId('record-preview-close').addEventListener('click', () => preview.close());
    reload.addEventListener('click', () => { if (canReplace()) load(article?.id); });
    window.addEventListener('beforeunload',event => {
      if (dirty) { event.preventDefault(); event.returnValue = ''; }
    });
    return {open() { if (!active && !loading) load(); }, reset,busy:()=>dirty||saving||loading};
  };
})();
