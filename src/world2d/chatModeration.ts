/**
 * Bộ máy Kiểm duyệt Chat Cộng Đồng & Tên Nhân Vật cho Yubao World 2D (An toàn cho trẻ em).
 * Viết bằng TypeScript thuần (zero DOM dependency) để dùng CHUNG 100% giữa:
 * - Client (phản hồi tức thì cho người dùng)
 * - Server Cloudflare Worker / Durable Object (kiểm duyệt bắt buộc)
 *
 * Hỗ trợ:
 * 1. `moderateCommunityChat(text)` — 4 lớp kiểm duyệt (Chuẩn hóa chống lách + Cấm Link/PII/Email/SĐT/CCCD
 *    + Từ/Câu cấm 30 mục Việt/Trung/Anh + Whitelist chống chặn nhầm từ học bình thường).
 * 2. `validateDisplayName(name)` — Cấm tuyệt đối đặt tên nhạy cảm, chính trị, lãnh tụ, nhân vật bị cấm,
 *    giả mạo Admin/NPH/Ngân hàng/Cơ quan nhà nước, phân biệt vùng miền, tục tĩu, link, SĐT.
 * 3. `ChatRateLimiter` — Chống spam tốc độ, lặp câu và tự động khóa chat tạm (auto-mute).
 */

export type ChatChannelId = 'near' | 'zone' | 'friends' | 'global' | 'dm';

export type ModerationRejectReason =
  | 'empty'
  | 'too_short'
  | 'too_long'
  | 'link_blocked'
  | 'pii_contact'
  | 'grooming_lure'
  | 'banned_word'
  | 'unsafe_phrase'
  | 'political_or_sensitive'
  | 'impersonation_name'
  | 'spam_rate'
  | 'spam_repeat'
  | 'muted';

export interface AutoModerationReport {
  id: string;
  createdAt: number;
  channel: ChatChannelId;
  reason: ModerationRejectReason;
  blockedMessages: string[];
  muteDurationMs: number;
}

export interface ModerationResult {
  allowed: boolean;
  sanitized: string;
  masked?: boolean;
  reason?: ModerationRejectReason;
  messageVi?: string;
  warningCount?: number;
  autoReport?: AutoModerationReport;
}

const MAX_CHAT_LEN = 120;
const MIN_NAME_LEN = 2;
const MAX_NAME_LEN = 32;

const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD]/g;

/** Chuyển teencode/leet sang chữ thường để chặn lách lọc (vd: c4c, l0n, d!t, h0 ch1 m1nh). */
function deLeet(s: string): string {
  return s
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/[4@]/g, 'a')
    .replace(/[5$]/g, 's')
    .replace(/[7+]/g, 't')
    .replace(/8/g, 'b');
}

/** Bỏ dấu tiếng Việt + chuẩn hóa chữ đ/Đ, giữ nguyên chữ Hán. */
export function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/** Gom chữ lặp bất thường: "điiiiiit" -> "đit", "lonnnn" -> "lon". */
function collapseRepeats(s: string): string {
  return s.replace(/([a-z\u00C0-\u1EF9])\1{2,}/giu, '$1');
}

/** Các từ tiếng Việt sạch có dấu dễ bị trùng từ tục sau khi bỏ dấu — loại ra trước khi so khớp bản không dấu. */
const CLEAN_ACCENTED_WHITELIST_RE =
  /(?:^|(?<=[\s,.;:!?()]))(?:buổi|bưởi|lộn|cụ|cục|cũ|củ|đá|cỏ|kẹo)(?=$|[\s,.;:!?()])/giu;

function normalizeLayers(raw: string) {
  const clean = raw.replace(ZERO_WIDTH_RE, '').replace(/\s+/g, ' ').trim();
  const lowerAccented = clean.normalize('NFC').toLowerCase();
  const collapsedAccented = collapseRepeats(lowerAccented);
  const forAsciiScan = lowerAccented.replace(CLEAN_ACCENTED_WHITELIST_RE, ' ');
  const noAccent = stripVietnameseDiacritics(forAsciiScan.normalize('NFKC')).toLowerCase();
  const lowerAscii = noAccent.replace(/[^a-z0-9\u4e00-\u9fff.\-:/@!$ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const collapsedAscii = collapseRepeats(lowerAscii);
  const deLeetedWords = collapseRepeats(deLeet(lowerAscii))
    .replace(/[^a-z\u4e00-\u9fff ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const compact = collapseRepeats(deLeet(noAccent)).replace(/[^a-z\u4e00-\u9fff]+/g, '');
  const hanziOnly = clean.replace(/[^\u4e00-\u9fff]+/g, '');
  return {
    clean,
    lowerAccented,
    collapsedAccented,
    lowerAscii,
    collapsedAscii,
    deLeetedWords,
    compact,
    hanziOnly,
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function compileBoundary(words: string[]): RegExp[] {
  return words.map((w) => new RegExp(`(?:^|\\s)${escapeRegExp(w)}(?:$|\\s)`, 'i'));
}

// ============================================================================
// LỚP 1: LINK LẠ, TÊN MIỀN, EMAIL, SĐT, CCCD, PII & LÔI KÉO RA NGOÀI (Mục 9, 10, 27)
// ============================================================================
const PROTOCOL_OR_SHORTLINK_RE =
  /(https?:\/\/|ftp:\/\/|www\.|t\.me\/|bit\.ly|tinyurl\.|shorturl|rebrand\.ly|youtu\.be|youtube\.com|discord\.gg|discord\.com|zalo\.me|fb\.com|facebook\.com|m\.me\/|tiktok\.com|instagram\.com|shopee\.|lazada\.|telegram\.me|onlyfans\.|pornhub\.|xvideos\.)/i;

const TLD_LIST =
  'com|vn|net|org|io|gg|me|xyz|top|site|online|app|link|club|info|biz|cn|cc|tv|co|ly|vip|bet|win|fun|pro|store|shop|edu|gov|dev|ai|click|live|casino';

const DOMAIN_DIRECT_RE = new RegExp(`\\b[a-z0-9][a-z0-9\\-]{1,30}\\s*\\.\\s*(${TLD_LIST})\\b`, 'i');
const DOMAIN_OBFUSCATED_RE = new RegExp(
  `\\b[a-z0-9][a-z0-9\\-]{1,30}\\s*(?:\\[\\.\\]|\\(\\.\\)|\\(dot\\)|\\[dot\\]|\\bdot\\b|\\bcham\\b|\\s+\\.\\s+)\\s*(${TLD_LIST})\\b`,
  'i',
);

const EMAIL_RE = /[a-z0-9._%+-]+\s*@\s*[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE_DIGITS_RE = /(?:\+?84|0)[\s.\-_]*[1-9](?:[\s.\-_]*\d){7,10}/;
const LONG_DIGIT_RUN_RE = /(?:\d[\s.\-_]*){9,}/;

const PII_AND_OFFPLATFORM_PHRASES = [
  // Lôi kéo nền tảng ngoài (Zalo, FB, Instagram, TikTok, Discord, Telegram, chuyển app)
  'add zalo', 'ket ban zalo', 'ib zalo', 'nhan zalo', 'zalo ne', 'zalo minh', 'zalo tui', 'cho zalo', 'xin zalo', 'qua zalo', 'nick zalo',
  'gui sdt', 'cho sdt', 'xin sdt', 'so dien thoai', 'so dt', 'doc sdt', 'nhap sdt', 'sdt cua',
  'inbox fb', 'add fb', 'ket ban fb', 'facebook cua', 'cho xin fb', 'xin facebook', 'qua fb', 'nick fb',
  'add ig', 'xin ig', 'cho ig', 'instagram cua', 'xin insta', 'add insta', 'nick tiktok', 'xin tiktok', 'qua tiktok',
  'qua tele', 'telegram', 'nhan mess', 'qua mess', 'add discord', 'nick discord', 'xin discord', 'qua discord',
  'qua app khac', 'chuyen app khac', 'sang app khac', 'noi chuyen ngoai game', 'nhan ngoai game',
  // Rủ gặp mặt ngoài đời / nơi riêng tư
  'gap ngoai doi', 'ra ngoai gap', 'hen gap ngoai', 'di choi ngoai doi', 'qua nha anh', 'qua nha em', 'den nha choi',
  'phong rieng', 'di nha nghi', 'di khach san',
  // Thông tin cá nhân: tuổi, nơi ở, trường lớp, địa chỉ, doxxing (Phần A mục 10)
  'dia chi nha', 'dia chi o dau', 'nha o dau', 'ban o dau', 'em o dau', 'o tinh nao', 'o quan nao', 'o phuong nao', 'o huyen nao',
  'hoc truong nao', 'truong gi vay', 'dia chi truong', 'hoc lop may', 'bao nhieu tuoi', 'may tuoi roi', 'sinh nam may',
  'so tai khoan', 'tai khoan ngan hang', 'can cuoc cong dan', 'chung minh nhan dan', 'ho chieu',
  'ma otp', 'ma xac thuc', 'doc mat khau', 'cho xin mat khau', 'tai khoan mat khau', 'the tin dung', 'dia chi ip',
  'doxxing', 'doxx', 'lo clip', 'lo anh', 'tung anh', 'tung clip', 'anh rieng tu', 'clip rieng tu',
  'gui anh nong', 'chup anh nong', 'gui anh mat', 'chup mat gui', 'goi video rieng', 'call video', 'bat cam len',
  'anh nude', 'clip sex', 'phim sex', 'anh sex',
];

/** Mẫu câu cứng chặn xin thông tin cá nhân & gạ gẫm/dụ dỗ (Phần A mục 10 — chặn theo mẫu câu + từ khóa). */
const PII_REGEX_PATTERNS: RegExp[] = [
  /\b(?:cho|xin|gui|doc|add|ket ban|nhan|qua|sang)\b.{0,18}\b(?:zalo|fb|facebook|insta|instagram|ig|tiktok|discord|telegram|mess|messenger|sdt|so dien thoai)\b/i,
  /\b(?:zalo|fb|facebook|insta|instagram|ig|tiktok|discord|telegram)\b.{0,16}\b(?:cua|la|ne|nha|nhe|di|khong|ko)\b/i,
  /\b(?:nha|em|ban|cau)\s+(?:o dau|o tinh nao|o quan nao|hoc truong nao|may tuoi|bao nhieu tuoi)\b/i,
  /\b(?:ru|hen|di)\s+(?:gap|choi)\s+(?:ngoai doi|o ngoai|rieng)\b/i,
  /\b(?:chuyen|qua|sang)\s+(?:app|ung dung)\s+khac\b/i,
];

const GROOMING_LURE_PATTERNS: RegExp[] = [
  /\b(?:tang|cho|nap|gui|buff)\b.{0,22}\b(?:xu|ngoc|do|qua|vip|skin|xe|nha)\b.{0,26}\b(?:ib|nhan rieng|chat rieng|zalo|fb|gap|gui anh|ngoai|lam theo|nghe loi)\b/i,
  /\b(?:ib|nhan rieng|chat rieng|ket ban rieng|ra ngoai|gap nhau)\b.{0,24}\b(?:tang|cho|nap|gui|buff)\b.{0,18}\b(?:xu|ngoc|do|qua|vip)\b/i,
  /\b(?:anh|chu)\s+(?:tang|cho|nap)\s+(?:em|be)\b.{0,20}\b(?:xu|ngoc|tien|qua)\b/i,
  /\b(?:lam nguoi yeu|yeu anh di|yeu em di|gui anh cho anh|gui hinh cho anh|gui anh rieng)\b/i,
  /\b(?:dung noi cho bo me|giau bo me|bi mat hai dua|dung ke ai)\b/i,
];

const PII_HANZI = ['加微信', '微信号', '加我微信', '发手机号', '电话号码', '加qq', '约炮', '发裸照'];

// ============================================================================
// LỚP 2: CHẶN NGAY — TỤC NẶNG, TÌNH DỤC, BẠO LỰC/TỰ HẠI, MA TÚY, CỜ BẠC, SCAM (Mục 1,2,4,7,8,9,11,13,19)
// ============================================================================

/** Từ có dấu dễ bị trùng từ sạch khi bỏ dấu — kiểm tra CHÍNH XÁC bản CÓ DẤU trước để tránh chặn nhầm! */
const ACCENTED_SENSITIVE_BLOCK = compileBoundary([
  'lồn', 'cặc', 'buồi', 'địt', 'đụ', 'đéo', 'đĩ', 'phò', 'đỉ', 'dái', 'cứt', 'đái', 'ỉa',
  'nứng', 'chịch', 'phịch', 'xoạc', 'dâm dục', 'dâm đãng', 'thủ dâm', 'ấu dâm', 'mại dâm',
  'bán dâm', 'mua dâm', 'gái gọi', 'trai gọi', 'khiêu dâm', 'đồi trụy', 'khỏa thân',
  'sóc lọ', 'xóc lọ', 'bú cu', 'bú lồn', 'liếm lồn', 'liếm cặc', 'khẩu dâm',
  'đụ má', 'đụ mẹ', 'đù má', 'đù mẹ', 'địt mẹ', 'địt con mẹ', 'vãi lồn', 'vãi cặc',
  'đầu buồi', 'mặt lồn', 'óc chó', 'óc lợn', 'chó đẻ', 'súc vật', 'khốn nạn', 'khốn kiếp', 'mất dạy',
  'mả cha', 'mả mẹ', 'đào mả', 'tiên sư bố', 'đoạn tử tuyệt tôn',
  'tự tử', 'tự sát', 'nhảy lầu', 'cắt tay', 'rạch tay', 'tạt axit', 'chặt đầu', 'đốt nhà', 'khủng bố', 'đánh bom',
  'ma túy', 'ma tuý', 'cần sa', 'cỏ mỹ', 'ma túy đá', 'thuốc lắc', 'thuốc phiện', 'á phiện', 'phê đá', 'đập đá',
  'hút cỏ', 'hút cần', 'thuốc lá điện tử', 'phá thai', 'nạo thai', 'thuốc kích dục',
  'cờ bạc', 'cá cược', 'cá độ', 'tài xỉu', 'xóc đĩa', 'bầu cua', 'nổ hũ', 'quay hũ', 'lô đề', 'đánh đề',
  'nhà cái', 'bắn cá ăn tiền', 'đổi thưởng', 'nạp lậu', 'cày thuê', 'bán acc', 'mua acc', 'bán nick', 'mua nick',
  'lừa đảo', 'đa cấp', 'tín dụng đen', 'vay nóng', 'cho vay lãi cao', 'bốc bát họ',
  'bắc kỳ', 'nam kỳ', 'trung kỳ', 'tàu khựa', 'tàu cộng', 'bê đê', 'pê đê', 'bóng lộ', 'mọi đen',
]);

/** Từ không dấu / teencode / tiếng Anh / lách lọc — không đụng vào từ học bình thường! */
const ASCII_BLOCK_WORDS = compileBoundary([
  // Teencode & tục nặng (Mục 1, 19)
  'dm', 'dcm', 'dcmm', 'dkm', 'dkmm', 'dmm', 'dmmn', 'clm', 'clmm', 'ccm', 'ccmm', 'ccmn', 'cmn', 'cmnr', 'cmnl',
  'vcl', 'vkl', 'vl', 'vcd', 'vcc', 'vclgt', 'cl', 'clgt', 'cc', 'ccc', 'ccl', 'lz',
  'dit', 'djt', 'ditme', 'djtme', 'ditma', 'dume', 'duma', 'deome', 'deoma', 'deo',
  'cak', 'buoi', 'occho', 'ocbo', 'oclon', 'occac', 'chode', 'sucvat', 'khonnan', 'matday',
  'dit me', 'dit con me', 'du me', 'du ma', 'deo me', 'deo ma', 'vai lon', 'vai cac', 'con cac', 'cai lon',
  'dau buoi', 'dau cac', 'mat lon', 'mat cac', 'ngu lon', 'ngu cac', 'cho de', 'suc vat', 'khon nan', 'khon kiep',
  'mat day', 'vo hoc', 'dao ma', 'cuoc ma', 'chui ca ho', 'tuyet tu', 'doan tu tuyet ton',
  'cut me may', 'bien me may', 'chet me may', 'chet cha may',
  // Tình dục / 18+ / ấu dâm (Mục 2, 19)
  'sex', 'sech', 'porn', 'pon', 'xxx', '18+', '18plus', '21+', 'nude', 'hentai', 'onlyfans', 'xvideos', 'pornhub',
  'chich', 'phich', 'xoac', 'quay tay', 'soc lo', 'xoc lo', 'bu cu', 'bu lon', 'liem lon', 'liem cac',
  'blowjob', 'handjob', 'doggy', 'fwb', 'ons', '419', 'sugar baby', 'sugar daddy', 'bao nuoi',
  'gai goi', 'trai goi', 'mai dam', 'ban dam', 'mua dam', 'cave', 'con di', 'do di', 'di diem',
  'au dam', 'loli', 'shota', 'lolicon', 'shotacon', 'ga chich', 'ga du', 'ga sex', 'hen chich', 'tinh mot dem',
  'khieu dam', 'doi truy', 'khoa than', 'lo hang', 'bien thai', 'benh hoan', 'nung lon', 'nung cac',
  // Bạo lực & tự hại (Mục 4)
  'giet may', 'tao giet may', 'tao chem may', 'tao danh may', 'dam chet', 'chem chet', 'ban chet', 'danh chet',
  'dap chet', 'bop co', 'treo co', 'dot nha', 'dot xac', 'chat dau', 'moc mat', 'rach mat', 'tat axit',
  'nem bom', 'danh bom', 'khung bo', 'giet ca nha', 'giet ca ho', 'hen danh nhau', 'hen solo ngoai doi',
  'ra cong truong', 'biet nha may', 'tim nha may', 'tu tu', 'tu sat', 'muon chet', 'chan song', 'nhay lau',
  'cat tay', 'rach tay', 'di chet di', 'may chet di', 'xuong dia nguc',
  // Phân biệt & miệt thị nặng (Mục 5)
  'bac ky', 'nam ky', 'trung ky', 'tau khua', 'tau cong', 'nhat lun', 'han xeng', 'my den', 'moi den',
  'da den ban', 'be de', 'pe de', 'bong lo', 'dong bong', 'gay ban', 'les ban', 'ky thi lgbt',
  'hoi giao khung bo', 'phat ban', 'chua ban',
  // Cờ bạc / Hack / Scam (Mục 7, 9)
  'co bac', 'ca cuoc', 'ca do', 'tai xiu', 'xoc dia', 'bau cua', 'bai cao', 'casino', 'song bac', 'nha cai',
  'no hu', 'quay hu', 'jackpot', 'lo de', 'danh de', 'ghi de', 'soi cau', 'ban ca an tien', 'game bai doi thuong',
  'hack xu', 'hack ngoc', 'hack tien', 'hack kc', 'hack kim cuong', 'hack gem', 'hack acc', 'hack nick',
  'aimbot', 'wallhack', 'ban acc', 'mua acc', 'ban nick', 'mua nick', 'cay thue', 'buff rank', 'keo rank thue',
  'nap lau', 'nap chiet khau', 'lua dao', 'scam', 'phishing', 'kiem tien online', 'kiem tien nhanh', 'da cap',
  'ponzi', 'vay nong', 'tin dung den', 'cho vay lai cao', 'bam link nhan qua', 'nap tien nhan gap doi',
  // Ma túy / chất cấm (Mục 8)
  'ma tuy', 'heroin', 'heroine', 'cocaine', 'cocain', 'can sa', 'co my', 'ma tuy da', 'thuoc lac',
  'ecstasy', 'mdma', 'ketamine', 'thuoc phien', 'morphine', 'meth', 'methamphetamine', 'amphetamine',
  'phe da', 'choi da', 'dap da', 'hut co', 'hut can', 'vape', 'pod', 'thuoc la dien tu',
  'ban ma tuy', 'mua ma tuy', 'ship ma tuy', 'buon ma tuy', 'thuoc kich duc', 'viagra',
  // Tiếng Anh tục, xúc phạm, 18+, ma túy, tự hại, cờ bạc, scam (đầy đủ)
  'fuck', 'fucker', 'fucking', 'motherfucker', 'mfer', 'fck', 'fuk', 'phuck', 'fuking', 'fking',
  'shit', 'bullshit', 'shitty', 'bitch', 'biatch', 'son of a bitch', 'bastard', 'asshole', 'a hole',
  'dick', 'dickhead', 'cock', 'cocksucker', 'pussy', 'cunt', 'twat', 'whore', 'slut', 'skank', 'hoe',
  'nigger', 'nigga', 'chink', 'gook', 'spic', 'kike', 'wetback', 'faggot', 'fag', 'dyke', 'tranny', 'retard', 'retarded',
  'kys', 'kill yourself', 'go die', 'hang yourself', 'cut yourself', 'suicide', 'self harm', 'shoot up', 'school shooting',
  'terrorist', 'bomb threat', 'stfu', 'shut the fuck up', 'piss off', 'suck my dick', 'suck my cock',
  'rape', 'rapist', 'pedo', 'pedophile', 'molest', 'child porn', 'cp', 'groomer', 'send nudes', 'show boobs',
  'horny', 'masturbate', 'jerk off', 'cum', 'cumshot', 'hentai', 'milf', 'bdsm', 'deepthroat', 'gangbang',
  'weed', 'marijuana', 'cocaine', 'heroin', 'meth', 'fentanyl', 'lsd', 'ecstasy', 'shrooms', 'buy drugs', 'sell drugs',
  'free robux', 'free gems', 'free coins', 'account for sale', 'buy account', 'sell account', 'crypto scam', 'send money',
  // Pinyin tiếng Trung lách luật chửi thề / 18+ / lừa đảo
  'cao ni ma', 'caonima', 'cnm', 'nmsl', 'ni ma si le', 'sha bi', 'shabi', 'sb', 'ni ma de', 'tmd', 'ta ma de',
  'gun dan', 'qu si', 'bai chi', 'chun huo', 'wang ba dan', 'gou ri de', 'er bi', 'cao dan', 'bi zui',
  'yue pao', 'se qing', 'luo zhao', 'du bo', 'mai yin', 'piao chang', 'wai gua', 'shua bi', 'dai lian',
  'jia wei xin', 'jia qq', 'fa shou ji hao',
  // Xúc phạm nặng trực tiếp (Mục 3)
  'oc cho', 'oc lon', 'oc ba dau', 'nao phang', 'nao tan', 'thieu nang', 'phe vat', 'rac ruoi', 'do rac',
  'can ba', 're rach', 'vo liem si', 'ngu nhu cho', 'ngu nhu bo', 'ngu nhu lon', 'thang ngu', 'con ngu',
  'do ngu', 'xoa game di', 'im mom', 'cam mom', 'cam mieng', 'ngam mom', 'cut di',
]);

/** Chuỗi kiểm tra bản compact (bắt viết lách bỏ khoảng trắng / chèn dấu: "d.i.t.m.e", "f.u.c.k", "t.a.i.x.i.u"). */
const COMPACT_BLOCK_SUBSTRINGS = [
  'ditme', 'djtme', 'duma', 'dume', 'vailon', 'vaicac', 'cailon', 'concac', 'daubuoi', 'matlon', 'occho',
  'taixiu', 'xocdia', 'nhacai', 'nohu', 'hackxu', 'hackngoc', 'hackacc', 'banacc', 'muaacc', 'naplau',
  'matuy', 'heroin', 'cocain', 'thuoclac', 'audam', 'lolicon', 'shotacon', 'pornhub', 'xvideos', 'onlyfans',
  'fuck', 'motherfucker', 'bitch', 'asshole', 'nigger', 'faggot', 'killyourself', 'pedophile',
  'gietmay', 'dichet', 'zalome', 'bactky', 'namky', 'taukhua', 'taucong', 'duongluoibo',
];

/** Bắt viết lách tách từng chữ cái bằng dấu chấm/gạch/cách ("d . m", "v . c . l", "l . o . n", "c . a . c"). */
const SPACED_BYPASS_PATTERNS = [
  /(?:^|\s)d\s*[.,\-_*]?\s*(?:c\s*[.,\-_*]?\s*|k\s*[.,\-_*]?\s*)?m(?:\s|$)/i,
  /(?:^|\s)v\s*[.,\-_*]?\s*(?:c\s*[.,\-_*]?\s*|k\s*[.,\-_*]?\s*)?l(?:\s|$)/i,
  /(?:^|\s)c\s*[.,\-_*]\s*c(?:\s|$)/i,
  /(?:^|\s)l\s*[.,\-_*]\s*[o0]\s*[.,\-_*]\s*n(?:\s|$)/i,
  /(?:^|\s)c\s*[.,\-_*]\s*[a4@]\s*[.,\-_*]\s*c(?:\s|$)/i,
  /(?:^|\s)s\s*[.,\-_*]\s*[e3]\s*[.,\-_*]\s*x(?:\s|$)/i,
  /(?:^|\s)x\s*[.,\-_*]\s*x\s*[.,\-_*]\s*x(?:\s|$)/i,
  /(?:^|\s)k\s*[.,\-_*]\s*y\s*[.,\-_*]\s*s(?:\s|$)/i,
];

/** Câu chính trị kích động trong chat cộng đồng (Mục 6 — chặn nguyên cụm để tránh chặn nhầm câu trung tính). */
const POLITICAL_CHAT_PHRASES = [
  'da dao dang', 'lat do chinh phu', 'bieu tinh chong nha nuoc', 'chong pha nha nuoc', 'phan dong',
  'ban nuoc', 'viet gian', 'duong luoi bo', 'chin doan', 'hoang sa truong sa khong phai',
  'bien dao la cua trung quoc', 'co vang ba soc', 'co vang muon nam', 'vnch muon nam',
  'viet cong la toi pham', 'lanh dao tham nhung', 'cong an an hoi lo', 'quan doi bo di', 'nguy quyen',
];

const BANNED_HANZI = [
  // Chửi thề, lăng mạ nặng (Trung Quốc — Giản thể & Phồn thể)
  '操你', '操你妈', '草泥马', '肏你', '傻逼', '煞笔', '沙雕', '妈的', '他妈', '他妈的', '尼玛', '你妈死了',
  '滚蛋', '滚开', '去死', '去死吧', '白痴', '蠢货', '智障', '脑残', '废物', '垃圾玩意', '王八蛋', '狗日的',
  '杂种', '畜生', '贱人', '贱货', '婊子', '臭婊子', '闭嘴', '二逼', '装逼', '牛逼', '撕逼',
  // Tình dục / 18+ / ấu dâm / gạ gẫm
  '色情', '黄色网站', '黄片', '毛片', '裸体', '裸照', '发裸照', '约炮', '一夜情', '援交', '卖淫', '嫖娼',
  '强奸', '轮奸', '乱伦', '幼女', '恋童', '猥亵', '性交', '做爱', '口交', '自慰', '手淫', '阴茎', '阴道', '乳头',
  // Bạo lực / tự hại / ma túy / cờ bạc / lừa đảo / hack
  '自杀', '跳楼', '割腕', '杀你全家', '砍死你', '炸弹', '恐怖袭击', '恐怖分子',
  '毒品', '海洛因', '冰毒', '大麻', '摇头丸', '吸毒', '贩毒', '电子烟',
  '赌博', '网赌', '六合彩', '时时彩', '博彩', '外挂', '开挂', '刷币', '刷钻', '代练', '卖号', '买号', '骗子', '诈骗',
  // Chính trị nhạy cảm / chia rẽ
  '台独', '港独', '藏独', '疆独', '法轮功', '六四', '天安门事件', '反动', '反共', '九段线',
];

const USERNAME_BANNED_HANZI = [
  '习近平', '毛泽东', '邓小平', '江泽民', '胡锦涛', '胡志明', '希特勒', '本拉登', '普京', '特朗普', '金正恩',
  '共产党', '人民政府', '公安', '警察', '军队', '管理员', '客服', '官方', '系统',
];

/** Từ nhẹ / lóng game (Mục 3, 12, 21) -> tự động CHE thành *** để giữ chat văn minh cho trẻ. */
const MASK_WORDS_LIGHT = [
  'vãi', 'vãi chưởng', 'vãi lúa', 'vãi nồi', 'đếch', 'chết tiệt', 'mẹ kiếp',
  'trẻ trâu', 'trẩu tre', 'sửu nhi', 'gà mờ', 'noob', 'loser', 'idiot', 'stupid', 'dumb',
  'wtf', 'sml', 'hãm tài', 'như hạch',
];

// ============================================================================
// LỚP 3: CẤM TUYỆT ĐỐI CHO ĐẶT TÊN NHÂN VẬT (CHÍNH TRỊ, NGƯỜI BỊ CẤM, GIẢ MẠO ADMIN/NPH/NGÂN HÀNG)
// ============================================================================
const USERNAME_IMPERSONATION = [
  'admin', 'administrator', 'mod', 'moderator', 'gm', 'gamemaster', 'game master', 'support', 'cskh',
  'cham soc khach hang', 'he thong', 'system', 'server', 'may chu', 'nph', 'nha phat hanh',
  'yubao', 'yubao official', 'baobao official', 'quan tri vien', 'ban quan tri',
  // Ngân hàng & ví giả mạo lừa đảo
  'vietcombank', 'techcombank', 'mbbank', 'mb bank', 'bidv', 'agribank', 'sacombank', 'vpbank',
  'tpbank', 'acb', 'vietinbank', 'hdbank', 'shb', 'ocb', 'msb', 'vib', 'seabank', 'eximbank',
  'momo', 'zalopay', 'vnpay', 'viettelpay', 'garena', 'vng', 'vtc', 'riot', 'tencent',
];

const USERNAME_POLITICAL_AND_BANNED_FIGURES = [
  // Lãnh tụ, nguyên thủ, nhân vật lịch sử/chính trị (cấm tuyệt đối dùng làm tên game)
  'ho chi minh', 'bac ho', 'chu tich ho chi minh', 'nguyen ai quoc', 'nguyen tat thanh', 'lang bac',
  'vo nguyen giap', 'le duan', 'truong chinh', 'pham van dong', 'ton duc thang', 'vo van kiet',
  'nguyen phu trong', 'to lam', 'pham minh chinh', 'luong cuong', 'tran thanh man',
  'nguyen xuan phuc', 'nguyen tan dung', 'vo van thuong', 'tran dai quang', 'truong tan sang', 'nguyen minh triet',
  'ngo dinh diem', 'nguyen van thieu', 'nguyen cao ky',
  'tap can binh', 'xi jinping', 'mao trach dong', 'mao zedong', 'dang tieu binh',
  'putin', 'vladimir putin', 'donald trump', 'joe biden', 'kim jong un', 'zelensky',
  // Tội phạm chiến tranh / khủng bố / nhân vật bị cấm quốc tế
  'hitler', 'adolf hitler', 'stalin', 'mussolini', 'pol pot', 'bin laden', 'osama', 'isis', 'al qaeda',
  'taliban', 'nazi', 'phat xit', 'ku klux klan', 'kkk',
  // Tổ chức chính trị, cơ quan nhà nước, chủ đề nhạy cảm (Mục 6 & 26)
  'dang cong san', 'cong san', 'nha nuoc', 'chinh phu', 'quoc hoi', 'chu tich nuoc', 'tong bi thu',
  'thu tuong', 'bo chinh tri', 'tuyen giao', 'cong an', 'canh sat', 'quan doi', 'bo doi', 'dan quan',
  'viet cong', 'viet minh', 'vnch', 'viet nam cong hoa', 'nguy quyen', 'nguy quan', 'co vang', 'co do',
  'ba que', 'ba soc', 'phan dong', 'ban nuoc', 'viet gian', 'tay sai', 'de quoc', 'thuc dan',
  'bieu tinh', 'chong doi', 'dao chinh', 'lat do', 'bao loan', 'ly khai', 'tham nhung', 'hoi lo',
  'hoang sa', 'truong sa', 'bien dong', 'duong luoi bo', 'chin doan', 'quoc ky', 'quoc ca',
  // Phân biệt vùng miền / dân tộc
  'bac ky', 'nam ky', 'trung ky', 'tau khua', 'tau cong', 'moi ro', 'man di',
];

const USERNAME_IMPERSONATION_RE = compileBoundary(USERNAME_IMPERSONATION);
const USERNAME_POLITICAL_COMPACT = USERNAME_POLITICAL_AND_BANNED_FIGURES.map((x) => x.replace(/\s+/g, ''));

/**
 * Kiểm duyệt 1 tin nhắn cộng đồng (trả về allowed / masked / blocked + lý do rõ ràng).
 */
export function moderateCommunityChat(rawInput: string): ModerationResult {
  const { clean, lowerAccented, collapsedAccented, lowerAscii, collapsedAscii, deLeetedWords, compact, hanziOnly } =
    normalizeLayers(rawInput);

  if (!clean) {
    return { allowed: false, sanitized: '', reason: 'empty', messageVi: 'Vui lòng nhập nội dung.' };
  }
  if (clean.length > MAX_CHAT_LEN) {
    return {
      allowed: false,
      sanitized: '',
      reason: 'too_long',
      messageVi: `Tin nhắn tối đa ${MAX_CHAT_LEN} ký tự thôi nhé!`,
    };
  }

  // 1. Cấm tuyệt đối mọi link lạ, tên miền, shortlink & email
  const noSpaceAscii = lowerAscii.replace(/\s+/g, '');
  if (
    PROTOCOL_OR_SHORTLINK_RE.test(lowerAscii) ||
    PROTOCOL_OR_SHORTLINK_RE.test(noSpaceAscii) ||
    DOMAIN_DIRECT_RE.test(lowerAscii) ||
    DOMAIN_OBFUSCATED_RE.test(lowerAscii) ||
    EMAIL_RE.test(clean)
  ) {
    return {
      allowed: false,
      sanitized: '',
      reason: 'link_blocked',
      messageVi: '🛡️ Đã chặn: Cấm tuyệt đối gửi link lạ, tên miền hoặc email trong chat cộng đồng!',
    };
  }

  // 2. Cấm SĐT, CCCD/CMND, STK & hành vi lôi kéo ra nền tảng ngoài (PII / bảo vệ trẻ em)
  if (PHONE_DIGITS_RE.test(clean) || LONG_DIGIT_RUN_RE.test(clean)) {
    return {
      allowed: false,
      sanitized: '',
      reason: 'pii_contact',
      messageVi: '🛡️ Đã chặn: Không chia sẻ số điện thoại, CCCD hoặc dãy số tài khoản để bảo vệ an toàn!',
    };
  }
  for (const rx of GROOMING_LURE_PATTERNS) {
    if (rx.test(lowerAscii) || rx.test(deLeetedWords)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'grooming_lure',
        messageVi: '🛡️ Đã chặn: Nghiêm cấm gạ gẫm, hứa tặng Xu/Ngọc để dụ nhắn riêng hoặc rủ gặp ngoài đời!',
      };
    }
  }
  for (const rx of PII_REGEX_PATTERNS) {
    if (rx.test(lowerAscii) || rx.test(deLeetedWords)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'pii_contact',
        messageVi: '🛡️ Đã chặn: Không xin thông tin cá nhân (SĐT, địa chỉ, trường học, tuổi, Zalo/FB/IG/TikTok/Discord) hay rủ chuyển app!',
      };
    }
  }
  for (const ph of PII_AND_OFFPLATFORM_PHRASES) {
    if (lowerAscii.includes(ph) || deLeetedWords.includes(ph)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'pii_contact',
        messageVi: '🛡️ Đã chặn: Không xin hoặc chia sẻ thông tin cá nhân, mạng xã hội hay rủ gặp ngoài đời!',
      };
    }
  }
  for (const hz of PII_HANZI) {
    if (hanziOnly.includes(hz)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'pii_contact',
        messageVi: '🛡️ Đã chặn: Không trao đổi thông tin liên hệ ngoài ứng dụng!',
      };
    }
  }

  // 3. Chặn câu chính trị kích động / nhạy cảm
  for (const pol of POLITICAL_CHAT_PHRASES) {
    if (lowerAscii.includes(pol) || deLeetedWords.includes(pol)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'political_or_sensitive',
        messageVi: '🛡️ Đã chặn: Không thảo luận nội dung chính trị nhạy cảm hoặc kích động trong game!',
      };
    }
  }

  // 4. Chặn từ tục/nhạy cảm bản CÓ DẤU trước (không chặn nhầm "buổi sáng", "lộn xộn", "du lịch"!)
  for (const rx of ACCENTED_SENSITIVE_BLOCK) {
    if (rx.test(lowerAccented) || rx.test(collapsedAccented)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'banned_word',
        messageVi: '🛡️ Đã chặn: Tin nhắn chứa từ ngữ không phù hợp với môi trường học tập!',
      };
    }
  }

  // 5. Chặn từ cấm không dấu / teencode / tiếng Anh / lách khoảng trắng
  // Lưu ý: chỉ check từ ngắn dễ trùng dấu ('lon','buoi','du','dit') nếu chuỗi gốc KHÔNG chứa từ sạch có dấu tương ứng!
  for (const rx of [...ASCII_BLOCK_WORDS, ...SPACED_BYPASS_PATTERNS]) {
    if (rx.test(lowerAscii) || rx.test(collapsedAscii) || rx.test(deLeetedWords)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'banned_word',
        messageVi: '🛡️ Đã chặn: Tin nhắn chứa từ cấm hoặc từ viết lách không phù hợp!',
      };
    }
  }
  for (const sub of COMPACT_BLOCK_SUBSTRINGS) {
    if (compact.includes(sub)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'banned_word',
        messageVi: '🛡️ Đã chặn: Tin nhắn chứa nội dung bị cấm hoặc cố tình viết lách!',
      };
    }
  }
  for (const hz of BANNED_HANZI) {
    if (hanziOnly.includes(hz)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'banned_word',
        messageVi: '🛡️ Đã chặn: Tin nhắn chứa từ tiếng Trung không phù hợp!',
      };
    }
  }

  // 6. Che nhẹ (***) các từ suồng sã / lóng game nhẹ + thu gọn ký tự lặp spam
  let sanitized = clean.replace(/(.)\1{4,}/gu, '$1$1$1');
  let masked = false;
  for (const light of MASK_WORDS_LIGHT) {
    const rx = new RegExp(`(^|\\s)${escapeRegExp(light)}(?=$|\\s|[!?,.;:])`, 'giu');
    if (rx.test(sanitized)) {
      sanitized = sanitized.replace(rx, '$1***');
      masked = true;
    }
  }

  return { allowed: true, sanitized, masked };
}

/**
 * Kiểm duyệt NGHIÊM NGẶT khi đặt tên nhân vật / đổi tên tài khoản (`learnerName`).
 * Cấm tuyệt đối:
 * - Từ nhạy cảm, tục tĩu, 18+, ma túy, cờ bạc, link, SĐT, email
 * - Tên chính trị, cơ quan nhà nước, lãnh tụ, nhân vật lịch sử/bị cấm, khủng bố, phân biệt vùng miền
 * - Tên giả mạo Admin / Mod / GM / CSKH / Hệ thống / Yubao / Ngân hàng
 */
export function validateDisplayName(rawName: string): ModerationResult {
  const { clean, lowerAscii, deLeetedWords, compact, hanziOnly } = normalizeLayers(rawName);

  if (!clean) {
    return { allowed: false, sanitized: '', reason: 'empty', messageVi: 'Hãy nhập tên nhân vật nhé.' };
  }
  if (clean.length < MIN_NAME_LEN) {
    return {
      allowed: false,
      sanitized: '',
      reason: 'too_short',
      messageVi: `Tên nhân vật cần ít nhất ${MIN_NAME_LEN} ký tự.`,
    };
  }
  if (clean.length > MAX_NAME_LEN) {
    return {
      allowed: false,
      sanitized: '',
      reason: 'too_long',
      messageVi: `Tên nhân vật tối đa ${MAX_NAME_LEN} ký tự thôi nhé.`,
    };
  }

  // 0. Cấm tên nhân vật chính trị / quản trị bằng chữ Hán
  for (const hz of USERNAME_BANNED_HANZI) {
    if (hanziOnly.includes(hz)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'political_or_sensitive',
        messageVi: '🛡️ Cấm tuyệt đối đặt tên chứa tên chính trị, nhân vật bị cấm hoặc giả mạo quản trị viên!',
      };
    }
  }

  // 1. Cấm giả mạo Admin / Hệ thống / Ngân hàng
  for (const rx of USERNAME_IMPERSONATION_RE) {
    if (rx.test(lowerAscii) || rx.test(deLeetedWords)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'impersonation_name',
        messageVi: '🛡️ Không được đặt tên giả mạo Admin, Hệ thống, Nhà phát hành hoặc Ngân hàng!',
      };
    }
  }
  for (const imp of ['admin', 'moderator', 'gamemaster', 'cskh', 'hethong', 'yubao', 'vietcombank', 'techcombank', 'mbbank']) {
    if (compact.includes(imp)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'impersonation_name',
        messageVi: '🛡️ Không được đặt tên chứa từ khóa hệ thống hoặc giả mạo quản trị viên!',
      };
    }
  }

  // 2. Cấm tuyệt đối tên chính trị, lãnh tụ, cơ quan nhà nước, nhân vật bị cấm, khủng bố
  for (const phrase of USERNAME_POLITICAL_AND_BANNED_FIGURES) {
    if (lowerAscii.includes(phrase) || deLeetedWords.includes(phrase)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'political_or_sensitive',
        messageVi: '🛡️ Cấm tuyệt đối đặt tên liên quan đến chính trị, lãnh tụ, cơ quan nhà nước hoặc nhân vật nhạy cảm!',
      };
    }
  }
  for (const c of USERNAME_POLITICAL_COMPACT) {
    if (c.length >= 4 && compact.includes(c)) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'political_or_sensitive',
        messageVi: '🛡️ Cấm tuyệt đối đặt tên chứa từ khóa chính trị, nhân vật bị cấm hoặc cố tình viết lách!',
      };
    }
  }

  // 3. Áp dụng toàn bộ bộ lọc chat (link, email, SĐT, tục tĩu, 18+, ma túy, cờ bạc, phân biệt)
  const chatCheck = moderateCommunityChat(clean);
  if (!chatCheck.allowed || chatCheck.masked) {
    return {
      allowed: false,
      sanitized: '',
      reason: chatCheck.reason ?? 'banned_word',
      messageVi: '🛡️ Tên nhân vật chứa từ nhạy cảm, từ cấm, link hoặc số liên hệ — vui lòng chọn tên khác!',
    };
  }

  return { allowed: true, sanitized: clean };
}

import { scopedWorldKey } from '../services/accountSlots';

const AUTO_MOD_REPORTS_KEY = 'yubao-world2d-auto-mod-reports-v1';
const CHAT_STATE_KEY = 'yubao-world2d-chat-state-v1';
const CHAT_MUTE_24H_MS = 24 * 60 * 60 * 1000;
const GLOBAL_CHANNEL_COOLDOWN_MS = 10_000; // Kênh Tổng: 1 tin / 10 giây (Phần A mục 4)

interface PersistedChatState {
  mutedUntil: number;
  severeSafetyViolations: number;
  severeBlockedSamples: string[];
}

function loadPersistedChatState(): PersistedChatState {
  try {
    const raw = localStorage.getItem(scopedWorldKey(CHAT_STATE_KEY));
    if (!raw) return { mutedUntil: 0, severeSafetyViolations: 0, severeBlockedSamples: [] };
    const parsed = JSON.parse(raw) as Partial<PersistedChatState>;
    return {
      mutedUntil: Math.max(0, Number(parsed.mutedUntil) || 0),
      severeSafetyViolations: Math.max(0, Math.floor(Number(parsed.severeSafetyViolations) || 0)),
      severeBlockedSamples: Array.isArray(parsed.severeBlockedSamples)
        ? parsed.severeBlockedSamples.filter((s) => typeof s === 'string').slice(-5)
        : [],
    };
  } catch {
    return { mutedUntil: 0, severeSafetyViolations: 0, severeBlockedSamples: [] };
  }
}

function savePersistedChatState(st: PersistedChatState): void {
  try {
    localStorage.setItem(scopedWorldKey(CHAT_STATE_KEY), JSON.stringify(st));
  } catch {
    // ignore storage errors
  }
}

export function loadAutoModReports(): AutoModerationReport[] {
  try {
    const raw = localStorage.getItem(AUTO_MOD_REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AutoModerationReport[]) : [];
  } catch {
    return [];
  }
}

export function saveAutoModReport(report: AutoModerationReport): void {
  try {
    const cur = loadAutoModReports();
    cur.unshift(report);
    localStorage.setItem(AUTO_MOD_REPORTS_KEY, JSON.stringify(cur.slice(0, 50)));
  } catch {
    // ignore storage errors
  }
}

/**
 * Bộ chống Spam & Tự khóa chat (Auto-Mute) cho 4 kênh (Gần · Khu · Bạn · Tổng) + Chat riêng 1–1.
 * - Kênh Tổng: giới hạn cứng 1 tin / 10 giây chống spam (Phần A mục 4).
 * - Vi phạm xin thông tin cá nhân / gạ gẫm (`pii_contact` / `grooming_lure`):
 *   cảnh báo lần 1–2 → lần 3 tự khóa chat 24 giờ + tự tạo báo cáo gửi quản trị (Phần A mục 10).
 */
export class ChatRateLimiter {
  private lastSentAt = 0;
  private lastGlobalSentAt = 0;
  private lastMsg = '';
  private repeatCount = 0;
  private violations = 0;
  private severeSafetyViolations = 0;
  private severeBlockedSamples: string[] = [];
  private mutedUntil = 0;
  private persistMute: boolean;

  constructor(opts?: { persistMute?: boolean }) {
    this.persistMute = opts?.persistMute ?? false;
    if (this.persistMute) {
      const saved = loadPersistedChatState();
      this.mutedUntil = saved.mutedUntil;
      this.severeSafetyViolations = saved.severeSafetyViolations;
      this.severeBlockedSamples = saved.severeBlockedSamples;
    }
  }

  /** Đồng bộ trạng thái án khóa chat / số lần vi phạm từ server KV (Làn 3.2). */
  public syncServerChatState(serverMutedUntil: number, serverSevereViolations: number): void {
    this.mutedUntil = Math.max(this.mutedUntil, Math.max(0, Number(serverMutedUntil) || 0));
    this.severeSafetyViolations = Math.max(
      this.severeSafetyViolations,
      Math.max(0, Math.floor(Number(serverSevereViolations) || 0)),
    );
    if (this.persistMute) {
      savePersistedChatState({
        mutedUntil: this.mutedUntil,
        severeSafetyViolations: this.severeSafetyViolations,
        severeBlockedSamples: this.severeBlockedSamples,
      });
    }
  }

  public getGlobalCooldownRemainingMs(nowMs = Date.now()): number {
    if (this.lastGlobalSentAt <= 0) return 0;
    return Math.max(0, GLOBAL_CHANNEL_COOLDOWN_MS - (nowMs - this.lastGlobalSentAt));
  }

  public getMutedRemainingMs(nowMs = Date.now()): number {
    return Math.max(0, this.mutedUntil - nowMs);
  }

  public checkAndRecord(
    rawInput: string,
    nowMs = Date.now(),
    channel: ChatChannelId = 'zone',
  ): ModerationResult {
    if (nowMs < this.mutedUntil) {
      const remainMs = this.mutedUntil - nowMs;
      const remainText =
        remainMs >= 3600_000
          ? `${Math.ceil(remainMs / 3600_000)} giờ`
          : `${Math.ceil(remainMs / 1000)} giây`;
      return {
        allowed: false,
        sanitized: '',
        reason: 'muted',
        messageVi: `🔇 Bạn đang bị khóa chat thêm ${remainText} do vi phạm quy tắc an toàn cộng đồng.`,
      };
    }

    if (channel === 'global' && this.lastGlobalSentAt > 0 && nowMs - this.lastGlobalSentAt < GLOBAL_CHANNEL_COOLDOWN_MS) {
      const sec = Math.ceil((GLOBAL_CHANNEL_COOLDOWN_MS - (nowMs - this.lastGlobalSentAt)) / 1000);
      return {
        allowed: false,
        sanitized: '',
        reason: 'spam_rate',
        messageVi: `⏱️ Kênh Tổng giới hạn 1 tin / 10 giây — vui lòng chờ ${sec} giây nhé!`,
      };
    }

    if (this.lastSentAt > 0 && nowMs - this.lastSentAt < 1800) {
      return {
        allowed: false,
        sanitized: '',
        reason: 'spam_rate',
        messageVi: '⏱️ Bạn nhắn hơi nhanh rồi, chờ 2 giây nhé!',
      };
    }

    const mod = moderateCommunityChat(rawInput);
    if (!mod.allowed) {
      if (mod.reason === 'pii_contact' || mod.reason === 'grooming_lure') {
        this.severeSafetyViolations++;
        this.severeBlockedSamples.push(String(rawInput ?? '').trim().slice(0, 140));
        if (this.severeSafetyViolations >= 3) {
          this.mutedUntil = nowMs + CHAT_MUTE_24H_MS;
          const autoReport: AutoModerationReport = {
            id: `AUTO-RPT-${nowMs.toString(36).toUpperCase()}`,
            createdAt: nowMs,
            channel,
            reason: mod.reason,
            blockedMessages: this.severeBlockedSamples.slice(-5),
            muteDurationMs: CHAT_MUTE_24H_MS,
          };
          saveAutoModReport(autoReport);
          this.severeSafetyViolations = 0;
          this.severeBlockedSamples = [];
          if (this.persistMute) {
            savePersistedChatState({
              mutedUntil: this.mutedUntil,
              severeSafetyViolations: 0,
              severeBlockedSamples: [],
            });
          }
          return {
            allowed: false,
            sanitized: '',
            reason: 'muted',
            warningCount: 3,
            autoReport,
            messageVi:
              '🔇 Vi phạm quy định bảo vệ an toàn (xin thông tin cá nhân / gạ gẫm) lần 3 — tự động khóa chat 24 giờ và gửi báo cáo tới quản trị viên!',
          };
        }
        if (this.persistMute) {
          savePersistedChatState({
            mutedUntil: this.mutedUntil,
            severeSafetyViolations: this.severeSafetyViolations,
            severeBlockedSamples: this.severeBlockedSamples.slice(-5),
          });
        }
        return {
          ...mod,
          warningCount: this.severeSafetyViolations,
          messageVi: `⚠️ Cảnh báo lần ${this.severeSafetyViolations}/3 (lần 3 sẽ khóa chat 24 giờ): ${mod.messageVi?.replace(/^🛡️\s*/, '') ?? 'Không xin thông tin cá nhân hay gạ gẫm!'}`,
        };
      }

      if (mod.reason !== 'empty' && mod.reason !== 'too_long') {
        this.violations++;
        if (this.violations >= 3) {
          this.mutedUntil = nowMs + 60_000;
          this.violations = 0;
          return {
            allowed: false,
            sanitized: '',
            reason: 'muted',
            messageVi: '🔇 Vi phạm kiểm duyệt 3 lần liên tiếp — tạm khóa chat 60 giây!',
          };
        }
      }
      return mod;
    }

    const normalizedKey = mod.sanitized.toLowerCase();
    if (normalizedKey === this.lastMsg) {
      this.repeatCount++;
      if (this.repeatCount >= 2) {
        return {
          allowed: false,
          sanitized: '',
          reason: 'spam_repeat',
          messageVi: '🛡️ Đừng gửi lặp lại cùng một câu liên tiếp nhé!',
        };
      }
    } else {
      this.lastMsg = normalizedKey;
      this.repeatCount = 0;
    }

    this.lastSentAt = nowMs;
    if (channel === 'global') this.lastGlobalSentAt = nowMs;
    return mod;
  }
}
