import { escapeHtml } from '../utils/html';

export type LegalDocKind = 'privacy' | 'terms' | 'refund';

const DOCS: Record<LegalDocKind, { title: string; updated: string; sections: { heading: string; body: string }[] }> = {
  privacy: {
    title: 'Chính sách bảo mật (Yubao)',
    updated: 'Cập nhật: 2026',
    sections: [
      {
        heading: '1. Dữ liệu chúng tôi thu thập',
        body: 'Khi bạn đăng nhập bằng Google hoặc Email, Yubao chỉ lưu địa chỉ email, tên hiển thị tự chọn, tiến độ học tập (XP, thẻ ôn tập SRS, chuỗi ngày học, tủ đồ Bao) và mã đơn hàng/biên lai khi bạn phát sinh giao dịch. Âm thanh luyện phát âm được xử lý trực tiếp trên trình duyệt của bạn, không tải lên máy chủ lưu trữ.',
      },
      {
        heading: '2. Mục đích sử dụng & bảo vệ',
        body: 'Dữ liệu chỉ dùng để đồng bộ tiến độ giữa các thiết bị, hiển thị hồ sơ công khai tối thiểu cho tính năng Bạn bè (chỉ gồm tên, cấp, XP, chuỗi ngày, trang phục Bao — tuyệt đối không lộ email) và xác thực biên lai mua gói. Yubao không bán dữ liệu cá nhân cho bên thứ ba.',
      },
      {
        heading: '3. Quyền xóa dữ liệu vĩnh viễn',
        body: 'Bạn có toàn quyền xuất bản sao lưu JSON hoặc bấm "Xóa tài khoản vĩnh viễn" bất kỳ lúc nào ngay trong Hồ sơ → Cài đặt. Khi xóa, toàn bộ tiến độ đồng bộ trên hệ thống đám mây và tài khoản đăng nhập sẽ được gỡ bỏ.',
      },
    ],
  },
  terms: {
    title: 'Điều khoản sử dụng (Yubao)',
    updated: 'Cập nhật: 2026',
    sections: [
      {
        heading: '1. Cam kết học tập không chặn tường trả phí',
        body: 'Yubao cam kết giữ lộ trình học cốt lõi (nghe, nói, đọc, viết, ôn tập SRS) miễn phí, không áp dụng cơ chế Tim/Năng lượng phạt người học. Các gói trả phí (Sổ Mùa / Pass Tháng, Ngọc Tre) dùng để mở trang phục sưu tầm 3D, hiệu ứng trang trí Bao và ủng hộ duy trì máy chủ.',
      },
      {
        heading: '2. Tài khoản & hành vi công bằng',
        body: 'Mỗi người học chịu trách nhiệm bảo mật tài khoản của mình. Nghiêm cấm hành vi lợi dụng lỗi hệ thống, giả mạo yêu cầu máy chủ hoặc tự động hóa spam OTP/quà tặng. Tài khoản vi phạm có thể bị thu hồi vật phẩm gian lận.',
      },
      {
        heading: '3. Thay đổi nội dung',
        body: 'Yubao có thể cập nhật giáo trình, mẫu vật phẩm 3D và cấu trúc phần thưởng Sổ Mùa theo từng tháng nhằm nâng cao trải nghiệm học tập, nhưng luôn bảo lưu đầy đủ các vật phẩm và số dư Ngọc Tre mà bạn đã sở hữu hợp lệ.',
      },
    ],
  },
  refund: {
    title: 'Chính sách thanh toán & hoàn tiền',
    updated: 'Cập nhật: 2026',
    sections: [
      {
        heading: '1. Thanh toán an toàn qua VietQR',
        body: 'Mọi giao dịch trên web sử dụng mã VietQR kèm mã giao dịch duy nhất. Hệ thống tự động cộng Ngọc Tre hoặc kích hoạt Sổ Mùa ngay sau khi nhận được xác nhận chuyển khoản thành công từ ngân hàng (thường sau 3–10 giây).',
      },
      {
        heading: '2. Xử lý sự cố & hoàn tiền',
        body: 'Vật phẩm số và gói Sổ Mùa đã kích hoạt thành công không hỗ trợ hoàn tiền sau khi đã sử dụng. Tuy nhiên, nếu bạn đã chuyển khoản đúng nội dung nhưng quá 15 phút chưa nhận được gói hoặc bị trừ tiền nhầm 2 lần, hãy gửi email kèm mã đơn hàng về nihao@yubao.online để được cộng bù hoặc hoàn tiền 100% trong vòng 24 giờ làm việc.',
      },
    ],
  },
};

export function openLegalModal(initial: LegalDocKind = 'privacy'): void {
  document.querySelector('.legal-modal-backdrop')?.remove();

  let active: LegalDocKind = initial;
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop legal-modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  const close = () => {
    window.removeEventListener('keydown', onKey);
    backdrop.remove();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };

  const render = () => {
    const doc = DOCS[active];
    backdrop.innerHTML = `
      <div class="clay-card modal-card legal-modal-card" style="max-width:620px;width:92vw;max-height:86vh;display:flex;flex-direction:column;padding:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
          <div>
            <h2 style="margin:0;font-size:19px;font-weight:800;">${escapeHtml(doc.title)}</h2>
            <div style="font-size:12px;color:var(--ink-muted);margin-top:2px;">${escapeHtml(doc.updated)} · Liên hệ: nihao@yubao.online</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-close-legal aria-label="Đóng">✕</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
          <button type="button" data-legal-tab="privacy" class="btn btn-sm ${active === 'privacy' ? 'btn-comm' : 'btn-soft'}">🔒 Bảo mật</button>
          <button type="button" data-legal-tab="terms" class="btn btn-sm ${active === 'terms' ? 'btn-comm' : 'btn-soft'}">📜 Điều khoản</button>
          <button type="button" data-legal-tab="refund" class="btn btn-sm ${active === 'refund' ? 'btn-comm' : 'btn-soft'}">💳 Thanh toán & Hoàn tiền</button>
        </div>
        <div style="overflow-y:auto;padding-right:4px;display:flex;flex-direction:column;gap:12px;">
          ${doc.sections
            .map(
              (s) => `
            <div style="padding:12px 14px;border-radius:14px;background:var(--bg);border:1.5px solid var(--border);">
              <div style="font-weight:800;font-size:14px;margin-bottom:4px;">${escapeHtml(s.heading)}</div>
              <p style="margin:0;font-size:13.5px;line-height:1.6;color:var(--ink-muted);">${escapeHtml(s.body)}</p>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;

    backdrop.querySelector('[data-close-legal]')?.addEventListener('click', close);
    backdrop.querySelectorAll<HTMLElement>('[data-legal-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        active = btn.dataset.legalTab as LegalDocKind;
        render();
      });
    });
  };

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  window.addEventListener('keydown', onKey);
  render();
  document.body.appendChild(backdrop);
}
