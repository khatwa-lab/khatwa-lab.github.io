const lessons = [
  {
    id: 'io', title: 'الإدخال والإخراج', group: 'التواصل مع البرنامج', subtitle: 'يستقبل البرنامج معلومة، ويعالجها، ثم يعرض النتيجة.',
    note: 'تتعامل معظم البرامج مع بيانات داخلة ونتائج خارجة. في Python نستخدم <b>input()</b> للإدخال و<b>print()</b> للإخراج.',
    python: ['<span class="name">name</span> = <span class="fn">input</span>(<span class="str">"Your name: "</span>)', '<span class="fn">print</span>(<span class="str">"Hello, "</span> + <span class="name">name</span>)'],
    js: ['<span class="kw">let</span> <span class="name">name</span> = <span class="fn">prompt</span>(<span class="str">"Your name: "</span>);', '<span class="fn">console.log</span>(<span class="str">"Hello, "</span> + <span class="name">name</span>);'],
    java: ['<span class="kw">String</span> <span class="name">name</span> = <span class="fn">new Scanner(System.in).nextLine</span>();', '<span class="fn">System.out.println</span>(<span class="str">"Hello, "</span> + <span class="name">name</span>);'],
    cpp: ['<span class="kw">std::string</span> <span class="name">name</span>; <span class="fn">std::getline</span>(std::cin, <span class="name">name</span>);', '<span class="fn">std::cout</span> &lt;&lt; <span class="str">"Hello, "</span> &lt;&lt; <span class="name">name</span> &lt;&lt; <span class="str">"\n"</span>;'],
    steps: [{line:0,msg:'يطلب البرنامج اسماً وينتظر إدخال المستخدم.',scene:'ask'},{line:0,msg:'أُدخلت القيمة، فتُحفظ داخل المتغير name.',scene:'receive'},{line:1,msg:'يكوّن البرنامج الرسالة ويعرضها في نافذة الإخراج.',scene:'answer'}]
  },
  {
    id: 'data', title: 'المتغيرات وأنواع البيانات', group: 'تخزين المعلومات', subtitle: 'تحمل الأسماء قيماً يستخدمها البرنامج لاحقاً.',
    note: 'المتغير اسم لقيمة محفوظة في الذاكرة. النص والعدد والقيمة المنطقية أنواع مختلفة، لكن فكرة تخزين قيمة تحت اسم موجودة في لغات عديدة.',
    python: ['<span class="name">name</span> = <span class="str">"Ali"</span>', '<span class="name">score</span> = <span class="num">92</span>', '<span class="name">passed</span> = <span class="bool">True</span>'],
    js: ['<span class="kw">let</span> <span class="name">name</span> = <span class="str">"Ali"</span>;', '<span class="kw">let</span> <span class="name">score</span> = <span class="num">92</span>;', '<span class="kw">let</span> <span class="name">passed</span> = <span class="bool">true</span>;'],
    java: ['<span class="kw">String</span> <span class="name">name</span> = <span class="str">"Ali"</span>;', '<span class="kw">int</span> <span class="name">score</span> = <span class="num">92</span>;', '<span class="kw">boolean</span> <span class="name">passed</span> = <span class="bool">true</span>;'],
    cpp: ['<span class="kw">std::string</span> <span class="name">name</span> = <span class="str">"Ali"</span>;', '<span class="kw">int</span> <span class="name">score</span> = <span class="num">92</span>;', '<span class="kw">bool</span> <span class="name">passed</span> = <span class="bool">true</span>;'],
    steps: [{line:0,msg:'يُحفظ النص Ali داخل متغير اسمه name.',scene:'name'},{line:1,msg:'يُخزَّن العدد 92 بوصفه قيمة رقمية داخل score.',scene:'score'},{line:2,msg:'تسجّل القيمة المنطقية حالة النجاح: صواب أو خطأ.',scene:'passed'}]
  },
  {
    id: "strings",
    title: "السلاسل النصية",
    group: "التعامل مع النصوص",
    subtitle: "اختر حرفاً، احسب طول النص، وادمج نصين.",
    note: "الفهرسة تبدأ من 0، والدمج لا يضيف مسافة تلقائياً.",
    python: [
      '<span class="name">word</span> = <span class="str">"Code"</span>',
      '<span class="name">first</span> = <span class="name">word</span>[<span class="num">0</span>]',
      '<span class="name">size</span> = <span class="fn">len</span>(<span class="name">word</span>)',
      '<span class="fn">print</span>(<span class="name">word</span> + <span class="str">"Lab"</span>)'
    ],
    js: [
      '<span class="kw">const</span> <span class="name">word</span> = <span class="str">"Code"</span>;',
      '<span class="kw">const</span> <span class="name">first</span> = <span class="name">word</span>[<span class="num">0</span>];',
      '<span class="kw">const</span> <span class="name">size</span> = <span class="name">word</span>.<span class="name">length</span>;',
      '<span class="fn">console.log</span>(<span class="name">word</span> + <span class="str">"Lab"</span>);'
    ],
    java: [
      '<span class="kw">String</span> <span class="name">word</span> = <span class="str">"Code"</span>;',
      '<span class="kw">char</span> <span class="name">first</span> = <span class="name">word</span>.<span class="fn">charAt</span>(<span class="num">0</span>);',
      '<span class="kw">int</span> <span class="name">size</span> = <span class="name">word</span>.<span class="fn">length</span>();',
      '<span class="fn">System.out.println</span>(<span class="name">word</span> + <span class="str">"Lab"</span>);'
    ],
    cpp: [
      '<span class="kw">std::string</span> <span class="name">word</span> = <span class="str">"Code"</span>;',
      '<span class="kw">char</span> <span class="name">first</span> = <span class="name">word</span>[<span class="num">0</span>];',
      '<span class="kw">auto</span> <span class="name">size</span> = <span class="name">word</span>.<span class="fn">size</span>();',
      '<span class="fn">std::cout</span> &lt;&lt; (<span class="name">word</span> + <span class="str">"Lab"</span>);'
    ],
    steps: [
      {"line":0,"scene":"fill","msg":"خزّن Code في word.","word":"Code","first":null,"size":null,"output":null},
      {"line":1,"scene":"select","msg":"الفهرس 0 يختار الحرف C.","word":"Code","first":"C","size":null,"output":null},
      {"line":2,"scene":"count","msg":"طول النص 4، وفهرس آخر حرف 3.","word":"Code","first":"C","size":4,"output":null},
      {"line":3,"scene":"join","msg":"ادمج النصين واطبع CodeLab بلا مسافة.","word":"Code","first":"C","size":4,"output":"CodeLab"}
    ]
  },
  {
    id: 'operators', title: 'العمليات والتعابير', group: 'معالجة المعلومات', subtitle: 'تحوّل العمليات القيم إلى نتيجة أو قرار.',
    note: 'يطبّق البرنامج عمليات حسابية ومقارنات على القيم. ومبدأ الجمع والمقارنة واحد وإن اختلفت بعض الرموز أو قواعد الكتابة.',
    python: ['<span class="name">total</span> = <span class="num" data-value="operandA">6</span> + <span class="num" data-value="operandB">4</span>', '<span class="name">is_large</span> = <span class="name">total</span> &gt; <span class="num" data-value="threshold">8</span>'],
    js: ['<span class="kw">let</span> <span class="name">total</span> = <span class="num" data-value="operandA">6</span> + <span class="num" data-value="operandB">4</span>;', '<span class="kw">let</span> <span class="name">isLarge</span> = <span class="name">total</span> &gt; <span class="num" data-value="threshold">8</span>;'],
    java: ['<span class="kw">int</span> <span class="name">total</span> = <span class="num" data-value="operandA">6</span> + <span class="num" data-value="operandB">4</span>;', '<span class="kw">boolean</span> <span class="name">isLarge</span> = <span class="name">total</span> &gt; <span class="num" data-value="threshold">8</span>;'],
    cpp: ['<span class="kw">int</span> <span class="name">total</span> = <span class="num" data-value="operandA">6</span> + <span class="num" data-value="operandB">4</span>;', '<span class="kw">bool</span> <span class="name">isLarge</span> = <span class="name">total</span> &gt; <span class="num" data-value="threshold">8</span>;'],
    steps: [{line:0,msg:'تدخل القيمتان 6 و4 في عملية الجمع.',scene:'combine'},{line:0,msg:'تنتج العملية قيمة جديدة: 10.',scene:'sum'},{line:1,msg:'تفحص المقارنة: هل 10 أكبر من 8؟ النتيجة True.',scene:'compare'}]
  },
  {
    id: 'if', title: 'القرارات if / else', group: 'اختيار مسار التنفيذ', subtitle: 'يحدّد الشرط المسار الذي يسلكه البرنامج.',
    note: 'الشرط تعبير نتيجته صواب أو خطأ. ينفّذ البرنامج فرع <b>if</b> عندما يتحقق الشرط، وإلا ينتقل إلى <b>else</b>. غيّر الدرجة وجرّب.',
    python: ['<span class="name">grade</span> = <span class="num" data-grade>82</span>', '<span class="kw">if</span> <span class="name">grade</span> &gt;= <span class="num">50</span>:', '    <span class="fn">print</span>(<span class="str">"Pass"</span>)', '<span class="kw">else</span>:', '    <span class="fn">print</span>(<span class="str">"Try again"</span>)'],
    js: ['<span class="kw">let</span> <span class="name">grade</span> = <span class="num" data-grade>82</span>;', '<span class="kw">if</span> (<span class="name">grade</span> &gt;= <span class="num">50</span>) {', '  <span class="fn">console.log</span>(<span class="str">"Pass"</span>);', '} <span class="kw">else</span> {', '  <span class="fn">console.log</span>(<span class="str">"Try again"</span>);', '}'],
    java: ['<span class="kw">int</span> <span class="name">grade</span> = <span class="num" data-grade>82</span>;', '<span class="kw">if</span> (<span class="name">grade</span> &gt;= <span class="num">50</span>) {', '  <span class="fn">System.out.println</span>(<span class="str">"Pass"</span>);', '} <span class="kw">else</span> {', '  <span class="fn">System.out.println</span>(<span class="str">"Try again"</span>);', '}'],
    cpp: ['<span class="kw">int</span> <span class="name">grade</span> = <span class="num" data-grade>82</span>;', '<span class="kw">if</span> (<span class="name">grade</span> &gt;= <span class="num">50</span>) {', '  <span class="fn">std::cout</span> &lt;&lt; <span class="str">"Pass"</span> &lt;&lt; <span class="str">"\\n"</span>;', '} <span class="kw">else</span> {', '  <span class="fn">std::cout</span> &lt;&lt; <span class="str">"Try again"</span> &lt;&lt; <span class="str">"\\n"</span>;', '}'],
    steps: [{line:0,msg:'تُحفظ الدرجة في المتغير grade.',scene:'grade'},{line:1,msg:'يفحص البرنامج ما إذا كانت الدرجة 50 أو أكثر.',scene:'check'},{line:2,msg:'يعمل مسار if إذا كان الشرط صحيحاً، وإلا يعمل مسار else.',scene:'route',jsLineFalse:4,pythonLineFalse:4}], grade:82
  },
  {
    id: 'for', title: 'التكرار for', group: 'تكرار التعليمات', subtitle: 'تمرّ الحلقة على عناصر أو تتكرر عدداً محدداً من المرات.',
    note: 'تعيد حلقة <b>for</b> تنفيذ مجموعة تعليمات لكل عنصر أو قيمة. يبدأ المثال من 1 ويكرّر بعدد المرات الذي تحدده أسفل المشهد (الافتراضي 3)، والفكرة نفسها موجودة بصيغ مختلفة في لغات عديدة.',
    python: ['<span class="kw">for</span> <span class="name">i</span> <span class="kw">in</span> <span class="fn">range</span>(<span class="num">1</span>, <span class="num" data-value="loopEndPython">4</span>):', '    <span class="fn">print</span>(<span class="name">i</span>)'],
    js: ['<span class="kw">for</span> (<span class="kw">let</span> <span class="name">i</span> = <span class="num">1</span>; <span class="name">i</span> &lt;= <span class="num" data-value="loopLimit">3</span>; <span class="name">i</span>++) {', '  <span class="fn">console.log</span>(<span class="name">i</span>);', '}'],
    java: ['<span class="kw">for</span> (<span class="kw">int</span> <span class="name">i</span> = <span class="num">1</span>; <span class="name">i</span> &lt;= <span class="num" data-value="loopLimit">3</span>; <span class="name">i</span>++) {', '  <span class="fn">System.out.println</span>(<span class="name">i</span>);', '}'],
    cpp: ['<span class="kw">for</span> (<span class="kw">int</span> <span class="name">i</span> = <span class="num">1</span>; <span class="name">i</span> &lt;= <span class="num" data-value="loopLimit">3</span>; <span class="name">i</span>++) {', '  <span class="fn">std::cout</span> &lt;&lt; <span class="name">i</span> &lt;&lt; <span class="str">"\n"</span>;', '}'],
    steps: [{line:0,msg:'تبدأ الحلقة وتجهّز التكرارات الثلاثة.',scene:'begin'},{line:1,msg:'التكرار الأول: قيمة i تساوي 1.',scene:'one',i:1},{line:1,msg:'التكرار الثاني: قيمة i تساوي 2.',scene:'one',i:2},{line:1,msg:'التكرار الثالث: قيمة i تساوي 3.',scene:'one',i:3},{line:0,msg:'لا يوجد تكرار رابع؛ تنتهي الحلقة.',scene:'end'}]
  },
  {
    id: 'while', title: 'التكرار while', group: 'تكرار التعليمات', subtitle: 'تواصل الحلقة التكرار ما دام الشرط صحيحاً.',
    note: 'في حلقة <b>while</b> يستمر التكرار ما دام الشرط صحيحاً. ويجب أن تتغير قيمة مؤثرة في الشرط كي تصل الحلقة إلى نقطة التوقف.',
    python: ['<span class="name">count</span> = <span class="num">1</span>', '<span class="kw">while</span> <span class="name">count</span> &lt;= <span class="num" data-value="loopLimit">3</span>:', '    <span class="fn">print</span>(<span class="name">count</span>)', '    <span class="name">count</span> += <span class="num">1</span>'],
    js: ['<span class="kw">let</span> <span class="name">count</span> = <span class="num">1</span>;', '<span class="kw">while</span> (<span class="name">count</span> &lt;= <span class="num" data-value="loopLimit">3</span>) {', '  <span class="fn">console.log</span>(<span class="name">count</span>);', '  <span class="name">count</span> += <span class="num">1</span>;', '}'],
    java: ['<span class="kw">int</span> <span class="name">count</span> = <span class="num">1</span>;', '<span class="kw">while</span> (<span class="name">count</span> &lt;= <span class="num" data-value="loopLimit">3</span>) {', '  <span class="fn">System.out.println</span>(<span class="name">count</span>);', '  <span class="name">count</span> += <span class="num">1</span>;', '}'],
    cpp: ['<span class="kw">int</span> <span class="name">count</span> = <span class="num">1</span>;', '<span class="kw">while</span> (<span class="name">count</span> &lt;= <span class="num" data-value="loopLimit">3</span>) {', '  <span class="fn">std::cout</span> &lt;&lt; <span class="name">count</span> &lt;&lt; <span class="str">"\n"</span>;', '  <span class="name">count</span> += <span class="num">1</span>;', '}'],
    steps: [{line:0,msg:'يبدأ العدّاد من 1.',scene:'set',n:1},{line:1,msg:'الشرط صحيح: 1 أقل من أو يساوي 3.',scene:'test',n:1},{line:2,msg:'يطبع 1، ثم يزيد العدّاد.',scene:'print',n:1},{line:1,msg:'يعود لفحص الشرط عند القيمة 2.',scene:'test',n:2},{line:2,msg:'يطبع 2، ثم يزيد العدّاد.',scene:'print',n:2},{line:1,msg:'الشرط صحيح عند القيمة 3.',scene:'test',n:3},{line:2,msg:'يطبع 3، ثم يصبح العدّاد 4.',scene:'print',n:3},{line:1,msg:'عند القيمة 4 يصبح الشرط خطأً؛ فتتوقف الحلقة.',scene:'stop',n:4}]
  },
  {
    id: 'function', title: 'الدوال والنتائج', group: 'تنظيم وإعادة الاستخدام', subtitle: 'تجمع الدالة تعليمات تحت اسم واحد، وتستقبل مدخلات وتُرجع نتيجة.',
    note: 'الدالة وحدة برمجية قابلة لإعادة الاستخدام؛ تستقبل معاملاً (<b>parameter</b>)، وتنفّذ خطواتها، ويمكن أن تُرجع (<b>return</b>) قيمة يستخدمها باقي البرنامج.',
    python: ['<span class="kw">def</span> <span class="fn">double</span>(<span class="name">number</span>):', '    <span class="kw">return</span> <span class="name">number</span> * <span class="num">2</span>', '<span class="name">answer</span> = <span class="fn">double</span>(<span class="num" data-value="functionInput">5</span>)'],
    js: ['<span class="kw">function</span> <span class="fn">double</span>(<span class="name">number</span>) {', '  <span class="kw">return</span> <span class="name">number</span> * <span class="num">2</span>;', '}', '<span class="kw">let</span> <span class="name">answer</span> = <span class="fn">double</span>(<span class="num" data-value="functionInput">5</span>);'],
    java: ['<span class="kw">static int </span><span class="fn">twice</span>(<span class="kw">int</span> <span class="name">number</span>) {', '  <span class="kw">return</span> <span class="name">number</span> * <span class="num">2</span>;', '}', '<span class="kw">int</span> <span class="name">answer</span> = <span class="fn">twice</span>(<span class="num" data-value="functionInput">5</span>);'],
    cpp: ['<span class="kw">int </span><span class="fn">twice</span>(<span class="kw">int</span> <span class="name">number</span>) {', '  <span class="kw">return</span> <span class="name">number</span> * <span class="num">2</span>;', '}', '<span class="kw">int</span> <span class="name">answer</span> = <span class="fn">twice</span>(<span class="num" data-value="functionInput">5</span>);'],
    steps: [{line:2,jsLine:3,msg:'يستدعي البرنامج الدالة ويرسل إليها العدد 5 بوصفه مدخلاً.',scene:'call'},{line:1,msg:'داخل الدالة، يُضرب العدد في 2.',scene:'process'},{line:2,jsLine:3,msg:'تُرجع الدالة النتيجة 10 إلى المتغير answer.',scene:'return'}]
  },
  {
    id: 'list', title: 'القوائم والمصفوفات', group: 'تجميع البيانات', subtitle: 'خزّن عدة قيم في قائمة، وصلْ إلى أي قيمة عبر موقعها (الفهرس).',
    note: 'تخزّن القائمة أو المصفوفة مجموعة عناصر تحت اسم واحد. ونصل إلى كل عنصر عبر فهرسه (<b>index</b>)؛ ومعظم اللغات تبدأ العدّ من الصفر.',
    python: ['<span class="name">scores</span> = [<span class="num" data-value="list0">4</span>, <span class="num" data-value="list1">9</span>, <span class="num" data-value="list2">2</span>, <span class="num" data-value="list3">7</span>]', '<span class="name">selected</span> = <span class="name">scores</span>[<span class="num" data-value="listIndex">2</span>]', '<span class="fn">print</span>(<span class="name">selected</span>)'],
    js: ['<span class="kw">let</span> <span class="name">scores</span> = [<span class="num" data-value="list0">4</span>, <span class="num" data-value="list1">9</span>, <span class="num" data-value="list2">2</span>, <span class="num" data-value="list3">7</span>];', '<span class="kw">let</span> <span class="name">selected</span> = <span class="name">scores</span>[<span class="num" data-value="listIndex">2</span>];', '<span class="fn">console.log</span>(<span class="name">selected</span>);'],
    java: ['<span class="kw">int[]</span> <span class="name">scores</span> = {<span class="num" data-value="list0">4</span>, <span class="num" data-value="list1">9</span>, <span class="num" data-value="list2">2</span>, <span class="num" data-value="list3">7</span>};', '<span class="kw">int</span> <span class="name">selected</span> = <span class="name">scores</span>[<span class="num" data-value="listIndex">2</span>];', '<span class="fn">System.out.println</span>(<span class="name">selected</span>);'],
    cpp: ['<span class="kw">int</span> <span class="name">scores</span>[] = {<span class="num" data-value="list0">4</span>, <span class="num" data-value="list1">9</span>, <span class="num" data-value="list2">2</span>, <span class="num" data-value="list3">7</span>};', '<span class="kw">int</span> <span class="name">selected</span> = <span class="name">scores</span>[<span class="num" data-value="listIndex">2</span>];', '<span class="fn">std::cout</span> &lt;&lt; <span class="name">selected</span> &lt;&lt; <span class="str">"\n"</span>;'],
    steps: [{line:0,msg:'تُوضع أربع قيم داخل قائمة اسمها scores.',scene:'fill'},{line:1,msg:'ينتقل المؤشر إلى الفهرس 2، وهو العنصر الثالث.',scene:'select'},{line:2,msg:'يقرأ البرنامج القيمة المحددة: 2.',scene:'read'}]
  },
  {
    id: "maps",
    title: "القواميس",
    group: "تنظيم البيانات بالمفاتيح",
    subtitle: "اقرأ قيمة بمفتاحها، ثم أضف مفتاحاً وقيمة جديدين.",
    note: "اقرأ بالمفتاح، وليس برقم موقع الخلية. تحقّق من وجود المفتاح قبل القراءة، ولا تفترض أن قيمته صفر.",
    python: [
      '<span class="name">points</span> = {<span class="str">"Ali"</span>: <span class="num">2</span>}',
      '<span class="name">ali</span> = <span class="name">points</span>[<span class="str">"Ali"</span>]',
      '<span class="name">points</span>[<span class="str">"Noor"</span>] = <span class="num">3</span>',
      '<span class="fn">print</span>(<span class="name">ali</span>)'
    ],
    js: [
      '<span class="kw">const</span> <span class="name">points</span> = <span class="kw">new</span> <span class="kw">Map</span>([[<span class="str">"Ali"</span>, <span class="num">2</span>]]);',
      '<span class="kw">const</span> <span class="name">ali</span> = <span class="name">points</span>.<span class="fn">get</span>(<span class="str">"Ali"</span>);',
      '<span class="name">points</span>.<span class="fn">set</span>(<span class="str">"Noor"</span>, <span class="num">3</span>);',
      '<span class="fn">console.log</span>(<span class="name">ali</span>);'
    ],
    java: [
      '<span class="kw">Map</span>&lt;<span class="kw">String</span>, <span class="kw">Integer</span>&gt; <span class="name">points</span> = <span class="kw">new</span> <span class="kw">HashMap</span>&lt;&gt;(<span class="fn">Map.of</span>(<span class="str">"Ali"</span>, <span class="num">2</span>));',
      '<span class="kw">int</span> <span class="name">ali</span> = <span class="name">points</span>.<span class="fn">get</span>(<span class="str">"Ali"</span>);',
      '<span class="name">points</span>.<span class="fn">put</span>(<span class="str">"Noor"</span>, <span class="num">3</span>);',
      '<span class="fn">System.out.println</span>(<span class="name">ali</span>);'
    ],
    cpp: [
      '<span class="kw">std::map</span>&lt;<span class="kw">std::string</span>, <span class="kw">int</span>&gt; <span class="name">points</span>{{<span class="str">"Ali"</span>, <span class="num">2</span>}};',
      '<span class="kw">int</span> <span class="name">ali</span> = <span class="name">points</span>.<span class="fn">at</span>(<span class="str">"Ali"</span>);',
      '<span class="name">points</span>.<span class="fn">emplace</span>(<span class="str">"Noor"</span>, <span class="num">3</span>);',
      '<span class="fn">std::cout</span> &lt;&lt; <span class="name">ali</span>;'
    ],
    steps: [
      {"line":0,"scene":"fill","msg":"أنشئ قاموساً فيه المفتاح Ali وقيمته 2.","points":{"Ali":2},"ali":null,"output":null},
      {"line":1,"scene":"select","msg":"اقرأ قيمة Ali وخزّنها في ali.","points":{"Ali":2},"ali":2,"output":null},
      {"line":2,"scene":"add","msg":"أضف Noor بقيمة 3 من دون تغيير Ali.","points":{"Ali":2,"Noor":3},"ali":2,"output":null},
      {"line":3,"scene":"print","msg":"اطبع القيمة المحفوظة في ali: العدد 2.","points":{"Ali":2,"Noor":3},"ali":2,"output":2}
    ]
  },
  {
    id: 'debug', title: 'تصحيح الأخطاء', group: 'إصلاح المشكلات', subtitle: 'قارن ما توقّعته بما حدث فعلاً، ثم اعزل السبب وأصلحه.',
    note: 'الخطأ البرمجي (<b>bug</b>) يعني أن البرنامج يفعل شيئاً غير ما قصدناه. نتّبع خمس خطوات: نحدد الناتج المتوقع، ثم نشغّل الكود، ونتتبّع القيم، ونعزل السطر المشتبه به، ثم نصلحه ونعيد الاختبار. في المثال خطأ واحد؛ فعّل الإصلاح وراقب الناتج.',
    python: ['<span class="name">prices</span> = [<span class="num">4</span>, <span class="num">9</span>, <span class="num">2</span>]', '<span class="name">total</span> = <span class="num">0</span>', '<span class="kw">for</span> <span class="name">p</span> <span class="kw">in</span> <span class="name">prices</span>:', '    <span class="name">total</span> <span class="num" data-value="fixOp">=</span> <span class="name">p</span>', '<span class="fn">print</span>(<span class="name">total</span>)'],
    js: ['<span class="kw">let</span> <span class="name">prices</span> = [<span class="num">4</span>, <span class="num">9</span>, <span class="num">2</span>];', '<span class="kw">let</span> <span class="name">total</span> = <span class="num">0</span>;', '<span class="kw">for</span> (<span class="kw">let</span> <span class="name">p</span> <span class="kw">of</span> <span class="name">prices</span>) {', '  <span class="name">total</span> <span class="num" data-value="fixOp">=</span> <span class="name">p</span>;', '}', '<span class="fn">console.log</span>(<span class="name">total</span>);'],
    java: ['<span class="kw">int[]</span> <span class="name">prices</span> = {<span class="num">4</span>, <span class="num">9</span>, <span class="num">2</span>};', '<span class="kw">int</span> <span class="name">total</span> = <span class="num">0</span>;', '<span class="kw">for</span> (<span class="kw">int</span> <span class="name">p</span> : <span class="name">prices</span>) {', '  <span class="name">total</span> <span class="num" data-value="fixOp">=</span> <span class="name">p</span>;', '}', '<span class="fn">System.out.println</span>(<span class="name">total</span>);'],
    cpp: ['<span class="kw">int</span> <span class="name">prices</span>[] = {<span class="num">4</span>, <span class="num">9</span>, <span class="num">2</span>};', '<span class="kw">int</span> <span class="name">total</span> = <span class="num">0</span>;', '<span class="kw">for</span> (<span class="kw">int</span> <span class="name">p</span> : <span class="name">prices</span>) {', '  <span class="name">total</span> <span class="num" data-value="fixOp">=</span> <span class="name">p</span>;', '}', '<span class="fn">std::cout</span> &lt;&lt; <span class="name">total</span> &lt;&lt; <span class="str">"\n"</span>;'],
    steps: [{line:0,msg:'',scene:'expect'},{line:4,jsLine:5,msg:'',scene:'run'},{line:3,jsLine:3,msg:'',scene:'trace'},{line:3,jsLine:3,msg:'',scene:'fix'}]
  },
  {"id":"validation","title":"التحقق من المدخلات","group":"تطبيقات برمجية","subtitle":"افحص حدود الدرجة قبل اعتمادها.","note":"افحص حدود الدرجة قبل اعتمادها.","python":["score = 105","valid = 0 &lt;= score &lt;= 100","print(\"OK\" if valid else \"Invalid\")"],"js":["const score = 105;","const valid = score &gt;= 0 &amp;&amp; score &lt;= 100;","console.log(valid ? \"OK\" : \"Invalid\");"],"java":["int score = 105;","boolean valid = score &gt;= 0 &amp;&amp; score &lt;= 100;","System.out.println(valid ? \"OK\" : \"Invalid\");"],"cpp":["int score = 105;","bool valid = score &gt;= 0 &amp;&amp; score &lt;= 100;","std::cout &lt;&lt; (valid ? \"OK\" : \"Invalid\");"],"steps":[{"line":0,"lines":{"python":0,"js":0,"java":0,"cpp":0},"scene":"practice","msg":"تصل الدرجة 105.","msgEn":"The score is 105.","values":{"score":105}},{"line":1,"lines":{"python":1,"js":1,"java":1,"cpp":1},"scene":"practice","msg":"105 أكبر من 100، لذلك تفشل المقارنة.","msgEn":"105 exceeds 100, so validation fails.","values":{"score":105,"valid":false}},{"line":2,"lines":{"python":2,"js":2,"java":2,"cpp":2},"scene":"practice","msg":"ارفض الدرجة ولا تستخدمها.","msgEn":"Reject the score instead of using it.","values":{"score":105,"valid":false},"output":"Invalid"}],"sampleOutput":"Invalid"},
  {"id":"linear-search","title":"البحث في قائمة","group":"تطبيقات برمجية","subtitle":"افحص العناصر بالتتابع حتى تجد المطلوب.","note":"افحص العناصر بالتتابع حتى تجد المطلوب.","python":["items = [4, 7, 9]","index = -1","for i in range(len(items)):","    if items[i] == 7:","        index = i","        break","print(index)"],"js":["const items = [4, 7, 9];","let index = -1;","for (let i = 0; i &lt; items.length; i++) {","  if (items[i] === 7) {","    index = i;","    break;","  }","}","console.log(index);"],"java":["int[] items = {4, 7, 9};","int index = -1;","for (int i = 0; i &lt; items.length; i++) {","  if (items[i] == 7) {","    index = i;","    break;","  }","}","System.out.println(index);"],"cpp":["int items[] = {4, 7, 9};","int index = -1;","for (int i = 0; i &lt; 3; i++) {","  if (items[i] == 7) {","    index = i;","    break;","  }","}","std::cout &lt;&lt; index;"],"steps":[{"line":0,"lines":{"python":0,"js":0,"java":0,"cpp":0},"scene":"practice","msg":"ابدأ بالقائمة.","msgEn":"Start with the list.","values":{"items":"[4, 7, 9]"}},{"line":1,"lines":{"python":1,"js":1,"java":1,"cpp":1},"scene":"practice","msg":"القيمة −1 تعني أن البحث لم يجد العنصر بعد.","msgEn":"The value −1 means no match has been found.","values":{"index":-1}},{"line":3,"lines":{"python":3,"js":3,"java":3,"cpp":3},"scene":"practice","msg":"العنصر 4 لا يطابق 7.","msgEn":"The value 4 does not match 7.","values":{"i":0,"item":4,"index":-1}},{"line":3,"lines":{"python":3,"js":3,"java":3,"cpp":3},"scene":"practice","msg":"العنصر 7 يطابق المطلوب عند الفهرس 1.","msgEn":"The value 7 matches at index 1.","values":{"i":1,"item":7,"index":-1}},{"line":4,"lines":{"python":4,"js":4,"java":4,"cpp":4},"scene":"practice","msg":"احفظ الفهرس 1.","msgEn":"Store index 1.","values":{"index":1}},{"line":5,"lines":{"python":5,"js":5,"java":5,"cpp":5},"scene":"practice","msg":"أوقف الحلقة عند أول تطابق.","msgEn":"Stop the loop at the first match.","values":{"index":1}},{"line":6,"lines":{"python":6,"js":8,"java":8,"cpp":8},"scene":"practice","msg":"اطبع الفهرس، لا قيمة العنصر.","msgEn":"Print the index, not the item value.","values":{"index":1},"output":"1"}],"sampleOutput":"1"},
  {"id":"count-matches","title":"عدّ التكرارات","group":"تطبيقات برمجية","subtitle":"زد العدّاد عند كل تطابق بدون إيقاف الحلقة.","note":"زد العدّاد عند كل تطابق بدون إيقاف الحلقة.","python":["items = [2, 5, 2]","count = 0","for item in items:","    if item == 2:","        count += 1","print(count)"],"js":["const items = [2, 5, 2];","let count = 0;","for (const item of items) {","  if (item === 2) {","    count += 1;","  }","}","console.log(count);"],"java":["int[] items = {2, 5, 2};","int count = 0;","for (int item : items) {","  if (item == 2) {","    count += 1;","  }","}","System.out.println(count);"],"cpp":["int items[] = {2, 5, 2};","int count = 0;","for (int item : items) {","  if (item == 2) {","    count += 1;","  }","}","std::cout &lt;&lt; count;"],"steps":[{"line":0,"lines":{"python":0,"js":0,"java":0,"cpp":0},"scene":"practice","msg":"ابدأ بالقائمة.","msgEn":"Start with the list.","values":{"items":"[2, 5, 2]"}},{"line":1,"lines":{"python":1,"js":1,"java":1,"cpp":1},"scene":"practice","msg":"ابدأ العدّ من الصفر.","msgEn":"Start the counter at zero.","values":{"count":0}},{"line":3,"lines":{"python":3,"js":3,"java":3,"cpp":3},"scene":"practice","msg":"أول عنصر يطابق 2.","msgEn":"The first item matches 2.","values":{"item":2,"count":0}},{"line":4,"lines":{"python":4,"js":4,"java":4,"cpp":4},"scene":"practice","msg":"زد العدّاد إلى 1.","msgEn":"Increment the counter to 1.","values":{"item":2,"count":1}},{"line":3,"lines":{"python":3,"js":3,"java":3,"cpp":3},"scene":"practice","msg":"العنصر 5 لا يغيّر العدّاد.","msgEn":"The value 5 leaves the counter unchanged.","values":{"item":5,"count":1}},{"line":3,"lines":{"python":3,"js":3,"java":3,"cpp":3},"scene":"practice","msg":"آخر عنصر يطابق 2.","msgEn":"The last item matches 2.","values":{"item":2,"count":1}},{"line":4,"lines":{"python":4,"js":4,"java":4,"cpp":4},"scene":"practice","msg":"زد العدّاد إلى 2.","msgEn":"Increment the counter to 2.","values":{"item":2,"count":2}},{"line":5,"lines":{"python":5,"js":7,"java":7,"cpp":7},"scene":"practice","msg":"اطبع عدد التطابقات.","msgEn":"Print the number of matches.","values":{"count":2},"output":"2"}],"sampleOutput":"2"},
  {"id":"decompose","title":"تقسيم الكود إلى دوال","group":"تطبيقات برمجية","subtitle":"افصل حساب المجموع عن إضافة رسوم التوصيل.","note":"افصل حساب المجموع عن إضافة رسوم التوصيل.","python":["def subtotal(price, qty):","    return price * qty","def add_delivery(amount):","    return amount + 3","base = subtotal(4, 2)","total = add_delivery(base)","print(total)"],"js":["function subtotal(price, qty) {","  return price * qty;","}","function addDelivery(amount) {","  return amount + 3;","}","const base = subtotal(4, 2);","const total = addDelivery(base);","console.log(total);"],"java":["static int subtotal(int price, int qty) {","  return price * qty;","}","static int addDelivery(int amount) {","  return amount + 3;","}","// In main:","int base = subtotal(4, 2);","int total = addDelivery(base);","System.out.println(total);"],"cpp":["int subtotal(int price, int qty) {","  return price * qty;","}","int addDelivery(int amount) {","  return amount + 3;","}","// In main:","int base = subtotal(4, 2);","int total = addDelivery(base);","std::cout &lt;&lt; total;"],"steps":[{"line":4,"lines":{"python":4,"js":6,"java":7,"cpp":7},"scene":"practice","msg":"استدعِ دالة المجموع بسعر 4 وكمية 2.","msgEn":"Call the subtotal function with price 4 and quantity 2.","values":{"price":4,"qty":2}},{"line":1,"lines":{"python":1,"js":1,"java":1,"cpp":1},"scene":"practice","msg":"ترجع الدالة حاصل الضرب: 8.","msgEn":"The function returns the product: 8.","values":{"price":4,"qty":2,"return":8}},{"line":5,"lines":{"python":5,"js":7,"java":8,"cpp":8},"scene":"practice","msg":"مرّر المجموع إلى دالة التوصيل.","msgEn":"Pass the subtotal to the delivery function.","values":{"base":8}},{"line":3,"lines":{"python":3,"js":4,"java":4,"cpp":4},"scene":"practice","msg":"تضيف الدالة 3 وترجع 11.","msgEn":"The function adds 3 and returns 11.","values":{"amount":8,"return":11}},{"line":6,"lines":{"python":6,"js":8,"java":9,"cpp":9},"scene":"practice","msg":"اطبع المبلغ النهائي.","msgEn":"Print the final amount.","values":{"base":8,"total":11},"output":"11"}],"sampleOutput":"11"},
  {"id":"boundary-tests","title":"اختبار الحالات الحدّية","group":"تطبيقات برمجية","subtitle":"اختبر قيمة أقل من الحد، وعنده، وأعلى منه.","note":"اختبر قيمة أقل من الحد، وعنده، وأعلى منه.","python":["for age in [17, 18, 19]:","    allowed = age &gt;= 18","    print(age, allowed)"],"js":["for (const age of [17, 18, 19]) {","  const allowed = age &gt;= 18;","  console.log(age, allowed);","}"],"java":["for (int age : new int[]{17, 18, 19}) {","  boolean allowed = age &gt;= 18;","  System.out.println(age + \" \" + allowed);","}"],"cpp":["int ages[] = {17, 18, 19};","for (int age : ages) {","  bool allowed = age &gt;= 18;","  std::cout &lt;&lt; age &lt;&lt; \" \" &lt;&lt; std::boolalpha &lt;&lt; allowed &lt;&lt; \"\\n\";","}"],"steps":[{"line":2,"lines":{"python":2,"js":2,"java":2,"cpp":3},"scene":"practice","msg":"عند 17 النتيجة رفض.","msgEn":"At 17, the result is false.","values":{"age":17,"allowed":false},"output":"17 false"},{"line":2,"lines":{"python":2,"js":2,"java":2,"cpp":3},"scene":"practice","msg":"عند 18 النتيجة قبول: يساوي الحد.","msgEn":"At 18, the result is true: it equals the boundary.","values":{"age":18,"allowed":true},"output":"17 false\n18 true"},{"line":2,"lines":{"python":2,"js":2,"java":2,"cpp":3},"scene":"practice","msg":"عند 19 النتيجة قبول.","msgEn":"At 19, the result is true.","values":{"age":19,"allowed":true},"output":"17 false\n18 true\n19 true"}],"sampleOutput":"17 false\n18 true\n19 true"}
];

const NAMES=['Sara','Omar','Lina','Adam','Maya','Noah','Zain','Layla','Yusuf','Nora','Ryan','Hana','Karim','Dina','Sami','Rima','Jad','Tala','Ziad','Mia'];
const randomName=()=>NAMES[Math.floor(Math.random()*NAMES.length)];
let current = lessons[0], stepIndex = 0, language = 'python', timer = null, grade = 82, userName = randomName();
let isPaused = false;
const labState = { operandA: 6, operandB: 4, threshold: 8, loopLimit: 3, functionInput: 5, listValues: [4, 9, 2, 7], listIndex: 2, fixed: false };
const isEn=()=>document.documentElement.lang==='en',T2=(a,e)=>isEn()?e:a;
const boolText=v=>language==='python'?(v?'True':'False'):(v?'true':'false');
const rep=n=>n===1?'تكراراً واحداً':n===2?'تكرارين':`${n} تكرارات`;
const ORD=['الأول','الثاني','الثالث','الرابع'];
function getSteps(){
  if(current.id==='for'){
    return [{line:0,msg:`تبدأ الحلقة وتجهّز ${rep(labState.loopLimit)}.`,scene:'begin'},...Array.from({length:labState.loopLimit},(_,i)=>({line:1,msg:`التكرار ${i+1}: قيمة i تساوي ${i+1}.`,scene:'one',i:i+1})),{line:0,msg:`لا يوجد تكرار بعد ${labState.loopLimit}؛ تنتهي الحلقة.`,scene:'end'}];
  }
  if(current.id==='while'){
    const steps=[{line:0,msg:'يبدأ العدّاد من 1.',scene:'set',n:1}];
    for(let n=1;n<=labState.loopLimit;n++){steps.push({line:1,msg:`الشرط صحيح: ${n} أقل من أو يساوي ${labState.loopLimit}.`,scene:'test',n},{line:2,msg:`يطبع ${n}.`,scene:'print',n},{line:3,msg:T2(`يزيد العدّاد إلى ${n+1}.`,`The counter increases to ${n+1}.`),scene:'increment',n:n+1});}
    steps.push({line:1,msg:`عند ${labState.loopLimit+1} يصبح الشرط خطأً؛ فتتوقف الحلقة.`,scene:'stop',n:labState.loopLimit+1});
    return steps;
  }
  if(current.id==='operators'){
    const a=labState.operandA,b=labState.operandB,limit=labState.threshold,sum=a+b,result=boolText(sum>limit);
    return [{line:0,msg:`تدخل القيمتان ${a} و${b} في عملية الجمع.`,scene:'combine'},{line:0,msg:`تنتج العملية قيمة جديدة: \u2066${a} + ${b} = ${sum}\u2069.`,scene:'sum'},{line:1,msg:`تفحص المقارنة: هل ${sum} أكبر من ${limit}؟ \u2066${sum} > ${limit} → ${result}\u2069، فالنتيجة ${result}.`,scene:'compare'}];
  }
  if(current.id==='debug'){const f=labState.fixed;const m={expect:T2('قبل التشغيل: ما الناتج الذي نتوقعه؟ مجموع 4 و9 و2 يساوي 15.','Before running: what output do we expect? 4 + 9 + 2 is 15.'),run:f?T2('شغّلنا الكود فظهر 15، وهو يطابق المتوقع.','We ran the code and got 15, which matches what we expected.'):T2('شغّلنا الكود فظهر 2 بدل 15. هذا الفرق بين المتوقع والفعلي هو الخلل.','We ran the code and got 2 instead of 15. That gap between expected and actual is the bug.'),trace:f?T2('تتبّع total بعد كل دورة: 4 ثم 13 ثم 15. كل سعر يُضاف إلى ما سبق.','Trace total after each pass: 4, then 13, then 15. Each price is added to what came before.'):T2('تتبّع total بعد كل دورة: 4 ثم 9 ثم 2. القيمة تُستبدل بدل أن تتراكم.','Trace total after each pass: 4, then 9, then 2. The value is replaced instead of accumulating.'),fix:f?T2('الإصلاح: العامل += يضيف إلى total بدل أن يستبدله. أعدنا الاختبار فطابق الناتج 15 المتوقع.','The fix: += adds to total instead of replacing it. We re-tested and the output 15 matches.'):T2('السطر المشتبه به: العامل = يستبدل القيمة. فعّل الإصلاح من أسفل المشهد ثم أعد التشغيل.','Suspect line: the = operator replaces the value. Turn on the fix below the scene, then run again.')};return current.steps.map(s=>({...s,msg:m[s.scene]}));}
  if(current.id==='io')return current.steps.map(s=>s.scene==='receive'?{...s,msg:`أُدخل الاسم ⁦${userName}⁩، فيُحفظ داخل المتغير name.`}:s);
  if(current.id==='if'){
    const truth=grade>=50,cmpText=boolText(truth),routeLine=truth?2:4,outText=truth?'Pass':'Try again';
    return current.steps.map(s=>{
      if(s.scene==='grade'){
        return {
          ...s,
          lines:{python:0,js:0,java:0,cpp:0},
          msg:`تُحفظ الدرجة \u2066${grade}\u2069 في المتغير grade (قبل: —، بعد: ${grade}).`,
          vars:[
            {id:'grade',name:'grade',before:'—',after:String(grade),changed:true,pending:false,tone:''},
            {id:'cond',name:'grade >= 50',before:'—',after:'—',changed:false,pending:true,tone:''}
          ],
          comparison:{evaluated:false,expr:`${grade} >= 50`,result:null,text:'—'},
          branch:'pending',
          output:null
        };
      }
      if(s.scene==='check'){
        return {
          ...s,
          lines:{python:1,js:1,java:1,cpp:1},
          msg:`يفحص الشرط \u2066${grade} >= 50\u2069 فتكون النتيجة ${cmpText}، ولم يُطبع ناتج بعد.`,
          vars:[
            {id:'grade',name:'grade',before:String(grade),after:String(grade),changed:false,pending:false,tone:''},
            {id:'cond',name:'grade >= 50',before:'—',after:cmpText,changed:true,pending:false,tone:truth?'true':'false'}
          ],
          comparison:{evaluated:true,expr:`${grade} >= 50`,result:truth,text:cmpText},
          branch:'pending',
          output:null
        };
      }
      return {
        ...s,
        lines:{python:routeLine,js:routeLine,java:routeLine,cpp:routeLine},
        msg:truth?'الشرط صحيح، فيُنفَّذ فرع if وحده ويُطبع الناتج Pass.':'الشرط غير صحيح، فيُنفَّذ فرع else وحده ويُطبع الناتج Try again.',
        vars:[
          {id:'grade',name:'grade',before:String(grade),after:String(grade),changed:false,pending:false,tone:''},
          {id:'cond',name:'grade >= 50',before:cmpText,after:cmpText,changed:false,pending:false,tone:truth?'true':'false'}
        ],
        comparison:{evaluated:true,expr:`${grade} >= 50`,result:truth,text:cmpText},
        branch:truth?'if':'else',
        output:outText
      };
    });
  }
  if(current.id==='function'){const n=labState.functionInput;const m={call:`يستدعي البرنامج الدالة ويرسل إليها العدد ${n} بوصفه مدخلاً.`,process:`داخل الدالة، يُضرب العدد ${n} في 2.`,return:`تُرجع الدالة النتيجة ${n*2} إلى المتغير answer.`};return current.steps.map(s=>({...s,msg:m[s.scene]}));}
  if(current.id==='list'){const idx=labState.listIndex,v=labState.listValues;const m={fill:`تُوضع أربع قيم داخل قائمة اسمها scores: ⁦${v.join(', ')}⁩.`,select:`ينتقل المؤشر إلى الفهرس ${idx}، وهو العنصر ${ORD[idx]}.`,read:`يقرأ البرنامج القيمة المحددة: ${v[idx]}.`};return current.steps.map(s=>({...s,msg:m[s.scene]}));}
  return current.steps;
}
const $ = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function resolveActiveLine(step){
  if(step&&step.lines&&typeof step.lines[language]==='number')return step.lines[language];
  const isFalseRoute=step.scene==='route'&&grade<50;
  return language!=='python'?(step.jsLine??(isFalseRoute?step.jsLineFalse:step.line)):(isFalseRoute?(step.pythonLineFalse??step.line):step.line);
}

function renderNav(){
  $('lessonNav').innerHTML = lessons.map((l,i)=>`<button class="lesson-link ${l.id===current.id?'active':''}" data-lesson="${l.id}" type="button"><span class="lesson-number">${String(i+1).padStart(2,'0')}</span><span>${l.title}</span></button>`).join('');
  document.querySelectorAll('#lessonNav .lesson-link').forEach(button=>button.addEventListener('click',()=>selectLesson(button.dataset.lesson)));
}
function syncLiveLessonInputs(){
  if(current.id==='io'){
    const ni=$('nameInput');
    if(ni&&ni.value.trim())userName=ni.value.trim();
  }else if(current.id==='operators'){
    [['operandA','operandA'],['operandB','operandB'],['threshold','threshold']].forEach(([id,key])=>{
      const el=$(id);if(el&&el.value!==''){const v=Number(el.value);if(Number.isFinite(v))labState[key]=Math.min(99,Math.max(0,v));}
    });
  }else if(current.id==='if'){
    const gi=$('gradeInput');if(gi&&gi.value!==''){const v=Number(gi.value);if(Number.isFinite(v))grade=Math.min(100,Math.max(0,v));}
  }else if(current.id==='for'||current.id==='while'){
    const ll=$('loopLimit');if(ll&&ll.value!==''){const v=Number(ll.value);if(Number.isFinite(v))labState.loopLimit=Math.min(6,Math.max(1,Math.round(v)));}
  }else if(current.id==='function'){
    const fi=$('functionInput');if(fi&&fi.value!==''){const v=Number(fi.value);if(Number.isFinite(v))labState.functionInput=Math.min(99,Math.max(0,v));}
  }else if(current.id==='list'){
    const lvi=$('listValuesInput'),lii=$('listIndexInput');
    if(lvi){
      const parsed=lvi.value.split(',').map(v=>v.trim()).filter(v=>v!=='').map(Number);
      if(parsed.length===4&&parsed.every(v=>Number.isFinite(v)))labState.listValues=parsed.map(v=>Math.max(-99,Math.min(999,v)));
    }
    if(lii&&lii.value!==''){
      const nextIdx=Number(lii.value);
      if(Number.isInteger(nextIdx)&&nextIdx>=0&&nextIdx<=3)labState.listIndex=nextIdx;
    }
  }else if(current.id==='debug'){
    const ft=$('fixToggle');if(ft)labState.fixed=!!ft.checked;
  }
}
function refreshLessonInputs(){
  syncLiveLessonInputs();
  render();
}
function selectLesson(id){const found=lessons.find(item=>item.id===id);if(!found)return;stopPlayback();current=found;stepIndex=0;renderNav();render();document.dispatchEvent(new CustomEvent('khatwa:lesson-change',{detail:{kind:'code',id:current.id}}));}
function setLanguage(next){isPaused=false;language=next;document.querySelectorAll('.lang').forEach(button=>{const on=button.dataset.lang===language;button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on));});render()}
function render(){
  const steps=getSteps();if(stepIndex>=steps.length)stepIndex=steps.length-1;const step=steps[stepIndex];$('lessonGroup').textContent=current.group;$('lessonTitle').textContent=current.title;$('lessonSub').textContent=current.subtitle;$('conceptNote').innerHTML=current.note;
  $('filename').textContent={python:'lesson.py',js:'lesson.js',java:'Lesson.java',cpp:'lesson.cpp'}[language];
  document.querySelectorAll('.lang').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.lang===language)));
  const activeLine=resolveActiveLine(step);
  const values={...labState,list0:labState.listValues[0],list1:labState.listValues[1],list2:labState.listValues[2],list3:labState.listValues[3],loopEndPython:labState.loopLimit+1,fixOp:labState.fixed?'+=':'='};
  const renderedLines=current[language].map(line=>line.replace('data-grade>82',`data-grade>${grade}`).replace(/data-value="([A-Za-z0-9]+)">[^<]*/g,(_,key)=>`data-value="${key}">${values[key]}`));
  const isIfLesson=current.id==='if';
  const code=renderedLines.map((line,index)=>`<div class="code-line ${activeLine===index?'current':''}">${isIfLesson?`<span class="line-marker" aria-hidden="true">${activeLine===index?'▶':''}</span>`:''}<span class="line-number">${index+1}</span>${line}</div>`).join('');
  $('codeContent').classList.toggle('collection-code', current.id === 'strings' || current.id === 'maps');
  $('codeContent').innerHTML=code;
  $('progressText').textContent=`${String(lessons.indexOf(current)+1).padStart(2,'0')} / ${String(lessons.length).padStart(2,'0')}`; $('progressBar').style.width=`${(lessons.indexOf(current)+1)/lessons.length*100}%`;
  $('stepExplanation').textContent=step.msg;$('stepCounter').textContent=`الخطوة ${stepIndex+1} من ${steps.length}`;$('stepTrack').innerHTML=steps.map((_,i)=>`<i class="step-pip ${i<stepIndex?'done':''} ${i===stepIndex?'current':''}"></i>`).join('');
  const sourceRow=$('codeContent').querySelector('.current');
  if(sourceRow)sourceRow.setAttribute('aria-current','step');
  $('activeSourceLine').textContent=sourceRow?(isIfLesson?T2(`▶ السطر ${activeLine+1}`,`▶ Line ${activeLine+1}`):T2(`السطر ${activeLine+1}`,`Line ${activeLine+1}`)):'';
  $('runState').textContent=timer?'قيد التشغيل':stepIndex===steps.length-1?'اكتمل المثال':isPaused?T2('متوقف مؤقتاً','Paused'):'جاهز';$('runState').classList.toggle('running',!!timer);document.body.classList.toggle('is-playing',!!timer);document.body.style.setProperty('--step-speed',`${$('speed').value}ms`);
  const visualCard=$('stage')?.closest('.visual-card');
  if(visualCard)visualCard.classList.toggle('is-if-trace',isIfLesson);
  const workspace=$('lessonWorkspace');
  if(workspace)workspace.classList.toggle('is-if-trace',isIfLesson);
  renderScene(step,activeLine,renderedLines[activeLine]||'');
  if($('promptText'))$('promptText').textContent=flowDescription();
  document.dispatchEvent(new CustomEvent('khatwa:inputs-change',{detail:{lessonId:current.id}}));
}
function node(label,value,accent=''){return `<div class="node ${accent}"><span class="node-label">${label}</span><strong>${value}</strong></div>`}
function arrow(active=true){return `<span class="flow-arrow ${active?'active':''}">›</span>`}
function terminal(lines,label='OUTPUT'){return `<div class="terminal"><div class="terminal-label"><span>${label}</span><span aria-hidden="true">● ● ●</span></div><span class="terminal-output">${lines}</span></div>`}
function collectionScene(step) {
  const isText = current.id === 'strings';
  const entries = isText ? Object.entries(Array.from(step.word)) : Object.entries(step.points);
  const cells = entries.map(([key, value]) => {
    let mark = '';
    if (isText && (step.scene === 'count' || (step.scene === 'select' && key === '0'))) mark = '✓';
    if (!isText && key === 'Ali' && ['select', 'add'].includes(step.scene)) mark = T2('قراءة', 'Read');
    if (!isText && key === 'Noor' && step.scene === 'add') mark = T2('جديد', 'New');
    return `<div class="array-cell${mark ? ' marked' : ''}"><small>${key}</small><b>${value}</b><span>${mark}</span></div>`;
  }).join('');
  const values = isText ? { word: step.word, first: step.first, size: step.size } : { ali: step.ali };
  const variables = Object.entries(values).filter(([, value]) => value !== null)
    .map(([name, value]) => `<span class="stat-pill" dir="ltr">${name} = ${value}</span>`).join('');
  return `<div class="scene-content collection-scene"><div class="loop-label" dir="ltr">${isText ? 'word' : 'points'}</div><div class="array-row" dir="ltr">${cells}</div><div class="collection-vars">${variables}</div>${terminal(step.output ?? '', T2('الناتج', 'Output'))}</div>`;
}

function renderScene(step,activeLine=0,activeLineHtml=''){
  let inside='';const i=stepIndex;
  if(current.id==='io'){
    const prompt=i===0?'<span class="cursor"></span>':esc(userName);
    const output=i>=2?`&gt; Hello, ${esc(userName)}!`:'&gt; waiting…';
    inside=`<div class="scene-content"><div class="scene-caption">INPUT → PROCESS → OUTPUT</div><div class="scene-explainer">${node('USER',prompt,'blue')}${arrow(i>=1)}<div class="motion-line"></div>${arrow(i>=2)}${node('PROGRAM','name','mint')}</div><div class="decision-controls" style="margin-top:18px"><label for="nameInput">جرّب اسمك</label><input id="nameInput" class="name-input" value="${esc(userName)}" maxlength="18"><button class="mini-btn" id="nameApply" type="button">تطبيق</button></div>${terminal(output)}</div>`;
  } else if(current.id==='data'){
    const TY={python:['str','int','bool'],js:['string','number','boolean'],java:['String','int','boolean'],cpp:['std::string','int','bool']}[language];const values=[['name','"Ali"',TY[0],i>=0],['score','92',TY[1],i>=1],['passed',boolText(true),TY[2],i>=2]];
    inside=`<div class="scene-content"><div class="scene-caption">VALUES ENTER PROGRAM MEMORY</div><div class="data-rack">${values.map(([name,value,type,on],idx)=>`<div class="data-box ${on&&idx===i?'active':''}"><label>${name}</label><b>${value}</b><span class="type-tag">${type}</span></div>`).join('')}</div></div>`;
  } else if(current.id==='operators'){
    inside=`<div class="scene-content"><div class="scene-caption">VALUES → OPERATION → RESULT</div><div class="operator-equation"><div class="operand ${i>=1?'moving':''}">${labState.operandA}</div><span class="operator">+</span><div class="operand ${i>=1?'moving':''}">${labState.operandB}</div>${arrow(i>=1)}${i>=1?`<div class="result-orb">${labState.operandA+labState.operandB}</div>`:''}</div>${i>=2?`<span class="compare-badge">${labState.operandA+labState.operandB} &gt; ${labState.threshold}&nbsp;&nbsp; → &nbsp;&nbsp; ${boolText(labState.operandA+labState.operandB>labState.threshold)}</span>`:''}<div class="decision-controls operator-controls"><label for="operandA">العدد الأول</label><input id="operandA" type="number" min="0" max="99" value="${labState.operandA}"><label for="operandB">الثاني</label><input id="operandB" type="number" min="0" max="99" value="${labState.operandB}"><label for="threshold">المقارنة</label><input id="threshold" type="number" min="0" max="99" value="${labState.threshold}"></div></div>`;
  } else if(current.id==='if'){
    const truth=grade>=50,chosen=step.branch==='if'||step.branch==='else',cmp=step.comparison||{evaluated:false,expr:`${grade} >= 50`,result:null,text:'—'},vars=step.vars||[];
    const dirArrow=isEn()?'→':'←';
    const varsHtml=vars.map(v=>{
      const stateCls=v.changed?'is-changed':v.pending?'is-pending':'is-steady';
      const badgeText=v.changed?`● ${T2('تغيّر','Changed')}`:v.pending?`… ${T2('لم يُفحص','Pending')}`:`— ${T2('ثابت','Unchanged')}`;
      const toneCls=v.tone==='true'?'is-true':v.tone==='false'?'is-false':'';
      const toneMark=v.tone==='true'?'✓ ':v.tone==='false'?'✗ ':'';
      const body=v.changed
        ? `<div class="if-var-diff"><span class="if-val-slot"><small>${T2('قبل','Before')}</small><b dir="ltr">${esc(v.before)}</b></span><span class="if-diff-arrow" aria-hidden="true">${dirArrow}</span><span class="if-val-slot is-after ${toneCls}"><small>${T2('بعد','After')}</small><b dir="ltr">${toneMark}${esc(v.after)}</b></span></div>`
        : `<div class="if-var-steady"><span class="if-val-slot ${toneCls}"><small>${v.pending?T2('القيمة','Value'):T2('القيمة الحالية','Current')}</small><b dir="ltr">${toneMark}${esc(v.after)}</b></span></div>`;
      return `<div class="if-var-card ${stateCls}" data-var="${v.id}"><div class="if-var-head"><span class="if-var-name" dir="ltr">${esc(v.name)}</span><span class="if-state-badge ${stateCls}">${badgeText}</span></div><div class="if-var-body">${body}</div></div>`;
    }).join('');
    const gateStatus=cmp.evaluated
      ? `<span class="if-gate-result ${cmp.result?'is-true':'is-false'}">${cmp.result?`✓ ${T2('صحيح','True')}`:`✗ ${T2('خطأ','False')}`} <span dir="ltr">(${esc(cmp.text)})</span></span>`
      : `<span class="if-gate-result is-pending">… ${T2('لم يُفحص بعد','Not checked yet')}</span>`;
    const ifRouteState=chosen?(truth?'is-executed':'is-skipped'):'is-pending';
    const elseRouteState=chosen?(!truth?'is-executed':'is-skipped'):'is-pending';
    const ifBadge=chosen?(truth?`✓ ${T2('نُفِّذ','Executed')}`:`— ${T2('لم يُنفَّذ','Skipped')}`):`… ${T2('بانتظار','Waiting')}`;
    const elseBadge=chosen?(!truth?`✓ ${T2('نُفِّذ','Executed')}`:`— ${T2('لم يُنفَّذ','Skipped')}`):`… ${T2('بانتظار','Waiting')}`;
    const hasOut=step.output!==null&&step.output!==undefined;
    const termBadge=hasOut?`✓ ${T2('طُبع الآن','Printed')}`:`— ${T2('لا ناتج بعد','No output yet')}`;
    const termBody=hasOut
      ? `<span class="if-term-value">&gt; ${esc(step.output)}</span>`
      : `<span class="if-term-placeholder">${T2('— لا يظهر الناتج قبل سطر الطباعة','— No output before the print line')}</span>`;
    inside=`<div class="scene-content if-trace-scene">
      <div class="if-exec-bar" aria-label="${T2('السطر المنفَّذ حالياً','Currently executed line')}">
        <div class="if-exec-meta"><span class="if-section-tag"><span aria-hidden="true">▶</span> ${T2('السطر المنفَّذ','Executed line')}</span><span class="if-line-pill">${T2(`السطر ${activeLine+1}`,`Line ${activeLine+1}`)}</span></div>
        <div class="if-exec-code" dir="ltr">${activeLineHtml.trim()}</div>
      </div>
      <div class="if-state-grid" aria-label="${T2('المتغيّرات والمقارنة','Variables and comparison')}">${varsHtml}</div>
      <div class="decision-wrap if-decision-wrap">
        <div class="decision-gate if-decision-gate"><span class="if-gate-expr" dir="ltr">${esc(cmp.expr)}</span>${gateStatus}</div>
        <div class="decision-routes if-decision-routes">
          <div class="route if-route ${ifRouteState} ${chosen&&truth?'active':''}"><div class="if-route-head"><span class="if-route-name">if · ${boolText(true)}</span><span class="if-route-status">${ifBadge}</span></div><span class="if-route-action" dir="ltr">"Pass"</span><small class="if-route-note">${T2('نجاح','Pass')}</small></div>
          <div class="route if-route ${elseRouteState} ${chosen&&!truth?'active false-route':''}"><div class="if-route-head"><span class="if-route-name">else · ${boolText(false)}</span><span class="if-route-status">${elseBadge}</span></div><span class="if-route-action" dir="ltr">"Try again"</span><small class="if-route-note">${T2('محاولة أخرى','Try again')}</small></div>
        </div>
      </div>
      <div class="terminal if-terminal ${hasOut?'is-printed':'is-empty'}"><div class="terminal-label"><span>${T2('الناتج','OUTPUT')}</span><span class="if-out-badge ${hasOut?'is-printed':'is-empty'}">${termBadge}</span></div><span class="terminal-output">${termBody}</span></div>
      <div class="decision-controls if-grade-controls">
        <div class="if-grade-slider-row"><label for="gradeInput">${T2('غيّر الدرجة','Change the grade')}</label><input id="gradeInput" type="range" min="0" max="100" value="${grade}"><strong>${grade}</strong></div>
        <div class="if-grade-presets" role="group" aria-label="${T2('درجات سريعة للتجربة','Quick grade values')}"><button type="button" class="mini-btn if-grade-preset ${grade===49?'is-active':''}" data-grade-preset="49" aria-pressed="${grade===49}">49</button><button type="button" class="mini-btn if-grade-preset ${grade===50?'is-active':''}" data-grade-preset="50" aria-pressed="${grade===50}">50</button><button type="button" class="mini-btn if-grade-preset ${grade===82?'is-active':''}" data-grade-preset="82" aria-pressed="${grade===82}">82</button></div>
      </div>
    </div>`;
  } else if(current.id==='for'){
    const val=step.i||0, complete=step.scene==='end';const left=val?7+((val-1)/Math.max(1,labState.loopLimit-1))*86:7;
    inside=`<div class="scene-content"><div class="scene-caption">LOOP ITERATIONS · RANGE 1 TO ${labState.loopLimit}</div><div class="loop-visual"><div class="loop-label">FOR EACH VALUE OF i</div><div class="loop-track"><span class="loop-trail"></span><span class="loop-cursor" style="left:${complete?94:left}%"></span>${Array.from({length:labState.loopLimit},(_,idx)=>idx+1).map(n=>`<div class="loop-stop ${val===n?'current':''} ${val>n||complete?'visited':''}">${n}</div>`).join('')}</div><div class="loop-stats"><span class="stat-pill">current i <b>${val||'—'}</b></span><span class="stat-pill">repetitions <b>${val||0} / ${labState.loopLimit}</b></span></div>${terminal((val||complete)?Array.from({length:complete?labState.loopLimit:Math.min(val,labState.loopLimit)},(_,n)=>n+1).join('\n&gt; '):'&gt; waiting…')}<div class="decision-controls"><label for="loopLimit">عدد التكرارات (1–6)</label><input id="loopLimit" type="number" min="1" max="6" value="${labState.loopLimit}"></div></div></div>`;
  } else if(current.id==='while'){
    const n=step.n||1, stopped=step.scene==='stop', printed=getSteps().slice(0,i+1).filter(item=>item.scene==='print').map(item=>item.n);
    inside=`<div class="scene-content"><div class="scene-caption">WHILE THE CONDITION IS TRUE</div><div class="while-wheel"><div class="wheel-counter">${n}</div></div><div class="loop-stats"><span class="stat-pill">count <b>${n}</b></span><span class="stat-pill">count ≤ ${labState.loopLimit} <b style="color:${stopped?'var(--amber)':'var(--olive)'}">${boolText(!stopped)}</b></span></div>${terminal(printed.length?printed.join('\n&gt; '):'&gt; waiting…')}<div class="decision-controls"><label for="loopLimit">كرّر إلى العدد</label><input id="loopLimit" type="number" min="1" max="6" value="${labState.loopLimit}"></div></div>`;
  } else if(current.id==='function'){
    const result=i>=2, doubled=labState.functionInput*2;inside=`<div class="scene-content"><div class="scene-caption">CALL → PROCESS → RETURN</div><div class="function-box"><span class="arg-token">${labState.functionInput}</span><strong>${language==='java'||language==='cpp'?'twice':'double'}(number)</strong><span>number × 2</span><span class="return-token">${result?doubled:'return'}</span></div><div class="loop-stats"><span class="stat-pill">argument <b>${labState.functionInput}</b></span>${result?`<span class="stat-pill">answer <b>${doubled}</b></span>`:''}</div><div class="decision-controls"><label for="functionInput">جرّب قيمة</label><input id="functionInput" type="number" min=0 max=99 value="${labState.functionInput}"></div></div>`;
  } else if(current.id==='debug'){
    const f=labState.fixed,run=f?[4,13,15]:[4,9,2],exp=[4,13,15],prices=[4,9,2];
    const rows=i>=2?`<table class="trace-table"><thead><tr><th>p</th><th>total</th><th>${T2('المتوقع','expected')}</th></tr></thead><tbody>${prices.map((p,k)=>`<tr class="${run[k]===exp[k]?'ok':'bad'}"><td>${p}</td><td>${run[k]}</td><td>${exp[k]}</td></tr>`).join('')}</tbody></table>`:'';
    inside=`<div class="scene-content"><div class="scene-caption">EXPECTED vs ACTUAL</div><div class="scene-explainer">${node('EXPECTED','15','blue')}${arrow(i>=1)}${node('ACTUAL',i>=1?(f?15:2):'?',i>=1&&!f?'':'mint')}</div>${rows}${i>=1?terminal(`&gt; ${f?15:2}`):''}<div class="decision-controls"><label for="fixToggle" class="check-label"><input id="fixToggle" type="checkbox" ${f?'checked':''}> ${T2('فعّل الإصلاح: استخدم += بدل =','Apply the fix: use += instead of =')}</label></div></div>`;
  } else if (step.scene === 'practice') {
    const prev = getSteps()[i - 1]?.values || {};
    const boxes = Object.entries(step.values).map(([key, value]) =>
      '<div class="data-box ' + (Object.is(prev[key], value) ? '' : 'active') + '"><label dir="ltr">' + esc(key) +
      '</label><b dir="ltr">' + esc(typeof value === 'boolean' ? boolText(value) : value) + '</b></div>').join('');
    const printable = language === 'python' ? step.output?.replace(/\b(?:true|false)\b/g, m => m === 'true' ? 'True' : 'False') : step.output;
    inside = '<div class="scene-content"><div class="scene-caption">' + T2('القيم في هذه الخطوة','VALUES AT THIS STEP') +
      '</div><div class="data-rack">' + boxes + '</div>' + (printable != null ? terminal(esc(printable)) : '') + '</div>';
  } else if (current.id === 'strings' || current.id === 'maps') {
    inside = collectionScene(step);
  } else {
    const chosen=labState.listIndex, active=i>=1?chosen:-1;const values=labState.listValues;inside=`<div class="scene-content"><div class="scene-caption">COLLECTION · INDEX STARTS AT ZERO</div><div class="loop-label">scores[index]</div><div class="array-row">${values.map((n,index)=>`<div class="array-cell ${active===index?'selected':''}"><small>${index}</small><b>${n}</b></div>`).join('')}</div>${i>=1?`<div class="array-pointer">index ${chosen} ↓ selected value = ${values[chosen]}</div>`:'<div class="scene-note">غيّر القيم والفهرس وجرّب</div>'}${i>=2?terminal(`&gt; ${values[chosen]}`):''}<div class="decision-controls list-controls"><label for="listValuesInput">القيم (4 أعداد)</label><input id="listValuesInput" value="${values.join(', ')}" aria-label="أدخل أربعة أعداد مفصولة بفواصل"><label for="listIndexInput">الفهرس</label><input id="listIndexInput" type="number" min="0" max="3" value="${chosen}"><button class="mini-btn" id="listApply" type="button">تطبيق</button></div></div>`;
  }
  const stage=$('stage');
  const targets='.node strong,.stat-pill b,.wheel-counter,.array-cell.selected b,.trace-table tbody tr,.terminal-output,.data-box.active,.operand,.result-orb,.compare-badge,.decision-gate,.route.active,.loop-stop.current,.arg-token,.return-token,.if-var-card.is-changed,.if-exec-code';
  const previous=stage.firstElementChild;
  const before=previous?.dataset.lesson===current.id
    ? Array.from(previous.querySelectorAll(targets),element=>element.textContent)
    : [];
  const cursorPosition=previous?.dataset.lesson===current.id
    ? previous.querySelector('.loop-cursor')?.style.left : '';
  const controls=document.activeElement?.closest('.decision-controls');
  if(previous?.dataset.lesson===current.id&&controls&&stage.contains(controls)){
    const template=document.createElement('template');
    template.innerHTML=inside;
    let replacement=template.content.querySelector('.decision-controls');
    if(replacement){
      const readout=controls.querySelector('strong');
      if(readout)readout.textContent=replacement.querySelector('strong')?.textContent||'';
      const range=controls.querySelector('#gradeInput');
      if(range&&current.id==='if')range.value=String(grade);
      controls.querySelectorAll('.if-grade-preset').forEach(btn=>{
        const on=Number(btn.dataset.gradePreset)===grade;
        btn.classList.toggle('is-active',on);
        btn.setAttribute('aria-pressed',String(on));
      });
      for(let retained=controls;retained!==previous;retained=retained.parentElement){
        while(retained.previousSibling)retained.previousSibling.remove();
        while(retained.nextSibling)retained.nextSibling.remove();
        while(replacement.previousSibling)retained.before(replacement.parentNode.firstChild);
        retained.after(...Array.from(replacement.parentNode.childNodes).slice(1));
        replacement=replacement.parentNode;
        if(replacement.nodeType===Node.DOCUMENT_FRAGMENT)break;
      }
      previous.dataset.step=stepIndex;
    }
  }else{
    stage.innerHTML=`<div class="scene" data-lesson="${current.id}" data-step="${stepIndex}">${inside}</div>`;
  }
  const cursor=stage.querySelector('.loop-cursor');
  if(cursor&&cursorPosition&&cursorPosition!==cursor.style.left){
    cursor.style.setProperty('--previous-position',cursorPosition);
    cursor.classList.add('loop-cursor-moved');
  }
  stage.querySelectorAll(targets).forEach((element,index)=>{
    if(element.textContent!==before[index])element.classList.add('step-value-changed');
  });
  const fixToggle=$('fixToggle');if(fixToggle)fixToggle.onchange=()=>{labState.fixed=fixToggle.checked;render()};
  for(const id of ['gradeInput','operandA','operandB','threshold','loopLimit','functionInput']){
    const input=$(id);
    if(input)input.oninput=refreshLessonInputs;
  }
  stage.querySelectorAll('.if-grade-preset').forEach(btn=>{
    btn.onclick=()=>{
      const nextVal=Number(btn.dataset.gradePreset);
      if(!Number.isFinite(nextVal))return;
      grade=Math.min(100,Math.max(0,nextVal));
      const gi=$('gradeInput');if(gi)gi.value=String(grade);
      render();
    };
  });
  const listValuesEl=$('listValuesInput'),listIndexEl=$('listIndexInput');
  if(listValuesEl)listValuesEl.oninput=refreshLessonInputs;
  if(listIndexEl)listIndexEl.oninput=refreshLessonInputs;
  const listApply=$('listApply');if(listApply)listApply.onclick=()=>{const parsed=$('listValuesInput').value.split(',').map(v=>Number(v.trim()));const nextIndex=Number($('listIndexInput').value);if(parsed.length===4&&parsed.every(v=>Number.isFinite(v))&&Number.isInteger(nextIndex)&&nextIndex>=0&&nextIndex<=3){labState.listValues=parsed.map(v=>Math.max(-99,Math.min(999,v)));labState.listIndex=nextIndex;stepIndex=0;render()}else{$('toast').textContent='أدخل أربعة أعداد وفهرسًا من 0 إلى 3';$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2200)}};
  const nameInputEl=$('nameInput');if(nameInputEl){nameInputEl.oninput=refreshLessonInputs;nameInputEl.onkeydown=e=>{if(e.key==='Enter')$('nameApply')?.click()};}
  const nameApply=$('nameApply');if(nameApply)nameApply.onclick=()=>{userName=$('nameInput').value.trim()||randomName();render()};
}
function stopPlayback(){isPaused=false;if(timer){clearInterval(timer);timer=null}document.body.classList.remove('is-playing');$('playBtn').innerHTML='▶ <span>شغّل الحركة</span>';}
function nextStep(){isPaused=false;const steps=getSteps();if(stepIndex<steps.length-1){stepIndex++;render()}else{$('runState').textContent='اكتمل المثال'}}
function play(){
  if(timer){stopPlayback();isPaused=current.id==='if';render();return}
  isPaused=false;
  const steps=getSteps();
  if(stepIndex>=steps.length-1)stepIndex=0;
  $('playBtn').innerHTML='Ⅱ <span>إيقاف</span>';
  timer=setInterval(()=>{
    const currentSteps=getSteps();
    if(stepIndex>=currentSteps.length-1){stopPlayback();render();return}
    stepIndex++;
    if(stepIndex>=currentSteps.length-1){stopPlayback();}
    render();
  },Number($('speed').value));
  render();
}
function flowDescription(){
  syncLiveLessonInputs();
  const lessonTitle = document.documentElement.lang === 'en' ? (current.titleEn ?? current.title) : current.title;
  const templates={
    ...Object.fromEntries(lessons.filter(l => l.sampleOutput).map(l => [l.id, 'Visualize the example step by step. Show the final output: ' + l.sampleOutput])),
    strings: "Index the four letters of Code from 0 to 3. Read C at index 0, count four letters, then join Code and Lab and print CodeLab.",
    maps: "Show Ali with value 2. Read Ali into ali, add Noor with value 3 while retaining Ali, then print the saved value 2.",
    io:`A user types the name “${userName}” into a simple input field. The value travels as a glowing token into a program memory box named name. The program combines it with “Hello,” and reveals “Hello, ${userName}!” in a terminal. Show the sequence input → processing → output.`,
    data:'Animate three values entering separate memory boxes: the text “Ali” into name, the number 92 into score, and the boolean True into passed. Show each value as a distinct data token, then label the types string, integer, and boolean.',
    operators:`Show two number tokens, ${labState.operandA} and ${labState.operandB}, moving into a plus operator. They combine into ${labState.operandA+labState.operandB}. Then compare the result with ${labState.threshold}; resolve to ${labState.operandA+labState.operandB>labState.threshold?'True':'False'}.`,
    if:`Show a decision gate labeled “grade ≥ 50?”. The input value is ${grade}; therefore the condition is ${grade>=50?'true':'false'}. Move a glowing marker only through the ${grade>=50?'TRUE / IF / Pass':'FALSE / ELSE / Try again'} branch; keep the other branch dim.`,
    for:`Visualize a for loop visiting exactly ${labState.loopLimit} tiles from 1 to ${labState.loopLimit}. A glowing marker moves in order and each value appears in a terminal. Stop after ${labState.loopLimit}; do not add ${labState.loopLimit+1}.`,
    while:`Visualize a while loop with condition count ≤ ${labState.loopLimit}. Start at 1, print each count through ${labState.loopLimit}, increment each time, then stop at ${labState.loopLimit+1} when the condition becomes false.`,
    function:`Show a function module named double(number). Send ${labState.functionInput} into it, multiply by 2, then return ${labState.functionInput*2} to a variable named answer.`,
    debug:`Show three price tokens 4, 9 and 2 entering a loop. A variable named total ${labState.fixed?'accumulates 4, then 13, then 15 using +=; the final output 15 matches the expected value 15, shown with a green check':'is replaced on every pass: 4, then 9, then 2; the final output 2 does not match the expected value 15, and the mismatch is highlighted'}. Label the three steps expected, actual, and trace.`,
    list:`Show a list with indices 0–3 and values ${labState.listValues.join(', ')}. Move a pointer to index ${labState.listIndex}, select ${labState.listValues[labState.listIndex]}, and pass it to a terminal.`,
  };
  return `Create a polished 8-second 16:9 educational motion-graphics clip explaining the programming concept “${lessonTitle}”.\n\nVisual style: precise 2D motion design, deep navy background, restrained teal and cyan highlights, clean geometric shapes, smooth eased movement, clear spacing, one continuous scene, no camera shake, no watermark.\n\nSequence: ${templates[current.id] ?? current.subtitle}\n\nAccuracy: preserve the described order and exact values. Use only the labels and numbers specified. Keep text short and clean; do not invent code, steps, values, or extra objects. No voiceover or music.`;
}
function showPrompt(){const card=$('promptCard');if(card)card.hidden=false;if($('promptText'))$('promptText').textContent=flowDescription();document.dispatchEvent(new CustomEvent('khatwa:inputs-change',{detail:{lessonId:current.id}}));}
async function copyPrompt(){syncLiveLessonInputs();const text=flowDescription();if($('promptText'))$('promptText').textContent=text;try{await navigator.clipboard.writeText(text)}catch(error){const temp=document.createElement('textarea');temp.value=text;temp.style.position='fixed';temp.style.opacity='0';document.body.appendChild(temp);temp.select();document.execCommand('copy');temp.remove()}$('toast').textContent='نُسخ نص المشهد — الصقه في Google Flow';$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2200);document.dispatchEvent(new CustomEvent('khatwa:flow-copied',{detail:{lessonId:current.id,text}}))}

$('playBtn').addEventListener('click',play);$('stepBtn').addEventListener('click',()=>{stopPlayback();nextStep()});$('resetBtn').addEventListener('click',()=>{stopPlayback();stepIndex=0;render()});if($('flowBtn'))$('flowBtn').addEventListener('click',showPrompt);$('copyBtn').addEventListener('click',copyPrompt);$('speed').addEventListener('change',()=>{if(timer){stopPlayback();play()}});document.querySelectorAll('.lang').forEach(button=>button.addEventListener('click',()=>setLanguage(button.dataset.lang)));
renderNav();render();
