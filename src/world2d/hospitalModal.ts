/**
 * Bệnh Viện Ngọc Bảo (`hospitalModal.ts` — Task B3, PA3 Kết Hợp 3 Quầy):
 * 1. Phòng Khám Hội Thoại Y Tế Tiếng Trung (头痛, 发烧, 咳嗽, 肚子痛, 吃药...)
 * 2. Phòng "Bắt Mạch Từ Yếu FSRS" (lấy từ hay sai nhất của người học ra chữa nhanh)
 * 3. Quầy Thú Y Chăm Sóc Pet Bao (khám & hồi phục +30 EXP Pet)
 */

import { escapeHtml } from '../utils/html';
import { shuffledOrder } from '../utils/shuffle';
import {
  consumeDailyActivityQuota,
  getDailyActivityRemaining,
} from '../services/dailyRewardQuota';

interface MedicalQuizItem {
  zh: string;
  py: string;
  questionVi: string;
  answer: string;
  choices: string[];
}

const MEDICAL_QUIZ: MedicalQuizItem[] = [
  {
    zh: '我头痛，有点发烧。',
    py: 'Wǒ tóu tòng, yǒu diǎn fā shāo.',
    questionVi: 'Bệnh nhân nói câu này nghĩa là gì?',
    answer: 'Tôi bị đau đầu, hơi bị sốt.',
    choices: ['Tôi bị đau đầu, hơi bị sốt.', 'Tôi muốn mua trà sữa ít đá.', 'Tôi bị đau chân không đi được.'],
  },
  {
    zh: '请张开嘴，说“啊”。',
    py: 'Qǐng zhāng kāi zuǐ, shuō "ā".',
    questionVi: 'Bác sĩ hướng dẫn bệnh nhân làm gì?',
    answer: 'Vui lòng há miệng ra, nói "A".',
    choices: ['Vui lòng há miệng ra, nói "A".', 'Vui lòng đo chiều cao giúp tôi.', 'Vui lòng ngồi chờ ngoài sảnh.'],
  },
  {
    zh: '每天吃三次药，多喝热水。',
    py: 'Měi tiān chī sān cì yào, duō hē rè shuǐ.',
    questionVi: 'Đơn thuốc bác sĩ dặn điều gì?',
    answer: 'Mỗi ngày uống thuốc 3 lần, uống nhiều nước ấm.',
    choices: ['Mỗi ngày uống thuốc 3 lần, uống nhiều nước ấm.', 'Mỗi ngày chạy bộ 3 vòng công viên.', 'Không được ăn cơm trong 3 ngày.'],
  },
  {
    zh: '我肚子痛，还咳嗽。',
    py: 'Wǒ dù zi tòng, hái ké sou.',
    questionVi: 'Triệu chứng của bệnh nhân là gì?',
    answer: 'Tôi bị đau bụng, lại còn bị ho nữa.',
    choices: ['Tôi bị đau bụng, lại còn bị ho nữa.', 'Tôi bị mỏi mắt do đọc sách.', 'Tôi rất khỏe không sao cả.'],
  },
  {
    zh: '休息两天就会好的！',
    py: 'Xiū xi liǎng tiān jiù huì hǎo de!',
    questionVi: 'Câu trấn an của Bác sĩ nghĩa là gì?',
    answer: 'Nghỉ ngơi 2 ngày là sẽ khỏi thôi!',
    choices: ['Nghỉ ngơi 2 ngày là sẽ khỏi thôi!', 'Học thuộc 2 bài mới được về!', 'Đi mua 2 hộp bánh bao nhé!'],
  },
];

export function openHospitalModal(
  openModal: (html: string, wire?: (card: HTMLElement) => void) => void,
  opts: {
    weakWords: { zh: string; py: string; vi: string }[];
    petName: string;
    petLevel: number;
    accountId?: string | null;
    onRewardCoins: (amount: number, reason: string) => void;
    onHealPet: () => void;
    onSay: (msg: { zh: string; py: string; vi: string }) => void;
  },
) {
  let activeTab: 'medical' | 'fsrs_clinic' | 'pet_vet' = 'medical';
  let qIdx = 0;
  let solvedCount = 0;
  let notice = '';

  const render = () => {
    const q = MEDICAL_QUIZ[qIdx % MEDICAL_QUIZ.length];
    const order = shuffledOrder(q, q.choices.length);
    const pillRemain = getDailyActivityRemaining('hospital_pill', opts.accountId);
    const petRemain = getDailyActivityRemaining('hospital_pet', opts.accountId);

    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-size:19px;">Bệnh Viện Ngọc Bảo</h3>
          <div style="font-size:12.5px;color:#6A637B;">Khám hội thoại Y tế · Chữa từ vựng yếu FSRS · Thú Y chăm sóc Pet Bao</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
        <button type="button" class="btn btn-sm ${activeTab === 'medical' ? 'btn-comm' : 'btn-soft'}" data-hosp-tab="medical">🩺 Hội thoại Y tế</button>
        <button type="button" class="btn btn-sm ${activeTab === 'fsrs_clinic' ? 'btn-comm' : 'btn-soft'}" data-hosp-tab="fsrs_clinic">💊 Chữa từ yếu FSRS</button>
        <button type="button" class="btn btn-sm ${activeTab === 'pet_vet' ? 'btn-comm' : 'btn-soft'}" data-hosp-tab="pet_vet">🐾 Thú Y Pet</button>
      </div>
      ${notice ? `<div style="padding:8px 11px;margin-bottom:10px;border-radius:10px;background:#E8FAF4;border:1.5px solid #15B89A;color:#0E7A64;font-size:12.5px;font-weight:800;">${escapeHtml(notice)}</div>` : ''}
      ${
        activeTab === 'medical'
          ? `
        <div style="padding:14px;border-radius:14px;background:#F7FBFA;border:1.5px solid #D5ECE6;margin-bottom:12px;text-align:center;">
          <div style="font-size:11.5px;color:#0E7A64;font-weight:800;margin-bottom:4px;">Ca khám #${qIdx + 1} · Đã chữa khỏi: ${solvedCount}</div>
          <div style="font-size:21px;font-weight:800;color:#2E2438;">${escapeHtml(q.zh)}</div>
          <div style="font-size:13px;font-weight:600;color:#5D5670;font-family:'Segoe UI','Noto Sans',Arial,sans-serif;margin-top:3px;">${escapeHtml(q.py)}</div>
          <div style="font-size:12.5px;color:#6A637B;margin-top:6px;">${escapeHtml(q.questionVi)}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${order
            .map(
              (idx) => `
            <button type="button" class="btn btn-soft" data-med-opt="${escapeHtml(q.choices[idx])}" style="text-align:left;justify-content:flex-start;padding:10px 14px;">
              ${escapeHtml(q.choices[idx])}
            </button>`,
            )
            .join('')}
        </div>
      `
          : activeTab === 'fsrs_clinic'
            ? `
        <div style="padding:12px;border-radius:14px;background:#FFF8EE;border:1.5px solid #F5D59E;">
          <div style="font-weight:800;font-size:14px;margin-bottom:6px;">💊 Toa thuốc ôn nhanh các từ dễ quên nhất của bạn</div>
          ${
            opts.weakWords.length === 0
              ? `<div style="font-size:13px;color:#6A637B;margin-bottom:10px;">Trí nhớ của bạn đang rất khỏe mạnh! Học thêm ở Học Viện để Bác sĩ theo dõi thẻ FSRS nhé.</div>`
              : `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
                  ${opts.weakWords
                    .slice(0, 6)
                    .map(
                      (w) => `
                    <div style="padding:8px 10px;border-radius:10px;background:#FFFFFF;border:1px solid #EAE2D7;">
                      <div style="font-size:17px;font-weight:800;">${escapeHtml(w.zh)}</div>
                      <div style="font-size:12px;color:#5D5670;font-family:'Segoe UI','Noto Sans',Arial,sans-serif;">${escapeHtml(w.py)}</div>
                      <div style="font-size:12px;color:#0E7A64;font-weight:700;">${escapeHtml(w.vi)}</div>
                    </div>`,
                    )
                    .join('')}
                </div>`
          }
          <button type="button" class="btn btn-sm btn-comm" data-hosp-take-pill ${pillRemain <= 0 ? 'disabled' : ''}>${pillRemain <= 0 ? '✓ Đã nhận thưởng ôn toa thuốc hôm nay (quay lại ngày mai nhé!)' : 'Đã đọc thuộc toa thuốc (+20 Xu · 1 lần/ngày)'}</button>
        </div>
      `
            : `
        <div style="padding:14px;border-radius:14px;background:#F3FCF8;border:1.5px solid #C3EBDC;text-align:center;">
          <div style="font-weight:800;font-size:15px;">Phòng Khám Thú Y cho ${escapeHtml(opts.petName)} (Lv.${opts.petLevel})</div>
          <div style="font-size:12.5px;color:#6A637B;margin:6px 0 12px;">Khám tổng quát, chải lông & bổ sung vitamin măng tre giúp Pet lớn nhanh!</div>
          <button type="button" class="btn btn-comm" data-hosp-heal-pet ${petRemain <= 0 ? 'disabled' : ''}>${petRemain <= 0 ? '✓ Đã khám hồi sức cho Pet hôm nay' : 'Khám & Hồi Sức cho Pet (+30 EXP · 1 lần/ngày)'}</button>
        </div>
      `
      }
    `,
      (card) => {
        card.querySelectorAll<HTMLElement>('[data-hosp-tab]').forEach((b) => {
          b.addEventListener('click', () => {
            activeTab = b.dataset.hospTab as typeof activeTab;
            notice = '';
            render();
          });
        });

        card.querySelectorAll<HTMLElement>('[data-med-opt]').forEach((b) => {
          b.addEventListener('click', () => {
            const picked = b.dataset.medOpt ?? '';
            if (picked === q.answer) {
              solvedCount++;
              qIdx++;
              const qQuota = consumeDailyActivityQuota('hospital_quiz', opts.accountId);
              if (qQuota.ok) {
                opts.onRewardCoins(25, 'Khám hội thoại Y tế tại Bệnh Viện');
                notice = `Chẩn đoán chuẩn xác! +25 Xu (${qQuota.count}/${qQuota.max} lượt thưởng hôm nay)!`;
              } else {
                notice = `Chẩn đoán chuẩn xác! (Đã nhận đủ ${qQuota.max}/${qQuota.max} lượt thưởng Xu hôm nay — luyện thêm miễn phí nha!)`;
              }
              opts.onSay({
                zh: '身体健康最重要！多喝热水哦！',
                py: 'Shēn tǐ jiàn kāng zuì zhòng yào! Duō hē rè shuǐ o!',
                vi: 'Sức khỏe là quan trọng nhất! Nhớ uống nhiều nước ấm nha!',
              });
            } else {
              notice = 'Chưa đúng triệu chứng rồi, bạn thử đọc kỹ lại câu nhé!';
            }
            render();
          });
        });

        card.querySelector('[data-hosp-take-pill]')?.addEventListener('click', () => {
          const pQuota = consumeDailyActivityQuota('hospital_pill', opts.accountId);
          if (!pQuota.ok) {
            notice = 'Hôm nay bạn đã nhận thưởng ôn toa thuốc rồi, quay lại ngày mai nhé!';
            render();
            return;
          }
          opts.onRewardCoins(20, 'Ôn toa thuốc từ vựng FSRS');
          notice = 'Tuyệt vời! Bạn đã củng cố trí nhớ và nhận +20 Xu hôm nay!';
          render();
        });

        card.querySelector('[data-hosp-heal-pet]')?.addEventListener('click', () => {
          const hQuota = consumeDailyActivityQuota('hospital_pet', opts.accountId);
          if (!hQuota.ok) {
            notice = `${opts.petName} đã được khám tổng quát hôm nay rồi, hẹn ngày mai nhé!`;
            render();
            return;
          }
          opts.onHealPet();
          notice = `${opts.petName} đã khỏe re và tăng +30 EXP hôm nay!`;
          render();
        });
      },
    );
  };

  render();
}
