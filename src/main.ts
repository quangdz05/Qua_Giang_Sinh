import './style.css';
import './layout.css';
import './cute.css';
import { ChristmasScene, RevealScene } from './scene';
import { ChristmasAudio } from './audio';
import { MotionAccess, ShakeDetector } from './motion';

type Reward = { id: string; emoji: string; title: string; description: string };
type Message = { id: string; title: string; message: string; signature: string; cat?: number; catCaption?: string; gift?: Reward };
type SavedWish = Message & { openedAt: string };
const icons = {
  sound: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 6 6m0-6-6 6"/>',
  gift: '<path d="M4 11h16v10H4zm-1-5h18v5H3zm9 0v15"/><path d="M12 6C5-2 3 6 8 6h4Zm0 0c7-8 9 0 4 0h-4Z"/>',
  shake: '<rect x="7" y="3" width="10" height="18" rx="2" transform="rotate(12 12 12)"/><path d="m11 17 2 .4M3 7 1 11l2 4m18-8 2 4-2 4"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  rotate: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 7a7 7 0 0 1 12-1l2 6M4 12l2 6a7 7 0 0 0 12-1"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};
const icon = (name: keyof typeof icons, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const sprig = `<svg class="sprig" viewBox="0 0 96 36" aria-hidden="true"><g fill="none" stroke="#809468" stroke-width="1.2"><path d="M4 29Q35 25 72 6M15 27 10 13m12 12-3-18m12 15-1-18m10 14L41 2m6 12L54 2M21 26l13 7m-3-11 16 7m-6-12 16 5m-7-10 17 4"/></g><g fill="#a7373d"><circle cx="64" cy="21" r="4.5"/><circle cx="73" cy="25" r="4"/><circle cx="72" cy="16" r="4.2"/></g><g fill="#e9bf72"><circle cx="63" cy="19.5" r="1"/><circle cx="71" cy="14.5" r="1"/></g></svg>`;

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div class="experience">
    <div class="ambient ambient-one"></div><div class="ambient ambient-two"></div>
    <div class="background-stars" aria-hidden="true">${Array.from({ length: 24 }, (_, i) => `<i style="--x:${(i * 31.7 + 4) % 100}%;--y:${(i * 19.3 + 6) % 100}%;--delay:${i % 7}s;--size:${i % 3 + 1}px"></i>`).join('')}</div>
    <header class="site-header">
      <a class="brand" href="./" aria-label="Một mùa an lành — trang chủ">${sprig}<span>Một mùa an lành</span></a>
      <div class="header-right"><button class="text-button collection-button" id="collection-button" aria-label="Những lời chúc đã mở">${icon('heart')}<span>Lời chúc</span><span class="count-badge" id="saved-count">0</span></button></div>
    </header>
    <main class="main-experience">
      <section class="intro" aria-labelledby="hero-title">
        <h1 id="hero-title">Lắc nhẹ, <em>nhận yêu thương.</em></h1>
      </section>
      <div id="tree-stage" class="tree-stage" aria-busy="true">
        <div class="scene-loader" id="scene-loader"><span class="loader-star">✧</span><span>Đang thắp sáng cây thông…</span></div>
      </div>
      <div class="tree-caption" id="tree-caption"><span class="orbit-line">⤺</span><span>Vuốt xoay cây · Lắc để nhận quà</span><span class="orbit-line right">⤻</span></div>
      <section class="actions" aria-label="Nhận quà Giáng sinh">
        <div class="gift-hint" id="gift-hint" aria-live="polite">${icon('gift')}<span>Những điều bất ngờ đang đợi bạn</span></div>
        <button class="gold-button shake-button" id="shake-button">${icon('shake')}<span class="label-desktop">Lắc cây nhận quà</span><span class="label-mobile">Lắc nhận quà</span>${icon('arrow', 'button-arrow')}</button>
        <p class="shake-helper" id="shake-helper">Lắc điện thoại hoặc chạm nút để nhận quà</p>
      </section>
      <div class="scene-keyboard" aria-label="Xoay cây bằng nút"><button class="icon-button" id="rotate-left" aria-label="Xoay cây sang trái">‹</button><span>XOAY CÂY</span><button class="icon-button" id="rotate-right" aria-label="Xoay cây sang phải">›</button></div>
    </main>
    <footer class="site-footer"><span>Gửi một chút ấm áp, đến một người đặc biệt.</span><span class="footer-note">MADE OF LITTLE WONDERS <span>✧</span></span></footer>
    <div id="toast" class="toast" role="status"></div>
    <dialog id="greeting-dialog" class="greeting-dialog" aria-labelledby="greeting-title">
      <div class="greeting-heart" aria-hidden="true">♡</div>
      <p class="greeting-eyebrow">MỘT MÓN QUÀ NHỎ TỪ ANH</p>
      <div class="greeting-cat" aria-hidden="true"></div>
      <h2 id="greeting-title">Giáng sinh bình an,<br/><em>gửi em iuuu</em></h2>
      <p class="greeting-copy">Anh giấu một chút yêu thương trên cây thông.<br/>Em mở từng món quà cùng anh nhé.</p>
      <button class="gold-button" id="open-christmas-gifts">Mở quà của anh ${icon('heart')}</button>
      <p class="greeting-signature">Thương em, từ anh yêu</p>
    </dialog>
    <dialog id="gift-dialog" class="gift-dialog" aria-labelledby="wish-title">
      <div class="reveal-sparkles" aria-hidden="true"></div>
      <button class="icon-button dialog-close" id="close-gift" aria-label="Đóng lời chúc">${icon('close')}</button>
      <div id="reveal-stage" class="reveal-stage" aria-hidden="true"></div>
      <article class="wish-card">
        <div class="card-eyebrow">ANH GỬI RIÊNG EM</div><div class="card-star" aria-hidden="true">— &nbsp; ✧ &nbsp; —</div>
        <figure class="cat-meme"><div id="cat-art" class="cat-art" role="img" aria-label="Mèo Giáng sinh dễ thương"></div><figcaption id="cat-caption"></figcaption></figure>
        <div class="reward-icon" id="reward-icon" aria-hidden="true"></div>
        <h2 id="wish-title"></h2><p class="reward-description" id="reward-description"></p>
        <div class="reward-divider" aria-hidden="true">✧</div><p class="wish-message" id="wish-message"></p>
        <div class="card-decoration" aria-hidden="true"><span></span>${sprig}<span></span></div>
        <p class="wish-signature" id="wish-signature"></p>
        <button class="text-button back-button" id="back-to-tree">Về cây thông ${icon('arrow')}</button>
      </article>
    </dialog>
    <dialog id="collection-dialog" class="collection-dialog" aria-labelledby="collection-title">
      <button class="icon-button dialog-close" id="close-collection" aria-label="Đóng bộ sưu tập">${icon('close')}</button>
      <div class="eyebrow">NHỮNG MÓN QUÀ ĐƯỢC GIỮ LẠI</div><h2 id="collection-title">Góc nhỏ <em>yêu thương</em></h2>
      <p class="collection-subtitle">Những món quà và lời thương anh để dành cho em.</p><div id="collection-list" class="collection-list"></div>
    </dialog>
    <div id="confetti-layer" class="confetti-layer" aria-hidden="true"></div>
  </div>`;

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const giftDialog = el<HTMLDialogElement>('gift-dialog');
const collectionDialog = el<HTMLDialogElement>('collection-dialog');
const greetingDialog = el<HTMLDialogElement>('greeting-dialog');
if (new URLSearchParams(location.search).get('from') === 'heart') { greetingDialog.showModal(); document.body.classList.add('modal-open'); }
el('open-christmas-gifts').addEventListener('click', () => greetingDialog.close());
greetingDialog.addEventListener('close', () => { document.body.classList.remove('modal-open'); el('shake-button').focus({ preventScroll: true }); });
const storageKey = 'mot-mua-an-lanh:wishes:v1';
const cycleKey = 'mot-mua-an-lanh:drawn:v1';
let storageWorks = true;
function readStorage<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { storageWorks = false; return fallback; }
}
function writeStorage(key: string, value: unknown) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { storageWorks = false; } }
let saved: SavedWish[] = readStorage<SavedWish[]>(storageKey, []);
if (!Array.isArray(saved)) saved = [];
saved = saved.filter(m => typeof m?.id === 'string' && typeof m.title === 'string' && typeof m.message === 'string' && typeof m.signature === 'string');
let drawn = readStorage<string[]>(cycleKey, []); if (!Array.isArray(drawn)) drawn = [];
let messages: Message[] = [];
let rewards: Reward[] = [];
let rewardBag: Reward[] = [];
let previousReward = '';
let revealScene: RevealScene | null = null;
let christmas: ChristmasScene | null = null;
let motionAccess: MotionAccess | null = null;
const giftMessages = new Map<number, Message>();
let lastFocus: HTMLElement | null = null;
let toastTimer: ReturnType<typeof setTimeout>;
let shakingTimer: ReturnType<typeof setTimeout>;
function toast(text: string) { el('toast').textContent = text; el('toast').classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el('toast').classList.remove('visible'), 4200); }

const audio = new ChristmasAudio();
void audio.configure();
audio.onState = playing => { document.documentElement.dataset.audio = playing ? 'playing' : 'waiting'; };
audio.onFileError = () => { toast('Chưa tải được file nhạc. Giai điệu Giáng sinh dự phòng sẽ tiếp tục phát.'); };
const startAudio = () => { void audio.start().catch(() => {}); };
document.addEventListener('pointerdown', startAudio, { passive: true });
document.addEventListener('keydown', startAudio);

function drawMessage() {
  let available = messages.filter(m => !drawn.includes(m.id));
  if (!available.length) { const last = drawn.at(-1); drawn = []; available = messages.filter(m => m.id !== last); if (!available.length) available = messages; }
  const message = available[Math.floor(Math.random() * available.length)];
  drawn.push(message.id); writeStorage(cycleKey, drawn); return message;
}
function drawReward(): Reward {
  if (!rewardBag.length) {
    rewardBag = [...rewards];
    for (let i = rewardBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rewardBag[i], rewardBag[j]] = [rewardBag[j], rewardBag[i]]; }
    if (rewardBag.length > 1 && rewardBag.at(-1)!.id === previousReward) [rewardBag[0], rewardBag[rewardBag.length - 1]] = [rewardBag[rewardBag.length - 1], rewardBag[0]];
  }
  const reward = rewardBag.pop()!; previousReward = reward.id; return { ...reward };
}
function updateCount() { el('saved-count').textContent = String(saved.length); }
function updateStatus() {
  if (!christmas) return;
  const waiting = christmas.waiting;
  el('gift-hint').innerHTML = `${icon('gift')}<span>${waiting ? `${waiting} món quà đang chờ mở` : christmas.remaining ? 'Một chút yêu thương vẫn còn trên cây' : 'Bạn đã tìm thấy tất cả những món quà'}</span>`;
  const gestureHint = motionAccess?.state === 'waiting' && needsMotionPermission ? 'Chạm nhận quà một lần, rồi lắc nhẹ' : 'Vuốt xoay cây · Lắc để nhận quà';
  el('tree-caption').innerHTML = waiting ? `<span class="caption-spark">✧</span><span>${waiting} hộp quà · Chạm để mở</span><span class="caption-spark">✧</span>` : `<span class="orbit-line">⤺</span><span>${gestureHint}</span><span class="orbit-line right">⤻</span>`;
  el('shake-button').innerHTML = `${icon(christmas.remaining ? 'shake' : 'rotate')}<span class="label-desktop">${christmas.remaining ? 'Lắc cây nhận quà' : 'Treo một mùa yêu thương mới'}</span><span class="label-mobile">${christmas.remaining ? 'Lắc nhận quà' : 'Treo quà mới'}</span>${icon('arrow', 'button-arrow')}`;
}
function shake() {
  if (!christmas || giftDialog.open || collectionDialog.open || greetingDialog.open) return;
  if (!christmas.remaining) {
    if (christmas.waiting) { toast('Vẫn còn những món quà dưới cây. Chạm vào từng hộp để mở nhé!'); return; }
    christmas.reset(); giftMessages.clear(); updateStatus(); toast('Những món quà mới đã được treo lên cây.'); return;
  }
  if (christmas.dropGifts()) {
    audio.shake();
    el('shake-button').classList.add('is-shaking'); el('shake-button').setAttribute('disabled', '');
    el('gift-hint').innerHTML = `${icon('gift')}<span>Một chút phép màu đang rơi xuống…</span>`;
    clearTimeout(shakingTimer); shakingTimer = setTimeout(() => { el('shake-button').classList.remove('is-shaking'); el('shake-button').removeAttribute('disabled'); updateStatus(); }, 2200);
  }
}
el('shake-button').addEventListener('click', shake);
el('rotate-left').addEventListener('click', () => christmas?.rotateBy(-.5));
el('rotate-right').addEventListener('click', () => christmas?.rotateBy(.5));

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = el('confetti-layer'); layer.replaceChildren();
  for (let i = 0; i < 50; i++) { const particle = document.createElement('i'); particle.style.cssText = `--dx:${(Math.random() - .5) * 650}px;--dy:${Math.random() * -330 - 80}px;--r:${Math.random() * 900 - 450}deg;--delay:${Math.random() * .18}s;--color:${['#e6be71', '#fcf0cc', '#a84445', '#91a875'][i % 4]};--w:${Math.random() * 5 + 3}px`; layer.appendChild(particle); }
  setTimeout(() => layer.replaceChildren(), 2500);
}
function remember(message: Message) {
  saved = saved.filter(m => m.id !== message.id);
  saved.unshift({ ...message, openedAt: new Date().toISOString() }); writeStorage(storageKey, saved); updateCount();
}
function displayWish(message: Message, giftIndex = 0) {
  const moods = [
    ['0% 0%', 'Mèo đội mũ Noel cười tít mắt, giơ hai chân đòi ôm', 'Một cái ôm, giao tận tim.'],
    ['100% 0%', 'Mèo mắt long lanh ôm trái tim đỏ', 'Tim này mềm, xin nhẹ tay nha.'],
    ['0% 100%', 'Mèo buồn ngủ quấn chăn len ấm áp', 'Hôm nay cho phép mình nghỉ một chút.'],
    ['100% 100%', 'Mèo thắt nơ xanh ngạc nhiên vui vẻ', 'Ủa, quà xinh này của tui hả?'],
  ];
  const hash = [...message.id].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const index = Number.isInteger(message.cat) && message.cat! >= 0 && message.cat! < 4 ? message.cat! : hash % 4;
  el('cat-art').style.backgroundPosition = moods[index][0];
  el('cat-art').setAttribute('aria-label', moods[index][1]);
  el('cat-caption').textContent = message.catCaption || moods[index][2];
  const reward = message.gift && typeof message.gift.title === 'string' && typeof message.gift.description === 'string' && typeof message.gift.emoji === 'string' ? message.gift : rewards[hash % rewards.length];
  el('wish-title').textContent = reward?.title || message.title;
  el('reward-icon').textContent = reward?.emoji || '💝';
  el('reward-description').textContent = reward?.description || '';
  el('wish-message').textContent = message.message; el('wish-signature').textContent = message.signature;
  lastFocus = document.activeElement as HTMLElement;
  giftDialog.showModal(); document.body.classList.add('modal-open');
  giftDialog.classList.remove('revealed');
  revealScene?.dispose(); revealScene = new RevealScene(el('reveal-stage'), giftIndex);
  revealScene.onReveal = () => { if (giftDialog.open) { giftDialog.classList.add('revealed'); confetti(); } };
  audio.open();
}
function openGift(id: number) {
  if (!messages.length || !rewards.length) { toast('Quà và lời chúc chưa tải xong. Bạn thử lại sau một chút nhé.'); return; }
  const message = giftMessages.get(id) ?? { ...drawMessage(), gift: drawReward() }; giftMessages.set(id, message);
  christmas?.markOpened(id); remember(message); updateStatus(); displayWish(message, id);
}
function closeGift() { giftDialog.close(); }
el('close-gift').addEventListener('click', closeGift); el('back-to-tree').addEventListener('click', closeGift);
giftDialog.addEventListener('close', () => { revealScene?.dispose(); revealScene = null; audio.cancelOpen(); document.body.classList.remove('modal-open'); lastFocus?.focus({ preventScroll: true }); });
giftDialog.addEventListener('click', e => { if (e.target === giftDialog) { const r = giftDialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeGift(); } });

function showCollection() {
  const list = el('collection-list'); list.replaceChildren();
  if (!saved.length) {
    const empty = document.createElement('div'); empty.className = 'empty-collection'; empty.innerHTML = `${icon('gift')}<h3>Món quà đầu tiên đang chờ bạn</h3><p>Lắc cây thông và mở một hộp quà.<br/>Lời chúc của bạn sẽ được giữ lại ở đây.</p><button class="gold-button" id="find-first-gift">Đi tìm món quà ${icon('arrow')}</button>`; list.appendChild(empty);
    empty.querySelector('button')!.addEventListener('click', () => { collectionDialog.close(); el('shake-button').focus(); });
  } else {
    saved.forEach((message, index) => {
      const button = document.createElement('button'); button.className = 'collection-item';
      const number = document.createElement('span'); number.className = 'item-number'; number.textContent = String(saved.length - index).padStart(2, '0');
      const copy = document.createElement('span'); copy.className = 'item-copy';
      const title = document.createElement('strong'); title.textContent = message.gift?.title || message.title;
      const text = document.createElement('span'); text.textContent = message.message;
      copy.append(title, text); button.append(number, copy); button.insertAdjacentHTML('beforeend', icon('arrow'));
      button.addEventListener('click', () => { collectionDialog.close(); displayWish(message, index); }); list.appendChild(button);
    });
  }
  lastFocus = document.activeElement as HTMLElement; collectionDialog.showModal(); document.body.classList.add('modal-open');
}
el('collection-button').addEventListener('click', showCollection);
el('close-collection').addEventListener('click', () => collectionDialog.close());
collectionDialog.addEventListener('close', () => { document.body.classList.remove('modal-open'); lastFocus?.focus({ preventScroll: true }); });

// Safari needs a trusted click (not pointerdown on a touch screen).
// The listener stays installed after a retryable activation failure.
type MotionPermission = typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> };
const motionApi = window.DeviceMotionEvent as MotionPermission | undefined;
const needsMotionPermission = typeof motionApi?.requestPermission === 'function';
const detector = new ShakeDetector();
let motionEnabled = false;
let receivedMotion = false;
function handleMotion(event: DeviceMotionEvent) {
  const validData = [event.acceleration, event.accelerationIncludingGravity].some(axes => axes && [axes.x, axes.y, axes.z].every(value => typeof value === 'number' && Number.isFinite(value)));
  if (!validData) return;
  if (!receivedMotion) {
    receivedMotion = true; document.documentElement.dataset.motionData = 'ready';
    if (needsMotionPermission) toast('Cảm biến đã sẵn sàng. Cầm chắc điện thoại rồi lắc nhẹ nhé.');
  }
  if (document.hidden || !christmas || giftDialog.open || collectionDialog.open || greetingDialog.open) { detector.reset(); return; }
  if (detector.sample(event, performance.now())) shake();
}
function attachMotion() {
  if (motionEnabled) return;
  window.addEventListener('devicemotion', handleMotion, { passive: true }); motionEnabled = true;
  if (navigator.maxTouchPoints > 0) setTimeout(() => {
    if (!receivedMotion && !document.hidden) toast('Chưa nhận được chuyển động. Em thử mở trực tiếp trong Safari và cho phép cảm biến; nút nhận quà vẫn dùng được nhé.');
  }, 5000);
}
motionAccess = new MotionAccess({
  available: window.isSecureContext && !!motionApi,
  requestPermission: needsMotionPermission ? () => motionApi!.requestPermission!() : undefined,
  attach: attachMotion,
  onState: state => {
    document.documentElement.dataset.motionPermission = state;
    if (state === 'denied') toast('Safari chưa được cho phép cảm biến. Em tải lại trang và chọn “Cho phép” khi được hỏi; vẫn có thể chạm nút nhận quà nhé.');
    updateStatus();
  },
});
if (needsMotionPermission) {
  document.addEventListener('click', () => { void motionAccess?.requestFromGesture(); }, { capture: true });
  document.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') void motionAccess?.requestFromGesture(); }, { capture: true });
}
document.addEventListener('visibilitychange', () => detector.reset());

async function init() {
  updateCount();
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}messages.json`);
    if (!response.ok) throw new Error('Cannot load messages');
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error('Invalid messages file');
    messages = data.filter((m): m is Message => typeof m?.id === 'string' && typeof m.title === 'string' && typeof m.message === 'string' && typeof m.signature === 'string');
    if (!messages.length || new Set(messages.map(m => m.id)).size !== messages.length) throw new Error('Messages need unique ids');
    const giftResponse = await fetch(`${import.meta.env.BASE_URL}gifts.json`);
    if (!giftResponse.ok) throw new Error('Cannot load gifts');
    const giftData: unknown = await giftResponse.json();
    if (!Array.isArray(giftData)) throw new Error('Invalid gifts file');
    rewards = giftData.filter((g): g is Reward => typeof g?.id === 'string' && typeof g.emoji === 'string' && typeof g.title === 'string' && typeof g.description === 'string');
    if (!rewards.length || new Set(rewards.map(g => g.id)).size !== rewards.length) throw new Error('Gifts need unique ids');
    // Refresh edited copy for previously opened cards without clearing the collection.
    saved = saved.map(old => {
      const updatedMessage = messages.find(message => message.id === old.id);
      const updatedGift = rewards.find(gift => gift.id === old.gift?.id);
      return { ...old, ...updatedMessage, gift: updatedGift || old.gift };
    });
    writeStorage(storageKey, saved);
  } catch {
    el('gift-hint').innerHTML = `${icon('gift')}<span>Chưa tải được lời chúc</span>`;
    el('shake-helper').textContent = 'Kiểm tra file messages.json và gifts.json rồi tải lại trang nhé.';
    el<HTMLButtonElement>('shake-button').disabled = true;
  }
  try {
    christmas = new ChristmasScene(el('tree-stage'));
    christmas.onGift = openGift; christmas.onLanded = updateStatus; christmas.onImpact = intensity => audio.land(intensity);
    updateStatus();
    el('tree-stage').setAttribute('aria-busy', 'false');
    el('scene-loader').classList.add('loaded');
    setTimeout(() => el('scene-loader').remove(), 650);
    document.querySelector('.experience')!.classList.add('ready');
    if (!storageWorks) toast('Trình duyệt đang chặn lưu dữ liệu. Lời chúc được giữ trong phiên này.');
  } catch (error) {
    console.error(error);
    el('scene-loader').innerHTML = '<span class="loader-star">✧</span><span>Chưa bật được cảnh 3D</span><p>Hãy thử Chrome, Safari hoặc Edge với WebGL được bật.</p>';
    el<HTMLButtonElement>('shake-button').disabled = true;
  }
}
void init();
