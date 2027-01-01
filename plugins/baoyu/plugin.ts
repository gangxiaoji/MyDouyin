// 鲍鱼tv2.0 MyDouyin 插件（精简版）
// 由 TVBox py 源「鲍鱼tv2.0（tvbox132）」移植：保留主要站点与分类
// 爱交传媒 / TEENXY / XVideos / XNXX / Porntrex / Pornhub / Eporner /
// xHamster / YouPorn / RedTube / TXXX / Beeg / Chaturbate直播 / Stripchat直播
// 说明：爱交海报为 AES-CBC+PKCS7 加密图（key/iv 取自站点前端公开配置 media_key/media_iv），
// 卡片带 poster_transform 由宿主解密（需 poster_transform.v1，旧宿主留空占位）。
// 爱交图源取列表卡片实际显示的 efzstic WebP 候选：JSON-LD 的 expose.eisees.com 图
// 经宿主图片代理取回为空响应（2.0.3 真机整页占位），2.0.4 起改卡片图源，expose 仅兜底。
// 其余站点封面一律返回站点真实直链（wsrv.nl 已按策略拒绝这些 CDN 域名，2.0.3 起改直链）。
// Stripchat 播放列表无法改写解密，返回直链 variant，可能带广告/加密分片。
declare const host: {
  config(): { baseUrl: string; proxyUrl: string; direct: boolean };
  kvGet(key: string): string | undefined;
  kvSet(key: string, value: string | null | undefined): void;
  nowMillis(): number;
  randomHex(numBytes: number): string;
  supports?(feature: string): boolean;
};

export interface PosterTransform {
  type: "aes-cbc"; key: string; iv: string;
  padding?: "pkcs7" | "zero" | "nopadding" | "none";
}
export interface CatalogCard {
  id: string; work_id?: string; title: string; content_kind?: string;
  poster_url?: string; poster_transform?: PosterTransform;
  remarks?: string; description?: string; playable?: boolean;
}
export interface FeedSection { id: string; type?: string; title: string; subtitle?: string; cards: CatalogCard[]; }
export interface HomeFeed { sections: FeedSection[]; next_cursor?: string; has_more?: boolean; }
export interface BrowseQuery {
  query?: string; kind?: string; genre?: string; area?: string; year?: string;
  sort?: string; page?: number; limit?: number; filters?: Record<string, string>;
}
export interface BrowsePage { cards: CatalogCard[]; page: number; has_more: boolean; }
export interface Suggestion { label: string; subtitle?: string; variant_id?: string; playable?: boolean; }
export interface WorkDetail {
  card: CatalogCard; description?: string;
  current_episode_count?: number; total_episode_count?: number; episode_progress_text?: string;
}
export interface EpisodeItem { id: string; number: number; track?: string; title: string; token: string; }
export interface EpisodePage { episodes: EpisodeItem[]; offset: number; limit: number; total_count: number; has_more: boolean; }
export interface LineOption {
  id: string; provider_id: string; label: string; url: string; url_kind: string;
  resolve_required?: boolean; preference_weight?: number; quality?: string;
}
export interface EpisodeResolve {
  episode_id: string; episode_token: string; display_name?: string; episode_number?: number;
  prev_episode_token?: string; next_episode_token?: string; lines: LineOption[];
}
export interface ResolvedStream {
  stream_url: string; url_kind: string; provider_id?: string; label?: string;
  headers?: Record<string, string>; episode_id?: string; episode_token?: string;
  display_name?: string; next_episode_token?: string; lines?: LineOption[];
}

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const DUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const BLOCK = ["teen", "school", "college", "18 year", "18-year", "young girl", "little girl"];
const TEENXY = "https://teenxy.com";

// 精简分类：id 沿用 py 源 tid 格式 site|path
const CATS: Array<[string, string]> = [
  ["nikia|recommend", "Nikia·推荐"],
  ["aijiao|madouchuanmei", "爱交·麻豆传媒免费"],
  ["aijiao|tianmeichuanmei", "爱交·天美传媒免费"],
  ["aijiao|tangxin", "爱交·糖心Vlog免费"],
  ["aijiao|bingganjiejie", "爱交·饼干姐姐免费"],
  ["aijiao|hongkongdoll", "爱交·玩偶姐姐免费"],
  ["aijiao|guodongchuanmei", "爱交·果冻传媒免费"],
  ["aijiao|xingkongchuanmei", "爱交·星空传媒免费"],
  ["aijiao|jingdong", "爱交·精东传媒免费"],
  ["aijiao|91zhipianchang", "爱交·91制片厂免费"],
  ["aijiao|tag:探花", "爱交·探花免费"],
  ["aijiao|tag:自拍", "爱交·自拍免费"],
  ["xv|麻豆", "XVideos·麻豆免费搜索"],
  ["xv|chinese webcam", "XVideos·中国网红搜索"],
  ["xv|home", "XVideos·首页"],
  ["xv|korean girl", "XVideos·韩国"],
  ["xv|japanese", "XVideos·日本"],
  ["xnxx|home", "XNXX·首页"],
  ["xnxx|madou", "XNXX·麻豆免费搜索"],
  ["teenxy|asian-porn", "TEENXY·亚洲"],
  ["teenxy|beautiful", "TEENXY·精选"],
  ["teenxy|couple", "TEENXY·双人"],
  ["teenxy|search/WOWGIRLS", "TEENXY·WOWGIRLS高画质搜索"],
  ["teenxy|search/Vixen", "TEENXY·Vixen搜索"],
  ["teenxy|search/blonde", "TEENXY·金发搜索"],
  ["porntrex|latest-updates", "Porntrex·最新"],
  ["porntrex|categories/asian", "Porntrex·亚洲"],
  ["ph|asian", "Pornhub·亚洲"],
  ["ph|mv", "Pornhub·热门趋势"],
  ["ph|new", "Pornhub·最新"],
  ["eporner|new", "Eporner·首页全部"],
  ["eporner|asian", "Eporner·亚洲"],
  ["eporner|madou", "Eporner·麻豆免费搜索"],
  ["xhamster|new", "xHamster·全部最新"],
  ["xhamster|asian", "xHamster·亚洲"],
  ["youporn|new", "YouPorn·首页全部"],
  ["redtube|new", "RedTube·全部最新"],
  ["txxx|new", "TXXX·最新"],
  ["txxx|asian", "TXXX·亚洲"],
  ["txxx|madou", "TXXX·麻豆免费搜索"],
  ["beeg|index", "Beeg·首页全部"],
  ["beeg|asian", "Beeg·亚洲"],
  ["cb|female", "Chaturbate·直播·女"],
  ["cb|asia_female", "Chaturbate·直播·亚洲女"],
  ["cb|chinese", "Chaturbate·直播·中国"],
  ["sc|all", "Stripchat·直播·全部"],
  ["sc|chinese", "Stripchat·直播·中国"],
];

function clean(s: string): string {
  return String(s || "")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ").trim();
}
function blocked(title: string): boolean {
  const t = title.toLowerCase();
  return BLOCK.some((w) => t.includes(w));
}
// 爱交封面：AES-128-CBC + PKCS7，与站点前端公开的 crypto 配置一致（media_key/media_iv）。
const AIJIAO_POSTER: PosterTransform = {
  type: "aes-cbc",
  key: "hex:66356439363564663735333336323730",
  iv: "base64:OTdiNjAzOTRhYmMyZmJlMQ==",
  padding: "pkcs7",
};
function card(id: string, title: string, pic: string, remarks: string, transform?: PosterTransform): CatalogCard {
  let url = String(pic || "").trim();
  if (url.startsWith("//")) url = "https:" + url;
  if (!/^https?:\/\//i.test(url)) url = "";
  const useTransform = !!transform && (host.supports?.("poster_transform.v1") ?? false);
  return { id, work_id: id, title: title.slice(0, 200), content_kind: "video",
           poster_url: url && (!transform || useTransform) ? url : undefined,
           ...(useTransform ? { poster_transform: transform } : {}),
           remarks, playable: true };
}
function dedupe(cards: CatalogCard[]): CatalogCard[] {
  const seen = new Set<string>(), seenPic = new Set<string>(), out: CatalogCard[] = [];
  for (const c of cards) {
    if (!c.id || seen.has(c.id)) continue;
    seen.add(c.id);
    if (c.poster_url) {
      if (seenPic.has(c.poster_url)) { c.poster_url = undefined; c.poster_transform = undefined; }
      else seenPic.add(c.poster_url);
    }
    out.push(c);
    if (out.length >= 60) break;
  }
  return out;
}

async function fetchText(url: string, referer: string, ua?: string,
                         opts?: { method?: string; body?: string; headers?: Record<string, string>; timeout?: number }): Promise<string> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), opts?.timeout || 12000);
  try {
    const r = await fetch(url, {
      method: opts?.method || "GET",
      body: opts?.body,
      headers: { "User-Agent": ua || UA, Referer: referer, ...(opts?.headers || {}) },
      signal: ac.signal,
    });
    if (!r.ok && r.status !== 206) return "";
    return await r.text();
  } catch (e) {
    return "";
  } finally {
    clearTimeout(timer);
  }
}
// 并行竞速破年龄墙随机版：同 URL 多发，先拿到含 marker 的胜出
async function fetchRace(url: string, referer: string, marker: string, ua?: string): Promise<string> {
  const jobs = [0, 1, 2].map(() => fetchText(url, referer, ua, { timeout: 10000 }));
  const results = await Promise.all(jobs);
  for (const t of results) if (t && (!marker || t.includes(marker))) return t;
  return results.find((t) => t) || "";
}

async function fetchFinal(url: string, referer: string, ua?: string): Promise<{ url: string; text: string }> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 12000);
  try {
    const r = await fetch(url, { headers: { "User-Agent": ua || UA, Referer: referer }, signal: ac.signal });
    return { url: r.url || url, text: await r.text() };
  } catch (e) {
    return { url, text: "" };
  } finally {
    clearTimeout(timer);
  }
}

// ---------- 列表解析 ----------
function parseTeenxy(html: string): CatalogCard[] {
  if (!html || html.includes("404 Not Found") || html.includes("Best teens of the week")) return [];
  const out: CatalogCard[] = [];
  for (const block of html.matchAll(/<p class="item[^"]*">([\s\S]*?)<\/p>/g)) {
    const b = block[1];
    const m = b.match(/href="(?:https:\/\/teenxy\.com)?(\/videos\/\d+\/[^"]+\/)"/);
    if (!m) continue;
    const tm = b.match(/class="title">\s*([\s\S]*?)\s*<\/span>/) || b.match(/alt="([^"]+)"/);
    const title = clean(tm ? tm[1] : "") || m[1].split("/").filter(Boolean).pop()!.replace(/-/g, " ");
    if (blocked(title)) continue;
    let pic = (b.match(/data-src="([^"]+)"/) || [])[1] || "";
    const pm = pic.match(/^\/(\d+)\/(\d+)\/1$/);
    if (pm) pic = "https://icdn04.teenxy.com/" + pm[1] + "/" + pm[2] + "/preview_360p.mp4.jpg";
    else if (pic.startsWith("/")) pic = TEENXY + pic;
    if (pic.includes(".svg")) pic = "";
    const dur = clean((b.match(/class="duration">\s*([^<]+)<\/span>/) || [])[1] || "");
    out.push(card(TEENXY + m[1], title, pic, ("TEENXY " + dur).trim()));
  }
  return dedupe(out);
}

function parseXv(html: string, hostBase: string, siteName: string): CatalogCard[] {
  const out: CatalogCard[] = [];
  for (const block of (html || "").split("thumb-block").slice(1)) {
    const b = block.slice(0, 6000);
    const m = b.match(/href="(\/video[.-][^"]+)"/);
    if (!m) continue;
    const tm = b.match(/class="title">\s*<a[^>]*title="([^"]+)"/) || b.match(/title="([^"]+)"/);
    const title = clean(tm ? tm[1] : m[1].split("/").pop()!.replace(/_/g, " "));
    if (blocked(title)) continue;
    const pic = ((b.match(/data-src="(https?:\/\/[^"]+)"/) || [])[1] || "").replace(/&amp;/g, "&");
    const dur = clean((b.match(/class="duration">\s*([^<]+)<\/span>/) || [])[1] || "");
    out.push(card(hostBase + m[1], title, pic, (siteName + " " + dur).trim()));
  }
  return dedupe(out);
}

function parsePorntrex(html: string): CatalogCard[] {
  const out: CatalogCard[] = [];
  for (const block of (html || "").split("video-item").slice(1)) {
    const b = block.slice(0, 6000);
    const m = b.match(/href="(https:\/\/www\.porntrex\.com\/video\/\d+\/[^"]+)"/);
    if (!m) continue;
    const title = clean((b.match(/alt="([^"]+)"/) || [])[1] || m[1].replace(/\/$/, "").split("/").pop()!.replace(/-/g, " "));
    if (blocked(title)) continue;
    let pic = (b.match(/data-src="((?:\/\/|https?:\/\/)[^"]+\.(?:jpg|webp)[^"]*)"/) || [])[1] || "";
    if (pic.startsWith("//")) pic = "https:" + pic;
    const dur = clean((b.match(/class="duration[^"]*">\s*([^<]+)</) || [])[1] || "");
    out.push(card(m[1], title, pic, ("Porntrex " + dur).trim()));
  }
  return dedupe(out);
}

function parsePh(html: string): CatalogCard[] {
  const out: CatalogCard[] = [];
  for (const block of (html || "").split("pcVideoListItem").slice(1)) {
    const b = block.slice(0, 6000);
    let path = "", title = "";
    const m = b.match(/href="(\/view_video\.php\?viewkey=[^"]+)"[^>]*title="([^"]+)"/);
    if (m) { path = m[1]; title = clean(m[2]); }
    else {
      const m2 = b.match(/href="(\/view_video\.php\?viewkey=[^"]+)"/);
      if (!m2) continue;
      path = m2[1];
      title = clean((b.match(/alt="([^"]+)"/) || [])[1] || "Pornhub视频");
    }
    if (blocked(title)) continue;
    let pic = ((b.match(/<img[^>]+(?:data-src|src)="(https?:\/\/[^"]+)"/) || [])[1] || "").replace(/&amp;/g, "&");
    if (pic.includes(".svg")) pic = "";
    const dur = clean((b.match(/class="duration">\s*([^<]+)</) || [])[1] || "");
    out.push(card("https://www.pornhub.com" + path.replace(/&amp;/g, "&"), title, pic, ("Pornhub " + dur).trim()));
  }
  return dedupe(out);
}

const TUBE: Record<string, [string, string]> = {
  youporn: ["YouPorn", "https://www.youporn.com"],
  redtube: ["RedTube", "https://www.redtube.com"],
  eporner: ["Eporner", "https://www.eporner.com"],
  xhamster: ["xHamster", "https://xhamster.com"],
};
function tubeUrl(site: string, page: number, key: string | null): string {
  const q = encodeURIComponent(key || "");
  if (site === "youporn") return key === null ? "https://www.youporn.com/?page=" + page
    : "https://www.youporn.com/search/?query=" + q + "&page=" + page;
  if (site === "redtube") return key === null ? "https://www.redtube.com/newest?page=" + page
    : "https://www.redtube.com/?search=" + q + "&page=" + page;
  if (site === "eporner") {
    if (key === null) return "https://www.eporner.com/" + page + "/";
    return "https://www.eporner.com/tag/" + encodeURIComponent(key.replace(/\s+/g, "-").toLowerCase()) + "/" + page + "/";
  }
  if (site === "xhamster") return key === null ? "https://xhamster.com/newest/" + page
    : "https://xhamster.com/search/" + q + "?page=" + page;
  return "";
}
function cardPic(b: string): string {
  const cands: string[] = [];
  for (const ss of b.matchAll(/(?:data-srcset|srcset)=["']([^"']+)/g)) {
    const parts = [...ss[1].matchAll(/(https?:\/\/[^\s,]+)\s*(\d+(?:\.\d+)?[xw])?/g)];
    if (parts.length) cands.push(parts.sort((a, z) =>
      parseFloat((z[2] || "1").replace(/[^0-9.]/g, "") || "1") -
      parseFloat((a[2] || "1").replace(/[^0-9.]/g, "") || "1"))[0][1]);
  }
  for (const attr of ["data-original", "data-src", "data-poster", "data-lazy-src", "src"]) {
    for (const u of b.matchAll(new RegExp(attr + "=[\"'](https?://[^\"']+)", "g"))) cands.push(u[1]);
  }
  const bad = [".svg", "logo", "avatar", "placeholder", "smartpop", "addto", "/ads/", "banner"];
  const good = cands.map((u) => u.replace(/&amp;/g, "&"))
    .filter((u) => !bad.some((x) => u.toLowerCase().includes(x)) && !/\.(mp4|webm)(\?|$)/i.test(u));
  if (!good.length) return "";
  const pref = good.find((u) => ["thumb", "screenshots", "/t/", "xhcdn", "ypncdn", "rdtcdn", "eporner"]
    .some((k) => u.toLowerCase().includes(k)));
  return pref || good[0];
}
function parseTube(html: string, site: string): CatalogCard[] {
  const [name, hostBase] = TUBE[site];
  const text = (html || "").replace(/\\\//g, "/");
  const out: CatalogCard[] = [];
  if (site === "xhamster") {
    for (const m of text.matchAll(/"title"\s*:\s*"([^"]+)"[^}]{0,600}?"pageURL"\s*:\s*"(https:\/\/xhamster\.com\/videos\/[A-Za-z0-9-]+)"[^}]{0,400}?"thumbURL"\s*:\s*"([^"]+)"/g)) {
      const title = clean(m[1]);
      if (!blocked(title)) out.push(card(m[2], title, m[3], name));
      if (out.length >= 60) break;
    }
    if (out.length) return dedupe(out);
  }
  const markers: Record<string, string> = {
    youporn: 'data-testid="video-box', redtube: 'data-testid="video-box',
    eporner: '<div class="mb" data-id=', xhamster: "itemContent-",
  };
  const linkPats: Record<string, RegExp> = {
    youporn: /href="(\/watch\/\d+\/[^"]*)"/,
    redtube: /href="(\/\d+)"/,
    eporner: /href="(\/video-[A-Za-z0-9]+\/[^"]+\/)"/,
    xhamster: /(https:\/\/xhamster\.com\/videos\/[A-Za-z0-9-]+)/,
  };
  const marker = markers[site] || "";
  const cards = marker && text.includes(marker) ? text.split(marker).slice(1) : [text];
  for (const rawCard of cards) {
    const b = rawCard.slice(0, 6000);
    const lm = b.match(linkPats[site]);
    if (!lm) continue;
    const url = lm[1].startsWith("http") ? lm[1] : hostBase + lm[1];
    let title = "";
    for (const pat of [/class="video-title-text[^"]*"[^>]*title="([^"]+)"/,
                       /class="video-title[^"]*"[^>]*>\s*([^<]+)/,
                       /class="mbtit"><a[^>]*>([^<]+)<\/a>/,
                       /class="title"[^>]*>([^<]+)<\/a>/,
                       /aria-label="([^"]{8,200})"/,
                       /<img[^>]*class="[^"]*thumb[^"]*"[^>]*alt="([^"]+)"/,
                       /alt="([^"]{8,200})"/]) {
      const tm = b.match(pat);
      if (tm) {
        const cand = clean(tm[1]);
        if (cand && !["quality", "duration", "watch", "porn video"].includes(cand.toLowerCase())) {
          title = cand; break;
        }
      }
    }
    if (title.length < 4) {
      const parts = url.replace(/\/$/, "").split("/").filter((x) => x && !/^\d+$/.test(x) && !x.includes(".") && !["watch", "video"].includes(x));
      const slug = parts[parts.length - 1] || "";
      if (slug && !/^video-[A-Za-z0-9]+$/.test(slug)) title = slug.replace(/[-_]/g, " ").trim();
    }
    if (!title) title = name + "视频";
    if (blocked(title)) continue;
    const dur = b.match(/class="[^"]*duration[^"]*">\s*(?:<[^>]+>\s*)*([\d:]+)/) ||
                b.match(/class="mbtim"[^>]*>([^<]+)</);
    out.push(card(url, title, cardPic(b), (name + " " + clean(dur ? dur[1] : "")).trim()));
    if (out.length >= 60) break;
  }
  return dedupe(out);
}
async function tubeList(site: string, page: number, key: string | null): Promise<CatalogCard[]> {
  const [, hostBase] = TUBE[site];
  const url = tubeUrl(site, page, key);
  const ua = (site === "xhamster" || site === "eporner") ? DUA : UA;
  let items = parseTube(await fetchRace(url, hostBase + "/",
    site === "eporner" ? 'class="mb"' : site === "xhamster" ? "pageURL" : 'data-testid="video-box', ua), site);
  if (!items.length && site === "eporner") {
    const kw = (key || "new").split(":").pop()!;
    items = parseTube(await fetchRace("https://www.eporner.com/search/" + encodeURIComponent(kw) + "/" + page + "/",
      hostBase + "/", 'class="mb"', DUA), site);
  }
  return items;
}

async function aijiaoList(page: number, path: string): Promise<CatalogCard[]> {
  const base = path.startsWith("tag:")
    ? "https://aijiaox.com/tag/" + encodeURIComponent(path.slice(4)) + "/"
    : "https://aijiaox.com/category/" + encodeURIComponent(path || "madouchuanmei") + "/";
  const url = page <= 1 ? base : base + page + "/";
  const text = await fetchText(url, "https://aijiaox.com/", UA, { timeout: 15000 });
  // 列表卡片实际图片在卡片 <img> 的 loader-url（efzstic WebP 候选，仍是加密字节）：
  // 与站内播放页海报同源。JSON-LD thumbnailUrl 是另一份 expose.eisees.com 图，
  // 宿主图片代理对它取回 0 字节空响应（2.0.3 真机爱交整页占位根因），只作兜底。
  const cardPic = new Map<string, string>();
  for (const chunk of (text || "").split('<article class="video-card-item"').slice(1)) {
    const slug = chunk.match(/href="\/watch\/([^/"]+)\/"/);
    const img = chunk.match(/<img[^>]*?(?:x-image-loader-url|z-image-loader-url)="([^"]+)"/);
    if (slug && img) cardPic.set(slug[1], img[1].replace(/&amp;/g, "&"));
  }
  const out: CatalogCard[] = [];
  const re = /"@type":\s*"VideoObject".*?"name":\s*"([^"]+)".*?"url":\s*"(https:\/\/aijiaox\.com\/watch\/[^"]+)".*?"thumbnailUrl":\s*"([^"]+)".*?"duration":\s*"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?"/gs;
  for (const m of (text || "").matchAll(re)) {
    const sec = Number(m[4] || 0) * 3600 + Number(m[5] || 0) * 60 + Number(m[6] || 0);
    const title = clean(m[1]);
    if (blocked(title)) continue;
    // 海报为 AES 加密图：传卡片图源 + poster_transform（宿主不支持该能力时 card() 留空占位）
    const slug = (m[2].match(/\/watch\/([^/]+)\//) || [])[1] || "";
    const pic = cardPic.get(slug) || m[3];
    out.push(card(m[2], title, pic, sec ? "爱交 " + Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0") : "爱交", AIJIAO_POSTER));
  }
  return dedupe(out);
}

async function txxxList(page: number, key: string | null, asian: boolean): Promise<CatalogCard[]> {
  let url: string;
  if (key) url = "https://txxx.com/api/videos2.php?params=86400/str/relevance/60/search.." + page + ".all..&s=" + encodeURIComponent(key);
  else if (asian) url = "https://txxx.com/api/json/videos2/86400/str/latest-updates/60/categories.asian." + page + ".all...jsond";
  else url = "https://txxx.com/api/json/videos2/86400/str/latest-updates/60/.." + page + ".all...jsond";
  const raw = await fetchText(url, "https://txxx.com/");
  let data: any;
  try { data = JSON.parse(raw); } catch (e) { return []; }
  const out: CatalogCard[] = [];
  for (const v of data.videos || []) {
    const title = clean(v.title || "");
    if (!title || blocked(title)) continue;
    out.push(card("https://txxx.com/videos/" + v.video_id + "/" + (v.dir || "") + "/",
      title, v.scr || "", ("TXXX " + (v.duration || "")).trim()));
  }
  return dedupe(out);
}

async function beegList(page: number, slug: string): Promise<CatalogCard[]> {
  slug = (slug || "index").trim().toLowerCase();
  const url = "https://store.externulls.com/tag/videos/" + encodeURIComponent(slug) +
    "?limit=32&offset=" + (Math.max(1, page) - 1) * 32;
  const raw = await fetchText(url, "https://beeg.com/", UA, { headers: { Origin: "https://beeg.com" } });
  let data: any;
  try { data = JSON.parse(raw); } catch (e) { return []; }
  if (!Array.isArray(data)) return [];
  const out: CatalogCard[] = [];
  for (const f of data) {
    const fo = f.file || {};
    const fid = fo.id || f.id;
    if (!fid) continue;
    let title = "";
    for (const d of fo.data || []) {
      if (d && d.cd_column === "sf_name") { title = clean(d.cd_value || ""); break; }
    }
    if (!title) title = "Beeg视频 " + fid;
    if (blocked(title)) continue;
    let offset = 0;
    try {
      const thumbs = ((f.fc_facts || [{}])[0].fc_thumbs || [0]);
      offset = thumbs[Math.floor(thumbs.length / 2)];
    } catch (e) { offset = 0; }
    const dur = Number(fo.fl_duration || f.fl_duration || 0);
    out.push(card("beeg|" + fid, title,
      "https://thumbs.externulls.com/videos/" + fid + "/" + offset + ".webp?size=640x360",
      dur ? "Beeg " + Math.floor(dur / 60) + ":" + String(dur % 60).padStart(2, "0") : "Beeg"));
  }
  return dedupe(out);
}

async function cbList(page: number, kind: string): Promise<CatalogCard[]> {
  let params = "limit=90&offset=" + (Math.max(1, page) - 1) * 90;
  if (kind === "asia_female") params += "&regions=AS&genders=f";
  else if (kind === "chinese") params += "&keywords=chinese";
  else if (kind === "female") params += "&genders=f";
  else if (kind.startsWith("search:")) params += "&keywords=" + encodeURIComponent(kind.slice(7));
  const raw = await fetchText("https://chaturbate.com/api/ts/roomlist/room-list/?" + params,
    "https://chaturbate.com/", UA,
    { headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" } });
  let data: any;
  try { data = JSON.parse(raw); } catch (e) { return []; }
  const out: CatalogCard[] = [];
  for (const room of data.rooms || []) {
    if (room.current_show !== "public" || room.has_password) continue;
    if (kind === "chinese") {
      const tags = (room.tags || []).join(" ").toLowerCase();
      if (!(tags.includes("chinese") || tags.includes("china") ||
            ["CN", "TW", "HK"].includes(String(room.country || "").toUpperCase()) ||
            String(room.username || "").toLowerCase().includes("china"))) continue;
    }
    const user = room.username || "";
    if (!user) continue;
    const subject = clean(room.room_subject || "");
    out.push(card("cb|" + user, user + (subject ? " · " + subject : ""),
      room.img || "", "Chaturbate直播 " + (room.num_users || 0) + "人"));
    if (out.length >= 60) break;
  }
  return out;
}

const SC_MIRRORS = ["https://xlivesex.com", "https://zh.xlivesex.com", "https://zh.stripchats.io",
  "https://stripchats.io", "https://zh.stripol.com", "https://stripchat.global",
  "https://stripchat.cam", "https://stripchat.com"];
async function scModels(offset: number, primary: string): Promise<any[]> {
  const uniq = Array.from({ length: 16 }, () =>
    "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("");
  const one = async (mirror: string): Promise<any[]> => {
    const url = mirror + "/api/front/models?uniq=" + uniq + "&limit=60&offset=" + offset +
      "&primaryTag=" + primary + "&sortBy=trending&parentTag=" + primary;
    const raw = await fetchText(url, mirror + "/", UA, { timeout: 8000 });
    try { return JSON.parse(raw).models || []; } catch (e) { return []; }
  };
  const first = await Promise.all(SC_MIRRORS.slice(0, 3).map(one));
  for (const m of first) if (m.length) return m;
  for (const mirror of SC_MIRRORS.slice(3)) {
    const m = await one(mirror);
    if (m.length) return m;
  }
  return [];
}
function scItem(m: any): CatalogCard | null {
  if (!m || (m.status && m.status !== "public")) return null;
  const uid = m.id || m.streamName || "";
  if (!uid) return null;
  return card("sc|" + uid, String(m.username || uid),
    m.previewUrlThumbSmall || m.previewUrlThumbBig || "",
    "Stripchat直播 " + (m.country || ""));
}
async function scList(page: number, kind: string): Promise<CatalogCard[]> {
  page = Math.max(1, page);
  if (kind === "all" || kind === "female") {
    return dedupe((await scModels((page - 1) * 60, "girls")).map(scItem).filter(Boolean) as CatalogCard[]);
  }
  const wantCountries = kind === "chinese" ? ["cn", "tw"] : null;
  const keyword = kind.startsWith("search:") ? kind.slice(7).toLowerCase() : "";
  const out: CatalogCard[] = [];
  const seen = new Set<string>();
  const batches = await Promise.all([0, 1, 2, 3, 4, 5].map((i) =>
    scModels((page - 1) * 240 + i * 60, "girls")));
  for (const models of batches) {
    for (const m of models) {
      const item = scItem(m);
      if (!item || seen.has(item.id)) continue;
      if (wantCountries && !wantCountries.includes(String(m.country || "").toLowerCase())) continue;
      if (keyword) {
        const hay = ((m.username || "") + " " + (m.tags || []).join(" ")).toLowerCase();
        if (!hay.includes(keyword)) continue;
      }
      seen.add(item.id);
      out.push(item);
      if (out.length >= 18) break;
    }
    if (out.length >= 18) break;
  }
  return out;
}

async function nikiaList(): Promise<CatalogCard[]> {
  const jobs = [
    fetchText(TEENXY + "/search/Nikia/", TEENXY + "/").then(parseTeenxy),
    fetchText("https://www.porntrex.com/search/Nikia/", "https://www.porntrex.com/").then(parsePorntrex),
    fetchRace("https://www.xvideos.com/?k=Nikia+WOWGIRLS&p=0", "https://www.xvideos.com/", "thumb-block")
      .then((t) => parseXv(t, "https://www.xvideos.com", "XVideos")),
    fetchRace("https://www.xvideos.com/?k=Nikia&p=0", "https://www.xvideos.com/", "thumb-block")
      .then((t) => parseXv(t, "https://www.xvideos.com", "XVideos")),
  ];
  const pool = (await Promise.all(jobs.map((j) => j.catch(() => [] as CatalogCard[])))).flat()
    .filter((c) => c.title.toLowerCase().includes("nikia") && c.poster_url);
  pool.sort((a, b) => {
    const rank = (c: CatalogCard) => c.title.toLowerCase().includes("wowgirls") ? 0
      : ["metart", "sexart", "hegre", "femjoy"].some((w) => c.title.toLowerCase().includes(w)) ? 1 : 2;
    return rank(a) - rank(b);
  });
  return dedupe(pool);
}

async function categoryCards(tid: string, page: number): Promise<CatalogCard[]> {
  const idx = tid.indexOf("|");
  const site = idx >= 0 ? tid.slice(0, idx) : "teenxy";
  const path = idx >= 0 ? tid.slice(idx + 1) : tid;
  try {
    if (site === "nikia") return page > 1 ? [] : await nikiaList();
    if (site === "aijiao") return await aijiaoList(page, path);
    if (site === "xv") {
      const url = path === "home"
        ? (page <= 1 ? "https://www.xvideos.com/" : "https://www.xvideos.com/new/" + (page - 1))
        : "https://www.xvideos.com/?k=" + encodeURIComponent(path) + "&p=" + (page - 1);
      return parseXv(await fetchRace(url, "https://www.xvideos.com/", "thumb-block"),
        "https://www.xvideos.com", "XVideos");
    }
    if (site === "xnxx") {
      const url = path === "home"
        ? (page <= 1 ? "https://www.xnxx.com/best/2026-12" : "https://www.xnxx.com/search/asian/" + (page - 1))
        : "https://www.xnxx.com/search/" + encodeURIComponent(path) + "/" + (page - 1);
      return parseXv(await fetchRace(url, "https://www.xnxx.com/", "thumb-block"),
        "https://www.xnxx.com", "XNXX");
    }
    if (site === "porntrex") {
      const base = "https://www.porntrex.com/" + path.replace(/^\/|\/$/g, "") + "/";
      const url = page <= 1 ? base : base + page + "/";
      return parsePorntrex(await fetchRace(url, "https://www.porntrex.com/", "video-item"));
    }
    if (site === "ph") {
      let url: string;
      if (path === "new") url = "https://www.pornhub.com/video?o=cm&page=" + page;
      else if (path === "asian") url = "https://www.pornhub.com/video?c=1&page=" + page;
      else url = "https://www.pornhub.com/video?o=mv&page=" + page;
      return parsePh(await fetchRace(url, "https://www.pornhub.com/", "pcVideoListItem", DUA));
    }
    if (site === "txxx") {
      if (path === "new") return await txxxList(page, null, false);
      if (path === "asian") return await txxxList(page, null, true);
      return await txxxList(page, path, false);
    }
    if (site === "beeg") return await beegList(page, path || "index");
    if (site === "cb") return await cbList(page, path || "all");
    if (site === "sc") return await scList(page, path || "all");
    if (TUBE[site]) return await tubeList(site, page, path === "new" ? null : path);
    // teenxy
    const p = (path || "search/Nikia").replace(/^\/|\/$/g, "");
    const url = page <= 1 ? TEENXY + "/" + p + "/" : TEENXY + "/" + p + "/" + page + "/";
    return parseTeenxy(await fetchText(url, TEENXY + "/"));
  } catch (e) {
    return [];
  }
}

// ---------- 播放解析 ----------
function pickVariant(masterUrl: string, masterText: string, want: number): string {
  const variants: Array<[number, string]> = [];
  const lines = (masterText || "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith("#EXT-X-STREAM-INF")) continue;
    const res = lines[i].match(/RESOLUTION=(\d+)x(\d+)/);
    let height = res ? Number(res[2]) : 0;
    if (!height) {
      const nm = lines[i].match(/NAME="?([^",]+)/);
      const n = nm ? nm[1].match(/(\d+)/) : null;
      height = n ? Number(n[1]) : 0;
    }
    for (let j = i + 1; j < Math.min(i + 3, lines.length); j++) {
      const u = lines[j].trim();
      if (u && !u.startsWith("#")) {
        if (!/av1|h265|hevc/i.test(u)) variants.push([height, new URL(u, masterUrl).href]);
        break;
      }
    }
  }
  if (!variants.length) return masterUrl;
  const exact = variants.find(([h]) => h === want);
  if (exact) return exact[1];
  const below = variants.filter(([h]) => h > 0 && h < want).sort((a, b) => b[0] - a[0]);
  if (below.length) return below[0][1];
  const above = variants.filter(([h]) => h > want).sort((a, b) => a[0] - b[0]);
  if (above.length) return above[0][1];
  return variants[variants.length - 1][1];
}

async function directUrl(page: string): Promise<string> {
  const text = (await fetchText(page, page)).replace(/\\\//g, "/").replace(/&amp;/g, "&");
  const found: string[] = [];
  for (const pat of [/(?:file|src|url|video_url|source)\s*[:=]\s*["']([^"']+\.(?:mp4|m3u8)[^"']*)["']/gi,
                     /["'](https?:\/\/[^"']+\.(?:mp4|m3u8)[^"']*)["']/gi]) {
    for (const m of text.matchAll(pat)) {
      const u = m[1].split(" ")[0].replace(/["']$/, "");
      const low = u.toLowerCase();
      if (["preview", "trailer", "thumb", "_fb.mp4", "gallery", ".mp4.jpg"].some((w) => low.includes(w))) continue;
      if (!found.includes(u)) found.push(u);
    }
  }
  found.sort((a, b) => (a.includes(".m3u8") ? 0 : 1) - (b.includes(".m3u8") ? 0 : 1) || b.length - a.length);
  return found[0] || "";
}

async function resolveStream(page: string): Promise<{ url: string; headers: Record<string, string> }> {
  const headers: Record<string, string> = { "User-Agent": UA, Referer: page.startsWith("http") ? page : TEENXY + "/" };
  let url = "";
  try {
    if (page.startsWith("beeg|")) {
      const raw = await fetchText("https://store.externulls.com/video/play_url/" + page.slice(5),
        "https://beeg.com/", UA, { headers: { Origin: "https://beeg.com" } });
      const path = raw.trim().replace(/^["']|["']$/g, "");
      if (path.includes(".m3u8")) {
        const master = path.startsWith("http") ? path : "https://video.beeg.com/" + path.replace(/^\//, "");
        const mtext = await fetchText(master, "https://beeg.com/");
        url = mtext.includes("#EXTM3U") ? pickVariant(master, mtext, 720) : master;
      }
      headers.Referer = "https://beeg.com/";
    } else if (page.startsWith("cb|")) {
      const user = page.slice(3);
      let master = "";
      for (let i = 0; i < 2 && !master; i++) {
        const ctx = await fetchText("https://chaturbate.com/api/chatvideocontext/" + user + "/",
          "https://chaturbate.com/" + user + "/");
        try { master = JSON.parse(ctx || "{}").hls_source || ""; } catch (e) { master = ""; }
      }
      if (!master) {
        const raw = await fetchText("https://chaturbate.com/get_edge_hls_url_ajax/",
          "https://chaturbate.com/" + user + "/", UA, {
            method: "POST", body: "room_slug=" + encodeURIComponent(user),
            headers: { "Content-Type": "application/x-www-form-urlencoded", "X-Requested-With": "XMLHttpRequest" },
          });
        try { master = JSON.parse(raw || "{}").url || ""; } catch (e) { master = ""; }
      }
      if (master.includes(".m3u8")) {
        const mtext = await fetchText(master, "https://chaturbate.com/");
        url = mtext.includes("#EXT-X-STREAM-INF") ? pickVariant(master, mtext, 540) : master;
      }
      headers.Referer = "https://chaturbate.com/";
    } else if (page.startsWith("sc|")) {
      const uid = page.slice(3);
      for (const suffix of ["com", "org", "net", "media"]) {
        const master = "https://edge-hls.doppiocdn." + suffix + "/hls/" + uid + "/master/" + uid + "_auto.m3u8";
        const mtext = await fetchText(master, "https://stripchat.com/");
        if (mtext.includes("#EXTM3U")) { url = pickVariant(master, mtext, 480); break; }
      }
      headers.Referer = "https://stripchat.com/";
    } else if (page.includes("xvideos.com") || page.includes("xnxx.com")) {
      const text = (await fetchRace(page, page, "setVideoHLS")).replace(/\\\//g, "/");
      const m = text.match(/setVideoHLS\('([^']+)'\)/) || text.match(/(https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*)/);
      if (m) {
        const mtext = await fetchText(m[1], page);
        url = mtext.includes("#EXTM3U") ? pickVariant(m[1], mtext, 720) : m[1];
      }
    } else if (page.includes("pornhub.com")) {
      const text = (await fetchRace(page, page, ".m3u8", DUA)).replace(/\\\//g, "/").replace(/&amp;/g, "&");
      const urls = [...new Set([...text.matchAll(/https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*/g)].map((x) => x[0]))]
        .filter((u) => !u.toLowerCase().includes("preview"));
      let master = "";
      for (const want of ["1080", "720", "480"]) {
        const pick = urls.find((u) => u.toUpperCase().includes(want + "P"));
        if (pick) { master = pick; break; }
      }
      master = master || urls[0] || "";
      if (master && !master.includes("P_") && !master.includes("/index")) {
        const mtext = await fetchText(master, page, DUA);
        url = mtext.includes("#EXT-X-STREAM-INF") ? pickVariant(master, mtext, 720) : master;
      } else url = master;
      headers["User-Agent"] = DUA;
    } else if (page.includes("youporn.com") || page.includes("redtube.com")) {
      const text = (await fetchRace(page, page, "mediaDefinition")).replace(/\\\//g, "/").replace(/&amp;/g, "&");
      const m = text.match(/mediaDefinitions?"?\s*:\s*(\[[\s\S]*?\])\s*[,}]/);
      if (m) {
        const defs = JSON.parse(m[1]);
        let hop = "";
        for (const d of defs) if (d.format === "hls" && d.videoUrl) { hop = d.videoUrl; break; }
        if (!hop) for (const d of defs) if (d.videoUrl) { hop = d.videoUrl; break; }
        if (hop) {
          hop = new URL(hop, page).href;
          const raw = await fetchText(hop, page);
          try {
            let arr = JSON.parse(raw);
            if (!Array.isArray(arr)) arr = [arr];
            const cands = arr.filter((d: any) => d && d.videoUrl)
              .map((d: any) => [String(d.quality || ""), new URL(d.videoUrl, page).href]);
            let master = "";
            for (const want of ["1080", "720", "480", "360"]) {
              const hit = cands.find(([q]: any) => q === want);
              if (hit) { master = hit[1]; break; }
            }
            url = master || (cands[0] ? cands[0][1] : "");
          } catch (e) {
            url = hop.includes(".m3u8") ? hop : "";
          }
        }
      }
    } else if (page.includes("xhamster.com")) {
      let text = (await fetchRace(page, page, ".m3u8", DUA)).replace(/\\\//g, "/");
      if (!text.includes(".m3u8")) text = (await fetchRace(page, page, ".m3u8", DUA)).replace(/\\\//g, "/");
      const masters = [...text.matchAll(/https:\/\/video-nss[a-z-]*\.xhcdn\.com\/[^"']+\.m3u8[^"']*/g)].map((x) => x[0].split(" ")[0]);
      if (masters.length) {
        const mtext = await fetchText(masters[0], page, DUA);
        url = mtext.includes("#EXTM3U") ? pickVariant(masters[0], mtext, 720) : masters[0];
      } else {
        const mp4 = [...text.matchAll(/https:\/\/video[^"']*\.xhcdn\.com\/[^"']+\.mp4[^"']*/g)]
          .map((x) => x[0]).filter((u) => !/trailer|thumb/i.test(u));
        url = mp4[0] || "";
      }
      headers["User-Agent"] = DUA;
    } else if (page.includes("eporner.com")) {
      const text = await fetchRace(page, page, "EP.video.player", DUA);
      const vid = text.match(/EP\.video\.player\.vid\s*=\s*'(\w+)'/);
      const hash = text.match(/EP\.video\.player\.hash\s*=\s*'([0-9a-f]{32})'/);
      if (vid && hash) {
        const h = hash[1];
        const b36 = (n: number) => n.toString(36);
        const hash36 = [0, 8, 16, 24].map((i) => b36(parseInt(h.slice(i, i + 8), 16))).join("");
        const api = "https://www.eporner.com/xhr/video/" + vid[1] + "?hash=" + hash36 +
          "&domain=www.eporner.com&pixelRatio=1&playerWidth=1280&playerHeight=720&fallback=false&embed=false" +
          "&supportedFormats=hls,mp4&_=" + Date.now();
        const raw = await fetchText(api, page, UA, { headers: { "X-Requested-With": "XMLHttpRequest" } });
        const data = JSON.parse(raw || "{}");
        const mp4 = (data.sources || {}).mp4 || {};
        for (const want of ["1080", "720", "480", "360"]) {
          for (const k of Object.keys(mp4)) {
            const v = mp4[k];
            if (v && String(v.labelShort || "").startsWith(want) && v.src) { url = v.src; break; }
          }
          if (url) break;
        }
        if (!url) {
          for (const k of Object.keys(mp4)) if (mp4[k]?.src) url = mp4[k].src;
        }
        if (!url) url = ((data.sources || {}).hls || {}).auto?.src || "";
      }
    } else if (page.includes("porntrex.com")) {
      const text = (await fetchText(page, "https://www.porntrex.com/")).replace(/\\\//g, "/").replace(/&amp;/g, "&");
      const mp4 = [...text.matchAll(/https?:\/\/[^\s"'<>]+\.mp4[^\s"'<>]*/g)].map((x) => x[0])
        .filter((u) => !u.toLowerCase().includes("preview") && u.includes("get_file"));
      for (const want of ["1080", "720", "480"]) {
        const pick = mp4.find((u) => u.includes("_" + want + "p"));
        if (pick) { url = pick; break; }
      }
      url = url || mp4[mp4.length - 1] || "";
    } else if (page.includes("txxx.com")) {
      const m = page.match(/\/videos\/(\d+)\//);
      if (m) url = await embedDirect("txxx.com", m[1]);
      delete headers.Referer;
    } else if (page.includes("teenxy.com")) {
      const text = (await fetchRace(page, page, "get_file")).replace(/\\\//g, "/").replace(/&amp;/g, "&");
      const cands = [...text.matchAll(/["']([^"']*get_file[^"']*)["']/g)].map((x) => x[1])
        .filter((u) => !u.toLowerCase().includes("preview"))
        .map((u) => new URL(u, TEENXY + "/").href);
      if (cands.length) {
        // get_file 会跳转到带 key 的 CDN 地址，variant 必须以跳转后地址为基准拼，
        // 以 get_file 为基准会拼出 teenxy.com/key=... 这种返回 HTML 的假地址
        const fin = await fetchFinal(cands[0], page);
        if (fin.text.includes("#EXTM3U") && !fin.text.includes("#EXTINF")) url = pickVariant(fin.url, fin.text, 720);
        else url = fin.url;
      }
    } else if (page.includes("aijiaox.com")) {
      const slug = page.replace(/\/$/, "").split("/").pop()!;
      let text = await fetchText("https://aijiaox.com/embed/" + slug + "/", "https://aijiaox.com/");
      let mm = text.match(/data-video_id="(\d+)"/);
      if (!mm) {
        text = await fetchText(page, "https://aijiaox.com/");
        mm = text.match(/data-video_id="(\d+)"/);
      }
      if (mm) {
        const raw = await fetchText("https://aijiaox.com/videos/" + mm[1] + "/playback", page, UA, {
          method: "POST", body: "{}",
          headers: { "Content-Type": "application/json", Accept: "application/json", Origin: "https://aijiaox.com" },
          timeout: 15000,
        });
        url = ((JSON.parse(raw || "{}").data || {}).streams || {}).main || "";
      }
      headers.Referer = "https://aijiaox.com/";
    }
  } catch (e) {
    url = "";
  }
  if (!url && page.startsWith("http")) url = await directUrl(page);
  return { url, headers };
}

async function embedDirect(hostName: string, vid: string): Promise<string> {
  const raw = await fetchText("https://" + hostName + "/api/videofile.php?video_id=" + vid + "&lifetime=8640000",
    "https://" + hostName + "/");
  let data: any;
  try { data = JSON.parse(raw); } catch (e) { return ""; }
  const look: Record<string, string> = { "Ѕ": "S", "І": "I", "Ј": "J", "А": "A", "В": "B", "Е": "E", "К": "K",
    "М": "M", "Н": "H", "О": "O", "Р": "P", "С": "C", "Т": "T", "Х": "X",
    "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "~": "=", ",": "+" };
  for (const f of data || []) {
    const enc = f.video_url || "";
    if (!enc) continue;
    try {
      const dec = atob([...enc].map((ch) => look[ch] || ch).join(""))
        .replace(".mp4/>", ".mp4/?");
      if (dec.startsWith("/get_file/")) return "https://" + hostName + dec;
    } catch (e) { continue; }
  }
  return "";
}

// ---------- MyDouyin 接口 ----------
export async function homeFeed(_cursor: string): Promise<HomeFeed> {
  const cards = await categoryCards("nikia|recommend", 1);
  return { sections: [{ id: "nikia|recommend", title: "Nikia·推荐", cards }], has_more: false };
}

export async function browseCatalog(q: BrowseQuery): Promise<BrowsePage> {
  const page = Math.max(1, Number(q?.page || 1));
  const query = String(q?.query || "").trim();
  if (query) return searchCards(query, page);
  const kind = String(q?.kind || "nikia|recommend");
  const cards = await categoryCards(kind, page);
  return { cards, page, has_more: cards.length >= 18 && kind !== "nikia|recommend" };
}

async function searchCards(key: string, page: number): Promise<BrowsePage> {
  const jobs: Array<Promise<CatalogCard[]>> = [
    aijiaoList(page, "tag:" + key),
    fetchText(TEENXY + "/search/" + encodeURIComponent(key) + "/" + (page > 1 ? page + "/" : ""), TEENXY + "/").then(parseTeenxy),
    fetchRace("https://www.xvideos.com/?k=" + encodeURIComponent(key) + "&p=" + (page - 1),
      "https://www.xvideos.com/", "thumb-block").then((t) => parseXv(t, "https://www.xvideos.com", "XVideos")),
    fetchRace("https://www.xnxx.com/search/" + encodeURIComponent(key) + "/" + (page - 1),
      "https://www.xnxx.com/", "thumb-block").then((t) => parseXv(t, "https://www.xnxx.com", "XNXX")),
    fetchText("https://www.porntrex.com/search/" + encodeURIComponent(key) + "/" + (page > 1 ? page + "/" : ""),
      "https://www.porntrex.com/").then(parsePorntrex),
    fetchText("https://www.pornhub.com/video/search?search=" + encodeURIComponent(key) + "&page=" + page,
      "https://www.pornhub.com/", DUA).then(parsePh),
    beegList(page, key.toLowerCase().replace(/\s+/g, "-")),
    cbList(page, "search:" + key),
    tubeList("eporner", page, key),
    txxxList(page, key, false),
  ];
  const results = await Promise.all(jobs.map((j) =>
    Promise.race([j.catch(() => [] as CatalogCard[]),
                  new Promise<CatalogCard[]>((res) => setTimeout(() => res([]), 9000))])
      .then((cards) => cards.slice(0, 12))));
  const cards = dedupe(results.flat());
  return { cards: cards.slice(0, 60), page, has_more: cards.length >= 30 };
}

export async function suggest(prefix: string): Promise<Suggestion[]> {
  const q = String(prefix || "").trim();
  if (!q) return CATS.slice(0, 12).map((c) => ({ label: c[1], subtitle: "分类" }));
  const r = await searchCards(q, 1);
  return r.cards.slice(0, 8).map((c) => ({ label: c.title, subtitle: c.remarks, variant_id: c.id, playable: true }));
}

export async function detail(id: string): Promise<WorkDetail> {
  let title = "", pic = "", desc = "";
  if (id.startsWith("beeg|")) title = "Beeg视频 " + id.slice(5);
  else if (id.startsWith("cb|")) title = id.slice(3) + " 直播间";
  else if (id.startsWith("sc|")) title = id.slice(3) + " 直播间";
  else {
    title = id.replace(/\/$/, "").split("/").pop()!.replace(/[-_]/g, " ").trim() || "视频";
    const ua = /pornhub\.com|xhamster\.com/.test(id) ? DUA : UA;
    const text = await fetchText(id, id, ua, { timeout: 10000 });
    const t = text.match(/property="og:title" content="([^"]+)"/);
    if (t && !blocked(t[1])) title = clean(t[1]);
    if (id.includes("aijiaox.com")) {
      // 详情主封面取播放器海报的 loader-url（efzstic WebP，加密字节，走 poster_transform）；
      // og:image 是站点通用图、JSON-LD thumbnailUrl 是 expose 图（宿主取回为空响应），只作兜底。
      const dp = text.match(/<img[^>]*dplayer-cover[^>]*?(?:x-image-loader-url|z-image-loader-url)="([^"]+)"/);
      if (dp) pic = dp[1].replace(/&amp;/g, "&");
    }
    const pm = text.match(/property="og:image" content="([^"]+)"/);
    if (pm && !pm[1].includes(".svg")) {
      const og = pm[1].replace(/&amp;/g, "&");
      // 爱交详情页 og:image 默认是站点通用图，只有 expose 加密图才当封面（走 poster_transform）
      if (!pic && (!id.includes("aijiaox.com") || og.includes("expose.eisees.com"))) pic = og;
    }
    if (!pic) {
      const tm = text.match(/"thumbnailUrl":\s*"([^"]+)"/);
      if (tm && !tm[1].includes(".svg")) pic = tm[1].replace(/&amp;/g, "&").replace(/\\\//g, "/");
    }
    const dm = text.match(/property="og:description" content="([^"]+)"/);
    desc = dm ? clean(dm[1]) : title;
  }
  return {
    card: card(id, title, pic, "", id.includes("aijiaox.com") && pic ? AIJIAO_POSTER : undefined),
    description: desc || title,
    current_episode_count: 1, total_episode_count: 1,
  };
}

export async function episodes(id: string, offset: number, limit: number): Promise<EpisodePage> {
  const eps = offset > 0 ? [] : [{ id, number: 1, title: "播放", token: id }];
  return { episodes: eps, offset: Math.max(0, offset || 0), limit: limit || 1, total_count: 1, has_more: false };
}

export async function allEpisodes(id: string): Promise<EpisodeItem[]> {
  return [{ id, number: 1, title: "播放", token: id }];
}

export async function resolveEpisode(token: string): Promise<EpisodeResolve> {
  return {
    episode_id: token, episode_token: token, display_name: "播放", episode_number: 1,
    lines: [{ id: "direct", provider_id: "direct", label: "播放", url: token,
              url_kind: "hls", resolve_required: true, preference_weight: 100 }],
  };
}

export async function resolvePlayable(token: string, _preferredProviderId: string): Promise<ResolvedStream> {
  const { url, headers } = await resolveStream(token);
  if (!/^https?:\/\//i.test(url)) throw new Error("未获取到播放地址，请刷新重试");
  const kind = (url.includes(".m3u8") || url.includes("get_file") || url.includes("media=hls")) ? "hls" : "mp4";
  return {
    stream_url: url,
    url_kind: kind,
    provider_id: "direct", label: "播放", headers,
    episode_id: token, episode_token: token, display_name: "播放",
    lines: [{ id: "direct", provider_id: "direct", label: "播放", url,
              url_kind: kind, preference_weight: 100 }],
  };
}
