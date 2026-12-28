function fileStamp() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function saveCanvas(canvas, filename) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Không thể tạo file ảnh.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = filename;
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}

function screenshotBackground() {
  const theme = document.documentElement.dataset.theme;
  if (theme === 'tet') return '#470710';
  if (theme === 'pastel') return '#f8eaf1';
  return theme === 'light' ? '#f3f6fb' : '#080b14';
}

async function renderCanvas(element) {
  if (typeof window.html2canvas !== 'function') throw new Error('Không tải được thư viện chụp trang.');
  // Measure the final element in html2canvas's desktop viewport. The live
  // mobile layout has taller controls and would leave a cropped or blank edge.
  const scale = Math.min(2, window.devicePixelRatio || 1.5);
  return window.html2canvas(element, {
    backgroundColor: screenshotBackground(),
    scale: Math.min(scale, Math.sqrt(14500000 / (element.offsetWidth * element.offsetHeight))),
    useCORS: true,
    logging: false,
    scrollX: 0,
    scrollY: 0,
    onclone: (clonedDocument) => {
      freezePastelFactionCards(clonedDocument);
      sanitizeUnsupportedColors(clonedDocument.documentElement);
    },
    windowWidth: element.scrollWidth,
    windowHeight: element.scrollHeight
  });
}

function freezePastelFactionCards(root) {
  if (document.documentElement.dataset.theme !== 'pastel') return;
  root.querySelectorAll('.faction-themed, .capture-faction-card').forEach((card) => {
    const faction = card.style.getPropertyValue('--faction-color').trim() || card.dataset.captureFaction || '#d9a9c0';
    const pastel = card.style.getPropertyValue('--faction-pastel-color').trim() || card.dataset.capturePastel || '#fff8fc';

    // Remove the selector that contains layered gradients and inset shadows.
    // html2canvas reparses those declarations and can paint the faction color
    // over the complete card. Plain, resolved colors are deterministic.
    card.classList.remove('faction-themed');
    card.classList.add('capture-faction-card');
    card.dataset.captureFaction = faction;
    card.dataset.capturePastel = pastel;
    card.style.removeProperty('--faction-color');
    card.style.removeProperty('--faction-pastel-color');
    card.style.setProperty('background', pastel, 'important');
    card.style.setProperty('background-color', pastel, 'important');
    card.style.setProperty('background-image', 'none', 'important');
    card.style.setProperty('box-shadow', 'none', 'important');
    card.style.setProperty('border', '1px solid #ead0dc', 'important');
    card.style.setProperty('border-left', `4px solid ${faction}`, 'important');
    card.style.setProperty('border-radius', '10px', 'important');

    card.querySelectorAll('*').forEach((child) => {
      child.style.setProperty('box-shadow', 'none', 'important');
      child.style.setProperty('text-shadow', 'none', 'important');
    });
    card.querySelectorAll('.faction-dot').forEach((dot) => {
      dot.style.setProperty('background-color', faction, 'important');
    });
    const avatar = card.querySelector('.member-avatar');
    if (avatar) {
      avatar.style.setProperty('border', `2px solid ${faction}`, 'important');
      avatar.style.setProperty('border-radius', '50%', 'important');
    }
  });
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

function createOffscreenStage() {
  const stage = document.createElement('div');
  stage.className = 'screenshot-offscreen-stage';
  stage.setAttribute('aria-hidden', 'true');
  document.body.append(stage);
  return stage;
}

function stripInteractiveState(clone) {
  clone.querySelectorAll('.dragging, .drop-target, .drop-target-swap, .drop-target-move, .drop-target-invalid')
    .forEach((element) => element.classList.remove('dragging', 'drop-target', 'drop-target-swap', 'drop-target-move', 'drop-target-invalid'));
  clone.classList.remove('is-dragging-member');
}

function sanitizeUnsupportedColors(clone) {
  const unsupportedColor = /(?:color-mix|oklab|oklch|lab|lch|color)\(/i;
  const view = clone.ownerDocument.defaultView;
  const canvas = clone.ownerDocument.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const properties = [
    'color', 'background-color', 'background-image',
    'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
    'outline-color', 'text-decoration-color', 'box-shadow', 'text-shadow', 'fill', 'stroke'
  ];
  const theme = document.documentElement.dataset.theme;
  const dark = theme === 'dark' || theme === 'tet';
  const pastel = theme === 'pastel';
  const fallback = (property) => {
    if (property === 'color') return dark ? '#dce4f4' : pastel ? '#52394e' : '#263248';
    if (property === 'background-color') return 'transparent';
    if (property === 'background-image' || property.includes('shadow')) return 'none';
    if (property === 'fill' || property === 'stroke') return 'none';
    return dark ? '#2a3448' : pastel ? '#e7bfd1' : '#d7deea';
  };

  [clone, ...clone.querySelectorAll('*')].forEach((element) => {
    const computed = view.getComputedStyle(element);
    properties.forEach((property) => {
      const value = computed.getPropertyValue(property);
      if (!unsupportedColor.test(value)) return;

      let replacement = fallback(property);
      if (context && view.CSS.supports('color', value)) {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = value;
        context.fillRect(0, 0, 1, 1);
        const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
        replacement = `rgba(${red}, ${green}, ${blue}, ${alpha / 255})`;
      }
      // Theme rules can set the same color through an !important shorthand.
      element.style.setProperty(property, replacement, 'important');
    });
  });
  clone.style.setProperty('--purple-2', dark ? '#6f46c9' : pastel ? '#c94785' : '#7651d5');
}

async function withClone(source, className, task) {
  const stage = createOffscreenStage();
  const clone = source.cloneNode(true);
  if (className === 'capture-clone-mode') {
    clone.classList.remove('sidebar-collapsed', 'mobile-menu-expanded');
    clone.querySelector('.spring-sky')?.remove();
  } else if (document.documentElement.dataset.theme === 'tet') {
    const stamp = document.createElement('span');
    stamp.className = 'spring-stamp';
    stamp.textContent = 'Vạn Xà Chi Cốc　✦　Xuân Đinh Mùi 2027';
    clone.querySelector('.legion-header').append(stamp);
  }
  if (className) clone.classList.add(className);
  clone.classList.add('screenshot-static-clone', 'screenshot-color-safe');
  stripInteractiveState(clone);
  stage.append(clone);
  freezePastelFactionCards(clone);

  try {
    // Wait until layout/fonts/styles have settled on the detached visual copy.
    if (document.fonts?.ready) await document.fonts.ready.catch(() => {});
    await nextFrame();
    return await task(clone);
  } finally {
    stage.remove();
  }
}

export async function captureFullOverview({ root, toast }) {
  const surface = document.querySelector('.app-shell');
  const button = root.querySelector('[data-action="capture-page"]');
  if (!surface) throw new Error('Không tìm thấy nội dung Tổng quan cần chụp.');

  // Keep the live UI untouched. Even the button text is not changed, because
  // changing its width can shift the header while html2canvas is working.
  if (button) {
    if (button.dataset.capturing === 'true') return;
    button.dataset.capturing = 'true';
    button.setAttribute('aria-busy', 'true');
    button.style.pointerEvents = 'none';
  }

  try {
    await withClone(surface, 'capture-clone-mode', async (clone) => {
      const canvas = await renderCanvas(clone);
      await saveCanvas(canvas, `guild-manager-tong-quan-${fileStamp()}.png`);
    });
    toast('Đã chụp toàn bộ trang Tổng quan.');
  } finally {
    if (button) {
      delete button.dataset.capturing;
      button.removeAttribute('aria-busy');
      button.style.pointerEvents = '';
    }
  }
}

export async function captureLegion({ root, legionId, legionName, toast }) {
  const legion = [...root.querySelectorAll('.legion-card[data-legion-id]')]
    .find((item) => item.dataset.legionId === legionId);
  if (!legion) throw new Error('Không tìm thấy Đoàn cần chụp.');

  const button = legion.querySelector('[data-action="capture-legion"]');
  if (button) {
    if (button.dataset.capturing === 'true') return;
    button.dataset.capturing = 'true';
    button.setAttribute('aria-busy', 'true');
    button.style.pointerEvents = 'none';
  }

  try {
    // Render only the requested legion so the sidebar and surrounding overview
    // can never become part of the downloaded image.
    await withClone(legion, 'legion-screenshot-mode', async (clone) => {
      const canvas = await renderCanvas(clone);
      const safeName = (legionName || legionId)
        .toLowerCase()
        .replace(/[^a-z0-9à-ỹ]+/gi, '-')
        .replace(/^-|-$/g, '');
      await saveCanvas(canvas, `guild-manager-${safeName}-${fileStamp()}.png`);
    });
    toast(`Đã chụp ${legionName}.`);
  } finally {
    if (button) {
      delete button.dataset.capturing;
      button.removeAttribute('aria-busy');
      button.style.pointerEvents = '';
    }
  }
}
