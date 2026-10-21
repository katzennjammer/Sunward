/**
 * Chinese (Traditional, as used in Hong Kong) for the 中 toggle. Loaded only
 * when someone switches to Chinese. Three sources, in this order:
 *  1. the dictionary: every fixed piece of English on the site (zh-ui.json),
 *     the starting topics (zh-topics.json) and the example profiles' answers,
 *     replies, bios and cities (zh-demo.json, from supabase/demo/build.mjs),
 *     hand-written;
 *  2. patterns for sentences with numbers or names in them ("12 answers",
 *     "Chat with Ka Yan"), below;
 *  3. the AI (/api/translate), for what people write, once it's switched on.
 * Country names come from the browser's own list.
 */
import UI from "./zh-ui.json";
import TOPICS from "./zh-topics.json";
import DEMO from "./zh-demo.json";
import { COUNTRIES } from "@/data/countries";

type Tr = (en: string) => string | null;
type Rule = [RegExp, (m: RegExpMatchArray, tr: Tr) => string | null];

const norm = (s: string) => s.replace(/\s+/g, " ").replace(/[‘’]/g, "'").trim();
const num = (s: string) => s; // numbers read the same ("1,234")
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SHORT = MONTHS.map((m) => m.slice(0, 3));

/** "Calm, dark, cool room, Watch caffeine" → the names it can find, joining pieces back where a name has a comma in it. */
function list(s: string, tr: Tr): string | null {
  const parts = s.split(", ");
  const out: string[] = [];
  for (let i = 0; i < parts.length; ) {
    let found = false;
    for (let j = parts.length; j > i; j--) {
      const zh = tr(parts.slice(i, j).join(", "));
      if (zh) {
        out.push(zh);
        i = j;
        found = true;
        break;
      }
    }
    if (!found) return null;
  }
  return out.join("、");
}

const UNITS: Record<string, string> = {
  year: "年",
  month: "個月",
  week: "星期",
  day: "日",
  hour: "小時",
  minute: "分鐘",
};
const NOUNS: Record<string, string> = {
  answer: "個回答",
  question: "條問題",
  topic: "個話題",
  people: "人",
  person: "人",
  side: "個立場",
  follower: "個關注者",
  reply: "個回覆",
  message: "則訊息",
  summary: "個摘要",
  search: "次搜尋",
  "hard truth": "個硬道理",
  "kind of person": "類人",
  "kinds of people": "類人",
  thing: "件事",
  badge: "個徽章",
};
/** Languages people list on their profile ("Cantonese, English, some Mandarin"). */
const LANGS: Record<string, string> = {
  Cantonese: "廣東話",
  English: "英文",
  Mandarin: "普通話",
  Hakka: "客家話",
  Japanese: "日文",
  French: "法文",
  Tagalog: "他加祿語",
  Ilocano: "伊洛卡諾語",
  Indonesian: "印尼文",
  Javanese: "爪哇語",
  Hindi: "印地語",
  Punjabi: "旁遮普語",
  Tamil: "泰米爾語",
  Urdu: "烏爾都語",
  Taiwanese: "台語",
  Korean: "韓文",
  Vietnamese: "越南文",
  Malay: "馬來文",
  Yoruba: "約魯巴語",
  Spanish: "西班牙文",
  Portuguese: "葡萄牙文",
  Thai: "泰文",
  German: "德文",
  Italian: "意大利文",
  Arabic: "阿拉伯文",
  Nepali: "尼泊爾語",
  Sinhala: "僧伽羅語",
  Burmese: "緬甸語",
  Russian: "俄文",
  Dutch: "荷蘭文",
  Teochew: "潮州話",
  Hokkien: "福建話",
  Shanghainese: "上海話",
};
function languages(s: string): string | null {
  const parts = s.split(/,\s*/).map((p) => {
    const m = p.trim().match(/^(some |a little )?([A-Za-z]+)$/i);
    const zh = m ? LANGS[m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()] : undefined;
    return zh ? (m![1] ? `少許${zh}` : zh) : null;
  });
  return parts.every((p) => p) ? parts.join("、") : null;
}

const noun = (w: string) => NOUNS[w] ?? NOUNS[w.replace(/(ies)$/, "y").replace(/s$/, "")] ?? null;

/** "{0} answers on “{1}”" style: English with {} holes → a regular expression and the Chinese. */
function T(en: string, zh: string, translateHoles = true): Rule {
  const parts = en.split("{}").map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`^${parts.join("(.+?)")}$`);
  return [
    re,
    (m, tr) =>
      zh.replace(/\{(\d)\}/g, (_, i) => {
        const v = m[Number(i) + 1] ?? "";
        return translateHoles ? (tr(v) ?? v) : v;
      }),
  ];
}

const RULES: Rule[] = [
  // Page titles: "All topics · Sunward"
  [/^(.+) · Sunward$/, (m, tr) => `${tr(m[1]) ?? m[1]} · Sunward`],
  // Times: "3 days ago", "just now", "for 2 months"
  [/^(\d+) (year|month|week|day|hour|minute)s? ago$/, (m) => `${m[1]} ${UNITS[m[2]]}前`],
  [/^(\d+) (year|month|week|day|hour|minute)s?$/, (m) => `${m[1]} ${UNITS[m[2]]}`],
  [/^(\d+)([mh])$/, (m) => `${m[1]}${m[2] === "m" ? "分鐘" : "小時"}`],
  // Counts: "12 answers", "1 person", "6 sides"
  [/^([\d,]+) ([a-z ]+?)$/, (m) => (noun(m[2]) ? `${num(m[1])} ${noun(m[2])}` : null)],
  [/^([\d,]+) (answers?|questions?|topics?) so far$/, (m) => `目前 ${m[1]} ${noun(m[2])}`],
  [/^([\d,]+) answers · (\d+)% back it$/, (m) => `${m[1]} 個回答 · ${m[2]}% 支持`],
  [/^(\d+)% back it$/, (m) => `${m[1]}% 支持`],
  [/^([\d,]+)\/(\d+) people to measure$/, (m) => `${m[1]}/${m[2]} 人（人數足夠才計算）`],
  [/^([\d,]+) of ([\d,]+) people back it \((\d+)%\)$/, (m) => `${m[2]} 人中有 ${m[1]} 人支持（${m[3]}%）`],
  [/^(\d+)% of ([\d,]+) people back it\. (.*)$/, (m, tr) => `${m[2]} 人中有 ${m[1]}% 支持。${tr(m[3]) ?? m[3]}`],
  [/^Top answer · ([\d,]+) agree$/, (m) => `最高票回答 · ${m[1]} 人同意`],
  [/^([\d,]+) (person agrees|people agree) with you$/, (m) => `${m[1]} 人同意你`],
  [/^([\d,]+) people agree with their answers$/, (m) => `${m[1]} 人同意其回答`],
  [/^([\d,]+) answers back a topic’s hard truth$/, (m) => `${m[1]} 個回答支持話題的硬道理`],
  [/^([\d,]+) answers among the first 50 on their topic$/, (m) => `${m[1]} 個回答屬於話題的首 50 個回答`],
  [/^Answered ([\d,]+) different topics$/, (m) => `回答過 ${m[1]} 個不同話題`],
  [/^AI summary of ([\d,]+) answers?$/, (m) => `AI 摘要（${m[1]} 個回答）`],
  [/^✦ AI summary of ([\d,]+) answers?$/, (m) => `✦ AI 摘要（${m[1]} 個回答）`],
  [/^✦ In short · AI summary of ([\d,]+) answers?$/, (m) => `✦ 簡而言之 · AI 摘要（${m[1]} 個回答）`],
  [/^([\d,]+) of ([\d,]+) (questions|topics)$/, (m) => `${m[2]} 條中的 ${m[1]} 條`],
  [/^([\d,]+) (questions|topics) →$/, (m) => `${m[1]} ${noun(m[2])} →`],
  [/^([\d,]+) (question|topic) →$/, (m) => `${m[1]} ${noun(m[2])} →`],
  [/^Daily game · #(\d+)$/, (m) => `每日遊戲 · 第 ${m[1]} 期`],
  [/^• ([\d,]+) following$/, (m) => `• ${m[1]} 人關注`],
  [/^([\d,]+) following$/, (m) => `${m[1]} 人關注`],
  [/^Requests \(([\d,]+)\)$/, (m) => `請求（${m[1]}）`],
  [/^([\d,]+) new$/, (m) => `${m[1]} 則新訊息`],
  [/^Chats, ([\d,]+) new$/, (m) => `聊天，${m[1]} 則新訊息`],
  [/^Notifications, ([\d,]+) new$/, (m) => `通知，${m[1]} 則新通知`],
  [/^([\d,]+) \/ ([\d,]+)$/, (m) => `${m[1]} / ${m[2]}`],
  [/^Side (\d+)$/, (m) => `立場 ${m[1]}`],
  [/^Side (\d+): (.+)$/, (m, tr) => `立場 ${m[1]}：${tr(m[2]) ?? m[2]}`],
  [/^(\d+) sides\. Pick one to read what its people say\.$/, (m) => `${m[1]} 個立場。選一個，看看那一方的人怎麼說。`],
  [/^Joined (.+)$/, (m) => `${m[1]} 加入`],
  [/^Last answer (.+)$/, (m, tr) => `最新回答：${tr(m[1]) ?? m[1]}`],
  [/^New hard truth · (.+)$/, (m, tr) => `新硬道理 · ${tr(m[1]) ?? m[1]}`],
  [/^Hard truth for (.+)$/, (m, tr) => `硬道理已維持 ${tr(m[1]) ?? m[1]}`],
  [/^New topic · (.+)$/, (m, tr) => `新話題 · ${tr(m[1]) ?? m[1]}`],
  [/^Still collecting answers: ([\d,]+) so far\.$/, (m) => `仍在收集回答：目前有 ${m[1]} 個。`],
  [/^Draft · ([\d,]+) people so far$/, (m) => `草稿 · 目前 ${m[1]} 人`],
  T("{} answers on “{}”", "「{1}」的 {0} 個回答"),
  T("See all results for “{}” →", "查看「{0}」的全部結果 →", false),
  T("Get an AI overview of “{}” from the web", "以 AI 整理網上關於「{0}」的資料", false),
  T("Results for “{}”", "「{0}」的搜尋結果", false),
  T("Following “{}”. Unfollow", "已關注「{0}」。取消關注"),
  T("Follow “{}” to hear when its hard truth changes", "關注「{0}」，硬道理有變時通知你"),
  T("Following {}. Unfollow", "已關注 {0}。取消關注"),
  T("Follow {}", "關注 {0}"),
  T("Answers in {}", "{0} 的回答"),
  T("Answer {} selected", "已選取回答 {0}", false),
  T("{} opened", "已打開 {0}"),
  T("Pick a side to read its answers{}.", "選一個立場，閱讀它的回答{0}。", false),
  T("An answer that mentions {} (with “Show the hard truth” on)", "提到「{0}」的回答（開啟「顯示硬道理」時）", false),
  T("{} is typing", "{0} 正在輸入", false),
  T("Chat with {}", "與 {0} 聊天", false),
  T("Close chat with {}", "關閉與 {0} 的聊天", false),
  T("Chat options for {}", "與 {0} 聊天的選項", false),
  T("Block {}", "封鎖 {0}", false),
  T("Unblock {}", "解除封鎖 {0}", false),
  T("Hide {}", "隱藏 {0}", false),
  T("Search {}", "搜尋 {0}", false),
  T("Account menu for {}", "{0} 的帳戶選單", false),
  T("{}'s profile card", "{0} 的個人卡", false),
  T("Delete this chat? It disappears for you; {} keeps their copy.", "刪除這個聊天？它會從你這邊消失；{0} 仍會保留其紀錄。", false),
  T("{} hasn't accepted yet. You can send {} messages until they do.", "{0} 尚未接受。在對方接受前，你還可以傳送 {1} 則訊息。", false),
  T("Your messages go to {}'s message requests.", "你的訊息會送到 {0} 的訊息請求。", false),
  T("You blocked {}. Neither of you can send messages.", "你已封鎖 {0}。雙方都不能再傳送訊息。", false),
  T("{} hasn't accepted your request yet. You can send more once they do.", "{0} 尚未接受你的請求。對方接受後你便可以繼續傳送。", false),
  T("{} hasn't answered anything yet.", "{0} 尚未回答任何問題。", false),
  T("{} keeps this list private.", "{0} 選擇不公開這個名單。", false),
  T("No one follows {} yet.", "尚未有人關注 {0}。", false),
  T("{} doesn't follow anyone yet.", "{0} 尚未關注任何人。", false),
  T("Block {}? Neither of you will be able to message the other. They won't be told.", "封鎖 {0}？之後雙方都不能再向對方傳送訊息。對方不會收到通知。", false),
  T("{} replied to your answer", "{0} 回覆了你的回答", false),
  T("{} replied to you", "{0} 回覆了你", false),
  T("{} replied on", "{0} 回覆了", false),
  T("{} answered", "{0} 回答了", false),
  T("{} backing a hard truth", "{0} 支持硬道理"),
  T("Your answer on “{}”", "你在「{0}」的回答"),
  T("“{}” is ready for answers. You follow it now.", "「{0}」開始接受回答了。你現已關注此話題。"),
  T("Asking as {}.", "以 {0} 身份發問。", false),
  T("Sharing as {}. Sharing again on the same topic replaces your answer.", "以 {0} 身份分享。在同一話題再次分享，會取代你之前的回答。", false),
  T("You already answered this topic, {}. Saving updates your answer.", "{0}，你已回答過這個話題。儲存會更新你的回答。", false),
  T("Your viewpoint is now part of “{}” on “{}”. Others can read it, agree with it, and add their own.", "你的觀點已加入「{1}」的「{0}」立場。其他人可以閱讀、表示同意，或加入自己的觀點。"),
  T("This was a preview: accounts aren't connected yet, so your viewpoint on “{}” wasn't saved.", "這只是預覽：帳戶功能尚未接通，所以你對「{0}」的觀點沒有儲存。"),
  T("Couldn't save your viewpoint: {}", "無法儲存你的觀點：{0}", false),
  T("We sent a link to {}. Click it to confirm your email and you'll be signed in.", "我們已把連結寄到 {0}。點擊連結確認電郵後，你便會登入。", false),
  T("If there's an account for {}, we sent a link to set a new password.", "如果 {0} 有帳戶，我們已寄出重設密碼的連結。", false),
  T("Remove “{}” from your history", "從紀錄中刪除「{0}」", false),
  T("This isn't switched on yet. Email {} and we will delete it within 30 days.", "此功能尚未開放。請電郵 {0}，我們會在 30 天內為你刪除。", false),
  T("Couldn't delete it: {}", "無法刪除：{0}", false),
  T("Couldn't save: {}", "無法儲存：{0}", false),
  T("Couldn't change it: {}", "無法更改：{0}", false),
  T("Not quite: that one is {}.", "差一點：那一句是{0}。"),
  T("Line drawing: {}", "線條畫：{0}"),
  T("Switch to {} mode", "切換至{0}模式"),
  T("All {} topics →", "全部 {0} 個話題 →", false),
  T("{} {} with you", "{0} {1}與你一樣"),
  T("Edit “{}”", "編輯「{0}」", false),
  [/^(\d+) (topic matches|topics match)\.$/, (m) => `${m[1]} 個話題相符。`],
  [/^(\d+) sides\. Drag sideways or use the left and right arrow keys to turn\.$/, (m) => `${m[1]} 個立場。左右拖動或使用左右方向鍵旋轉。`],
  [/^(\d+) sides: (.+)$/, (m, tr) => `${m[1]} 個立場：${list(m[2], tr) ?? m[2]}`],
  [/^The (\d+) sides$/, (m) => `這 ${m[1]} 個立場`],
  [/^(.+) in 3D, ([\d,]+) answers\. .*$/, (m, tr) => `「${tr(m[1]) ?? m[1]}」的 3D 畫面，${m[2]} 個回答。向任何方向拖動以旋轉，捲動或雙指縮放；左右方向鍵切換立場。`],
  [/^Open chat with (.+?)(?:, (\d+) new)?$/, (m) => `開啟與 ${m[1]} 的聊天${m[2] ? `，${m[2]} 則新訊息` : ""}`],
  [/^First said by (.+)\.$/, (m) => `最先由 ${m[1]} 提出。`],
  [/^Draft since (.+)$/, (m, tr) => `自 ${tr(m[1]) ?? m[1]} 起為草稿`],
  [/^(.+) since (.+) · held for (.+)$/, (m, tr) => `${tr(m[1]) ?? m[1]}，自 ${tr(m[2]) ?? m[2]} 起 · 已維持 ${tr(m[3]) ?? m[3]}`],
  [/^· ([\d,]+) of ([\d,]+) sides agree$/, (m) => `· ${m[2]} 個立場中有 ${m[1]} 個同意`],
  [/^([\d,]+) of ([\d,]+) people so far$/, (m) => `目前 ${m[2]} 人中的 ${m[1]} 人`],
  [/^([\d,]+) of ([\d,]+) back it so far\.$/, (m) => `目前 ${m[2]} 人中有 ${m[1]} 人支持。`],
  [/^Opens at ([\d,]+) answers$/, (m) => `有 ${m[1]} 個回答時開啟`],
  [/^Each answer becomes a path through the maze, so it needs a few to read\. This topic has ([\d,]+) so far\.$/, (m) => `每個回答會成為迷宮中的一條路徑，所以需要有一定數量才看得出來。這個話題目前有 ${m[1]} 個。`],
  [/^Once ([\d,]+) people have answered, you'll see how your side compares\. Add your answer to help get there\.$/, (m) => `當有 ${m[1]} 人回答後，你就能看到你的立場與其他人相比如何。加入你的回答，幫忙達到這個數目。`],
  [/^Like (\d+)% of people, you say (.+) matters: you're on the hard-truth side\.$/, (m, tr) => `和 ${m[1]}% 的人一樣，你認為「${tr(m[2]) ?? m[2]}」很重要：你站在硬道理這一方。`],
  [/^Show all ([\d,]+) kinds of people$/, (m) => `顯示全部 ${m[1]} 類人`],
  [/^· (\d+)% (back it|say it)$/, (m) => `· ${m[1]}% ${m[2] === "back it" ? "支持" : "這樣說"}`],
  [/^(\d+)% agree$/, (m) => `${m[1]}% 同意`],
  [/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})$/, (m) => `${m[2]} 年 ${MONTHS.indexOf(m[1]) + 1} 月`],
  [/^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?: (\d{4}))?(.*)$/, (m) => `${m[3] ? `${m[3]} 年 ` : ""}${SHORT.indexOf(m[2]) + 1} 月 ${m[1]} 日${m[4]}`],
  [/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)( \d{1,2}:\d{2})?$/, (m) => `星期${"一二三四五六日"[["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(m[1])]}${m[2] ?? ""}`],
  T("Matches the side “{}” →", "符合立場「{0}」 →"),
  T("{}'s profile", "{0} 的個人檔案", false),
  T("Answers on “{}” are written by the people named, not by Sunward.", "「{0}」的回答由署名的人撰寫，並非出自 Sunward。"),
  T("Shares key 1 “{}”", "包含第二關鍵詞「{0}」"),
  T("Who says it: {}.", "誰這樣說：{0}。"),
  T("Evidence: {}", "證據：{0}"),
  T("Read {} →", "閱讀{0} →"),
  T("No replies yet. Ask {} something, or add to what they said.", "還沒有回覆。向 {0} 提問，或補充他的說法。", false),
  T("Reply to {}…", "回覆 {0}…", false),
  T("Reply to {}", "回覆 {0}", false),
  T("Answer by {} opened", "已打開 {0} 的回答", false),
  T("Sounds closest to “{}”. Change it above if that's not right.", "聽起來最接近「{0}」。如果不對，可以在上面更改。"),
  T("Is {} a big part of it for you?", "對你來說，「{0}」是重要的一環嗎？"),
  T("Where answers come from · {}", "回答的來源 · {0}"),
  T("· cites {}", "· 引用 {0}", false),
  T("Remove {}", "移除 {0}"),
  T("Hide the {}", "隱藏這個{0}"),
  T("Decline “{}”? The person sees it as “Not added”.", "拒絕「{0}」？提問的人會看到「未有加入」。", false),
  T("From a question asked {}. Publishing it tells them and makes them follow it.", "來自 {0} 提出的問題。發佈後會通知提問者，並讓他自動關注。"),
  T("Saved, but answers weren't moved to their new sides: {}", "已儲存，但回答未能移到新的立場：{0}", false),
  T("Saved, but people weren't notified: {}", "已儲存，但未能通知大家：{0}", false),
  T("Topic saved, but the question wasn't marked done: {}", "話題已儲存，但問題未能標記為完成：{0}", false),
  T("Done: {} summaries (each topic's “In short” and its sides) written and showing. Sides with no answers yet are skipped.", "完成：已撰寫並顯示 {0} 個摘要（每個話題的「簡而言之」及各立場）。尚未有回答的立場已略過。", false),
  T("Replying to: “{}”", "回覆：「{0}」", false),
];

/** The AI's translations of what people wrote, kept for this visit. */
const AI_KEY = "sunward-zh-ai";
let ai: Record<string, string> | null = null;
let aiOff = false;
function aiCache() {
  if (!ai) {
    try {
      ai = JSON.parse(sessionStorage.getItem(AI_KEY) ?? "{}") as Record<string, string>;
    } catch {
      ai = {};
    }
  }
  return ai;
}

/** Sends text no dictionary knows to the AI; true when something new came back. */
export async function translateMisses(texts: string[]): Promise<boolean> {
  if (aiOff) return false;
  const cache = aiCache();
  const todo = texts.filter((t) => !(t in cache)).slice(0, 40);
  if (!todo.length) return false;
  try {
    const res = await fetch("/api/translate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ texts: todo }) });
    if (res.status === 503) aiOff = true; // AI not switched on: stop asking for this visit
    if (!res.ok) return false;
    const json = (await res.json()) as { translations?: (string | null)[] };
    let any = false;
    todo.forEach((t, i) => {
      const zh = json.translations?.[i];
      if (zh) {
        cache[t] = zh;
        any = true;
      }
    });
    try {
      sessionStorage.setItem(AI_KEY, JSON.stringify(cache));
    } catch {}
    return any;
  } catch {
    return false;
  }
}

export function makeDict() {
  const map = new Map<string, string>();
  const add = (o: Record<string, string>) => {
    for (const [k, v] of Object.entries(o)) if (v) map.set(norm(k), v);
  };
  add(UI as Record<string, string>);
  add(TOPICS as Record<string, string>);
  add(DEMO as Record<string, string>);
  try {
    const names = new Intl.DisplayNames(["zh-Hant-HK"], { type: "region" });
    for (const [code, name] of COUNTRIES) {
      const zh = names.of(code);
      if (zh && zh !== code && !map.has(norm(name))) map.set(norm(name), zh);
    }
  } catch {}

  const tr: Tr = (en) => {
    const key = norm(en);
    if (!key) return null;
    const hit = map.get(key);
    if (hit) return hit;
    for (const [re, f] of RULES) {
      const m = key.match(re);
      if (m) {
        const out = f(m, tr);
        if (out) return out;
      }
    }
    const langs = languages(key);
    if (langs) return langs;
    // Quoted: “Small plates and daily walks” → 「…」
    const quoted = key.match(/^“(.+)”$/);
    if (quoted) {
      const inner = tr(quoted[1]);
      if (inner) return `「${inner}」`;
    }
    // “same time” (a fixed sleep schedule)
    const glossed = key.match(/^“(.+)” \((.+)\)$/);
    if (glossed) {
      const a = tr(glossed[1]);
      const b = tr(glossed[2]);
      if (a && b) return `「${a}」（${b}）`;
    }
    // Pieces joined with " · " ("Health · No answers yet · 6 sides"): each on its own.
    if (key.includes(" · ")) {
      const parts = key.split(" · ").map((p) => (/[A-Za-z]/.test(p) && p !== "Sunward" ? tr(p) : p));
      if (parts.every((p) => p !== null)) return parts.join(" · ");
    }
    // A trailing arrow or colon: "See all topics →", "Topic:"
    const tail = key.match(/^(.+?)\s*([→:…↓])$/);
    if (tail && map.has(tail[1])) return `${map.get(tail[1])}${tail[2] === "→" || tail[2] === "↓" ? ` ${tail[2]}` : tail[2] === ":" ? "：" : tail[2]}`;
    return aiCache()[key] ?? null;
  };
  return { translate: tr };
}
