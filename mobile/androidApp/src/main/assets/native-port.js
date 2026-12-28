// SPDX-License-Identifier: MPL-2.0
(() => {
  'use strict';
  if (window !== window.top || location.href !== 'https://mobile.community.forestime.invalid/www/index.html') return;
  let port;
  const queue = [];
  const send = input => {
    const value = typeof input === 'string' ? input : JSON.stringify(input);
    if (port) port.postMessage(value);
    else if (queue.length < 32) queue.push(value);
  };
  Object.defineProperty(window, 'ForestimeCommunityNative', {value: Object.freeze({postMessage:send}), writable:false});
  const accept = event => {
    if (port || event.data !== '{{channel}}' || event.ports.length !== 1) return;
    window.removeEventListener('message',accept);
    port = event.ports[0];
    port.onmessage = reply => {
      let detail;
      try {detail = JSON.parse(reply.data)} catch {return}
      if (typeof detail?.type !== 'string') return;
      window.dispatchEvent(new CustomEvent('forest-community-native', {detail}));
    };
    while (queue.length) port.postMessage(queue.shift());
  };
  window.addEventListener('message', accept);
})();
