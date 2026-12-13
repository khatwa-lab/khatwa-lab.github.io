/* CPython via pinned, same-origin Pyodide. User source stays inside this worker. */
'use strict';

let runtimePromise;
function loadRuntime() {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const location = new URL('vendor/pyodide/', self.location.href);
      importScripts(new URL('pyodide.js', location).href);
      const harness = await fetch('python-trace-harness.py');
      if (!harness.ok) throw new Error('Python trace harness unavailable');
      const py = await self.loadPyodide({ indexURL: location.href });
      py.runPython(await harness.text());
      return py.globals.get('run_khatwa_trace');
    })().catch(err => {
      runtimePromise = null;
      throw err;
    });
  }
  return runtimePromise;
}

self.addEventListener('message', async event => {
  const message = event.data;
  if (!message || !['warmup', 'trace'].includes(message.type)) return;
  const { id, type } = message;
  const start = performance.now();
  try {
    const trace = await loadRuntime();
    if (type === 'warmup') {
      self.postMessage({ id, type, ok: true, bootMs: Math.round(performance.now() - start) });
      return;
    }
    // The callable receives a value, not Python source interpolation.
    const result = JSON.parse(trace(typeof message.source === 'string' ? message.source : ''));
    self.postMessage({ id, type, result });
  } catch (_) {
    if (type === 'warmup') {
      self.postMessage({ id, type, ok: false });
      return;
    }
    self.postMessage({ id, type, result: {
      status: 'error', truncated: false, steps: [], diagnostic: {
        category: 'runtime', code: 'TRACE_WORKER_ERROR', line: 1, col: 1,
        messageAr: 'تعذّر تحميل أو تشغيل محرك Python المحلي.',
        messageEn: 'The local Python engine could not load or run.',
        hintAr: 'تأكد من توفر ملفات Pyodide وافتح المعاينة عبر HTTP/HTTPS.',
        hintEn: 'Make sure the Pyodide files exist and serve the preview over HTTP/HTTPS.'
      }
    } });
  }
});
