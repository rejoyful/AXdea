import { AVATAR_STYLES } from "./config.js";
import { choosePeek } from "./peek-position.js";

// DiceBear 9.x의 표정 레이어만 교체한다. 같은 seed의 머리, 피부색, 옷은 유지된다.
// 각 스타일의 세 프레임은 호기심 → 윙크/눈웃음 → 미소 순서다.
const faces = {
  "fun-emoji": [["cute", "lilSmile"], ["wink", "kissHeart"], ["closed2", "wideSmile"]],
  bottts: [["round", "smile01"], ["hearts", "smile02"], ["happy", "smile01"]],
  adventurer: [["variant03", "variant03"], ["variant21", "variant24"], ["variant20", "variant22"]],
  "big-smile": [["normal", "gapSmile"], ["winking", "kawaii"], ["cheery", "openedSmile"]],
  lorelei: [["variant04", "happy02"], ["variant01", "happy01"], ["variant13", "happy13"]],
  notionists: [["variant04", "variant04"], ["variant01", "variant10"], ["variant03", "variant03"]],
  micah: [["eyes", "surprised"], ["smilingShadow", "pucker"], ["smiling", "laughing"]],
  personas: [["open", "smile"], ["wink", "bigSmile"], ["happy", "bigSmile"]],
};
const styles = AVATAR_STYLES.filter((style) => Object.hasOwn(faces, style));
const pick = (items) => items.length ? items[Math.floor(Math.random() * items.length)] : null;

// 한 바퀴 돌기 전에는 같은 그림체를 반복하지 않는다. 새 라운드에서도 손님이 찾아온다.
function makePicker() {
  let seen = new Set(), previous;
  return (ideas) => {
    const available = ideas.filter((idea) => styles.includes(idea.avatar_style) && idea.avatar_seed);
    const distinct = [...new Set(available.map((idea) => idea.avatar_style))];
    const pool = distinct.length >= 4 ? distinct : styles;
    if (pool.every((style) => seen.has(style))) seen = new Set();
    const remaining = pool.filter((style) => !seen.has(style) && style !== previous);
    const style = pick(remaining.filter((s) => distinct.includes(s))) || pick(remaining) || pick(pool);
    const idea = pick(available.filter((i) => i.avatar_style === style));
    return {
      style,
      seed: idea?.avatar_seed || "axdea-guest-" + Math.floor(Math.random() * 8),
      shown() { previous = style; seen.add(style); },
    };
  };
}

function loadFace({ style, seed }, [eyes, mouth]) {
  const params = new URLSearchParams({ seed, eyes, [style === "notionists" ? "lips" : "mouth"]: mouth });
  if (style === "bottts") params.set("mouthProbability", "100");
  const img = new Image();
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  img.src = `https://api.dicebear.com/9.x/${style}/svg?${params}`;
  return img.decode().then(() => img, () => null);
}

// 절반쯤 나온 채로 그림이 바뀌지 않도록 세 표정을 먼저 준비한다.
async function prepareGuest(avatar) {
  const frames = await Promise.all(faces[avatar.style].map((face) => loadFace(avatar, face)));
  const loaded = frames.filter(Boolean);
  if (!loaded.length) return null;
  const head = document.createElement("div");
  head.className = "peek-head";
  frames.forEach((img, index) => {
    const frame = img || loaded[0].cloneNode();
    frame.className = "peek-frame peek-face-" + index;
    head.append(frame);
  });
  return head;
}

const mitt = '<svg viewBox="0 0 40 30"><path d="M2 29V17C2 10 6 7 12 7 15 0 25 0 28 7 34 7 38 11 38 17V29" fill="#fffdf7" stroke="#263b33" stroke-width="2.3"/><path d="M12 8v5m16-5v5" stroke="#263b33" stroke-width="2.2"/></svg>';
const marks = [
  '<path fill="#ff7894" d="M16 27C12 23 2 17 2 10 2 2 12 0 16 8 20 0 30 2 30 10 30 17 20 23 16 27Z"/>',
  '<path fill="#ffd267" d="M16 1Q17 14 30 16 17 18 16 31 14 18 2 16 14 14 16 1Z"/>',
  '<path d="M7 21 21 5M12 28l16-5M3 12l4-10" fill="none" stroke="#39bd8a" stroke-width="4"/>',
];

function show(layer, head, { edge, offset, size }, style) {
  const guest = document.createElement("div");
  guest.className = "peek-guest";
  guest.dataset.edge = edge;
  guest.dataset.style = style;
  guest.dataset.gesture = pick(["shy", "joy", "curious"]);
  guest.style.setProperty("--peek-at", offset + "px");
  guest.style.setProperty("--peek-size", size + "px");
  guest.style.setProperty("--peek-time", (3.7 + Math.random() * 1.2) + "s");
  const mark = pick(marks);
  guest.innerHTML = `<div class="peek-hand">${mitt}</div><div class="peek-hand second">${mitt}</div>
    <svg class="peek-mark" viewBox="0 0 32 32">${mark}</svg>
    <svg class="peek-mark second" viewBox="0 0 32 32">${mark}</svg>`;
  guest.prepend(head);
  layer.replaceChildren(guest);
  return guest;
}

function findSpot(layer, previousEdge) {
  const { clientWidth: width, clientHeight: height } = layer;
  const blocked = [...document.querySelectorAll(
    ".brand, #marquee, .actions, .dock, .char, .char-info, .char-author, .char-tip, .toast.show, .demo-banner"
  )].map((el) => el.getBoundingClientRect());
  const size = Math.round(Math.min(172, Math.max(100, Math.min(width, height) * .205)));
  for (const side of [size, Math.round(size * .8)]) {
    const spot = choosePeek({ width, height, size: side, blocked, previousEdge });
    if (spot) return { ...spot, size: side };
  }
  return null;
}

export function createPeeks(layer, getIdeas) {
  const nextGuest = makePicker();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let timer, generation = 0, previousEdge, enabled = false;
  const later = () => { timer = setTimeout(visit, 7000 + Math.random() * 8000); };

  async function visit() {
    const current = generation;
    const avatar = nextGuest(getIdeas());
    const head = await prepareGuest(avatar);
    if (current !== generation) return;
    if (!head) return later();
    enter(current, avatar, head);
  }

  function enter(current, avatar, head) {
    if (current !== generation) return;
    const spot = findSpot(layer, previousEdge);
    if (!spot) {
      // 공간이 날 때까지 이미 불러온 얼굴로 재시도한다.
      timer = setTimeout(() => enter(current, avatar, head), 1800);
      return;
    }
    avatar.shown();
    previousEdge = spot.edge;
    const guest = show(layer, head, spot, avatar.style);
    head.addEventListener("animationend", (event) => {
      if (event.target !== head || current !== generation) return;
      guest.remove();
      later();
    });
  }

  function enable(allowed) {
    const active = allowed && !document.hidden && !reduced.matches;
    if (enabled === active) return;
    enabled = active;
    generation++; // 이전 화면에서 불러오던 표정은 버린다.
    clearTimeout(timer);
    layer.replaceChildren();
    if (active) timer = setTimeout(visit, 1400 + Math.random() * 1000);
  }
  window.addEventListener("resize", () => enable(false));
  document.addEventListener("visibilitychange", () => enable(false));
  return { enable };
}
