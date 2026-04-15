/**
 * Polyfill básico para AbortController en entornos antiguos (Android 4.4 / RN < 0.62)
 * Permite que el código use new AbortController() sin crashear, 
 * aunque la cancelación real del fetch dependa del soporte del motor.
 */

if (typeof global.AbortController === 'undefined') {
  class AbortSignal {
    constructor() {
      this.aborted = false;
      this._listeners = [];
    }
    addEventListener(type, listener) {
      if (type === 'abort') {
        this._listeners.push(listener);
      }
    }
    removeEventListener(type, listener) {
      if (type === 'abort') {
        this._listeners = this._listeners.filter(l => l !== listener);
      }
    }
    dispatchEvent(type) {
      if (type === 'abort') {
        this.aborted = true;
        this._listeners.forEach(l => l());
      }
    }
  }

  class AbortController {
    constructor() {
      this.signal = new AbortSignal();
    }
    abort() {
      this.signal.dispatchEvent('abort');
    }
  }

  global.AbortController = AbortController;
  global.AbortSignal = AbortSignal;
  
  console.log('Polyfill: AbortController definido para compatibilidad con API 19');
}
