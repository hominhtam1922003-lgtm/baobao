/**
 * Giao diện cụm nút dưới avatar (Phase 4 — Giai đoạn 3):
 * - Điểm danh tháng 30 ngày + mốc thưởng 7/14/21/30 (đồng bộ Worker/KV)
 * - Nhiệm vụ Hằng ngày & Tuần hợp nhất phía server
 * - Sổ Hướng Dẫn Người Mới 5 chương
 */
import { audioService } from '../services/audioPlayer';
import {
  claimMonthlyCheckin,
  claimUnifiedQuestReward,
  fetchMonthlyCheckinState,
  fetchUnifiedQuests,
  MONTHLY_CHECKIN_DAYS,
  recordUnifiedQuestProgress,
  type MonthlyCheckinState,
  type UnifiedQuestItem,
} from '../services/questsAndCheckinApi';
import { escapeHtml } from '../utils/html';

export interface SocialHubCallbacks {
  getIdToken: () => Promise<string | null>;
  accountId: string | null;
  onGrantLocalReward: (xu: number, jadeLocked: number, reason: string) => Promise<void>;
  onToast: (msg: string) => void;
  onNavigateQuestAction?: (category: UnifiedQuestItem['category']) => void;
}

/** Modal Điểm danh tháng 30 ngày (đồng bộ server KV + thưởng Xu & Ngọc Khóa các mốc 7/14/21/30). */
export function openMonthlyCheckinModal(
  openModal: (html: string, wire?: (card: HTMLElement) => void) => void,
  closeModal: () => void,
  cb: SocialHubCallbacks,
): void {
  let state: MonthlyCheckinState | null = null;
  let busy = false;
  let notice = '';

  const render = (card: HTMLElement) => {
    const total = state?.totalDays ?? 0;
    const checkedToday = Boolean(state?.checkedToday);
    const nextDay = Math.min(30, total + 1);

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;">
        <div>
          <h3 style="margin:0;font-size:20px;color:#352832;">Điểm Danh Tháng · ${escapeHtml(state?.ym ?? '')}</h3>
          <div style="font-size:12.5px;color:#6A637B;">Đã điểm danh <strong>${total}/30 ngày</strong> · Mốc Ngày 7 · 14 · 21 · 30 tặng thêm <strong>Ngọc Khóa</strong>!</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>

      ${notice ? `<div style="margin-bottom:10px;padding:8px 12px;border-radius:12px;background:#E3F8F3;border:1.5px solid #15B89A;color:#0E7A64;font-size:12.5px;font-weight:800;">${escapeHtml(notice)}</div>` : ''}

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 13px;border-radius:14px;background:#FFF7EB;border:1.5px solid #F5C443;margin-bottom:12px;">
        <div style="font-size:13px;color:#5C4033;">
          ${
            checkedToday
              ? `<strong>Bạn đã điểm danh hôm nay (${escapeHtml(state?.ymd ?? '')})!</strong> Quay lại vào ngày mai để nhận mốc Ngày ${Math.min(30, total + 1)}.`
              : `Hôm nay là lượt <strong>Ngày ${nextDay}</strong> · Quà nhận ngay: <strong>+${MONTHLY_CHECKIN_DAYS[nextDay - 1]?.xu ?? 25} Xu</strong>${(MONTHLY_CHECKIN_DAYS[nextDay - 1]?.jadeLocked ?? 0) > 0 ? ` + <strong>${MONTHLY_CHECKIN_DAYS[nextDay - 1]?.jadeLocked} Ngọc Khóa</strong>` : ''}`
          }
        </div>
        <button type="button" class="btn btn-sm ${checkedToday ? 'btn-soft' : 'btn-comm'}" data-checkin-claim ${checkedToday || busy ? 'disabled' : ''}>
          ${checkedToday ? 'Đã điểm danh hôm nay' : busy ? 'Đang xử lý...' : `Điểm danh Ngày ${nextDay}`}
        </button>
      </div>

      <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;max-height:300px;overflow-y:auto;">
        ${MONTHLY_CHECKIN_DAYS.map((d) => {
          const claimed = d.day <= total;
          const isCurrent = !checkedToday && d.day === nextDay;
          return `
            <div style="padding:7px 5px;border-radius:11px;text-align:center;border:1.5px solid ${
              isCurrent ? '#EF4444' : d.milestone ? '#F59E0B' : claimed ? '#15B89A' : '#EAE2D7'
            };background:${
              claimed ? '#E3F8F3' : d.milestone ? '#FFF7EB' : '#FFFFFF'
            };opacity:${claimed ? '0.88' : '1'};">
              <div style="font-size:10.5px;font-weight:800;color:${d.milestone ? '#B45309' : '#574E66'};">Ngày ${d.day}</div>
              <div style="font-size:12px;font-weight:800;color:#1F1B2E;margin-top:2px;">+${d.xu} Xu</div>
              ${d.jadeLocked > 0 ? `<div style="font-size:10.5px;font-weight:800;color:#0D826C;">+${d.jadeLocked} Ngọc</div>` : ''}
              <div style="font-size:10px;font-weight:800;margin-top:2px;color:${claimed ? '#0E7A64' : isCurrent ? '#C5314E' : '#94A3B8'};">
                ${claimed ? 'Đã nhận' : isCurrent ? 'Hôm nay' : 'Chưa mở'}
              </div>
            </div>`;
        }).join('')}
      </div>
    `;

    card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
    card.querySelector('[data-checkin-claim]')?.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      render(card);
      const token = await cb.getIdToken();
      const res = await claimMonthlyCheckin(token, cb.accountId);
      busy = false;
      state = res.state;
      if (res.ok) {
        await cb.onGrantLocalReward(res.rewardXu ?? 0, res.rewardJadeLocked ?? 0, `Điểm danh tháng Ngày ${res.dayNumber}`);
        await recordUnifiedQuestProgress('wq_checkin', 1, token, cb.accountId);
        audioService.playSfx('ok');
        notice = `Điểm danh Ngày ${res.dayNumber} thành công! Nhận +${res.rewardXu ?? 0} Xu${(res.rewardJadeLocked ?? 0) > 0 ? ` & +${res.rewardJadeLocked} Ngọc Khóa` : ''}!`;
        cb.onToast(notice);
      } else {
        audioService.playSfx('err');
        notice = res.error ?? 'Không thể điểm danh lúc này.';
      }
      render(card);
    });
  };

  openModal('', (card) => {
    render(card);
    void (async () => {
      const token = await cb.getIdToken();
      state = await fetchMonthlyCheckinState(token, cb.accountId);
      render(card);
    })();
  });
}

/** Modal Nhiệm vụ Hằng ngày & Tuần hợp nhất phía server. */
export function openUnifiedQuestsModal(
  openModal: (html: string, wire?: (card: HTMLElement) => void) => void,
  closeModal: () => void,
  cb: SocialHubCallbacks,
): void {
  let tab: 'daily' | 'weekly' = 'daily';
  let quests: UnifiedQuestItem[] = [];
  let source: 'server' | 'local' = 'local';
  let notice = '';

  const render = (card: HTMLElement) => {
    const filtered = quests.filter((q) => q.period === tab);
    const dailyReady = quests.filter((q) => q.period === 'daily' && q.completed && !q.claimed).length;
    const weeklyReady = quests.filter((q) => q.period === 'weekly' && q.completed && !q.claimed).length;

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;">
        <div>
          <h3 style="margin:0;font-size:20px;color:#352832;">Nhiệm Vụ Hằng Ngày & Hằng Tuần</h3>
          <div style="font-size:12px;color:#6A637B;">Nguồn đồng bộ: <strong>${source === 'server' ? 'Server Worker/KV (chống gian lận)' : 'Khách cục bộ (đăng nhập để đồng bộ server)'}</strong></div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>

      <div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap;">
        <button type="button" class="yw-pill yw-btn ${tab === 'daily' ? 'yw-btn-primary' : ''}" data-qtab="daily">
          Hằng ngày (00:00 VN)${dailyReady > 0 ? ` · ${dailyReady} sẵn sàng` : ''}
        </button>
        <button type="button" class="yw-pill yw-btn ${tab === 'weekly' ? 'yw-btn-primary' : ''}" data-qtab="weekly">
          Hằng tuần (Thứ 2 VN)${weeklyReady > 0 ? ` · ${weeklyReady} sẵn sàng` : ''}
        </button>
      </div>

      ${notice ? `<div style="margin-bottom:10px;padding:8px 12px;border-radius:12px;background:#E3F8F3;border:1.5px solid #15B89A;color:#0E7A64;font-size:12.5px;font-weight:800;">${escapeHtml(notice)}</div>` : ''}

      <div style="display:flex;flex-direction:column;gap:8px;max-height:330px;overflow-y:auto;">
        ${filtered
          .map((q) => {
            const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
            return `
              <div style="padding:11px 13px;border-radius:14px;background:#FFFFFF;border:1.5px solid ${q.completed && !q.claimed ? '#15B89A' : '#EAE2D7'};display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <div style="flex:1;min-width:200px;">
                  <div style="font-size:14px;font-weight:800;color:#1F1B2E;">${escapeHtml(q.titleVi)}</div>
                  <div style="font-size:12px;color:#0D826C;font-weight:700;margin-top:2px;">
                    Thưởng: +${q.rewardXu} Xu${q.rewardJadeLocked > 0 ? ` · +${q.rewardJadeLocked} Ngọc Khóa` : ''} · Tiến độ: ${q.progress}/${q.target}
                  </div>
                  <div style="height:6px;border-radius:99px;background:#EAE2D7;margin-top:6px;overflow:hidden;">
                    <div style="height:100%;width:${pct}%;background:${q.claimed ? '#94A3B8' : '#15B89A'};"></div>
                  </div>
                </div>
                <div style="display:flex;gap:6px;">
                  ${
                    q.claimed
                      ? `<span style="font-size:12px;font-weight:800;color:#64748B;padding:5px 10px;border-radius:999px;background:#F1F5F9;">Đã nhận</span>`
                      : q.completed
                        ? `<button type="button" class="btn btn-sm btn-comm" data-qclaim="${q.id}">Nhận thưởng</button>`
                        : `<button type="button" class="btn btn-sm btn-read" data-qgo="${q.category}">Đi làm ngay</button>`
                  }
                </div>
              </div>`;
          })
          .join('')}
      </div>
    `;

    card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
    card.querySelectorAll<HTMLElement>('[data-qtab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = b.dataset.qtab === 'weekly' ? 'weekly' : 'daily';
        render(card);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-qgo]').forEach((b) => {
      b.addEventListener('click', () => {
        const cat = b.dataset.qgo as UnifiedQuestItem['category'];
        closeModal();
        cb.onNavigateQuestAction?.(cat);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-qclaim]').forEach((b) => {
      b.addEventListener('click', async () => {
        const qid = b.dataset.qclaim;
        if (!qid) return;
        const token = await cb.getIdToken();
        const res = await claimUnifiedQuestReward(qid, token, cb.accountId);
        quests = res.quests;
        if (res.ok) {
          await cb.onGrantLocalReward(res.rewardXu, res.rewardJadeLocked, `Hoàn thành nhiệm vụ ${qid}`);
          audioService.playSfx('ok');
          notice = `Nhận thưởng thành công: +${res.rewardXu} Xu${res.rewardJadeLocked > 0 ? ` & +${res.rewardJadeLocked} Ngọc Khóa` : ''}!`;
          cb.onToast(notice);
        } else {
          audioService.playSfx('err');
          notice = res.error ?? 'Chưa thể nhận thưởng.';
        }
        render(card);
      });
    });
  };

  openModal('', (card) => {
    render(card);
    void (async () => {
      const token = await cb.getIdToken();
      const res = await fetchUnifiedQuests(token, cb.accountId);
      quests = res.quests;
      source = res.source;
      render(card);
    })();
  });
}

/** Sổ Hướng Dẫn Người Mới (5 chương trực quan). */
export function openNewbieGuideModal(
  openModal: (html: string, wire?: (card: HTMLElement) => void) => void,
  closeModal: () => void,
  onQuickJump?: (action: 'study' | 'fishing' | 'housing' | 'race') => void,
): void {
  let chapter = 0;
  const chapters = [
    {
      title: '1. Di chuyển & 10 Khu Phố',
      bullets: [
        'Dùng phím W/A/S/D hoặc mũi tên (hoặc cần gạt tròn 360° trên điện thoại) để đi dạo. Bấm E để vào tòa nhà hoặc tương tác trạm.',
        'Vỉa hè dành cho đi bộ, mặt đường nhựa 2 làn dành cho lái xe (bấm F để lên/xuống xe đã sở hữu, Space để Nhảy hoặc kích Boost).',
        'Bấm vào Minimap sống góc trên phải để mở Bản đồ 3 cấp (Thành phố · Khu hiện tại có mũi tên dẫn đường · Đổi 10 Quận).',
        'Chữ Hán chỉ xuất hiện trong Khu Người Hoa & Khu Học Viện Tiếng Trung; mọi khu phố khác đều thuần tiếng Việt dễ đọc.',
      ],
      cta: null as null | { label: string; action: 'study' | 'fishing' | 'housing' | 'race' },
    },
    {
      title: '2. Học Tiếng Trung & Kiếm Xu',
      bullets: [
        'Bấm biểu tượng Sách góc trên phải hoặc ghé Học Viện Tiếng Trung để học lộ trình 34 ngày & ôn tập FSRS thông minh.',
        'Hoàn thành bài học, Điểm danh tháng 30 ngày và Nhiệm vụ Hằng ngày/Tuần để nhận Xu & Ngọc Khóa miễn phí.',
        'Xu mua được thời trang, xe phổ thông, nhà gỗ/biệt thự vườn, đồ nội thất, cần câu và bắp nước Rạp Phim.',
        'Ngọc nạp dùng cho vật phẩm Huyền Thoại/LIMITED; Ngọc Khóa dùng cho đồ Ngọc thường & các tiện ích trong game.',
      ],
      cta: { label: 'Mở Học Viện 34 Ngày ngay', action: 'study' as const },
    },
    {
      title: '3. Câu Cá 81 Loài & Nhà Riêng',
      bullets: [
        'Ghé Khu Nhà & Hồ Tây để vào 3 khu câu lớn: Ao Sen Hồ Tây (30 loài), Bến Sông Ngọc Bảo (30 loài) và Vịnh Biển Bắc Minh (51 loài · cần cấp 4+).',
        'Sổ Cá thưởng +20 Xu lần đầu mở khóa mỗi loài mới; cá câu được có thể thả vào Bể Cá 2m ngay trong Nhà Riêng!',
        'Mua 10 mẫu nhà mới tại Tiệm Địa Ốc và trang trí 3 lớp bề mặt + đồ nội thất xoay 4 hướng (phím R) tại Tiệm Nội Thất.',
        'Đặt Ổ Pet trong Nhà Riêng để Pet nằm nghỉ, cho ăn & vuốt ve tăng điểm thân thiết mỗi ngày.',
      ],
      cta: { label: 'Tới Ao Sen Hồ Tây câu cá', action: 'fishing' as const },
    },
    {
      title: '4. Gara Xe, Pet & Trường Đua 16.000m',
      bullets: [
        'Ghé Showroom Gara để xem 14 mẫu xe 2D đổi màu sơn, mua xe bằng Xu hoặc Ngọc và mời bạn/NPC ngồi ghế phụ.',
        'Chăm sóc 10 loài Pet (Gấu Trúc, Mèo, Corgi, Thỏ, Vịt, Vẹt, Rùa, Hamster, Cáo, Tiểu Long) với thanh Độ no, Điểm thân thiết & thoại tiếng Việt.',
        'Tham gia Trường Đua 16.000m với 3 chế độ: Đua NPC · Đua Bạn Bè (6 tay đua) · Time Trial. Giữ Shift để Drift tích Turbo và chạy sát đuôi xe trước để Núp Gió tăng tốc!',
      ],
      cta: { label: 'Vào Trường Đua 16.000m', action: 'race' as const },
    },
    {
      title: '5. An Toàn Cộng Đồng & NĐ 147/2024',
      bullets: [
        'Chat 4 kênh (Gần · Khu · Bạn · Tổng) thuần tiếng Việt có bộ lọc cứng chặn xin SĐT, địa chỉ, Zalo/FB và hành vi gạ gẫm (vi phạm 3 lần tự khóa chat 24h & gửi báo cáo).',
        'Bạn có thể bấm vào bất kỳ người chơi nào để Theo dõi, Kết bạn, Chat riêng 1–1, Chặn hoặc Báo cáo tới Đồn Cảnh Sát.',
        'Tuân thủ Nghị định 147/2024/NĐ-CP: người dưới 18 tuổi chơi Yubao World tối đa 60 phút/ngày (Học Viện không giới hạn); khuyến cáo nghỉ ngơi 180 phút luôn hiển thị góc trên.',
      ],
      cta: null,
    },
  ];

  const render = (card: HTMLElement) => {
    const cur = chapters[chapter] ?? chapters[0];
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;">
        <div>
          <h3 style="margin:0;font-size:20px;color:#352832;">Sổ Hướng Dẫn Người Mới · Yubao World 2D</h3>
          <div style="font-size:12.5px;color:#6A637B;">Cẩm nang ngắn gọn giúp bạn làm chủ toàn bộ Thành Phố Ngọc Bảo</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:12px;">
        ${chapters
          .map(
            (c, i) =>
              `<button type="button" class="yw-pill yw-btn ${i === chapter ? 'yw-btn-primary' : ''}" data-guide-ch="${i}" style="font-size:12px;">${escapeHtml(c.title)}</button>`,
          )
          .join('')}
      </div>
      <div style="padding:14px 16px;border-radius:16px;background:#FBF7EE;border:1.5px solid #E6D8C0;">
        <div style="font-size:16px;font-weight:800;color:#352832;margin-bottom:8px;">${escapeHtml(cur.title)}</div>
        <ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:7px;font-size:13.5px;color:#423648;line-height:1.55;">
          ${cur.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
        </ul>
        ${
          cur.cta
            ? `<div style="margin-top:12px;"><button type="button" class="btn btn-sm btn-comm" data-guide-cta="${cur.cta.action}">${escapeHtml(cur.cta.label)}</button></div>`
            : ''
        }
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;">
        <button type="button" class="btn btn-sm btn-soft" data-guide-prev ${chapter === 0 ? 'disabled' : ''}>◀ Chương trước</button>
        <span style="font-size:12px;font-weight:700;color:#6A637B;">Trang ${chapter + 1} / ${chapters.length}</span>
        <button type="button" class="btn btn-sm btn-read" data-guide-next ${chapter === chapters.length - 1 ? 'disabled' : ''}>Chương tiếp ▶</button>
      </div>
    `;

    card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
    card.querySelectorAll<HTMLElement>('[data-guide-ch]').forEach((b) => {
      b.addEventListener('click', () => {
        chapter = Number(b.dataset.guideCh) || 0;
        render(card);
      });
    });
    card.querySelector('[data-guide-prev]')?.addEventListener('click', () => {
      chapter = Math.max(0, chapter - 1);
      render(card);
    });
    card.querySelector('[data-guide-next]')?.addEventListener('click', () => {
      chapter = Math.min(chapters.length - 1, chapter + 1);
      render(card);
    });
    card.querySelector<HTMLElement>('[data-guide-cta]')?.addEventListener('click', (ev) => {
      const act = (ev.currentTarget as HTMLElement).dataset.guideCta as 'study' | 'fishing' | 'housing' | 'race';
      closeModal();
      onQuickJump?.(act);
    });
  };

  openModal('', render);
}
