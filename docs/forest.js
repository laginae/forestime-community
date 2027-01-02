// SPDX-License-Identifier: MPL-2.0
'use strict';
const id = name => document.getElementById(name);
const lang = new URLSearchParams(location.search).get('lang');
const zh = lang === 'zh' || (lang !== 'en' && /^zh/i.test(navigator.language));
const tr = (english, chinese) => zh ? chinese : english;

if (zh) {
  document.documentElement.lang = 'zh-CN';
  document.title = '森时社区版 v2.0.0 · Forestime Community';
  document.querySelectorAll('[data-zh]').forEach(el => { el.textContent = el.dataset.zh; });
  document.querySelectorAll('[data-aria]').forEach(el => { el.setAttribute('aria-label', el.dataset.aria); });
  id('language').textContent = 'English';
  id('language').lang = 'en';
  id('focus').src = 'images/focus-zh.jpg';
  id('focus').alt = '为春日花园写下两步计划，准备开始计时';
  id('letter').alt = '在竹影书斋中阅读一封信';
  id('guide').href = 'https://github.com/laginae/forestime-community/blob/main/新手指南.md';
}
function switchLink() {
  id('language').href = (zh ? '?lang=en' : '?lang=zh') + (new URLSearchParams(location.search).has('kit')?'&kit=1':'') + location.hash;
}
switchLink();
window.addEventListener('hashchange', switchLink);

const views = [
  ['sakurabridge-dawn',tr('Cherry Bay','樱花湾'),tr('A traveler and a cat cross a bridge under pink blossoms','旅人和小猫走在清晨的樱花桥上')],
  ['bamboospring-autumn',tr('Bamboo Grove','幽篁竹海'),tr('Golden light between the bamboo stalks','秋日暖阳穿过竹林')],
  ['wetland-stars',tr('Firefly Marsh','萤火湿地'),tr('The boardwalk across a wetland under a starry sky','星空下的木栈道穿过湿地')],
  ['beacon',tr('Beacon Isle','星潮灯屿'),tr('A lighthouse and a wooden pier in a custom world','自定义异境中的灯塔与码头')]
];
let index = 0;
function showView(by) {
  index = (index + by + views.length) % views.length;
  const [file,name,description] = views[index];
  id('landscape').src = 'images/' + file + '.jpg';
  id('landscape').alt = description;
  id('place').textContent = name;
  id('index').textContent = String(index + 1).padStart(2,'0') + ' / 04';
}
showView(0);
id('prev').addEventListener('click', () => showView(-1));
id('next').addEventListener('click', () => showView(1));
document.querySelector('.sceneryNav').addEventListener('keydown', event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    showView(event.key === 'ArrowRight' ? 1 : -1);
  }
});

function countTrees() {
  const minutes = id('minutes').valueAsNumber;
  const count = Math.floor(minutes / 25);
  const left = 25 - (minutes % 25);
  id('time').textContent = minutes;
  id('trees').textContent = tr(count + (count === 1 ? ' tree' : ' trees'), count + ' 棵树');
  id('left').textContent = tr(left + ' min to the next tree','再专注 ' + left + ' 分钟，种出下一棵树');
  id('minutes').setAttribute('aria-valuetext', minutes + tr(' minutes, ',' 分钟，') + id('trees').textContent);
}
countTrees();
id('minutes').addEventListener('input',countTrees);

// Release links live in the HTML so downloads also work without JavaScript.
if (location.protocol === 'file:' && new URLSearchParams(location.search).get('kit') === '1') {
  for (const a of document.querySelectorAll('a[data-package]')) {
    a.href = '../' + a.dataset.package;
    a.download = a.dataset.package;
  }
}
