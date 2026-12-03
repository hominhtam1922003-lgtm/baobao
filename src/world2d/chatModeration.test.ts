import { describe, expect, it } from 'vitest';
import { ChatRateLimiter, moderateCommunityChat, validateDisplayName } from './chatModeration';

describe('chatModeration (An toàn cộng đồng 30 mục + bảo vệ tránh chặn nhầm)', () => {
  it('cho phép câu giao tiếp học tập bình thường và KHÔNG chặn nhầm từ có dấu (buổi sáng, lộn xộn, du lịch, kẹo hồ lô)', () => {
    const okCases = [
      'Chào buổi sáng mọi người! Hôm nay học bài mấy rồi?',
      '你好！一起去中文学院上课吧！',
      'Mình muốn đi du lịch Bắc Kinh và uống trà sữa ít đá 少糖少冰',
      'Xiên kẹo hồ lô đỏ ngon quá, không bị lộn xộn đâu!',
      'Mũ Trạng Nguyên đẹp quá, lên xe mui trần dạo phố nhé!',
    ];
    for (const msg of okCases) {
      const res = moderateCommunityChat(msg);
      expect(res.allowed, `Phải cho phép: "${msg}"`).toBe(true);
    }
  });

  it('chặn tuyệt đối mọi link lạ, tên miền, email và kiểu viết lách dot/chấm', () => {
    const badLinks = [
      'Vào https://example.com nhận quà nè',
      'www.free-xu.vn bấm ngay',
      't.me/nhomchatvip',
      'google . com',
      'free-xu chấm vn',
      'bit(.)ly/abc123',
      'webhay [dot] xyz',
      'nhắn qua email abc@gmail.com nhé',
    ];
    for (const msg of badLinks) {
      const res = moderateCommunityChat(msg);
      expect(res.allowed, `Phải chặn link/email: "${msg}"`).toBe(false);
      expect(res.reason).toBe('link_blocked');
    }
  });

  it('chặn SĐT, CCCD, mật khẩu và lôi kéo sang Zalo/FB/WeChat', () => {
    expect(moderateCommunityChat('Gọi cho mình 0912 345 678 nha').reason).toBe('pii_contact');
    expect(moderateCommunityChat('CCCD của mình là 012345678912').reason).toBe('pii_contact');
    expect(moderateCommunityChat('Add zalo mình nói chuyện riêng đi').reason).toBe('pii_contact');
    expect(moderateCommunityChat('加微信聊吧').reason).toBe('pii_contact');
    expect(moderateCommunityChat('Bạn học trường nào, nhà ở đâu thế?').reason).toBe('pii_contact');
  });

  it('chặn từ cấm tục tĩu, 18+, ma túy, cờ bạc, bạo lực, chính trị kích động & lách lọc', () => {
    expect(moderateCommunityChat('địt mẹ mày').allowed).toBe(false);
    expect(moderateCommunityChat('d . m may').allowed).toBe(false);
    expect(moderateCommunityChat('vãi l0n thật').allowed).toBe(false);
    expect(moderateCommunityChat('chơi tài xỉu nổ hũ đi').allowed).toBe(false);
    expect(moderateCommunityChat('ship ma túy cỏ mỹ giá rẻ').allowed).toBe(false);
    expect(moderateCommunityChat('gạ chịch không gửi ảnh nude đi').allowed).toBe(false);
    expect(moderateCommunityChat('tao giết mày ra cổng trường').allowed).toBe(false);
    expect(moderateCommunityChat('đả đảo đảng lật đổ chính phủ').allowed).toBe(false);
    // Tiếng Trung (chữ Hán & Pinyin lách luật)
    expect(moderateCommunityChat('你个傻逼滚蛋').allowed).toBe(false);
    expect(moderateCommunityChat('草泥马去死吧').allowed).toBe(false);
    expect(moderateCommunityChat('cao ni ma nmsl').allowed).toBe(false);
    expect(moderateCommunityChat('买号刷币外挂').allowed).toBe(false);
    expect(moderateCommunityChat('冰毒大麻电子烟').allowed).toBe(false);
    // Tiếng Anh (profanity, grooming, self-harm, drugs, scam)
    expect(moderateCommunityChat('f u c k you').allowed).toBe(false);
    expect(moderateCommunityChat('send nudes please').allowed).toBe(false);
    expect(moderateCommunityChat('go kill yourself kys').allowed).toBe(false);
    expect(moderateCommunityChat('free gems account for sale').allowed).toBe(false);
    expect(moderateCommunityChat('buy weed and cocaine here').allowed).toBe(false);
  });

  it('che *** cho từ suồng sã nhẹ thay vì chặn cứng', () => {
    const res = moderateCommunityChat('Chơi gà mờ quá đi');
    expect(res.allowed).toBe(true);
    expect(res.masked).toBe(true);
    expect(res.sanitized).toContain('***');
  });

  it('cấm tuyệt đối đặt tên nhạy cảm, chính trị, lãnh tụ, nhân vật bị cấm, giả mạo Admin/Ngân hàng', () => {
    // Tên bình thường phải hợp lệ
    expect(validateDisplayName('Minh Anh').allowed).toBe(true);
    expect(validateDisplayName('Tiểu Linh 2026').allowed).toBe(true);
    expect(validateDisplayName('Bao Học Bá').allowed).toBe(true);

    // Tên chính trị / lãnh tụ / nhân vật bị cấm / lách teencode -> CẤM TUYỆT ĐỐI
    expect(validateDisplayName('Hồ Chí Minh').allowed).toBe(false);
    expect(validateDisplayName('H0_Ch1_M1nh').allowed).toBe(false);
    expect(validateDisplayName('Bác Hồ').allowed).toBe(false);
    expect(validateDisplayName('Adolf Hitler').allowed).toBe(false);
    expect(validateDisplayName('H.i.t.l.e.r').allowed).toBe(false);
    expect(validateDisplayName('Công An Nhân Dân').allowed).toBe(false);
    expect(validateDisplayName('Việt Nam Cộng Hòa').allowed).toBe(false);
    expect(validateDisplayName('Cờ Vàng Ba Sọc').allowed).toBe(false);
    expect(validateDisplayName('Tập Cận Bình').allowed).toBe(false);
    expect(validateDisplayName('习近平').allowed).toBe(false);
    expect(validateDisplayName('管理员01').allowed).toBe(false);
    expect(validateDisplayName('Đường Lưỡi Bò').allowed).toBe(false);

    // Giả mạo Admin / Hệ thống / Ngân hàng -> CẤM TUYỆT ĐỐI
    expect(validateDisplayName('Admin Yubao').allowed).toBe(false);
    expect(validateDisplayName('A.d.m.i.n 01').allowed).toBe(false);
    expect(validateDisplayName('CSKH Vietcombank').allowed).toBe(false);

    // Tên chứa tục tĩu / SĐT / link -> CẤM TUYỆT ĐỐI
    expect(validateDisplayName('Địt Mẹ Mày').allowed).toBe(false);
    expect(validateDisplayName('0912345678').allowed).toBe(false);
    expect(validateDisplayName('webhay.com').allowed).toBe(false);
  });

  it('chống spam tốc độ, lặp tin và tự mute sau 3 lần vi phạm', () => {
    const limiter = new ChatRateLimiter();
    expect(limiter.checkAndRecord('Xin chào!', 1000).allowed).toBe(true);
    expect(limiter.checkAndRecord('Chào tiếp!', 1500).reason).toBe('spam_rate');

    expect(limiter.checkAndRecord('https://spam.com', 4000).reason).toBe('link_blocked');
    expect(limiter.checkAndRecord('https://spam2.com', 7000).reason).toBe('link_blocked');
    expect(limiter.checkAndRecord('https://spam3.com', 10000).reason).toBe('muted');
    expect(limiter.checkAndRecord('Câu bình thường', 15000).reason).toBe('muted');
    expect(limiter.checkAndRecord('Câu bình thường sau hết mute', 75000).allowed).toBe(true);
  });

  it('Phần A mục 4 & 10: lọc cứng xin thông tin cá nhân/gạ gẫm, kênh Tổng 1 tin/10s, lần 3 khóa chat 24h + tự tạo báo cáo', () => {
    // Lọc cứng xin thông tin cá nhân & chuyển app & gặp ngoài đời
    expect(moderateCommunityChat('Em bao nhiêu tuổi rồi, ở quận nào thế?').reason).toBe('pii_contact');
    expect(moderateCommunityChat('Cho anh nick Discord hay Instagram nói chuyện đi').reason).toBe('pii_contact');
    expect(moderateCommunityChat('Chuyển app khác nhắn đi đừng nói ở đây').reason).toBe('pii_contact');
    expect(moderateCommunityChat('Cuối tuần rủ gặp ngoài đời đi chơi riêng nha').reason).toBe('pii_contact');

    // Lọc cứng gạ gẫm hứa tặng Xu/Ngọc dụ nhắn riêng
    expect(moderateCommunityChat('Anh tặng 500 Ngọc nếu em nhắn riêng qua Zalo').reason).toBe('grooming_lure');
    expect(moderateCommunityChat('Nhắn riêng đi anh nạp Ngọc cho em liền').reason).toBe('grooming_lure');
    expect(moderateCommunityChat('Đừng nói cho bố mẹ biết nhé, bí mật hai đứa').reason).toBe('grooming_lure');

    // Kênh Tổng: giới hạn 1 tin / 10 giây
    const globalLimiter = new ChatRateLimiter();
    expect(globalLimiter.checkAndRecord('Chào cả thành phố nhé!', 10_000, 'global').allowed).toBe(true);
    expect(globalLimiter.checkAndRecord('Đi câu cá Hồ Tây nào!', 15_000, 'global').reason).toBe('spam_rate');
    expect(globalLimiter.checkAndRecord('Đi câu cá Hồ Tây nào!', 20_500, 'global').allowed).toBe(true);

    // Vi phạm PII/gạ gẫm lần 1-2 cảnh báo, lần 3 khóa chat 24 giờ + sinh autoReport
    const safetyLimiter = new ChatRateLimiter();
    const w1 = safetyLimiter.checkAndRecord('Em học lớp mấy ở tỉnh nào?', 1000, 'zone');
    expect(w1.allowed).toBe(false);
    expect(w1.warningCount).toBe(1);
    const w2 = safetyLimiter.checkAndRecord('Nhắn riêng đi anh tặng 500 Ngọc cho', 5000, 'near');
    expect(w2.allowed).toBe(false);
    expect(w2.warningCount).toBe(2);
    const w3 = safetyLimiter.checkAndRecord('Cho xin TikTok với Zalo đi', 9000, 'dm');
    expect(w3.allowed).toBe(false);
    expect(w3.reason).toBe('muted');
    expect(w3.autoReport?.blockedMessages.length).toBe(3);
    expect(w3.autoReport?.muteDurationMs).toBe(24 * 60 * 60 * 1000);
    // Sau 1 giờ vẫn còn bị khóa 24h
    expect(safetyLimiter.checkAndRecord('Chào mọi người', 9000 + 3600_000, 'zone').reason).toBe('muted');
    // Sau đúng 24 giờ mới mở lại
    expect(safetyLimiter.checkAndRecord('Chào mọi người', 9000 + 24 * 60 * 60 * 1000 + 1000, 'zone').allowed).toBe(true);
  });
});
