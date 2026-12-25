/* خُطوة — إضافات: واجهة إنجليزية، ألوان الموقع، تمارين، وأقسام قابلة للطي. يعمل فوق app.js بدون تعديل منطق الدروس. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  };

  let ui = LS.get('khatwa-ui', 'ar') === 'en' ? 'en' : 'ar';
  let theme = LS.get('khatwa-theme', 'night');
  const THEMES = {
    paper: ['ورقي', 'Paper', '#FAF9F6'],
    ocean: ['محيط', 'Ocean', '#F2F6F9'],
    forest: ['غابة', 'Forest', '#F4F6F0'],
    plum: ['برقوق', 'Plum', '#F7F4F8'],
    night: ['ليلي', 'Night', '#13121A']
  };
  if (!Object.prototype.hasOwnProperty.call(THEMES, theme)) theme = 'night';

  /* ---------- نصوص الواجهة الثابتة ---------- */
  const T = {
    'مختبر أساسيات البرمجة': 'Programming basics lab',
    'خُطوة': 'Khatwa',
    'خ': 'K',
    '9 مفاهيم · 4 لغات': '9 concepts · 4 languages',
    '20 درساً · 5 وحدات · 4 لغات': '20 lessons · 5 units · 4 languages',
    'الإعدادات': 'Settings',
    'ألوان الموقع': 'Site theme',
    'ورقي': 'Paper',
    'محيط': 'Ocean',
    'غابة': 'Forest',
    'برقوق': 'Plum',
    'ليلي': 'Night',
    'المسار التعليمي': 'Learning path',
    'تغيير الدرس': 'Change lesson',
    'المفهوم البرمجي ثابت،': 'The programming concept stays the same,',
    'والصياغة تختلف من لغة إلى أخرى.': 'while syntax varies from one language to another.',
    'اضغط «شغّل الحركة» لتتبّع تنفيذ الكود خطوةً بخطوة، أو غيّر القيم في المشهد لتجربة حالات جديدة.': 'Press “Play animation” to trace the code step by step, or change values in the scene to test new cases.',
    'الكود': 'Code',
    'السطر المظلّل يمثّل الخطوة الحالية': 'The highlighted line is the current step',
    'مثال تعليمي': 'Teaching example',
    'شغّل الحركة': 'Play animation',
    'إيقاف': 'Pause',
    'خطوة تالية': 'Next step',
    'شرح المفهوم': 'Concept explanation',
    'السرعة': 'Speed',
    'هادئة': 'Calm',
    'عادية': 'Normal',
    'سريعة': 'Fast',
    'شاهد ما يحدث': 'See what happens',
    'المشهد يتحرك مع تنفيذ الكود': 'The scene moves as the code runs',
    'جاهز': 'Ready',
    'قيد التشغيل': 'Running',
    'اكتمل المثال': 'Example finished',
    'حوّل الدرس إلى فكرة مشهد': 'Turn the lesson into a scene idea',
    'وصف مشهد جاهز يمكنك نسخه إلى Google Flow': 'A tidy scene prompt you can copy into Google Flow',
    'جهّز نص Flow': 'Prepare Flow prompt',
    'نص المشهد': 'Scene prompt',
    'مبني على خطوات الدرس والقيم الحالية': 'Built from the lesson steps and current values',
    'نسخ': 'Copy',
    'الفكرة مشتركة بين لغات عديدة؛ والمثال هنا يوضّحها بصياغة Python أو JavaScript أو Java أو \u2066C++\u2069.': 'The idea is shared across many languages; this example shows it in Python, JavaScript, Java or C++.',
    'تم إنشاء الموقع بواسطة المهندس محمد رشيد حميد ·': 'Site created by Eng. Mohammed Rasheed Hameed ·',
    'مختبر بصري': 'Visual lab',
    /* مشاهد */
    'جرّب اسمك': 'Try your name',
    'تطبيق': 'Apply',
    'كل اسم يرتبط بقيمة ونوع بيانات': 'Every name is tied to a value and a data type',
    'العدد الأول': 'First number',
    'الثاني': 'Second',
    'المقارنة': 'Compare with',
    'التعبير يحوّل قيمتين إلى نتيجة جديدة': 'The expression turns two values into a new result',
    'نجاح': 'Pass',
    'محاولة أخرى': 'Try again',
    'غيّر الدرجة': 'Change the grade',
    'عدد التكرارات (1–6)': 'Repetitions (1–6)',
    'كرّر إلى العدد': 'Repeat up to',
    'جرّب قيمة': 'Try a value',
    'تستقبل الدالة قيمة وتُرجع نتيجة إلى موضع الاستدعاء': 'The function takes a value and returns a result to where it was called',
    'غيّر القيم والفهرس وجرّب': 'Change the values and the index, then try',
    'القيم (4 أعداد)': 'Values (4 numbers)',
    'الفهرس': 'Index',
    'أدخل أربعة أعداد وفهرسًا من 0 إلى 3': 'Enter four numbers and an index from 0 to 3',
    'نُسخ نص المشهد — الصقه في Google Flow': 'Prompt copied — paste it into Google Flow',
    'خلفية مخصصة': 'Custom background',
    'افتراضي': 'Default',
    'اختر صورة': 'Choose image',
    'إعادة للافتراضي': 'Reset to default',
    'إعادة الخلفية الافتراضية': 'Restore default background'
  };
  const RX = [[/^الخطوة (\d+) من (\d+)$/, (m, a, b) => 'Step ' + a + ' of ' + b]];

  /* ---------- نصوص الدروس بالإنجليزي ---------- */
  const EN = {
    "validation": {"title":"Input validation","group":"Coding practice","sub":"Check the score range before accepting it.","note":"Check the score range before accepting it."},
    "linear-search": {"title":"Linear search","group":"Coding practice","sub":"Check each item in order until you find the target.","note":"Check each item in order until you find the target."},
    "count-matches": {"title":"Counting matches","group":"Coding practice","sub":"Increment the counter on every match without stopping the loop.","note":"Increment the counter on every match without stopping the loop."},
    "decompose": {"title":"Decomposing into functions","group":"Coding practice","sub":"Separate subtotal calculation from adding a delivery fee.","note":"Separate subtotal calculation from adding a delivery fee."},
    "boundary-tests": {"title":"Testing boundary cases","group":"Coding practice","sub":"Test a value below, exactly at, and above the boundary.","note":"Test a value below, exactly at, and above the boundary."},
    strings: {"title":"Strings","group":"Working with text","sub":"Pick a character, count the characters, and join two strings.","note":"Indexing starts at 0, and joining strings does not add a space automatically."},
    maps: {"title":"Dictionary / Map","group":"Organizing data by key","sub":"Read a value by key, then add a new key and value.","note":"Read by key, not by cell position. Check that the key exists before reading; don’t assume its value is zero."},
    io: { title: 'Input and Output', group: 'Talking to the program', sub: 'A program takes in some information, processes it, then shows a result.', note: 'Most programs deal with data coming in and results going out. In Python we use <b>input()</b> to receive and <b>print()</b> to output.' },
    data: { title: 'Variables and Data Types', group: 'Storing information', sub: 'Names tie data to values so the program can use them.', note: 'A variable is a name for a value kept in memory. Text, numbers and booleans are different types, but storing a value under a name exists in many languages.' },
    operators: { title: 'Operators and Expressions', group: 'Processing information', sub: 'Operators turn values into a result or a decision.', note: 'A program applies arithmetic and comparisons to values. Adding and comparing work the same way even when some symbols or syntax rules differ.' },
    if: { title: 'Decisions: if / else', group: 'Choosing an execution path', sub: 'A condition decides which road the program takes.', note: 'A condition is an expression that is true or false. The program runs the <b>if</b> branch when it holds, otherwise it moves to <b>else</b>. Change the grade and try.' },
    for: { title: 'The for Loop', group: 'Repeating instructions', sub: 'A loop walks over items, or runs a fixed number of times.', note: 'A <b>for</b> loop repeats a block of instructions for each item or value. The example starts at 1 and repeats as many times as you set below the scene (3 by default); the same idea exists in many languages in different forms.' },
    while: { title: 'The while Loop', group: 'Repeating instructions', sub: 'The loop keeps working as long as the condition is true.', note: 'A <b>while</b> loop keeps repeating while its condition is true. Some value in the condition must change, or the loop never stops.' },
    function: { title: 'Functions and Results', group: 'Organising and reusing', sub: 'A function bundles instructions under a name, takes inputs and returns a result.', note: 'A function is a reusable piece. It receives a <b>parameter</b>, runs its steps, and can <b>return</b> a value the rest of the program uses.' },
    debug: { title: 'Debugging', group: 'Fixing problems', sub: 'Compare what you expected with what happened, then isolate the cause and fix it.', note: 'A <b>bug</b> means the program does something other than what we meant. Follow five steps: state the expected output, run the code, trace the values, isolate the suspect line, then fix it and test again. The example has one bug; turn on the fix and watch the output.' },
    list: { title: 'Lists and Arrays', group: 'Grouping data', sub: 'Store several values in one collection and fetch one by its position.', note: 'A list or array stores a group of items under one name. We reach an item by its index; many languages count from zero.' }
  };
  const STEP = {
    'strings:fill': () => "Store Code in word.",
    'strings:select': () => "Index 0 selects C.",
    'strings:count': () => "The length is 4; the last index is 3.",
    'strings:join': () => "Join the strings and print CodeLab with no space.",
    'maps:fill': () => "Create a map with key Ali and value 2.",
    'maps:select': () => "Read Ali’s value and store it in ali.",
    'maps:add': () => "Add Noor with value 3 without changing Ali.",
    'maps:print': () => "Print the value stored in ali: 2.",
    'io:ask': () => 'The program asks for a name and waits for the user to type.',
    'io:receive': () => `The name ${userName} was entered, so it is stored in the variable name.`,
    'io:answer': () => 'The program builds the message and shows it in the output window.',
    'data:name': () => 'The text Ali is stored in a variable called name.',
    'data:score': () => 'The number 92 is stored as a numeric value in score.',
    'data:passed': () => 'The boolean value records pass or fail: true or false.',
    'operators:combine': () => `The values ${labState.operandA} and ${labState.operandB} enter the addition.`,
    'operators:sum': () => `The operation produces a new value: ${labState.operandA + labState.operandB}.`,
    'operators:compare': () => { const s = labState.operandA + labState.operandB; return `The comparison asks: is ${s} greater than ${labState.threshold}? The result is ${boolText(s > labState.threshold)}.`; },
    'if:grade': () => `The grade ${grade} enters the variable grade.`,
    'if:check': () => 'The program checks whether the grade is 50 or more.',
    'if:route': () => grade >= 50 ? 'The condition is true, so the if path runs and Pass appears.' : 'The condition is false, so the else path runs and Try again appears.',
    'for:begin': () => `The loop starts and prepares ${labState.loopLimit} repetition${labState.loopLimit === 1 ? '' : 's'}.`,
    'for:one': s => `Repetition ${s.i}: i equals ${s.i}.`,
    'for:end': () => `There is no repetition after ${labState.loopLimit}; the loop ends.`,
    'while:set': () => 'The counter starts at 1.',
    'while:test': s => `The condition is true: ${s.n} is less than or equal to ${labState.loopLimit}.`,
    'while:print': s => `Prints ${s.n}, then increases the counter.`,
    'while:stop': s => `At ${s.n} the condition becomes false; the loop stops.`,
    'function:call': () => `The program calls the function and sends ${labState.functionInput} as the input.`,
    'function:process': () => 'Inside the function, the number goes through the × 2 operation.',
    'function:return': () => `The function returns ${labState.functionInput * 2} to the variable answer.`,
    'list:fill': () => 'Four values are placed in a collection called scores.',
    'list:select': () => `The pointer moves to index ${labState.listIndex}, which is item number ${labState.listIndex + 1}.`,
    'list:read': () => `The program reads the selected value: ${labState.listValues[labState.listIndex]}.`
  };
  lessons.forEach(l => { const e = EN[l.id]; if (e) { l.titleEn = e.title; l.subtitleEn = e.sub; T[l.title] = e.title; T[l.group] = e.group; T[l.subtitle] = e.sub; } });

  /* ---------- مترجم النصوص ---------- */
  const seen = new WeakMap();
  function trText(s) {
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const core = m[2];
    if (!core) return s;
    let out = T[core];
    if (out === undefined) { for (const [re, fn] of RX) { const r = core.match(re); if (r) { out = fn(...r); break; } } }
    return out === undefined ? s : m[1] + out + m[3];
  }
  let sweeping = false;
  function sweep(root) {
    if (sweeping) return;
    sweeping = true;
    try {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
          const p = n.parentElement;
          if (!p || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(p.tagName) || p.closest('#codeContent,#exercises,.terminal,#promptText,#bgImageStatus,#modeBar,#homeDashboardView,.m7-logo-slot,#learningPathView,#workspaceBar,#lessonNextBar,#flowStudioView,#executionView,#tracePlayerView,#mobilePlayDock')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });
      let n;
      while ((n = w.nextNode())) {
        const cur = n.nodeValue, e = seen.get(n);
        const orig = e && cur === e.shown ? e.orig : cur;
        const target = ui === 'en' ? trText(orig) : orig;
        if (target !== cur) n.nodeValue = target;
        seen.set(n, { orig, shown: target });
      }
    } finally { sweeping = false; }
  }

  /* ---------- التمارين (فصحى مبسطة وواضحة) ---------- */
  const EX = {
    "validation": [{"ar":"إذا وصلت الدرجة 100، ما النتيجة؟","en":"If the score is 100, what is printed?","o":["OK","Invalid"],"a":0,"ea":"المقارنة تشمل الحد الأعلى 100.","ee":"The comparison includes the upper bound of 100."}],
    "linear-search": [{"ar":"إذا بحثنا عن 8، ما الناتج؟","en":"What is printed if we search for 8?","o":["0","-1","8"],"a":1,"ea":"لا يوجد تطابق، فيبقى الفهرس −1.","ee":"There is no match, so the index stays −1."}],
    "count-matches": [{"ar":"كم مرة يتكرر العدد 5؟","en":"How many times does 5 occur?","o":["0","1","2"],"a":1,"ea":"القائمة تضم العدد 5 مرة واحدة.","ee":"The list contains 5 once."}],
    "decompose": [{"ar":"إذا تغيّرت رسوم التوصيل، أي دالة تعدّل؟","en":"If the delivery fee changes, which function should you edit?","o":["subtotal","add_delivery / addDelivery"],"a":1,"ea":"حساب الرسوم مسؤولية دالة التوصيل فقط.","ee":"Only the delivery function is responsible for the fee."}],
    "boundary-tests": [{"ar":"أي قيمة تكشف الفرق بين > و >= في هذا المثال؟","en":"Which value reveals the difference between > and >= here?","o":["17","18","19"],"a":1,"ea":"فقط 18 يساوي الحد، فينجح مع >= ويفشل مع >.","ee":"Only 18 equals the boundary: >= accepts it but > does not."}],
    strings: [
      {"ar":"ما أول حرف في Code وما فهرسه؟","en":"What is the first character of Code, and what is its index?","o":{"ar":["الحرف C عند 0","الحرف C عند 1","الحرف o عند 0"],"en":["C at 0","C at 1","o at 0"]},"a":0,"ea":"الفهرسة تبدأ من صفر.","ee":"Indexing starts at zero."},
      {"ar":"ما طول Code وماذا يطبع دمجه مع Lab؟","en":"What is the length of Code, and what prints when it is joined with Lab?","o":{"ar":["الطول 3 والناتج CodeLab","الطول 4 والناتج Code Lab","الطول 4 والناتج CodeLab"],"en":["Length 3, output CodeLab","Length 4, output Code Lab","Length 4, output CodeLab"]},"a":2,"ea":"النص أربعة أحرف والدمج لا يضيف مسافة.","ee":"The string has four characters, and joining adds no space."}
    ],
    maps: [
      {"ar":"بعد إضافة Noor: 3، ما قيمة المفتاح Ali؟","en":"After adding Noor: 3, what is the value for the key Ali?","o":{"ar":["العدد 3","العدد 2","المفتاح محذوف"],"en":["The number 3","The number 2","The key was removed"]},"a":1,"ea":"أُضيف زوج جديد ولم تتغيّر قيمة Ali.","ee":"Adding a new pair did not change Ali’s value."},
      {"ar":"المفتاح Sara غير موجود. ماذا تفعل قبل قراءة قيمته؟","en":"The key Sara is missing. What should you do before reading its value?","o":{"ar":["تحقّق من وجود المفتاح","افترض أن قيمته صفر","اقرأ أول خلية بدلاً منه"],"en":["Check whether the key exists","Assume its value is zero","Read the first cell instead"]},"a":0,"ea":"ليس للمفتاح الغائب قيمة مخزّنة.","ee":"A missing key has no stored value."}
    ],
    io: [
      { ar: 'إذا كان <code>name = "Sara"</code>، ماذا يطبع <code>print("Hello, " + name)</code>؟', en: 'If <code>name = "Sara"</code>, what does <code>print("Hello, " + name)</code> print?', o: ['Hello, Sara', 'Hello, name', 'Hello,Sara', 'Sara'], a: 0, ea: 'عامل + يدمج النص مع قيمة المتغير، لا مع اسمه.', ee: 'The + joins the text with the variable\'s value, not its name.' },
      { ar: 'أي دالة في Python تستقبل نصاً من المستخدم؟', en: 'Which Python function reads text from the user?', o: ['print()', 'input()', 'len()', 'range()'], a: 1, ea: 'تنتظر الدالة input() إدخال المستخدم وتُرجع ما كتبه.', ee: 'input() waits for the user and returns what was typed.' }
    ],
    data: [
      { ar: 'ما نوع القيمة <code>92</code>؟', en: 'What is the type of <code>92</code>?', o: ['str', 'int', 'bool'], a: 1, ea: 'عدد صحيح دون علامتي اقتباس.', ee: 'A whole number with no quotes.' },
      { ar: 'ما نوع القيمة <code>"92"</code> (بين علامتي اقتباس)؟', en: 'What is the type of <code>"92"</code> (inside quotes)?', o: ['int', 'bool', 'str'], a: 2, ea: 'أي قيمة بين علامتي اقتباس تُعدّ نصاً وإن بدت رقماً.', ee: 'Anything in quotes is text, even if it looks like a number.' }
    ],
    operators: [
      { ar: 'ما نتيجة <code>7 + 5 &gt; 10</code>؟', en: 'What is the result of <code>7 + 5 &gt; 10</code>?', o: ['True', 'False', '12', 'Error'], a: 0, ea: '7 + 5 = 12 و12 أكبر من 10، فالنتيجة True.', ee: '7 + 5 = 12 and 12 is greater than 10, so the result is True.' },
      { ar: 'ما نتيجة <code>3 * 4 == 12</code>؟', en: 'What is the result of <code>3 * 4 == 12</code>?', o: ['True', 'False'], a: 0, ea: 'العامل == يتحقق من التساوي، وحاصل 3 × 4 يساوي 12 بالفعل.', ee: '== compares, and 3 × 4 really equals 12.' }
    ],
    if: [
      { ar: 'إذا كانت <code>grade = 45</code> والشرط <code>grade &gt;= 50</code>، أي فرع ينفذ؟', en: 'If <code>grade = 45</code> and the condition is <code>grade &gt;= 50</code>, which branch runs?', o: { ar: ['if', 'else', 'الفرعان معاً', 'لا شيء'], en: ['if', 'else', 'Both', 'Neither'] }, a: 1, ea: '45 أقل من 50، فالشرط غير متحقق ويُنفَّذ فرع else.', ee: '45 is below 50, so the condition is false and else runs.' },
      { ar: 'إذا كانت <code>grade = 50</code> والشرط <code>grade &gt;= 50</code>، ماذا يطبع؟', en: 'If <code>grade = 50</code> and the condition is <code>grade &gt;= 50</code>, what prints?', o: ['Pass', 'Try again'], a: 0, ea: 'علامة &gt;= تشمل التساوي، لذلك تحقق القيمة 50 الشرط.', ee: '&gt;= includes equality, so 50 passes.' }
    ],
    for: [
      { ar: 'كم مرة تنفذ <code>for i in range(1, 4)</code>؟', en: 'How many times does <code>for i in range(1, 4)</code> run?', o: ['2', '3', '4', '5'], a: 1, ea: 'تمرّ الحلقة على 1 و2 و3، ولا يشمل المدى العدد 4.', ee: 'It visits 1, 2 and 3; the 4 is not included.' },
      { ar: 'ما آخر قيمة تطبعها <code>for (let i = 1; i &lt;= 3; i++)</code>؟', en: 'What is the last value printed by <code>for (let i = 1; i &lt;= 3; i++)</code>?', o: ['2', '3', '4'], a: 1, ea: 'يشمل الشرط &lt;= القيمة 3، ثم تصبح i مساوية لـ 4 فتتوقف الحلقة.', ee: 'The &lt;= includes 3; then i becomes 4 and the loop stops.' }
    ],
    while: [
      { ar: '<code>count = 1</code> ثم while <code>count &lt;= 3</code> مع <code>count += 1</code>. كم رقماً يطبع؟', en: '<code>count = 1</code>, then while <code>count &lt;= 3</code> with <code>count += 1</code>. How many numbers print?', o: ['2', '3', '4'], a: 1, ea: 'يطبع 1 و2 و3 ثم يتوقف.', ee: 'It prints 1, 2 and 3, then stops.' },
      { ar: 'ماذا يحدث إذا حذفنا <code>count += 1</code>؟', en: 'What happens if we delete <code>count += 1</code>?', o: { ar: ['تتوقف بعد 3', 'تتكرر للأبد', 'خطأ في الكتابة'], en: ['Stops after 3', 'Repeats forever', 'Syntax error'] }, a: 1, ea: 'لا تتغير قيمة العدّاد، فيبقى الشرط صحيحاً دائماً.', ee: 'The value never changes, so the condition stays true forever.' }
    ],
    function: [
      { ar: 'الدالة <code>double(number)</code> ترجع <code>number * 2</code>. ماذا ترجع <code>double(7)</code>؟', en: 'The function <code>double(number)</code> returns <code>number * 2</code>. What does <code>double(7)</code> return?', o: ['7', '14', '27', '2'], a: 1, ea: '7 × 2 = 14.', ee: '7 × 2 = 14.' },
      { ar: 'أي كلمة في Python ترجع نتيجة من الدالة؟', en: 'Which Python keyword sends a result back from a function?', o: ['print', 'return', 'def', 'input'], a: 1, ea: 'تُنهي الكلمة return تنفيذ الدالة وتُرجع القيمة إلى موضع الاستدعاء.', ee: 'return ends the function and hands the value back to the caller.' }
    ],
    debug: [
      { ar: 'الكود يجمع الأسعار 4 و9 و2 لكنه يطبع 2 بدل 15. ما السطر الأكثر اشتباهاً؟', en: 'The code sums the prices 4, 9 and 2 but prints 2 instead of 15. Which line is the most suspicious?', o: ['<code>total = p</code>', '<code>total = 0</code>', '<code>print(total)</code>'], a: 0, ea: 'يستبدل هذا السطر total بقيمة السعر الحالي في كل دورة بدل أن يضيف إليها، لذلك تبقى آخر قيمة فقط.', ee: 'This line replaces total with the current price on every pass instead of adding to it, so only the last value survives.' }
    ],
    list: [
      { ar: '<code>scores = [4, 9, 2, 7]</code>. ماذا يعطي <code>scores[3]</code>؟', en: '<code>scores = [4, 9, 2, 7]</code>. What does <code>scores[3]</code> give?', o: ['2', '7', '9', '4'], a: 1, ea: 'يبدأ العدّ من الصفر، لذا يشير الفهرس 3 إلى العنصر الرابع: 7.', ee: 'Counting starts at 0, so index 3 is the fourth item: 7.' },
      { ar: 'ما فهرس أول عنصر في القائمة؟', en: 'What is the index of the first item in a list?', o: ['0', '1', '-1', '2'], a: 0, ea: 'أغلب اللغات تبدأ الفهرسة من الصفر.', ee: 'Most languages start indexing at zero.' }
    ]
  };
  const EXTXT = {
    title: ['تمارين الدرس', 'Lesson exercises'],
    sub: ['اختبر فهمك قبل الانتقال إلى الدرس التالي', 'Test yourself before moving on'],
    wrong: ['إجابة غير صحيحة، حاول مرة أخرى.', 'Not quite, try again.'],
    right: ['صحيح! ', 'Correct! ']
  };
  const tx = k => EXTXT[k][ui === 'en' ? 1 : 0];
  const loadDone = () => { try { return JSON.parse(LS.get('khatwa-done', '{}')) || {}; } catch (e) { return {}; } };
  const done = loadDone();
  const saveDone = () => LS.set('khatwa-done', JSON.stringify(done));
  const doneCount = id => Object.keys(done[id] || {}).length;

  function renderExercises() {
    const id = current.id, list = EX[id] || [];
    $('exTitle').textContent = tx('title');
    if ($('exSub')) $('exSub').textContent = tx('sub');
    $('exBody').innerHTML = list.map((q, qi) => {
      const opts = Array.isArray(q.o) ? q.o : q.o[ui];
      const solved = !!(done[id] && done[id][qi]);
      return `<div class="ex" data-q="${qi}"><p class="ex-q">${q[ui]}</p><div class="ex-opts">${opts.map((o, oi) => `<button type="button" class="btn ex-opt${solved && oi === q.a ? ' ok' : ''}" data-i="${oi}"${solved ? ' disabled' : ''}>${o}</button>`).join('')}</div><p class="ex-fb${solved ? ' ok' : ''}" role="status">${solved ? '✓ ' + (ui === 'en' ? q.ee : q.ea) : ''}</p></div>`;
    }).join('');
    updateScore();
  }
  function updateScore() {
    const n = (EX[current.id] || []).length;
    $('exScore').textContent = doneCount(current.id) + ' / ' + n;
    markDone();
    document.dispatchEvent(new CustomEvent('khatwa:progress-change'));
  }
  function markDone() {
    document.querySelectorAll('#lessonNav .lesson-link').forEach(b => {
      const n = (EX[b.dataset.lesson] || []).length;
      b.classList.toggle('done', n > 0 && doneCount(b.dataset.lesson) >= n);
    });
  }
  window.khatwaCodeProgress = {
    isDone(id) { const n = (EX[id] || []).length; return n > 0 && doneCount(id) >= n; },
    score(id) { return [doneCount(id), (EX[id] || []).length]; }
  };
  $('exBody').addEventListener('click', e => {
    const btn = e.target.closest('.ex-opt');
    if (!btn || btn.disabled) return;
    const box = btn.closest('.ex'), qi = +box.dataset.q, oi = +btn.dataset.i;
    const q = EX[current.id][qi], fb = box.querySelector('.ex-fb');
    if (oi === q.a) {
      btn.classList.add('ok');
      box.querySelectorAll('.ex-opt').forEach(b => { b.disabled = true; });
      fb.className = 'ex-fb ok';
      fb.innerHTML = '✓ ' + tx('right') + (ui === 'en' ? q.ee : q.ea);
      (done[current.id] = done[current.id] || {})[qi] = true;
      saveDone();
      updateScore();
    } else {
      btn.classList.add('bad');
      btn.disabled = true;
      fb.className = 'ex-fb bad';
      fb.textContent = '✗ ' + tx('wrong');
    }
  });

  /* ---------- أقسام قابلة للطي ونافذة الإعدادات المعيارية ---------- */
  function bindDisclosure(btnId, panelId) {
    const btn = $(btnId), panel = $(panelId);
    if (!btn || !panel) return;
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(next));
      panel.hidden = !next;
    });
  }
  bindDisclosure('explainToggle', 'conceptWrap');
  bindDisclosure('exercisesToggle', 'exCollapse');
  bindDisclosure('flowToggle', 'flowCollapse');

  const settingsBtn = $('settingsToggle'), settingsDialog = $('settingsPanel'), settingsClose = $('settingsCloseBtn');
  function isSettingsOpen() {
    if (!settingsDialog) return false;
    return typeof settingsDialog.open === 'boolean' ? settingsDialog.open : !settingsDialog.hidden;
  }
  function openSettingsDialog() {
    if (!settingsDialog || isSettingsOpen()) return;
    settingsDialog.hidden = false;
    if (typeof settingsDialog.showModal === 'function') {
      try { settingsDialog.showModal(); } catch (e) { settingsDialog.setAttribute('open', ''); }
    } else {
      settingsDialog.setAttribute('open', '');
    }
    if (settingsBtn) settingsBtn.setAttribute('aria-expanded', 'true');
  }
  function closeSettingsDialog(restoreFocus = true) {
    if (!settingsDialog) return;
    if (typeof settingsDialog.close === 'function' && settingsDialog.open) {
      settingsDialog.close();
    } else {
      settingsDialog.removeAttribute('open');
    }
    if (settingsBtn) {
      settingsBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus && typeof settingsBtn.focus === 'function') settingsBtn.focus();
    }
  }
  if (settingsBtn && settingsDialog) {
    settingsBtn.addEventListener('click', () => {
      if (isSettingsOpen()) closeSettingsDialog(true);
      else openSettingsDialog();
    });
    if (settingsClose) settingsClose.addEventListener('click', () => closeSettingsDialog(true));
    settingsDialog.addEventListener('click', e => {
      if (e.target === settingsDialog) closeSettingsDialog(true);
    });
    settingsDialog.addEventListener('close', () => {
      if (settingsBtn) {
        settingsBtn.setAttribute('aria-expanded', 'false');
        if (document.activeElement === document.body || settingsDialog.contains(document.activeElement)) {
          settingsBtn.focus();
        }
      }
    });
  }

  /* ---------- دليل الاستخدام (4 مهام مختصرة) ---------- */
  const guideBtn = $('guideToggle'), guideDialog = $('guidePanel'), guideClose = $('guideCloseBtn');
  function syncGuideTexts() {
    const en = ui === 'en';
    if ($('guideToggleLabel')) $('guideToggleLabel').textContent = en ? 'Quick guide' : 'دليل الاستخدام';
    if ($('guideModalTitle')) $('guideModalTitle').textContent = en ? 'Quick guide' : 'دليل الاستخدام';
    if (guideClose) guideClose.setAttribute('aria-label', en ? 'Close guide' : 'إغلاق الدليل');
    const tasks = [
      ['guideTask1Title', 'تشغيل درس', 'Run a lesson'],
      ['guideTask1Body', 'اضغط «شغّل الحركة» لتتبّع تنفيذ الكود خطوةً بخطوة، أو غيّر القيم في المشهد لتجربة حالات جديدة.', 'Press “Play animation” to trace the code step by step, or change values in the scene to test new cases.'],
      ['guideTask2Title', 'نسخ مشهد', 'Copy a scene'],
      ['guideTask2Body', 'في «مشاهد Flow»، اختر الدرس واضغط «نسخ الوصف». النص يُبنى محلياً على جهازك بلا API ويمكن فتح معاينته عند الحاجة.', 'In Flow prompts, choose a lesson and click Copy. Text is prepared locally on your device with no API; open Preview if needed.'],
      ['guideTask3Title', 'ربط عقدة بسطر', 'Link node to line'],
      ['guideTask3Body', 'في «مسار التنفيذ»، ابدأ بمثال واضغط أي خطوة في المخطط أو أي سطر في مفتّش الأسطر لتحديدهما معاً.', 'In Execution view, start with an example and click any diagram node or line in the line inspector to highlight both.'],
      ['guideTask4Title', 'تتبّع قيمة', 'Trace a value'],
      ['guideTask5Title', 'الخصوصية والأمان', 'Privacy and security'],
      ['guideTask5Body', 'كودك يُنفَّذ محلياً داخل متصفحك ولا يُرسل لأي خادم.', 'Your code runs locally in your browser and is never sent to a server.'],
      ['guideTask5Link', 'ما الذي يحمي الموقع', 'What protects the site'],
      ['guideTask4Body', 'في «محاكي الكود»، اضغط «شغّل» لتتبّع المتغيرات والمصفوفات وMap وناتج الطباعة خطوة بخطوة داخل بيئة معزولة.', 'In Code simulator, click Run to inspect variables, arrays, Maps, and console output step by step in an isolated sandbox.']
    ];
    for (const [id, ar, enTxt] of tasks) {
      const el = $(id);
      if (el) el.textContent = en ? enTxt : ar;
    }
  }
  function isGuideOpen() {
    if (!guideDialog) return false;
    return typeof guideDialog.open === 'boolean' ? guideDialog.open : !guideDialog.hidden;
  }
  function openGuideDialog() {
    if (!guideDialog || isGuideOpen()) return;
    syncGuideTexts();
    guideDialog.hidden = false;
    if (typeof guideDialog.showModal === 'function') {
      try { guideDialog.showModal(); } catch (e) { guideDialog.setAttribute('open', ''); }
    } else {
      guideDialog.setAttribute('open', '');
    }
    if (guideBtn) guideBtn.setAttribute('aria-expanded', 'true');
  }
  function closeGuideDialog(restoreFocus = true) {
    if (!guideDialog) return;
    if (typeof guideDialog.close === 'function' && guideDialog.open) {
      guideDialog.close();
    } else {
      guideDialog.removeAttribute('open');
    }
    if (guideBtn) {
      guideBtn.setAttribute('aria-expanded', 'false');
      if (restoreFocus && typeof guideBtn.focus === 'function') guideBtn.focus();
    }
  }
  if (guideBtn && guideDialog) {
    guideBtn.addEventListener('click', () => {
      if (isGuideOpen()) closeGuideDialog(true);
      else openGuideDialog();
    });
    if (guideClose) guideClose.addEventListener('click', () => closeGuideDialog(true));
    guideDialog.addEventListener('click', e => {
      if (e.target === guideDialog) closeGuideDialog(true);
    });
    guideDialog.addEventListener('close', () => {
      if (guideBtn) {
        guideBtn.setAttribute('aria-expanded', 'false');
        if (document.activeElement === document.body || guideDialog.contains(document.activeElement)) {
          guideBtn.focus();
        }
      }
    });
    document.addEventListener('khatwa:ui-change', syncGuideTexts);
    syncGuideTexts();
  }

  const rail = $('lessonRail'), mobToggle = $('mobileLessonToggle');
  function closeMobileLessons() {
    if (!rail || !mobToggle) return;
    rail.classList.remove('is-open');
    mobToggle.setAttribute('aria-expanded', 'false');
  }
  function syncMobileLesson() {
    const numEl = $('mobileLessonNum'), titleEl = $('mobileLessonTitle');
    if (!numEl || !titleEl) return;
    const idx = lessons.indexOf(current);
    numEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(lessons.length).padStart(2, '0')}`;
    titleEl.textContent = ui === 'en' && EN[current.id] ? EN[current.id].title : current.title;
  }
  if (mobToggle && rail) {
    mobToggle.addEventListener('click', () => {
      const next = !rail.classList.contains('is-open');
      rail.classList.toggle('is-open', next);
      mobToggle.setAttribute('aria-expanded', String(next));
    });
    $('lessonNav').addEventListener('click', e => {
      if (e.target.closest('.lesson-link')) closeMobileLessons();
    });
  }
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (rail && rail.classList.contains('is-open')) {
      closeMobileLessons();
      if (mobToggle) mobToggle.focus();
    } else if (isSettingsOpen() && typeof settingsDialog.showModal !== 'function') {
      closeSettingsDialog(true);
    }
  });

  /* ---------- ربط مع app.js ---------- */
  let exLesson = null;
  const baseRender = render, baseNav = renderNav;
  function after() {
    if (ui === 'en') {
      const L = EN[current.id];
      if (L) $('conceptNote').innerHTML = L.note;
      const steps = getSteps(), st = steps[Math.min(stepIndex, steps.length - 1)];
      const fn = STEP[current.id + ':' + st.scene];
      if (st.msgEn) $('stepExplanation').textContent = st.msgEn;
      else if (fn) $('stepExplanation').textContent = fn(st);
    }
    syncMobileLesson();
    sweep(document.body);
    if (exLesson !== current.id) { exLesson = current.id; renderExercises(); }
  }
  render = function () { baseRender.apply(this, arguments); after(); };
  renderNav = function () { baseNav.apply(this, arguments); syncMobileLesson(); sweep($('lessonNav')); markDone(); };

  /* توست: يترجم عند تغيّر نصه */
  ['toast', 'playBtn', 'runState'].forEach(id => new MutationObserver(() => { if (ui === 'en') sweep($(id)); }).observe($(id), { childList: true, characterData: true, subtree: true }));

  /* ---------- لغة الواجهة ---------- */
  function applyChrome() {
    const root = document.documentElement, en = ui === 'en';
    root.lang = ui; root.dir = en ? 'ltr' : 'rtl';
    $('uiToggle').textContent = en ? 'عربي' : 'EN';
    $('uiToggle').setAttribute('aria-label', en ? 'التبديل إلى العربية' : 'Switch to English');
    document.title = en ? 'Khatwa | Programming Basics Lab' : 'خُطوة | مختبر أساسيات البرمجة';
    const resetLabel = en ? 'Restart lesson' : 'إعادة الدرس';
    $('resetBtn').title = resetLabel;
    $('resetBtn').setAttribute('aria-label', resetLabel);
    $('themes').setAttribute('aria-label', en ? 'Site theme' : 'ألوان الموقع');
    if ($('settingsPanel')) $('settingsPanel').setAttribute('aria-label', en ? 'Display and speed settings' : 'إعدادات العرض والسرعة');
    if ($('settingsCloseBtn')) {
      const closeLbl = en ? 'Close settings' : 'إغلاق الإعدادات';
      $('settingsCloseBtn').title = closeLbl;
      $('settingsCloseBtn').setAttribute('aria-label', closeLbl);
    }
    if ($('brandLink')) $('brandLink').setAttribute('aria-label', en ? 'Khatwa - Home' : 'خطوة - الصفحة الرئيسية');
    if ($('lessonNav')) $('lessonNav').setAttribute('aria-label', en ? 'Programming lessons' : 'دروس البرمجة');
    if ($('langSwitchGroup')) $('langSwitchGroup').setAttribute('aria-label', en ? 'Example language' : 'لغة المثال');
    if ($('creatorLink')) $('creatorLink').setAttribute('aria-label', en ? 'Eng. Mohammed Rasheed Hameed on Instagram: @m7.ai.g' : 'حساب إنستغرام المهندس محمد رشيد حميد: @m7.ai.g');
    document.querySelectorAll('.swatch').forEach(b => { b.title = THEMES[b.dataset.pick][en ? 1 : 0]; b.setAttribute('aria-label', b.title); });
  }
  function setUI(next) {
    ui = next; LS.set('khatwa-ui', ui);
    applyChrome(); exLesson = null;
    renderNav(); render();
    updateBgStatus();
    document.dispatchEvent(new CustomEvent('khatwa:ui-change', { detail: { ui } }));
  }
  $('uiToggle').addEventListener('click', () => setUI(ui === 'en' ? 'ar' : 'en'));

  /* ---------- ألوان الموقع ---------- */
  function setTheme(t, save = true) {
    theme = Object.prototype.hasOwnProperty.call(THEMES, t) ? t : 'night';
    if (save) LS.set('khatwa-theme', theme);
    if (theme === 'paper') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = THEMES[theme][2];
    document.querySelectorAll('.swatch').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pick === theme)));
  }
  document.querySelectorAll('.swatch').forEach(b => b.addEventListener('click', () => setTheme(b.dataset.pick)));
  $('themeReset').addEventListener('click', () => document.querySelector('.swatch[data-pick="night"]').click());

  /* ---------- خلفية صورة مخصصة (محلية فقط) ---------- */
  const BG_KEY = 'khatwa-custom-bg';
  const BG_NAME_KEY = 'khatwa-custom-bg-name';
  const BG_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
  const BG_PERSIST_MAX_CHARS = 2.6 * 1024 * 1024;
  const BG_ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
  const BG_ALLOWED_EXT = /\.(png|jpe?g|webp|gif)$/i;
  let bgState = { dataUrl: '', name: '', sessionOnly: false, errorKey: '' };

  const BG_MSG = {
    hint: ['صورة محلية فقط (PNG/JPG/WebP/GIF حتى 5MB)', 'Local image only (PNG/JPG/WebP/GIF up to 5MB)'],
    badType: ['يُسمح فقط بصور PNG أو JPG أو WebP أو GIF.', 'Only PNG, JPG, WebP, or GIF raster images are allowed.'],
    tooLarge: ['حجم الصورة يتجاوز الحد المسموح (5MB).', 'Image exceeds the 5MB size limit.'],
    readErr: ['تعذّرت قراءة الصورة محليًا.', 'Could not read the image locally.'],
    applied: ['تم تطبيق الخلفية محليًا', 'Custom background applied locally'],
    reset: ['تمت إعادة الخلفية الافتراضية', 'Default background restored'],
    sessionNote: ['(لهذه الجلسة فقط)', '(this session only)']
  };
  const bgT = k => BG_MSG[k][ui === 'en' ? 1 : 0];

  function showBgToast(text) {
    const tEl = $('toast');
    if (!tEl) return;
    tEl.textContent = text;
    tEl.classList.add('show');
    clearTimeout(showBgToast._t);
    showBgToast._t = setTimeout(() => tEl.classList.remove('show'), 2400);
  }

  function updateBgStatus() {
    const statusEl = $('bgImageStatus');
    const previewEl = $('bgImagePreview');
    const resetBtn = $('bgImageReset');
    if (!statusEl || !previewEl || !resetBtn) return;
    if (bgState.errorKey) {
      statusEl.textContent = bgT(bgState.errorKey);
      statusEl.classList.add('is-error');
    } else if (bgState.dataUrl) {
      const label = bgState.name ? `${bgT('applied')}: ${bgState.name}` : bgT('applied');
      statusEl.textContent = bgState.sessionOnly ? `${label} ${bgT('sessionNote')}` : label;
      statusEl.classList.remove('is-error');
    } else {
      statusEl.textContent = bgT('hint');
      statusEl.classList.remove('is-error');
    }
    if (bgState.dataUrl) {
      previewEl.style.backgroundImage = `url("${bgState.dataUrl.replace(/"/g, '%22')}")`;
      previewEl.classList.add('has-image');
      previewEl.textContent = '';
      resetBtn.disabled = false;
    } else {
      previewEl.style.backgroundImage = '';
      previewEl.classList.remove('has-image');
      previewEl.innerHTML = `<span class="bg-thumb-empty">${ui === 'en' ? 'Default' : 'افتراضي'}</span>`;
      resetBtn.disabled = true;
    }
  }

  let bgSelection = 0;

  async function prepareCustomBg(dataUrl) {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = dataUrl;
    });
    if (dataUrl.length <= BG_PERSIST_MAX_CHARS) return dataUrl;

    // Downsize large photos locally so they fit in browser storage.
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    for (const edge of [1440, 1000, 720]) {
      const scale = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      ctx.fillStyle = '#FAF9F6';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const smaller = canvas.toDataURL('image/jpeg', 0.85);
      if (smaller.startsWith('data:image/jpeg;base64,') && smaller.length <= BG_PERSIST_MAX_CHARS) return smaller;
    }
    return dataUrl;
  }

  function applyCustomBg(dataUrl, name, persist) {
    const layer = $('customBgLayer');
    if (!layer) return;
    bgState = { dataUrl: dataUrl || '', name: name || '', sessionOnly: false, errorKey: '' };
    if (dataUrl) {
      document.documentElement.setAttribute('data-custom-bg', 'true');
      layer.style.setProperty('--custom-bg-image', `url("${dataUrl.replace(/"/g, '%22')}")`);
      if (persist) {
        if (dataUrl.length <= BG_PERSIST_MAX_CHARS) {
          try {
            localStorage.setItem(BG_KEY, dataUrl);
            localStorage.setItem(BG_NAME_KEY, name || '');
          } catch (e) {
            bgState.sessionOnly = true;
          }
        } else {
          bgState.sessionOnly = true;
          try { localStorage.removeItem(BG_KEY); localStorage.removeItem(BG_NAME_KEY); } catch (e) { /* ignore */ }
        }
      }
    } else {
      document.documentElement.removeAttribute('data-custom-bg');
      layer.style.removeProperty('--custom-bg-image');
      try { localStorage.removeItem(BG_KEY); localStorage.removeItem(BG_NAME_KEY); } catch (e) { /* ignore */ }
    }
    updateBgStatus();
  }

  (function initCustomBg() {
    const input = $('bgImageInput'), pickBtn = $('bgImagePick'), resetBtn = $('bgImageReset');
    if (!input || !pickBtn || !resetBtn) return;
    const saved = LS.get(BG_KEY, '');
    const savedName = LS.get(BG_NAME_KEY, '');
    if (saved && /^data:image\/(png|jpeg|webp|gif);base64,/i.test(saved)) {
      applyCustomBg(saved, savedName, false);
    } else {
      updateBgStatus();
    }
    pickBtn.addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      const selection = ++bgSelection;
      const mimeOk = file.type ? BG_ALLOWED_MIME.has(file.type.toLowerCase()) : BG_ALLOWED_EXT.test(file.name || '');
      if (!mimeOk) {
        bgState.errorKey = 'badType';
        updateBgStatus();
        showBgToast(bgT('badType'));
        return;
      }
      if (file.size > BG_MAX_BYTES) {
        bgState.errorKey = 'tooLarge';
        updateBgStatus();
        showBgToast(bgT('tooLarge'));
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        if (selection !== bgSelection) return;
        const res = typeof reader.result === 'string' ? reader.result : '';
        if (!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(res)) {
          bgState.errorKey = 'badType';
          updateBgStatus();
          showBgToast(bgT('badType'));
          return;
        }
        let prepared;
        try {
          prepared = await prepareCustomBg(res);
        } catch {
          if (selection !== bgSelection) return;
          bgState.errorKey = 'readErr';
          updateBgStatus();
          showBgToast(bgT('readErr'));
          return;
        }
        if (selection !== bgSelection) return;
        applyCustomBg(prepared, file.name || '', true);
        showBgToast(bgT('applied') + (bgState.sessionOnly ? ' ' + bgT('sessionNote') : ''));
      };
      reader.onerror = () => {
        if (selection !== bgSelection) return;
        bgState.errorKey = 'readErr';
        updateBgStatus();
        showBgToast(bgT('readErr'));
      };
      reader.readAsDataURL(file);
    });
    resetBtn.addEventListener('click', () => {
      bgSelection++;
      applyCustomBg('', '', false);
      showBgToast(bgT('reset'));
    });
  })();

  setTheme(theme, false); applyChrome(); exLesson = null; renderNav(); render(); updateBgStatus();
})();
