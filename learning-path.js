/* خُطوة — المسار التعليمي التفاعلي (5 وحدات · 20 درساً) والمساحة المخصّصة لنصوص Google Flow */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = document.documentElement;
  const isEn = () => root.lang === 'en';
  const tr = (ar, en) => (isEn() ? en : ar);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const LAST_KEY = 'khatwa-last-lesson';
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };

  /* ---------- هيكل الوحدات الخمس والدروس الـ 20 بالترتيب الفعلي ---------- */
  const UNITS = [
    {
      num: 1,
      id: 'foundations',
      title: ['البداية والبيانات', 'Foundations & Data'],
      sub: ['استقبال المدخلات، حفظ القيم في المتغيرات، وبناء التعابير والمقارنات.', 'Receive inputs, store values in variables, and evaluate expressions.'],
      lessons: [
        { num: 1, kind: 'code', id: 'io' },
        { num: 2, kind: 'code', id: 'data' },
        { num: 3, kind: 'code', id: 'strings' },
        { num: 4, kind: 'code', id: 'operators' }
      ]
    },
    {
      num: 2,
      id: 'control',
      title: ['القرارات والتكرار', 'Decisions & Loops'],
      sub: ['توجيه مسار البرنامج بالشروط، وتكرار التعليمات بحلقتي for وwhile.', 'Choose execution paths with conditions and repeat steps with for and while loops.'],
      lessons: [
        { num: 5, kind: 'code', id: 'if' },
        { num: 6, kind: 'code', id: 'for' },
        { num: 7, kind: 'code', id: 'while' }
      ]
    },
    {
      num: 3,
      id: 'structure',
      title: ['التنظيم والقوائم والتصحيح', 'Functions, Lists & Debugging'],
      sub: ['تجميع التعليمات في دوال، فهرسة القوائم، وعزل الأخطاء البرمجية وإصلاحها.', 'Bundle reusable functions, index lists and arrays, and isolate and fix bugs.'],
      lessons: [
        { num: 8, kind: 'code', id: 'function' },
        { num: 9, kind: 'code', id: 'list' },
        { num: 10, kind: 'code', id: 'maps' },
        { num: 11, kind: 'code', id: 'debug' }
      ]
    },
    {
      num: 4,
      id: 'ai',
      title: ['التعامل مع الذكاء الاصطناعي', 'Working with AI'],
      sub: ['صياغة الطلبات بوضوح، حفظ المهارات المتكررة، حلقة التغذية الراجعة، ودورك كحلقة وصل.', 'Write clear prompts, save reusable skills, iterate with specific feedback, and orchestrate safely.'],
      lessons: [
        { num: 12, kind: 'ai', id: 'prompt' },
        { num: 13, kind: 'ai', id: 'skill' },
        { num: 14, kind: 'ai', id: 'loop' },
        { num: 15, kind: 'ai', id: 'human' }
      ]
    },
    {"num":5,"id":"practice","title":["تطبيقات برمجية","Coding practice"],"sub":["حل مسائل صغيرة واختبر سلوك الكود.","Solve small problems and test how the code behaves."],"lessons":[{"num":16,"kind":"code","id":"validation"},{"num":17,"kind":"code","id":"linear-search"},{"num":18,"kind":"code","id":"count-matches"},{"num":19,"kind":"code","id":"decompose"},{"num":20,"kind":"code","id":"boundary-tests"}]}
  ];

  const ALL_LESSONS = [];
  UNITS.forEach(u => {
    u.lessons.forEach((item, idxInUnit) => {
      item.key = `${item.kind}:${item.id}`;
      item.unitNum = u.num;
      item.unit = u;
      item.globalIndex = ALL_LESSONS.length;
      item.wave = ['center', 'end', 'center', 'start'][idxInUnit % 4];
      ALL_LESSONS.push(item);
    });
  });

  const pad2 = n => String(n).padStart(2, '0');
  const findByKey = key => ALL_LESSONS.find(x => x.key === key) || null;
  const findLesson = (kind, id) => ALL_LESSONS.find(x => x.kind === kind && x.id === id) || null;

  function getLessonMeta(item) {
    if (item.kind === 'code') {
      const l = (typeof lessons !== 'undefined' ? lessons : []).find(x => x.id === item.id);
      if (!l) return { title: item.id, sub: '' };
      return {
        title: isEn() ? (l.titleEn || l.title) : l.title,
        sub: isEn() ? (l.subtitleEn || l.subtitle || '') : (l.subtitle || '')
      };
    }
    const aiList = (window.khatwaAiTrack && window.khatwaAiTrack.lessons) || [];
    const al = aiList.find(x => x.id === item.id);
    if (!al) return { title: item.id, sub: '' };
    return {
      title: al.title[isEn() ? 1 : 0],
      sub: al.sub[isEn() ? 1 : 0]
    };
  }

  function isLessonCompleted(item) {
    if (item.kind === 'code') {
      return !!(window.khatwaCodeProgress && window.khatwaCodeProgress.isDone(item.id));
    }
    return !!(window.khatwaAiTrack && window.khatwaAiTrack.isDone(item.id));
  }

  function getLessonQuizProgress(item) {
    if (item.kind === 'code' && window.khatwaCodeProgress) {
      return window.khatwaCodeProgress.score(item.id);
    }
    if (item.kind === 'ai') {
      return [isLessonCompleted(item) ? 1 : 0, 1];
    }
    return [0, 0];
  }

  function getActiveWorkspaceItem() {
    const aiId = window.khatwaAiTrack && window.khatwaAiTrack.getCurrent();
    if (aiId) return findLesson('ai', aiId) || ALL_LESSONS[0];
    if (typeof current !== 'undefined' && current && current.id) {
      return findLesson('code', current.id) || ALL_LESSONS[0];
    }
    return ALL_LESSONS[0];
  }

  function getPathStats() {
    const completed = ALL_LESSONS.filter(isLessonCompleted);
    const completedCount = completed.length;
    const savedKey = LS.get(LAST_KEY, '');
    const savedItem = findByKey(savedKey);
    const hasStarted = completedCount > 0 || !!savedItem;

    let target = null;
    if (completedCount < ALL_LESSONS.length) {
      if (savedItem && !isLessonCompleted(savedItem)) {
        target = savedItem;
      } else if (savedItem) {
        for (let offset = 1; offset < ALL_LESSONS.length; offset++) {
          const cand = ALL_LESSONS[(savedItem.globalIndex + offset) % ALL_LESSONS.length];
          if (!isLessonCompleted(cand)) { target = cand; break; }
        }
      }
      if (!target) {
        target = ALL_LESSONS.find(x => !isLessonCompleted(x)) || ALL_LESSONS[0];
      }
    }

    const reviewTarget = savedItem || ALL_LESSONS[0];
    return {
      completedCount,
      total: ALL_LESSONS.length,
      hasStarted,
      allDone: completedCount === ALL_LESSONS.length,
      currentItem: target,
      ctaItem: target || reviewTarget
    };
  }

  /* ---------- حالة العرض والتنقل ---------- */
  let activeView = 'home'; // 'home' | 'path' | 'lesson' | 'flow' | 'exec'
  let wsPickerOpen = false;

  function centerPillInRail(rail, pill) {
    if (!rail || !pill || rail.scrollWidth <= rail.clientWidth + 2) return;
    const rRect = rail.getBoundingClientRect();
    const pRect = pill.getBoundingClientRect();
    if (!rRect.width || !pRect.width) return;
    const delta = (pRect.left + pRect.width / 2) - (rRect.left + rRect.width / 2);
    if (Math.abs(delta) > 4) {
      rail.scrollBy({ left: delta, behavior: 'auto' });
    }
  }

  function closeWsPicker(restoreFocus) {
    wsPickerOpen = false;
    if ($('wsPickerMenu')) $('wsPickerMenu').hidden = true;
    if ($('wsPickerBtn')) {
      $('wsPickerBtn').setAttribute('aria-expanded', 'false');
      if (restoreFocus) $('wsPickerBtn').focus();
    }
  }

  function syncMobilePlayDock(activeOverride) {
    const dock = $('mobilePlayDock');
    if (!dock) return;
    const active = activeOverride || getActiveWorkspaceItem();
    const isCodeLesson = activeView === 'lesson' && active && active.kind === 'code';
    dock.hidden = !isCodeLesson;
    if (!isCodeLesson) return;

    dock.setAttribute('aria-label', tr('تحكم سريع بالحركة', 'Quick animation controls'));
    const playing = document.body.classList.contains('is-playing');
    if ($('mobPlayBtn')) {
      const lbl = playing ? tr('إيقاف', 'Pause') : tr('شغّل', 'Play');
      $('mobPlayBtn').innerHTML = `${playing ? 'Ⅱ' : '▶'} <span id="mobPlayLabel">${esc(lbl)}</span>`;
    }
    if ($('mobStepLabel')) $('mobStepLabel').textContent = tr('خطوة', 'Step');
    if ($('mobResetBtn')) {
      const rstLbl = tr('إعادة الدرس', 'Restart lesson');
      $('mobResetBtn').title = rstLbl;
      $('mobResetBtn').setAttribute('aria-label', rstLbl);
    }
    if ($('mobStepBadge') && typeof getSteps === 'function') {
      const totalSteps = Math.max(1, getSteps().length);
      const curStep = typeof stepIndex === 'number' ? Math.min(totalSteps, Math.max(1, stepIndex + 1)) : 1;
      $('mobStepBadge').textContent = `${curStep} / ${totalSteps}`;
    }
  }

  function buildHash(view) {
    if (view === 'home') return '#home';
    if (view === 'path') return '#path';
    if (view === 'lesson') {
      const item = getActiveWorkspaceItem();
      return item.kind === 'ai' ? `#lesson/ai-${item.id}` : `#lesson/${item.id}`;
    }
    if (view === 'flow') {
      const cid = (typeof current !== 'undefined' && current && current.id) ? current.id : 'io';
      return `#flow/${cid}`;
    }
    if (view === 'exec') return '#exec';
    return '#home';
  }

  function parseHash(hashStr) {
    const raw = String(hashStr || '').replace(/^#\/?/, '').trim();
    if (!raw || raw === 'home') return { view: 'home' };
    if (raw === 'path') return { view: 'path' };
    if (raw === 'exec') return { view: 'exec' };
    if (raw === 'flow' || raw.startsWith('flow/')) {
      const part = raw.split('/')[1] || '';
      const found = findLesson('code', part);
      return { view: 'flow', codeId: found ? found.id : null };
    }
    if (raw === 'lesson' || raw.startsWith('lesson/')) {
      const slug = raw.split('/')[1] || '';
      if (slug.startsWith('ai-')) {
        const aiItem = findLesson('ai', slug.slice(3));
        if (aiItem) return { view: 'lesson', item: aiItem };
      } else if (slug) {
        const codeItem = findLesson('code', slug);
        if (codeItem) return { view: 'lesson', item: codeItem };
      }
      return { view: 'lesson', item: null };
    }
    return { view: 'home' };
  }

  function activateLesson(item, opts) {
    if (!item) return;
    const options = opts || {};
    closeWsPicker(false);
    if (options.persist !== false) {
      LS.set(LAST_KEY, item.key);
    }
    if (item.kind === 'code') {
      if (typeof selectLesson === 'function') selectLesson(item.id);
    } else if (window.khatwaAiTrack) {
      window.khatwaAiTrack.enter(item.id, { scroll: false });
    }
    if (options.switchView !== false) {
      setView('lesson', { focusTarget: options.focusHeading !== false, replaceHash: options.replaceHash });
    } else {
      refreshAll();
    }
  }

  function setView(nextView, opts) {
    const options = opts || {};
    if (!['home', 'path', 'lesson', 'flow', 'exec'].includes(nextView)) nextView = 'home';
    closeWsPicker(false);
    document.body.classList.remove('is-stage-input-focused');
    if (nextView !== 'lesson' && typeof stopPlayback === 'function') {
      stopPlayback();
    }
    if (nextView === 'flow' && typeof syncLiveLessonInputs === 'function') {
      syncLiveLessonInputs();
    }
    activeView = nextView;

    if ($('homeDashboardView')) $('homeDashboardView').hidden = activeView !== 'home';
    if ($('modeBar')) $('modeBar').hidden = activeView === 'home';
    $('learningPathView').hidden = activeView !== 'path';
    $('lessonLayout').hidden = activeView !== 'lesson';
    $('flowStudioView').hidden = activeView !== 'flow';
    if ($('executionView')) $('executionView').hidden = activeView !== 'exec';

    document.querySelectorAll('#modeBar .mode-tab').forEach(btn => {
      const on = btn.dataset.view === activeView;
      btn.classList.toggle('is-active', on);
      if (on) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (options.updateHash !== false) {
      const nextHash = buildHash(activeView);
      if (location.hash !== nextHash) {
        try {
          if (options.replaceHash) history.replaceState(null, '', nextHash);
          else history.pushState(null, '', nextHash);
        } catch (e) {
          location.hash = nextHash;
        }
      }
    }

    refreshAll();

    if (activeView === 'path') {
      requestAnimationFrame(drawAllConnectors);
    } else if (activeView === 'exec') {
      document.dispatchEvent(new CustomEvent('khatwa:exec-open'));
    }

    if (options.scroll !== false) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    if (options.focusTarget) {
      requestAnimationFrame(() => {
        let targetEl = null;
        if (activeView === 'home') targetEl = $('dashHeading');
        else if (activeView === 'path') targetEl = $('pathHeroTitle');
        else if (activeView === 'lesson') {
          const item = getActiveWorkspaceItem();
          targetEl = item.kind === 'ai' ? $('aiTitle') : $('lessonTitle');
        } else if (activeView === 'flow') targetEl = $('flowStudioTitle');
        else if (activeView === 'exec') {
          targetEl = $('execTitle');
        }
        if (targetEl && typeof targetEl.focus === 'function') {
          targetEl.focus({ preventScroll: true });
        }
      });
    }
  }

  /* ---------- رسم المسار التعليمي والوحدات ---------- */
  function getNavLessonTarget(stats) {
    const activeItem = getActiveWorkspaceItem();
    if (activeView === 'path' && isLessonCompleted(activeItem) && stats.currentItem) {
      return stats.currentItem;
    }
    return activeItem;
  }

  function renderModeBar(stats) {
    const lessonTabItem = getNavLessonTarget(stats);
    $('modeBar').setAttribute('aria-label', tr('أقسام المختبر', 'Lab sections'));
    if ($('navHomeLabel')) $('navHomeLabel').textContent = tr('الرئيسية', 'Home');
    $('navPathLabel').textContent = tr('المسار التعليمي', 'Learning path');
    $('navPathCount').textContent = `${stats.completedCount} / ${stats.total}`;
    $('navLessonLabel').textContent = tr('الدرس الحالي', 'Lesson lab');
    $('navLessonBadge').textContent = pad2(lessonTabItem.num);
    $('navFlowLabel').textContent = tr('مشاهد Flow', 'Flow prompts');
    if ($('navExecLabel')) $('navExecLabel').textContent = tr('مسار التنفيذ', 'Execution view');
    requestAnimationFrame(() => {
      const bar = $('modeBar');
      if (bar && !bar.hidden) centerPillInRail(bar, bar.querySelector('.mode-tab.is-active'));
    });
  }

  function renderHomeDashboard(stats) {
    if (!$('homeDashboardView')) return;
    const ctaItem = stats.ctaItem;
    const ctaMeta = getLessonMeta(ctaItem);
    const ctaNum = pad2(ctaItem.num);
    const activeItem = getNavLessonTarget(stats);
    const activeMeta = getLessonMeta(activeItem);
    const activeNum = pad2(activeItem.num);
    const pct = Math.round((stats.completedCount / stats.total) * 100);
    const dirArrow = isEn() ? '→' : '←';

    if ($('dashHeading')) {
      $('dashHeading').textContent = tr('ابدأ رحلتك في أساسيات البرمجة', 'Learn programming basics step by step');
    }
    if ($('dashSubheading')) {
      $('dashSubheading').textContent = tr(
        'اختر مساحة العمل المناسبة لك — كل شيء يعمل محلياً داخل متصفحك بوضوح وهدوء.',
        'Pick where you want to start — everything runs locally in your browser.'
      );
    }
    if ($('dashSummaryText')) {
      $('dashSummaryText').textContent = tr('20 درساً · 5 وحدات · محلي 100%', '20 lessons · 5 units · 100% local');
    }
    if ($('dashGrid')) {
      $('dashGrid').setAttribute('aria-label', tr('أقسام مختبر خُطوة', 'Khatwa lab sections'));
    }

    /* Card 1: Learning Path */
    if ($('dashPathBadge')) $('dashPathBadge').textContent = tr('5 وحدات · 20 درساً', '5 units · 20 lessons');
    if ($('dashPathCount')) $('dashPathCount').textContent = `${stats.completedCount} / ${stats.total}`;
    if ($('dashPathTitle')) $('dashPathTitle').textContent = tr('المسار التعليمي', 'Learning Path');
    if ($('dashPathDesc')) {
      $('dashPathDesc').textContent = tr(
        'تدرّج منظّم من الإدخال والإخراج حتى القوائم، التصحيح، والتعامل مع الذكاء الاصطناعي.',
        'A guided path from input/output through loops, functions, lists, debugging, and working with AI.'
      );
    }
    if ($('dashNextLessonPreview')) {
      $('dashNextLessonPreview').textContent = stats.allDone
        ? tr(`أكملت المسار · مراجعة ${ctaNum}: ${ctaMeta.title}`, `Path complete · Review ${ctaNum}: ${ctaMeta.title}`)
        : tr(`الدرس التالي: ${ctaNum} — ${ctaMeta.title}`, `Next up: ${ctaNum} — ${ctaMeta.title}`);
    }
    if ($('dashPathPct')) $('dashPathPct').textContent = `${pct}%`;
    if ($('dashProgressBar')) $('dashProgressBar').style.width = `${(stats.completedCount / stats.total) * 100}%`;
    if ($('dashContinueLabel')) {
      $('dashContinueLabel').textContent = stats.allDone
        ? tr(`مراجعة الدرس ${ctaNum}`, `Review Lesson ${ctaNum}`)
        : stats.hasStarted
          ? tr(`واصل التعلّم (${ctaNum})`, `Continue Learning (${ctaNum})`)
          : tr(`ابدأ التعلّم (${ctaNum})`, `Start Learning (${ctaNum})`);
    }
    if ($('dashOpenPathLabel')) {
      $('dashOpenPathLabel').textContent = tr('استعرض الـ 20 درساً', 'Browse all 20 lessons');
    }
    document.querySelectorAll('#homeDashboardView .dash-cta-arrow, #homeDashboardView .dash-go-arrow').forEach(el => {
      el.textContent = dirArrow;
    });

    /* Card 2: Current Lesson */
    if ($('dashLessonNumBadge')) $('dashLessonNumBadge').textContent = `${activeNum} / ${pad2(stats.total)}`;
    if ($('dashLessonTitle')) $('dashLessonTitle').textContent = tr('الدرس الحالي', 'Current Lesson');
    if ($('dashLessonName')) $('dashLessonName').textContent = activeMeta.title;
    if ($('dashLessonDesc')) {
      $('dashLessonDesc').textContent = tr(
        'شاهد تنفيذ الكود بالمشهد المتحرك مع 4 لغات وتمارين تفاعلية.',
        'Watch animated code execution across 4 languages with interactive exercises.'
      );
    }
    if ($('dashLessonUnit')) {
      $('dashLessonUnit').textContent = tr(
        `الوحدة ${activeItem.unitNum}: ${activeItem.unit.title[0]}`,
        `Unit ${activeItem.unitNum}: ${activeItem.unit.title[1]}`
      );
    }
    if ($('dashLessonAction')) $('dashLessonAction').textContent = tr('افتح الدرس', 'Open lesson');

    /* Card 3: Code Simulator */
    if ($('dashTraceTitle')) $('dashTraceTitle').textContent = tr('محاكي الكود', 'Code Simulator');
    if ($('dashTraceDesc')) {
      $('dashTraceDesc').textContent = tr(
        'تتبّع المتغيرات والمصفوفات وناتج الطباعة خطوةً بخطوة داخل بيئة محلية معزولة.',
        'Step through variables, arrays, and output line by line in a local isolated sandbox.'
      );
    }
    if ($('dashTraceMeta')) {
      $('dashTraceMeta').textContent = tr('تنفيذ محلي + معاينة C++', 'Local trace + C++ preview');
    }
    if ($('dashTraceAction')) $('dashTraceAction').textContent = tr('شغّل المحاكي', 'Open simulator');

    /* Card 4: Execution Path / Flowchart */
    if ($('dashExecTitle')) $('dashExecTitle').textContent = tr('مسار التنفيذ والمخطط', 'Execution Path & Flowchart');
    if ($('dashExecDesc')) {
      $('dashExecDesc').textContent = tr(
        'حوّل الكود إلى مخطط انسيابي تفاعلي واربط كل عقدة بسطرها دون تنفيذ خارجي.',
        'Turn code into an interactive flowchart and link every node to its source line locally.'
      );
    }
    if ($('dashExecMeta')) $('dashExecMeta').textContent = tr('تحليل ساكن محلي', '100% local static analysis');
    if ($('dashExecAction')) $('dashExecAction').textContent = tr('افتح المخطط', 'Open flowchart');

    /* Card 5: Flow Scenes */
    if ($('dashFlowTitle')) $('dashFlowTitle').textContent = tr('مشاهد Flow', 'Flow Scenes');
    if ($('dashFlowDesc')) {
      $('dashFlowDesc').textContent = tr(
        'ابنِ وانسخ أوصاف مشاهد Google Flow تلقائياً من قيم الدرس الحالية بلا API.',
        'Build and copy Google Flow scene prompts locally from live lesson inputs, no API.'
      );
    }
    if ($('dashFlowMeta')) $('dashFlowMeta').textContent = tr('11 مشهداً مرئياً', '11 visual scenes');
    if ($('dashFlowAction')) $('dashFlowAction').textContent = tr('افتح المشاهد', 'Open Flow scenes');
  }

  function renderPathHero(stats) {
    const ctaItem = stats.ctaItem;
    const meta = getLessonMeta(ctaItem);
    const unitTitle = ctaItem.unit.title[isEn() ? 1 : 0];
    const numStr = pad2(ctaItem.num);

    if (stats.allDone) {
      $('pathHeroEyebrow').textContent = tr('أحسنت! أكملت جميع وحدات المسار', 'Well done! All units completed');
      $('pathHeroTitle').textContent = tr(`مراجعة الدرس ${numStr}: ${meta.title}`, `Review Lesson ${numStr}: ${meta.title}`);
      $('pathHeroSub').textContent = tr('أنهيت المسار المكوّن من 20 درساً. يمكنك مراجعة أي درس أو تجربة قيم جديدة في المختبر في أي وقت.', 'You completed all 20 lessons. Revisit any lesson node below or experiment with new values anytime.');
      $('pathContinueLabel').textContent = tr(`مراجعة الدرس ${numStr}`, `Review Lesson ${numStr}`);
    } else if (!stats.hasStarted) {
      $('pathHeroEyebrow').textContent = tr(`ابدأ من هنا · الوحدة ${ctaItem.unitNum}: ${unitTitle}`, `Start here · Unit ${ctaItem.unitNum}: ${unitTitle}`);
      $('pathHeroTitle').textContent = tr(`الدرس ${numStr}: ${meta.title}`, `Lesson ${numStr}: ${meta.title}`);
      $('pathHeroSub').textContent = tr('جرّب كيف يقرأ البرنامج اسمك ويرد عليك.', 'See how a program reads your name and replies.');
      $('pathContinueLabel').textContent = tr(`ابدأ الدرس ${numStr}`, `Start Lesson ${numStr}`);
    } else {
      $('pathHeroEyebrow').textContent = tr(`واصل التعلّم · الوحدة ${ctaItem.unitNum}: ${unitTitle}`, `Continue learning · Unit ${ctaItem.unitNum}: ${unitTitle}`);
      $('pathHeroTitle').textContent = tr(`الدرس ${numStr}: ${meta.title}`, `Lesson ${numStr}: ${meta.title}`);
      $('pathHeroSub').textContent = meta.sub || ctaItem.unit.sub[isEn() ? 1 : 0];
      $('pathContinueLabel').textContent = tr(`متابعة الدرس ${numStr}`, `Continue Lesson ${numStr}`);
    }

    const arrowEl = document.querySelector('#pathContinueBtn .path-cta-arrow');
    if (arrowEl) arrowEl.textContent = isEn() ? '→' : '←';

    $('pathProgressLabel').textContent = tr('تقدّم المسار', 'Path progress');
    $('pathProgressStats').textContent = `${stats.completedCount} / ${stats.total}`;
    $('pathProgressBar').style.width = `${(stats.completedCount / stats.total) * 100}%`;

    $('pathLegend').setAttribute('aria-label', tr('حالات الدروس', 'Lesson states'));
    $('legendDone').textContent = tr('مكتمل', 'Completed');
    $('legendCurrent').textContent = tr('الحالي', 'Current');
    $('legendUpcoming').textContent = tr('قادم (مفتوح)', 'Upcoming (unlocked)');
  }

  let selectedPathUnit = null;

  function renderPathUnits(stats) {
    const container = $('pathUnits');
    if (!container) return;

    const currentUnit = UNITS.find(unit => unit.lessons.some(item => item.key === stats.currentItem?.key)) || UNITS[0];
    const openUnit = selectedPathUnit ?? currentUnit.num;
    const jumpNav = $('pathUnitJump');
    if (jumpNav) {
      jumpNav.setAttribute('aria-label', tr('الانتقال السريع بين الوحدات', 'Quick jump to units'));
      jumpNav.innerHTML = UNITS.map(unit => {
        const uDone = unit.lessons.filter(isLessonCompleted).length;
        const uTotal = unit.lessons.length;
        const doneCls = uDone === uTotal ? ' is-done' : '';
        const shortTag = tr(`الوحدة ${unit.num}`, `Unit ${unit.num}`);
        const label = `${shortTag}: ${unit.title[isEn() ? 1 : 0]}`;
        return `<button type="button" class="unit-jump-pill${doneCls}" data-jump-unit="${unit.num}" aria-label="${esc(label)}" aria-expanded="${unit.num === openUnit}" aria-controls="pathUnit${unit.num}">
          <span class="unit-jump-orb" dir="ltr" aria-hidden="true">${uDone === uTotal ? '✓' : unit.num}</span>
          <span>${esc(shortTag)}</span>
        </button>`;
      }).join('');
    }

    const currentKey = stats.currentItem ? stats.currentItem.key : '';

    container.innerHTML = UNITS.map(unit => {
      const unitDone = unit.lessons.filter(isLessonCompleted).length;
      const unitTotal = unit.lessons.length;
      const unitComplete = unitDone === unitTotal;
      const unitTitle = unit.title[isEn() ? 1 : 0];

      const unitBadge = tr(`الوحدة ${unit.num}`, `Unit ${unit.num}`);

      const nodesHtml = unit.lessons.map(item => {
        const done = isLessonCompleted(item);
        const isCurrent = !done && item.key === currentKey;
        const stateKey = done ? 'completed' : isCurrent ? 'current' : 'upcoming';
        const stateText = done
          ? tr('مكتمل', 'Completed')
          : isCurrent
            ? tr('الحالي', 'Current')
            : tr('قادم', 'Upcoming');
        const meta = getLessonMeta(item);
        const numStr = pad2(item.num);
        const [qDone, qTotal] = getLessonQuizProgress(item);
        const partialNote = (!done && qDone > 0 && qTotal > 1) ? ` (${qDone}/${qTotal})` : '';
        const kindTag = item.kind === 'ai' ? 'AI' : tr('مختبر كود', 'Code lab');
        const ariaLabel = tr(
          `الدرس ${numStr}: ${meta.title} — ${unitBadge} — ${stateText}${partialNote}`,
          `Lesson ${numStr}: ${meta.title} — ${unitBadge} — ${stateText}${partialNote}`
        );

        return `<li class="path-step wave-${item.wave}" data-lesson-key="${item.key}" data-state="${stateKey}">
          <button type="button" class="path-node-btn is-${stateKey}" data-open-key="${item.key}" aria-label="${esc(ariaLabel)}"${isCurrent ? ' aria-current="step"' : ''}>
            <span class="path-circle-wrap">
              <span class="path-circle">
                <span class="path-num" dir="ltr">${numStr}</span>
                ${done ? '<span class="path-check" aria-hidden="true">✓</span>' : ''}
              </span>
            </span>
            <span class="path-node-card">
              <span class="path-node-title">${esc(meta.title)}</span>
              <span class="path-node-badges">
                <span class="path-state-chip is-${stateKey}">${esc(stateText + partialNote)}</span>
                <span class="path-kind-chip">${esc(kindTag)}</span>
              </span>
            </span>
          </button>
        </li>`;
      }).join('');

      return `<section class="path-unit panel${unitComplete ? ' is-unit-done' : ''}" id="pathUnit${unit.num}" data-unit="${unit.num}" aria-labelledby="unitHead${unit.num}"${unit.num !== openUnit ? ' hidden' : ''}>
        <header class="path-unit-head">
          <div class="path-unit-copy">
            <div class="path-unit-top">
              <span class="path-unit-badge">${esc(unitBadge)}</span>
              <span class="path-unit-range" dir="ltr">${pad2(unit.lessons[0].num)} — ${pad2(unit.lessons[unit.lessons.length - 1].num)}</span>
            </div>
            <h2 id="unitHead${unit.num}">${esc(unitTitle)}</h2>

          </div>
          <div class="path-unit-progress${unitComplete ? ' is-done' : ''}" dir="ltr" aria-label="${esc(tr(`المكتمل في ${unitBadge}: ${unitDone} من ${unitTotal}`, `${unitBadge} completed: ${unitDone} of ${unitTotal}`))}">
            ${unitComplete ? '✓ ' : ''}${unitDone} / ${unitTotal}
          </div>
        </header>
        <div class="path-nodes-wrap">
          <svg class="path-connector-svg" aria-hidden="true" focusable="false"></svg>
          <ol class="path-nodes">${nodesHtml}</ol>
        </div>
      </section>`;
    }).join('');

    if (activeView === 'path') {
      requestAnimationFrame(drawAllConnectors);
    }
  }

  function drawAllConnectors() {
    if (activeView !== 'path') return;
    document.querySelectorAll('#pathUnits .path-nodes-wrap').forEach(wrap => {
      const svg = wrap.querySelector('.path-connector-svg');
      const steps = Array.from(wrap.querySelectorAll('.path-step'));
      if (!svg || steps.length < 2) {
        if (svg) svg.innerHTML = '';
        return;
      }
      const wrapRect = wrap.getBoundingClientRect();
      if (!wrapRect.width || !wrapRect.height) return;

      svg.setAttribute('viewBox', `0 0 ${Math.round(wrapRect.width)} ${Math.round(wrapRect.height)}`);
      const pts = steps.map(step => {
        const circle = step.querySelector('.path-circle');
        const r = circle.getBoundingClientRect();
        return {
          x: r.left - wrapRect.left + r.width / 2,
          y: r.top - wrapRect.top + r.height / 2,
          state: step.dataset.state
        };
      });

      const paths = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const midY = (a.y + b.y) / 2;
        const d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${a.x.toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
        let cls = 'seg-upcoming';
        if (a.state === 'completed' && (b.state === 'completed' || b.state === 'current')) cls = 'seg-completed';
        else if (a.state === 'completed' || b.state === 'current') cls = 'seg-current';
        paths.push(`<path class="path-seg ${cls}" d="${d}" fill="none" />`);
      }
      svg.innerHTML = paths.join('');
    });
  }

  /* ---------- شريط مساحة الدرس والانتقال للتالي ---------- */
  function renderWorkspaceChrome(stats) {
    const active = getActiveWorkspaceItem();
    const activeMeta = getLessonMeta(active);
    const done = isLessonCompleted(active);
    const isCurrent = !done && stats.currentItem && stats.currentItem.key === active.key;
    const prev = active.globalIndex > 0 ? ALL_LESSONS[active.globalIndex - 1] : null;
    const next = active.globalIndex < ALL_LESSONS.length - 1 ? ALL_LESSONS[active.globalIndex + 1] : null;

    const backArrow = document.querySelector('#backToPathBtn .ws-back-arrow');
    if (backArrow) backArrow.textContent = isEn() ? '←' : '→';
    $('backToPathLabel').textContent = tr('المسار التعليمي', 'Learning path');
    if ($('backToPathShortLabel')) $('backToPathShortLabel').textContent = tr('المسار', 'Path');

    $('wsUnitTag').textContent = tr(`الوحدة ${active.unitNum}`, `Unit ${active.unitNum}`);
    $('wsLessonPos').textContent = `${pad2(active.num)} / ${pad2(ALL_LESSONS.length)}`;
    if ($('wsPickerTitle')) $('wsPickerTitle').textContent = activeMeta.title;

    const pill = $('wsStatusPill');
    pill.className = 'ws-status-pill ' + (done ? 'is-completed' : isCurrent ? 'is-current' : 'is-upcoming');
    pill.textContent = done ? tr('مكتمل ✓', 'Completed ✓') : isCurrent ? tr('الحالي', 'Current') : tr('مفتوح', 'Unlocked');

    if ($('wsPickerBtn')) {
      $('wsPickerBtn').setAttribute('aria-expanded', String(wsPickerOpen));
      $('wsPickerBtn').setAttribute(
        'aria-label',
        tr(
          `تغيير الدرس الحالي (${pad2(active.num)} من ${pad2(ALL_LESSONS.length)}: ${activeMeta.title})`,
          `Switch lesson (${pad2(active.num)} of ${pad2(ALL_LESSONS.length)}: ${activeMeta.title})`
        )
      );
    }

    if ($('wsPickerMenu')) {
      $('wsPickerMenu').setAttribute('aria-label', tr('قائمة الدروس (20)', 'All 20 lessons'));
      $('wsPickerMenu').hidden = !wsPickerOpen;
      $('wsPickerMenu').innerHTML = UNITS.map(unit => {
        const uBadge = tr(`الوحدة ${unit.num}`, `Unit ${unit.num}`);
        const uTitle = unit.title[isEn() ? 1 : 0];
        const itemsHtml = unit.lessons.map(item => {
          const m = getLessonMeta(item);
          const itemDone = isLessonCompleted(item);
          const isAct = item.key === active.key;
          return `<button type="button" class="ws-picker-opt${isAct ? ' is-active' : ''}${itemDone ? ' is-done' : ''}" data-pick-lesson="${item.key}"${isAct ? ' aria-current="page"' : ''}>
            <span class="ws-opt-num" dir="ltr">${pad2(item.num)}</span>
            <span class="ws-opt-title">${esc(m.title)}</span>
            <span class="ws-opt-end">${itemDone ? '<span class="ws-opt-check" aria-hidden="true">✓</span>' : ''}${item.kind === 'ai' ? '<span class="ws-opt-tag">AI</span>' : ''}</span>
          </button>`;
        }).join('');
        return `<div class="ws-picker-group">
          <div class="ws-picker-group-head">${esc(uBadge)} · ${esc(uTitle)}</div>
          <div class="ws-picker-group-list">${itemsHtml}</div>
        </div>`;
      }).join('');
    }

    $('prevLessonLabel').textContent = tr('السابق', 'Prev');
    $('nextLessonLabel').textContent = tr('التالي', 'Next');
    if ($('prevLessonArrow')) $('prevLessonArrow').textContent = isEn() ? '←' : '→';
    if ($('nextLessonArrow')) $('nextLessonArrow').textContent = isEn() ? '→' : '←';
    $('prevLessonBtn').disabled = !prev;
    $('nextLessonBtn').disabled = !next;
    if (prev) {
      const prevTitle = `${pad2(prev.num)}: ${getLessonMeta(prev).title}`;
      $('prevLessonBtn').title = prevTitle;
      $('prevLessonBtn').setAttribute('aria-label', tr(`الدرس السابق (${prevTitle})`, `Previous lesson (${prevTitle})`));
    } else {
      $('prevLessonBtn').removeAttribute('title');
      $('prevLessonBtn').setAttribute('aria-label', tr('الدرس السابق', 'Previous lesson'));
    }
    if (next) {
      const nextTitle = `${pad2(next.num)}: ${getLessonMeta(next).title}`;
      $('nextLessonBtn').title = nextTitle;
      $('nextLessonBtn').setAttribute('aria-label', tr(`الدرس التالي (${nextTitle})`, `Next lesson (${nextTitle})`));
    } else {
      $('nextLessonBtn').removeAttribute('title');
      $('nextLessonBtn').setAttribute('aria-label', tr('الدرس التالي', 'Next lesson'));
    }

    /* شريط الخطوة التالية أسفل الدرس */
    $('lessonBottomPathBtn').textContent = tr('عرض المسار (20)', 'View path (20)');
    if (next) {
      const nextMeta = getLessonMeta(next);
      $('lessonNextEyebrow').textContent = tr('الخطوة التالية في المسار', 'Next step on the path');
      $('lessonNextTitle').textContent = tr(`الدرس ${pad2(next.num)}: ${nextMeta.title}`, `Lesson ${pad2(next.num)}: ${nextMeta.title}`);
      $('lessonContinueNextLabel').textContent = tr(`الدرس التالي (${pad2(next.num)})`, `Next lesson (${pad2(next.num)})`);
      $('lessonContinueNextBtn').dataset.targetKey = next.key;
    } else {
      $('lessonNextEyebrow').textContent = tr('نهاية المسار التعليمي', 'End of learning path');
      $('lessonNextTitle').textContent = tr('وصلت إلى الدرس الأخير (20 / 20)', 'You reached the final lesson (20 / 20)');
      $('lessonContinueNextLabel').textContent = tr('العودة إلى المسار', 'Back to learning path');
      $('lessonContinueNextBtn').dataset.targetKey = '';
    }

    syncMobilePlayDock(active);
  }

  /* ---------- المساحة المخصّصة لأوصاف مشاهد Google Flow ---------- */
  function formatLiveValuesSummary() {
    if (typeof syncLiveLessonInputs === 'function') syncLiveLessonInputs();
    const id = (typeof current !== 'undefined' && current && current.id) ? current.id : 'io';
    if (id === 'io') return `name = "${userName}"`;
    if (id === 'data') return `name = "Ali", score = 92, passed = True`;
    if (id === 'operators') {
      const s = labState.operandA + labState.operandB;
      return `${labState.operandA} + ${labState.operandB} = ${s}, ${s} > ${labState.threshold} → ${s > labState.threshold ? 'True' : 'False'}`;
    }
    if (id === 'if') return `grade = ${grade} (${grade >= 50 ? '≥ 50 → Pass' : '< 50 → Try again'})`;
    if (id === 'for') return `range: 1 .. ${labState.loopLimit} (${labState.loopLimit}x)`;
    if (id === 'while') return `count ≤ ${labState.loopLimit} (stop @ ${labState.loopLimit + 1})`;
    if (id === 'function') return `double(${labState.functionInput}) → ${labState.functionInput * 2}`;
    if (id === 'list') return `scores = [${labState.listValues.join(', ')}], index = ${labState.listIndex} → ${labState.listValues[labState.listIndex]}`;
    if (id === 'debug') return `total ${labState.fixed ? '+=' : '='} p → output ${labState.fixed ? 15 : 2} (expected 15)`;
    return '';
  }

  function renderFlowStudio() {
    const codeItems = ALL_LESSONS.filter(x => x.kind === 'code');
    const curId = (typeof current !== 'undefined' && current && current.id) ? current.id : 'io';
    const curCodeItem = findLesson('code', curId) || codeItems[0];
    const curMeta = getLessonMeta(curCodeItem);

    $('flowStudioTitle').textContent = tr('أوصاف مشاهد Google Flow', 'Google Flow Scene Prompts');
    $('flowStudioSub').textContent = tr('نسخ الوصف', 'Copy prompt');
    if ($('flowPreviewLabel')) $('flowPreviewLabel').textContent = tr('معاينة الوصف', 'Preview prompt');

    const backArrow = document.querySelector('#flowBackToLessonBtn .ws-back-arrow');
    if (backArrow) backArrow.textContent = isEn() ? '←' : '→';
    $('flowBackToLessonLabel').textContent = tr(
      `العودة إلى الدرس ${pad2(curCodeItem.num)}`,
      `Back to Lesson ${pad2(curCodeItem.num)}`
    );

    $('flowPickerLabel').textContent = tr('اختر الدرس المرئي (01 — 11):', 'Select visual lesson (01 — 11):');
    const pillsWrap = $('flowLessonPills');
    pillsWrap.setAttribute('aria-label', tr('دروس مشاهد Google Flow', 'Google Flow visual lessons'));
    pillsWrap.innerHTML = codeItems.map(item => {
      const m = getLessonMeta(item);
      const active = item.id === curCodeItem.id;
      return `<button type="button" class="flow-pill${active ? ' is-active' : ''}" data-flow-lesson="${item.id}" aria-pressed="${active}">
        <span class="flow-pill-num" dir="ltr">${pad2(item.num)}</span>
        <span>${esc(m.title)}</span>
      </button>`;
    }).join('');
    requestAnimationFrame(() => centerPillInRail(pillsWrap, pillsWrap.querySelector('.flow-pill.is-active')));

    $('flowLiveTag').textContent = tr('القيم الحالية في المشهد:', 'Current lesson inputs:');
    $('flowLiveValues').textContent = formatLiveValuesSummary();
    $('flowEditValuesBtn').textContent = tr('عدّل القيم في الدرس', 'Edit inputs in lesson');
    $('flowBtn').textContent = tr('تحديث النص', 'Refresh prompt');
    $('flowPromptCardTitle').textContent = tr(
      `نص المشهد — الدرس ${pad2(curCodeItem.num)}: ${curMeta.title}`,
      `Scene prompt — Lesson ${pad2(curCodeItem.num)}: ${curMeta.title}`
    );
    $('copyBtn').textContent = tr('نسخ نص Flow', 'Copy Flow prompt');

    if (typeof flowDescription === 'function') {
      $('promptText').textContent = flowDescription();
    }
  }

  function refreshAll() {
    const stats = getPathStats();
    renderModeBar(stats);
    renderHomeDashboard(stats);
    renderPathHero(stats);
    renderPathUnits(stats);
    renderWorkspaceChrome(stats);
    renderFlowStudio();
  }

  /* ---------- الأحداث ولوحة المفاتيح ---------- */
  $('brandLink').addEventListener('click', e => {
    e.preventDefault();
    setView('home', { focusTarget: true });
  });

  if ($('dashContinueBtn')) {
    $('dashContinueBtn').addEventListener('click', () => {
      const stats = getPathStats();
      activateLesson(stats.ctaItem, { focusHeading: true });
    });
  }

  if ($('dashOpenPathBtn')) {
    $('dashOpenPathBtn').addEventListener('click', () => {
      setView('path', { focusTarget: true });
    });
  }

  if ($('dashCardPath')) {
    $('dashCardPath').addEventListener('click', e => {
      if (e.target.closest('button')) return;
      setView('path', { focusTarget: true });
    });
  }

  if ($('dashGrid')) {
    $('dashGrid').addEventListener('click', e => {
      const card = e.target.closest('[data-dash-target]');
      if (!card) return;
      const target = card.dataset.dashTarget;
      if (target === 'lesson') {
        const item = getNavLessonTarget(getPathStats());
        activateLesson(item, { focusHeading: true });
      } else if (target === 'trace') {
        if ($('navTraceBtn')) $('navTraceBtn').click();
      } else if (target === 'exec' || target === 'flow' || target === 'path') {
        setView(target, { focusTarget: true });
      }
    });
  }

  $('modeBar').addEventListener('click', e => {
    const btn = e.target.closest('.mode-tab');
    if (!btn || !btn.dataset.view) return;
    const v = btn.dataset.view;
    if (v === 'lesson') {
      const target = getNavLessonTarget(getPathStats());
      activateLesson(target, { focusHeading: true });
      return;
    }
    setView(v, { focusTarget: true });
  });

  /* تنقّل الأسهم بين تبويبات الأقسام */
  $('modeBar').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const tabs = Array.from(document.querySelectorAll('#modeBar .mode-tab'));
    const idx = tabs.indexOf(document.activeElement);
    if (idx < 0) return;
    e.preventDefault();
    const rtl = !isEn();
    let nextIdx = idx;
    if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    else {
      const dir = (e.key === 'ArrowRight' ? 1 : -1) * (rtl ? -1 : 1);
      nextIdx = (idx + dir + tabs.length) % tabs.length;
    }
    tabs[nextIdx].focus();
    centerPillInRail($('modeBar'), tabs[nextIdx]);
  });

  /* شريط القفز السريع للوحدات الأربع في المسار */
  if ($('pathUnitJump')) {
    $('pathUnitJump').addEventListener('click', e => {
      const btn = e.target.closest('[data-jump-unit]');
      if (!btn) return;
      const num = Number(btn.dataset.jumpUnit);
      if (!UNITS.some(unit => unit.num === num)) return;
      selectedPathUnit = num;
      $('pathUnitJump').querySelectorAll('[data-jump-unit]').forEach(button => {
        button.setAttribute('aria-expanded', String(Number(button.dataset.jumpUnit) === num));
      });
      $('pathUnits').querySelectorAll('[data-unit]').forEach(section => {
        section.hidden = Number(section.dataset.unit) !== num;
      });
      requestAnimationFrame(drawAllConnectors);
      const sec = $(`pathUnit${num}`);
      const head = $(`unitHead${num}`);
      if (sec) {
        const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        sec.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
      if (head) {
        head.setAttribute('tabindex', '-1');
        head.focus({ preventScroll: true });
      }
    });
  }

  /* زر الإجراء الرئيسي الواضح (ابدأ / متابعة) */
  $('pathContinueBtn').addEventListener('click', () => {
    const stats = getPathStats();
    activateLesson(stats.ctaItem, { focusHeading: true });
  });

  /* النقر والتنقّل بلوحة المفاتيح على الدروس الدائرية الـ 20 */
  $('pathUnits').addEventListener('click', e => {
    const btn = e.target.closest('[data-open-key]');
    if (!btn) return;
    const item = findByKey(btn.dataset.openKey);
    if (item) activateLesson(item, { focusHeading: true });
  });

  $('pathUnits').addEventListener('keydown', e => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const nodes = Array.from(document.querySelectorAll('#pathUnits .path-unit:not([hidden]) .path-node-btn'));
    const idx = nodes.indexOf(document.activeElement);
    if (idx < 0) return;
    e.preventDefault();
    let nextIdx = idx;
    if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = nodes.length - 1;
    else if (e.key === 'ArrowDown') nextIdx = Math.min(nodes.length - 1, idx + 1);
    else if (e.key === 'ArrowUp') nextIdx = Math.max(0, idx - 1);
    nodes[nextIdx].focus();
    nodes[nextIdx].scrollIntoView({ block: 'nearest' });
  });

  $('backToPathBtn').addEventListener('click', () => setView('path', { focusTarget: true }));
  $('lessonBottomPathBtn').addEventListener('click', () => setView('path', { focusTarget: true }));

  /* مبدّل الدروس السريع المدمج في شريط الدرس (01 — 20) */
  if ($('wsPickerBtn') && $('wsPickerMenu')) {
    $('wsPickerBtn').addEventListener('click', () => {
      wsPickerOpen = !wsPickerOpen;
      $('wsPickerMenu').hidden = !wsPickerOpen;
      $('wsPickerBtn').setAttribute('aria-expanded', String(wsPickerOpen));
      if (wsPickerOpen) {
        requestAnimationFrame(() => {
          const activeOpt = $('wsPickerMenu').querySelector('.ws-picker-opt.is-active') || $('wsPickerMenu').querySelector('.ws-picker-opt');
          if (activeOpt) {
            activeOpt.focus();
            activeOpt.scrollIntoView({ block: 'nearest' });
          }
        });
      }
    });

    $('wsPickerMenu').addEventListener('click', e => {
      const opt = e.target.closest('[data-pick-lesson]');
      if (!opt) return;
      const item = findByKey(opt.dataset.pickLesson);
      closeWsPicker(false);
      if (item) activateLesson(item, { focusHeading: true });
    });

    $('wsPickerMenu').addEventListener('keydown', e => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      const opts = Array.from($('wsPickerMenu').querySelectorAll('.ws-picker-opt'));
      const idx = opts.indexOf(document.activeElement);
      if (idx < 0) return;
      e.preventDefault();
      let nextIdx = idx;
      if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = opts.length - 1;
      else if (e.key === 'ArrowDown') nextIdx = Math.min(opts.length - 1, idx + 1);
      else if (e.key === 'ArrowUp') nextIdx = Math.max(0, idx - 1);
      opts[nextIdx].focus();
      opts[nextIdx].scrollIntoView({ block: 'nearest' });
    });

    document.addEventListener('click', e => {
      if (!wsPickerOpen) return;
      if (!$('workspaceBar').contains(e.target)) closeWsPicker(false);
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && wsPickerOpen) {
        e.preventDefault();
        closeWsPicker(true);
      }
    });
  }

  /* شريط التحكم السفلي المدمج بالحركة على الجوال */
  if ($('mobilePlayDock')) {
    $('mobPlayBtn').addEventListener('click', () => { if ($('playBtn')) $('playBtn').click(); syncMobilePlayDock(); });
    $('mobStepBtn').addEventListener('click', () => { if ($('stepBtn')) $('stepBtn').click(); syncMobilePlayDock(); });
    $('mobResetBtn').addEventListener('click', () => { if ($('resetBtn')) $('resetBtn').click(); syncMobilePlayDock(); });
    ['playBtn', 'stepCounter'].forEach(id => {
      const el = $(id);
      if (el && typeof MutationObserver === 'function') {
        new MutationObserver(() => syncMobilePlayDock()).observe(el, { childList: true, characterData: true, subtree: true });
      }
    });
    if ($('stage')) {
      $('stage').addEventListener('focusin', e => {
        if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) {
          document.body.classList.add('is-stage-input-focused');
        }
      });
      $('stage').addEventListener('focusout', () => {
        requestAnimationFrame(() => {
          const ae = document.activeElement;
          const insideStageInput = ae && $('stage') && $('stage').contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName);
          document.body.classList.toggle('is-stage-input-focused', !!insideStageInput);
        });
      });
    }
  }

  $('prevLessonBtn').addEventListener('click', () => {
    const active = getActiveWorkspaceItem();
    if (active.globalIndex > 0) activateLesson(ALL_LESSONS[active.globalIndex - 1], { focusHeading: true });
  });
  $('nextLessonBtn').addEventListener('click', () => {
    const active = getActiveWorkspaceItem();
    if (active.globalIndex < ALL_LESSONS.length - 1) activateLesson(ALL_LESSONS[active.globalIndex + 1], { focusHeading: true });
  });

  $('lessonContinueNextBtn').addEventListener('click', () => {
    const key = $('lessonContinueNextBtn').dataset.targetKey;
    if (key) {
      const nextItem = findByKey(key);
      if (nextItem) activateLesson(nextItem, { focusHeading: true });
    } else {
      setView('path', { focusTarget: true });
    }
  });

  /* فتح مساحة Google Flow من الدرس المرئي الحالي */
  $('flowBackToLessonBtn').addEventListener('click', () => {
    const curId = (typeof current !== 'undefined' && current && current.id) ? current.id : 'io';
    const item = findLesson('code', curId) || ALL_LESSONS[0];
    activateLesson(item, { focusHeading: true });
  });

  $('flowEditValuesBtn').addEventListener('click', () => {
    const curId = (typeof current !== 'undefined' && current && current.id) ? current.id : 'io';
    const item = findLesson('code', curId) || ALL_LESSONS[0];
    activateLesson(item, { focusHeading: false });
    requestAnimationFrame(() => {
      const stageInput = $('stage') && $('stage').querySelector('input, button');
      if (stageInput) {
        stageInput.scrollIntoView({ block: 'center' });
        stageInput.focus();
      }
    });
  });

  $('flowLessonPills').addEventListener('click', e => {
    const pill = e.target.closest('[data-flow-lesson]');
    if (!pill) return;
    $('flowCopyStatus').textContent = '';
    if (typeof selectLesson === 'function') selectLesson(pill.dataset.flowLesson);
    setView('flow', { focusTarget: false, scroll: false, replaceHash: true });
    const activeBtn = $('flowLessonPills').querySelector(`[data-flow-lesson="${pill.dataset.flowLesson}"]`);
    if (activeBtn) {
      activeBtn.focus();
      centerPillInRail($('flowLessonPills'), activeBtn);
    }
  });

  /* استجابات التحديث الفوري */
  document.addEventListener('khatwa:ui-change', () => {
    $('flowCopyStatus').textContent = '';
    refreshAll();
  });

  document.addEventListener('khatwa:progress-change', () => {
    refreshAll();
  });

  document.addEventListener('khatwa:inputs-change', () => {
    if ($('flowCopyStatus')) $('flowCopyStatus').textContent = '';
    if ($('flowLiveValues')) $('flowLiveValues').textContent = formatLiveValuesSummary();
    if ($('promptText') && typeof flowDescription === 'function') {
      $('promptText').textContent = flowDescription();
    }
    syncMobilePlayDock();
  });

  document.addEventListener('khatwa:flow-copied', () => {
    const st = $('flowCopyStatus');
    if (st) st.textContent = '✓ ' + tr('تم النسخ بالقيم الحالية', 'Copied with current values');
  });

  document.addEventListener('khatwa:lesson-change', () => {
    if (activeView === 'lesson') {
      const item = getActiveWorkspaceItem();
      LS.set(LAST_KEY, item.key);
    }
    refreshAll();
  });

  window.addEventListener('resize', () => requestAnimationFrame(drawAllConnectors));
  if (typeof ResizeObserver === 'function' && $('pathUnits')) {
    new ResizeObserver(() => requestAnimationFrame(drawAllConnectors)).observe($('pathUnits'));
  }

  window.addEventListener('hashchange', () => {
    if (location.hash === '#trace') return;
    const parsed = parseHash(location.hash);
    if (parsed.view === 'lesson') {
      const target = parsed.item || getPathStats().ctaItem;
      activateLesson(target, { focusHeading: false, replaceHash: true });
    } else if (parsed.view === 'flow') {
      if (parsed.codeId && typeof selectLesson === 'function') selectLesson(parsed.codeId);
      setView('flow', { updateHash: false, focusTarget: false });
    } else {
      setView(parsed.view, { updateHash: false, focusTarget: false });
    }
  });

  /* ---------- التهيئة الأولية واستعادة الحالة بعد التحديث ---------- */
  (function init() {
    const initial = parseHash(location.hash);
    const saved = findByKey(LS.get(LAST_KEY, ''));
    if (saved && saved.kind === 'code' && typeof selectLesson === 'function') {
      selectLesson(saved.id);
    } else if (saved && saved.kind === 'ai' && window.khatwaAiTrack) {
      window.khatwaAiTrack.enter(saved.id, { scroll: false });
    }
    if (initial.view === 'lesson') {
      const target = initial.item || getPathStats().ctaItem;
      activateLesson(target, { focusHeading: false, replaceHash: true });
    } else if (initial.view === 'flow') {
      if (initial.codeId && typeof selectLesson === 'function') selectLesson(initial.codeId);
      setView('flow', { focusTarget: false, replaceHash: true });
    } else if (initial.view === 'exec') {
      setView('exec', { focusTarget: false, replaceHash: true });
    } else if (initial.view === 'path') {
      setView('path', { focusTarget: false, replaceHash: true });
    } else {
      /* الصفحة الافتراضية: لوحة بطاقات خُطوة مع حفظ التقدم والدرس الحالي */
      setView('home', { updateHash: !!location.hash && location.hash !== '#trace', replaceHash: true, focusTarget: false });
    }
  })();
})();
