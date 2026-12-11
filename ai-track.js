/* خُطوة — مسار «التعامل مع الذكاء الاصطناعي»: أربعة دروس تفاعلية محلية بالكامل، بلا خادم ولا مفاتيح. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), root = document.documentElement;
  const en = () => root.lang === 'en';
  const t = a => a[en() ? 1 : 0];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LSK = 'khatwa-ai-done';
  const loadDone = () => { try { return JSON.parse(localStorage.getItem(LSK) || '{}') || {}; } catch (e) { return {}; } };
  const done = loadDone();
  const saveDone = () => { try { localStorage.setItem(LSK, JSON.stringify(done)); } catch (e) { /* private mode */ } };

  const TXT = {
    rail: ['التعامل مع الذكاء الاصطناعي', 'Working with AI'],
    eyebrow: ['التعامل مع الذكاء الاصطناعي', 'Working with AI'],
    details: ['تفاصيل إضافية', 'More detail'],
    challenge: ['تحدٍّ قصير', 'Quick challenge'],
    right: ['صحيح! ', 'Correct! '], wrong: ['إجابة غير صحيحة، حاول مرة أخرى.', 'Not quite, try again.'],
    copy: ['نسخ', 'Copy'], copied: ['تم النسخ.', 'Copied.'],
    toolDiff: ['اختلاف الأدوات', 'Tool differences']
  };

  /* ---------- الدروس ---------- */
  const LESSONS = [
    {
      id: 'prompt', title: ['الـ Prompt: اطلب بوضوح', 'Prompt: ask clearly'],
      sub: ['طلب واضح يعطيك جواباً أقرب إلى ما تريده من المرة الأولى.', 'A clear request gets you closer to what you want on the first try.'],
      concept: [
        ['الـ Prompt هو الطلب الذي تكتبه للنموذج. كلما كان محدداً كان الجواب أدق. يتكوّن الطلب الجيد من أربعة عناصر: <b>الهدف</b>، و<b>السياق</b>، و<b>القيود</b>، و<b>الشكل المتوقع للناتج</b>.', 'A prompt is the request you write to the model. The more specific it is, the better the answer. A good request has four parts: a <b>goal</b>, <b>context</b>, <b>constraints</b>, and the <b>expected output</b>.']
      ],
      detail: [
        ['<ul><li>اذكر مثالاً صغيراً للمدخل والمخرج إن أمكن.</li><li>اطلب من النموذج أن يذكر افتراضاته إذا كان ينقصه شيء.</li><li>لا تضع كلمات سر أو مفاتيح داخل الطلب.</li></ul>', '<ul><li>Add a small example input and output when you can.</li><li>Ask the model to state its assumptions if something is missing.</li><li>Never put passwords or keys inside a prompt.</li></ul>']
      ],
      quiz: {
        q: ['في هذا الطلب: «اشرح الحلقات. أنا مبتدئ. استخدم 5 أسطر كحد أقصى وبدون مصطلحات. اجعل الرد نقاطاً.» أي جزء هو <b>القيد</b>؟', 'In this prompt: “Explain loops. I\'m a beginner. Use at most 5 lines and no jargon. Reply as bullets.” which part is the <b>constraint</b>?'],
        o: [['اشرح الحلقات', 'Explain loops'], ['أنا مبتدئ', 'I\'m a beginner'], ['استخدم 5 أسطر كحد أقصى وبدون مصطلحات', 'Use at most 5 lines and no jargon'], ['اجعل الرد نقاطاً', 'Reply as bullets']],
        a: 2, fb: ['القيد يحدّ ما يفعله النموذج: عدد الأسطر وتجنّب المصطلحات. «اشرح الحلقات» هدف، و«أنا مبتدئ» سياق، و«نقاط» شكل الناتج.', 'A constraint limits what the model does: line count and no jargon. “Explain loops” is the goal, “I\'m a beginner” is context, and bullets are the output format.']
      }
    },
    {
      id: 'skill', title: ['الـ Skill: تعليمات تُعاد', 'Skill: instructions you reuse'],
      sub: ['احفظ طريقة عملك لمهمة تتكرر بدل أن تكتبها كل مرة.', 'Save how you do a recurring task instead of retyping it every time.'],
      concept: [
        ['الـ Prompt طلب لمرة واحدة. أما الـ <b>Skill</b> فهي تعليمات مكتوبة مرة واحدة لمهمة تتكرر، مثل «اكتب تقريري الأسبوعي بنفس الصيغة»، وتُعاد تلقائياً أو عند الطلب بحسب الأداة.', 'A prompt is a one-off request. A <b>skill</b> is a set of instructions written once for a task that keeps coming back, like “write my weekly report in the same format”, reused by the tool when needed.']
      ],
      toolDiff: ['<b>تنبيه:</b> الأدوات لا تتعامل مع الـ Skills بالطريقة نفسها. بعضها يقرأ ملف <code>SKILL.md</code> من مجلد، وبعضها يقبل تعليمات تلصقها يدوياً، وبعضها لا يملك مفهوم Skill أصلاً. راجع توثيق أداتك.', '<b>Note:</b> tools do not all handle skills the same way. Some read a <code>SKILL.md</code> from a folder, some take instructions you paste in, and some have no skill concept at all. Check your tool\'s docs.'],
      detail: [
        ['<p>يبدأ الملف عادة بترويسة فيها <code>name</code> و<code>description</code>. الوصف يخبر الأداة متى تستخدم المهارة. بعد ذلك تأتي خطوات قصيرة ومحددة. لا تضع فيها أسراراً.</p>', '<p>The file usually starts with a header holding <code>name</code> and <code>description</code>. The description tells the tool when to use the skill. Short, specific steps follow. Keep secrets out of it.</p>']
      ],
      quiz: {
        q: ['أي مهمة تناسب الـ Skill أكثر؟', 'Which task suits a skill best?'],
        o: [['سؤال مرة واحدة: كم يساوي 7×8؟', 'A one-time question: what is 7×8?'], ['كتابة التقرير الأسبوعي بالصيغة نفسها كل جمعة', 'Writing the weekly report in the same format every Friday'], ['ترجمة جملة واحدة', 'Translating a single sentence'], ['اختيار اسم لقطتي', 'Choosing a name for my cat']],
        a: 1, fb: ['المهمة التي تتكرر بالصيغة نفسها هي التي تستحق أن تُحفظ كتعليمات قابلة لإعادة الاستخدام.', 'A task that repeats in the same format is worth saving as reusable instructions.']
      }
    },
    {
      id: 'loop', title: ['حلقة التغذية الراجعة مع الذكاء الاصطناعي', 'The AI feedback loop'],
      sub: ['مسودة، اختبار، ملاحظة محددة، تعديل، ثم تحقق.', 'Draft, test, give specific feedback, revise, verify.'],
      concept: [
        ['العمل مع النموذج دورة: <b>مسودة ← اختبار ← ملاحظة محددة ← تعديل ← تحقق</b>. الملاحظة المحددة («اجعلها أقل من 8 كلمات») تفيد أكثر من العامة («حسّنها»)، ولا نعتمد النتيجة قبل أن نتحقق منها بأنفسنا.', 'Working with a model is a cycle: <b>draft → test → specific feedback → revise → verify</b>. Specific feedback (“under 8 words”) helps more than vague feedback (“improve it”), and we never accept a result before checking it ourselves.'],
        ['<b>الفرق عن حلقة البرمجة:</b> حلقة <code>for</code> أو <code>while</code> تعيد تنفيذ <i>التعليمات نفسها</i> تلقائياً حسب شرط أو تسلسل. أما حلقة الذكاء الاصطناعي فتتغير فيها المسودة في كل دورة بحسب ملاحظتك، وأنت من يقرر متى تتوقف.', '<b>How it differs from a programming loop:</b> a <code>for</code> or <code>while</code> loop repeats the <i>same instructions</i> automatically based on a condition or a sequence. In an AI loop the draft changes each round based on your feedback, and you decide when to stop.']
      ],
      detail: [
        ['<p>علامات التوقف: تحققت كل معاييرك، أو لم تعد التعديلات تحسّن النتيجة. إن بقيت النتيجة سيئة بعد عدة دورات، أعد صياغة الـ Prompt الأصلي بدل مواصلة الترقيع.</p>', '<p>Stop when all your criteria pass, or when edits stop improving the result. If it is still poor after several rounds, rewrite the original prompt instead of patching further.</p>']
      ],
      quiz: {
        q: ['أي ملاحظة هي الأفضل لتحسين مسودة شعار؟', 'Which feedback best improves a slogan draft?'],
        o: [['لا يعجبني', 'I don\'t like it'], ['اجعله أقل من 8 كلمات وأضف كلمة «خطوة»', 'Make it under 8 words and include the word “step”'], ['حسّنه', 'Improve it']],
        a: 1, fb: ['الملاحظة المحددة تقول ما يجب تغييره وكيف نتحقق منه: عدد الكلمات ووجود كلمة معينة.', 'Specific feedback says what to change and how to check it: word count and a required word.']
      }
    },
    {
      id: 'human', title: ['أنت حلقة الوصل', 'Human orchestration: you are the link'],
      sub: ['نموذج للأفكار، وثانٍ للتنفيذ والاختبار، وثالث للمراجعة، وأنت من ينقل ويقرر.', 'One model for ideas, a second for building and tests, a third for review, and you carry and decide.'],
      concept: [
        ['عبارة «الإنسان واجهة برمجية» (Human API) <b>مجاز</b> وليست واجهة API حقيقية ولا ربطاً تلقائياً. النماذج لا تتبادل الرسائل بينها؛ أنت من ينقل الخلاصة من أداة إلى أخرى.', '“Human API” is a <b>metaphor</b>, not a real API and not an automatic integration. Models do not talk to each other; you carry the summary from one tool to the next.'],
        ['في كل نقل أنت: <b>تختار</b> ما يُسلَّم، و<b>تحذف الأسرار</b>، و<b>تتحقق</b> من النتائج، و<b>تقرر</b> ما يُعتمد.', 'At every handoff you <b>choose</b> what gets passed on, <b>strip secrets</b>, <b>check</b> the results, and <b>decide</b> what ships.']
      ],
      detail: [
        ['<p>لا تلصق المحادثة كاملة؛ اختصرها في خمسة أجزاء: الهدف، والمدخلات، والقرارات، وما اختُبر، والمهمة التالية. هذا يوفّر الرموز ويمنع تسرّب ما لا يلزم.</p>', '<p>Do not paste the whole chat; condense it into five parts: goal, inputs, decisions, what was tested, and the next task. It saves tokens and avoids leaking what is not needed.</p>']
      ],
      quiz: {
        q: ['ماذا تعني «الإنسان واجهة برمجية» هنا؟', 'What does “human API” mean here?'],
        o: [['واجهة API حقيقية تربط النماذج', 'A real API that connects the models'], ['مجاز: أنت تنقل السياق بين الأدوات وتقرر', 'A metaphor: you carry context between tools and decide'], ['ربط تلقائي مدفوع', 'A paid automatic integration']],
        a: 1, fb: ['هو وصف لدورك: لا يوجد ربط تلقائي، وأنت من ينقل ويتحقق ويقرر.', 'It describes your role: there is no automatic link; you carry, verify and decide.']
      }
    }
  ];

  /* ---------- حالة التفاعلات ---------- */
  const S = {
    prompt: { goal: '', context: '', limits: '', output: '', worked: false },
    skill: { picks: {} },
    loop: { round: 0, draft: 0, log: [] },
    human: { stage: 0, text: null, warn: '' }
  };
  let cur = null;

  /* ---------- درس Prompt ---------- */
  const PWORK = {
    goal: ['اكتب دالة بلغة Python ترجع متوسط قائمة أعداد.', 'Write a Python function that returns the average of a list of numbers.'],
    context: ['أنا مبتدئ أتعلّم الدوال وأستخدم Python 3.', 'I\'m a beginner learning functions and I use Python 3.'],
    limits: ['أقل من 10 أسطر، بدون مكتبات، وترجع 0 إذا كانت القائمة فارغة.', 'Under 10 lines, no libraries, and return 0 for an empty list.'],
    output: ['الكود أولاً، ثم شرح من جملتين، ثم مثالان للاختبار.', 'Code first, then a two-sentence explanation, then two test examples.']
  };
  const PFIELDS = [['goal', ['الهدف', 'Goal']], ['context', ['السياق', 'Context']], ['limits', ['القيود', 'Constraints']], ['output', ['الشكل المتوقع للناتج', 'Expected output']]];
  const VAGUE = ['اكتب لي كود حاسبة', 'Write me a calculator'];
  const pok = k => S.prompt[k].trim().length >= 6;
  function promptResult() {
    const n = PFIELDS.filter(([k]) => pok(k)).length;
    const assembled = PFIELDS.filter(([k]) => pok(k)).map(([k, l]) => `${t(l)}: ${S.prompt[k].trim()}`).join('\n');
    return `<p class="ai-score" role="status">${n} / 4 ${t(['عناصر مكتملة', 'parts complete'])}</p>${n ? `<pre class="ai-pre" dir="auto">${esc(assembled)}</pre>` : ''}`;
  }
  function widgetPrompt() {
    const s = S.prompt;
    return `<div class="ai-box"><p class="ai-label">${t(['طلب غامض', 'A vague prompt'])}</p><p class="ai-vague" dir="auto">${esc(t(VAGUE))}</p>
      <p class="ai-label">${t(['حسّنه: اكتب كل عنصر بجملة قصيرة', 'Improve it: write each part in one short sentence'])}</p>
      ${PFIELDS.map(([k, l]) => `<label class="ai-field"><span>${t(l)} <b data-ck="${k}">${pok(k) ? '✓' : ''}</b></span><input type="text" data-pf="${k}" value="${esc(s[k])}" maxlength="140" placeholder="${esc(t(PWORK[k]).slice(0, 18))}…" dir="auto"></label>`).join('')}
      <div id="aiPResult">${promptResult()}</div>
      <button class="btn btn-soft" type="button" id="aiWorkedBtn" aria-expanded="${s.worked}">${t(s.worked ? ['إخفاء المثال المحلول', 'Hide the worked example'] : ['اعرض المثال المحلول للمقارنة', 'Show the worked example to compare'])}</button>
      ${s.worked ? `<pre class="ai-pre ai-worked" dir="auto">${PFIELDS.map(([k, l]) => `${t(l)}: ${t(PWORK[k])}`).join('\n')}</pre>` : ''}</div>`;
  }
  function bindPrompt(el) {
    /* لا نعيد رسم الحقول أثناء الكتابة حتى لا ينقطع الإدخال (خصوصاً بالعربية) */
    el.querySelectorAll('[data-pf]').forEach(i => i.addEventListener('input', () => {
      S.prompt[i.dataset.pf] = i.value;
      el.querySelector(`[data-ck="${i.dataset.pf}"]`).textContent = pok(i.dataset.pf) ? '✓' : '';
      $('aiPResult').innerHTML = promptResult();
    }));
    const b = $('aiWorkedBtn'); if (b) b.addEventListener('click', () => { S.prompt.worked = !S.prompt.worked; renderLesson(); $('aiWorkedBtn').focus(); });
  }

  /* ---------- درس Skill ---------- */
  const SKILLMD = `---
name: weekly-report
description: Use when I ask for my weekly status report.
---

# Weekly report

1. Ask for this week's completed tasks.
2. Group them: Done, In progress, Blocked.
3. Keep it under 120 words, in plain language.
4. End with one question for the manager.`;
  const SCEN = [
    [['اكتب لي نكتة عن القطط الآن', 'Tell me a joke about cats right now'], 'prompt'],
    [['اكتب ملخص اجتماع بالتنسيق نفسه بعد كل اجتماع', 'Write a meeting summary in the same layout after every meeting'], 'skill'],
    [['ما معنى كلمة «متغير» في البرمجة؟', 'What does the word “variable” mean in programming?'], 'prompt']
  ];
  function widgetSkill() {
    const s = S.skill;
    return `<div class="ai-box"><p class="ai-label">${t(['هل هذه الحالة Prompt أم Skill؟', 'Is each case a prompt or a skill?'])}</p>
      ${SCEN.map(([txt, ans], i) => { const p = s.picks[i]; return `<div class="ai-scn" data-i="${i}"><p dir="auto">${esc(t(txt))}</p><div class="ex-opts"><button type="button" class="btn ex-opt${p === 'prompt' ? (ans === 'prompt' ? ' ok' : ' bad') : ''}" data-i="${i}" data-v="prompt">Prompt</button><button type="button" class="btn ex-opt${p === 'skill' ? (ans === 'skill' ? ' ok' : ' bad') : ''}" data-i="${i}" data-v="skill">Skill</button></div>
        <p class="ex-fb ${p ? (p === ans ? 'ok' : 'bad') : ''}" role="status">${p ? (p === ans ? '✓ ' + t(['صحيح.', 'Correct.']) : '✗ ' + t(['فكّر في التكرار: هل ستحتاجها مراراً بالصيغة نفسها؟', 'Think about repetition: will you need it again in the same format?'])) : ''}</p></div>`; }).join('')}
      <p class="ai-label">${t(['مثال صغير على ملف SKILL.md', 'A small SKILL.md example'])}</p>
      <pre class="ai-pre ai-code">${esc(SKILLMD)}</pre>
      <div class="ai-actions"><button class="btn btn-soft" type="button" id="aiCopySkill">${t(TXT.copy)}</button></div><p class="ex-fb ok" id="aiCopyFb" role="status"></p></div>`;
  }
  function bindSkill(el) {
    el.querySelectorAll('.ai-scn .ex-opt').forEach(b => b.addEventListener('click', () => { S.skill.picks[b.dataset.i] = b.dataset.v; renderLesson(false); }));
    $('aiCopySkill').addEventListener('click', () => copyText(SKILLMD, 'aiCopyFb'));
  }

  /* ---------- درس الحلقة ---------- */
  const STAGES = [['مسودة', 'Draft'], ['اختبار', 'Test'], ['ملاحظة محددة', 'Specific feedback'], ['تعديل', 'Revise'], ['تحقق', 'Verify']];
  const DRAFTS = ['An innovative platform that revolutionizes the way people learn programming', 'A great platform to learn programming', 'Learn programming one step at a time', 'Learn programming step by step', 'An innovative platform that changes how people learn programming'];
  const FEED = [
    [[['حسّنها.', 'Make it better.'], 1], [['اجعلها أقل من 8 كلمات وأضف كلمة step.', 'Make it under 8 words and include the word step.'], 2], [['لا تعجبني.', 'I don\'t like it.'], 4]],
    [[['أضف كلمة step.', 'Add the word step.'], 3], [['أفضل.', 'Better.'], 1]]
  ];
  const wc = s => s.trim().split(/\s+/).length;
  const checks = d => [[['أقل من 8 كلمات', 'Under 8 words'], wc(DRAFTS[d]) < 8], [['تحتوي كلمة step', 'Contains “step”'], /\bstep\b/i.test(DRAFTS[d])]];
  function widgetLoop() {
    const s = S.loop, c = checks(s.draft), pass = c.every(x => x[1]);
    const stage = pass && s.round ? 4 : s.round ? 3 : 0;
    const opts = FEED[Math.min(Math.max(s.round - 1, 0), 1)] && !pass ? FEED[s.round >= 1 && s.draft !== 0 ? 1 : 0] : [];
    return `<div class="ai-box"><p class="ai-label">${t(['المهمة: شعار قصير لتطبيق تعلّم. المعايير: أقل من 8 كلمات، ويحتوي كلمة step.', 'Task: a short tagline for a learning app. Criteria: under 8 words, and it contains the word “step”.'])}</p>
      <ol class="ai-stages" aria-label="${t(['مراحل الحلقة', 'Loop stages'])}">${STAGES.map((x, i) => `<li class="${i === stage ? 'cur' : i < stage ? 'past' : ''}">${t(x)}</li>`).join('')}</ol>
      <p class="ai-label">${t(['المسودة الحالية', 'Current draft'])}${s.round ? ` · ${t(['الدورة', 'round'])} ${s.round}` : ''}</p><pre class="ai-pre" dir="ltr">${esc(DRAFTS[s.draft])}</pre>
      <ul class="ai-checks" role="status">${c.map(([l, ok]) => `<li class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'} ${t(l)}</li>`).join('')}</ul>
      ${pass ? `<p class="ex-fb ok" role="status">✓ ${t(['تحققنا من المعيارين بأنفسنا، فاعتمدنا النتيجة.', 'We checked both criteria ourselves, so we accept the result.'])}</p>` : `<p class="ai-label">${t(['اختر الملاحظة التي ستعطيها للنموذج:', 'Pick the feedback you will give the model:'])}</p><div class="ai-feed">${opts.map(([l, to], i) => `<button type="button" class="btn ex-opt" data-to="${to}">${esc(t(l))}</button>`).join('')}</div>`}
      <button class="btn btn-soft" type="button" id="aiLoopReset">${t(['ابدأ من جديد', 'Start over'])}</button>
      <div class="ai-compare"><div><b>${t(['حلقة البرمجة', 'Programming loop'])}</b><p>${t(['تكرر التعليمات نفسها تلقائياً حتى يتغير الشرط.', 'Repeats the same instructions automatically until the condition changes.'])}</p></div><div><b>${t(['حلقة الذكاء الاصطناعي', 'AI feedback loop'])}</b><p>${t(['تتغير المسودة بحسب ملاحظتك، وأنت تقرر التوقف بعد التحقق.', 'The draft changes with your feedback, and you decide to stop after verifying.'])}</p></div></div></div>`;
  }
  function bindLoop() {
    $('aiWidget').querySelectorAll('.ai-feed .ex-opt').forEach(b => b.addEventListener('click', () => { S.loop.draft = +b.dataset.to; S.loop.round++; renderLesson(false); const f = $('aiWidget').querySelector('.ai-feed .ex-opt, .ai-checks'); if (f) f.focus && f.focus(); }));
    $('aiLoopReset').addEventListener('click', () => { S.loop = { round: 0, draft: 0, log: [] }; renderLesson(false); });
  }

  /* ---------- درس الإنسان حلقة الوصل ---------- */
  const SECRET = /(api[_-]?key|token|secret|password)\s*[=:]/i;
  const HSTAGES = [
    [['من النموذج الأول (الأفكار) إلى الثاني (التنفيذ)', 'From model 1 (ideas) to model 2 (build)'], {
      goal: ['إضافة زر وضع داكن إلى تطبيق ملاحظات صغير.', 'Add a dark-mode toggle to a small notes app.'],
      inputs: ['الفكرة المختارة: زر في الشريط العلوي يحفظ التفضيل محلياً. API_KEY=demo-not-a-real-key', 'Chosen idea: a toggle in the top bar that saves the preference locally. API_KEY=demo-not-a-real-key'],
      decisions: ['نحفظ التفضيل في المتصفح فقط، بلا حساب. نترك الألوان الحالية كما هي.', 'Store the preference in the browser only, no account. Keep the current colors.'],
      tested: ['لم يُختبر شيء بعد: هذه مرحلة الأفكار.', 'Nothing tested yet: this is the ideas stage.'],
      next: ['نفّذ الزر واكتب اختبارين: يحفظ التفضيل ويستعيده.', 'Implement the toggle and write two tests: it saves and restores the preference.']
    }],
    [['من النموذج الثاني (التنفيذ) إلى الثالث (المراجعة)', 'From model 2 (build) to model 3 (review)'], {
      goal: ['مراجعة زر الوضع الداكن قبل الاعتماد.', 'Review the dark-mode toggle before shipping.'],
      inputs: ['ملفان تغيّرا: toggle.js وstyles.css. مرفق فرق الشيفرة فقط.', 'Two files changed: toggle.js and styles.css. Only the diff is attached.'],
      decisions: ['التخزين في localStorage. لا مكتبات جديدة.', 'Storage in localStorage. No new libraries.'],
      tested: ['اجتاز اختباران: الحفظ والاستعادة. لم يُختبر الجوال.', 'Two tests passed: save and restore. Mobile was not tested.'],
      next: ['راجع التباين وسلوك لوحة المفاتيح، ثم أعطني قائمة مشكلات مرتبة.', 'Review contrast and keyboard behavior, then give me a ranked list of issues.']
    }]
  ];
  const HLABELS = [['goal', ['الهدف', 'Goal']], ['inputs', ['المدخلات', 'Inputs']], ['decisions', ['القرارات', 'Decisions']], ['tested', ['ما اختُبر', 'What was tested']], ['next', ['المهمة التالية', 'Next task']]];
  const templateFor = i => HLABELS.map(([k, l]) => `${t(l)}: ${t(HSTAGES[i][1][k])}`).join('\n');
  function widgetHuman() {
    const s = S.human; if (s.text === null) s.text = templateFor(s.stage);
    return `<div class="ai-box"><p class="ai-flow" aria-hidden="true">${['فكرة', 'تنفيذ', 'مراجعة'].map((a, i) => `<span class="${i === s.stage || i === s.stage + 1 ? 'cur' : ''}">${t([a, ['Ideas', 'Build', 'Review'][i]])}</span>`).join(`<i>→ ${t(['أنت', 'you'])} →</i>`)}</p>
      <div class="ex-opts ai-stagepick" role="group" aria-label="${t(['اختر النقل', 'Choose the handoff'])}">${HSTAGES.map((h, i) => `<button type="button" class="btn ex-opt${i === s.stage ? ' ok' : ''}" data-st="${i}" aria-pressed="${i === s.stage}">${esc(t(h[0]))}</button>`).join('')}</div>
      <p class="ai-label">${t(['قالب النقل (قابل للتعديل). هذا مثال تجريبي بلا بيانات حقيقية.', 'Handoff template (editable). This is a mock example with no real data.'])}</p>
      <textarea id="aiHandoff" class="ai-text" rows="9" dir="auto" aria-describedby="aiHandoffFb">${esc(s.text)}</textarea>
      <div class="ai-actions"><button class="btn btn-play" type="button" id="aiCopyHandoff">${t(TXT.copy)}</button></div>
      <p class="ex-fb ${s.warn ? 'bad' : ''}" id="aiHandoffFb" role="status">${esc(s.warn)}</p>
      <ul class="ai-checks"><li>${t(['أنت تختار ما يُنقل.', 'You choose what is passed on.'])}</li><li>${t(['أنت تحذف الأسرار قبل النسخ.', 'You strip secrets before copying.'])}</li><li>${t(['أنت تتحقق من النتيجة وتقرر ما يُعتمد.', 'You check the result and decide what ships.'])}</li></ul></div>`;
  }
  function bindHuman() {
    $('aiWidget').querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', () => { S.human = { stage: +b.dataset.st, text: null, warn: '' }; renderLesson(false); $('aiWidget').querySelector('[data-st="' + b.dataset.st + '"]').focus(); }));
    $('aiHandoff').addEventListener('input', e => { S.human.text = e.target.value; S.human.warn = ''; $('aiHandoffFb').textContent = ''; $('aiHandoffFb').className = 'ex-fb'; });
    $('aiCopyHandoff').addEventListener('click', () => {
      const v = $('aiHandoff').value;
      if (SECRET.test(v)) { S.human.warn = t(['لم يُنسخ النص: وجدنا ما يشبه مفتاحاً أو كلمة سر. احذف السطر الحساس ثم انسخ.', 'Not copied: this looks like it contains a key or password. Remove the sensitive part, then copy.']); $('aiHandoffFb').className = 'ex-fb bad'; $('aiHandoffFb').textContent = S.human.warn; $('aiHandoff').focus(); return; }
      copyText(v, 'aiHandoffFb');
    });
  }

  /* ---------- نسخ ---------- */
  async function copyText(text, fbId) {
    try { await navigator.clipboard.writeText(text); } catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e2) { /* ignore */ } ta.remove();
    }
    const fb = $(fbId); if (fb) { fb.className = 'ex-fb ok'; fb.textContent = '✓ ' + t(TXT.copied); }
  }

  /* ---------- الرسم ---------- */
  const WIDGET = { prompt: [widgetPrompt, bindPrompt], skill: [widgetSkill, bindSkill], loop: [widgetLoop, bindLoop], human: [widgetHuman, bindHuman] };
  function quizHtml(l) {
    const q = l.quiz, ok = !!done[l.id];
    return `<div class="ex" data-q="0"><p class="ex-q">${t(q.q)}</p><div class="ex-opts">${q.o.map((o, i) => `<button type="button" class="btn ex-opt${ok && i === q.a ? ' ok' : ''}" data-i="${i}"${ok ? ' disabled' : ''}>${esc(t(o))}</button>`).join('')}</div><p class="ex-fb${ok ? ' ok' : ''}" role="status">${ok ? '✓ ' + t(q.fb) : ''}</p></div>`;
  }
  function renderLesson() {
    const l = cur, idx = LESSONS.indexOf(l);
    $('aiTitle').textContent = t(l.title);
    if ($('aiSub')) { $('aiSub').textContent = ''; $('aiSub').hidden = true; }
    $('aiEyebrow').textContent = t(TXT.eyebrow);
    $('aiProgress').textContent = `${String(idx + 1).padStart(2, '0')} / ${String(LESSONS.length).padStart(2, '0')}`;
    $('aiBar').style.width = `${(idx + 1) / LESSONS.length * 100}%`;
    const toolDiffHtml = l.toolDiff
      ? `<details class="ai-tool-diff"><summary class="disclosure-bar"><span class="ai-tool-diff-label"><svg class="ui-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg><span>${esc(t(TXT.toolDiff))}</span></span><i class="chev" aria-hidden="true">▾</i></summary><div class="ai-tool-diff-body"><p>${t(l.toolDiff)}</p></div></details>`
      : '';
    $('aiConcept').innerHTML = l.concept.map(c => `<p>${t(c)}</p>`).join('') + toolDiffHtml;
    const wasOpen = $('aiDetailBtn').getAttribute('aria-expanded') === 'true';
    $('aiDetailBtn').firstElementChild.textContent = t(TXT.details); $('aiDetail').innerHTML = l.detail.map(d => t(d)).join('');
    $('aiDetail').hidden = !wasOpen;
    const widget = $('aiWidget');
    const controls = 'button, input, select, textarea';
    const focusIndex = widget.dataset.lesson === l.id
      ? Array.from(widget.querySelectorAll(controls)).indexOf(document.activeElement) : -1;
    widget.dataset.lesson = l.id;
    widget.innerHTML = WIDGET[l.id][0](); WIDGET[l.id][1](widget);
    if (focusIndex >= 0) widget.querySelectorAll(controls)[focusIndex]?.focus({ preventScroll: true });
    $('aiQuizTitle').textContent = t(TXT.challenge); $('aiQuiz').innerHTML = quizHtml(l);
    root.classList.toggle('ai-skill-lesson', l.id === 'skill');
    $('lessonWorkspace').classList.toggle('ai-skill', l.id === 'skill');
    markNav();
  }
  function markNav() {
    document.querySelectorAll('#aiNav .lesson-link').forEach((b, i) => { b.classList.toggle('active', !!cur && LESSONS[i] === cur); b.classList.toggle('done', !!done[LESSONS[i].id]); if (cur && LESSONS[i] === cur) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (cur) document.querySelectorAll('#lessonNav .lesson-link.active').forEach(b => b.classList.remove('active'));
  }
  function renderNav() {
    $('aiNav').innerHTML = LESSONS.map((l, i) => `<button class="lesson-link" type="button" data-ai="${l.id}"><span class="lesson-number">${String(i + 1).padStart(2, '0')}</span><span>${esc(t(l.title))}</span></button>`).join('');
    $('aiRailTitle').textContent = t(TXT.rail); $('aiNav').setAttribute('aria-label', t(TXT.rail));
    markNav();
  }
  function mobileLabel() {
    if (!cur) return;
    $('mobileLessonNum').textContent = `AI ${LESSONS.indexOf(cur) + 1}/${LESSONS.length}`; $('mobileLessonTitle').textContent = t(cur.title);
  }
  function enter(id, opts) {
    const found = LESSONS.find(x => x.id === id);
    if (!found) return;
    if (typeof stopPlayback === 'function') stopPlayback();
    cur = found;
    $('lessonWorkspace').classList.add('ai-mode'); $('aiWorkspace').hidden = false;
    renderLesson(); mobileLabel();
    const rail = $('lessonRail'); if (rail && $('mobileLessonToggle')) { rail.classList.remove('is-open'); $('mobileLessonToggle').setAttribute('aria-expanded', 'false'); }
    if (!opts || opts.scroll !== false) window.scrollTo({ top: 0 });
    document.dispatchEvent(new CustomEvent('khatwa:lesson-change', { detail: { kind: 'ai', id: cur.id } }));
  }
  function leave() {
    if (!cur) return; cur = null;
    $('lessonWorkspace').classList.remove('ai-mode', 'ai-skill'); $('aiWorkspace').hidden = true; markNav();
  }

  window.khatwaAiTrack = {
    enter,
    leave,
    isDone: id => !!done[id],
    getCurrent: () => (cur ? cur.id : null),
    lessons: LESSONS
  };

  /* ---------- ربط ---------- */
  $('aiNav').addEventListener('click', e => { const b = e.target.closest('[data-ai]'); if (b) enter(b.dataset.ai); });
  $('aiDetailBtn').addEventListener('click', () => { const x = $('aiDetailBtn').getAttribute('aria-expanded') !== 'true'; $('aiDetailBtn').setAttribute('aria-expanded', String(x)); $('aiDetail').hidden = !x; });
  $('aiQuiz').addEventListener('click', e => {
    const b = e.target.closest('.ex-opt'); if (!b || b.disabled) return;
    const q = cur.quiz, fb = $('aiQuiz').querySelector('.ex-fb');
    if (+b.dataset.i === q.a) { done[cur.id] = true; saveDone(); renderLesson(); $('aiQuiz').querySelector('.ex-fb').className = 'ex-fb ok'; $('aiQuiz').querySelector('.ex-fb').textContent = '✓ ' + t(TXT.right) + t(q.fb); markNav(); document.dispatchEvent(new CustomEvent('khatwa:progress-change')); }
    else { b.classList.add('bad'); b.disabled = true; fb.className = 'ex-fb bad'; fb.textContent = '✗ ' + t(TXT.wrong); }
  });
  const baseSelect = selectLesson;
  selectLesson = function () { leave(); return baseSelect.apply(this, arguments); };
  document.addEventListener('khatwa:ui-change', () => { renderNav(); if (cur) { renderLesson(); mobileLabel(); } });
  renderNav();
})();
