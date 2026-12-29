// Read-only views shared by the terminal and the editor's record preview.
(() => {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const paths = {
    attachment: 'M8 13.5l6.9-6.9a2 2 0 012.8 2.8L9 18.1a4 4 0 01-5.7-5.7l9-9a6 6 0 018.5 8.5l-9.2 9.2',
    open: 'M5 19L19 5M6 5h13v13',
    folder: 'M2 5h7l3 3h10v12H2zM2 10h20',
    next: 'M3 12h18m-7-7 7 7-7 7',
    prev: 'M21 12H3m7-7-7 7 7 7',
    close: 'M5 5l14 14M5 19L19 5',
    portrait: 'M2 8V3h5m10 0h5v5M2 16v5h5m10 0h5v-5M6 19c0-3.5 2-5 6-5s6 1.5 6 5M8.5 9a3.5 4 0 1 0 7 0 3.5 4 0 1 0-7 0',
    disk: 'M3 3h15l3 3v15H3zM7 3v6h10V3M7 21v-8h10v8M14 5v2',
    zoom: 'M3 9V3h6m12 6V3h-6M3 15v6h6m12-6v6h-6',
    shrink: 'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6'
  };
  const serial = n => String(n + 1).padStart(2, '0');
  function node(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function button(cls, label) {
    const b = node('button', cls);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    return b;
  }
  function icon(key) {
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'vld-symbol');
    path.setAttribute('d', paths[key]);
    svg.append(path);
    return svg;
  }
  function paragraphs(parent, text) {
    for (const p of (text || '').trim().split(/\r?\n\s*\n/)) {
      if (p) parent.append(node('p', 'vld-copy', p));
    }
  }
  function photoURL(block, options) {
    if (options.source) return options.source(block);
    return block.src && window.PPKPictures?.archiveURL?.(block.src);
  }
  function photo(block, src, detailed) {
    const image = node('img', 'vld-image');
    image.alt = detailed ? block.name : '';
    image.decoding = 'async';
    image.loading = detailed ? 'eager' : 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.src = src;
    return image;
  }
  function thumbnail(block, src) {
    const frame = node('span', 'vld-frame');
    const fallback = icon(block.type === 'person' ? 'portrait' : 'folder');
    if (src) {
      const img = photo(block, src, false);
      // Frame the two sitters independently. Opening either dossier
      // always shows the complete, unmodified family illustration.
      if(block.src==='frau-dert.webp'){
        const left=block.subject==='violet';
        img.style.cssText='width:270%;height:auto;max-width:none;inset:auto;top:'+(left?'-27%':'-25%')+';left:'+(left?'-8%':'-98%');
      }
      img.onerror = () => frame.replaceChildren(fallback);
      frame.append(img);
    } else frame.append(fallback);
    return frame;
  }
  function links(parent, items, options) {
    const list = node('div', 'vld-links');
    for (const item of items) {
      const target = options.resolve(item.target);
      const link = button('vld-link');
      const name = item.label || target?.title || target?.command || 'Запись недоступна';
      link.append(node('span', 'vld-link-name', name));
      const hint = node('span', 'vld-link-hint');
      if (!target) {
        link.disabled = true;
        link.setAttribute('aria-label', 'Запись недоступна');
        hint.append(icon('close'));
      } else {
        if (target.accessible === false) {
          const disks = target.disks.map(id => window.PPKRecords?.disks?.[id] || id).join(' / ');
          hint.append(icon('disk'), disks);
          link.dataset.medium = target.disks.join(' ');
          link.disabled = target.automatic === false;
          link.setAttribute('aria-label', name + '. Дискета «' + disks + '»');
        } else {
          if (target.command && target.command.toLowerCase() !== name.toLowerCase()) {
            hint.append(target.command);
          }
          hint.append(icon('next'));
        }
        link.addEventListener('click', () => options.navigate(item.target));
      }
      link.append(hint);
      list.append(link);
    }
    parent.append(list);
  }
  function attachmentList(parent, group, options) {
    const people = group[0].type === 'person';
    const items = people ? [...group].sort((a,b) => Number(!!b.lead) - Number(!!a.lead)) : group;
    const tree = people && items.length > 1 && items[0].lead && !items[1].lead;
    const wrapper = node('div', 'vld-group');
    const list = node('div', people ? 'vld-council' : 'vld-files');
    if (tree) list.classList.add(items.length === 2 ? 'vld-pair' : 'vld-tree');
    if (items.length === 1) list.classList.add('vld-single');
    items.forEach((item, index) => {
      const entry = node('div', 'vld-branch');
      const trigger = button(people ? 'vld-person' : 'vld-file');
      trigger.setAttribute('aria-haspopup', 'dialog');
      const name = item.name || (people ? 'Без имени' : 'Приложение');
      const detail = node('span', 'vld-identity');
      if (people) {
        const tag = node('span','vld-code', 'Досье ' + serial(index));
        if (item.lead) {
          trigger.classList.add('vld-lead');
          tag.prepend(node('span', 'vld-rank'));
        }
        detail.append(tag);
      }
      detail.append(node('strong', 'vld-name', name));
      if (item.role) detail.append(node('span', 'vld-role', item.role));
      if (people) {
        const jump = node('span', 'vld-jump', 'Открыть досье');
        jump.append(icon('open'));
        detail.append(jump);
      }
      const src = photoURL(item, options);
      trigger.append(people || src ? thumbnail(item, src) : icon('attachment'), detail);
      if (!people) {
        trigger.setAttribute('aria-label', 'Открыть файл «' + name + '»');
        trigger.append(icon('open'));
      }
      trigger.addEventListener('click', () => open(items, index, options, trigger));
      entry.append(trigger);
      list.append(entry);
    });
    wrapper.append(list);
    parent.append(wrapper);
  }

  let active;
  function close(recordId) {
    if (active && (recordId == null || active.id === recordId)) {
      const {dialog} = active;
      active = null;
      dialog.close();
      dialog.remove();
    }
  }
  function open(items, index, options, trigger) {
    close();
    const person = items[index].type === 'person';
    const dialog = node('dialog', 'vld-dialog');
    // The preview may use a different local palette from the host page.
    const palette = getComputedStyle(trigger);
    for (const key of ['--ink','--dim','--muted','--accent','--bright','--line','--screen-bg','--mono']) {
      dialog.style.setProperty(key, palette.getPropertyValue(key));
    }
    active = {dialog, id: options.record?.id};
    dialog.setAttribute('aria-labelledby', 'vld-caption');
    const top = node('div', 'vld-bar');
    const code = node('strong', 'vld-label');
    const exit = button('vld-close', 'Закрыть');
    exit.append(icon('close'));
    exit.autofocus = true;
    top.append(icon(person ? 'portrait' : 'attachment'), code,
      node('span', 'vld-source', options.record?.title || options.record?.command), exit);
    const main = node('div', 'vld-content');
    main.tabIndex = 0;
    main.setAttribute('aria-live', 'polite');
    dialog.append(top, main);
    const counter = node('span', 'vld-count');
    if (items.length > 1) {
      const controls = node('div', 'vld-controls');
      const back = button('vld-turn');
      back.append(icon('prev'), 'Назад');
      const forward = button('vld-turn');
      forward.append('Далее', icon('next'));
      controls.append(back, counter, forward);
      dialog.append(controls);
      back.onclick = () => turn(-1);
      forward.onclick = () => turn(1);
    }
    let zoom;
    function turn(step) {
      if (main.contains(document.activeElement)) main.focus({preventScroll:true});
      index = (index + step + items.length) % items.length;
      const item = items[index];
      code.textContent = (person ? 'Досье ' : 'Файл ') + serial(index);
      counter.textContent = serial(index) + ' / ' + serial(items.length - 1);
      const title = node('h2', 'vld-caption', item.name || (person ? 'Без имени' : 'Приложение'));
      title.id = 'vld-caption';
      const identity = node('div', 'vld-brief');
      identity.append(title);
      if (item.role) identity.append(node('div', 'vld-role', item.role));
      const article = node('div', 'vld-body');
      paragraphs(article, item.text);
      const sheet = node('div', 'vld-sheet');
      const src = photoURL(item, options);
      zoom = null;
      if (src) {
        const frame = button('vld-photo');
        if (person) {
          frame.classList.add('vld-portrait');
          if (item.src==='frau-dert.webp') frame.dataset.sitter=item.subject==='violet'?'violet':'richard';
        }
        const image = photo(item, src, true);
        const magnifier = node('span', 'vld-magnifier');
        frame.append(image, magnifier);
        sheet.classList.add('vld-illustrated');
        zoom = (on) => {
          sheet.classList.toggle('vld-enlarged', on);
          frame.setAttribute('aria-label', on ? 'Вернуться к тексту' : 'Увеличить изображение');
          magnifier.replaceChildren(icon(on ? 'shrink' : 'zoom'));
          main.scrollTop = 0;
        };
        zoom(false);
        frame.onclick = () => zoom(!sheet.classList.contains('vld-enlarged'));
        image.onerror = () => {
          sheet.classList.remove('vld-enlarged', 'vld-illustrated');
          frame.replaceWith(node('span', 'vld-error', 'Изображение недоступно'));
        };
        sheet.append(frame);
      }
      sheet.append(identity);
      if (article.childElementCount) sheet.append(article);
      main.replaceChildren(sheet);
      main.scrollTop = 0;
      options.confirm?.();
    }
    exit.onclick = () => close();
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) close();
    });
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (main.querySelector('.vld-enlarged')) zoom(false);
      else close();
    });
    dialog.addEventListener('close', () => {
      if (active?.dialog === dialog) close();
    }, {once:true});
    dialog.addEventListener('keydown', event => {
      if (items.length > 1 && !event.altKey && !event.ctrlKey && !event.metaKey &&
          ['ArrowLeft','ArrowRight'].includes(event.key)) {
        event.preventDefault();
        turn(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    turn(0);
    document.body.append(dialog);
    dialog.showModal();
  }
  function render(container, blocks, options) {
    for (let i=0; i<blocks.length; i++) {
      const block = blocks[i];
      if (block.type === 'text') paragraphs(container, block.text);
      else if (block.type === 'heading') container.append(node('h3', 'vld-heading', block.text));
      else if (block.type === 'image') options.print(container, block);
      else if (['link', 'person', 'file'].includes(block.type)) {
        const start = i;
        while (blocks[i + 1]?.type === block.type) i++;
        const items = blocks.slice(start, i + 1);
        if (block.type === 'link') links(container, items, options);
        else attachmentList(container, items, options);
      }
    }
  }
  window.PPKDossiers = Object.freeze({render, close, isOpen: () => !!active});
})();

