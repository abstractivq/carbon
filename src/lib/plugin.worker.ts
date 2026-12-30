import { newQuickJSWASMModuleFromVariant, newVariant, shouldInterruptAfterDeadline } from 'quickjs-emscripten-core';
import release from '@jitl/quickjs-wasmfile-release-sync';
import wasmLocation from '@jitl/quickjs-wasmfile-release-sync/wasm?url';

self.onmessage = async ({ data }) => {
  try {
    const engine = await newQuickJSWASMModuleFromVariant(newVariant(release, { wasmLocation }));
    const vm = engine.newContext();
    vm.runtime.setMemoryLimit(12 * 1024 * 1024);
    vm.runtime.setMaxStackSize(384 * 1024);
    vm.runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + 500));
    let result = '';
    try {
      const source = '(function(board) { "use strict";\n' + data.code + '\n})';
      const output = vm.evalCode(data.check ? source :
        'JSON.stringify(' + source + '(' + JSON.stringify(data.board) + '))',
        'plugin.js', { type: 'global', compileOnly: data.check });
      if (output.error) {
        output.error.dispose();
        throw Error();
      }
      if (!data.check && vm.typeof(output.value) === 'string') result = vm.getString(output.value);
      output.value.dispose();
    } finally { vm.dispose(); }
    if (data.check) return self.postMessage({ ok: true });
    if (result && result.length <= 16000) {
      const value = JSON.parse(result);
      if (typeof value === 'string' && value.trim() && value.length <= 4000)
        return self.postMessage({ note: value });
      if (typeof value?.message === 'string' && value.message.trim() && value.message.length <= 300)
        return self.postMessage({ message: value.message });
      if (Array.isArray(value?.items) && value.items.length && value.items.length <= 50 &&
          value.items.every((v: unknown) => typeof v === 'string' && v.trim() && v.length <= 200))
        return self.postMessage({ items: value.items });
    }
    self.postMessage({ error: 'Плагин вернул неподдерживаемый результат' });
  } catch {
    self.postMessage({ error: data.check ? 'Не удалось проверить JavaScript' : 'Ошибка плагина или превышен лимит ресурсов' });
  }
};
