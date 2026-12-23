// The page a stranger with a link gets: a field with their name, one button, and the code field when
// the link has no code. It is not the studio's page: it loads no file and holds only what it needs, the
// typeface included. Its script takes the `#` part out of the address at once and sends nothing
// until the press.

import type { Translate } from '../../../shared/index.ts';
import { NAME_LETTER } from '../../../shared/values/said.ts';
import { MAX_GUEST_NAME } from '../../../shared/values/share.ts';
import { logo } from '../../pages/brand/logo.ts';
import { POINTER_RULES } from '../../pages/brand/person.ts';
import { FONT_TYPE } from '../../pages/fonts.ts';
import { type Html, html, trusted } from '../../pages/html.ts';
import { pointer, TOGETHER_RULES, TONE_RULES, together } from '../../pages/share/together.ts';
import { viewAttributes } from '../../pages/shell.ts';
import { SKIN_LOGO } from '../../pages/skin/logo.ts';
import { type Skin, skinView } from '../../pages/skin.ts';
import { themeCss } from '../../theme/theme-css.ts';

const CODE = String.raw`(function(){
var F=document.querySelector('form'),L=document.querySelector('[data-code]'),N=document.querySelector('input[name="name"]'),I=document.querySelector('input[name="code"]'),B=document.querySelector('button'),S=document.querySelector('[data-said]'),P=document.querySelector('.side .who-name');
var held=location.hash.slice(1),secret=location.pathname.split('/').pop(),busy=false;
if(held){history.replaceState(null,'',location.pathname);L.hidden=true}
function letters(){return (N.value.normalize('NFKC').match(${NAME_LETTER})||[]).join('')}
N.addEventListener('input',function(e){
if(!e.isComposing){var v=letters();if(N.value!==v)N.value=v}
P.textContent=N.value||N.defaultValue
});
function say(key){S.textContent=key?S.getAttribute('data-'+key):''}
function free(){busy=false;B.disabled=false}
F.addEventListener('submit',function(e){
e.preventDefault();
if(busy)return;
var code=(held||I.value).toUpperCase().split(/\s+/).join('');
if(!code){I.focus();return}
busy=true;B.disabled=true;say('');
fetch('/join',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({secret:secret,code:code,name:letters()})}).then(function(r){
if(r.status===204){location.replace('/');return}
if(r.status===403){held='';L.hidden=false;say('wrong');free();return}
F.remove();say('dead')
},free)
})
})()`;

/** The script's code, for tests that run it. */
export const JOIN_CODE = CODE;

/**
 * The few rules of the page, on the studio's tokens: the block over the form on a phone, the two
 * beside each other from 768 px. The block is a picture of the sharing with the guest on it, and
 * nothing of the draft: a stranger opens this page.
 */
const RULES = `
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
body {
  margin: 0;
  background: var(--st-color-ground);
  color: var(--st-color-ink);
  font-family: var(--st-font-body);
  line-height: 1.5;
}
.side { position: relative; overflow: hidden; height: 224px; background: var(--st-color-canvas); color: var(--st-color-ink); }
.side > .share-scene { position: absolute; top: -148px; left: calc(50% - 200px); }
.side .who { translate: 90px 329px; }
.side .share-gate { padding: var(--st-space-6) var(--st-space-12); }
.side .share-gate > .k-logo { height: 48px; }
/* The guest's own thread, with a light on it; the others stand back. */
.side .share-threads > g { opacity: 0.4; }
.side .share-threads > [data-tone="1"] { opacity: 1; stroke-width: 2.5; }
@media (prefers-reduced-motion: no-preference) {
  .side [data-tone="1"] > .share-light { animation: share-run calc(var(--st-motion-flash) * 3) ease-in-out both; animation-delay: calc(var(--st-motion-slow) * 5); }
}
.in { display: grid; align-content: center; gap: var(--st-space-16); min-width: 0; padding: var(--st-space-24); }
@media (min-width: 768px) {
  body {
    display: grid;
    align-content: center;
    justify-items: center;
    min-height: 100vh;
    min-height: 100dvh;
    padding: var(--st-space-24);
  }
  main {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    overflow: hidden;
    width: 100%;
    max-width: 880px;
    min-height: 440px;
    border-radius: var(--st-radius-lg);
    background: var(--st-color-panel);
    box-shadow: 0 0 0 1px var(--st-color-line);
  }
  .side { height: auto; }
  .side > .share-scene { top: calc(50% - 220px); }
  .in { padding: var(--st-space-32); }
}
form { display: grid; gap: var(--st-space-16); margin: 0; }
h1 { margin: 0; font-size: 28px; font-weight: var(--st-font-weight-medium); line-height: 1.2; overflow-wrap: anywhere; }
p { margin: 0; font-size: 16px; }
.lead span { color: var(--st-color-ink-mid); }
label { display: grid; gap: var(--st-space-6); font-weight: var(--st-font-weight-bold); font-size: 14px; }
input {
  min-height: 48px;
  padding: 0 var(--st-space-14);
  border: 0;
  border-radius: var(--st-radius-sm);
  background: var(--st-color-panel);
  box-shadow: inset 0 0 0 1px var(--st-color-line-strong);
  color: var(--st-color-ink);
  font-family: var(--st-font-body);
  font-size: 20px;
}
input[name="code"] {
  font-family: var(--st-font-mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
button {
  min-height: 48px;
  padding: 0 var(--st-space-16);
  border: 0;
  border-radius: var(--st-radius-sm);
  background: var(--st-color-accent);
  color: var(--st-color-on-accent);
  font: inherit;
  font-size: 16px;
  font-weight: var(--st-font-weight-medium);
  cursor: pointer;
  overflow-wrap: anywhere;
}
button:disabled { opacity: 0.6; }
:focus-visible { outline: 2px solid var(--st-color-accent); outline-offset: 2px; }
[data-said] { color: var(--st-color-fix); }
[data-said]:empty { display: none; }
.keep { color: var(--st-color-ink-mid); font-size: 14px; }
`;

const face = (font: Buffer): string =>
  `@font-face { font-family: "Figtree"; font-style: normal; font-weight: 300 900; font-display: swap; src: url("data:${FONT_TYPE};base64,${font.toString('base64')}") format("woff2"); }`;

/** `font`: the regular face's bytes, set into the page. */
export function joinPage(
  deps: { t: Translate; skin: Skin; font: Buffer },
  input: { nonce: string; name: string },
): string {
  const { t } = deps;
  const title = t('studio.guest.join.title');
  const name: Html = html`<label><span>${t('studio.guest.join.name')}</span><input type="text" name="name" value="${input.name}" maxlength="${MAX_GUEST_NAME}" required autocomplete="given-name" autocapitalize="words" spellcheck="false"></label>`;
  const code: Html = html`<label data-code><span>${t('studio.guest.join.code')}</span><input type="text" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>`;
  return html`<!doctype html>
<html lang="en"${viewAttributes(skinView(deps.skin))}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${title} - kitvas</title>
<style nonce="${input.nonce}">${trusted(`${face(deps.font)}${themeCss()}${SKIN_LOGO}${POINTER_RULES}${TONE_RULES}${TOGETHER_RULES}${RULES}`)}</style>
</head>
<body>
<main>
<div class="k-dark side">${together(logo('full', { label: 'kitvas', className: 'k-logo-brand' }), pointer(1, input.name))}</div>
<div class="in">
<h1>${title}</h1>
<p class="lead"><strong>${t('studio.guest.join.lead')}</strong> <span>${t('studio.guest.join.leadMore')}</span></p>
<form>
${name}
${code}
<button type="submit">${t('studio.guest.join')}</button>
</form>
<p data-said role="alert" data-wrong="${t('studio.guest.join.wrong')}" data-dead="${t('studio.guest.join.dead')}"></p>
<p class="keep">${t('studio.guest.join.keep')}</p>
</div>
</main>
<script nonce="${input.nonce}">${trusted(CODE)}</script>
</body>
</html>
`.text;
}
