/* خُطوة — اصنع مهارة مع خُطوة (Create a Skill with Khatwa)
 * أداة محلية بالكامل داخل المتصفح لبناء وتنزيل SKILL.md بدون أي خادم أو مكتبات ZIP.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const rootEl = $('skillBuilder');
  if (!rootEl) return;

  const MAX_FILE_BYTES = 256 * 1024; // 256 KB
  const MAX_INCLUDED_FILES = 200;
  const MAX_PREVIEW_CHARS = 4000;
  const MAX_PREVIEW_LINES = 80;

  const EXCLUDED_DIRS = new Set([
    '.git', '.svn', '.hg', 'node_modules', '.venv', 'venv', '__pycache__',
    '.next', '.nuxt', 'dist', 'build', '.cache', '.idea', '.vscode',
    'coverage', '.terraform', '.aws', '.ssh', '.gnupg', 'secrets', 'credentials'
  ]);

  const SENSITIVE_NAME_PATTERNS = [
    /^\.env(\..+)?$/i,
    /\.(pem|key|p12|pfx|jks|keystore|ppk|crt|cer|der)$/i,
    /^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i,
    /^\.(npmrc|pypirc|netrc|htpasswd)$/i,
    /(^|[._-])(secret|secrets|credential|credentials|token|tokens|private[_-]?key)([._-]|$)/i,
    /^service[-_]?account.*\.json$/i,
    /^firebase[-_]?adminsdk.*\.json$/i
  ];

  const BINARY_EXTS = new Set([
    'png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'bmp', 'tiff', 'tif', 'avif', 'heic',
    'mp3', 'wav', 'ogg', 'flac', 'm4a', 'mp4', 'mov', 'avi', 'mkv', 'webm',
    'zip', 'tar', 'gz', 'tgz', '7z', 'rar', 'bz2', 'xz', 'dmg', 'iso',
    'exe', 'dll', 'so', 'dylib', 'bin', 'wasm', 'class', 'jar', 'war', 'pyc', 'pyo', 'o', 'a',
    'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
    'woff', 'woff2', 'ttf', 'otf', 'eot', 'sqlite', 'sqlite3', 'db'
  ]);

  const SUPPORTED_TEXT_EXTS = new Set([
    'md', 'markdown', 'txt', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx',
    'py', 'java', 'c', 'cpp', 'cc', 'cxx', 'h', 'hpp', 'cs', 'go', 'rs',
    'rb', 'php', 'swift', 'kt', 'kts', 'html', 'htm', 'css', 'scss', 'sass', 'less',
    'json', 'yaml', 'yml', 'toml', 'ini', 'cfg', 'conf', 'xml', 'svg',
    'sql', 'sh', 'bash', 'zsh', 'ps1', 'bat', 'cmd', 'csv', 'tsv',
    'vue', 'svelte', 'astro', 'graphql', 'gql', 'prisma', 'r', 'lua', 'dart', 'ex', 'exs', 'tf', 'hcl'
  ]);

  const KNOWN_TEXT_FILES = new Set([
    'readme', 'license', 'makefile', 'dockerfile', 'procfile', 'gemfile',
    'rakefile', 'justfile', 'caddyfile', '.gitignore', '.editorconfig',
    '.gitattributes', '.dockerignore', 'changelog', 'contributing'
  ]);

  const I18N = {
    ar: {
      eyebrow: 'أداة مستقلة · محلية بالكامل',
      title: 'اصنع مهارة مع خُطوة',
      sub: 'اختر مجلد مشروعك أو ملفاتك محليًا لبناء ملف SKILL.md منظم من المسارات والملاحظات — دون إرسال أي بيانات إلى أي خادم.',
      collapse: 'طي القسم',
      expand: 'فتح القسم',
      privacy: 'يعمل هذا القسم محليًا بالكامل داخل المتصفح: لا تُرفع الملفات أو المسارات أو المحتويات إلى أي خادم أو واجهة ذكاء اصطناعي، ولا يُنفَّذ أي كود مستورد ولا تُعدَّل الملفات الأصلية.',
      pickFolder: 'اختر مجلد المشروع',
      pickFiles: 'اختر ملفات (للجوال)',
      clear: 'مسح الملفات',
      treeHeading: 'شجرة ملفات المشروع والملاحظات',
      expandAll: 'توسيع الكل',
      collapseAll: 'طي الكل',
      emptyTree: 'لم تُستورد ملفات بعد. اختر مجلد مشروع (أو ملفات متعددة على الجوال) لعرض الشجرة وتعديل الملاحظات، أو اكتب اسم المهارة وخطواتها مباشرة.',
      nameLabel: 'اسم المهارة',
      namePlaceholder: 'مثال: khatwa-project-guide',
      descLabel: 'وصف المهارة',
      descPlaceholder: 'اشرح متى تُستخدم هذه المهارة وما الذي تساعد على إنجازه.',
      stepsLabel: 'خطوات العمل',
      addStep: '+ إضافة خطوة',
      stepPlaceholder: 'اكتب خطوة واضحة في سير العمل…',
      removeStep: 'حذف الخطوة',
      previewHeading: 'معاينة SKILL.md',
      previewSub: 'يضم التصدير الافتراضي المسارات المختارة والملاحظات فقط — دون كود خام أو أسرار.',
      copyBtn: 'نسخ Markdown',
      downloadBtn: 'تنزيل SKILL.md',
      viewText: 'معاينة نص عادي',
      hideText: 'إخفاء النص',
      includeAria: 'تضمين الملف في SKILL.md',
      notePlaceholder: 'أضف ملاحظة أو وصفًا لهذا الملف…',
      slugHintPrefix: 'معرّف front matter: ',
      stats: (inc, sel, skip) => `مُدرج: ${inc} · محدّد للتصدير: ${sel} · مستبعد: ${skip}`,
      skippedSummary: n => `الملفات والمجلدات المستبعدة (${n})`,
      truncatedNote: '… (تم اختصار المعاينة المحلية؛ لا يُصدَّر الكود الخام في SKILL.md)',
      copiedToast: 'نُسخ محتوى SKILL.md',
      downloadedToast: 'تم تنزيل SKILL.md محليًا',
      importedToast: (inc, skip) => `تمت قراءة ${inc} ملف محليًا` + (skip ? ` واستبعاد ${skip} عنصر` : ''),
      clearedToast: 'تم مسح الملفات المستوردة',
      defaultSteps: [
        'راجع بنية المشروع والملفات المختارة أدناه قبل التعديل.',
        'تحقّق من التغييرات محليًا وتأكّد من عدم وجود أخطاء أو أسرار مكشوفة.',
        'حدّث التوثيق والملاحظات عند إضافة أو تغيير أي ملف.'
      ],
      defaultDesc: 'إرشادات منظمة للعمل على هذا المشروع اعتمادًا على المسارات والملاحظات المراجَعة محليًا.',
      reasons: {
        sensitiveDir: 'مجلد مستبعد (بيانات نظام أو تبعيات أو أسرار)',
        sensitiveFile: 'ملف حساس مستبعد (مثل .env أو مفاتيح خاصة أو بيانات اعتماد)',
        binary: 'ملف ثنائي أو غير نصي مستبعد',
        unsupported: 'نوع ملف غير مدعوم كنص عادي',
        oversized: 'يتجاوز الحد المسموح للحجم (256 KB)',
        limit: 'تم بلوغ الحد الأقصى لعدد الملفات (200 ملف)',
        invalidPath: 'مسار غير صالح',
        readError: 'تعذّرت قراءة الملف محليًا'
      }
    },
    en: {
      eyebrow: 'Separate tool · 100% local',
      title: 'Create a Skill with Khatwa',
      sub: 'Pick a local project folder or files to build a clean SKILL.md from relative paths and notes — nothing is ever uploaded.',
      collapse: 'Collapse',
      expand: 'Expand',
      privacy: 'Runs 100% locally in your browser: no files, paths, or contents are sent to any server or AI API. Imported code is never executed and original files are never modified.',
      pickFolder: 'Select project folder',
      pickFiles: 'Select files (mobile)',
      clear: 'Clear files',
      treeHeading: 'Project file tree & notes',
      expandAll: 'Expand all',
      collapseAll: 'Collapse all',
      emptyTree: 'No files imported yet. Select a project folder (or multiple files on mobile) to inspect the tree and edit notes, or fill in the skill name and workflow steps directly.',
      nameLabel: 'Skill name',
      namePlaceholder: 'e.g. khatwa-project-guide',
      descLabel: 'Skill description',
      descPlaceholder: 'Describe when to use this skill and what it helps accomplish.',
      stepsLabel: 'Workflow steps',
      addStep: '+ Add step',
      stepPlaceholder: 'Write a clear workflow step…',
      removeStep: 'Remove step',
      previewHeading: 'SKILL.md Preview',
      previewSub: 'Default export includes only selected relative paths and user-reviewed notes — never raw code or secrets.',
      copyBtn: 'Copy Markdown',
      downloadBtn: 'Download SKILL.md',
      viewText: 'Plain text',
      hideText: 'Hide text',
      includeAria: 'Include file in SKILL.md',
      notePlaceholder: 'Add a description or note for this file…',
      slugHintPrefix: 'Front matter name: ',
      stats: (inc, sel, skip) => `Included: ${inc} · Selected: ${sel} · Skipped: ${skip}`,
      skippedSummary: n => `Skipped files & folders (${n})`,
      truncatedNote: '… (local plain-text preview truncated; raw code is never exported to SKILL.md)',
      copiedToast: 'SKILL.md Markdown copied',
      downloadedToast: 'SKILL.md downloaded locally',
      importedToast: (inc, skip) => `Loaded ${inc} file(s) locally` + (skip ? `, skipped ${skip}` : ''),
      clearedToast: 'Imported files cleared',
      defaultSteps: [
        'Review the project structure and selected file notes below before making changes.',
        'Verify changes locally and ensure no secrets or broken behavior are introduced.',
        'Keep notes and documentation updated when adding or modifying files.'
      ],
      defaultDesc: 'Structured guidance for working on this project based on locally reviewed file paths and notes.',
      reasons: {
        sensitiveDir: 'Excluded directory (VCS, dependencies, build output, or secrets)',
        sensitiveFile: 'Sensitive file excluded (e.g. .env, private keys, or credentials)',
        binary: 'Binary or non-text file excluded',
        unsupported: 'Unsupported non-text file type',
        oversized: 'Exceeds 256 KB per-file size limit',
        limit: 'Exceeded maximum file count (200 files)',
        invalidPath: 'Invalid relative path',
        readError: 'Could not read file locally'
      }
    }
  };

  const getLang = () => (document.documentElement.lang === 'en' ? 'en' : 'ar');
  const t = key => I18N[getLang()][key];

  const state = {
    projectName: '',
    files: [],     // { id, relPath, name, size, ext, included, note, userEdited, plainText, previewOpen }
    skipped: [],   // { path, reasonKey }
    skillName: '',
    skillDesc: '',
    steps: I18N[getLang()].defaultSteps.slice(),
    stepsEdited: false,
    nextId: 1
  };

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  function sanitizeSlug(raw) {
    const cleaned = String(raw || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\x00-\x7F]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);
    return cleaned || 'khatwa-skill';
  }

  function yamlQuote(str) {
    const singleLine = String(str || '').replace(/\r?\n+/g, ' ').replace(/\s+/g, ' ').trim();
    return '"' + singleLine.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
  }

  function normalizePath(rawPath) {
    const replaced = String(rawPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
    const parts = replaced.split('/').filter(Boolean);
    if (!parts.length || parts.some(p => p === '.' || p === '..')) return null;
    return parts;
  }

  function suggestNote(relPath, lang) {
    const lower = relPath.toLowerCase();
    const base = lower.split('/').pop() || '';
    const dot = base.lastIndexOf('.');
    const ext = dot > 0 ? base.slice(dot + 1) : '';
    const en = lang === 'en';

    if (/^readme(\.|$)/.test(base)) return en ? 'Project overview and getting-started documentation' : 'نظرة عامة على المشروع وتعليمات البدء';
    if (/^license(\.|$)/.test(base)) return en ? 'Project license terms' : 'شروط ترخيص المشروع';
    if (base === 'package.json') return en ? 'Node.js manifest, scripts, and dependencies' : 'إعدادات مشروع Node والاعتمادات والسكربتات';
    if (base === 'index.html') return en ? 'Main HTML entry point for the web page' : 'نقطة الدخول الرئيسية لصفحة الويب';
    if (base === 'dockerfile' || base === 'makefile') return en ? 'Build or runtime automation configuration' : 'إعدادات البناء أو التشغيل الآلي';
    if (base === '.gitignore') return en ? 'Git ignore rules for local/generated files' : 'قواعد استبعاد الملفات من Git';
    if (/(^|[\/._-])(test|spec|tests)([\/._-]|$)/.test(lower)) return en ? 'Automated test file verifying expected behavior' : 'ملف اختبارات للتحقق من السلوك المتوقع';
    if (ext === 'css' || ext === 'scss' || ext === 'sass' || ext === 'less') return en ? 'Stylesheet defining layout, colors, and responsive rules' : 'ملف تنسيقات وتخطيط وألوان الواجهة';
    if (ext === 'html' || ext === 'htm') return en ? 'HTML markup template or page structure' : 'بنية صفحة HTML أو قالب واجهة';
    if (ext === 'js' || ext === 'mjs' || ext === 'cjs') return en ? 'JavaScript application logic or helper module' : 'منطق التطبيق أو وحدة مساعدة بلغة JavaScript';
    if (ext === 'ts' || ext === 'tsx' || ext === 'jsx') return en ? 'TypeScript/JSX component or application module' : 'وحدة أو مكوّن بلغة TypeScript/JSX';
    if (ext === 'py') return en ? 'Python script or module' : 'سكربت أو وحدة برمجية بلغة Python';
    if (ext === 'java' || ext === 'kt' || ext === 'kts') return en ? 'JVM source file' : 'ملف شيفرة بلغة Java/Kotlin';
    if (ext === 'c' || ext === 'cpp' || ext === 'cc' || ext === 'h' || ext === 'hpp') return en ? 'C/C++ source or header file' : 'ملف شيفرة أو ترويسة بلغة C/C++';
    if (ext === 'go' || ext === 'rs') return en ? 'Systems source module' : 'وحدة برمجية بلغة Go/Rust';
    if (ext === 'json' || ext === 'yaml' || ext === 'yml' || ext === 'toml' || ext === 'ini') return en ? 'Structured configuration or data file' : 'ملف إعدادات أو بيانات مهيكلة';
    if (ext === 'md' || ext === 'markdown') return en ? 'Markdown documentation or guide' : 'ملف توثيق أو دليل بصيغة Markdown';
    if (ext === 'sql') return en ? 'Database schema or SQL query file' : 'مخطط قاعدة بيانات أو استعلامات SQL';
    if (ext === 'sh' || ext === 'bash' || ext === 'zsh' || ext === 'ps1') return en ? 'Shell automation script' : 'سكربت أوامر للأتمتة';
    if (ext === 'svg') return en ? 'Vector graphic asset (SVG markup)' : 'رسم متجهي بصيغة SVG';
    if (ext === 'csv' || ext === 'tsv') return en ? 'Tabular text dataset' : 'ملف بيانات نصية مجدولة';
    return en ? 'Project text file' : 'ملف نصي ضمن المشروع';
  }

  function classifyFile(parts, size) {
    if (!parts || !parts.length) return { ok: false, reasonKey: 'invalidPath' };
    // Check directory segments (all except filename)
    for (let i = 0; i < parts.length - 1; i++) {
      if (EXCLUDED_DIRS.has(parts[i].toLowerCase())) {
        return { ok: false, reasonKey: 'sensitiveDir' };
      }
    }
    const name = parts[parts.length - 1];
    const lowerName = name.toLowerCase();

    if (EXCLUDED_DIRS.has(lowerName)) {
      return { ok: false, reasonKey: 'sensitiveDir' };
    }
    for (const rx of SENSITIVE_NAME_PATTERNS) {
      if (rx.test(lowerName)) return { ok: false, reasonKey: 'sensitiveFile' };
    }

    const dot = lowerName.lastIndexOf('.');
    const ext = dot > 0 ? lowerName.slice(dot + 1) : '';

    if (ext && BINARY_EXTS.has(ext)) {
      return { ok: false, reasonKey: 'binary' };
    }

    const supported = (ext && SUPPORTED_TEXT_EXTS.has(ext)) || KNOWN_TEXT_FILES.has(lowerName);
    if (!supported) {
      return { ok: false, reasonKey: 'unsupported' };
    }

    if (size > MAX_FILE_BYTES) {
      return { ok: false, reasonKey: 'oversized' };
    }

    return { ok: true, ext };
  }

  function readFileArrayBuffer(file) {
    if (typeof file.arrayBuffer === 'function') {
      return file.arrayBuffer();
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Read failed'));
      reader.readAsArrayBuffer(file);
    });
  }

  function hasBinaryBytes(buffer) {
    const view = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 4096));
    for (let i = 0; i < view.length; i++) {
      if (view[i] === 0) return true;
    }
    return false;
  }

  async function importFileList(fileList) {
    const rawFiles = Array.from(fileList || []);
    if (!rawFiles.length) return;

    // Determine common root folder prefix when imported via webkitdirectory
    const normalizedEntries = rawFiles.map(file => {
      const rawPath = file.webkitRelativePath || file.name || '';
      return { file, parts: normalizePath(rawPath), rawPath };
    });

    let commonRoot = '';
    const hasNested = normalizedEntries.every(e => e.parts && e.parts.length > 1);
    if (hasNested) {
      const firstRoot = normalizedEntries[0].parts[0];
      if (normalizedEntries.every(e => e.parts[0] === firstRoot)) {
        commonRoot = firstRoot;
      }
    }

    const included = [];
    const skipped = [];
    const seenPaths = new Set();

    for (const entry of normalizedEntries) {
      if (!entry.parts) {
        skipped.push({ path: entry.rawPath || '(unknown)', reasonKey: 'invalidPath' });
        continue;
      }
      const relParts = commonRoot ? entry.parts.slice(1) : entry.parts;
      const relPath = relParts.join('/');
      if (!relPath || seenPaths.has(relPath)) continue;
      seenPaths.add(relPath);

      const check = classifyFile(relParts, entry.file.size);
      if (!check.ok) {
        skipped.push({ path: relPath, reasonKey: check.reasonKey });
        continue;
      }
      if (included.length >= MAX_INCLUDED_FILES) {
        skipped.push({ path: relPath, reasonKey: 'limit' });
        continue;
      }

      try {
        const buf = await readFileArrayBuffer(entry.file);
        if (hasBinaryBytes(buf)) {
          skipped.push({ path: relPath, reasonKey: 'binary' });
          continue;
        }
        const text = new TextDecoder('utf-8', { fatal: false }).decode(buf);
        included.push({
          id: state.nextId++,
          relPath,
          name: relParts[relParts.length - 1],
          size: entry.file.size,
          ext: check.ext || 'txt',
          included: true,
          note: suggestNote(relPath, getLang()),
          userEdited: false,
          plainText: text,
          previewOpen: false
        });
      } catch (err) {
        skipped.push({ path: relPath, reasonKey: 'readError' });
      }
    }

    included.sort((a, b) => a.relPath.localeCompare(b.relPath));
    skipped.sort((a, b) => a.path.localeCompare(b.path));

    state.projectName = commonRoot;
    state.files = included;
    state.skipped = skipped;

    if (!state.skillName.trim() && commonRoot) {
      state.skillName = sanitizeSlug(commonRoot);
      const nameInput = $('skillNameInput');
      if (nameInput) nameInput.value = state.skillName;
    }

    renderAll();
    showToast(t('importedToast')(included.length, skipped.length));
  }

  function buildTree(files) {
    const root = { name: '', folders: new Map(), files: [] };
    for (const file of files) {
      const parts = file.relPath.split('/');
      let node = root;
      for (let i = 0; i < parts.length - 1; i++) {
        const seg = parts[i];
        if (!node.folders.has(seg)) {
          node.folders.set(seg, { name: seg, folders: new Map(), files: [] });
        }
        node = node.folders.get(seg);
      }
      node.files.push(file);
    }
    return root;
  }

  function countTreeFiles(node) {
    let total = node.files.length;
    for (const child of node.folders.values()) total += countTreeFiles(child);
    return total;
  }

  function formatPlainTextPreview(text) {
    const lines = String(text || '').split(/\r?\n/);
    let clipped = lines.slice(0, MAX_PREVIEW_LINES).join('\n');
    let truncated = lines.length > MAX_PREVIEW_LINES;
    if (clipped.length > MAX_PREVIEW_CHARS) {
      clipped = clipped.slice(0, MAX_PREVIEW_CHARS);
      truncated = true;
    }
    return truncated ? `${clipped}\n\n${t('truncatedNote')}` : clipped;
  }

  function createFileRowEl(file) {
    const row = document.createElement('div');
    row.className = 'skill-file-row' + (file.included ? '' : ' is-excluded');
    row.dataset.fileId = String(file.id);

    const top = document.createElement('div');
    top.className = 'skill-file-top';

    const checkLabel = document.createElement('label');
    checkLabel.className = 'skill-file-check';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = file.included;
    cb.setAttribute('aria-label', `${t('includeAria')}: ${file.relPath}`);
    cb.addEventListener('change', () => {
      file.included = cb.checked;
      row.classList.toggle('is-excluded', !file.included);
      renderStats();
      renderPreview();
    });

    const pathSpan = document.createElement('span');
    pathSpan.className = 'skill-file-path';
    pathSpan.dir = 'ltr';
    pathSpan.textContent = file.relPath;

    checkLabel.appendChild(cb);
    checkLabel.appendChild(pathSpan);

    const meta = document.createElement('div');
    meta.className = 'skill-file-meta';

    const sizeBadge = document.createElement('span');
    sizeBadge.className = 'skill-size-badge';
    sizeBadge.dir = 'ltr';
    sizeBadge.textContent = formatBytes(file.size);

    const previewBtn = document.createElement('button');
    previewBtn.type = 'button';
    previewBtn.className = 'mini-btn skill-text-btn';
    previewBtn.textContent = file.previewOpen ? t('hideText') : t('viewText');
    previewBtn.setAttribute('aria-expanded', String(file.previewOpen));

    meta.appendChild(sizeBadge);
    meta.appendChild(previewBtn);
    top.appendChild(checkLabel);
    top.appendChild(meta);

    const noteInput = document.createElement('input');
    noteInput.type = 'text';
    noteInput.className = 'skill-note-input';
    noteInput.value = file.note;
    noteInput.placeholder = t('notePlaceholder');
    noteInput.setAttribute('aria-label', `${file.relPath} — ${t('notePlaceholder')}`);
    noteInput.addEventListener('input', () => {
      file.note = noteInput.value;
      file.userEdited = true;
      renderPreview();
    });

    const pre = document.createElement('pre');
    pre.className = 'skill-plain-preview';
    pre.dir = 'ltr';
    pre.hidden = !file.previewOpen;
    if (file.previewOpen) pre.textContent = formatPlainTextPreview(file.plainText);

    previewBtn.addEventListener('click', () => {
      file.previewOpen = !file.previewOpen;
      previewBtn.textContent = file.previewOpen ? t('hideText') : t('viewText');
      previewBtn.setAttribute('aria-expanded', String(file.previewOpen));
      pre.hidden = !file.previewOpen;
      if (file.previewOpen) {
        pre.textContent = formatPlainTextPreview(file.plainText);
      } else {
        pre.textContent = '';
      }
    });

    row.appendChild(top);
    row.appendChild(noteInput);
    row.appendChild(pre);
    return row;
  }

  function renderTreeNode(node, container) {
    const folderNames = Array.from(node.folders.keys()).sort((a, b) => a.localeCompare(b));
    for (const fname of folderNames) {
      const child = node.folders.get(fname);
      const details = document.createElement('details');
      details.className = 'skill-folder';
      details.open = true;

      const summary = document.createElement('summary');
      summary.className = 'skill-folder-summary';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'skill-folder-name';
      nameSpan.dir = 'ltr';
      nameSpan.textContent = `${fname}/`;
      const countSpan = document.createElement('span');
      countSpan.className = 'skill-folder-count';
      countSpan.dir = 'ltr';
      countSpan.textContent = String(countTreeFiles(child));
      summary.appendChild(nameSpan);
      summary.appendChild(countSpan);

      const inner = document.createElement('div');
      inner.className = 'skill-folder-children';
      renderTreeNode(child, inner);

      details.appendChild(summary);
      details.appendChild(inner);
      container.appendChild(details);
    }
    for (const file of node.files) {
      container.appendChild(createFileRowEl(file));
    }
  }

  function renderTree() {
    const container = $('skillTree');
    const treeActions = $('skillTreeActions');
    const clearBtn = $('skillClearBtn');
    if (!container) return;
    container.textContent = '';

    const hasFiles = state.files.length > 0;
    const hasAnyImport = hasFiles || state.skipped.length > 0;
    if (clearBtn) clearBtn.hidden = !hasAnyImport;
    if (treeActions) treeActions.hidden = !hasFiles;

    if (!hasFiles) {
      const empty = document.createElement('p');
      empty.className = 'skill-empty';
      empty.textContent = t('emptyTree');
      container.appendChild(empty);
      return;
    }

    const tree = buildTree(state.files);
    renderTreeNode(tree, container);
  }

  function renderSkipped() {
    const box = $('skillSkippedBox');
    const summary = $('skillSkippedSummary');
    const list = $('skillSkippedList');
    if (!box || !summary || !list) return;

    if (!state.skipped.length) {
      box.hidden = true;
      list.textContent = '';
      return;
    }
    box.hidden = false;
    summary.textContent = t('skippedSummary')(state.skipped.length);
    list.textContent = '';
    const reasons = t('reasons');
    for (const item of state.skipped) {
      const li = document.createElement('li');
      const code = document.createElement('code');
      code.dir = 'ltr';
      code.textContent = item.path;
      const sep = document.createTextNode(' — ');
      const reason = document.createElement('span');
      reason.textContent = reasons[item.reasonKey] || reasons.unsupported;
      li.appendChild(code);
      li.appendChild(sep);
      li.appendChild(reason);
      list.appendChild(li);
    }
  }

  function renderSteps() {
    const container = $('skillStepsList');
    if (!container) return;
    container.textContent = '';
    state.steps.forEach((stepText, idx) => {
      const row = document.createElement('div');
      row.className = 'skill-step-row';

      const num = document.createElement('span');
      num.className = 'skill-step-num';
      num.dir = 'ltr';
      num.textContent = `${idx + 1}.`;

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'skill-input skill-step-input';
      input.value = stepText;
      input.placeholder = t('stepPlaceholder');
      input.setAttribute('aria-label', `${t('stepsLabel')} ${idx + 1}`);
      input.addEventListener('input', () => {
        state.steps[idx] = input.value;
        state.stepsEdited = true;
        renderPreview();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-icon skill-step-del';
      delBtn.textContent = '×';
      delBtn.title = t('removeStep');
      delBtn.setAttribute('aria-label', t('removeStep'));
      delBtn.disabled = state.steps.length <= 1;
      delBtn.addEventListener('click', () => {
        if (state.steps.length <= 1) return;
        state.steps.splice(idx, 1);
        state.stepsEdited = true;
        renderSteps();
        renderPreview();
      });

      row.appendChild(num);
      row.appendChild(input);
      row.appendChild(delBtn);
      container.appendChild(row);
    });
  }

  function buildSkillMarkdown() {
    const rawName = state.skillName.trim();
    const slug = sanitizeSlug(rawName || state.projectName || 'khatwa-skill');
    const heading = rawName || slug;
    const desc = state.skillDesc.trim() || t('defaultDesc');
    const activeSteps = state.steps.map(s => s.trim()).filter(Boolean);
    const selectedFiles = state.files.filter(f => f.included);

    const lines = [
      '---',
      `name: ${slug}`,
      `description: ${yamlQuote(desc)}`,
      '---',
      '',
      `# ${heading}`,
      '',
      desc,
      '',
      '## Workflow Steps',
      ''
    ];

    if (activeSteps.length) {
      activeSteps.forEach((step, idx) => {
        lines.push(`${idx + 1}. ${step}`);
      });
    } else {
      lines.push('1. Review the project structure and notes below before editing.');
    }

    lines.push('', '## Project Files & Notes', '');
    if (selectedFiles.length) {
      selectedFiles.forEach(file => {
        const note = (file.note || '').replace(/\r?\n+/g, ' ').trim();
        lines.push(note ? `- \`${file.relPath}\`: ${note}` : `- \`${file.relPath}\``);
      });
    } else {
      lines.push('- (No project files selected yet)');
    }

    lines.push(
      '',
      '## Safety & Scope',
      '',
      '- Generated locally with Khatwa (خُطوة): includes only selected relative paths and user-reviewed notes, without raw source code or secrets.',
      ''
    );

    return lines.join('\n');
  }

  function renderStats() {
    const statsEl = $('skillImportStats');
    if (!statsEl) return;
    if (!state.files.length && !state.skipped.length) {
      statsEl.textContent = '';
      return;
    }
    const sel = state.files.filter(f => f.included).length;
    statsEl.textContent = t('stats')(state.files.length, sel, state.skipped.length);
  }

  function renderPreview() {
    const slugHint = $('skillSlugHint');
    const slug = sanitizeSlug(state.skillName.trim() || state.projectName || 'khatwa-skill');
    if (slugHint) {
      slugHint.textContent = `${t('slugHintPrefix')}${slug}`;
    }
    const pre = $('skillMarkdownPreview');
    if (pre) {
      pre.textContent = buildSkillMarkdown();
    }
  }

  function renderChrome() {
    const lang = getLang();
    const expanded = $('skillToggle') && $('skillToggle').getAttribute('aria-expanded') === 'true';
    $('skillEyebrow').textContent = t('eyebrow');
    $('skillSectionTitle').textContent = t('title');
    $('skillSectionSub').textContent = t('sub');
    $('skillToggleLabel').textContent = expanded ? t('collapse') : t('expand');
    $('skillPrivacyNote').textContent = t('privacy');
    $('skillPickFolderLabel').textContent = t('pickFolder');
    $('skillPickFilesLabel').textContent = t('pickFiles');
    $('skillClearLabel').textContent = t('clear');
    $('skillTreeHeading').textContent = t('treeHeading');
    $('skillExpandAllBtn').textContent = t('expandAll');
    $('skillCollapseAllBtn').textContent = t('collapseAll');
    $('skillNameLabel').textContent = t('nameLabel');
    $('skillNameInput').placeholder = t('namePlaceholder');
    $('skillDescLabel').textContent = t('descLabel');
    $('skillDescInput').placeholder = t('descPlaceholder');
    $('skillStepsLabel').textContent = t('stepsLabel');
    $('skillAddStepBtn').textContent = t('addStep');
    $('skillPreviewHeading').textContent = t('previewHeading');
    $('skillPreviewSub').textContent = t('previewSub');
    $('skillCopyBtn').textContent = t('copyBtn');
    $('skillDownloadLabel').textContent = t('downloadBtn');

    // Refresh auto-suggested notes that were not edited by the user
    for (const file of state.files) {
      if (!file.userEdited) {
        file.note = suggestNote(file.relPath, lang);
      }
    }
    if (!state.stepsEdited) {
      state.steps = I18N[lang].defaultSteps.slice();
    }
  }

  function renderAll() {
    renderChrome();
    renderStats();
    renderTree();
    renderSkipped();
    renderSteps();
    renderPreview();
  }

  /* ---------- Event wiring ---------- */
  $('skillToggle').addEventListener('click', () => {
    const btn = $('skillToggle');
    const body = $('skillBody');
    const next = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(next));
    body.hidden = !next;
    $('skillToggleLabel').textContent = next ? t('collapse') : t('expand');
  });

  $('skillPickFolderBtn').addEventListener('click', () => $('skillFolderInput').click());
  $('skillPickFilesBtn').addEventListener('click', () => $('skillFilesInput').click());

  $('skillFolderInput').addEventListener('change', e => {
    const files = e.target.files;
    importFileList(files).finally(() => { e.target.value = ''; });
  });
  $('skillFilesInput').addEventListener('change', e => {
    const files = e.target.files;
    importFileList(files).finally(() => { e.target.value = ''; });
  });

  $('skillClearBtn').addEventListener('click', () => {
    state.projectName = '';
    state.files = [];
    state.skipped = [];
    renderAll();
    showToast(t('clearedToast'));
  });

  $('skillExpandAllBtn').addEventListener('click', () => {
    $('skillTree').querySelectorAll('details.skill-folder').forEach(d => { d.open = true; });
  });
  $('skillCollapseAllBtn').addEventListener('click', () => {
    $('skillTree').querySelectorAll('details.skill-folder').forEach(d => { d.open = false; });
  });

  $('skillNameInput').addEventListener('input', e => {
    state.skillName = e.target.value;
    renderPreview();
  });
  $('skillDescInput').addEventListener('input', e => {
    state.skillDesc = e.target.value;
    renderPreview();
  });

  $('skillAddStepBtn').addEventListener('click', () => {
    state.steps.push('');
    state.stepsEdited = true;
    renderSteps();
    renderPreview();
    const inputs = $('skillStepsList').querySelectorAll('.skill-step-input');
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  $('skillCopyBtn').addEventListener('click', async () => {
    const md = buildSkillMarkdown();
    try {
      await navigator.clipboard.writeText(md);
    } catch (err) {
      const temp = document.createElement('textarea');
      temp.value = md;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      temp.remove();
    }
    showToast(t('copiedToast'));
  });

  $('skillDownloadBtn').addEventListener('click', () => {
    const md = buildSkillMarkdown();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SKILL.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(t('downloadedToast'));
  });

  document.addEventListener('khatwa:ui-change', () => {
    renderAll();
  });

  renderAll();
})();
