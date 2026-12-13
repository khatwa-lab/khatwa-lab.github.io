/* خُطوة — محرّك التحليل الساكن لـ Python وبناء مخطط مسار التنفيذ (يعمل داخل Web Worker بدون تنفيذ أي كود) */
(function khatwaExecWorkerFactory(globalScope, parserChannel) {
  'use strict';

  /* ---------- الميزانيات متعدّدة الأبعاد (بدون حدّ ثابت 800 سطر وبدون اقتطاع صامت) ---------- */
  const BUDGETS = Object.freeze({
    MAX_INPUT_BYTES: 524288,      // 512 KB UTF-8
    MAX_LINE_CHARS: 1000,         // أقصى طول للسطر الفيزيائي الواحد
    MAX_TOKENS: 60000,            // ميزانية الرموز المعجمية
    MAX_AST_NODES: 12000,         // ميزانية عُقد الشجرة النحوية
    MAX_NESTING_DEPTH: 24,        // أقصى عمق تداخل للكتل والتعابير
    MAX_CHART_NODES: 450,         // أقصى عدد عُقد في المخطط الواحد المرئي
    MAX_CHART_EDGES: 700,         // أقصى عدد أسهم في المخطط الواحد المرئي
    SOFT_PROGRESS_MS: 120,        // إظهار شريط التقدّم وزر الإلغاء
    WATCHDOG_MS: 1500,            // مهلة الحماية القصوى للمحرّك
    FIRST_PAINT_NODES: 60,        // الدفعة الأولى للرسم الفوري
    BATCH_NODES_PER_FRAME: 75     // دفعات الرسم التدريجي عبر requestAnimationFrame
  });

  /* ---------- الأمثلة التمهيدية الأربعة للمبتدئين ---------- */
  const STARTER_EXAMPLES = Object.freeze([
    {
      id: 'vars-io',
      num: '01',
      title: { ar: 'المتغيرات والإخراج', en: 'Variables & Output' },
      desc: {
        ar: 'تخزين القيم وحساب المجموع ثم طباعته خطوةً بخطوة.',
        en: 'Store values, compute a total, and print the result step by step.'
      },
      code: [
        '# 01 - المتغيرات والإخراج (Variables & Output)',
        'student = "سارة"',
        'quiz_one = 42',
        'quiz_two = 48',
        'total = quiz_one + quiz_two',
        'print("المجموع:", student, total)'
      ].join('\n')
    },
    {
      id: 'branch-grade',
      num: '02',
      title: { ar: 'قرار النجاح if / else', en: 'Pass or Retry if / else' },
      desc: {
        ar: 'تفرّع المسار حسب الشرط مع مسارات نعم / لا وعقدة الالتقاء.',
        en: 'Branch execution with if / elif / else conditions and merge paths.'
      },
      code: [
        '# 02 - الشروط وتفرّع المسار (if / elif / else)',
        'grade = 78',
        'if grade >= 85:',
        '    badge = "امتياز"',
        '    print(badge)',
        'elif grade >= 50:',
        '    badge = "ناجح"',
        '    print(badge)',
        'else:',
        '    badge = "حاول مرة أخرى"',
        '    print(badge)',
        'print("انتهى التقييم")'
      ].join('\n')
    },
    {
      id: 'for-sum',
      num: '03',
      title: { ar: 'مجموع قائمة بحلقة for', en: 'Sum with a for Loop' },
      desc: {
        ar: 'التكرار على عناصر قائمة مع شرط داخلي وسهم العودة للحلقة.',
        en: 'Iterate through list items with an inner filter and loop back-edge.'
      },
      code: [
        '# 03 - حلقة for مع شرط داخلي (for loop)',
        'prices = [15, 30, 10, 25]',
        'total = 0',
        'count = 0',
        'for price in prices:',
        '    if price >= 15:',
        '        total += price',
        '        count += 1',
        'print("العناصر المختارة:", count)',
        'print("الإجمالي:", total)'
      ].join('\n')
    },
    {
      id: 'def-while',
      num: '04',
      title: { ar: 'دالة بسيطة def + while', en: 'Simple Function def + while' },
      desc: {
        ar: 'تعريف دالة في حاوية مستقلة قابلة للطي مع حلقة while.',
        en: 'Define a reusable function container alongside a while loop.'
      },
      code: [
        '# 04 - دالة def مع حلقة while (Function & Loop)',
        'def double_points(points):',
        '    bonus = points * 2',
        '    return bonus',
        '',
        'level = 1',
        'score = 0',
        'while level <= 3:',
        '    score += double_points(level)',
        '    level += 1',
        'print("النقاط النهائية:", score)'
      ].join('\n')
    }
  ]);

  /* ---------- أدوات مساعدة لحساب الحجم والأسطر وتنسيق النطاقات ---------- */
  function utf8ByteLength(str) {
    const s = String(str || '');
    if (typeof TextEncoder === 'function') {
      return new TextEncoder().encode(s).length;
    }
    let bytes = 0;
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code <= 0x7f) bytes += 1;
      else if (code <= 0x7ff) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff) { bytes += 4; i++; }
      else bytes += 3;
    }
    return bytes;
  }

  function splitNormalizedLines(sourceText) {
    const norm = String(sourceText || '').replace(/\r\n?/g, '\n');
    return { norm, lines: norm.split('\n') };
  }

  function computeCoverage(totalLines, analyzedStart, analyzedEnd) {
    if (totalLines <= 0) {
      return { totalLines: 0, isScoped: false, analyzedLines: 0, excludedLines: 0, analyzedRanges: [], excludedRanges: [] };
    }
    const s = Math.max(1, Math.min(totalLines, analyzedStart));
    const e = Math.max(s, Math.min(totalLines, analyzedEnd));
    const analyzedRanges = [{ startLine: s, endLine: e }];
    const excludedRanges = [];
    if (s > 1) excludedRanges.push({ startLine: 1, endLine: s - 1 });
    if (e < totalLines) excludedRanges.push({ startLine: e + 1, endLine: totalLines });
    const analyzedLines = e - s + 1;
    const excludedLines = totalLines - analyzedLines;
    return {
      totalLines,
      isScoped: excludedRanges.length > 0,
      analyzedLines,
      excludedLines,
      analyzedRanges,
      excludedRanges
    };
  }

  /* ---------- إشارات التشخيص المهيكلة (budget | syntax | unsupported) ---------- */
  function makeDiagnostic(category, code, line, col, ar, en, hintAr, hintEn, extra) {
    return Object.assign({
      category,
      code,
      line: Math.max(1, line || 1),
      col: Math.max(1, col || 1),
      messageAr: ar,
      messageEn: en,
      hintAr: hintAr || '',
      hintEn: hintEn || ''
    }, extra || {});
  }

  class ParseAbort extends Error {
    constructor(diagnostic) {
      super(diagnostic.messageEn);
      this.diagnostic = diagnostic;
    }
  }

  function throwSyntax(code, line, col, ar, en, hintAr, hintEn) {
    throw new ParseAbort(makeDiagnostic(
      'syntax',
      code,
      line,
      col,
      ar,
      en,
      hintAr || 'راجع علامات الترقيم والمسافات البادئة في هذا السطر.',
      hintEn || 'Check punctuation, brackets, and indentation on this line.'
    ));
  }

  function throwUnsupported(constructName, arLabel, line, col, hintAr, hintEn) {
    throw new ParseAbort(makeDiagnostic(
      'unsupported',
      'UNSUPPORTED_CONSTRUCT',
      line,
      col,
      `صياغة Python صحيحة لكنها خارج نطاق الإصدار الأول (v1): «${arLabel}» في السطر ${line}.`,
      `Valid Python construct not yet visualized in Execution View v1: "${constructName}" on line ${line}.`,
      hintAr || 'يدعم الإصدار الأول المتغيرات، العمليات، print/input، الشروط if/elif/else، حلقات for/while، ودوال def/return البسيطة.',
      hintEn || 'Execution View v1 supports assignments, expressions, print/input, if/elif/else, for/while loops, and top-level def/return.',
      { construct: constructName, constructAr: arLabel }
    ));
  }

  function throwBudget(code, line, col, measured, limit, ar, en, hintAr, hintEn) {
    throw new ParseAbort(makeDiagnostic(
      'budget',
      code,
      line,
      col,
      ar,
      en,
      hintAr || 'اختر دالة محددة أو منطقة أصغر من محدّد النطاق لعرض مخطط واضح وسريع.',
      hintEn || 'Select a single function or narrower top-level region in the Scope Picker to visualize it cleanly.',
      { measured, limit }
    ));
  }

  /* ---------- المسح السريع لهيكل الملف (scanOutline) بدون اقتطاع صامت ---------- */
  const REGION_SOFT_LINES = 95;
  const CONTINUATION_CLAUSE_RE = /^(elif\b|else\s*:|except\b|finally\s*:|case\b)/;

  function scanLineLexState(line, state, maxScanChars) {
    const len = Math.min(line.length, maxScanChars);
    let i = 0;
    while (i < len) {
      if (state.inTriple) {
        const q = state.inTriple;
        if (line[i] === '\\') { i += 2; continue; }
        if (line.slice(i, i + 3) === q) {
          state.inTriple = null;
          i += 3;
          continue;
        }
        i++;
        continue;
      }
      const ch = line[i];
      if (ch === '#') break;
      if (ch === '"' || ch === "'") {
        const triple = line.slice(i, i + 3);
        if (triple === '"""' || triple === "'''") {
          state.inTriple = triple;
          i += 3;
          continue;
        }
        const quote = ch;
        i++;
        while (i < len) {
          if (line[i] === '\\') { i += 2; continue; }
          if (line[i] === quote) { i++; break; }
          i++;
        }
        continue;
      }
      if (ch === '(' || ch === '[' || ch === '{') state.parenDepth++;
      else if (ch === ')' || ch === ']' || ch === '}') state.parenDepth = Math.max(0, state.parenDepth - 1);
      i++;
    }
    const trimmedRight = line.replace(/\s+$/, '');
    state.backslashCont = !state.inTriple && trimmedRight.endsWith('\\');
  }

  function scanOutline(sourceText, customBudgets) {
    const budgets = Object.assign({}, BUDGETS, customBudgets || {});
    const { lines } = splitNormalizedLines(sourceText);
    const totalLines = lines.length;
    const units = [];
    const lexState = { inTriple: null, parenDepth: 0, backslashCont: false };

    let currentUnit = null;
    let pendingDecoratorsStart = null;
    let firstLongLine = null;

    function closeCurrentUnit(upToLine) {
      if (!currentUnit) return;
      if (upToLine && upToLine >= currentUnit.startLine) {
        currentUnit.endLine = Math.max(currentUnit.endLine, upToLine);
      }
      currentUnit.lineCount = currentUnit.endLine - currentUnit.startLine + 1;
      units.push(currentUnit);
      currentUnit = null;
    }

    for (let idx = 0; idx < totalLines; idx++) {
      const lineNo = idx + 1;
      const line = lines[idx];
      if (!firstLongLine && line.length > budgets.MAX_LINE_CHARS) {
        firstLongLine = { line: lineNo, length: line.length };
      }

      const isContinuation = lexState.inTriple !== null || lexState.parenDepth > 0 || lexState.backslashCont;
      const trimmed = line.trim();
      const isBlankOrComment = !isContinuation && (trimmed === '' || trimmed.startsWith('#'));

      if (!isContinuation && !isBlankOrComment) {
        let indentCols = 0;
        while (indentCols < line.length && (line[indentCols] === ' ' || line[indentCols] === '\t')) {
          indentCols++;
        }

        if (indentCols === 0) {
          if (trimmed.startsWith('@')) {
            if (pendingDecoratorsStart === null) {
              closeCurrentUnit();
              pendingDecoratorsStart = lineNo;
            }
          } else {
            const fnMatch = trimmed.match(/^(?:async\s+)?def\s+([A-Za-z_\u0080-\uFFFF][A-Za-z0-9_\u0080-\uFFFF]*)\s*\(([^)]*)\)/);
            const sigMatch = !fnMatch ? trimmed.match(/^(?:async\s+)?def\s+([A-Za-z_\u0080-\uFFFF][A-Za-z0-9_\u0080-\uFFFF]*)/) : null;
            if (fnMatch || sigMatch) {
              closeCurrentUnit();
              const fnName = (fnMatch ? fnMatch[1] : sigMatch[1]);
              const rawParams = fnMatch ? fnMatch[2].trim() : '...';
              const shortParams = rawParams.length > 34 ? rawParams.slice(0, 31) + '...' : rawParams;
              const startL = pendingDecoratorsStart !== null ? pendingDecoratorsStart : lineNo;
              pendingDecoratorsStart = null;
              currentUnit = {
                id: `fn-${fnName}-${startL}`,
                kind: 'function',
                name: fnName,
                signature: `def ${fnName}(${shortParams})`,
                labelAr: `الدالة ${fnName}(${shortParams})`,
                labelEn: `def ${fnName}(${shortParams})`,
                startLine: startL,
                endLine: lineNo,
                codeLines: 1
              };
            } else {
              const startL = pendingDecoratorsStart !== null ? pendingDecoratorsStart : lineNo;
              pendingDecoratorsStart = null;
              const isContClause = CONTINUATION_CLAUSE_RE.test(trimmed);
              if (currentUnit && currentUnit.kind === 'function') {
                closeCurrentUnit();
              } else if (
                currentUnit &&
                currentUnit.kind === 'region' &&
                !isContClause &&
                (lineNo - currentUnit.startLine >= REGION_SOFT_LINES)
              ) {
                closeCurrentUnit();
              }

              if (!currentUnit) {
                currentUnit = {
                  id: `region-${startL}`,
                  kind: 'region',
                  name: `lines_${startL}`,
                  signature: `Top-level (${startL})`,
                  labelAr: `تعليمات المستوى الأعلى`,
                  labelEn: `Top-level statements`,
                  startLine: startL,
                  endLine: lineNo,
                  codeLines: 1
                };
              } else {
                currentUnit.endLine = lineNo;
                currentUnit.codeLines++;
              }
            }
          }
        } else if (currentUnit) {
          currentUnit.endLine = lineNo;
          currentUnit.codeLines++;
        } else {
          currentUnit = {
            id: `region-${lineNo}`,
            kind: 'region',
            name: `lines_${lineNo}`,
            signature: `Block (${lineNo})`,
            labelAr: `كتلة كود`,
            labelEn: `Code block`,
            startLine: lineNo,
            endLine: lineNo,
            codeLines: 1
          };
        }
      } else if (isContinuation && currentUnit) {
        currentUnit.endLine = lineNo;
      }

      scanLineLexState(line, lexState, budgets.MAX_LINE_CHARS + 64);
    }

    if (pendingDecoratorsStart !== null && !currentUnit) {
      currentUnit = {
        id: `region-${pendingDecoratorsStart}`,
        kind: 'region',
        name: `lines_${pendingDecoratorsStart}`,
        signature: `Decorator (${pendingDecoratorsStart})`,
        labelAr: `تعليمات المستوى الأعلى`,
        labelEn: `Top-level statements`,
        startLine: pendingDecoratorsStart,
        endLine: totalLines,
        codeLines: 1
      };
    }
    closeCurrentUnit();

    units.forEach(u => {
      if (u.kind === 'region') {
        u.labelAr = `تعليمات المستوى الأعلى (الأسطر ${u.startLine}–${u.endLine})`;
        u.labelEn = `Top-level statements (lines ${u.startLine}–${u.endLine})`;
      }
    });

    return {
      totalLines,
      units,
      functionsCount: units.filter(u => u.kind === 'function').length,
      regionsCount: units.filter(u => u.kind === 'region').length,
      firstLongLine
    };
  }

  function snapCustomRange(outline, reqStart, reqEnd) {
    const total = outline.totalLines || 1;
    let s = Math.max(1, Math.min(total, Math.floor(Number(reqStart) || 1)));
    let e = Math.max(1, Math.min(total, Math.floor(Number(reqEnd) || s)));
    if (s > e) { const tmp = s; s = e; e = tmp; }
    if (!outline.units || !outline.units.length) {
      return { startLine: s, endLine: e, snapped: false, labelAr: `الأسطر ${s}–${e}`, labelEn: `Lines ${s}–${e}` };
    }
    const overlapping = outline.units.filter(u => u.endLine >= s && u.startLine <= e);
    if (!overlapping.length) {
      let nearest = outline.units[0];
      let bestDist = Infinity;
      for (const u of outline.units) {
        const dist = Math.min(Math.abs(u.startLine - s), Math.abs(u.endLine - s));
        if (dist < bestDist) { bestDist = dist; nearest = u; }
      }
      return {
        startLine: nearest.startLine,
        endLine: nearest.endLine,
        snapped: nearest.startLine !== s || nearest.endLine !== e,
        unitId: nearest.id,
        labelAr: nearest.kind === 'function' ? `${nearest.labelAr} (الأسطر ${nearest.startLine}–${nearest.endLine})` : nearest.labelAr,
        labelEn: nearest.kind === 'function' ? `${nearest.labelEn} (lines ${nearest.startLine}–${nearest.endLine})` : nearest.labelEn
      };
    }
    const first = overlapping[0];
    const last = overlapping[overlapping.length - 1];
    const snapped = first.startLine !== s || last.endLine !== e;
    if (overlapping.length === 1) {
      return {
        startLine: first.startLine,
        endLine: first.endLine,
        snapped,
        unitId: first.id,
        labelAr: first.kind === 'function' ? `${first.labelAr} (الأسطر ${first.startLine}–${first.endLine})` : first.labelAr,
        labelEn: first.kind === 'function' ? `${first.labelEn} (lines ${first.startLine}–${first.endLine})` : first.labelEn
      };
    }
    return {
      startLine: first.startLine,
      endLine: last.endLine,
      snapped,
      unitId: null,
      labelAr: `منطقة مخصّصة متكاملة (الأسطر ${first.startLine}–${last.endLine})`,
      labelEn: `Custom complete region (lines ${first.startLine}–${last.endLine})`
    };
  }

  /* ---------- المحلّل المعجمي لـ Python (INDENT / DEDENT / NEWLINE / الأقواس / السلاسل) ---------- */
  const KEYWORDS = new Set([
    'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await',
    'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except',
    'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is',
    'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return',
    'try', 'while', 'with', 'yield'
  ]);

  const THREE_CHAR_OPS = new Set(['//=', '**=', '<<=', '>>=', '...']);
  const TWO_CHAR_OPS = new Set([
    '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', ':=',
    '==', '!=', '<=', '>=', '//', '**', '<<', '>>', '->'
  ]);
  const ONE_CHAR_OPS = new Set([
    '+', '-', '*', '/', '%', '&', '|', '^', '~', '<', '>', '=',
    '(', ')', '[', ']', '{', '}', ',', ':', '.', ';', '@'
  ]);
  const OPEN_TO_CLOSE = { '(': ')', '[': ']', '{': '}' };
  const CLOSE_TO_OPEN = { ')': '(', ']': '[', '}': '{' };

  function isIdStart(ch) {
    if (!ch) return false;
    const c = ch.charCodeAt(0);
    return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c >= 0x80;
  }

  function isIdPart(ch) {
    if (!ch) return false;
    const c = ch.charCodeAt(0);
    return isIdStart(ch) || (c >= 48 && c <= 57);
  }

  function isDigit(ch) {
    if (!ch) return false;
    const c = ch.charCodeAt(0);
    return c >= 48 && c <= 57;
  }

  function tokenizePython(sliceLines, lineOffset, budgets) {
    for (let idx = 0; idx < sliceLines.length; idx++) {
      if (sliceLines[idx].length > budgets.MAX_LINE_CHARS) {
        const actualLine = lineOffset + idx + 1;
        throwBudget(
          'MAX_LINE_CHARS',
          actualLine,
          budgets.MAX_LINE_CHARS + 1,
          sliceLines[idx].length,
          budgets.MAX_LINE_CHARS,
          `السطر ${actualLine} يحتوي على ${sliceLines[idx].length} حرفاً (الحدّ الأقصى للسطر الواحد: ${budgets.MAX_LINE_CHARS} حرف).`,
          `Line ${actualLine} has ${sliceLines[idx].length} characters (single-line budget: ${budgets.MAX_LINE_CHARS} chars).`,
          'قسّم السطر الطويل أو تجنّب لصق ملف مضغوط في سطر واحد.',
          'Wrap the long line across multiple lines instead of pasting minified single-line data.'
        );
      }
    }

    const src = sliceLines.join('\n');
    const len = src.length;
    const tokens = [];
    const indentStack = [0];
    const bracketStack = [];
    let indentChar = null; // ' ' أو '\t' لمنع خلط المسافات مع الجدولة
    let i = 0;
    let line = lineOffset + 1;
    let col = 1;
    let atLogicalLineStart = true;

    function pushToken(type, value, tLine, tCol) {
      tokens.push({ type, value, line: tLine, col: tCol });
      if (tokens.length > budgets.MAX_TOKENS) {
        throwBudget(
          'MAX_TOKENS',
          tLine,
          tCol,
          tokens.length,
          budgets.MAX_TOKENS,
          `تجاوز الكود ميزانية الرموز المعجمية (${budgets.MAX_TOKENS.toLocaleString()} رمز).`,
          `Input exceeded the token budget (${budgets.MAX_TOKENS.toLocaleString()} tokens).`
        );
      }
    }

    while (i < len) {
      if (atLogicalLineStart && bracketStack.length === 0) {
        let indentWidth = 0;
        let sawSpace = false;
        let sawTab = false;
        const lineStartIdx = i;

        while (i < len && (src[i] === ' ' || src[i] === '\t')) {
          if (src[i] === ' ') { sawSpace = true; indentWidth += 1; }
          else { sawTab = true; indentWidth += 1; }
          i++;
          col++;
        }

        if (i >= len || src[i] === '\n' || src[i] === '#') {
          if (i < len && src[i] === '#') {
            while (i < len && src[i] !== '\n') { i++; col++; }
          }
          if (i < len && src[i] === '\n') {
            i++;
            line++;
            col = 1;
          }
          atLogicalLineStart = true;
          continue;
        }

        if (sawSpace && sawTab) {
          const mixCol = (i - lineStartIdx);
          throwSyntax(
            'MIXED_TABS_SPACES',
            line,
            mixCol,
            `خلط غير مسموح بين المسافات وزر Tab في بداية السطر ${line}.`,
            `Inconsistent use of tabs and spaces in indentation on line ${line}.`,
            'استخدم 4 مسافات فقط للمحاذاة في جميع الأسطر.',
            'Use spaces consistently (4 spaces per indentation level).'
          );
        }

        if (indentWidth > 0) {
          const thisChar = sawTab ? '\t' : ' ';
          if (indentChar === null) {
            indentChar = thisChar;
          } else if (indentChar !== thisChar) {
            throwSyntax(
              'MIXED_TABS_SPACES',
              line,
              1,
              `تعارض في نوع المسافة البادئة (Tab مقابل مسافات) في السطر ${line}.`,
              `Inconsistent indentation character (tabs vs. spaces) on line ${line}.`,
              'وحّد المسافات البادئة باستخدام المسافات العادية في كامل الكود.',
              'Normalize all indentation to spaces across the snippet.'
            );
          }
        }

        const topIndent = indentStack[indentStack.length - 1];
        if (indentWidth > topIndent) {
          indentStack.push(indentWidth);
          if (indentStack.length - 1 > budgets.MAX_NESTING_DEPTH) {
            throwBudget(
              'MAX_NESTING_DEPTH',
              line,
              col,
              indentStack.length - 1,
              budgets.MAX_NESTING_DEPTH,
              `تجاوز الكود أقصى عمق تداخل مسموح (${budgets.MAX_NESTING_DEPTH} مستوى) عند السطر ${line}.`,
              `Nesting depth exceeded the maximum budget (${budgets.MAX_NESTING_DEPTH} levels) on line ${line}.`
            );
          }
          pushToken('INDENT', indentWidth, line, 1);
        } else if (indentWidth < topIndent) {
          while (indentStack.length > 1 && indentStack[indentStack.length - 1] > indentWidth) {
            indentStack.pop();
            pushToken('DEDENT', indentWidth, line, 1);
          }
          if (indentStack[indentStack.length - 1] !== indentWidth) {
            throwSyntax(
              'INVALID_DEDENT',
              line,
              indentWidth + 1,
              `مستوى الإزاحة في السطر ${line} لا يطابق أي كتلة خارجية سابقة.`,
              `Unindent on line ${line} does not match any outer indentation level.`,
              'تأكّد أن عدد المسافات البادئة يطابق بداية الكتلة الأعلى تماماً.',
              'Align this line exactly with the matching outer block header.'
            );
          }
        }
        atLogicalLineStart = false;
      }

      if (i >= len) break;
      const ch = src[i];

      if (ch === ' ' || ch === '\t') {
        i++;
        col++;
        continue;
      }

      if (ch === '#') {
        while (i < len && src[i] !== '\n') { i++; col++; }
        continue;
      }

      if (ch === '\\') {
        const bsLine = line, bsCol = col;
        i++;
        col++;
        while (i < len && (src[i] === ' ' || src[i] === '\t')) { i++; col++; }
        if (i < len && src[i] === '\n') {
          i++;
          line++;
          col = 1;
          continue;
        }
        throwSyntax(
          'BAD_LINE_CONTINUATION',
          bsLine,
          bsCol,
          `محرف غير متوقّع بعد شرطة متابعة السطر (\\) في السطر ${bsLine}.`,
          `Unexpected character after line continuation backslash (\\) on line ${bsLine}.`
        );
      }

      if (ch === '\n') {
        const nlLine = line, nlCol = col;
        i++;
        line++;
        col = 1;
        if (bracketStack.length === 0) {
          if (tokens.length > 0 && tokens[tokens.length - 1].type !== 'NEWLINE' && tokens[tokens.length - 1].type !== 'INDENT') {
            pushToken('NEWLINE', '\n', nlLine, nlCol);
          }
          atLogicalLineStart = true;
        }
        continue;
      }

      /* سلاسل نصية مع بادئة اختيارية f / r / b / u */
      let strPrefixLen = 0;
      if (/[fFrRbBuU]/.test(ch)) {
        if (i + 1 < len && (src[i + 1] === '"' || src[i + 1] === "'")) {
          strPrefixLen = 1;
        } else if (
          i + 2 < len &&
          /^(fr|rf|br|rb)$/i.test(src.slice(i, i + 2)) &&
          (src[i + 2] === '"' || src[i + 2] === "'")
        ) {
          strPrefixLen = 2;
        }
      }

      if (ch === '"' || ch === "'" || strPrefixLen > 0) {
        const startIdx = i;
        const sLine = line, sCol = col;
        i += strPrefixLen;
        col += strPrefixLen;
        const quoteChar = src[i];
        const isTriple = src.slice(i, i + 3) === quoteChar.repeat(3);
        const delim = isTriple ? quoteChar.repeat(3) : quoteChar;
        i += delim.length;
        col += delim.length;
        let closed = false;

        while (i < len) {
          if (src[i] === '\\') {
            i++;
            col++;
            if (i < len) {
              if (src[i] === '\n') { line++; col = 1; }
              else { col++; }
              i++;
            }
            continue;
          }
          if (isTriple) {
            if (src.slice(i, i + 3) === delim) {
              i += 3;
              col += 3;
              closed = true;
              break;
            }
            if (src[i] === '\n') {
              i++;
              line++;
              col = 1;
              continue;
            }
            i++;
            col++;
          } else {
            if (src[i] === '\n') {
              break;
            }
            if (src[i] === quoteChar) {
              i++;
              col++;
              closed = true;
              break;
            }
            i++;
            col++;
          }
        }

        if (!closed) {
          throwSyntax(
            'UNCLOSED_STRING',
            sLine,
            sCol,
            `سلسلة نصية غير مغلقة بدأت في السطر ${sLine}، العمود ${sCol}.`,
            `Unclosed string literal starting at line ${sLine}, column ${sCol}.`,
            `أغلق النص بعلامة ${delim} المطابقة.`,
            `Add the matching closing ${delim} quote.`
          );
        }

        pushToken('STRING', src.slice(startIdx, i), sLine, sCol);
        continue;
      }

      /* الأعداد */
      if (isDigit(ch) || (ch === '.' && i + 1 < len && isDigit(src[i + 1]))) {
        const nStart = i, nLine = line, nCol = col;
        if (ch === '0' && i + 1 < len && /[xXoObB]/.test(src[i + 1])) {
          const baseChar = src[i + 1].toLowerCase();
          i += 2; col += 2;
          const validRe = baseChar === 'x' ? /[0-9a-fA-F_]/ : baseChar === 'o' ? /[0-7_]/ : /[01_]/;
          let digits = 0;
          while (i < len && validRe.test(src[i])) {
            if (src[i] !== '_') digits++;
            i++; col++;
          }
          const rawNum = src.slice(nStart, i);
          if (digits === 0 || rawNum.endsWith('_') || rawNum.includes('__')) {
            throwSyntax('INVALID_NUMBER', nLine, nCol, `صيغة عددية غير صحيحة «${rawNum}» في السطر ${nLine}.`, `Invalid numeric literal "${rawNum}" on line ${nLine}.`);
          }
          pushToken('NUMBER', rawNum, nLine, nCol);
          continue;
        }

        let sawDot = false;
        while (i < len && (isDigit(src[i]) || src[i] === '_')) { i++; col++; }
        if (i < len && src[i] === '.') {
          sawDot = true;
          i++; col++;
          while (i < len && (isDigit(src[i]) || src[i] === '_')) { i++; col++; }
        }
        if (i < len && (src[i] === 'e' || src[i] === 'E')) {
          i++; col++;
          if (i < len && (src[i] === '+' || src[i] === '-')) { i++; col++; }
          let expDigits = 0;
          while (i < len && (isDigit(src[i]) || src[i] === '_')) {
            if (isDigit(src[i])) expDigits++;
            i++; col++;
          }
          if (expDigits === 0) {
            throwSyntax('INVALID_NUMBER', nLine, nCol, `أسّ علمي ناقص في العدد عند السطر ${nLine}.`, `Incomplete exponent in numeric literal on line ${nLine}.`);
          }
        }
        const rawNum = src.slice(nStart, i);
        if (rawNum.endsWith('_') || rawNum.includes('__') || rawNum === '.' || (sawDot && rawNum.includes('._'))) {
          throwSyntax('INVALID_NUMBER', nLine, nCol, `صيغة عددية غير صحيحة «${rawNum}» في السطر ${nLine}.`, `Invalid numeric literal "${rawNum}" on line ${nLine}.`);
        }
        pushToken('NUMBER', rawNum, nLine, nCol);
        continue;
      }

      /* المعرّفات والكلمات المفتاحية */
      if (isIdStart(ch)) {
        const idStart = i, idLine = line, idCol = col;
        while (i < len && isIdPart(src[i])) { i++; col++; }
        const word = src.slice(idStart, i);
        pushToken(KEYWORDS.has(word) ? 'KEYWORD' : 'NAME', word, idLine, idCol);
        continue;
      }

      /* المعاملات والفواصل والأقواس */
      const three = src.slice(i, i + 3);
      if (THREE_CHAR_OPS.has(three)) {
        pushToken('OP', three, line, col);
        i += 3; col += 3;
        continue;
      }
      const two = src.slice(i, i + 2);
      if (TWO_CHAR_OPS.has(two)) {
        pushToken('OP', two, line, col);
        i += 2; col += 2;
        continue;
      }
      if (ONE_CHAR_OPS.has(ch)) {
        if (OPEN_TO_CLOSE[ch]) {
          bracketStack.push({ ch, expected: OPEN_TO_CLOSE[ch], line, col });
          if (bracketStack.length > budgets.MAX_NESTING_DEPTH) {
            throwBudget(
              'MAX_NESTING_DEPTH',
              line,
              col,
              bracketStack.length,
              budgets.MAX_NESTING_DEPTH,
              `تجاوز تداخل الأقواس الحدّ الأقصى (${budgets.MAX_NESTING_DEPTH}) في السطر ${line}.`,
              `Bracket nesting exceeded the maximum depth (${budgets.MAX_NESTING_DEPTH}) on line ${line}.`
            );
          }
        } else if (CLOSE_TO_OPEN[ch]) {
          if (!bracketStack.length) {
            throwSyntax(
              'UNMATCHED_BRACKET',
              line,
              col,
              `قوس إغلاق غير مطابق «${ch}» في السطر ${line}، العمود ${col}.`,
              `Unmatched closing bracket "${ch}" at line ${line}, column ${col}.`
            );
          }
          const top = bracketStack.pop();
          if (top.expected !== ch) {
            throwSyntax(
              'MISMATCHED_BRACKET',
              line,
              col,
              `قوس الإغلاق «${ch}» في السطر ${line} لا يطابق «${top.ch}» المفتوح في السطر ${top.line}.`,
              `Closing bracket "${ch}" on line ${line} does not match "${top.ch}" opened on line ${top.line}.`
            );
          }
        }
        pushToken('OP', ch, line, col);
        i++; col++;
        continue;
      }

      throwSyntax(
        'ILLEGAL_CHARACTER',
        line,
        col,
        `محرف غير صالح في Python «${ch}» عند السطر ${line}، العمود ${col}.`,
        `Invalid character "${ch}" in Python source at line ${line}, column ${col}.`
      );
    }

    if (bracketStack.length > 0) {
      const open = bracketStack[bracketStack.length - 1];
      throwSyntax(
        'UNCLOSED_BRACKET',
        open.line,
        open.col,
        `القوس «${open.ch}» المفتوح في السطر ${open.line}، العمود ${open.col} لم يُغلق قبل نهاية الكود.`,
        `Unclosed "${open.ch}" opened at line ${open.line}, column ${open.col} (expected "${open.expected}").`
      );
    }

    if (tokens.length > 0 && tokens[tokens.length - 1].type !== 'NEWLINE' && tokens[tokens.length - 1].type !== 'DEDENT') {
      pushToken('NEWLINE', '\n', line, col);
    }
    while (indentStack.length > 1) {
      indentStack.pop();
      pushToken('DEDENT', 0, line, 1);
    }
    pushToken('EOF', '', line, col);
    return tokens;
  }

  /* ---------- المحلّل النحوي التنازلي لـ Python v1 وبناء FlowIR ---------- */
  const AUG_ASSIGN_OPS = new Set(['+=', '-=', '*=', '/=', '//=', '%=']);
  const UNSUPPORTED_AUG_OPS = new Set(['**=', '&=', '|=', '^=', '<<=', '>>=']);

  function parsePythonTokens(tokens, sliceLines, lineOffset, budgets) {
    let pos = 0;
    let astNodes = 0;

    function bumpAst(line, col) {
      astNodes++;
      if (astNodes > budgets.MAX_AST_NODES) {
        throwBudget(
          'MAX_AST_NODES',
          line,
          col,
          astNodes,
          budgets.MAX_AST_NODES,
          `تجاوز الكود ميزانية الشجرة النحوية (${budgets.MAX_AST_NODES.toLocaleString()} عقدة).`,
          `Input exceeded the AST node budget (${budgets.MAX_AST_NODES.toLocaleString()} AST nodes).`
        );
      }
    }

    function peek(offset) {
      return tokens[Math.min(tokens.length - 1, pos + (offset || 0))];
    }

    function advance() {
      const t = tokens[pos];
      if (pos < tokens.length - 1) pos++;
      return t;
    }

    function isKw(tok, word) {
      return tok.type === 'KEYWORD' && tok.value === word;
    }

    function isOp(tok, sym) {
      return tok.type === 'OP' && tok.value === sym;
    }

    function expectOp(sym, code, ar, en) {
      const t = peek();
      if (!isOp(t, sym)) {
        throwSyntax(code || 'EXPECTED_TOKEN', t.line, t.col, ar || `متوقّع «${sym}» في السطر ${t.line}.`, en || `Expected "${sym}" at line ${t.line}, column ${t.col}.`);
      }
      return advance();
    }

    function expectKw(word, code, ar, en) {
      const t = peek();
      if (!isKw(t, word)) {
        throwSyntax(code || 'EXPECTED_KEYWORD', t.line, t.col, ar || `متوقّع الكلمة المفتاحية «${word}» في السطر ${t.line}.`, en || `Expected keyword "${word}" at line ${t.line}, column ${t.col}.`);
      }
      return advance();
    }

    function skipNewlines() {
      while (peek().type === 'NEWLINE') advance();
    }

    function formatTokensRange(startIdx, endIdxExclusive) {
      if (endIdxExclusive <= startIdx) return '';
      let out = '';
      const noSpaceAfter = new Set(['(', '[', '{', '.', '~']);
      const noSpaceBefore = new Set([')', ']', '}', ',', ':', '.', ';']);
      for (let k = startIdx; k < endIdxExclusive; k++) {
        const cur = tokens[k];
        if (cur.type === 'NEWLINE' || cur.type === 'INDENT' || cur.type === 'DEDENT' || cur.type === 'EOF') continue;
        const prev = k > startIdx ? tokens[k - 1] : null;
        if (out.length > 0 && prev) {
          const prevVal = prev.value;
          const curVal = cur.value;
          const tightCallOrIdx = (curVal === '(' || curVal === '[') && (prev.type === 'NAME' || prevVal === ')' || prevVal === ']');
          const unaryPrev = (prevVal === '+' || prevVal === '-') && (k - 1 === startIdx || ['(', '[', '{', ',', ':', '=', '+=', '-=', '*=', '/=', '//=', '%=', '==', '!=', '<', '<=', '>', '>=', 'and', 'or', 'not', 'in', 'return'].includes(tokens[k - 2] ? tokens[k - 2].value : ''));
          if (!noSpaceAfter.has(prevVal) && !noSpaceBefore.has(curVal) && !tightCallOrIdx && !unaryPrev) {
            out += ' ';
          }
        }
        out += cur.value;
      }
      return out.trim();
    }

    /* ---------- تحليل التعابير (مع رصد التعابير غير المدعومة بدقّة) ---------- */
    function parseExpression(depth) {
      if (depth > budgets.MAX_NESTING_DEPTH) {
        const t = peek();
        throwBudget('MAX_NESTING_DEPTH', t.line, t.col, depth, budgets.MAX_NESTING_DEPTH, `تجاوز عمق تداخل التعابير الحدّ الأقصى (${budgets.MAX_NESTING_DEPTH}).`, `Expression nesting exceeded maximum budget (${budgets.MAX_NESTING_DEPTH}).`);
      }
      const startPos = pos;
      const node = parseDisjunction(depth + 1);

      if (isOp(peek(), ':=')) {
        const w = peek();
        throwUnsupported(':= (walrus operator)', 'عامل الإسناد التعبيري :=', w.line, w.col);
      }

      if (isKw(peek(), 'if')) {
        const ifTok = advance();
        parseDisjunction(depth + 1);
        expectKw(
          'else',
          'MISSING_TERNARY_ELSE',
          `التعبير الشرطي المختصر في السطر ${ifTok.line} يتطلّب كلمة «else».`,
          `Conditional expression on line ${ifTok.line} requires an "else" clause.`
        );
        parseExpression(depth + 1);
        throwUnsupported(
          'inline if / else expression',
          'التعبير الشرطي السطري (x if cond else y)',
          ifTok.line,
          ifTok.col,
          'اكتب الشرط بصيغة كتلة if / else متعدّدة الأسطر ليظهر تفرّع المسار بوضوح في المخطط.',
          'Rewrite as a multi-line if / else block so both execution branches appear in the flowchart.'
        );
      }

      return Object.assign({}, node, {
        text: formatTokensRange(startPos, pos),
        endLine: tokens[Math.max(startPos, pos - 1)].line
      });
    }

    function parseDisjunction(depth) {
      let left = parseConjunction(depth);
      while (isKw(peek(), 'or')) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseConjunction(depth);
        left = { kind: 'Binary', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parseConjunction(depth) {
      let left = parseInversion(depth);
      while (isKw(peek(), 'and')) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseInversion(depth);
        left = { kind: 'Binary', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parseInversion(depth) {
      if (isKw(peek(), 'not')) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseInversion(depth + 1);
        return { kind: 'Unary', assignable: false, startLine: op.line };
      }
      return parseComparison(depth);
    }

    function isCompStart() {
      const t = peek();
      if (t.type === 'OP' && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) return true;
      if (isKw(t, 'in') || isKw(t, 'is')) return true;
      if (isKw(t, 'not') && isKw(peek(1), 'in')) return true;
      return false;
    }

    function parseComparison(depth) {
      let left = parseBitOr(depth);
      while (isCompStart()) {
        const t = advance();
        bumpAst(t.line, t.col);
        if (t.value === 'not') advance(); // not in
        else if (t.value === 'is' && isKw(peek(), 'not')) advance(); // is not
        parseBitOr(depth);
        left = { kind: 'Compare', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parseBitOr(depth) {
      let left = parseBitXor(depth);
      while (isOp(peek(), '|')) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseBitXor(depth);
        left = { kind: 'Binary', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parseBitXor(depth) {
      let left = parseBitAnd(depth);
      while (isOp(peek(), '^')) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseBitAnd(depth);
        left = { kind: 'Binary', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parseBitAnd(depth) {
      let left = parseShift(depth);
      while (isOp(peek(), '&')) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseShift(depth);
        left = { kind: 'Binary', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parseShift(depth) {
      let left = parseSum(depth);
      while (isOp(peek(), '<<') || isOp(peek(), '>>')) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseSum(depth);
        left = { kind: 'Binary', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parseSum(depth) {
      let left = parseTerm(depth);
      while (isOp(peek(), '+') || isOp(peek(), '-')) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseTerm(depth);
        left = { kind: 'Binary', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parseTerm(depth) {
      let left = parseFactor(depth);
      while (peek().type === 'OP' && ['*', '/', '//', '%', '@'].includes(peek().value)) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseFactor(depth);
        left = { kind: 'Binary', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parseFactor(depth) {
      if (peek().type === 'OP' && ['+', '-', '~'].includes(peek().value)) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseFactor(depth + 1);
        return { kind: 'Unary', assignable: false, startLine: op.line };
      }
      return parsePower(depth);
    }

    function parsePower(depth) {
      let left = parsePostfix(depth);
      if (isOp(peek(), '**')) {
        const op = advance();
        bumpAst(op.line, op.col);
        parseFactor(depth + 1);
        left = { kind: 'Binary', assignable: false, startLine: left.startLine };
      }
      return left;
    }

    function parsePostfix(depth) {
      let atom = parseAtom(depth);
      while (true) {
        if (isOp(peek(), '(')) {
          const openTok = advance();
          bumpAst(openTok.line, openTok.col);
          if (!isOp(peek(), ')')) {
            parseCallArgs(depth + 1);
          }
          expectOp(')', 'EXPECTED_CLOSE_PAREN', `متوقّع «)» لإغلاق استدعاء الدالة في السطر ${peek().line}.`, `Expected ")" to close function call at line ${peek().line}.`);
          atom = {
            kind: 'Call',
            calleeName: atom.kind === 'Name' ? atom.name : null,
            assignable: false,
            startLine: atom.startLine
          };
        } else if (isOp(peek(), '[')) {
          const openTok = advance();
          bumpAst(openTok.line, openTok.col);
          if (isOp(peek(), ']')) {
            throwSyntax('EMPTY_SUBSCRIPT', openTok.line, openTok.col, `فهرسة فارغة غير صالحة «[]» في السطر ${openTok.line}.`, `Empty subscript "[]" is not valid at line ${openTok.line}.`);
          }
          parseSliceList(depth + 1);
          expectOp(']', 'EXPECTED_CLOSE_BRACKET', `متوقّع «]» في السطر ${peek().line}.`, `Expected "]" at line ${peek().line}.`);
          atom = { kind: 'Subscript', assignable: true, startLine: atom.startLine };
        } else if (isOp(peek(), '.')) {
          advance();
          const attr = peek();
          if (attr.type !== 'NAME') {
            throwSyntax('EXPECTED_ATTR_NAME', attr.line, attr.col, `متوقّع اسم خاصية أو دالة بعد «.» في السطر ${attr.line}.`, `Expected attribute name after "." at line ${attr.line}, column ${attr.col}.`);
          }
          advance();
          bumpAst(attr.line, attr.col);
          atom = { kind: 'Attribute', assignable: true, startLine: atom.startLine };
        } else {
          break;
        }
      }
      return atom;
    }

    function parseCallArgs(depth) {
      while (true) {
        if (isOp(peek(), '**') || isOp(peek(), '*')) {
          advance();
          parseExpression(depth + 1);
        } else if (peek().type === 'NAME' && isOp(peek(1), '=')) {
          advance();
          advance();
          parseExpression(depth + 1);
        } else {
          parseExpression(depth + 1);
          if (isKw(peek(), 'for') || isKw(peek(), 'async')) {
            const ct = peek();
            throwUnsupported('generator expression', 'تعبير المولّد (Generator Expression)', ct.line, ct.col);
          }
        }
        if (isOp(peek(), ',')) {
          advance();
          if (isOp(peek(), ')')) break;
        } else {
          break;
        }
      }
    }

    function parseSliceList(depth) {
      while (true) {
        if (isOp(peek(), ':')) {
          advance();
          if (!isOp(peek(), ':') && !isOp(peek(), ',') && !isOp(peek(), ']')) parseExpression(depth + 1);
          if (isOp(peek(), ':')) {
            advance();
            if (!isOp(peek(), ',') && !isOp(peek(), ']')) parseExpression(depth + 1);
          }
        } else {
          parseExpression(depth + 1);
          if (isOp(peek(), ':')) {
            advance();
            if (!isOp(peek(), ':') && !isOp(peek(), ',') && !isOp(peek(), ']')) parseExpression(depth + 1);
            if (isOp(peek(), ':')) {
              advance();
              if (!isOp(peek(), ',') && !isOp(peek(), ']')) parseExpression(depth + 1);
            }
          }
        }
        if (isOp(peek(), ',')) {
          advance();
          if (isOp(peek(), ']')) break;
        } else {
          break;
        }
      }
    }

    function parseAtom(depth) {
      const t = peek();

      if (isKw(t, 'lambda')) {
        throwUnsupported('lambda', 'الدالة المختصرة lambda', t.line, t.col);
      }
      if (isKw(t, 'await')) {
        throwUnsupported('await', 'التعبير غير المتزامن await', t.line, t.col);
      }
      if (isKw(t, 'yield')) {
        throwUnsupported('yield', 'تعبير المولّد yield', t.line, t.col);
      }

      if (t.type === 'NAME') {
        advance();
        bumpAst(t.line, t.col);
        return { kind: 'Name', name: t.value, assignable: true, startLine: t.line };
      }

      if (t.type === 'NUMBER') {
        advance();
        bumpAst(t.line, t.col);
        return { kind: 'Literal', assignable: false, startLine: t.line };
      }

      if (t.type === 'STRING') {
        advance();
        bumpAst(t.line, t.col);
        let onlyString = true;
        while (peek().type === 'STRING') {
          advance();
        }
        return { kind: 'StringLiteral', isDocstringCandidate: onlyString, assignable: false, startLine: t.line };
      }

      if (t.type === 'KEYWORD' && (t.value === 'True' || t.value === 'False' || t.value === 'None')) {
        advance();
        bumpAst(t.line, t.col);
        return { kind: 'Literal', assignable: false, startLine: t.line };
      }

      if (isOp(t, '...')) {
        advance();
        bumpAst(t.line, t.col);
        return { kind: 'Literal', assignable: false, startLine: t.line };
      }

      if (isOp(t, '(')) {
        advance();
        bumpAst(t.line, t.col);
        if (isOp(peek(), ')')) {
          advance();
          return { kind: 'Tuple', assignable: false, startLine: t.line };
        }
        if (isOp(peek(), '*')) {
          throwUnsupported('starred unpacking', 'تفكيك العناصر بـ *', peek().line, peek().col);
        }
        const first = parseExpression(depth + 1);
        if (isKw(peek(), 'for') || isKw(peek(), 'async')) {
          const ct = peek();
          throwUnsupported('generator expression', 'تعبير المولّد (Generator Expression)', ct.line, ct.col);
        }
        let isTuple = false;
        let allAssignable = !!first.assignable;
        while (isOp(peek(), ',')) {
          isTuple = true;
          advance();
          if (isOp(peek(), ')')) break;
          if (isOp(peek(), '*')) {
            throwUnsupported('starred unpacking', 'تفكيك العناصر بـ *', peek().line, peek().col);
          }
          const nxt = parseExpression(depth + 1);
          allAssignable = allAssignable && !!nxt.assignable;
        }
        expectOp(')', 'EXPECTED_CLOSE_PAREN', `متوقّع «)» في السطر ${peek().line}.`, `Expected ")" at line ${peek().line}.`);
        return { kind: isTuple ? 'Tuple' : first.kind, calleeName: isTuple ? null : first.calleeName, name: isTuple ? null : first.name, assignable: allAssignable, startLine: t.line };
      }

      if (isOp(t, '[')) {
        advance();
        bumpAst(t.line, t.col);
        if (isOp(peek(), ']')) {
          advance();
          return { kind: 'List', assignable: false, startLine: t.line };
        }
        if (isOp(peek(), '*')) {
          throwUnsupported('starred unpacking', 'تفكيك القوائم بـ *', peek().line, peek().col);
        }
        const first = parseExpression(depth + 1);
        if (isKw(peek(), 'for') || isKw(peek(), 'async')) {
          const ct = peek();
          throwUnsupported('list comprehension', 'تعبير استيعاب القائمة (List Comprehension)', ct.line, ct.col);
        }
        let allAssignable = !!first.assignable;
        while (isOp(peek(), ',')) {
          advance();
          if (isOp(peek(), ']')) break;
          if (isOp(peek(), '*')) {
            throwUnsupported('starred unpacking', 'تفكيك القوائم بـ *', peek().line, peek().col);
          }
          const nxt = parseExpression(depth + 1);
          allAssignable = allAssignable && !!nxt.assignable;
        }
        expectOp(']', 'EXPECTED_CLOSE_BRACKET', `متوقّع «]» في السطر ${peek().line}.`, `Expected "]" at line ${peek().line}.`);
        return { kind: 'List', assignable: allAssignable, startLine: t.line };
      }

      if (isOp(t, '{')) {
        advance();
        bumpAst(t.line, t.col);
        if (isOp(peek(), '}')) {
          advance();
          return { kind: 'Dict', assignable: false, startLine: t.line };
        }
        if (isOp(peek(), '**')) {
          advance();
          parseExpression(depth + 1);
        } else {
          parseExpression(depth + 1);
          if (isOp(peek(), ':')) {
            advance();
            parseExpression(depth + 1);
          }
        }
        if (isKw(peek(), 'for') || isKw(peek(), 'async')) {
          const ct = peek();
          throwUnsupported('dict/set comprehension', 'تعبير استيعاب القاموس أو المجموعة (Comprehension)', ct.line, ct.col);
        }
        while (isOp(peek(), ',')) {
          advance();
          if (isOp(peek(), '}')) break;
          if (isOp(peek(), '**')) {
            advance();
            parseExpression(depth + 1);
          } else {
            parseExpression(depth + 1);
            if (isOp(peek(), ':')) {
              advance();
              parseExpression(depth + 1);
            }
          }
        }
        expectOp('}', 'EXPECTED_CLOSE_BRACE', `متوقّع «}» في السطر ${peek().line}.`, `Expected "}" at line ${peek().line}.`);
        return { kind: 'Dict', assignable: false, startLine: t.line };
      }

      if (t.type === 'INDENT') {
        throwSyntax(
          'UNEXPECTED_INDENT',
          t.line,
          t.col,
          `إزاحة بادئة غير متوقّعة في بداية السطر ${t.line}.`,
          `Unexpected indentation at line ${t.line}.`,
          'أزل المسافات الزائدة في بداية هذا السطر إذا لم يكن تابعاً لكتلة سابقة منتهية بـ (:).',
          'Remove leading spaces on this line unless it belongs inside a block ending with ":".'
        );
      }

      const shown = t.type === 'NEWLINE' ? 'نهاية السطر' : t.type === 'EOF' ? 'نهاية الكود' : `«${t.value}»`;
      const shownEn = t.type === 'NEWLINE' ? 'end of line' : t.type === 'EOF' ? 'end of input' : `"${t.value}"`;
      throwSyntax(
        'EXPECTED_EXPRESSION',
        t.line,
        t.col,
        `تعبير برمجي ناقص أو غير صالح قبل ${shown} في السطر ${t.line}، العمود ${t.col}.`,
        `Expected a valid expression before ${shownEn} at line ${t.line}, column ${t.col}.`
      );
    }

    function parseExpressionList(depth) {
      const startPos = pos;
      if (isOp(peek(), '*')) {
        throwUnsupported('starred unpacking', 'تفكيك العناصر بـ *', peek().line, peek().col);
      }
      const first = parseExpression(depth);
      let isTuple = false;
      let allAssignable = !!first.assignable;
      while (isOp(peek(), ',')) {
        isTuple = true;
        advance();
        const nxtTok = peek();
        if (nxtTok.type === 'NEWLINE' || nxtTok.type === 'EOF' || isOp(nxtTok, '=') || isOp(nxtTok, ';') || isOp(nxtTok, ':') || isKw(nxtTok, 'in')) {
          break;
        }
        if (isOp(nxtTok, '*')) {
          throwUnsupported('starred unpacking', 'تفكيك العناصر بـ *', nxtTok.line, nxtTok.col);
        }
        const nxt = parseExpression(depth);
        allAssignable = allAssignable && !!nxt.assignable;
      }
      return {
        kind: isTuple ? 'Tuple' : first.kind,
        isTuple,
        calleeName: isTuple ? null : first.calleeName,
        isDocstringCandidate: !isTuple && !!first.isDocstringCandidate,
        assignable: allAssignable,
        text: formatTokensRange(startPos, pos),
        startLine: first.startLine,
        endLine: tokens[Math.max(startPos, pos - 1)].line
      };
    }

    /* ---------- تحليل الكتل والتعليمات ---------- */
    function isSoftMatchOrCaseKeyword(word) {
      const t = peek();
      if (t.type !== 'NAME' || t.value !== word) return false;
      const n1 = peek(1);
      if (!n1 || n1.type === 'NEWLINE' || n1.type === 'EOF') return false;
      if (n1.type === 'OP' && (n1.value === '=' || n1.value === '(' || n1.value === '[' || n1.value === '.' || AUG_ASSIGN_OPS.has(n1.value))) {
        if (n1.value !== '(') return false;
      }
      let k = pos + 1;
      let pDepth = 0;
      while (k < tokens.length) {
        const tk = tokens[k];
        if (tk.type === 'NEWLINE' || tk.type === 'EOF') return false;
        if (tk.type === 'OP') {
          if (tk.value === '(' || tk.value === '[' || tk.value === '{') pDepth++;
          else if (tk.value === ')' || tk.value === ']' || tk.value === '}') pDepth = Math.max(0, pDepth - 1);
          else if (pDepth === 0 && (tk.value === '=' || AUG_ASSIGN_OPS.has(tk.value))) return false;
          else if (pDepth === 0 && tk.value === ':' && tokens[k + 1] && tokens[k + 1].type === 'NEWLINE') return true;
        }
        k++;
      }
      return false;
    }

    function parseSuite(headerLine, ctx) {
      if (ctx.depth > budgets.MAX_NESTING_DEPTH) {
        const t = peek();
        throwBudget(
          'MAX_NESTING_DEPTH',
          t.line,
          t.col,
          ctx.depth,
          budgets.MAX_NESTING_DEPTH,
          `تجاوز عمق تداخل الكتل الحدّ الأقصى (${budgets.MAX_NESTING_DEPTH} مستوى) عند السطر ${t.line}.`,
          `Block nesting depth exceeded the maximum budget (${budgets.MAX_NESTING_DEPTH} levels) on line ${t.line}.`
        );
      }

      if (peek().type !== 'NEWLINE') {
        // دعم الصيغة السطرية البسيطة بعد النقطتين مثل: if x > 0: print(x)
        const inlineStmts = parseSimpleLine(ctx);
        const filtered = inlineStmts.filter(s => !s.isDocstring);
        if (!filtered.length) {
          return [{ kind: 'Action', exprText: 'pass', ioKind: null, loc: { startLine: headerLine, endLine: headerLine } }];
        }
        return filtered;
      }

      advance(); // NEWLINE
      skipNewlines();
      const ind = peek();
      if (ind.type !== 'INDENT') {
        throwSyntax(
          'EXPECTED_INDENTED_BLOCK',
          ind.line,
          ind.col,
          `متوقّع كتلة مزاحة بمسافات بادئة بعد السطر ${headerLine} المنتهي بـ (:).`,
          `Expected an indented block after block header on line ${headerLine}.`,
          'أضف 4 مسافات في بداية الأسطر التابعة لـ if / for / while / def.',
          'Indent the statements inside this block by 4 spaces.'
        );
      }
      advance(); // INDENT

      const body = [];
      let lastSuiteLine = ind.line;
      skipNewlines();
      while (peek().type !== 'DEDENT' && peek().type !== 'EOF') {
        const items = parseStatement(ctx);
        for (const item of items) {
          lastSuiteLine = item.loc.endLine;
          if (!item.isDocstring) body.push(item);
        }
        skipNewlines();
      }

      if (peek().type === 'DEDENT') {
        advance();
      }

      if (body.length === 0) {
        body.push({
          kind: 'Action',
          exprText: 'pass',
          ioKind: null,
          loc: { startLine: lastSuiteLine, endLine: lastSuiteLine }
        });
      }
      return body;
    }

    function parseSimpleStmt(ctx) {
      const t = peek();
      bumpAst(t.line, t.col);

      if (isKw(t, 'import') || isKw(t, 'from')) throwUnsupported('import', 'استيراد الوحدات import', t.line, t.col);
      if (isKw(t, 'raise')) throwUnsupported('raise', 'إطلاق الاستثناءات raise', t.line, t.col);
      if (isKw(t, 'yield')) throwUnsupported('yield', 'المولّدات yield', t.line, t.col);
      if (isKw(t, 'global')) throwUnsupported('global', 'الكلمة المفتاحية global', t.line, t.col);
      if (isKw(t, 'nonlocal')) throwUnsupported('nonlocal', 'الكلمة المفتاحية nonlocal', t.line, t.col);
      if (isKw(t, 'del')) throwUnsupported('del', 'حذف المراجع del', t.line, t.col);
      if (isKw(t, 'assert')) throwUnsupported('assert', 'التحقّق assert', t.line, t.col);

      if (isKw(t, 'pass')) {
        advance();
        return { kind: 'Action', exprText: 'pass', ioKind: null, loc: { startLine: t.line, endLine: t.line } };
      }

      if (isKw(t, 'break') || isKw(t, 'continue')) {
        if (!ctx.inLoop) {
          throwSyntax(
            'LOOP_JUMP_OUTSIDE_LOOP',
            t.line,
            t.col,
            `لا يمكن استخدام «${t.value}» خارج حلقة for أو while (السطر ${t.line}).`,
            `"${t.value}" cannot be used outside a for or while loop (line ${t.line}).`
          );
        }
        advance();
        return { kind: 'Jump', jumpKind: t.value, exprText: t.value, loc: { startLine: t.line, endLine: t.line } };
      }

      if (isKw(t, 'return')) {
        if (!ctx.inFunc) {
          throwSyntax(
            'RETURN_OUTSIDE_FUNCTION',
            t.line,
            t.col,
            `لا يمكن استخدام «return» خارج دالة def (السطر ${t.line}).`,
            `"return" cannot be used outside a function definition (line ${t.line}).`,
            'ضع تعليمة return داخل دالة تبدأ بـ def.',
            'Place "return" inside a "def" function body.'
          );
        }
        advance();
        const nxt = peek();
        if (nxt.type === 'NEWLINE' || nxt.type === 'EOF' || isOp(nxt, ';')) {
          return { kind: 'Return', exprText: '', loc: { startLine: t.line, endLine: t.line } };
        }
        const val = parseExpressionList(ctx.depth + 1);
        return { kind: 'Return', exprText: val.text, loc: { startLine: t.line, endLine: val.endLine } };
      }

      const lhs = parseExpressionList(ctx.depth + 1);
      const nextTok = peek();

      if (isOp(nextTok, '=')) {
        if (!lhs.assignable) {
          throwSyntax(
            'INVALID_ASSIGN_TARGET',
            lhs.startLine,
            t.col,
            `هدف إسناد غير صالح «${lhs.text}» قبل «=» في السطر ${lhs.startLine}.`,
            `Cannot assign to expression "${lhs.text}" on line ${lhs.startLine}.`,
            'ضع اسم المتغير على يسار علامة (=) والقيمة المحسوبة على يمينها.',
            'Put the variable name on the left side of "=" and the expression on the right.'
          );
        }
        const targets = [lhs.text];
        let rhs = null;
        while (isOp(peek(), '=')) {
          advance();
          const part = parseExpressionList(ctx.depth + 1);
          if (isOp(peek(), '=')) {
            if (!part.assignable) {
              throwSyntax('INVALID_ASSIGN_TARGET', part.startLine, 1, `هدف إسناد متسلسل غير صالح «${part.text}».`, `Invalid chained assignment target "${part.text}".`);
            }
            targets.push(part.text);
          } else {
            rhs = part;
          }
        }
        return {
          kind: 'Assign',
          target: targets.join(' = '),
          exprText: rhs.text,
          op: '=',
          loc: { startLine: lhs.startLine, endLine: rhs.endLine }
        };
      }

      if (nextTok.type === 'OP' && AUG_ASSIGN_OPS.has(nextTok.value)) {
        if (!lhs.assignable || lhs.isTuple) {
          throwSyntax(
            'INVALID_AUG_ASSIGN_TARGET',
            lhs.startLine,
            t.col,
            `لا يمكن تطبيق «${nextTok.value}» على «${lhs.text}» في السطر ${lhs.startLine}.`,
            `Invalid target "${lhs.text}" for augmented assignment "${nextTok.value}" on line ${lhs.startLine}.`
          );
        }
        const opTok = advance();
        const rhs = parseExpressionList(ctx.depth + 1);
        return {
          kind: 'Assign',
          target: lhs.text,
          exprText: rhs.text,
          op: opTok.value,
          loc: { startLine: lhs.startLine, endLine: rhs.endLine }
        };
      }

      if (nextTok.type === 'OP' && UNSUPPORTED_AUG_OPS.has(nextTok.value)) {
        throwUnsupported(nextTok.value, `عامل الإسناد المركّب ${nextTok.value}`, nextTok.line, nextTok.col);
      }

      if (isOp(nextTok, ':')) {
        if (!lhs.assignable || lhs.isTuple) {
          throwSyntax('UNEXPECTED_COLON', nextTok.line, nextTok.col, `نقطتان غير متوقّعتين «:» في السطر ${nextTok.line}.`, `Unexpected ":" on line ${nextTok.line}.`);
        }
        advance();
        parseExpression(ctx.depth + 1);
        if (isOp(peek(), '=')) {
          advance();
          const rhs = parseExpressionList(ctx.depth + 1);
          return {
            kind: 'Assign',
            target: lhs.text,
            exprText: rhs.text,
            op: '=',
            loc: { startLine: lhs.startLine, endLine: rhs.endLine }
          };
        }
        throwUnsupported('bare type annotation', 'تصريح النوع بدون قيمة ابتدائية', nextTok.line, nextTok.col);
      }

      const endTok = peek();
      if (endTok.type !== 'NEWLINE' && endTok.type !== 'EOF' && !isOp(endTok, ';')) {
        throwSyntax(
          'UNEXPECTED_TRAILING_TOKEN',
          endTok.line,
          endTok.col,
          `رمز غير متوقّع «${endTok.value}» بعد التعبير في السطر ${endTok.line}، العمود ${endTok.col}.`,
          `Unexpected token "${endTok.value}" after expression at line ${endTok.line}, column ${endTok.col}.`
        );
      }

      if (lhs.isDocstringCandidate) {
        return {
          kind: 'Action',
          exprText: 'docstring',
          ioKind: null,
          isDocstring: true,
          loc: { startLine: lhs.startLine, endLine: lhs.endLine }
        };
      }

      let ioKind = null;
      if (lhs.kind === 'Call') {
        if (lhs.calleeName === 'print') ioKind = 'output';
        else if (lhs.calleeName === 'input') ioKind = 'input';
      }

      return {
        kind: 'Action',
        exprText: lhs.text,
        ioKind,
        loc: { startLine: lhs.startLine, endLine: lhs.endLine }
      };
    }

    function parseSimpleLine(ctx) {
      const list = [];
      while (true) {
        list.push(parseSimpleStmt(ctx));
        if (isOp(peek(), ';')) {
          advance();
          if (peek().type === 'NEWLINE' || peek().type === 'EOF') break;
        } else {
          break;
        }
      }
      if (peek().type === 'NEWLINE') advance();
      return list;
    }

    function parseFunctionDef(ctx) {
      const defTok = advance(); // def
      bumpAst(defTok.line, defTok.col);
      if (ctx.depth > 0 || ctx.inFunc) {
        throwUnsupported('nested def', 'تعريف دالة متداخلة داخل كتلة أخرى', defTok.line, defTok.col);
      }
      const nameTok = peek();
      if (nameTok.type !== 'NAME') {
        throwSyntax('EXPECTED_FUNC_NAME', nameTok.line, nameTok.col, `متوقّع اسم الدالة بعد «def» في السطر ${defTok.line}.`, `Expected function name after "def" on line ${defTok.line}.`);
      }
      advance();
      expectOp('(', 'EXPECTED_FUNC_PAREN', `متوقّع «(» بعد اسم الدالة «${nameTok.value}» في السطر ${nameTok.line}.`, `Expected "(" after function name "${nameTok.value}" on line ${nameTok.line}.`);

      const paramsStart = pos;
      while (!isOp(peek(), ')') && peek().type !== 'EOF') {
        if (isOp(peek(), '**') || isOp(peek(), '*')) {
          const star = advance();
          if (star.value === '*' && (isOp(peek(), ',') || isOp(peek(), ')'))) {
            // فاصل المعاملات المسماة فقط
          } else {
            const pName = peek();
            if (pName.type !== 'NAME') {
              throwSyntax('EXPECTED_PARAM_NAME', pName.line, pName.col, `متوقّع اسم معامل بعد «${star.value}» في السطر ${pName.line}.`, `Expected parameter name after "${star.value}" on line ${pName.line}.`);
            }
            advance();
            if (isOp(peek(), ':')) { advance(); parseExpression(ctx.depth + 1); }
          }
        } else if (isOp(peek(), '/')) {
          advance();
        } else {
          const pName = peek();
          if (pName.type !== 'NAME') {
            throwSyntax('EXPECTED_PARAM_NAME', pName.line, pName.col, `متوقّع اسم معامل أو «)» في السطر ${pName.line}.`, `Expected parameter name or ")" on line ${pName.line}, column ${pName.col}.`);
          }
          advance();
          if (isOp(peek(), ':')) { advance(); parseExpression(ctx.depth + 1); }
          if (isOp(peek(), '=')) { advance(); parseExpression(ctx.depth + 1); }
        }
        if (isOp(peek(), ',')) {
          advance();
        } else {
          break;
        }
      }
      const paramsEnd = pos;
      const closeParen = expectOp(')', 'EXPECTED_CLOSE_PAREN', `متوقّع «)» لإغلاق معاملات الدالة «${nameTok.value}» في السطر ${peek().line}.`, `Expected ")" after parameters of "${nameTok.value}" at line ${peek().line}.`);

      if (isOp(peek(), '->')) {
        advance();
        parseExpression(ctx.depth + 1);
      }

      const colonTok = expectOp(
        ':',
        'MISSING_COLON_DEF',
        `نسيت وضع النقطتين «:» في نهاية تعريف الدالة «def ${nameTok.value}(...)» عند السطر ${closeParen.line}.`,
        `Missing ":" at the end of function header "def ${nameTok.value}(...)" on line ${closeParen.line}.`
      );

      const paramsText = formatTokensRange(paramsStart, paramsEnd);
      const fnBody = parseSuite(colonTok.line, { inFunc: true, inLoop: false, depth: ctx.depth + 1 });
      const endLine = fnBody.length ? fnBody[fnBody.length - 1].loc.endLine : colonTok.line;

      return [{
        kind: 'FuncDef',
        name: nameTok.value,
        paramsText,
        headerLine: defTok.line,
        body: fnBody,
        loc: { startLine: defTok.line, endLine }
      }];
    }

    function parseIfStmt(ctx) {
      const ifTok = advance(); // if
      bumpAst(ifTok.line, ifTok.col);
      if (isOp(peek(), ':')) {
        throwSyntax('MISSING_IF_CONDITION', peek().line, peek().col, `شرط «if» فارغ قبل «:» في السطر ${ifTok.line}.`, `Missing condition expression after "if" on line ${ifTok.line}.`);
      }
      const firstCond = parseExpression(ctx.depth + 1);
      const colonTok = expectOp(
        ':',
        'MISSING_COLON_IF',
        `نسيت وضع النقطتين «:» بعد شرط «if» في السطر ${firstCond.endLine}.`,
        `Missing ":" after "if" condition on line ${firstCond.endLine}.`
      );
      const firstBody = parseSuite(colonTok.line, { inFunc: ctx.inFunc, inLoop: ctx.inLoop, depth: ctx.depth + 1 });

      const arms = [{
        clause: 'if',
        testText: firstCond.text,
        loc: { startLine: ifTok.line, endLine: colonTok.line },
        body: firstBody
      }];

      skipNewlines();
      while (isKw(peek(), 'elif')) {
        const elifTok = advance();
        bumpAst(elifTok.line, elifTok.col);
        if (isOp(peek(), ':')) {
          throwSyntax('MISSING_ELIF_CONDITION', peek().line, peek().col, `شرط «elif» فارغ قبل «:» في السطر ${elifTok.line}.`, `Missing condition expression after "elif" on line ${elifTok.line}.`);
        }
        const cond = parseExpression(ctx.depth + 1);
        const cTok = expectOp(
          ':',
          'MISSING_COLON_ELIF',
          `نسيت وضع النقطتين «:» بعد شرط «elif» في السطر ${cond.endLine}.`,
          `Missing ":" after "elif" condition on line ${cond.endLine}.`
        );
        const armBody = parseSuite(cTok.line, { inFunc: ctx.inFunc, inLoop: ctx.inLoop, depth: ctx.depth + 1 });
        arms.push({
          clause: 'elif',
          testText: cond.text,
          loc: { startLine: elifTok.line, endLine: cTok.line },
          body: armBody
        });
        skipNewlines();
      }

      let elseBody = null;
      let elseLoc = null;
      if (isKw(peek(), 'else')) {
        const elseTok = advance();
        bumpAst(elseTok.line, elseTok.col);
        const cTok = expectOp(
          ':',
          'MISSING_COLON_ELSE',
          `نسيت وضع النقطتين «:» بعد «else» في السطر ${elseTok.line}.`,
          `Missing ":" after "else" on line ${elseTok.line}.`
        );
        elseLoc = { startLine: elseTok.line, endLine: cTok.line };
        elseBody = parseSuite(cTok.line, { inFunc: ctx.inFunc, inLoop: ctx.inLoop, depth: ctx.depth + 1 });
      }

      const lastArm = arms[arms.length - 1];
      const endLine = elseBody
        ? elseBody[elseBody.length - 1].loc.endLine
        : lastArm.body[lastArm.body.length - 1].loc.endLine;

      return [{
        kind: 'Branch',
        arms,
        elseBody,
        elseLoc,
        loc: { startLine: ifTok.line, endLine }
      }];
    }

    function parseForTargetList(depth) {
      const startPos = pos;
      if (isOp(peek(), '*')) {
        throwUnsupported('starred unpacking', 'تفكيك العناصر بـ *', peek().line, peek().col);
      }
      const first = parseBitOr(depth);
      let isTuple = false;
      let allAssignable = !!first.assignable;
      while (isOp(peek(), ',')) {
        isTuple = true;
        advance();
        const nxtTok = peek();
        if (isKw(nxtTok, 'in') || isOp(nxtTok, ':') || nxtTok.type === 'NEWLINE' || nxtTok.type === 'EOF') {
          break;
        }
        if (isOp(nxtTok, '*')) {
          throwUnsupported('starred unpacking', 'تفكيك العناصر بـ *', nxtTok.line, nxtTok.col);
        }
        const nxt = parseBitOr(depth);
        allAssignable = allAssignable && !!nxt.assignable;
      }
      return {
        kind: isTuple ? 'Tuple' : first.kind,
        assignable: allAssignable,
        text: formatTokensRange(startPos, pos),
        startLine: first.startLine,
        endLine: tokens[Math.max(startPos, pos - 1)].line
      };
    }

    function parseForStmt(ctx) {
      const forTok = advance(); // for
      bumpAst(forTok.line, forTok.col);
      if (isKw(peek(), 'in') || isOp(peek(), ':')) {
        throwSyntax('MISSING_FOR_TARGET', peek().line, peek().col, `متوقّع اسم متغير التكرار بعد «for» في السطر ${forTok.line}.`, `Expected loop variable after "for" on line ${forTok.line}.`);
      }
      const target = parseForTargetList(ctx.depth + 1);
      if (!target.assignable) {
        throwSyntax('INVALID_FOR_TARGET', target.startLine, forTok.col, `متغير التكرار «${target.text}» غير صالح في حلقة for (السطر ${target.startLine}).`, `Invalid loop target "${target.text}" in "for" loop on line ${target.startLine}.`);
      }
      expectKw(
        'in',
        'MISSING_FOR_IN',
        `متوقّع كلمة «in» بعد متغير التكرار «${target.text}» في السطر ${target.endLine}.`,
        `Expected "in" after loop variable "${target.text}" on line ${target.endLine}.`
      );
      if (isOp(peek(), ':')) {
        throwSyntax('MISSING_FOR_ITERABLE', peek().line, peek().col, `متوقّع القائمة أو المدى بعد «in» في السطر ${peek().line}.`, `Expected iterable expression after "in" on line ${peek().line}.`);
      }
      const iter = parseExpressionList(ctx.depth + 1);
      const colonTok = expectOp(
        ':',
        'MISSING_COLON_FOR',
        `نسيت وضع النقطتين «:» في نهاية ترويسة حلقة «for» عند السطر ${iter.endLine}.`,
        `Missing ":" at the end of "for" loop header on line ${iter.endLine}.`
      );
      const body = parseSuite(colonTok.line, { inFunc: ctx.inFunc, inLoop: true, depth: ctx.depth + 1 });

      skipNewlines();
      if (isKw(peek(), 'else')) {
        throwUnsupported('for ... else', 'فرع else التابع لحلقة for', peek().line, peek().col);
      }

      const endLine = body[body.length - 1].loc.endLine;
      return [{
        kind: 'Loop',
        loopKind: 'for',
        headerText: `for ${target.text} in ${iter.text}`,
        headerLoc: { startLine: forTok.line, endLine: colonTok.line },
        body,
        loc: { startLine: forTok.line, endLine }
      }];
    }

    function parseWhileStmt(ctx) {
      const whileTok = advance(); // while
      bumpAst(whileTok.line, whileTok.col);
      if (isOp(peek(), ':')) {
        throwSyntax('MISSING_WHILE_CONDITION', peek().line, peek().col, `شرط «while» فارغ قبل «:» في السطر ${whileTok.line}.`, `Missing condition expression after "while" on line ${whileTok.line}.`);
      }
      const cond = parseExpression(ctx.depth + 1);
      const colonTok = expectOp(
        ':',
        'MISSING_COLON_WHILE',
        `نسيت وضع النقطتين «:» بعد شرط «while» في السطر ${cond.endLine}.`,
        `Missing ":" after "while" condition on line ${cond.endLine}.`
      );
      const body = parseSuite(colonTok.line, { inFunc: ctx.inFunc, inLoop: true, depth: ctx.depth + 1 });

      skipNewlines();
      if (isKw(peek(), 'else')) {
        throwUnsupported('while ... else', 'فرع else التابع لحلقة while', peek().line, peek().col);
      }

      const endLine = body[body.length - 1].loc.endLine;
      return [{
        kind: 'Loop',
        loopKind: 'while',
        headerText: `while ${cond.text}`,
        headerLoc: { startLine: whileTok.line, endLine: colonTok.line },
        body,
        loc: { startLine: whileTok.line, endLine }
      }];
    }

    function parseStatement(ctx) {
      const t = peek();

      if (isOp(t, '@')) throwUnsupported('@decorator', 'المزخرفات @decorator', t.line, t.col);
      if (isKw(t, 'class')) throwUnsupported('class', 'تعريف الأصناف class', t.line, t.col);
      if (isKw(t, 'try')) throwUnsupported('try / except', 'معالجة الاستثناءات try / except', t.line, t.col);
      if (isKw(t, 'with')) throwUnsupported('with', 'مدير السياق with', t.line, t.col);
      if (isKw(t, 'async')) {
        const nxt = peek(1);
        const label = isKw(nxt, 'def') ? 'async def' : isKw(nxt, 'for') ? 'async for' : isKw(nxt, 'with') ? 'async with' : 'async';
        throwUnsupported(label, `البرمجة غير المتزامنة ${label}`, t.line, t.col);
      }
      if (isSoftMatchOrCaseKeyword('match')) throwUnsupported('match / case', 'مطابقة الأنماط match / case', t.line, t.col);
      if (isSoftMatchOrCaseKeyword('case')) throwUnsupported('match / case', 'فرع مطابقة الأنماط case', t.line, t.col);

      if (isKw(t, 'except') || isKw(t, 'finally')) {
        throwSyntax('ORPHAN_EXCEPT', t.line, t.col, `«${t.value}» بدون كتلة «try» سابقة في السطر ${t.line}.`, `"${t.value}" without a matching "try" block on line ${t.line}.`);
      }
      if (isKw(t, 'elif') || isKw(t, 'else')) {
        throwSyntax('ORPHAN_ELSE', t.line, t.col, `«${t.value}» بدون جملة «if» مطابقة في نفس المستوى عند السطر ${t.line}.`, `"${t.value}" without a matching "if" at the same indentation level on line ${t.line}.`);
      }

      if (isKw(t, 'def')) return parseFunctionDef(ctx);
      if (isKw(t, 'if')) return parseIfStmt(ctx);
      if (isKw(t, 'for')) return parseForStmt(ctx);
      if (isKw(t, 'while')) return parseWhileStmt(ctx);

      return parseSimpleLine(ctx);
    }

    const body = [];
    const functions = [];
    skipNewlines();
    while (peek().type !== 'EOF') {
      if (peek().type === 'DEDENT') {
        const d = peek();
        throwSyntax('UNEXPECTED_DEDENT', d.line, d.col, `انخفاض غير متوقّع في المسافة البادئة عند السطر ${d.line}.`, `Unexpected unindent on line ${d.line}.`);
      }
      const stmts = parseStatement({ inFunc: false, inLoop: false, depth: 0 });
      for (const st of stmts) {
        if (st.isDocstring) continue;
        if (st.kind === 'FuncDef') functions.push(st);
        else body.push(st);
      }
      skipNewlines();
    }

    return {
      kind: 'Program',
      language: 'python',
      body,
      functions,
      stats: { tokensCount: tokens.length, astNodesCount: astNodes }
    };
  }

  /* ---------- بناء مخطط التحكّم بالتنفيذ وتخطيط الإحداثيات الهندسية (FlowGraphBuilder) ---------- */
  const FlowGraphBuilder = (function () {
    const NODE_W = 228;
    const NODE_H = 54;
    const DIAMOND_W = 248;
    const DIAMOND_H = 74;
    const HEX_W = 248;
    const HEX_H = 60;
    const PILL_W = 186;
    const PILL_H = 44;
    const V_GAP = 34;
    const H_GAP = 46;
    const BYPASS_W = 54;
    const LOOP_BACK_PAD = 48;
    const LOOP_EXIT_PAD = 52;
    const CONTAINER_PAD_X = 28;
    const CONTAINER_HEADER_H = 46;
    const CONTAINER_PAD_BOTTOM = 24;
    const CONTAINER_GAP_Y = 28;

    function clipCode(str, maxChars) {
      const s = String(str || '').replace(/\s+/g, ' ').trim();
      if (s.length <= maxChars) return s;
      return s.slice(0, maxChars - 1) + '…';
    }

    function build(ir, coverage, customBudgets) {
      const budgets = Object.assign({}, BUDGETS, customBudgets || {});
      const allNodes = [];
      const allEdges = [];
      const containers = [];
      let nodeSeq = 0;
      let edgeSeq = 0;

      function createNode(shape, kind, codeText, labelAr, labelEn, loc, containerId, tone) {
        const id = `n${++nodeSeq}`;
        let w = NODE_W, h = NODE_H;
        if (shape === 'diamond') { w = DIAMOND_W; h = DIAMOND_H; }
        else if (shape === 'hexagon') { w = HEX_W; h = HEX_H; }
        else if (shape === 'pill') { w = PILL_W; h = PILL_H; }
        const node = {
          id,
          shape,       // 'pill' | 'rect' | 'parallelogram' | 'diamond' | 'hexagon'
          kind,        // 'start' | 'end' | 'func_start' | 'func_end' | 'return' | 'process' | 'io' | 'decision' | 'loop' | 'jump'
          tone: tone || 'default',
          codeText: codeText || '',
          displayCode: clipCode(codeText || '', shape === 'diamond' ? 28 : 32),
          labelAr: labelAr || '',
          labelEn: labelEn || '',
          loc: {
            startLine: loc.startLine,
            endLine: Math.max(loc.startLine, loc.endLine)
          },
          containerId,
          x: 0,
          y: 0,
          w,
          h
        };
        allNodes.push(node);
        return node;
      }

      function createEdge(fromId, toId, role, containerId, points, labelPos) {
        const id = `e${++edgeSeq}`;
        let labelAr = '', labelEn = '';
        if (role === 'true') { labelAr = 'نعم'; labelEn = 'True'; }
        else if (role === 'false') { labelAr = 'لا'; labelEn = 'False'; }
        else if (role === 'loop') { labelAr = 'تكرار'; labelEn = 'Loop'; }
        else if (role === 'exit') { labelAr = 'خروج'; labelEn = 'Exit'; }
        else if (role === 'back') { labelAr = 'عودة'; labelEn = 'Repeat'; }
        const edge = {
          id,
          from: fromId,
          to: toId,
          role: role || 'next', // 'next' | 'true' | 'false' | 'loop' | 'exit' | 'back'
          labelAr,
          labelEn,
          containerId,
          points: points || [],
          labelPos: labelPos || null
        };
        allEdges.push(edge);
        return edge;
      }

      /*
       * تمثيل كل كتلة فرعية بصندوق هندسي نسبي:
       * {
       *   w, h, entryX,
       *   placedNodes: [{ node, dx, dy }],
       *   internalEdges: [{ fromId, toId, role, pts: [{x,y}], labelPos }],
       *   entryPort: { nodeId, x, y },
       *   openExits: [{ nodeId, x, y, role, side }],
       *   loopBreaks: [{ nodeId, x, y }],
       *   loopContinues: [{ nodeId, x, y }]
       * }
       */
      function shiftBox(box, ox, oy) {
        for (const pn of box.placedNodes) {
          pn.dx += ox;
          pn.dy += oy;
        }
        for (const ie of box.internalEdges) {
          ie.pts = ie.pts.map(p => ({ x: p.x + ox, y: p.y + oy }));
          if (ie.labelPos) ie.labelPos = { x: ie.labelPos.x + ox, y: ie.labelPos.y + oy };
        }
        if (box.entryPort) {
          box.entryPort = { nodeId: box.entryPort.nodeId, x: box.entryPort.x + ox, y: box.entryPort.y + oy };
        }
        box.openExits = box.openExits.map(ex => Object.assign({}, ex, {
          x: ex.x + ox,
          y: ex.y + oy,
          prePts: ex.prePts ? ex.prePts.map(p => ({ x: p.x + ox, y: p.y + oy })) : undefined
        }));
        box.loopBreaks = box.loopBreaks.map(b => Object.assign({}, b, {
          x: b.x + ox,
          y: b.y + oy,
          viaPts: (b.viaPts || [{ x: b.x, y: b.y }]).map(p => ({ x: p.x + ox, y: p.y + oy }))
        }));
        box.loopContinues = box.loopContinues.map(c => Object.assign({}, c, {
          x: c.x + ox,
          y: c.y + oy,
          viaPts: (c.viaPts || [{ x: c.x, y: c.y }]).map(p => ({ x: p.x + ox, y: p.y + oy }))
        }));
        box.entryX += ox;
      }

      function routeExitToPort(ex, targetX, targetY) {
        const pts = ex.prePts && ex.prePts.length
          ? ex.prePts.map(p => ({ x: p.x, y: p.y }))
          : [{ x: ex.x, y: ex.y }];
        if (ex.side === 'right' || ex.side === 'left') {
          const railX = ex.railX !== undefined ? ex.railX : ex.x;
          if (Math.abs(railX - ex.x) > 0.5) pts.push({ x: railX, y: ex.y });
          const midY = Math.max(ex.y + 18, targetY - 16);
          pts.push({ x: railX, y: midY });
          if (Math.abs(railX - targetX) > 0.5) pts.push({ x: targetX, y: midY });
          pts.push({ x: targetX, y: targetY });
        } else if (Math.abs(ex.x - targetX) < 0.5) {
          pts.push({ x: targetX, y: targetY });
        } else {
          const midY = Math.max(ex.y + 16, targetY - 16);
          pts.push({ x: ex.x, y: midY });
          pts.push({ x: targetX, y: midY });
          pts.push({ x: targetX, y: targetY });
        }
        return pts;
      }

      function makeSingleNodeBox(node, terminalKind) {
        const cx = node.w / 2;
        const openExits = [];
        const loopBreaks = [];
        const loopContinues = [];
        if (terminalKind === 'return') {
          // لا يوجد خروج مفتوح بعد return
        } else if (terminalKind === 'break') {
          loopBreaks.push({ nodeId: node.id, x: node.w, y: node.h / 2, viaPts: [{ x: node.w, y: node.h / 2 }] });
        } else if (terminalKind === 'continue') {
          loopContinues.push({ nodeId: node.id, x: 0, y: node.h / 2, viaPts: [{ x: 0, y: node.h / 2 }] });
        } else {
          openExits.push({ nodeId: node.id, x: cx, y: node.h, role: 'next', side: 'bottom' });
        }
        return {
          w: node.w,
          h: node.h,
          entryX: cx,
          placedNodes: [{ node, dx: 0, dy: 0 }],
          internalEdges: [],
          entryPort: { nodeId: node.id, x: cx, y: 0 },
          openExits,
          loopBreaks,
          loopContinues
        };
      }

      function buildStmtBox(stmt, containerId) {
        if (stmt.kind === 'Assign') {
          const txt = `${stmt.target} ${stmt.op} ${stmt.exprText}`;
          const n = createNode('rect', 'process', txt, 'عملية إسناد', 'Assignment', stmt.loc, containerId, 'process');
          return makeSingleNodeBox(n, null);
        }

        if (stmt.kind === 'Action') {
          if (stmt.ioKind === 'output') {
            const n = createNode('parallelogram', 'io', stmt.exprText, 'إخراج print', 'Output', stmt.loc, containerId, 'io');
            return makeSingleNodeBox(n, null);
          }
          if (stmt.ioKind === 'input') {
            const n = createNode('parallelogram', 'io', stmt.exprText, 'إدخال input', 'Input', stmt.loc, containerId, 'io');
            return makeSingleNodeBox(n, null);
          }
          const n = createNode('rect', 'process', stmt.exprText, 'تنفيذ تعليمة', 'Statement', stmt.loc, containerId, 'process');
          return makeSingleNodeBox(n, null);
        }

        if (stmt.kind === 'Return') {
          const txt = stmt.exprText ? `return ${stmt.exprText}` : 'return';
          const n = createNode('pill', 'return', txt, 'إرجاع نتيجة', 'Return value', stmt.loc, containerId, 'return');
          return makeSingleNodeBox(n, 'return');
        }

        if (stmt.kind === 'Jump') {
          const lblAr = stmt.jumpKind === 'break' ? 'إنهاء الحلقة break' : 'الدورة التالية continue';
          const lblEn = stmt.jumpKind === 'break' ? 'Exit loop (break)' : 'Next iteration (continue)';
          const n = createNode('rect', 'jump', stmt.jumpKind, lblAr, lblEn, stmt.loc, containerId, 'jump');
          return makeSingleNodeBox(n, stmt.jumpKind);
        }

        if (stmt.kind === 'Branch') {
          return buildBranchBox(stmt, containerId);
        }

        if (stmt.kind === 'Loop') {
          return buildLoopBox(stmt, containerId);
        }

        const fallback = createNode('rect', 'process', '...', 'خطوة', 'Step', stmt.loc || { startLine: 1, endLine: 1 }, containerId, 'process');
        return makeSingleNodeBox(fallback, null);
      }

      function buildBranchBox(branch, containerId) {
        // حالة if / else الثنائية المتناظرة (بدون elif)
        if (branch.arms.length === 1 && branch.elseBody) {
          const arm = branch.arms[0];
          const dec = createNode('diamond', 'decision', `${arm.testText} ?`, 'شرط if', 'Condition (if)', arm.loc, containerId, 'decision');
          const trueBox = buildSequenceBox(arm.body, containerId);
          const falseBox = buildSequenceBox(branch.elseBody, containerId);

          const leftW = Math.max(trueBox.w, NODE_W * 0.6);
          const rightW = Math.max(falseBox.w, NODE_W * 0.6);
          const totalW = Math.max(dec.w, leftW + H_GAP + rightW);
          const leftOffset = 0;
          const rightOffset = totalW - rightW;

          const trueCenter = leftOffset + trueBox.entryX;
          const falseCenter = rightOffset + falseBox.entryX;
          const spineX = Math.round((trueCenter + falseCenter) / 2);
          const decX = spineX - dec.w / 2;
          const shiftRight = decX < 0 ? -decX : 0;

          const finalSpineX = spineX + shiftRight;
          const finalW = Math.max(totalW + shiftRight, finalSpineX + dec.w / 2);
          const bodyTopY = dec.h + V_GAP;

          shiftBox(trueBox, leftOffset + shiftRight, bodyTopY);
          shiftBox(falseBox, rightOffset + shiftRight, bodyTopY);

          const placedNodes = [{ node: dec, dx: finalSpineX - dec.w / 2, dy: 0 }]
            .concat(trueBox.placedNodes, falseBox.placedNodes);

          const decLeftX = finalSpineX - dec.w / 2;
          const decRightX = finalSpineX + dec.w / 2;
          const decMidY = dec.h / 2;

          const truePts = [
            { x: decLeftX, y: decMidY },
            { x: trueBox.entryPort.x, y: decMidY },
            { x: trueBox.entryPort.x, y: trueBox.entryPort.y }
          ];
          const falsePts = [
            { x: decRightX, y: decMidY },
            { x: falseBox.entryPort.x, y: decMidY },
            { x: falseBox.entryPort.x, y: falseBox.entryPort.y }
          ];

          const internalEdges = [
            {
              fromId: dec.id,
              toId: trueBox.entryPort.nodeId,
              role: 'true',
              pts: truePts,
              labelPos: { x: (decLeftX + trueBox.entryPort.x) / 2, y: decMidY - 10 }
            },
            {
              fromId: dec.id,
              toId: falseBox.entryPort.nodeId,
              role: 'false',
              pts: falsePts,
              labelPos: { x: (decRightX + falseBox.entryPort.x) / 2, y: decMidY - 10 }
            }
          ].concat(trueBox.internalEdges, falseBox.internalEdges);

          let bottomH = bodyTopY + Math.max(trueBox.h, falseBox.h);
          const gapLeftX = leftOffset + shiftRight + trueBox.w;
          const gapRightX = rightOffset + shiftRight;

          // توجيه continue من العمود الأيمن وbreak من العمود الأيسر عبر الممر الفارغ أسفل الفرعين دون تقاطع أي عقدة
          let corridorY = bottomH + 10;
          for (const c of falseBox.loopContinues) {
            const gx = Math.max(gapLeftX + 10, Math.min(gapRightX - 10, c.x - 12));
            c.viaPts.push({ x: gx, y: c.y }, { x: gx, y: corridorY });
            c.x = gx;
            c.y = corridorY;
            corridorY += 10;
          }
          for (const b of trueBox.loopBreaks) {
            const gx = Math.min(gapRightX - 10, Math.max(gapLeftX + 10, b.x + 12));
            b.viaPts.push({ x: gx, y: b.y }, { x: gx, y: corridorY });
            b.x = gx;
            b.y = corridorY;
            corridorY += 10;
          }
          if (corridorY > bottomH + 10) {
            bottomH = corridorY + 2;
          }

          return {
            w: finalW,
            h: bottomH,
            entryX: finalSpineX,
            placedNodes,
            internalEdges,
            entryPort: { nodeId: dec.id, x: finalSpineX, y: 0 },
            openExits: trueBox.openExits.concat(falseBox.openExits),
            loopBreaks: trueBox.loopBreaks.concat(falseBox.loopBreaks),
            loopContinues: trueBox.loopContinues.concat(falseBox.loopContinues)
          };
        }

        // حالة if مفرد أو سلسلة if / elif / ... / [else] بعمودين منظمين بدون تقاطع أسهم
        const armRecords = branch.arms.map(arm => {
          const clauseAr = arm.clause === 'elif' ? 'شرط elif' : 'شرط if';
          const clauseEn = arm.clause === 'elif' ? 'Condition (elif)' : 'Condition (if)';
          const dec = createNode('diamond', 'decision', `${arm.testText} ?`, clauseAr, clauseEn, arm.loc, containerId, 'decision');
          const bodyBox = buildSequenceBox(arm.body, containerId);
          return { dec, bodyBox };
        });
        const elseBox = branch.elseBody ? buildSequenceBox(branch.elseBody, containerId) : null;

        let spineX = DIAMOND_W / 2;
        if (elseBox) spineX = Math.max(spineX, elseBox.entryX);

        const spineRightHalf = Math.max(
          DIAMOND_W / 2,
          elseBox ? (elseBox.w - elseBox.entryX) : 0
        );
        const sideColX = spineX + spineRightHalf + H_GAP;
        let maxSideW = 0;
        for (const rec of armRecords) {
          maxSideW = Math.max(maxSideW, rec.bodyBox.w);
        }
        const mergeRailX = sideColX + maxSideW + 26;
        const totalW = mergeRailX + 18;

        const placedNodes = [];
        const internalEdges = [];
        const openExits = [];
        const loopBreaks = [];
        const loopContinues = [];

        let curY = 0;
        for (let idx = 0; idx < armRecords.length; idx++) {
          const rec = armRecords[idx];
          const decDx = spineX - rec.dec.w / 2;
          const decDy = curY;
          placedNodes.push({ node: rec.dec, dx: decDx, dy: decDy });

          const bodyDy = curY + rec.dec.h / 2 + 12;
          shiftBox(rec.bodyBox, sideColX, bodyDy);
          placedNodes.push(...rec.bodyBox.placedNodes);
          internalEdges.push(...rec.bodyBox.internalEdges);

          let rowBottom = Math.max(decDy + rec.dec.h, bodyDy + rec.bodyBox.h);
          if (rec.bodyBox.loopContinues.length > 0) {
            let cy = Math.max(rowBottom + 10, decDy + rec.dec.h + 28);
            const gutterX = sideColX - 14;
            for (const c of rec.bodyBox.loopContinues) {
              c.viaPts.push({ x: gutterX, y: c.y }, { x: gutterX, y: cy });
              c.x = gutterX;
              c.y = cy;
              cy += 10;
            }
            rowBottom = Math.max(rowBottom, cy - 2);
          }

          loopBreaks.push(...rec.bodyBox.loopBreaks);
          loopContinues.push(...rec.bodyBox.loopContinues);

          const decRightX = spineX + rec.dec.w / 2;
          const decMidY = decDy + rec.dec.h / 2;
          internalEdges.push({
            fromId: rec.dec.id,
            toId: rec.bodyBox.entryPort.nodeId,
            role: 'true',
            pts: [
              { x: decRightX, y: decMidY },
              { x: rec.bodyBox.entryPort.x, y: decMidY },
              { x: rec.bodyBox.entryPort.x, y: rec.bodyBox.entryPort.y }
            ],
            labelPos: { x: (decRightX + rec.bodyBox.entryPort.x) / 2, y: decMidY - 10 }
          });

          for (const ex of rec.bodyBox.openExits) {
            openExits.push(Object.assign({}, ex, { side: 'right', railX: mergeRailX }));
          }

          const nextY = rowBottom + V_GAP;

          if (idx < armRecords.length - 1) {
            const nextDec = armRecords[idx + 1].dec;
            internalEdges.push({
              fromId: rec.dec.id,
              toId: nextDec.id,
              role: 'false',
              pts: [
                { x: spineX, y: decDy + rec.dec.h },
                { x: spineX, y: nextY }
              ],
              labelPos: { x: spineX - 22, y: decDy + rec.dec.h + 17 }
            });
          } else if (elseBox) {
            shiftBox(elseBox, spineX - elseBox.entryX, nextY);
            placedNodes.push(...elseBox.placedNodes);
            internalEdges.push(...elseBox.internalEdges);
            loopBreaks.push(...elseBox.loopBreaks);
            loopContinues.push(...elseBox.loopContinues);
            internalEdges.push({
              fromId: rec.dec.id,
              toId: elseBox.entryPort.nodeId,
              role: 'false',
              pts: [
                { x: spineX, y: decDy + rec.dec.h },
                { x: elseBox.entryPort.x, y: elseBox.entryPort.y }
              ],
              labelPos: { x: spineX - 22, y: decDy + rec.dec.h + 17 }
            });
            openExits.push(...elseBox.openExits);
            curY = nextY + elseBox.h;
            break;
          } else {
            openExits.push({
              nodeId: rec.dec.id,
              x: spineX,
              y: decDy + rec.dec.h,
              role: 'false',
              side: 'bottom'
            });
            curY = rowBottom;
            break;
          }
          curY = nextY;
        }

        return {
          w: totalW,
          h: curY,
          entryX: spineX,
          placedNodes,
          internalEdges,
          entryPort: { nodeId: armRecords[0].dec.id, x: spineX, y: 0 },
          openExits,
          loopBreaks,
          loopContinues
        };
      }

      function buildLoopBox(loopStmt, containerId) {
        const lblAr = loopStmt.loopKind === 'for' ? 'حلقة تكرار for' : 'حلقة شرطية while';
        const lblEn = loopStmt.loopKind === 'for' ? 'For loop' : 'While loop';
        const head = createNode('hexagon', 'loop', loopStmt.headerText, lblAr, lblEn, loopStmt.headerLoc || loopStmt.loc, containerId, 'loop');
        const bodyBox = buildSequenceBox(loopStmt.body, containerId);

        const innerSpine = Math.max(head.w / 2, bodyBox.entryX);
        const spineX = LOOP_BACK_PAD + innerSpine;
        const innerRight = Math.max(head.w / 2, bodyBox.w - bodyBox.entryX);
        const exitRailX = spineX + innerRight + 26;
        const totalW = exitRailX + LOOP_EXIT_PAD * 0.45;
        const backRailX = 16;

        const bodyTopY = head.h + V_GAP;
        shiftBox(bodyBox, spineX - bodyBox.entryX, bodyTopY);

        const placedNodes = [{ node: head, dx: spineX - head.w / 2, dy: 0 }].concat(bodyBox.placedNodes);
        const internalEdges = [
          {
            fromId: head.id,
            toId: bodyBox.entryPort.nodeId,
            role: 'loop',
            pts: [
              { x: spineX, y: head.h },
              { x: bodyBox.entryPort.x, y: bodyBox.entryPort.y }
            ],
            labelPos: { x: spineX + 26, y: head.h + 15 }
          }
        ].concat(bodyBox.internalEdges);

        const headLeftX = spineX - head.w / 2;
        const headRightX = spineX + head.w / 2;
        const headMidY = head.h / 2;
        let maxBottomY = bodyTopY + bodyBox.h;

        // وصل جميع مخارج جسم الحلقة وتعليمات continue بسهم العودة إلى رأس الحلقة
        const backSources = bodyBox.openExits.concat(
          bodyBox.loopContinues.map(c => ({ nodeId: c.nodeId, x: c.x, y: c.y, viaPts: c.viaPts, isContinue: true }))
        );
        backSources.forEach((srcPort, bIdx) => {
          let pts;
          if (srcPort.isContinue) {
            const prefix = srcPort.viaPts && srcPort.viaPts.length
              ? srcPort.viaPts.map(p => ({ x: p.x, y: p.y }))
              : [{ x: srcPort.x, y: srcPort.y }];
            pts = prefix.concat([
              { x: backRailX, y: srcPort.y },
              { x: backRailX, y: headMidY },
              { x: headLeftX, y: headMidY }
            ]);
          } else {
            const turnY = Math.max(maxBottomY + 18, srcPort.y + 18);
            maxBottomY = Math.max(maxBottomY, turnY);
            const startPts = [{ x: srcPort.x, y: srcPort.y }];
            if (srcPort.side === 'right' && srcPort.railX !== undefined) {
              startPts.push({ x: srcPort.railX, y: srcPort.y });
              startPts.push({ x: srcPort.railX, y: turnY });
            } else {
              startPts.push({ x: srcPort.x, y: turnY });
            }
            pts = startPts.concat([
              { x: backRailX, y: turnY },
              { x: backRailX, y: headMidY },
              { x: headLeftX, y: headMidY }
            ]);
          }
          internalEdges.push({
            fromId: srcPort.nodeId,
            toId: head.id,
            role: 'back',
            pts,
            labelPos: bIdx === 0 ? { x: backRailX + 18, y: headMidY - 12 } : null
          });
        });

        // مخارج الحلقة إلى ما بعدها: خروج الشرط + أي تعليمة break
        const openExits = [
          {
            nodeId: head.id,
            x: headRightX,
            y: headMidY,
            role: 'exit',
            side: 'right',
            railX: exitRailX,
            labelOnExit: { x: (headRightX + exitRailX) / 2, y: headMidY - 10 }
          }
        ];
        for (const brk of bodyBox.loopBreaks) {
          openExits.push({
            nodeId: brk.nodeId,
            x: brk.x,
            y: brk.y,
            prePts: brk.viaPts,
            role: 'next',
            side: 'right',
            railX: exitRailX
          });
        }

        return {
          w: totalW,
          h: maxBottomY + 8,
          entryX: spineX,
          placedNodes,
          internalEdges,
          entryPort: { nodeId: head.id, x: spineX, y: 0 },
          openExits,
          loopBreaks: [],
          loopContinues: []
        };
      }

      function buildSequenceBox(stmts, containerId) {
        const boxes = stmts.map(s => buildStmtBox(s, containerId));
        if (boxes.length === 0) {
          const noop = createNode('rect', 'process', 'pass', 'فارغ', 'Empty', { startLine: 1, endLine: 1 }, containerId, 'process');
          return makeSingleNodeBox(noop, null);
        }
        if (boxes.length === 1) return boxes[0];

        let spineX = 0;
        for (const b of boxes) spineX = Math.max(spineX, b.entryX);

        let maxRight = 0;
        for (const b of boxes) maxRight = Math.max(maxRight, b.w - b.entryX);
        const totalW = spineX + maxRight;

        const placedNodes = [];
        const internalEdges = [];
        const loopBreaks = [];
        const loopContinues = [];
        let pendingExits = [];
        let curY = 0;

        for (let idx = 0; idx < boxes.length; idx++) {
          const b = boxes[idx];
          shiftBox(b, spineX - b.entryX, curY);
          placedNodes.push(...b.placedNodes);
          internalEdges.push(...b.internalEdges);
          loopBreaks.push(...b.loopBreaks);
          loopContinues.push(...b.loopContinues);

          if (idx > 0 && pendingExits.length > 0) {
            for (const ex of pendingExits) {
              const pts = routeExitToPort(ex, b.entryPort.x, b.entryPort.y);
              let lblPos = ex.labelOnExit || null;
              if (!lblPos && (ex.role === 'false' || ex.role === 'exit')) {
                lblPos = { x: ex.x - 22, y: ex.y + 16 };
              }
              internalEdges.push({
                fromId: ex.nodeId,
                toId: b.entryPort.nodeId,
                role: ex.role || 'next',
                pts,
                labelPos: lblPos
              });
            }
          }

          pendingExits = b.openExits;
          curY += b.h + (idx < boxes.length - 1 ? V_GAP : 0);
        }

        return {
          w: totalW,
          h: curY,
          entryX: spineX,
          placedNodes,
          internalEdges,
          entryPort: boxes[0].entryPort,
          openExits: pendingExits,
          loopBreaks,
          loopContinues
        };
      }

      function materializeContainer(meta, entryNode, stmts, terminalFactory) {
        const bodyBox = stmts.length ? buildSequenceBox(stmts, meta.id) : null;
        let fullBox;

        const entryBox = makeSingleNodeBox(entryNode, null);
        const parts = [entryBox];
        if (bodyBox) parts.push(bodyBox);

        let endNode = null;
        if (!bodyBox || bodyBox.openExits.length > 0) {
          endNode = terminalFactory();
          if (endNode) parts.push(makeSingleNodeBox(endNode, 'return'));
        }

        // تجميع الأجزاء عمودياً داخل الحاوية
        let spineX = 0;
        let maxRight = 0;
        for (const p of parts) {
          spineX = Math.max(spineX, p.entryX);
          maxRight = Math.max(maxRight, p.w - p.entryX);
        }

        const placedNodes = [];
        const internalEdges = [];
        let pendingExits = [];
        let curY = 0;

        for (let idx = 0; idx < parts.length; idx++) {
          const p = parts[idx];
          shiftBox(p, spineX - p.entryX, curY);
          placedNodes.push(...p.placedNodes);
          internalEdges.push(...p.internalEdges);

          if (idx > 0 && pendingExits.length > 0) {
            for (const ex of pendingExits) {
              const pts = routeExitToPort(ex, p.entryPort.x, p.entryPort.y);
              let lblPos = ex.labelOnExit || null;
              if (!lblPos && (ex.role === 'false' || ex.role === 'exit')) {
                lblPos = { x: ex.x - 22, y: ex.y + 16 };
              }
              internalEdges.push({
                fromId: ex.nodeId,
                toId: p.entryPort.nodeId,
                role: ex.role || 'next',
                pts,
                labelPos: lblPos
              });
            }
          }
          pendingExits = p.openExits;
          curY += p.h + (idx < parts.length - 1 ? V_GAP : 0);
        }

        const innerW = Math.max(320, spineX + maxRight);
        const containerW = innerW + CONTAINER_PAD_X * 2;
        const containerH = CONTAINER_HEADER_H + curY + CONTAINER_PAD_BOTTOM;
        const offsetX = CONTAINER_PAD_X + Math.max(0, (innerW - (spineX + maxRight)) / 2);
        const offsetY = CONTAINER_HEADER_H;

        const nodeIds = [];
        const edgeIds = [];
        for (const pn of placedNodes) {
          pn.node.relX = offsetX + pn.dx;
          pn.node.relY = offsetY + pn.dy;
          nodeIds.push(pn.node.id);
        }
        for (const ie of internalEdges) {
          const relPts = ie.pts.map(pt => ({ x: offsetX + pt.x, y: offsetY + pt.y }));
          const relLbl = ie.labelPos ? { x: offsetX + ie.labelPos.x, y: offsetY + ie.labelPos.y } : null;
          const e = createEdge(ie.fromId, ie.toId, ie.role, meta.id, relPts, relLbl);
          e.relPoints = relPts;
          e.relLabelPos = relLbl;
          edgeIds.push(e.id);
        }

        const container = {
          id: meta.id,
          kind: meta.kind, // 'function' | 'main'
          collapsible: meta.kind === 'function',
          name: meta.name,
          signature: meta.signature,
          titleAr: meta.titleAr,
          titleEn: meta.titleEn,
          loc: meta.loc,
          x: 0,
          y: 0,
          w: containerW,
          h: containerH,
          collapsedH: CONTAINER_HEADER_H,
          nodeIds,
          edgeIds
        };
        containers.push(container);
      }

      /* 1. بناء حاويات الدوال القابلة للطي */
      for (const fn of ir.functions) {
        const sig = `${fn.declarationKeyword || 'def'} ${fn.name}(${fn.paramsText})`;
        const cId = `c-fn-${fn.name}-${fn.loc.startLine}`;
        const entry = createNode(
          'pill',
          'func_start',
          sig,
          `بداية الدالة ${fn.name}`,
          `Function ${fn.name}`,
          { startLine: fn.loc.startLine, endLine: fn.loc.startLine },
          cId,
          'func'
        );
        materializeContainer(
          {
            id: cId,
            kind: 'function',
            name: fn.name,
            signature: sig,
            titleAr: `دالة: ${sig}`,
            titleEn: `Function: ${sig}`,
            loc: fn.loc
          },
          entry,
          fn.body,
          () => createNode(
            'pill',
            'func_end',
            'end def',
            `نهاية الدالة ${fn.name}`,
            `End ${fn.name}`,
            { startLine: fn.loc.endLine, endLine: fn.loc.endLine },
            cId,
            'end'
          )
        );
      }

      /* 2. بناء مسار التنفيذ الرئيسي (إذا وُجدت تعليمات في المستوى الأعلى أو لم توجد دوال) */
      if (ir.body.length > 0 || ir.functions.length === 0) {
        const firstLine = ir.body.length ? ir.body[0].loc.startLine : (coverage.analyzedRanges[0] ? coverage.analyzedRanges[0].startLine : 1);
        const lastLine = ir.body.length ? ir.body[ir.body.length - 1].loc.endLine : firstLine;
        const cId = 'c-main';
        const startNode = createNode(
          'pill',
          'start',
          'Start',
          'البداية',
          'Start',
          { startLine: firstLine, endLine: firstLine },
          cId,
          'start'
        );
        materializeContainer(
          {
            id: cId,
            kind: 'main',
            name: 'main',
            signature: 'main',
            titleAr: ir.functions.length > 0 ? 'مسار التنفيذ الرئيسي (المستوى الأعلى)' : 'مسار التنفيذ',
            titleEn: ir.functions.length > 0 ? 'Main Execution Flow (Top-level)' : 'Execution Flow',
            loc: { startLine: firstLine, endLine: lastLine }
          },
          startNode,
          ir.body,
          () => createNode(
            'pill',
            'end',
            'End',
            'النهاية',
            'End',
            { startLine: lastLine, endLine: lastLine },
            cId,
            'end'
          )
        );
      }

      /* التحقّق من ميزانية تعقيد المخطط الواحد بدون اقتطاع أي عقدة */
      if (allNodes.length > budgets.MAX_CHART_NODES) {
        return {
          exceededBudget: {
            code: 'MAX_CHART_NODES',
            measured: allNodes.length,
            limit: budgets.MAX_CHART_NODES
          }
        };
      }
      if (allEdges.length > budgets.MAX_CHART_EDGES) {
        return {
          exceededBudget: {
            code: 'MAX_CHART_EDGES',
            measured: allEdges.length,
            limit: budgets.MAX_CHART_EDGES
          }
        };
      }

      /* 3. تثبيت الإحداثيات المطلقة لجميع الحاويات في العرض الكامل */
      let maxW = 360;
      for (const c of containers) maxW = Math.max(maxW, c.w);
      const canvasW = maxW + 32;
      const nodeMap = new Map(allNodes.map(n => [n.id, n]));
      const edgeMap = new Map(allEdges.map(e => [e.id, e]));

      let cursorY = 16;
      for (const c of containers) {
        c.x = Math.round((canvasW - c.w) / 2);
        c.y = cursorY;
        for (const nid of c.nodeIds) {
          const n = nodeMap.get(nid);
          n.x = c.x + n.relX;
          n.y = c.y + n.relY;
        }
        for (const eid of c.edgeIds) {
          const e = edgeMap.get(eid);
          e.points = e.relPoints.map(pt => ({ x: c.x + pt.x, y: c.y + pt.y }));
          e.labelPos = e.relLabelPos ? { x: c.x + e.relLabelPos.x, y: c.y + e.relLabelPos.y } : null;
        }
        cursorY += c.h + CONTAINER_GAP_Y;
      }

      const canvasH = Math.max(220, cursorY - CONTAINER_GAP_Y + 18);

      return {
        exceededBudget: null,
        graph: {
          width: canvasW,
          height: canvasH,
          containerGapY: CONTAINER_GAP_Y,
          containers,
          nodes: allNodes,
          edges: allEdges,
          coverage
        }
      };
    }

    return { build };
  })();

  /* ---------- محوّل اللغة لـ Python وسجل اللغات المستقبلي (LanguageRegistry) ---------- */
  const pythonAdapter = {
    id: 'python',
    label: { ar: 'Python', en: 'Python' },
    examples: STARTER_EXAMPLES,
    scanOutline,
    snapCustomRange,
    parse(sourceText, scopeOrNull, customBudgets, selection) {
      const budgets = Object.assign({}, BUDGETS, customBudgets || {});
      const bytes = utf8ByteLength(sourceText);
      if (bytes > budgets.MAX_INPUT_BYTES) {
        const actualKb = (bytes / 1024).toFixed(1);
        const maxKb = Math.round(budgets.MAX_INPUT_BYTES / 1024);
        return {
          status: 'error',
          diagnostic: makeDiagnostic(
            'budget',
            'MAX_INPUT_BYTES',
            1,
            1,
            `حجم الكود الملصق (${actualKb} KB) يتجاوز ميزانية الإدخال الآمنة (${maxKb} KB).`,
            `Pasted input size (${actualKb} KB) exceeds the safe intake budget (${maxKb} KB).`,
            'الصق ملف Python واحداً أو وحدة برمجية أصغر للتحليل المحلي.',
            'Paste a single Python file or smaller module for local static analysis.',
            { measured: bytes, limit: budgets.MAX_INPUT_BYTES }
          )
        };
      }

      const { norm, lines } = splitNormalizedLines(sourceText);
      const totalLines = selection ? selection.totalLines : lines.length;
      const selectedStart = selection ? selection.startLine : 1;
      const selectedEnd = selection ? selectedStart + lines.length - 1 : totalLines;

      const hasAnyCode = lines.some(l => {
        const tr = l.trim();
        return tr !== '' && !tr.startsWith('#');
      });
      if (!norm.trim() || !hasAnyCode) {
        return {
          status: 'empty',
          totalLines,
          bytes,
          coverage: computeCoverage(totalLines, selectedStart, selectedEnd)
        };
      }

      const outline = selection ? null : scanOutline(norm, budgets);

      let sliceStart = 1;
      let sliceEnd = totalLines;
      let activeScope = null;
      if (selection) {
        sliceStart = selectedStart;
        sliceEnd = selectedEnd;
        activeScope = { startLine: sliceStart, endLine: sliceEnd };
      } else if (scopeOrNull && scopeOrNull.startLine && scopeOrNull.endLine) {
        sliceStart = Math.max(1, Math.min(totalLines, Math.floor(scopeOrNull.startLine)));
        sliceEnd = Math.max(sliceStart, Math.min(totalLines, Math.floor(scopeOrNull.endLine)));
        activeScope = Object.assign({}, scopeOrNull, { startLine: sliceStart, endLine: sliceEnd });
      }

      const sliceLines = selection ? lines : lines.slice(sliceStart - 1, sliceEnd);
      const lineOffset = sliceStart - 1;
      const coverage = computeCoverage(totalLines, sliceStart, sliceEnd);

      try {
        const tokens = tokenizePython(sliceLines, lineOffset, budgets);
        const ir = parsePythonTokens(tokens, sliceLines, lineOffset, budgets);
        ir.coverage = coverage;
        return {
          status: 'ok',
          ir,
          outline,
          coverage,
          activeScope,
          bytes
        };
      } catch (err) {
        if (err instanceof ParseAbort && err.diagnostic) {
          const diag = err.diagnostic;
          // إذا تجاوز الملف الكامل ميزانية الرموز أو الـ AST وكانت هناك عدّة دوال/مناطق، انتقل لاختيار النطاق الصريح بدون اقتطاع صامت
          if (
            diag.category === 'budget' &&
            (diag.code === 'MAX_TOKENS' || diag.code === 'MAX_AST_NODES') &&
            !activeScope &&
            outline.units.length > 1
          ) {
            return {
              status: 'needs_scope',
              reason: {
                code: diag.code,
                measured: diag.measured,
                limit: diag.limit,
                messageAr: `${diag.messageAr} اختر دالة كاملة أو منطقة من القائمة أدناه لتحليلها بدقّة بدون اقتطاع.`,
                messageEn: `${diag.messageEn} Choose a complete function or top-level region below to analyze without truncation.`
              },
              outline,
              totalLines,
              bytes
            };
          }
          return {
            status: 'error',
            diagnostic: diag,
            outline,
            coverage,
            activeScope,
            bytes
          };
        }
        throw err;
      }
    }
  };

  function jsParser() {
    if (globalScope.acorn) return globalScope.acorn;
    if (typeof module !== 'undefined' && module.exports) return require('./vendor/acorn.js');
    if (typeof importScripts === 'function' && globalScope.location.protocol !== 'blob:') {
      importScripts('vendor/acorn.js');
      return globalScope.acorn;
    }
    throw new Error('Local JavaScript parser has not been loaded');
  }

  // The view serializes _factory synchronously, before the job language is known.
  // Give that factory a private channel back to its page. Python never requests Acorn.
  function pageBlobFactory() {
    if (typeof document === 'undefined' || typeof BroadcastChannel !== 'function') return khatwaExecWorkerFactory;
    const scriptURL = new URL('vendor/acorn.js', document.currentScript?.src || document.baseURI);
    let channel, parserBlob;
    function loadParserBlob() {
      // A classic local script can load from file:// even when fetch(file:) is unavailable.
      // Capture the UMD factory in its own realm without changing the page's module loader.
      return new Promise((resolve, reject) => {
        const frame = document.createElement('iframe');
        frame.hidden = true;
        document.body.appendChild(frame);
        const win = frame.contentWindow;
        let factory;
        win.define = (_, fn) => { factory = fn; };
        win.define.amd = {};
        const script = win.document.createElement('script');
        script.src = scriptURL.href;
        script.onload = () => {
          try {
            if (typeof factory !== 'function') throw new Error('Invalid local Acorn distribution');
            resolve(new Blob(['(', factory.toString(), ')(self.acorn = {});'], { type: 'text/javascript' }));
          } catch (err) { reject(err); }
          finally { frame.remove(); }
        };
        script.onerror = () => { frame.remove(); reject(new Error('Cannot load local Acorn')); };
        win.document.head.appendChild(script);
      });
    }
    const factory = function (scope) { return khatwaExecWorkerFactory(scope); };
    factory.toString = () => {
      if (!channel) {
        channel = new BroadcastChannel('khatwa-acorn-' + crypto.getRandomValues(new Uint32Array(4)).join('-'));
        channel.onmessage = async ({ data }) => {
          if (data !== 'load') return;
          try {
            parserBlob ||= loadParserBlob();
            channel.postMessage(await parserBlob);
          } catch {
            parserBlob = null;
            channel.postMessage(null);
          }
        };
      }
      return 'function(scope){(' + khatwaExecWorkerFactory.toString() + ')(scope,' + JSON.stringify(channel.name) + ')}';
    };
    return factory;
  }

  let pendingParser;
  function prepareBlobParser() {
    if (pendingParser) return pendingParser;
    pendingParser = new Promise((resolve, reject) => {
      const channel = new BroadcastChannel(parserChannel);
      const timer = setTimeout(() => { channel.close(); reject(new Error('Acorn load timeout')); }, BUDGETS.WATCHDOG_MS);
      channel.onmessage = ({ data }) => {
        clearTimeout(timer);
        channel.close();
        if (!(data instanceof Blob)) { reject(new Error('Local Acorn unavailable')); return; }
        const url = URL.createObjectURL(data);
        try { importScripts(url); resolve(); }
        catch (err) { reject(err); }
        finally { URL.revokeObjectURL(url); }
      };
      channel.postMessage('load');
    }).catch(err => { pendingParser = null; throw err; });
    return pendingParser;
  }

  function jsTree(source, budgets, offset = 0) {
    let tokens = 0;
    const deadline = Date.now() + budgets.WATCHDOG_MS;
    const tree = jsParser().parse(source, {
      ecmaVersion: 2022, sourceType: 'script', locations: true,
      allowImportExportEverywhere: true, allowAwaitOutsideFunction: true,
      onToken(token) {
        if (tokens % 64 === 0 && Date.now() >= deadline) {
          throwBudget('WATCHDOG_MS', token.loc.start.line + offset, 1, budgets.WATCHDOG_MS, budgets.WATCHDOG_MS,
            'انتهت مهلة تحليل JavaScript.', 'JavaScript analysis timed out.');
        }
        if (++tokens > budgets.MAX_TOKENS) throwBudget('MAX_TOKENS', token.loc.start.line + offset, 1,
          tokens, budgets.MAX_TOKENS, 'تجاوز عدد الرموز الحد.', 'Token budget exceeded.');
      }
    });
    return { tree, tokens };
  }

  function jsOutline(tree, lines, offset = 0, totalLines = lines.length) {
    const units = [];
    for (const node of tree.body) {
      const fn = node.type === 'FunctionDeclaration';
      const startLine = node.loc.start.line + offset, endLine = node.loc.end.line + offset;
      const last = units[units.length - 1];
      if (!fn && last?.kind === 'region' && startLine - last.startLine < REGION_SOFT_LINES) {
        last.endLine = endLine;
        last.codeLines = endLine - last.startLine + 1;
        continue;
      }
      const name = fn ? node.id?.name || 'function' : 'JavaScript';
      units.push({ id: 'js-' + node.start, kind: fn ? 'function' : 'region', name,
        signature: fn ? 'function ' + name : 'Top-level (' + startLine + ')',
        labelAr: fn ? 'الدالة ' + name : 'تعليمات المستوى الأعلى', labelEn: fn ? 'Function ' + name : 'Top-level statements', startLine, endLine, codeLines: endLine - startLine + 1 });
    }
    const functionsCount = units.filter(u => u.kind === 'function').length;
    return { units, functionsCount, regionsCount: units.length - functionsCount, totalLines, firstLongLine: null };
  }

  function javascriptIR(source, tree, tokens, budgets, offset) {
    const text = n => source.slice(n.start, n.end);
    const loc = n => ({ startLine: n.loc.start.line + offset, endLine: n.loc.end.line + offset });
    function reject(n, feature = n.type) {
      const line = loc(n).startLine;
      throw new ParseAbort(makeDiagnostic('unsupported', 'UNSUPPORTED_CONSTRUCT', line, n.loc.start.column + 1,
        'صيغة JavaScript غير مدعومة: ' + feature + ' في السطر ' + line + '.',
        'Unsupported JavaScript construct: ' + feature + ' on line ' + line + '.',
        'استخدم صيغة أبسط.', 'Use a supported statement or expression.', { construct: feature }));
    }
    let nodes = 0;
    function validate(n, depth) {
      if (++nodes > budgets.MAX_AST_NODES || depth > budgets.MAX_NESTING_DEPTH) {
        const deep = depth > budgets.MAX_NESTING_DEPTH;
        throwBudget(deep ? 'MAX_NESTING_DEPTH' : 'MAX_AST_NODES', loc(n).startLine, 1,
          deep ? depth : nodes, deep ? budgets.MAX_NESTING_DEPTH : budgets.MAX_AST_NODES,
          'تجاوز البرنامج حد التحليل.', 'JavaScript analysis budget exceeded.');
      }
      switch (n.type) {
        case 'Program': case 'BlockStatement': case 'IfStatement': case 'ForStatement':
        case 'WhileStatement': case 'ReturnStatement':
        case 'ExpressionStatement': case 'VariableDeclarator': case 'Identifier':
        case 'TemplateLiteral': case 'TemplateElement':
        case 'ArrayExpression': case 'ObjectExpression': break;
        case 'BinaryExpression':
          if (!['+','-','*','/','%','**','<','<=','>','>=','==','!=','===','!=='].includes(n.operator)) reject(n, n.operator);
          break;
        case 'AssignmentExpression':
          if (!['=','+=','-=','*=','/=','%=','**=','&&=','||=','??='].includes(n.operator)) reject(n, n.operator);
          break;
        case 'LogicalExpression': case 'UpdateExpression':
        case 'MemberExpression': break;
        case 'CallExpression': {
          const callee = n.callee;
          if (callee.type === 'Identifier') break;
          if (callee.type !== 'MemberExpression' || callee.computed) reject(n);
          const method = callee.property.name;
          if (!(callee.object.name === 'console' && method === 'log') &&
              !['set', 'get', 'has', 'delete'].includes(method)) reject(n, method);
          break;
        }
        case 'ForOfStatement': if (n.await) reject(n, 'for await'); break;
        case 'VariableDeclaration': if (!['let','const'].includes(n.kind)) reject(n, n.kind); break;
        case 'FunctionDeclaration':
          if (n.async || n.generator || depth !== 1) reject(n, n.async ? 'async' : 'generator or nested function');
          break;
        case 'BreakStatement': case 'ContinueStatement': if (n.label) reject(n, 'label'); break;
        case 'UnaryExpression': if (!['+','-','!','~','typeof'].includes(n.operator)) reject(n, n.operator); break;
        case 'Property': if (n.kind !== 'init' || n.method || n.computed) reject(n); break;
        case 'Literal': if (n.regex || n.bigint !== undefined) reject(n); break;
        case 'NewExpression': if (n.callee.type !== 'Identifier' || n.callee.name !== 'Map') reject(n); break;
        default: reject(n);
      }
      for (const child of Object.values(n)) {
        if (Array.isArray(child)) {
          for (const item of child) if (item?.type) validate(item, depth + 1);
        } else if (child?.type) validate(child, depth + 1);
      }
    }
    validate(tree, 0);
    const sequence = n => n.type === 'BlockStatement' ? n.body.flatMap(statement) : statement(n);
    function statement(n) {
      const range = loc(n);
      switch (n.type) {
        case 'BlockStatement': return sequence(n);
        case 'VariableDeclaration': return n.declarations.map(d => d.init
          ? { kind: 'Assign', target: text(d.id), op: '=', exprText: text(d.init), loc: loc(d) }
          : { kind: 'Action', exprText: n.kind + ' ' + text(d.id), loc: loc(d) });
        case 'ExpressionStatement': {
          const e = n.expression;
          if (e.type === 'AssignmentExpression') return [{ kind: 'Assign', target: text(e.left), op: e.operator, exprText: text(e.right), loc: range }];
          const output = e.type === 'CallExpression' && e.callee.type === 'MemberExpression' &&
            e.callee.object.name === 'console' && e.callee.property.name === 'log';
          return [{ kind: 'Action', exprText: text(e), ioKind: output ? 'output' : null, loc: range }];
        }
        case 'IfStatement': {
          const arms = [];
          let part = n;
          while (part?.type === 'IfStatement') {
            arms.push({ clause: arms.length ? 'elif' : 'if', testText: text(part.test),
              loc: { startLine: loc(part).startLine, endLine: loc(part.test).endLine }, body: sequence(part.consequent) });
            part = part.alternate;
          }
          return [{ kind: 'Branch', arms, elseBody: part ? sequence(part) : null,
            elseLoc: part ? loc(part) : null, loc: range }];
        }
        case 'ForStatement': case 'WhileStatement': case 'ForOfStatement':
          return [{ kind: 'Loop', loopKind: n.type === 'WhileStatement' ? 'while' : 'for',
            headerText: source.slice(n.start, n.body.start).trim(), headerLoc: { startLine: range.startLine,
              endLine: range.startLine + source.slice(n.start, n.body.start).trimEnd().split('\n').length - 1 },
            loc: range, body: sequence(n.body) }];
        case 'FunctionDeclaration': return [{ kind: 'FuncDef', declarationKeyword: 'function', name: n.id.name, paramsText: n.params.map(text).join(', '),
          headerLine: range.startLine, body: sequence(n.body), loc: range }];
        case 'ReturnStatement': return [{ kind: 'Return', exprText: n.argument ? text(n.argument) : '', loc: range }];
        case 'BreakStatement': case 'ContinueStatement': {
          const jumpKind = n.type === 'BreakStatement' ? 'break' : 'continue';
          return [{ kind: 'Jump', jumpKind, exprText: jumpKind, loc: range }];
        }
        default: reject(n);
      }
    }
    const statements = tree.body.flatMap(statement);
    return { kind: 'Program', language: 'javascript', body: statements.filter(s => s.kind !== 'FuncDef'),
      functions: statements.filter(s => s.kind === 'FuncDef'), stats: { tokensCount: tokens, astNodesCount: nodes } };
  }

  const javascriptAdapter = {
    id: 'javascript', label: { ar: 'JavaScript', en: 'JavaScript' },
    examples: [
      ['variables', 'المتغيرات والإخراج', 'Variables and output', 'let score = 8;\nconst total = score + 2;\nconsole.log(total);'],
      ['grade', 'النجاح من 50', 'Pass from 50', 'const grade = 50;\nif (grade >= 50) {\n  console.log("Pass");\n} else {\n  console.log("Try again");\n}'],
      ['loop', 'حلقة عدّ', 'Counting loop', 'for (let i = 0; i < 3; i++) {\n  console.log(i);\n}'],
      ['function', 'دالة بوسيط', 'Function with a parameter', 'function double(n) {\n  return n * 2;\n}\nconst result = double(5);']
    ].map(([id, ar, en, code], i) => ({ id, num: '0' + (i + 1), title: { ar, en }, desc: { ar, en }, code })),
    snapCustomRange,
    outlineJob(source, budgets) { return this.parse(source, null, budgets, null, true); },
    scanOutline(source, budgets) {
      const result = this.outlineJob(source, budgets);
      if (!result.outline) throw new ParseAbort(result.diagnostic);
      return result.outline;
    },
    parse(source, scope, customBudgets, selection, outlineOnly = false) {
      const budgets = Object.assign({}, BUDGETS, customBudgets);
      const bytes = utf8ByteLength(source);
      if (bytes > budgets.MAX_INPUT_BYTES) return { status: 'error', bytes,
        diagnostic: makeDiagnostic('budget', 'MAX_INPUT_BYTES', 1, 1, 'تجاوز حجم النص الحد.', 'Input byte budget exceeded.',
          '', '', { measured: bytes, limit: budgets.MAX_INPUT_BYTES }) };
      const { lines } = splitNormalizedLines(source);
      const total = selection?.totalLines ?? lines.length;
      const start = selection?.startLine ?? scope?.startLine ?? 1;
      const end = selection ? start + lines.length - 1 : scope?.endLine ?? total;
      const slice = selection ? lines : lines.slice(start - 1, end);
      const coverage = computeCoverage(total, start, end);
      try {
        const long = slice.findIndex(l => l.length > budgets.MAX_LINE_CHARS);
        if (long >= 0) throwBudget('MAX_LINE_CHARS', long + start, 1, slice[long].length, budgets.MAX_LINE_CHARS,
          'تجاوز طول السطر الحد.', 'Line length budget exceeded.');
        const code = slice.join('\n');
        const { tree, tokens } = jsTree(code, budgets, start - 1);
        const outline = jsOutline(tree, slice, start - 1, total);
        if (outlineOnly) return { status: 'outline', outline, bytes };
        const ir = javascriptIR(code, tree, tokens, budgets, start - 1);
        if (!tree.body.length) return { status: 'empty', totalLines: total, bytes, coverage, outline };
        ir.coverage = coverage;
        return { status: 'ok', ir, outline, bytes, coverage, activeScope: selection || scope ? { startLine: start, endLine: end } : null };
      } catch (err) {
        if (err instanceof ParseAbort) return { status: 'error', diagnostic: err.diagnostic };
        if (err instanceof RangeError) return { status: 'error', diagnostic: makeDiagnostic(
          'budget', 'MAX_NESTING_DEPTH', start, 1, 'تجاوز عمق التحليل الحد.', 'JavaScript parser nesting limit exceeded.') };
        if (!(err instanceof SyntaxError)) throw err;
        const line = start - 1 + err.loc.line;
        return { status: 'error', diagnostic: makeDiagnostic('syntax', 'JS_SYNTAX', line, err.loc.column + 1,
          'خطأ في صياغة JavaScript في السطر ' + line + '، العمود ' + (err.loc.column + 1) + '.',
          err.message.replace(/ \(\d+:\d+\)$/, '') + ' on line ' + line + ', column ' + (err.loc.column + 1) + '.') };
      }
    }
  };

  function cppParser() {
    if (!globalScope.KhatwaCppParser && typeof module !== 'undefined' && module.exports) require('./vendor/lezer-cpp/parser.js');
    if (!globalScope.KhatwaCppParser && typeof importScripts === 'function') {
      importScripts('./vendor/lezer-cpp/parser.js');
    }
    if (!globalScope.KhatwaCppParser) throw new Error('Local C++ parser unavailable');
    return globalScope.KhatwaCppParser;
  }

  function cppIR(code, budgets, offset, totalLines) {
    const starts = [0];
    for (let i = 0; i < code.length; i++) if (code[i] === '\n') starts.push(i + 1);
    function row(pos) {
      let low = 0, high = starts.length;
      while (high - low > 1) {
        const m = (low + high) >> 1;
        if (starts[m] <= pos) low = m; else high = m;
      }
      return offset + low + 1;
    }
    const loc = n => ({ startLine: row(n.from), endLine: row(Math.max(n.from, n.to - 1)) });
    const text = n => code.slice(n.from, n.to);
    const diagnostic = (n, category, tag, ar, en) => new ParseAbort(makeDiagnostic(
      category, tag, row(n.from), n.from - starts[row(n.from) - offset - 1] + 1, ar, en
    ));
    const reject = n => { throw diagnostic(n, 'unsupported', 'CPP_UNSUPPORTED',
      'هذه البنية خارج نطاق تحليل C++ التجريبي.', 'Unsupported C++ structure in this preview: ' + n.name + '.'); };
    const kids = n => {
      const out = [];
      for (let child = n.firstChild; child; child = child.nextSibling) out.push(child);
      return out;
    };
    const clean = n => kids(n).filter(c => !['LineComment','BlockComment','Comment'].includes(c.name));
    let parser;
    try { parser = cppParser(); } catch (_) {
      throw new ParseAbort(makeDiagnostic('error','CPP_PARSER_LOAD',offset+1,1,
        'تعذّر تحميل محلّل C++ المحلي. افتح الموقع عبر HTTP أو HTTPS.',
        'Could not load the local C++ parser. Serve the page over HTTP or HTTPS.'));
    }
    const tree = parser.parse(code);
    const excluded = new Set(['TemplateDeclaration','ClassSpecifier','StructSpecifier','SwitchStatement',
      'TryStatement','ThrowStatement','LambdaExpression','GotoStatement','DoStatement','DoWhileStatement',
      'ForRangeStatement','RangeForStatement','NamespaceDefinition']);
    const deadline = Date.now() + budgets.WATCHDOG_MS;
    const stack = [{n: tree.topNode, depth: 0}];
    let nodes = 0;
    while (stack.length) {
      const {n,depth} = stack.pop();
      if (++nodes > budgets.MAX_AST_NODES || depth > budgets.MAX_NESTING_DEPTH || Date.now() >= deadline) {
        throw diagnostic(n, 'budget', 'CPP_LIMIT', 'وصل التحليل إلى حد الموارد.', 'C++ analysis reached a resource limit.');
      }
      if (n.type.isError) throw diagnostic(n, 'syntax', 'CPP_SYNTAX', 'راجع صياغة C++ في هذا السطر.', 'Check C++ syntax on this line.');
      if (excluded.has(n.name)) reject(n);
      const children = kids(n);
      for (let i = children.length - 1; i >= 0; i--) stack.push({n: children[i], depth: depth+1});
    }
    const outlines = [];
    const ir = { kind: 'Program', language: 'cpp', body: [], functions: [], stats: { tokensCount: nodes, astNodesCount: nodes } };
    function sequence(n, loopDepth) {
      if (!n) return [];
      if (n.name !== 'CompoundStatement') return statement(n, loopDepth);
      return clean(n).filter(x => x.name !== '{' && x.name !== '}').flatMap(x => statement(x,loopDepth));
    }
    function statement(n, loopDepth = 0) {
      const range = loc(n);
      const list = clean(n);
      switch (n.name) {
        case 'CompoundStatement': return sequence(n, loopDepth);
        case 'Declaration': {
          const simple = /^(?:(?:const|static)\s+)*(?:int|long|short|double|float|bool|char|auto|std::string)\s+([A-Za-z_]\w*)(?:\s*=\s*([\s\S]+))?\s*;$/u.exec(text(n).trim());
          if (!simple || !list.some(x => x.name === 'InitDeclarator' || x.name === 'Identifier')) return reject(n);
          return simple[2] ? [{kind:'Assign',target:simple[1],op:'=',exprText:simple[2].trim(),loc:range}]
            : [{kind:'Action',exprText:text(n),loc:range}];
        }
        case 'ExpressionStatement': {
          const expr = text(n).trim().replace(/;$/, '');
          const assign = /^([A-Za-z_]\w*)\s*(=(?!=)|\+=|-=|\*=|\/=|%=)\s*([\s\S]+)$/.exec(expr);
          if (assign) return [{kind:'Assign',target:assign[1],op:assign[2],exprText:assign[3],loc:range}];
          const io = /^(?:std::)?cout\s*<</.test(expr) ? 'output' : /^(?:std::)?cin\s*>>/.test(expr) ? 'input' : null;
          const child = list[0];
          if (!child || (!io && !['UpdateExpression','CallExpression'].includes(child.name))) return reject(n);
          return [{kind:'Action',exprText:expr,ioKind:io,loc:range}];
        }
        case 'IfStatement': {
          const clause = list.findIndex(x => x.name === 'ConditionClause');
          if (clause < 0 || !list[clause+1]) return reject(n);
          const cond = list[clause];
          const alt = list.findIndex(x => x.name === 'else');
          const alternative = alt < 0 ? null : list[alt+1];
          return [{kind:'Branch', arms:[{clause:'if',testText:text(cond).slice(1,-1).trim(),
            loc:{startLine:range.startLine,endLine:loc(cond).endLine},body:sequence(list[clause+1],loopDepth)}],
            elseBody: alternative ? sequence(alternative,loopDepth) : null,
            elseLoc: alternative ? loc(alternative) : null,loc:range}];
        }
        case 'ForStatement': case 'WhileStatement': {
          const loopKind = n.name === 'ForStatement' ? 'for' : 'while';
          const body = list.at(-1);
          if (!body || body.name === ')' || (loopKind === 'for' && list.some(x => x.name === ':'))) return reject(n);
          const header = code.slice(n.from,body.from).trimEnd();
          return [{kind:'Loop',loopKind,headerText:header,
            headerLoc:{startLine:range.startLine,endLine:row(n.from+header.length-1)},loc:range,
            body:sequence(body,loopDepth+1)}];
        }
        case 'ReturnStatement':
          return [{kind:'Return',exprText:text(n).trim().replace(/^return\b/,'').replace(/;$/,'').trim(),loc:range}];
        case 'BreakStatement': case 'ContinueStatement': {
          if (!loopDepth) return reject(n);
          const jumpKind = n.name === 'BreakStatement' ? 'break' : 'continue';
          return [{kind:'Jump',jumpKind,exprText:jumpKind,loc:range}];
        }
        default: return reject(n);
      }
    }
    for (const n of clean(tree.topNode)) {
      const range = loc(n);
      if (n.name === 'PreprocDirective') {
        if (!/^\s*#\s*include\s*[<"][^>"\r\n]+[>"]\s*$/.test(text(n))) reject(n);
        continue; // Includes are neither loaded nor executed by static analysis.
      }
      if (n.name === 'UsingDeclaration' && /^using\s+namespace\s+std\s*;\s*$/.test(text(n))) continue;
      if (n.name === 'FunctionDefinition') {
        const list = clean(n);
        const decl = list.find(x => x.name === 'FunctionDeclarator');
        const block = list.find(x => x.name === 'CompoundStatement');
        const name = decl?.firstChild;
        const params = decl && clean(decl).find(x => x.name === 'ParameterList');
        if (!decl || !block || name?.name !== 'Identifier' || !params || list.some(x => ['TemplateDeclaration','FunctionSpecifier'].includes(x.name))) reject(n);
        const fnName = text(name), paramsText = text(params).slice(1,-1).trim(), signature = fnName+'('+paramsText+')';
        outlines.push({id:'cpp-fn-'+n.from,kind:'function',name:fnName,signature,labelAr:'الدالة '+fnName,labelEn:'Function '+fnName,
          ...range, codeLines:range.endLine-range.startLine+1});
        ir.functions.push({kind:'FuncDef',declarationKeyword:code.slice(n.from,decl.from).trim() || 'C++',
          name:fnName,paramsText,headerLine:range.startLine,body:sequence(block,0),loc:range});
      } else {
        ir.body.push(...statement(n));
      }
    }
    if (ir.body.length) {
      const startLine=ir.body[0].loc.startLine, endLine=ir.body.at(-1).loc.endLine;
      outlines.push({id:'cpp-region-'+startLine,kind:'region',name:'C++',signature:'C++',
        labelAr:'تعليمات المستوى الأعلى',labelEn:'Top-level statements',startLine,endLine,codeLines:endLine-startLine+1});
    }
    return {ir,outline:{units:outlines,functionsCount:ir.functions.length,regionsCount:ir.body.length?1:0,totalLines,firstLongLine:null}};
  }

  const cppAdapter = {
    id: 'cpp', label:{ar:'C++',en:'C++'}, snapCustomRange,
    examples:[
      ['cpp-branch','اختيار وطباعة','Branch and output','#include <iostream>\nint main() {\n  int score = 70;\n  if (score >= 50) {\n    std::cout << "Pass";\n  } else {\n    std::cout << "Retry";\n  }\n  return 0;\n}'],
      ['cpp-loop','حلقة ومجموع','Loop and sum','int main() {\n  int total = 0;\n  for (int i = 1; i <= 3; i++) {\n    total += i;\n  }\n  return total;\n}']
    ].map(([id,ar,en,code],i)=>({id,num:'0'+(i+1),title:{ar,en},desc:{ar:'تحليل فقط، بدون تشغيل',en:'Static analysis only'},code})),
    outlineJob(source,budgets) { return this.parse(source,null,budgets,null,true); },
    scanOutline(source,budgets) {
      const response=this.outlineJob(source,budgets);
      if (!response.outline) throw new ParseAbort(response.diagnostic);
      return response.outline;
    },
    parse(source,scope,customBudgets,selection,outlineOnly=false) {
      const budgets=Object.assign({},BUDGETS,customBudgets);
      const bytes=utf8ByteLength(source);
      const {lines}=splitNormalizedLines(source);
      const totalLines=selection?.totalLines ?? lines.length;
      const start=selection?.startLine ?? scope?.startLine ?? 1;
      const end=selection ? start+lines.length-1 : scope?.endLine ?? totalLines;
      const slice=selection ? lines : lines.slice(start-1,end);
      const coverage=computeCoverage(totalLines,start,end);
      if (bytes>budgets.MAX_INPUT_BYTES || slice.some(line=>line.length>budgets.MAX_LINE_CHARS)) return {
        status:'error',diagnostic:makeDiagnostic('budget','CPP_INPUT_LIMIT',start,1,'تجاوز النص حد حجم المحلل.','C++ input exceeds the analyzer limit.')
      };
      try {
        const {ir,outline}=cppIR(slice.join('\n'),budgets,start-1,totalLines);
        if (outlineOnly) return {status:'outline',outline,bytes};
        if (!ir.body.length && !ir.functions.length) return {status:'empty',totalLines,bytes,coverage,outline};
        ir.coverage=coverage;
        return {status:'ok',ir,outline,bytes,coverage,activeScope:selection||scope?{startLine:start,endLine:end}:null};
      } catch (err) {
        if (err instanceof ParseAbort) return {status:'error',diagnostic:err.diagnostic};
        throw err;
      }
    }
  };

  const adapters = new Map([[pythonAdapter.id, pythonAdapter], [javascriptAdapter.id, javascriptAdapter], [cppAdapter.id, cppAdapter]]);
  const LanguageRegistry = {
    get(langId) { return adapters.get(langId || 'python') || pythonAdapter; },
    list() { return Array.from(adapters.values()); }
  };

  /* ---------- نقطة الدخول الموحّدة لمعالجة طلب التحليل (Worker & Node) ---------- */
  function analyzeJob(payload) {
    const req = payload || {};
    const budgets = Object.assign({}, BUDGETS, req.budgets || {});
    const adapter = LanguageRegistry.get(req.language || 'python');
    const source = typeof req.source === 'string' ? req.source : '';

    if (req.mode === 'outline') {
      if (adapter.outlineJob) return adapter.outlineJob(source, budgets);
      const bytes = utf8ByteLength(source);
      if (bytes > budgets.MAX_INPUT_BYTES) {
        return adapter.parse(source, null, budgets);
      }
      const outline = adapter.scanOutline(source, budgets);
      return { status: 'outline', outline, bytes };
    }

    const candidate = req.selection;
    const selection = candidate && Number.isSafeInteger(candidate.startLine) &&
      Number.isSafeInteger(candidate.totalLines) && candidate.startLine > 0 &&
      candidate.startLine <= candidate.totalLines ? candidate : null;
    const parsed = adapter.parse(source, req.scope || null, budgets, selection);
    if (parsed.status !== 'ok') {
      return parsed;
    }

    const built = FlowGraphBuilder.build(parsed.ir, parsed.coverage, budgets);
    if (built.exceededBudget) {
      const b = built.exceededBudget;
      const isNodes = b.code === 'MAX_CHART_NODES';
      if (!parsed.activeScope && parsed.outline.units.length > 1) {
        return {
          status: 'needs_scope',
          reason: {
            code: b.code,
            measured: b.measured,
            limit: b.limit,
            messageAr: isNodes
              ? `ينتج عن الملف الكامل ${b.measured} خطوة في المخطط (ميزانية العرض الواحد: ${b.limit} خطوة). اختر دالة كاملة أو منطقة من القائمة لعرض مخططها بوضوح بدون اقتطاع أي سطر.`
              : `ينتج عن الملف الكامل ${b.measured} سهماً في المخطط (ميزانية العرض الواحد: ${b.limit} سهم). اختر دالة أو منطقة من القائمة لعرضها بوضوح.`,
            messageEn: isNodes
              ? `Full input builds ${b.measured} flowchart nodes (single-view budget: ${b.limit} nodes). Select a complete function or top-level region below to visualize without truncation.`
              : `Full input builds ${b.measured} flowchart edges (single-view budget: ${b.limit} edges). Select a complete function or top-level region below.`
          },
          outline: parsed.outline,
          totalLines: parsed.coverage.totalLines,
          bytes: parsed.bytes
        };
      }

      return {
        status: 'error',
        diagnostic: makeDiagnostic(
          'budget',
          b.code,
          parsed.coverage.analyzedRanges[0] ? parsed.coverage.analyzedRanges[0].startLine : 1,
          1,
          isNodes
            ? `تحتوي هذه المنطقة وحدها على ${b.measured} عقدة في المخطط، وهو ما يتجاوز ميزانية العرض الواحد (${b.limit} عقدة).`
            : `تحتوي هذه المنطقة وحدها على ${b.measured} سهماً في المخطط، وهو ما يتجاوز ميزانية العرض الواحد (${b.limit} سهم).`,
          isNodes
            ? `This selected scope alone generates ${b.measured} flowchart nodes, exceeding the single-view budget (${b.limit} nodes).`
            : `This selected scope alone generates ${b.measured} flowchart edges, exceeding the single-view budget (${b.limit} edges).`,
          'اختر دالة أصغر أو قسّم الدالة الكبيرة إلى دوال فرعية.',
          'Pick a smaller function/region or split the large function into helper functions.',
          { measured: b.measured, limit: b.limit }
        ),
        outline: parsed.outline,
        coverage: parsed.coverage,
        activeScope: parsed.activeScope,
        bytes: parsed.bytes
      };
    }

    return {
      status: 'ok',
      ir: parsed.ir,
      graph: built.graph,
      outline: parsed.outline,
      coverage: parsed.coverage,
      activeScope: parsed.activeScope,
      bytes: parsed.bytes
    };
  }

  /* ---------- استقبال رسائل Web Worker (مع خطاف تأخير اختياري لاختبارات المهلة والإلغاء) ---------- */
  const isDedicatedWorker =
    typeof WorkerGlobalScope !== 'undefined' &&
    typeof self !== 'undefined' &&
    self instanceof WorkerGlobalScope;

  if (isDedicatedWorker) {
    self.onmessage = function (ev) {
      const msg = ev && ev.data ? ev.data : {};
      const jobId = msg.jobId;
      const simDelay = Number(msg.simulateDelayMs) || 0;

      const executeAndReply = function () {
        const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
        try {
          const result = analyzeJob(msg);
          const elapsedMs = Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0);
          self.postMessage({ jobId, ok: true, elapsedMs, result });
        } catch (err) {
          self.postMessage({
            jobId,
            ok: false,
            error: err && err.message ? String(err.message) : 'Static analyzer internal error'
          });
        }
      };

      if (simDelay > 0) {
        const startSpin = Date.now();
        while (Date.now() - startSpin < simDelay) {
          // محاكاة ضغط حسابي لاختبار الإلغاء الفوري ومهلة الحماية (terminate)
        }
      }
      if (msg.language === 'javascript' && parserChannel && !globalScope.acorn) {
        prepareBlobParser().then(executeAndReply, () => self.postMessage({ jobId, ok: true, result: {
          status: 'error', diagnostic: makeDiagnostic('error', 'JS_PARSER_LOAD', 1, 1,
            'تعذّر تحميل محلل JavaScript المحلي.', 'Could not load the local JavaScript parser.')
        } }));
      } else { executeAndReply(); }
    };
  }

  const exported = {
    BUDGETS,
    STARTER_EXAMPLES,
    LanguageRegistry,
    pythonAdapter,
    FlowGraphBuilder,
    analyzeJob,
    utf8ByteLength,
    computeCoverage,
    scanOutline,
    snapCustomRange,
    _factory: pageBlobFactory()
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  if (globalScope) {
    globalScope.KhatwaExecEngine = exported;
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : this);
