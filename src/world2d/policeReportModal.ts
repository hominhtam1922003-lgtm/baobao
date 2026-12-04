/**
 * Đồn Cảnh Sát Ngọc Bảo (`policeReportModal.ts` — Task B2):
 * 1. Báo cáo người chơi vi phạm (lưu mã hồ sơ #YB-RPT-..., nối từ menu NPC/người chơi)
 * 2. Gửi Email báo cáo lỗi trực tiếp tới email hỗ trợ chính thức của Yubao (`nihao@yubao.online`)
 */

import { escapeHtml } from '../utils/html';
import { submitSafetyReport } from '../services/safetyReportApi';

export const YUBAO_SUPPORT_EMAIL = 'nihao@yubao.online';
const REPORTS_KEY = 'yubao-world2d-police-reports-v1';

export interface PoliceTicket {
  id: string;
  kind: 'player_report' | 'bug_report';
  targetOrCategory: string;
  reason: string;
  details: string;
  sceneName: string;
  createdAt: string;
  deliveryStatus?: 'sent' | 'queued';
}

export function loadPoliceTickets(): PoliceTicket[] {
  try {
    const raw = localStorage.getItem(REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PoliceTicket[]).slice(0, 20) : [];
  } catch {
    return [];
  }
}

function savePoliceTicket(ticket: PoliceTicket) {
  const list = [ticket, ...loadPoliceTickets()].slice(0, 20);
  try {
    localStorage.setItem(REPORTS_KEY, JSON.stringify(list));
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
}

export function createPoliceTicket(input: {
  kind: 'player_report' | 'bug_report';
  targetOrCategory: string;
  reason: string;
  details: string;
  sceneName: string;
}): PoliceTicket {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ticket: PoliceTicket = {
    id: `YB-${input.kind === 'player_report' ? 'RPT' : 'BUG'}-${rand}`,
    kind: input.kind,
    targetOrCategory: input.targetOrCategory.trim().slice(0, 80),
    reason: input.reason.trim().slice(0, 80),
    details: input.details.trim().slice(0, 600),
    sceneName: input.sceneName,
    createdAt: new Date().toLocaleString('vi-VN'),
  };
  savePoliceTicket(ticket);
  return ticket;
}

export function buildBugReportMailto(ticket: PoliceTicket, playerName: string): string {
  const subject = `[Yubao World 2D][${ticket.id}] Báo cáo lỗi: ${ticket.targetOrCategory}`;
  const body = [
    `Mã phiếu: ${ticket.id}`,
    `Người gửi: ${playerName}`,
    `Hạng mục: ${ticket.targetOrCategory}`,
    `Khu phố hiện tại: ${ticket.sceneName}`,
    `Thời gian: ${ticket.createdAt}`,
    `Màn hình: ${typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'N/A'}`,
    '',
    'Mô tả lỗi chi tiết:',
    ticket.details || '(Không có mô tả thêm)',
  ].join('\n');
  return `mailto:${YUBAO_SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function openPoliceStationModal(
  openModal: (html: string, wire?: (card: HTMLElement) => void) => void,
  opts: {
    initialTab?: 'player_report' | 'bug_report';
    prefillTarget?: string;
    sceneName: string;
    playerName: string;
    recentChatLines?: string[];
    getIdToken?: () => Promise<string | null>;
    onFeedback?: (msg: { zh: string; py: string; vi: string }) => void;
  },
) {
  let tab: 'player_report' | 'bug_report' = opts.initialTab ?? 'player_report';

  const render = () => {
    const tickets = loadPoliceTickets();
    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-size:19px;">Đồn Cảnh Sát Ngọc Bảo</h3>
          <div style="font-size:12.5px;color:#6A637B;">Bảo vệ môi trường học tập an toàn · Email hỗ trợ: <strong>${YUBAO_SUPPORT_EMAIL}</strong></div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:12px;">
        <button type="button" class="btn btn-sm ${tab === 'player_report' ? 'btn-comm' : 'btn-soft'}" data-pol-tab="player_report">🚨 Báo cáo người chơi</button>
        <button type="button" class="btn btn-sm ${tab === 'bug_report' ? 'btn-comm' : 'btn-soft'}" data-pol-tab="bug_report">🐞 Gửi Email báo cáo lỗi</button>
      </div>
      ${
        tab === 'player_report'
          ? `
        <form data-pol-report-form style="display:flex;flex-direction:column;gap:9px;">
          <label style="font-size:12.5px;font-weight:700;">Tên người chơi hoặc Friend ID
            <input name="target" required maxlength="60" value="${escapeHtml(opts.prefillTarget ?? '')}" placeholder="VD: Tiểu Long hoặc YB-123456" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:10px;border:1.5px solid #DDD3C5;font:inherit;" />
          </label>
          <label style="font-size:12.5px;font-weight:700;">Lý do vi phạm
            <select name="reason" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:10px;border:1.5px solid #DDD3C5;font:inherit;">
              <option value="Ngôn từ không phù hợp / thiếu lịch sự">Ngôn từ không phù hợp / thiếu lịch sự</option>
              <option value="Spam tin nhắn / quảng cáo link lạ">Spam tin nhắn / quảng cáo link lạ</option>
              <option value="Tên hiển thị vi phạm quy tắc cộng đồng">Tên hiển thị vi phạm quy tắc cộng đồng</option>
              <option value="Hành vi gian lận / làm phiền người khác">Hành vi gian lận / làm phiền người khác</option>
            </select>
          </label>
          <label style="font-size:12.5px;font-weight:700;">Mô tả sự việc
            <textarea name="details" rows="3" maxlength="500" required placeholder="Ghi rõ thời điểm hoặc nội dung vi phạm để Cảnh sát Ngọc Bảo xử lý..." style="width:100%;margin-top:4px;padding:8px 10px;border-radius:10px;border:1.5px solid #DDD3C5;font:inherit;resize:vertical;"></textarea>
          </label>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="submit" class="btn btn-sm btn-comm">🛡️ Gửi hồ sơ báo cáo</button>
            <span data-pol-status style="font-size:12px;font-weight:700;color:#0E7A64;"></span>
          </div>
        </form>
      `
          : `
        <form data-pol-bug-form style="display:flex;flex-direction:column;gap:9px;">
          <label style="font-size:12.5px;font-weight:700;">Loại lỗi gặp phải
            <select name="category" style="width:100%;margin-top:4px;padding:8px 10px;border-radius:10px;border:1.5px solid #DDD3C5;font:inherit;">
              <option value="Đồ họa 2D / Nhân vật / Xe cộ">Đồ họa 2D / Nhân vật / Xe cộ</option>
              <option value="Nội dung Tiếng Trung / Pinyin / Âm thanh">Nội dung Tiếng Trung / Pinyin / Âm thanh</option>
              <option value="Cửa hàng / Kho đồ / Xu">Cửa hàng / Kho đồ / Xu</option>
              <option value="Nhiệm vụ NPC / Minigame">Nhiệm vụ NPC / Minigame</option>
              <option value="Góp ý tính năng mới">Góp ý tính năng mới</option>
            </select>
          </label>
          <label style="font-size:12.5px;font-weight:700;">Mô tả lỗi chi tiết (tự đính kèm vị trí: ${escapeHtml(opts.sceneName)})
            <textarea name="details" rows="3" maxlength="500" required placeholder="VD: Khi lái xe ở Phố Mua Sắm bị kẹt ở cửa tiệm..." style="width:100%;margin-top:4px;padding:8px 10px;border-radius:10px;border:1.5px solid #DDD3C5;font:inherit;resize:vertical;"></textarea>
          </label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="submit" class="btn btn-sm btn-comm">📧 Tạo & Mở Email tới ${YUBAO_SUPPORT_EMAIL}</button>
            <button type="button" class="btn btn-sm btn-soft" data-pol-copy-bug>📋 Sao chép nội dung báo cáo</button>
          </div>
          <div data-pol-bug-out style="font-size:12px;font-weight:700;color:#0E7A64;"></div>
        </form>
      `
      }
      ${
        tickets.length > 0
          ? `
        <div style="margin-top:14px;padding-top:10px;border-top:1.5px dashed #E6DDD0;">
          <div style="font-size:12px;font-weight:800;color:#6A637B;margin-bottom:6px;">Hồ sơ đã ghi nhận (${tickets.length}):</div>
          <div style="max-height:110px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">
            ${tickets
              .slice(0, 5)
              .map(
                (tk) => `
              <div style="font-size:11.5px;padding:6px 9px;border-radius:9px;background:#F7F3EC;border:1px solid #E6DDD0;">
                <strong>${escapeHtml(tk.id)}</strong> · ${tk.kind === 'player_report' ? 'Báo cáo' : 'Lỗi'}: ${escapeHtml(tk.targetOrCategory)}
                <span style="color:#6A637B;">(${escapeHtml(tk.createdAt)} · ${tk.deliveryStatus === 'sent' ? 'Đã gửi quản trị' : 'Đã lưu hàng chờ'})</span>
              </div>`,
              )
              .join('')}
          </div>
        </div>
      `
          : ''
      }
    `,
      (card) => {
        card.querySelectorAll<HTMLElement>('[data-pol-tab]').forEach((btn) => {
          btn.addEventListener('click', () => {
            tab = btn.dataset.polTab === 'bug_report' ? 'bug_report' : 'player_report';
            render();
          });
        });

        card.querySelector<HTMLFormElement>('[data-pol-report-form]')?.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget as HTMLFormElement);
          const tk = createPoliceTicket({
            kind: 'player_report',
            targetOrCategory: String(fd.get('target') ?? ''),
            reason: String(fd.get('reason') ?? ''),
            details: String(fd.get('details') ?? ''),
            sceneName: opts.sceneName,
          });
          // F2: gửi thật hồ sơ báo cáo + đoạn chat gần nhất lên Worker quản trị
          void (async () => {
            const token = await opts.getIdToken?.().catch(() => null);
            const res = await submitSafetyReport(
              {
                ticketId: tk.id,
                kind: 'player_report',
                reporterName: opts.playerName,
                targetOrCategory: tk.targetOrCategory,
                reason: tk.reason,
                details: tk.details,
                sceneName: opts.sceneName,
                chatContext: (opts.recentChatLines ?? []).slice(-10),
                createdAtMs: Date.now(),
              },
              token,
            );
            if (res.delivered) {
              const all = loadPoliceTickets().map((item) =>
                item.id === tk.id ? { ...item, deliveryStatus: 'sent' as const } : item,
              );
              try {
                localStorage.setItem(REPORTS_KEY, JSON.stringify(all));
              } catch {
                // ignore
              }
            }
          })();
          opts.onFeedback?.({
            zh: '谢谢你的举报！我们会保护大家的安全！',
            py: 'Xiè xie nǐ de jǔ bào! Wǒ men huì bǎo hù dà jiā de ān quán!',
            vi: `Đã gửi hồ sơ ${tk.id} tới quản trị viên! Cảm ơn bạn đã giữ phố an toàn!`,
          });
          render();
        });

        const bugForm = card.querySelector<HTMLFormElement>('[data-pol-bug-form]');
        bugForm?.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(bugForm);
          const tk = createPoliceTicket({
            kind: 'bug_report',
            targetOrCategory: String(fd.get('category') ?? 'Lỗi chung'),
            reason: 'Báo cáo lỗi người dùng',
            details: String(fd.get('details') ?? ''),
            sceneName: opts.sceneName,
          });
          const mailUrl = buildBugReportMailto(tk, opts.playerName);
          const out = card.querySelector<HTMLElement>('[data-pol-bug-out]');
          if (out) {
            out.innerHTML = `✅ Đã tạo phiếu <strong>${escapeHtml(tk.id)}</strong>! <a href="${mailUrl}" style="color:#1A7FD4;text-decoration:underline;">Bấm vào đây nếu ứng dụng Email chưa tự mở</a>`;
          }
          try {
            window.open(mailUrl, '_blank', 'noopener');
          } catch {
            // Bỏ qua trong môi trường headless
          }
        });

        card.querySelector('[data-pol-copy-bug]')?.addEventListener('click', () => {
          if (!bugForm) return;
          const fd = new FormData(bugForm);
          const text = `[Yubao World 2D Bug] (${opts.sceneName}) ${String(fd.get('category') ?? '')}: ${String(fd.get('details') ?? '')} -> ${YUBAO_SUPPORT_EMAIL}`;
          navigator.clipboard?.writeText(text).catch(() => {});
          const out = card.querySelector<HTMLElement>('[data-pol-bug-out]');
          if (out) out.textContent = `📋 Đã sao chép nội dung báo cáo để gửi tới ${YUBAO_SUPPORT_EMAIL}!`;
        });
      },
    );
  };

  render();
}
