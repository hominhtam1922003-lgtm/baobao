/**
 * Các giao diện Tài khoản Cloud (Firebase), Bạn bè (Friend ID) và Cài đặt / Sao lưu JSON
 * chạy 100% bên trong Yubao World 2D — thay thế hoàn toàn ProfileScreen web cũ!
 */

import { audioService } from '../services/audioPlayer';
import { worldBgmManager } from '../services/bgmManager';
import { getWorldQualityTier, setWorldQualityTier, type WorldQualityTier } from './worldEngine';
import {
  deleteCurrentAccount,
  getCurrentCloudUser,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  syncNow,
} from '../services/cloudSync';
import { ageTierLabelVi, loadLocalComplianceProfile } from '../services/complianceApi';
import {
  acceptFriendRequest,
  declineFriendRequest,
  findByFriendId,
  formatFriendId,
  listFriends,
  listIncomingRequests,
  listOutgoingRequests,
  publishMyProfile,
  removeFriend,
  sendFriendRequest,
  type FriendEntry,
  type FriendRequest,
  type PublicProfile,
} from '../services/friends';
import { exportBackupJson, importBackupJson } from '../services/progressBackup';
import { ensureSettings, noteFriendCount, saveSettings } from '../services/srsEngine';
import { applySettingsToDocument } from '../utils/settingsDom';
import { escapeHtml } from '../utils/html';
import { openAboutAndLicensesModal, openLegalModal, TERMS_VERSION } from '../components/LegalModal';
import { openAuthGate } from '../components/LoginGate';

export type SocialModalOpener = (html: string, wire?: (card: HTMLElement) => void) => void;

export function openAccountAndFriendsModal(
  openModal: SocialModalOpener,
  onReloadWorld?: () => void,
  onOpenRename?: () => void,
) {
  let tab: 'account' | 'friends' | 'settings' = 'account';
  let statusMsg = '';
  let foundProfile: PublicProfile | null = null;
  let myFriendId = '';
  let friends: FriendEntry[] = [];
  let incoming: FriendRequest[] = [];
  let outgoing: FriendRequest[] = [];
  let friendsLoaded = false;

  const render = async (card: HTMLElement) => {
    const settings = await ensureSettings();
    const user = getCurrentCloudUser();

    if (user && !friendsLoaded && tab === 'friends') {
      try {
        myFriendId = await publishMyProfile(user);
        [friends, incoming, outgoing] = await Promise.all([
          listFriends(user),
          listIncomingRequests(user),
          listOutgoingRequests(user),
        ]);
        await noteFriendCount(friends.length);
        friendsLoaded = true;
      } catch (err) {
        statusMsg = err instanceof Error ? err.message : 'Không tải được danh sách bạn bè.';
      }
    }

    const tabHtml =
      tab === 'account'
        ? user
          ? `
            <div style="padding:14px;border-radius:16px;background:#E3F8F3;border:1.5px solid #15B89A;margin-bottom:12px;">
              <div style="font-weight:800;font-size:15px;color:#0E7A64;">☁️ Đã đăng nhập Cloud</div>
              <div style="font-size:13px;color:#1F1B2E;margin-top:4px;">Email: <strong>${escapeHtml(user.email || user.displayName || user.uid)}</strong></div>
              <div style="font-size:12px;color:#6A637B;margin-top:2px;">Tiến độ 34 ngày, thẻ FSRS, Xu & Bạn bè được đồng bộ tự động.</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-read" data-acc-sync>🔄 Đồng bộ ngay</button>
              <button type="button" class="btn btn-sm btn-soft" data-acc-signout>🚪 Đăng xuất</button>
            </div>
          `
          : `
            <div style="padding:12px 14px;border-radius:16px;background:#FFF7EB;border:1.5px solid #F5C443;margin-bottom:12px;font-size:13px;">
              Bạn đang chơi ở chế độ <strong>Khách cục bộ</strong>. Đăng nhập để đồng bộ tiến độ 34 ngày, kết bạn qua <strong>Friend ID</strong> và giữ Xu trên mọi thiết bị!
            </div>
            <button type="button" class="btn btn-read" data-acc-open-gate style="width:100%;margin-bottom:8px;">🎮 Mở Cổng Đăng Nhập / Đăng Ký (Có OTP)</button>
            <button type="button" class="btn btn-comm" data-acc-google style="width:100%;margin-bottom:12px;">🔐 Đăng nhập nhanh bằng Google</button>
            <form data-acc-email-form style="display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;">
              <div style="font-weight:800;font-size:13px;">Hoặc đăng nhập bằng Email & Mật khẩu:</div>
              <input type="email" data-acc-email required placeholder="Email của bạn..." style="padding:8px 12px;border-radius:10px;border:1.5px solid #EAE2D7;font:inherit;font-size:13.5px;" />
              <input type="password" data-acc-pass required placeholder="Mật khẩu..." style="padding:8px 12px;border-radius:10px;border:1.5px solid #EAE2D7;font:inherit;font-size:13.5px;" />
              <button type="submit" class="btn btn-sm btn-read">Đăng nhập Email</button>
            </form>
          `
        : tab === 'friends'
          ? !user
            ? `
              <div style="padding:16px;border-radius:16px;background:#FFF7EB;border:1.5px solid #F5C443;text-align:center;">
                <div style="font-weight:800;font-size:15px;margin-bottom:6px;">👥 Cần đăng nhập để dùng Friend ID & Bạn bè</div>
                <p style="margin:0 0 12px;font-size:13px;color:#6A637B;">Hệ thống kết bạn 2 chiều bằng mã Friend ID 8 ký tự giúp bảo vệ an toàn tuyệt đối cho người học trẻ.</p>
                <button type="button" class="btn btn-sm btn-comm" data-go-acc-tab>🔐 Chuyển sang Đăng nhập</button>
              </div>
            `
            : `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 14px;border-radius:14px;background:#E3F8F3;border:1.5px solid #15B89A;margin-bottom:10px;">
                <div>
                  <div style="font-size:11.5px;color:#0E7A64;font-weight:800;">Mã Friend ID của bạn (gửi cho bạn bè để kết bạn):</div>
                  <div style="font-size:18px;font-weight:800;letter-spacing:1.5px;color:#1F1B2E;">${escapeHtml(formatFriendId(myFriendId || '--------'))}</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm btn-read" data-copy-fid>📋 Sao chép mã</button>
                  <button type="button" class="btn btn-sm btn-soft" data-refresh-friends>🔄 Làm mới</button>
                </div>
              </div>
              <form data-find-friend-form style="display:flex;gap:6px;margin-bottom:10px;">
                <input type="text" data-fid-input maxlength="12" placeholder="Nhập Friend ID 8 ký tự của bạn bè..." style="flex:1;padding:8px 12px;border-radius:10px;border:1.5px solid #EAE2D7;font:inherit;font-size:13px;text-transform:uppercase;" />
                <button type="submit" class="btn btn-sm btn-comm">🔍 Tìm</button>
              </form>
              ${
                foundProfile
                  ? `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-radius:12px;background:#FFF7EB;border:1.5px solid #F5C443;margin-bottom:10px;">
                      <div><strong>${escapeHtml(foundProfile.name)}</strong> · 🔥${foundProfile.streak} · Lv.${foundProfile.level}</div>
                      <button type="button" class="btn btn-sm btn-read" data-send-freq>+ Kết bạn</button>
                    </div>`
                  : ''
              }
              ${
                incoming.length > 0
                  ? `<div style="margin-bottom:10px;">
                      <div style="font-weight:800;font-size:13px;margin-bottom:4px;color:#0E7A64;">📩 Lời mời kết bạn đến (${incoming.length}):</div>
                      ${incoming
                        .map(
                          (r) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-radius:10px;background:#FFFFFF;border:1.5px solid #15B89A;margin-bottom:6px;">
                            <span><strong>${escapeHtml(r.fromName)}</strong> (${escapeHtml(formatFriendId(r.fromFriendId))})</span>
                            <div style="display:flex;gap:6px;">
                              <button type="button" class="btn btn-sm btn-read" data-acc-req="${r.pairId}">✓ Duyệt</button>
                              <button type="button" class="btn btn-sm btn-soft" data-dec-req="${r.pairId}">✕</button>
                            </div>
                          </div>`,
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              ${
                outgoing.length > 0
                  ? `<div style="margin-bottom:10px;">
                      <div style="font-weight:800;font-size:12.5px;margin-bottom:4px;color:#6A637B;">📤 Lời mời đã gửi (${outgoing.length} · đang chờ đối phương duyệt):</div>
                      ${outgoing
                        .map(
                          (r) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 10px;border-radius:10px;background:#FFFBF3;border:1.5px solid #EAE2D7;margin-bottom:5px;font-size:12.5px;">
                            <span><strong>${escapeHtml(r.toName)}</strong> (${escapeHtml(formatFriendId(r.toFriendId))})</span>
                            <span style="font-size:11px;font-weight:800;color:#D97706;">Đang chờ…</span>
                          </div>`,
                        )
                        .join('')}
                    </div>`
                  : ''
              }
              <div style="font-weight:800;font-size:13px;margin-bottom:6px;">Danh sách Bạn bè (${friends.length}):</div>
              ${
                friends.length === 0
                  ? `<div style="font-size:12.5px;color:#6A637B;padding:10px;border-radius:12px;background:#F3EFE8;">Chưa có bạn bè nào — nhập Friend ID ở trên để kết bạn nhé!</div>`
                  : `<div style="display:flex;flex-direction:column;gap:6px;max-height:170px;overflow-y:auto;">
                      ${friends
                        .map(
                          (f) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:12px;background:#FFFFFF;border:1.5px solid #EAE2D7;">
                            <div><strong>${escapeHtml(f.name)}</strong> <span style="font-size:11.5px;color:#6A637B;">🔥${f.streak} · ${f.xp} XP</span></div>
                            <button type="button" class="btn btn-sm btn-soft" data-rm-friend="${f.uid}" style="font-size:11px;">Xóa</button>
                          </div>`,
                        )
                        .join('')}
                    </div>`
              }
            `
          : `
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${
                onOpenRename
                  ? `<div style="padding:12px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                      <div>
                        <div style="font-weight:800;font-size:13.5px;">Tên nhân vật hiện tại: <span style="color:#C5314E;">${escapeHtml(settings.learnerName || 'Bạn mới')}</span></div>
                        <div style="font-size:11.5px;color:#6A637B;">Đổi tên hiển thị trong Thành Phố Ngọc Bảo (99 Xu)</div>
                      </div>
                      <button type="button" class="btn btn-sm btn-comm" data-settings-rename>Đổi tên</button>
                    </div>`
                  : ''
              }
              <div style="padding:12px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;">
                <div style="font-weight:800;font-size:13.5px;margin-bottom:6px;">🎯 Mục tiêu học mỗi ngày:</div>
                <div style="display:flex;gap:6px;">
                  ${[5, 10, 20]
                    .map(
                      (m) => `<button type="button" class="yw-pill yw-btn ${settings.dailyGoalMinutes === m ? 'yw-btn-primary' : ''}" data-goal-min="${m}">${m} phút/ngày</button>`,
                    )
                    .join('')}
                </div>
              </div>
              <div style="padding:12px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;display:flex;justify-content:space-between;align-items:center;">
                <span style="font-weight:800;font-size:13.5px;">Âm thanh hiệu ứng game &amp; bài học</span>
                <button type="button" class="btn btn-sm ${settings.sfxEnabled ? 'btn-read' : 'btn-soft'}" data-toggle-sfx>${settings.sfxEnabled ? 'Đang BẬT' : 'Đang TẮT'}</button>
              </div>
              <div style="padding:12px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span style="font-weight:800;font-size:13.5px;">Nhạc nền theo khu (BGM — ACE Original)</span>
                  <button type="button" class="btn btn-sm ${worldBgmManager.getSettings().enabled ? 'btn-read' : 'btn-soft'}" data-toggle-bgm>${worldBgmManager.getSettings().enabled ? 'Đang BẬT' : 'Đang TẮT'}</button>
                </div>
                <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#574E66;">
                  <span>Âm lượng nhạc nền:</span>
                  <input type="range" min="0" max="100" value="${Math.round(worldBgmManager.getSettings().volume * 100)}" data-bgm-vol style="flex:1;" />
                </label>
              </div>
              <div style="padding:12px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;">
                <div style="font-weight:800;font-size:13.5px;margin-bottom:6px;">Chất lượng đồ họa (Làn 6 · 3 mức thích ứng):</div>
                <div style="display:flex;gap:6px;">
                  ${(['high', 'medium', 'low'] as const)
                    .map((q) => {
                      const lbl = q === 'high' ? 'Cao (HD)' : q === 'medium' ? 'Vừa' : 'Thấp (Tiết kiệm pin)';
                      return `<button type="button" class="yw-pill yw-btn ${getWorldQualityTier() === q ? 'yw-btn-primary' : ''}" data-world-quality="${q}">${lbl}</button>`;
                    })
                    .join('')}
                </div>
              </div>
              <div style="padding:12px;border-radius:14px;background:#FFF7EB;border:1.5px solid #F5C443;font-size:12.5px;color:#5C4033;">
                <strong>Phân loại độ tuổi (NĐ 147/2024):</strong> ${escapeHtml(
                  (() => {
                    const cp = loadLocalComplianceProfile(user?.uid ?? null);
                    return cp ? ageTierLabelVi(cp.ageTier) : 'Chưa khai báo ngày sinh · Học tập mọi lứa tuổi';
                  })(),
                )}
              </div>
              <div style="padding:12px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
                <span style="font-weight:800;font-size:13.5px;">Điều khoản &amp; Quy định Yubao (Bản ${TERMS_VERSION})</span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm btn-read" data-open-legal-doc>Đọc toàn văn</button>
                  <button type="button" class="btn btn-sm btn-soft" data-open-about-lic>Giới thiệu &amp; Giấy phép</button>
                </div>
              </div>
              ${
                user
                  ? `<div style="padding:12px;border-radius:14px;background:#FEF2F2;border:1.5px solid #FECACA;display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
                      <div>
                        <div style="font-weight:800;font-size:13px;color:#991B1B;">Quyền xóa tài khoản &amp; dữ liệu cá nhân</div>
                        <div style="font-size:11.5px;color:#7F1D1D;">Liên hệ phụ huynh/trẻ em: nihao@yubao.online (xử lý tối đa 30 ngày).</div>
                      </div>
                      <button type="button" class="btn btn-sm btn-comm" data-delete-account>Xóa tài khoản</button>
                    </div>`
                  : ''
              }
              <div style="padding:12px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;">
                <span style="font-weight:800;font-size:13.5px;">💾 Sao lưu dữ liệu JSON:</span>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-sm btn-vocab" data-exp-json>⬇️ Xuất JSON</button>
                  <label class="btn btn-sm btn-soft" style="cursor:pointer;">⬆️ Nhập JSON<input type="file" accept=".json" data-imp-json style="display:none;" /></label>
                </div>
              </div>
            </div>
          `;

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="margin:0;font-size:20px;">☁️ Tài Khoản · Bạn Bè · Cài Đặt</h3>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px;">
        <button type="button" class="yw-pill yw-btn ${tab === 'account' ? 'yw-btn-primary' : ''}" data-stab="account">☁️ Tài khoản Cloud</button>
        <button type="button" class="yw-pill yw-btn ${tab === 'friends' ? 'yw-btn-primary' : ''}" data-stab="friends">👥 Bạn bè (Friend ID)</button>
        <button type="button" class="yw-pill yw-btn ${tab === 'settings' ? 'yw-btn-primary' : ''}" data-stab="settings">⚙️ Cài đặt & Sao lưu</button>
      </div>
      ${statusMsg ? `<div style="margin-bottom:10px;padding:8px 12px;border-radius:12px;background:#FDECEF;border:1.5px solid #EE5270;color:#C5314E;font-size:12.5px;font-weight:800;">${escapeHtml(statusMsg)}</div>` : ''}
      ${tabHtml}
    `;

    card.querySelector('[data-modal-close]')?.addEventListener('click', () => {
      card.closest('.yw-modal-backdrop')?.remove();
    });
    card.querySelectorAll<HTMLElement>('[data-stab]').forEach((b) => {
      b.addEventListener('click', () => {
        tab = (b.dataset.stab as typeof tab) ?? 'account';
        statusMsg = '';
        void render(card);
      });
    });
    card.querySelector('[data-go-acc-tab]')?.addEventListener('click', () => {
      tab = 'account';
      void render(card);
    });

    // Account actions
    card.querySelector('[data-acc-open-gate]')?.addEventListener('click', () => {
      card.closest('.yw-modal-backdrop')?.remove();
      openAuthGate();
    });
    card.querySelector('[data-acc-google]')?.addEventListener('click', async () => {
      statusMsg = '';
      try {
        await signInWithGoogle();
        statusMsg = '✅ Đăng nhập Google thành công!';
        friendsLoaded = false;
        void render(card);
        onReloadWorld?.();
      } catch (err) {
        statusMsg = err instanceof Error ? err.message : 'Không đăng nhập được.';
        void render(card);
      }
    });
    card.querySelector('[data-acc-email-form]')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const email = (card.querySelector('[data-acc-email]') as HTMLInputElement).value.trim();
      const pass = (card.querySelector('[data-acc-pass]') as HTMLInputElement).value;
      try {
        await signInWithEmail(email, pass);
        statusMsg = '✅ Đăng nhập thành công!';
        friendsLoaded = false;
        void render(card);
        onReloadWorld?.();
      } catch (err) {
        statusMsg = err instanceof Error ? err.message : 'Sai email hoặc mật khẩu.';
        void render(card);
      }
    });
    card.querySelector('[data-acc-sync]')?.addEventListener('click', async () => {
      await syncNow();
      audioService.playSfx('ok');
      statusMsg = '✅ Đã đồng bộ dữ liệu lên Cloud!';
      void render(card);
    });
    card.querySelector('[data-acc-signout]')?.addEventListener('click', async () => {
      await signOutUser();
      friendsLoaded = false;
      statusMsg = 'Đã đăng xuất khỏi tài khoản Cloud.';
      void render(card);
    });

    // Friends actions
    card.querySelector('[data-copy-fid]')?.addEventListener('click', async () => {
      if (!myFriendId) return;
      try {
        await navigator.clipboard.writeText(myFriendId);
        statusMsg = '✅ Đã sao chép mã Friend ID!';
      } catch {
        statusMsg = `Mã của bạn: ${myFriendId}`;
      }
      void render(card);
    });
    card.querySelector('[data-refresh-friends]')?.addEventListener('click', () => {
      friendsLoaded = false;
      statusMsg = '';
      void render(card);
    });
    card.querySelector('[data-find-friend-form]')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fid = (card.querySelector('[data-fid-input]') as HTMLInputElement).value.trim();
      try {
        const res = await findByFriendId(fid);
        if (res.status === 'found') {
          foundProfile = res.profile;
          statusMsg = '';
        } else {
          foundProfile = null;
          statusMsg = res.status === 'invalid' ? 'Mã Friend ID chưa đúng 8 ký tự.' : 'Không tìm thấy tài khoản với Friend ID này.';
        }
      } catch (err) {
        foundProfile = null;
        statusMsg = err instanceof Error ? `Lỗi tìm kiếm: ${err.message}` : 'Không thể tìm Friend ID lúc này.';
      }
      void render(card);
    });
    card.querySelector('[data-send-freq]')?.addEventListener('click', async () => {
      if (!user || !foundProfile) return;
      try {
        const r = await sendFriendRequest(user, foundProfile);
        statusMsg =
          r.status === 'sent'
            ? '✅ Đã gửi lời mời kết bạn! Đối phương bấm "Làm mới" ở tab Bạn bè sẽ thấy ngay.'
            : r.status === 'accepted'
              ? '🎉 Hai bạn đã trở thành bạn bè!'
              : r.status === 'already-friends'
                ? 'Hai bạn đã là bạn bè rồi.'
                : r.status === 'already-sent'
                  ? 'Đã gửi lời mời trước đó rồi.'
                  : 'Không thể tự kết bạn với chính mình.';
        foundProfile = null;
        friendsLoaded = false;
      } catch (err) {
        statusMsg = err instanceof Error ? `Không gửi được lời mời: ${err.message}` : 'Không gửi được lời mời kết bạn lúc này.';
      }
      void render(card);
    });
    card.querySelectorAll<HTMLElement>('[data-acc-req]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!user || !b.dataset.accReq) return;
        try {
          await acceptFriendRequest(user, b.dataset.accReq);
          friendsLoaded = false;
          statusMsg = '🎉 Đã trở thành bạn bè!';
        } catch (err) {
          statusMsg = err instanceof Error ? `Không duyệt được lời mời: ${err.message}` : 'Không duyệt được lời mời.';
        }
        void render(card);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-dec-req]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!user || !b.dataset.decReq) return;
        try {
          await declineFriendRequest(user, b.dataset.decReq);
          friendsLoaded = false;
          statusMsg = 'Đã từ chối lời mời kết bạn.';
        } catch (err) {
          statusMsg = err instanceof Error ? `Không từ chối được: ${err.message}` : 'Có lỗi khi từ chối lời mời.';
        }
        void render(card);
      });
    });
    card.querySelectorAll<HTMLElement>('[data-rm-friend]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!user || !b.dataset.rmFriend) return;
        try {
          await removeFriend(user, b.dataset.rmFriend);
          friendsLoaded = false;
          statusMsg = 'Đã xóa khỏi danh sách bạn bè.';
        } catch (err) {
          statusMsg = err instanceof Error ? `Không xóa được bạn: ${err.message}` : 'Có lỗi khi xóa bạn bè.';
        }
        void render(card);
      });
    });

    // Settings actions
    card.querySelectorAll<HTMLElement>('[data-goal-min]').forEach((b) => {
      b.addEventListener('click', async () => {
        const mins = Number(b.dataset.goalMin) as 5 | 10 | 20;
        const updated = await saveSettings({ dailyGoalMinutes: mins });
        applySettingsToDocument(updated);
        audioService.playSfx('ok');
        void render(card);
      });
    });
    card.querySelector('[data-toggle-sfx]')?.addEventListener('click', async () => {
      const updated = await saveSettings({ sfxEnabled: !settings.sfxEnabled });
      applySettingsToDocument(updated);
      void render(card);
    });
    card.querySelector('[data-toggle-bgm]')?.addEventListener('click', () => {
      worldBgmManager.setEnabled(!worldBgmManager.getSettings().enabled);
      void render(card);
    });
    card.querySelector<HTMLInputElement>('[data-bgm-vol]')?.addEventListener('input', (ev) => {
      const val = Number((ev.currentTarget as HTMLInputElement).value) / 100;
      worldBgmManager.setVolume(val);
    });
    card.querySelectorAll<HTMLElement>('[data-world-quality]').forEach((b) => {
      b.addEventListener('click', () => {
        const q = (b.dataset.worldQuality as WorldQualityTier) ?? 'high';
        setWorldQualityTier(q);
        window.dispatchEvent(new Event('resize'));
        void render(card);
      });
    });
    card.querySelector('[data-settings-rename]')?.addEventListener('click', () => {
      onOpenRename?.();
    });
    card.querySelector('[data-open-legal-doc]')?.addEventListener('click', () => {
      openLegalModal('terms');
    });
    card.querySelector('[data-open-about-lic]')?.addEventListener('click', () => {
      openAboutAndLicensesModal();
    });
    card.querySelector('[data-delete-account]')?.addEventListener('click', async () => {
      const okConfirm = window.confirm(
        'Bạn chắc chắn muốn xóa vĩnh viễn tài khoản và toàn bộ dữ liệu cá nhân? Hành động này không thể hoàn tác.',
      );
      if (!okConfirm) return;
      const res = await deleteCurrentAccount();
      statusMsg = res.ok
        ? 'Đã xóa tài khoản & dữ liệu cá nhân thành công!'
        : (res.error ?? 'Không thể xóa tài khoản lúc này — vui lòng đăng nhập lại hoặc liên hệ nihao@yubao.online.');
      void render(card);
      if (res.ok) onReloadWorld?.();
    });
    card.querySelector('[data-exp-json]')?.addEventListener('click', async () => {
      const json = await exportBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `yubao-world-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      statusMsg = '✅ Đã tải file sao lưu JSON!';
      void render(card);
    });
    card.querySelector<HTMLInputElement>('[data-imp-json]')?.addEventListener('change', async (ev) => {
      const file = (ev.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const text = await file.text();
      const res = await importBackupJson(text);
      statusMsg = res.ok ? '✅ Nhập dữ liệu thành công!' : res.error ?? 'File JSON không hợp lệ.';
      void render(card);
    });
  };

  openModal('', (card) => {
    void render(card);
  });
}
