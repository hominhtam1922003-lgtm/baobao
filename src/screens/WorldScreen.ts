import confetti from 'canvas-confetti';
import { closeWordPopover, showWordPopover } from '../components/WordPopover';
import { JOURNEY_LEGS, sceneThumbUrl, sceneUrl } from '../data/journey';
import { audioService } from '../services/audioPlayer';
import { loadCurriculum, loadStageBundle } from '../services/contentLoader';
import { getMistakeCount } from '../services/mistakeBank';
import type { LessonItem, TopicMeta } from '../types/curriculum';
import { getJadeBreakdown } from '../services/shopApi';
import {
  earnWorldCoins,
  ensureProgress,
  ensureSettings,
  filterQueue,
  getAllCards,
  getCoins,
  getSignedInIdToken,
  NAME_CHANGE_COST,
  planNameChange,
  purchaseSalonGenderChange,
  renameLearner,
  saveSettings,
  spendWorldCoins,
  spendWorldJade,
} from '../services/srsEngine';
import { isWorldEntryGateActive } from '../components/LoginGate';
import { syncHousingLayoutToServer } from '../services/housingApi';
import { getCurrentCloudUser, isGuest, onSyncState } from '../services/cloudSync';
import {
  ageTierLabelVi,
  loadLocalComplianceProfile,
  sendWorldPlaytimeHeartbeat,
} from '../services/complianceApi';
import { openAboutAndLicensesModal } from '../components/LegalModal';
import { scopedWorldKey } from '../services/accountSlots';
import {
  fetchServerChatStatus,
  flushPendingSafetyReports,
  recordServerChatViolation,
  submitSafetyReport,
} from '../services/safetyReportApi';
import {
  consumeDailyActivityQuota,
  getDailyActivityRemaining,
  syncDailyActivityClaimWithServer,
  type DailyActivityKey,
} from '../services/dailyRewardQuota';
import { escapeHtml } from '../utils/html';
import { shuffledOrder } from '../utils/shuffle';
import { drawChibiCharacter, drawPetBao } from '../world2d/characterRenderer';
import { openCharacterCreatorModal } from '../world2d/characterCreatorModal';
import { ChatRateLimiter, validateDisplayName, type ChatChannelId } from '../world2d/chatModeration';
import { openHospitalModal } from '../world2d/hospitalModal';
import { openCinemaTheaterModal, openMusicCafeModal } from '../world2d/entertainmentModals';
import { resolveBgmTrackForScene, worldBgmManager } from '../services/bgmManager';
import { openFishingZoneView } from '../world2d/fishingZoneView';
import { openFishShopModal } from '../world2d/fishShopModal';
import { loadFishingState } from '../world2d/fishingState';
import type { FishZone } from '../world2d/fishingCatalog';
import { HouseInteriorView } from '../world2d/houseInteriorView';
import {
  openFurnitureShopModal,
  openMyHomesModal,
  openRealEstateShopModal,
  type HousingModalContext,
} from '../world2d/housingModals';
import {
  computeHomeScore,
  loadHousingState,
  saveHousingState,
  type FriendHouseShowcase,
  type HousingSaveData,
} from '../world2d/housingState';
import { HUD_SVG, renderUiIcon, type HudIconKey } from '../world2d/hudIcons';
import { getVehicleChromaMode, getVehicleThumbUrl } from '../world2d/assetLoader';
import {
  startWorldPlaytimeGuard,
  VN_HEALTH_WARNING_TEXT,
} from '../world2d/playtimeGuard';
import {
  addSnackToBag,
  getNpcQuestStatus,
  isLocalFriend,
  loadDmThread,
  loadLocalFriends,
  loadQuestStore,
  loadSnackBag,
  NIGHT_MARKET_DEALS,
  saveQuestStore,
  sendSafeDm,
  STREET_FOODS,
  toggleLocalFriend,
} from '../world2d/npcQuests';
import { generatePinyin, resolveDisplayPinyin } from '../world2d/pinyinEngine';
import { openPoliceStationModal } from '../world2d/policeReportModal';
import { applyAdminFullKit } from '../services/adminTestKit';
import { openAccountAndFriendsModal } from '../world2d/worldSocialModals';
import {
  drawLiveMinimap,
  getDistrictChannel,
  loadActiveDistrictId,
  openThreeLevelMapModal,
  saveActiveDistrictId,
} from '../world2d/worldNavigation';
import {
  openMonthlyCheckinModal,
  openNewbieGuideModal,
  openUnifiedQuestsModal,
} from '../world2d/socialHubModals';
import {
  isUserFollowed,
  recordUnifiedQuestProgress,
  toggleFollowUser,
} from '../services/questsAndCheckinApi';
import {
  computeAffectionTier,
  cuddlePetCare,
  loadPetCareState,
  pickPetVietnameseSpeech,
  savePetCareState,
  type PetCareState,
} from '../world2d/petSystem';
import { mountRacetrackView } from '../world2d/racetrackView';
import {
  computeScholarRank,
  hasCompletedCharacterCreation,
  loadSavedChibiAvatar,
  presetAvatarForGender,
  saveChibiAvatar,
  WORLD_COSMETICS,
  WORLD_HOUSE_BY_ID,
  WORLD_HOUSES,
  WORLD_OUTFIT_SETS,
  type AvatarGender,
  type ChibiAvatarConfig,
  type CosmeticCatalogItem,
  type FacingDir,
  type HouseStyleId,
  type OutfitBundleSet,
  type WorldEmote,
} from '../world2d/types';
import {
  drawVehicleContactShadows,
  drawWorldVehicleBack,
  drawWorldVehicleFront,
  drawWorldVehicleWheels,
  hasSeparateVehicleWheels,
  WORLD_VEHICLE_BY_ID,
  WORLD_VEHICLES,
} from '../world2d/vehicles2d';
import {
  formatVehiclePriceBadge,
  isVehicleOwned,
  loadVehicleOwnership,
  purchaseVehicleFromShowroom,
  saveVehicleOwnership,
  type VehicleOwnershipState,
} from '../world2d/vehicleOwnership';
import { WorldEngine, type LiveNpc, type NearbyInteractable } from '../world2d/worldEngine';
import {
  isChineseEnvScene,
  type InteriorStation,
  type SceneId,
  type StationActionId,
} from '../world2d/worldMaps';

/**
 * Câu chat mẫu 100% tiếng Việt (Phần A mục 1 & 4 — bỏ hẳn chữ Hán + pinyin khỏi chat,
 * dùng cho kênh Gần & Khu để giao tiếp xã hội tự nhiên, an toàn).
 */
const SAFE_CHAT_GROUPS: {
  id: string;
  label: string;
  phrases: string[];
}[] = [
  {
    id: 'greet',
    label: '👋 Chào hỏi',
    phrases: [
      'Chào bạn! Rất vui được làm quen!',
      'Chào cả nhà! Hôm nay đi chơi khu nào thế?',
      'Tạm biệt nhé! Hẹn gặp lại ngày mai!',
    ],
  },
  {
    id: 'play',
    label: '🎣 Rủ chơi & đi xe',
    phrases: [
      'Lên xe đi dạo quanh phố cùng mình nào!',
      'Ai ra Ao Sen Hồ Tây câu cá cùng không?',
      'Ra trường đua Gara thử tốc độ xe mới đi!',
    ],
  },
  {
    id: 'study',
    label: '📚 Học & nhiệm vụ',
    phrases: [
      'Cùng vào Học Viện làm bài kiếm Xu nhé!',
      'Cố lên! Hoàn thành mục tiêu hôm nay thôi!',
      'Mọi người nhớ điểm danh và làm nhiệm vụ nha!',
    ],
  },
  {
    id: 'praise',
    label: '✨ Khen ngợi',
    phrases: [
      'Trang phục hôm nay của bạn đẹp quá!',
      'Pet của bạn dễ thương xỉu luôn!',
      'Chiếc xe này nhìn ngầu quá trời!',
    ],
  },
];

const CHAT_CHANNEL_TABS: { id: ChatChannelId; label: string; hint: string }[] = [
  { id: 'near', label: 'Gần', hint: 'Người đứng quanh bạn (~1 màn hình · hiện bóng thoại trên đầu)' },
  { id: 'zone', label: 'Khu', hint: 'Toàn khu/phố/tòa nhà hiện tại (mặc định)' },
  { id: 'friends', label: 'Bạn', hint: 'Nhóm bạn bè của mình' },
  { id: 'global', label: 'Tổng', hint: 'Toàn thành phố · giới hạn 1 tin / 10 giây chống spam' },
  { id: 'dm', label: 'Riêng 1–1', hint: 'Nhắn riêng chỉ giữa bạn và 1 người bạn đã kết bạn' },
];

const GLOSSARY: Record<string, { py: string; vi: string }> = {
  你好: { py: 'nǐ hǎo', vi: 'xin chào' },
  中文学院: { py: 'Zhōng wén xué yuàn', vi: 'Học viện Tiếng Trung' },
  珍珠奶茶: { py: 'zhēn zhū nǎi chá', vi: 'trà sữa trân châu' },
  少糖: { py: 'shǎo táng', vi: 'ít đường' },
  少冰: { py: 'shǎo bīng', vi: 'ít đá' },
  汉服: { py: 'hàn fú', vi: 'Hán phục' },
  唐装: { py: 'táng zhuāng', vi: 'Đường trang' },
  旗袍: { py: 'qí páo', vi: 'Sườn xám' },
  购物街: { py: 'gòu wù jiē', vi: 'Phố Mua Sắm' },
  奖学金: { py: 'jiǎng xué jīn', vi: 'học bổng' },
  复习: { py: 'fù xí', vi: 'ôn tập' },
  状元: { py: 'zhuàng yuán', vi: 'Trạng Nguyên' },
  兜风: { py: 'dōu fēng', vi: 'đi hóng gió, dạo xe' },
  西湖: { py: 'Xī Hú', vi: 'Tây Hồ (Hàng Châu)' },
  汉字: { py: 'hàn zì', vi: 'chữ Hán' },
  竹币: { py: 'zhú bì', vi: 'Xu' },
  赛道: { py: 'sài dào', vi: 'đường đua' },
  漂亮: { py: 'piào liang', vi: 'xinh đẹp' },
  奶茶: { py: 'nǎi chá', vi: 'trà sữa' },
  衣服: { py: 'yī fu', vi: 'quần áo' },
  新衣服: { py: 'xīn yī fu', vi: 'quần áo mới' },
  换: { py: 'huàn', vi: 'đổi, thay' },
  快递: { py: 'kuài dì', vi: 'chuyển phát nhanh' },
  火锅: { py: 'huǒ guō', vi: 'lẩu' },
  糖葫芦: { py: 'táng hú lu', vi: 'kẹo hồ lô' },
  灯谜: { py: 'dēng mí', vi: 'câu đố đèn lồng' },
  夜市: { py: 'yè shì', vi: 'chợ đêm' },
  古筝: { py: 'gǔ zhēng', vi: 'đàn Cổ Tranh' },
  琵琶: { py: 'pí pa', vi: 'đàn Tỳ Bà' },
  高铁: { py: 'gāo tiě', vi: 'tàu cao tốc' },
  印章: { py: 'yìn zhāng', vi: 'con dấu / mộc hộ chiếu' },
  上课: { py: 'shàng kè', vi: 'lên lớp học' },
  发型: { py: 'fà xíng', vi: 'kiểu tóc' },
  宠物: { py: 'chǒng wù', vi: 'thú cưng' },
  声调: { py: 'shēng diào', vi: 'thanh điệu' },
};

const ARENA_PAIRS = [
  { zh: '中文学院', py: 'Zhōng wén xué yuàn', vi: 'Học Viện Tiếng Trung' },
  { zh: '购物街', py: 'gòu wù jiē', vi: 'Phố Mua Sắm' },
  { zh: '超级车库', py: 'chāo jí chē kù', vi: 'Showroom Gara Xe' },
  { zh: '珍珠奶茶', py: 'zhēn zhū nǎi chá', vi: 'Trà sữa trân châu' },
  { zh: '御剑飞行', py: 'yù jiàn fēi xíng', vi: 'Ngự kiếm phi hành' },
  { zh: '状元', py: 'zhuàng yuán', vi: 'Trạng Nguyên' },
];

const DELIVERY_ORDERS: {
  id: string;
  itemZh: string;
  itemPy: string;
  itemVi: string;
  targetScene: SceneId;
  targetNameVi: string;
  targetZh: string;
  rewardXu: number;
}[] = [
  { id: 'ord-1', itemZh: '珍珠奶茶', itemPy: 'zhēn zhū nǎi chá', itemVi: 'Trà sữa trân châu', targetScene: 'street_school', targetNameVi: 'Khu Học Viện Tiếng Trung', targetZh: '中文学院', rewardXu: 25 },
  { id: 'ord-2', itemZh: '红灯笼', itemPy: 'hóng dēng long', itemVi: 'Đèn lồng đỏ lễ hội', targetScene: 'street_shopping', targetNameVi: 'Phố Mua Sắm Thời Trang', targetZh: '购物街', rewardXu: 30 },
  { id: 'ord-3', itemZh: '糖葫芦', itemPy: 'táng hú lu', itemVi: 'Xiên kẹo hồ lô', targetScene: 'street_garage', targetNameVi: 'Khu Gara & Đường Đua', targetZh: '超级车库', rewardXu: 35 },
  { id: 'ord-4', itemZh: '折扇', itemPy: 'zhé shàn', itemVi: 'Quạt xếp thư pháp', targetScene: 'street_lakeside', targetNameVi: 'Khu Nhà & Hồ Tây Hồ', targetZh: '湖畔公园', rewardXu: 30 },
];

const PASSPORT_STORAGE_KEY = 'yubao-world2d-passport-v1';
const OWNED_COSMETICS_KEY = 'yubao-world2d-owned-v1';

function loadOwnedCosmetics(avatar: ChibiAvatarConfig): Set<string> {
  const base = new Set<string>();
  for (const item of WORLD_COSMETICS) {
    if (item.priceXu === 0) base.add(`${item.category}:${item.id}`);
  }
  // Luôn sở hữu các món nhân vật đang mặc sẵn
  const starterKeys: (keyof ChibiAvatarConfig)[] = [
    'hairStyle',
    'hairColor',
    'eyeStyle',
    'outfit',
    'shoes',
    'glasses',
    'hat',
    'wing',
    'aura',
    'prop',
    'petSpecies',
    'petSkin',
  ];
  for (const k of starterKeys) {
    base.add(`${k}:${String(avatar[k])}`);
  }
  try {
    const raw = localStorage.getItem(scopedWorldKey(OWNED_COSMETICS_KEY));
    if (raw) {
      for (const key of JSON.parse(raw) as string[]) base.add(key);
    }
  } catch {
    // Bỏ qua
  }
  return base;
}

function saveOwnedCosmetics(owned: Set<string>) {
  try {
    localStorage.setItem(scopedWorldKey(OWNED_COSMETICS_KEY), JSON.stringify([...owned]));
  } catch {
    // Bỏ qua
  }
}

function loadPassportStamps(): Set<string> {
  try {
    const raw = localStorage.getItem(scopedWorldKey(PASSPORT_STORAGE_KEY));
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function savePassportStamps(stamps: Set<string>) {
  try {
    localStorage.setItem(scopedWorldKey(PASSPORT_STORAGE_KEY), JSON.stringify([...stamps]));
  } catch {
    // Bỏ qua
  }
}

const WORLD_STYLE_ID = 'yubao-world-2d-fullscreen-styles';

function ensureWorldStyles() {
  if (document.getElementById(WORLD_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = WORLD_STYLE_ID;
  style.textContent = `
    .yw-root {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      background: #1B1828;
      user-select: none;
      font-family: var(--font-ui);
    }
    .yw-canvas-host {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      touch-action: none;
      cursor: pointer;
    }
    .yw-canvas-host canvas {
      position: absolute;
      inset: 0;
      width: 100% !important;
      height: 100% !important;
      display: block;
    }
    /* Đảm bảo WordPopover luôn nổi TRÊN MỌI modal của World 2D */
    .word-popover {
      z-index: 9999 !important;
    }
    .yw-hud-top {
      position: absolute;
      top: max(10px, env(safe-area-inset-top));
      left: max(12px, env(safe-area-inset-left));
      right: max(12px, env(safe-area-inset-right));
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      pointer-events: none;
      z-index: 12;
    }
    .yw-hud-cluster {
      display: flex;
      align-items: center;
      gap: 8px;
      pointer-events: auto;
      min-width: 0;
    }
    /* === STUDIO 2D GAME HUD (SÁNG SẠCH, FROSTED PORCELAIN, 100% SVG ICON — ZERO EMOJI HỆ THỐNG!) === */
    .yw-player-card {
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 4px 14px 4px 4px;
      border-radius: 999px;
      background: rgba(255, 253, 248, 0.90);
      backdrop-filter: blur(12px);
      border: 1.5px solid rgba(58, 40, 50, 0.14);
      box-shadow: 0 6px 18px rgba(32, 22, 46, 0.14);
      color: #261B2E;
      cursor: pointer;
      font-family: inherit;
      text-align: left;
      transition: transform 120ms ease, box-shadow 120ms ease;
    }
    .yw-player-card:hover { transform: translateY(-1px); box-shadow: 0 8px 22px rgba(32, 22, 46, 0.2); }
    .yw-avatar-ring {
      width: 42px;
      height: 42px;
      border-radius: 999px;
      background: radial-gradient(circle at 35% 28%, #FFF8E6 0%, #DFF6EE 100%);
      border: 2px solid #15B89A;
      overflow: hidden;
      flex: none;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .yw-avatar-ring canvas { width: 42px; height: 42px; display: block; }
    .yw-player-meta { display: flex; flex-direction: column; line-height: 1.15; }
    .yw-player-name { font-size: 13.5px; font-weight: 800; color: #261B2E; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .yw-player-rank { font-size: 11px; font-weight: 800; color: #0F8E77; }
    .yw-currency-bar {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 7px 14px;
      border-radius: 999px;
      background: rgba(255, 253, 248, 0.88);
      backdrop-filter: blur(12px);
      border: 1.5px solid rgba(58, 40, 50, 0.12);
      color: #261B2E;
      font-size: 13px;
      font-weight: 800;
      box-shadow: 0 5px 14px rgba(32, 22, 46, 0.12);
    }
    .yw-cur-item { display: inline-flex; align-items: center; gap: 5px; }
    .yw-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 13px;
      border-radius: 999px;
      background: rgba(255, 253, 248, 0.90);
      backdrop-filter: blur(12px);
      border: 1.5px solid rgba(58, 40, 50, 0.13);
      color: #261B2E;
      font-size: 12.5px;
      font-weight: 800;
      white-space: nowrap;
      box-shadow: 0 5px 14px rgba(32, 22, 46, 0.12);
    }
    .yw-btn {
      cursor: pointer;
      font-family: inherit;
      text-decoration: none;
      transition: transform 110ms ease, background 110ms ease, box-shadow 110ms ease;
    }
    .yw-btn:hover { transform: translateY(-1px); }
    .yw-btn:active { transform: scale(0.95); }
    .yw-btn-primary { background: #EE5270; color: #FFFFFF; border-color: #D43B59; }
    .yw-btn-mint { background: #15B89A; color: #FFFFFF; border-color: #0E967D; }
    .yw-btn-gold { background: #FFD046; color: #261B2E; border-color: #E0A810; }
    /* Nút tròn icon gọn đẹp kiểu Play Together / Animal Crossing */
    .yw-circle-tool {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      background: none;
      border: none;
      padding: 0;
      cursor: pointer;
      font-family: inherit;
      color: #261B2E;
      transition: transform 110ms ease;
    }
    .yw-circle-tool:hover { transform: translateY(-2px); }
    .yw-circle-tool:active { transform: scale(0.94); }
    .yw-circle-ico {
      width: 42px;
      height: 42px;
      border-radius: 999px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 253, 248, 0.94);
      border: 1.5px solid rgba(58, 40, 50, 0.14);
      box-shadow: 0 6px 16px rgba(32, 22, 46, 0.15);
      color: #261B2E;
    }
    .yw-circle-ico.is-coral { background: linear-gradient(180deg, #FF6B88 0%, #E54364 100%); color: #FFFFFF; border-color: #C92E4E; }
    .yw-circle-ico.is-gold { background: linear-gradient(180deg, #FFE26A 0%, #F5B82E 100%); color: #261B2E; border-color: #D1940C; }
    .yw-circle-ico.is-mint { background: linear-gradient(180deg, #27D6B6 0%, #12A388 100%); color: #FFFFFF; border-color: #0C826C; }
    .yw-circle-lbl {
      font-size: 10.5px;
      font-weight: 800;
      color: #FFFFFF;
      text-shadow: 0 1px 4px rgba(24, 16, 36, 0.85), 0 0 2px rgba(24, 16, 36, 0.9);
      letter-spacing: 0.1px;
    }
    .yw-hud-bottom {
      position: absolute;
      left: max(14px, env(safe-area-inset-left));
      right: max(14px, env(safe-area-inset-right));
      bottom: max(12px, env(safe-area-inset-bottom));
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
      pointer-events: none;
      z-index: 10;
    }
    /* === CẦN GẠT TRÒN CẢM ỨNG 360° — CHỈ HIỆN TRÊN THIẾT BỊ CẢM ỨNG (ẨN TỰ ĐỘNG TRÊN PC/LAPTOP) === */
    .yw-joy-wrap {
      pointer-events: auto;
      display: none;
      align-items: flex-end;
    }
    @media (pointer: coarse), (hover: none) and (pointer: coarse) {
      .yw-joy-wrap { display: flex; }
    }
    .yw-joystick-base {
      position: relative;
      width: 108px;
      height: 108px;
      border-radius: 999px;
      background: radial-gradient(circle, rgba(255, 255, 255, 0.20) 0%, rgba(255, 255, 255, 0.34) 100%);
      backdrop-filter: blur(8px);
      border: 2px solid rgba(255, 255, 255, 0.62);
      box-shadow: 0 8px 24px rgba(20, 14, 34, 0.24), inset 0 2px 8px rgba(255, 255, 255, 0.35);
      touch-action: none;
      cursor: grab;
      user-select: none;
    }
    .yw-joystick-base:active { cursor: grabbing; }
    .yw-joy-dot {
      position: absolute;
      width: 6px;
      height: 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.68);
      pointer-events: none;
    }
    .yw-joy-dot.n { top: 9px; left: 50%; transform: translateX(-50%); }
    .yw-joy-dot.s { bottom: 9px; left: 50%; transform: translateX(-50%); }
    .yw-joy-dot.w { left: 9px; top: 50%; transform: translateY(-50%); }
    .yw-joy-dot.e { right: 9px; top: 50%; transform: translateY(-50%); }
    .yw-joystick-knob {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 46px;
      height: 46px;
      margin-left: -23px;
      margin-top: -23px;
      border-radius: 999px;
      background: radial-gradient(circle at 35% 30%, #FFFFFF 0%, #F4ECE0 100%);
      border: 2.5px solid rgba(58, 40, 50, 0.24);
      box-shadow: 0 6px 14px rgba(20, 14, 34, 0.28);
      pointer-events: none;
      transition: transform 70ms ease-out;
    }
    .yw-joystick-knob.is-dragging { transition: none; border-color: #15B89A; }
    .yw-center-controls {
      pointer-events: auto;
      position: absolute;
      left: 50%;
      bottom: 0;
      transform: translateX(-50%);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }
    .yw-emote-dock {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      border-radius: 999px;
      background: rgba(255, 253, 248, 0.88);
      backdrop-filter: blur(10px);
      border: 1.5px solid rgba(58, 40, 50, 0.14);
      box-shadow: 0 6px 18px rgba(24, 16, 36, 0.16);
    }
    .yw-emote-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      border: none;
      background: transparent;
      color: #261B2E;
      border-radius: 999px;
      padding: 5px 10px;
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 800;
      cursor: pointer;
      transition: background 100ms ease, transform 100ms ease;
    }
    .yw-emote-btn:hover { background: rgba(21, 184, 154, 0.14); color: #0E7A64; }
    .yw-emote-pop {
      display: none;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 999px;
      background: rgba(255, 253, 248, 0.96);
      border: 1.5px solid rgba(58, 40, 50, 0.14);
      box-shadow: 0 10px 24px rgba(24, 16, 36, 0.18);
    }
    .yw-emote-pop.is-open { display: inline-flex; }
    .yw-right-actions {
      pointer-events: auto;
      margin-left: auto;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 10px;
    }
    .yw-action-row {
      display: flex;
      align-items: flex-end;
      gap: 10px;
    }
    .yw-pad-circle {
      position: relative;
      border-radius: 999px;
      border: 2.5px solid rgba(255, 255, 255, 0.85);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1px;
      cursor: pointer;
      font-family: inherit;
      font-weight: 800;
      box-shadow: 0 8px 22px rgba(20, 14, 34, 0.26);
      transition: transform 100ms ease, filter 100ms ease;
    }
    .yw-pad-circle:hover { filter: brightness(1.04); transform: translateY(-1px); }
    .yw-pad-circle:active { transform: scale(0.93); }
    .yw-pad-jump {
      width: 56px;
      height: 56px;
      background: linear-gradient(180deg, #FFE472 0%, #F5B82E 100%);
      color: #261B2E;
      font-size: 10px;
    }
    .yw-pad-mount {
      width: 68px;
      height: 68px;
      background: linear-gradient(180deg, #27D6B6 0%, #109E83 100%);
      color: #FFFFFF;
      font-size: 10.5px;
    }
    .yw-pad-mount.is-mounted {
      background: linear-gradient(180deg, #FF6B88 0%, #DF3B5B 100%);
    }
    .yw-key-tag {
      position: absolute;
      top: -9px;
      right: -4px;
      padding: 1px 6px;
      border-radius: 999px;
      background: #261B2E;
      color: #FFFFFF;
      font-size: 9px;
      font-weight: 800;
      border: 1.5px solid #FFFFFF;
      pointer-events: none;
    }
    .yw-interact-cta {
      display: none;
      padding: 9px 18px;
      border-radius: 999px;
      background: linear-gradient(180deg, #FFE472 0%, #F5B82E 100%);
      color: #261B2E;
      border: 2px solid #FFFFFF;
      font-weight: 800;
      font-size: 13.5px;
      cursor: pointer;
      box-shadow: 0 8px 22px rgba(24, 16, 36, 0.28);
      animation: ywBounce 1.1s ease-in-out infinite;
    }
    .yw-interact-cta.is-open { display: inline-flex; align-items: center; gap: 6px; }
    .yw-toast {
      position: absolute;
      top: 142px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 80;
      padding: 8px 18px;
      border-radius: 999px;
      background: rgba(255, 253, 248, 0.96);
      color: #0E7A64;
      border: 2px solid #15B89A;
      font-weight: 800;
      font-size: 13.5px;
      box-shadow: 0 10px 26px rgba(15, 10, 28, 0.22);
      pointer-events: none;
      animation: ywBounce 0.7s ease;
    }
    @keyframes ywBounce {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-4px); }
    }
    .yw-safechat-drawer {
      position: absolute;
      bottom: 66px;
      left: 50%;
      transform: translateX(-50%);
      width: min(560px, calc(100vw - 24px));
      padding: 12px 14px;
      border-radius: 20px;
      background: rgba(255, 251, 243, 0.97);
      backdrop-filter: blur(10px);
      border: 2px solid #EAE2D7;
      box-shadow: 0 18px 40px rgba(24, 18, 42, 0.28);
      z-index: 25;
      display: none;
    }
    .yw-safechat-drawer.is-open { display: block; }
    .yw-npc-popup {
      position: absolute;
      z-index: 22;
      width: 294px;
      padding: 14px;
      border-radius: 20px;
      background: #FAF6F0;
      border: 2px solid #5C4033;
      box-shadow: 0 18px 42px rgba(15, 23, 42, 0.28);
      color: #352832;
    }
    .yw-word-chip {
      display: inline-block;
      padding: 2px 7px;
      margin: 2px;
      border-radius: 8px;
      background: #FFF3B0;
      border: 1.5px solid #F5B82E;
      color: #1F1B2E;
      font-family: var(--font-hanzi);
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .yw-word-chip:hover { background: #FFE67D; }
    .yw-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 60;
      background: rgba(15, 23, 42, 0.48);
      backdrop-filter: blur(5px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 14px;
    }
    .yw-modal-card {
      width: min(740px, 95vw);
      max-height: 88vh;
      overflow-y: auto;
      background: #FAF6F0;
      border: 2.5px solid #5C4033;
      border-radius: 24px;
      padding: 18px 20px;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.34);
      color: #352832;
    }
    /* Chuẩn Art Bible V4: chữ trên nút màu đậm BẮT BUỘC màu trắng #FFFFFF kèm text-shadow nhẹ */
    .yw-modal-card .btn-comm,
    .yw-npc-popup .btn-comm,
    .yw-root .btn-comm {
      --btn-bg: #F43F5E;
      --btn-lip: #BE123C;
      --btn-ink: #FFFFFF;
      color: #FFFFFF;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
    }
    .yw-modal-card .btn-read,
    .yw-npc-popup .btn-read,
    .yw-root .btn-read {
      --btn-bg: #10B981;
      --btn-lip: #047857;
      --btn-ink: #FFFFFF;
      color: #FFFFFF;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
    }
    .yw-modal-card .btn-vocab,
    .yw-npc-popup .btn-vocab,
    .yw-root .btn-vocab {
      --btn-bg: #0284C7;
      --btn-lip: #0369A1;
      --btn-ink: #FFFFFF;
      color: #FFFFFF;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
    }
    .yw-modal-card .btn-listen,
    .yw-npc-popup .btn-listen {
      --btn-ink: #FFFFFF;
      color: #FFFFFF;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
    }
    .yw-btn-primary,
    .yw-btn-mint {
      color: #FFFFFF;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
    }
    /* Khuyến cáo sức khỏe 180 phút theo quy định Việt Nam — hiển thị liên tục, gọn, dễ đọc */
    .yw-health-notice {
      font-size: 10.5px;
      font-weight: 700;
      line-height: 1.25;
      color: #FFFDF8;
      background: rgba(24, 20, 38, 0.56);
      padding: 2px 9px;
      border-radius: 999px;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5);
      white-space: nowrap;
      pointer-events: none;
    }
    /* Cụm nút gọn ngay dưới avatar (Đổi Quận · Điểm danh tháng · Nhiệm vụ · Sổ Hướng Dẫn) */
    .yw-avatar-stack {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 5px;
    }
    .yw-avatar-subbar {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
      pointer-events: auto;
    }
    .yw-subchip {
      border: 1.5px solid rgba(92, 64, 51, 0.32);
      background: rgba(255, 253, 247, 0.94);
      color: #352832;
      border-radius: 999px;
      padding: 3px 9px;
      font: 800 11px "Baloo 2", "Segoe UI", sans-serif;
      cursor: pointer;
      box-shadow: 0 3px 10px rgba(20, 15, 30, 0.14);
      transition: transform 0.12s ease, background 0.12s ease;
    }
    .yw-subchip:hover {
      transform: translateY(-1px);
      background: #FFF7EB;
    }
    .yw-subchip.is-accent {
      background: #0D9488;
      color: #FFFFFF;
      border-color: #0F766E;
    }
    /* Minimap GPS 2D Anime-Chibi góc trên phải */
    .yw-minimap-btn {
      padding: 0;
      border: none;
      background: transparent;
      cursor: pointer;
      border-radius: 14px;
      box-shadow: 0 8px 22px rgba(20, 15, 30, 0.24);
      line-height: 0;
      transition: transform 0.14s ease, box-shadow 0.14s ease;
      pointer-events: auto;
    }
    .yw-minimap-btn:hover {
      transform: translateY(-1px) scale(1.02);
      box-shadow: 0 10px 26px rgba(20, 15, 30, 0.30);
    }
    .yw-minimap-btn canvas {
      display: block;
      width: 216px;
      height: 74px;
      border-radius: 14px;
    }
    .yw-gps-bar {
      display: none;
      position: absolute;
      top: 96px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 14;
      align-items: center;
      gap: 9px;
      padding: 6px 10px 6px 12px;
      border-radius: 999px;
      background: rgba(255, 253, 247, 0.96);
      border: 2px solid #5C4033;
      box-shadow: 0 8px 24px rgba(24, 18, 42, 0.20);
      font-size: 12.5px;
      font-weight: 800;
      color: #352832;
      max-width: min(94vw, 640px);
      pointer-events: auto;
    }
    .yw-gps-bar.is-auto {
      border-color: #10B981;
      background: rgba(240, 253, 244, 0.97);
    }
    .yw-gps-dir {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 26px;
      height: 26px;
      border-radius: 999px;
      background: #F59E0B;
      color: #FFFFFF;
      font-size: 14px;
      font-weight: 900;
      flex: none;
    }
    .yw-gps-bar.is-auto .yw-gps-dir {
      background: #10B981;
    }
    .yw-gps-text {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
    }
    .yw-gps-act {
      border: 1.5px solid #D6CBB8;
      background: #FFFFFF;
      color: #352832;
      border-radius: 999px;
      padding: 3px 10px;
      font: inherit;
      font-size: 11.5px;
      font-weight: 800;
      cursor: pointer;
      white-space: nowrap;
      flex: none;
    }
    .yw-gps-act.is-primary {
      background: #10B981;
      border-color: #059669;
      color: #FFFFFF;
    }
    .yw-gps-act.is-stop {
      background: #FEF3C7;
      border-color: #F59E0B;
      color: #92400E;
    }
    .yw-shop-layout {
      display: grid;
      grid-template-columns: 200px 1fr;
      gap: 16px;
      align-items: start;
    }
    .yw-item-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(122px, 1fr));
      gap: 8px;
    }
    .yw-item-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 10px 8px;
      border-radius: 14px;
      border: 2px solid #EAE2D7;
      background: #FFFFFF;
      cursor: pointer;
      font-family: inherit;
      text-align: center;
      transition: transform 110ms ease, border-color 110ms ease;
    }
    .yw-item-btn:hover { transform: translateY(-2px); border-color: #EE5270; }
    .yw-item-btn.is-active { background: #E3F8F3; border-color: #15B89A; }
    .yw-scene-pill {
      max-width: 230px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .yw-hide-sm { display: inline-flex; }
    @media (max-width: 860px), (max-height: 500px) {
      /* Thu gọn thanh HUD phía trên cho điện thoại / màn hình thấp để không che mái nhà (vẫn giữ Xu/Ngọc & Tài khoản) */
      .yw-hud-top {
        top: max(6px, env(safe-area-inset-top));
        left: max(8px, env(safe-area-inset-left));
        right: max(8px, env(safe-area-inset-right));
        gap: 6px;
      }
      .yw-hud-cluster { gap: 5px; }
      .yw-player-card { padding: 3px 9px 3px 3px; gap: 6px; }
      .yw-avatar-ring, .yw-avatar-ring canvas { width: 32px; height: 32px; }
      .yw-player-name { font-size: 11.5px; max-width: 88px; }
      .yw-player-rank { font-size: 9.5px; }
      .yw-currency-bar { padding: 4px 8px; font-size: 11px; gap: 5px; }
      .yw-scene-pill { max-width: 128px; }
      .yw-pill { padding: 4px 8px; font-size: 11px; gap: 4px; }
      .yw-circle-ico { width: 34px; height: 34px; }
      .yw-health-notice { font-size: 9px; padding: 1.5px 7px; }
      .yw-joystick-base { width: 92px; height: 92px; }
    }
    @media (max-width: 780px) {
      .yw-shop-layout { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(style);
}

function renderClickableHanzi(text: string): string {
  const keys = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
  let rest = text;
  const out: string[] = [];
  while (rest.length > 0) {
    const m = keys.find((k) => rest.startsWith(k));
    if (m) {
      const g = GLOSSARY[m];
      out.push(
        `<button type="button" class="yw-word-chip" data-yw-word="${escapeHtml(m)}" data-py="${escapeHtml(g.py)}" data-vi="${escapeHtml(g.vi)}">${escapeHtml(m)}</button>`,
      );
      rest = rest.slice(m.length);
    } else {
      out.push(`<span>${escapeHtml(rest[0])}</span>`);
      rest = rest.slice(1);
    }
  }
  return out.join('');
}

function wireWordChips(container: HTMLElement) {
  container.querySelectorAll<HTMLElement>('[data-yw-word]').forEach((chip) => {
    chip.addEventListener('click', (ev) => {
      ev.stopPropagation();
      showWordPopover({
        anchorEl: chip,
        hanzi: chip.dataset.ywWord ?? '',
        pinyinFallback: chip.dataset.py,
        meaningFallback: chip.dataset.vi,
        sourceTag: 'world-2d',
      });
    });
  });
}

export async function renderWorldScreen(root: HTMLElement): Promise<() => void> {
  ensureWorldStyles();
  const [progress, settings] = await Promise.all([ensureProgress(), ensureSettings()]);

  let coins = getCoins(progress);
  const jadeInit = getJadeBreakdown(progress);
  let jadePaid = jadeInit.paid;
  let jadeLocked = jadeInit.locked;
  let jade = jadeInit.total;
  const rank = computeScholarRank(progress.completedLessons.length);
  let learnerName = settings.learnerName?.trim() || 'Bạn mới';
  let avatar: ChibiAvatarConfig = loadSavedChibiAvatar();

  let activeModalEl: HTMLElement | null = null;
  let npcPopupEl: HTMLElement | null = null;
  let safeChatOpen = false;
  let activeChatChannel: ChatChannelId = 'zone';
  let activeChatGroup = SAFE_CHAT_GROUPS[0].id;
  let activeDmFriendId = '';
  const channelLogs: Record<'near' | 'zone' | 'friends' | 'global', { sender: string; text: string; time: string }[]> = {
    near: [{ sender: 'Hệ thống', text: 'Kênh Gần: tin nhắn sẽ hiện bong bóng tiếng Việt trên đầu nhân vật.', time: '' }],
    zone: [{ sender: 'Hệ thống', text: 'Chào mừng bạn tới kênh Khu! Giao tiếp lịch sự, chỉ dùng tiếng Việt.', time: '' }],
    friends: [{ sender: 'Hệ thống', text: 'Kênh Bạn: trò chuyện cùng nhóm bạn bè đã kết bạn.', time: '' }],
    global: [{ sender: 'Hệ thống', text: 'Kênh Tổng toàn thành phố (giới hạn 1 tin / 10 giây chống spam).', time: '' }],
  };
  const collectRecentChatContext = (): string[] => {
    const ch = activeChatChannel === 'dm' ? 'near' : activeChatChannel;
    return channelLogs[ch]
      .filter((m) => m.sender !== 'Hệ thống')
      .slice(-10)
      .map((m) => `[${ch}${m.time ? ' ' + m.time : ''}] ${m.sender}: ${m.text}`);
  };
  void getSignedInIdToken()
    .then((tok) => flushPendingSafetyReports(tok))
    .catch(() => {});
  let previewRaf: number | null = null;
  let activeDelivery: (typeof DELIVERY_ORDERS)[number] | null = null;
  let activeFishingCleanup: (() => void) | null = null;
  let activeHouseView: HouseInteriorView | null = null;
  let housingState: HousingSaveData = loadHousingState();
  if (avatar.houseStyle !== housingState.activeHouseId) {
    avatar = { ...avatar, houseStyle: housingState.activeHouseId };
    saveChibiAvatar(avatar);
  }
  const passportStamps = loadPassportStamps();
  const ownedCosmetics = loadOwnedCosmetics(avatar);
  const currentCloudUser = getCurrentCloudUser();
  const currentAccountUid = currentCloudUser?.uid ?? null;
  let vehicleOwnership: VehicleOwnershipState = loadVehicleOwnership(currentAccountUid);
  const adminKit = applyAdminFullKit({
    learnerName,
    email: currentCloudUser?.email ?? null,
    accountUid: currentAccountUid,
    ownedCosmetics,
    saveCosmetics: () => saveOwnedCosmetics(ownedCosmetics),
    vehicleOwnership,
    housingState,
    coins,
    jadePaid,
    jadeLocked,
  });
  if (adminKit.enabled) {
    vehicleOwnership = adminKit.vehicleOwnership;
    housingState = adminKit.housingState;
    coins = adminKit.coins;
    jadePaid = adminKit.jadePaid;
    jadeLocked = adminKit.jadeLocked;
    jade = jadePaid + jadeLocked;
  }
  const BLOCKED_USERS_KEY = 'yubao-world2d-blocked-users-v1';
  const loadBlockedUsers = (): Set<string> => {
    try {
      const raw = localStorage.getItem(scopedWorldKey(BLOCKED_USERS_KEY));
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []);
    } catch {
      return new Set();
    }
  };
  const blockedUsers = loadBlockedUsers();
  const saveBlockedUsers = () => {
    try {
      localStorage.setItem(scopedWorldKey(BLOCKED_USERS_KEY), JSON.stringify(Array.from(blockedUsers)));
    } catch {
      // ignore
    }
  };
  let activeDistrictId = loadActiveDistrictId(currentAccountUid);
  let activeRacetrackCleanup: (() => void) | null = null;
  const visitedOutdoorScenes = new Set<SceneId>(['street_plaza']);

  root.innerHTML = `
    <div class="yw-root">
      <div class="yw-canvas-host" data-yw-host>
        <canvas data-yw-canvas></canvas>
      </div>

      <!-- HUD TRÊN SẠCH ĐẸP CHUẨN GAME STUDIO (100% ICON SVG RIÊNG, ZERO EMOJI HỆ THỐNG!) -->
      <header class="yw-hud-top">
        <div class="yw-avatar-stack">
          <div class="yw-hud-cluster">
            <button type="button" class="yw-player-card" data-yw-profile-btn title="Mở Hồ Sơ Nhân Vật, Đổi Nam/Nữ & Kho đồ">
              <span class="yw-avatar-ring">
                <canvas data-yw-mini-portrait width="84" height="84"></canvas>
              </span>
              <span class="yw-player-meta">
                <span class="yw-player-name" data-yw-player-name>${escapeHtml(learnerName)}</span>
                <span class="yw-player-rank">${escapeHtml(rank.titleVi)}</span>
              </span>
            </button>
            <span class="yw-currency-bar yw-hide-sm">
              <span class="yw-cur-item" title="Xu">${HUD_SVG.coin}<span data-yw-coins-pill>${coins}</span></span>
              <span style="opacity:.2;">|</span>
              <span class="yw-cur-item" title="Ngọc nạp (mua được mọi món)">${HUD_SVG.jade}<span data-yw-jade-pill>${jadePaid}</span></span>
              <span style="opacity:.2;">|</span>
              <span class="yw-cur-item" title="Ngọc Khóa (ngọc free từ câu cá, mã quà, Sổ Mùa)" style="color:#0D826C;">${renderUiIcon('lock', 'ui-lock', 13)}${HUD_SVG.jade}<span data-yw-jade-locked-pill>${jadeLocked}</span></span>
            </span>
            <button type="button" class="yw-circle-tool yw-hide-sm" data-yw-social-quick title="Tài khoản Cloud · Bạn bè · Cài đặt">
              <span class="yw-circle-ico">${HUD_SVG.cloud}</span>
            </button>
          </div>
          <!-- Cụm nút dưới avatar: Đổi Kênh server · Điểm danh tháng · Nhiệm vụ ngày/tuần · Sổ Hướng Dẫn -->
          <div class="yw-avatar-subbar">
            <button type="button" class="yw-subchip is-accent" data-yw-district-btn title="Đổi Kênh máy chủ con chia tải (10 Kênh · 150 người/kênh)">Kênh ${activeDistrictId}</button>
            <button type="button" class="yw-subchip" data-yw-checkin-btn title="Điểm danh tháng 30 ngày nhận Xu & Ngọc Khóa">Điểm danh</button>
            <button type="button" class="yw-subchip" data-yw-quests-btn title="Nhiệm vụ Hằng ngày & Tuần hợp nhất">Nhiệm vụ</button>
            <button type="button" class="yw-subchip" data-yw-guide-btn title="Sổ Hướng Dẫn người mới">Hướng dẫn</button>
            <span class="yw-subchip" data-yw-admin-badge style="display:${adminKit.enabled ? 'inline-flex' : 'none'};background:#FEF3C7;border-color:#F59E0B;color:#92400E;cursor:default;" title="Tài khoản Admin (hominhtam19021991@gmail.com) đã mở full 14 xe, toàn bộ trang phục, 10 Pet & 10 Nhà">Admin · Full Đồ</span>
          </div>
        </div>

        <div class="yw-hud-cluster" style="align-items:flex-start;">
          <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
            <div class="yw-pill" style="gap:8px;padding:5px 11px;">
              <span style="display:inline-flex;align-items:center;gap:5px;">
                ${HUD_SVG.pin}
                <span class="yw-scene-pill" data-yw-scene-pill>Quảng Trường Ngọc Bảo</span>
              </span>
              <span style="opacity:.2;">|</span>
              <button type="button" data-yw-clock title="Đổi buổi (Bình minh · Ngày · Hoàng hôn · Đêm)" style="border:none;background:none;padding:0;cursor:pointer;display:inline-flex;align-items:center;gap:4px;font:inherit;color:inherit;">
                ${HUD_SVG.sun}<span data-yw-clock-txt>12:00</span>
              </button>
              <button type="button" data-yw-weather title="Đổi thời tiết" style="border:none;background:none;padding:0;cursor:pointer;display:inline-flex;align-items:center;color:inherit;">
                ${HUD_SVG.weather}
              </button>
            </div>
            <div class="yw-health-notice" data-yw-health-notice>${VN_HEALTH_WARNING_TEXT}</div>
          </div>
          <span class="yw-pill yw-hide-sm" data-yw-speed-pill style="display:none;">Đi bộ</span>
          <button type="button" class="yw-minimap-btn" data-yw-map-btn title="Minimap GPS · Bấm mở Bản đồ 10 Quận & Dẫn đường" aria-label="Mở bản đồ 10 Quận">
            <canvas data-yw-minimap width="432" height="148"></canvas>
          </button>
          <button type="button" class="yw-circle-tool" data-yw-study-now title="Mở Học Viện Tiếng Trung" aria-label="Mở Học Viện Tiếng Trung">
            <span class="yw-circle-ico is-coral">${HUD_SVG.book}</span>
          </button>
        </div>
      </header>

      <!-- THANH CHỈ DẪN GPS & TỰ ĐỘNG ĐI TỚI (AUTO-WALK) -->
      <div class="yw-gps-bar" data-yw-gps-bar>
        <span class="yw-gps-dir" data-yw-gps-dir>➡</span>
        <span class="yw-gps-text" data-yw-gps-text></span>
        <button type="button" class="yw-gps-act is-primary" data-yw-gps-toggle-auto>🚶 Tự đi</button>
        <button type="button" class="yw-gps-act" data-yw-gps-cancel title="Tắt dẫn đường">✕</button>
      </div>

      <!-- THẺ NHIỆM VỤ SHIPPER ĐANG GIAO HÀNG -->
      <div data-yw-delivery-bar style="display:none;position:absolute;top:106px;left:14px;z-index:12;align-items:center;gap:8px;padding:7px 12px;border-radius:16px;background:rgba(255,253,248,0.96);border:2px solid #F59414;box-shadow:0 8px 20px rgba(24,18,42,0.16);font-size:12.5px;font-weight:800;color:#1F1B2E;">
        <span data-yw-delivery-txt></span>
        <button type="button" class="btn btn-sm btn-read" data-yw-delivery-claim style="display:none;">Giao ngay</button>
      </div>

      <!-- HỘP CHAT 4 KÊNH (GẦN · KHU · BẠN · TỔNG) + CHAT RIÊNG 1–1 THUẦN TIẾNG VIỆT (PHẦN A MỤC 1, 4, 10) -->
      <div class="yw-safechat-drawer" data-yw-chat-drawer style="width:min(460px,94vw);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
          <div style="display:flex;gap:4px;flex-wrap:wrap;" data-yw-channel-tabs>
            ${CHAT_CHANNEL_TABS.map(
              (ch) => `<button type="button" class="yw-pill yw-btn ${ch.id === activeChatChannel ? 'yw-btn-primary' : ''}" data-chat-channel="${ch.id}" style="padding:4px 9px;font-size:12px;">${escapeHtml(ch.label)}</button>`,
            ).join('')}
          </div>
          <span style="font-size:10.5px;font-weight:800;color:#0E7A64;">Lọc cứng PII · gạ gẫm</span>
        </div>
        <div data-yw-channel-hint style="font-size:11px;color:#6A637B;font-weight:700;margin-bottom:6px;"></div>
        <div data-yw-dm-picker style="display:none;margin-bottom:6px;"></div>
        <div data-yw-chat-log style="max-height:132px;overflow-y:auto;background:#FFFDF9;border:1.5px solid #EAE2D7;border-radius:12px;padding:7px 9px;margin-bottom:7px;display:flex;flex-direction:column;gap:4px;font-size:12.5px;"></div>
        <form data-yw-chat-form style="display:flex;gap:6px;margin-bottom:6px;">
          <input type="text" data-yw-chat-input maxlength="120" placeholder="Nhắn tiếng Việt (cấm xin SĐT, địa chỉ, Zalo/FB, gạ gẫm)..." style="flex:1;padding:8px 12px;border-radius:12px;border:1.5px solid #EAE2D7;background:#FFFFFF;color:#1F1B2E;font:inherit;font-size:13px;" />
          <button type="submit" class="btn btn-sm btn-comm">Gửi</button>
        </form>
        <div data-yw-chat-warn style="display:none;margin-bottom:7px;padding:6px 10px;border-radius:10px;background:#FDECEF;border:1.5px solid #EE5270;color:#C5314E;font-size:12px;font-weight:800;"></div>
        <div data-yw-quick-wrap>
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:5px;" data-yw-chat-tabs>
            ${SAFE_CHAT_GROUPS.map(
              (g) => `<button type="button" class="yw-pill yw-btn ${g.id === activeChatGroup ? 'yw-btn-primary' : ''}" data-chat-grp="${g.id}" style="padding:3px 8px;font-size:11px;">${escapeHtml(g.label)}</button>`,
            ).join('')}
          </div>
          <div data-yw-chat-list style="display:flex;flex-direction:column;gap:5px;"></div>
        </div>
      </div>

      <!-- HUD DƯỚI: Cần gạt tròn 360° bên trái · Chat/Biểu cảm giữa · Cụm nút tròn game bên phải -->
      <div class="yw-hud-bottom">
        <div class="yw-joy-wrap">
          <div class="yw-joystick-base" data-yw-joystick role="group" aria-label="Cần gạt tròn di chuyển 360 độ">
            <span class="yw-joy-dot n"></span>
            <span class="yw-joy-dot s"></span>
            <span class="yw-joy-dot w"></span>
            <span class="yw-joy-dot e"></span>
            <div class="yw-joystick-knob" data-yw-joy-knob></div>
          </div>
        </div>

        <div class="yw-center-controls">
          <button type="button" class="yw-interact-cta" data-yw-interact-btn>${HUD_SVG.door}<span>Vào trong (E)</span></button>
          <div class="yw-emote-pop" data-yw-emote-pop>
            <button type="button" class="yw-emote-btn" data-yw-emote="wave">Vẫy tay</button>
            <button type="button" class="yw-emote-btn" data-yw-emote="dance">Nhảy múa</button>
            <button type="button" class="yw-emote-btn" data-yw-emote="heart">Thả tim</button>
            <button type="button" class="yw-emote-btn" data-yw-emote="cheer">Cổ vũ</button>
          </div>
          <div class="yw-emote-dock">
            <button type="button" class="yw-emote-btn" data-yw-chat-toggle>${HUD_SVG.chat}<span>Chat</span></button>
            <span style="width:1px;height:16px;background:rgba(58,40,50,0.14);"></span>
            <button type="button" class="yw-emote-btn" data-yw-emote-toggle>${HUD_SVG.smile}<span>Biểu cảm</span></button>
          </div>
        </div>

        <div class="yw-right-actions">
          <span class="yw-pill" data-yw-passenger-pill style="display:none;background:#FDECEF;border-color:#EE5270;color:#C5314E;"></span>
          <div class="yw-action-row">
            <button type="button" class="yw-circle-tool" data-yw-garage-quick title="Mở Gara Xe">
              <span class="yw-circle-ico">${HUD_SVG.garage}</span>
              <span class="yw-circle-lbl">Gara</span>
            </button>
            <button type="button" class="yw-circle-tool" data-yw-wardrobe-quick title="Mở Kho đồ & Nhân vật">
              <span class="yw-circle-ico">${HUD_SVG.bag}</span>
              <span class="yw-circle-lbl">Kho đồ</span>
            </button>
          </div>
          <div class="yw-action-row">
            <button type="button" class="yw-pad-circle yw-pad-jump" data-yw-action-btn title="Nhảy / Kỹ năng xe (Space)">
              <span class="yw-key-tag">Space</span>
              ${HUD_SVG.jump}
              <span data-yw-action-lbl>Nhảy</span>
            </button>
            <button type="button" class="yw-pad-circle yw-pad-mount" data-yw-mount-btn title="Lên / Xuống xe (F)">
              <span class="yw-key-tag">F</span>
              ${HUD_SVG.wheel}
              <span data-yw-mount-lbl>Lên xe</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  const hostEl = root.querySelector('[data-yw-host]') as HTMLElement;
  const canvas = root.querySelector('[data-yw-canvas]') as HTMLCanvasElement;
  const miniPortraitCanvas = root.querySelector('[data-yw-mini-portrait]') as HTMLCanvasElement | null;
  const scenePill = root.querySelector('[data-yw-scene-pill]') as HTMLElement;
  const speedPill = root.querySelector('[data-yw-speed-pill]') as HTMLElement;
  const passengerPill = root.querySelector('[data-yw-passenger-pill]') as HTMLElement;
  const mountBtn = root.querySelector('[data-yw-mount-btn]') as HTMLButtonElement;
  const actionBtn = root.querySelector('[data-yw-action-btn]') as HTMLButtonElement;
  const interactBtn = root.querySelector('[data-yw-interact-btn]') as HTMLButtonElement;
  const clockBtn = root.querySelector('[data-yw-clock]') as HTMLButtonElement;
  const weatherBtn = root.querySelector('[data-yw-weather]') as HTMLButtonElement;
  const deliveryBar = root.querySelector('[data-yw-delivery-bar]') as HTMLElement;
  const deliveryTxt = root.querySelector('[data-yw-delivery-txt]') as HTMLElement;
  const deliveryClaimBtn = root.querySelector('[data-yw-delivery-claim]') as HTMLButtonElement;
  const chatDrawer = root.querySelector('[data-yw-chat-drawer]') as HTMLElement;
  const chatList = root.querySelector('[data-yw-chat-list]') as HTMLElement;

  const refreshMiniPortrait = () => {
    if (!miniPortraitCanvas) return;
    const pctx = miniPortraitCanvas.getContext('2d');
    if (!pctx) return;
    pctx.clearRect(0, 0, miniPortraitCanvas.width, miniPortraitCanvas.height);
    drawChibiCharacter(pctx, avatar, 42, 114, {
      dir: 'down',
      pose: 'walk',
      walking: false,
      time: 0.4,
      scale: 1.38,
      hideShadow: true,
      hideProp: true,
    });
  };
  refreshMiniPortrait();

  const GENDER_CHANGE_JADE_COST = 99;
  const shuffleArr = <T,>(arr: readonly T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  let jadeBal = jade;
  const updateCoinsDisplay = (nextCoins: number) => {
    coins = nextCoins;
    const coinsPill = root.querySelector('[data-yw-coins-pill]');
    if (coinsPill) coinsPill.textContent = String(coins);
  };
  const updateJadeDisplay = (nextTotal: number, nextPaid?: number, nextLocked?: number) => {
    if (typeof nextPaid === 'number') jadePaid = nextPaid;
    if (typeof nextLocked === 'number') jadeLocked = nextLocked;
    jadeBal = typeof nextPaid === 'number' && typeof nextLocked === 'number' ? nextPaid + nextLocked : nextTotal;
    const jadePill = root.querySelector('[data-yw-jade-pill]');
    if (jadePill) jadePill.textContent = String(jadePaid);
    const lockedPill = root.querySelector('[data-yw-jade-locked-pill]');
    if (lockedPill) lockedPill.textContent = String(jadeLocked);
  };

  let adminApplied = adminKit.enabled;
  const unsubAdminSync = onSyncState(() => {
    if (adminApplied) return;
    const u = getCurrentCloudUser();
    if (!u?.email) return;
    const res = applyAdminFullKit({
      learnerName,
      email: u.email,
      accountUid: u.uid,
      ownedCosmetics,
      saveCosmetics: () => saveOwnedCosmetics(ownedCosmetics),
      vehicleOwnership,
      housingState,
      coins,
      jadePaid,
      jadeLocked,
    });
    if (!res.enabled) return;
    adminApplied = true;
    vehicleOwnership = res.vehicleOwnership;
    housingState = res.housingState;
    updateCoinsDisplay(res.coins);
    updateJadeDisplay(res.jadePaid + res.jadeLocked, res.jadePaid, res.jadeLocked);
    const badge = root.querySelector<HTMLElement>('[data-yw-admin-badge]');
    if (badge) badge.style.display = 'inline-flex';
  });

  const showWorldToast = (text: string) => {
    const t = document.createElement('div');
    t.className = 'yw-toast';
    t.textContent = text;
    root.querySelector('.yw-root')?.appendChild(t);
    window.setTimeout(() => t.remove(), 2600);
  };

  const grantWorldCoins = async (amount: number, reason: string) => {
    if (amount <= 0) return;
    if (isGuest()) {
      showWorldToast('Chế độ Khách chỉ để dạo phố! Hãy đăng nhập tài khoản để nhận Xu & lưu tiến trình nhé!');
      return;
    }
    const updated = await earnWorldCoins(amount);
    updateCoinsDisplay(getCoins(updated));
    showWorldToast(`+${amount} Xu · ${reason}`);
  };

  /** Làn 2 (N-006): Cấp thưởng Xu hoạt động World có trần ngày cứng theo uid + đồng bộ Worker KV. */
  const claimDailyWorldCoins = (key: DailyActivityKey, amount: number, reason: string): { ok: boolean; count: number; max: number } => {
    const q = consumeDailyActivityQuota(key, currentAccountUid);
    if (!q.ok) {
      showWorldToast(`Đã nhận đủ ${q.max}/${q.max} lượt thưởng hôm nay — quay lại ngày mai nhé!`);
      return { ok: false, count: q.count, max: q.max };
    }
    if (amount > 0) {
      void grantWorldCoins(amount, `${reason} (${q.count}/${q.max})`);
    }
    void getSignedInIdToken()
      .then((tok) => syncDailyActivityClaimWithServer(tok, key))
      .catch(() => {});
    return { ok: true, count: q.count, max: q.max };
  };

  const closeNpcPopup = () => {
    closeWordPopover();
    if (npcPopupEl) {
      npcPopupEl.remove();
      npcPopupEl = null;
    }
  };

  const closeModal = () => {
    closeWordPopover();
    if (previewRaf !== null) {
      cancelAnimationFrame(previewRaf);
      previewRaf = null;
    }
    if (activeModalEl) {
      activeModalEl.remove();
      activeModalEl = null;
    }
  };

  let resetJoyRef: (() => void) | null = null;
  const openModal = (html: string, wire?: (card: HTMLElement) => void) => {
    closeModal();
    closeNpcPopup();
    safeChatOpen = false;
    chatDrawer.classList.remove('is-open');
    engine.clearInputs();
    resetJoyRef?.();

    const backdrop = document.createElement('div');
    backdrop.className = 'yw-modal-backdrop';
    backdrop.innerHTML = `<div class="yw-modal-card" role="dialog" aria-modal="true">${html}</div>`;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    const card = backdrop.querySelector('.yw-modal-card') as HTMLElement;
    card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
    document.body.appendChild(backdrop);
    activeModalEl = backdrop;
    wire?.(card);
  };

  // ==================== CÁC MODAL CHỨC NĂNG (BẢN ĐỒ · 4 TIỆM · GARA · TRƯỜNG · QUÁN TRÀ SỮA · LÔI ĐÀI) ====================

  const openRacetrack = () => {
    closeModal();
    closeNpcPopup();
    if (activeRacetrackCleanup) {
      activeRacetrackCleanup();
      activeRacetrackCleanup = null;
    }
    const friendNames = loadLocalFriends().map((f) => f.name);
    activeRacetrackCleanup = mountRacetrackView({
      playerName: learnerName,
      avatar,
      ownedVehicleIds: vehicleOwnership.ownedIds,
      activeVehicleId: vehicleOwnership.activeVehicleId,
      vehicleColors: vehicleOwnership.paintColors,
      friendNames,
      accountId: currentAccountUid,
      onFinishReward: ({ mode, rank: finishRank, rewardXu, vehicleName }) => {
        const dq = claimDailyWorldCoins('racetrack_finish', rewardXu, `Đua xe Trường Đua 16.000m (${vehicleName})`);
        void getSignedInIdToken().then((tok) => {
          void recordUnifiedQuestProgress('dq_race', 1, tok, currentAccountUid);
          void recordUnifiedQuestProgress('wq_race', 1, tok, currentAccountUid);
        });
        showWorldToast(
          dq.ok
            ? `Về đích ${mode === 'time_trial' ? 'Time Trial' : `Hạng #${finishRank}`} với ${vehicleName}! (+${rewardXu} Xu)`
            : `Về đích với ${vehicleName}! (Đã nhận đủ lượt thưởng Xu đua hôm nay)`,
        );
      },
      onClose: () => {
        activeRacetrackCleanup = null;
      },
    });
  };

  const openCityMapModal = (initialTab: 'city' | 'zone' | 'district' = 'city') => {
    openThreeLevelMapModal(openModal, closeModal, {
      currentScene: engine.getScene(),
      playerX: engine.getPlayerX(),
      activeDistrictId,
      currentWaypoint: engine.getNavWaypoint(),
      autoWalking: engine.isAutoWalking(),
      initialTab,
      onSetWaypoint: (wp) => {
        engine.setNavWaypoint(wp);
        refreshMinimap();
        if (!wp) {
          showWorldToast('Đã tắt dẫn đường GPS.');
        } else if (wp.autoWalk) {
          showWorldToast(`Đang tự động đi tới ${wp.labelVi} — bấm phím di chuyển bất kỳ để dừng!`);
        } else {
          showWorldToast(`Đã bật chỉ dẫn tới ${wp.labelVi} — đi theo mũi tên sáng trên đường nhé!`);
        }
      },
      onChangeDistrict: (newDistrictId) => {
        activeDistrictId = saveActiveDistrictId(newDistrictId, currentAccountUid);
        const btn = root.querySelector('[data-yw-district-btn]');
        if (btn) btn.textContent = `Kênh ${activeDistrictId}`;
        const ch = getDistrictChannel(activeDistrictId);
        audioService.playSfx('ok');
        showWorldToast(`Đã chuyển sang ${ch.nameVi} (máy chủ chia tải)!`);
      },
    });
  };

  const openBoutiqueModal = (
    shopKind: 'shop_hair' | 'shop_fashion' | 'shop_wings' | 'shop_pet' | 'all',
    title: string,
  ) => {
    const items: CosmeticCatalogItem[] =
      shopKind === 'all'
        ? WORLD_COSMETICS.filter((c) => c.category !== 'gender')
        : WORLD_COSMETICS.filter((c) => c.shopKind === shopKind);
    const includeSets = shopKind === 'all' || shopKind === 'shop_fashion';
    const rawCats = Array.from(new Set(items.map((i) => i.category)));
    const categories: string[] = includeSets ? ['sets', ...rawCats] : rawCats;
    let activeCat: string = categories[0];
    let previewDir: FacingDir = 'down';

    const catLabels: Record<string, string> = {
      sets: '🌟 Set Đồ (8)',
      gender: 'Đổi Nam/Nữ (99 Ngọc)',
      hairStyle: 'Kiểu tóc',
      hairColor: 'Màu tóc',
      skinColor: 'Tông da',
      eyeStyle: 'Kiểu mắt',
      faceStyle: 'Kiểu mặt',
      outfit: 'Áo & Váy',
      bottom: 'Quần & Váy rời',
      shoes: 'Giày & Chân',
      hat: 'Mũ & Đầu',
      glasses: 'Kính & Mặt',
      wing: 'Phụ kiện lưng',
      aura: '✨ Hào quang (12)',
      vehicleTrail: '🌈 Vệt Chạy Xe (10)',
      prop: 'Tay trái',
      rightProp: 'Tay phải',
      twoHandProp: 'Cầm 2 tay',
      petSpecies: '10 Loài Pet',
      petSkin: 'Đồ Pet',
    };
    let previewAvatar: ChibiAvatarConfig = { ...avatar };
    let pendingBuy: CosmeticCatalogItem | null = null;
    let pendingSet: OutfitBundleSet | null = null;
    let pendingGender: AvatarGender | null = null;
    let boutiqueBusy = false;
    let shopNotice = '';

    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div>
          <h3 style="margin:0;font-size:19px;">${escapeHtml(title)}</h3>
          <div style="font-size:12.5px;color:#6A637B;">Thử miễn phí trên mẫu xoay 3 góc · Ví: <strong data-shop-coins>🎋 ${coins} Xu</strong> · <strong data-shop-jade>💎 ${jadeBal} Ngọc</strong></div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div class="yw-shop-layout">
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px;border-radius:18px;background:linear-gradient(160deg,#FFF3D6,#E3F8F3);border:1.5px solid #EAE2D7;">
          <canvas data-preview-canvas width="180" height="200" style="width:180px;height:200px;"></canvas>
          <div style="display:flex;gap:5px;">
            <button type="button" class="yw-pill yw-btn" data-pdir="down" style="padding:4px 9px;font-size:11.5px;">Trước</button>
            <button type="button" class="yw-pill yw-btn" data-pdir="right" style="padding:4px 9px;font-size:11.5px;">Ngang</button>
            <button type="button" class="yw-pill yw-btn" data-pdir="up" style="padding:4px 9px;font-size:11.5px;">Sau</button>
          </div>
          <div data-shop-buy-box style="width:100%;"></div>
        </div>
        <div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px;max-height:92px;overflow-y:auto;" data-cat-tabs></div>
          <div data-shop-notice style="display:none;margin-bottom:8px;padding:7px 11px;border-radius:10px;background:#FDECEF;border:1.5px solid #EE5270;color:#C5314E;font-size:12px;font-weight:800;"></div>
          <div class="yw-item-grid" data-cosmetic-grid style="max-height:310px;overflow-y:auto;padding-right:4px;"></div>
        </div>
      </div>
    `,
      (card) => {
        const pCanvas = card.querySelector('[data-preview-canvas]') as HTMLCanvasElement;
        const pCtx = pCanvas.getContext('2d');
        const catTabs = card.querySelector('[data-cat-tabs]') as HTMLElement;
        const grid = card.querySelector('[data-cosmetic-grid]') as HTMLElement;
        const buyBox = card.querySelector('[data-shop-buy-box]') as HTMLElement;
        const noticeEl = card.querySelector('[data-shop-notice]') as HTMLElement;
        const shopCoinsEl = card.querySelector('[data-shop-coins]') as HTMLElement;
        const shopJadeEl = card.querySelector('[data-shop-jade]') as HTMLElement | null;

        const animatePreview = (ts: number) => {
          if (!activeModalEl) return;
          if (pCtx) {
            pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
            const t = ts / 1000;
            const charX = previewDir === 'up' ? 104 : previewDir === 'right' ? 102 : 76;
            const petX = previewDir === 'up' ? 36 : previewDir === 'right' ? 40 : 144;
            const petDir: FacingDir = previewDir === 'up' ? 'up' : previewDir === 'right' ? 'right' : 'down';
            drawPetBao(pCtx, petX, 168, {
              dir: petDir,
              species: previewAvatar.petSpecies,
              skin: previewAvatar.petSkin,
              walking: false,
              time: t,
              scale: 1.15,
            });
            drawChibiCharacter(pCtx, previewAvatar, charX, 166, {
              dir: previewDir,
              pose: 'walk',
              walking: false,
              time: t,
              scale: 1.56,
            });
          }
          previewRaf = requestAnimationFrame(animatePreview);
        };
        previewRaf = requestAnimationFrame(animatePreview);

        const syncDirBtns = () => {
          card.querySelectorAll<HTMLElement>('[data-pdir]').forEach((b) => {
            b.classList.toggle('yw-btn-primary', b.dataset.pdir === previewDir);
          });
        };
        syncDirBtns();
        card.querySelectorAll<HTMLElement>('[data-pdir]').forEach((b) => {
          b.addEventListener('click', () => {
            previewDir = (b.dataset.pdir as FacingDir) ?? 'down';
            syncDirBtns();
          });
        });

        const applySlotChange = (base: ChibiAvatarConfig, cat: string, val: string): ChibiAvatarConfig => {
          const next = { ...base, [cat]: val } as ChibiAvatarConfig;
          // Chọn phụ kiện 1 tay khác 'none' -> tự gỡ đồ 2 tay để hiển thị ngay
          if ((cat === 'prop' || cat === 'rightProp') && val !== 'none') {
            next.twoHandProp = 'none';
          }
          return next;
        };

        const renderTabsAndGrid = () => {
          shopCoinsEl.textContent = `🎋 ${coins} Xu`;
          if (shopJadeEl) shopJadeEl.textContent = `💎 ${jadePaid} Ngọc · 🔒 ${jadeLocked} Ngọc Khóa`;
          if (shopNotice) {
            noticeEl.textContent = shopNotice;
            noticeEl.style.display = 'block';
          } else {
            noticeEl.style.display = 'none';
          }

          if (pendingGender) {
            const gLabel = pendingGender === 'male' ? 'Nhân vật Nam' : 'Nhân vật Nữ';
            buyBox.innerHTML = `
              <button type="button" class="btn btn-sm btn-comm" data-confirm-gender style="width:100%;justify-content:center;">
                Đổi sang ${gLabel} (${GENDER_CHANGE_JADE_COST} Ngọc nạp)
              </button>
            `;
            buyBox.querySelector<HTMLButtonElement>('[data-confirm-gender]')?.addEventListener('click', async (ev) => {
              if (boutiqueBusy || !pendingGender) return;
              // Làn 1.1 + 1.4: khóa pending TRƯỚC await chống bấm đúp + trừ 99 Ngọc nạp trực tiếp trên Worker server
              const chosenGender = pendingGender;
              pendingGender = null;
              boutiqueBusy = true;
              const btnEl = ev.currentTarget as HTMLButtonElement | null;
              if (btnEl) btnEl.disabled = true;
              try {
                if (!adminKit.enabled) {
                  const res = await purchaseSalonGenderChange(chosenGender);
                  if (!res.ok) {
                    pendingGender = chosenGender;
                    audioService.playSfx('err');
                    shopNotice = res.error ?? `Cần ${GENDER_CHANGE_JADE_COST} Ngọc nạp để đổi giới tính tại Shop Thời Trang!`;
                    renderTabsAndGrid();
                    return;
                  }
                  updateJadeDisplay(res.jade, res.jadePaid, res.jadeLocked);
                }
                const preset = presetAvatarForGender(chosenGender);
                avatar = {
                  ...avatar,
                  gender: chosenGender,
                  hairStyle: preset.hairStyle,
                };
                previewAvatar = { ...avatar };
                saveChibiAvatar(avatar);
                engine.setAvatar(avatar);
                refreshMiniPortrait();
                audioService.playSfx('ok');
                confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
                showWorldToast(
                  adminKit.enabled
                    ? `Admin Test: Đã đổi sang ${gLabel} ngay lập tức!`
                    : `Đã đổi sang ${gLabel} thành công (-${GENDER_CHANGE_JADE_COST} Ngọc nạp)!`,
                );
                shopNotice = '';
                renderTabsAndGrid();
              } finally {
                boutiqueBusy = false;
              }
            });
          } else if (pendingSet) {
            buyBox.innerHTML = `
              <button type="button" class="btn btn-sm btn-comm" data-confirm-buy-set style="width:100%;justify-content:center;">
                Mua trọn ${escapeHtml(pendingSet.nameVi)} (${pendingSet.priceXu} Xu)
              </button>
            `;
            buyBox.querySelector<HTMLButtonElement>('[data-confirm-buy-set]')?.addEventListener('click', async (ev) => {
              if (boutiqueBusy || !pendingSet) return;
              // Làn 1.4 (F-05): khóa pending TRƯỚC await chống bấm đúp trừ tiền 2 lần
              const chosenSet = pendingSet;
              pendingSet = null;
              boutiqueBusy = true;
              const btnEl = ev.currentTarget as HTMLButtonElement | null;
              if (btnEl) btnEl.disabled = true;
              try {
                const res = await spendWorldCoins(chosenSet.priceXu);
                if (!res.ok) {
                  pendingSet = chosenSet;
                  audioService.playSfx('err');
                  shopNotice = res.error ?? 'Chưa đủ Xu!';
                  renderTabsAndGrid();
                  return;
                }
                updateCoinsDisplay(res.coins);
                ownedCosmetics.add(`set:${chosenSet.id}`);
                for (const [k, v] of Object.entries(chosenSet.patch)) {
                  if (typeof v === 'string') ownedCosmetics.add(`${k}:${v}`);
                }
                saveOwnedCosmetics(ownedCosmetics);
                avatar = { ...avatar, ...chosenSet.patch };
                previewAvatar = { ...avatar };
                saveChibiAvatar(avatar);
                engine.setAvatar(avatar);
                refreshMiniPortrait();
                audioService.playSfx('ok');
                confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
                showWorldToast(`Đã sở hữu & mặc trọn ${chosenSet.nameVi}!`);
                shopNotice = '';
                renderTabsAndGrid();
              } finally {
                boutiqueBusy = false;
              }
            });
          } else if (pendingBuy) {
            buyBox.innerHTML = `
              <button type="button" class="btn btn-sm btn-comm" data-confirm-buy style="width:100%;justify-content:center;">
                Mua ${escapeHtml(pendingBuy.nameVi)} (${pendingBuy.priceXu} Xu)
              </button>
            `;
            buyBox.querySelector<HTMLButtonElement>('[data-confirm-buy]')?.addEventListener('click', async (ev) => {
              if (boutiqueBusy || !pendingBuy) return;
              // Làn 1.4 (F-05): khóa pending TRƯỚC await chống bấm đúp trừ tiền 2 lần
              const chosenItem = pendingBuy;
              pendingBuy = null;
              boutiqueBusy = true;
              const btnEl = ev.currentTarget as HTMLButtonElement | null;
              if (btnEl) btnEl.disabled = true;
              try {
                const res = await spendWorldCoins(chosenItem.priceXu);
                if (!res.ok) {
                  pendingBuy = chosenItem;
                  audioService.playSfx('err');
                  shopNotice = res.error ?? 'Chưa đủ Xu!';
                  renderTabsAndGrid();
                  return;
                }
                updateCoinsDisplay(res.coins);
                const key = `${chosenItem.category}:${chosenItem.id}`;
                ownedCosmetics.add(key);
                saveOwnedCosmetics(ownedCosmetics);
                avatar = applySlotChange(avatar, chosenItem.category, chosenItem.id);
                previewAvatar = { ...avatar };
                saveChibiAvatar(avatar);
                engine.setAvatar(avatar);
                refreshMiniPortrait();
                audioService.playSfx('ok');
                confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
                showWorldToast(`Đã mua & mặc ${chosenItem.nameVi}!`);
                shopNotice = '';
                renderTabsAndGrid();
              } finally {
                boutiqueBusy = false;
              }
            });
          } else {
            buyBox.innerHTML = `<div style="font-size:11px;color:#0E7A64;font-weight:800;text-align:center;">✓ Đang hiển thị trang bị hiện tại</div>`;
          }

          catTabs.innerHTML = categories
            .map(
              (c) => `<button type="button" class="yw-pill yw-btn ${c === activeCat ? 'yw-btn-primary' : ''}" data-pick-cat="${c}" style="padding:4px 9px;font-size:11.5px;">${escapeHtml(catLabels[c] ?? c)}</button>`,
            )
            .join('');
          catTabs.querySelectorAll<HTMLElement>('[data-pick-cat]').forEach((b) => {
            b.addEventListener('click', () => {
              activeCat = b.dataset.pickCat ?? activeCat;
              pendingBuy = null;
              pendingSet = null;
              pendingGender = null;
              shopNotice = '';
              previewAvatar = { ...avatar };
              renderTabsAndGrid();
            });
          });

          if (activeCat === 'sets') {
            grid.innerHTML = WORLD_OUTFIT_SETS.map((s) => {
              const isOwned = ownedCosmetics.has(`set:${s.id}`) || s.priceXu === 0;
              const trying = pendingSet?.id === s.id;
              return `
                <button type="button" class="yw-item-btn ${trying ? 'is-active' : ''}" data-equip-set="${escapeHtml(s.id)}" style="text-align:left;align-items:flex-start;">
                  <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
                    <span style="font-size:24px;">${s.emoji}</span>
                    <span style="font-size:10px;padding:2px 6px;border-radius:999px;background:#FFF0F4;color:#C5314E;font-weight:800;">${escapeHtml(s.tag)}</span>
                  </div>
                  <div style="font-size:12px;font-weight:800;line-height:1.2;color:#1F1B2E;">${escapeHtml(s.nameVi)}</div>
                  <div style="font-size:10.5px;color:#6A637B;line-height:1.3;">${escapeHtml(s.descVi)}</div>
                  <div style="font-size:10.5px;font-weight:800;color:${isOwned ? '#0E7A64' : '#C5314E'};">
                    ${isOwned ? '✓ Đã sở hữu · Mặc trọn bộ' : trying ? `Đang thử · ${s.priceXu} Xu` : `🎋 ${s.priceXu} Xu`}
                  </div>
                </button>
              `;
            }).join('');

            grid.querySelectorAll<HTMLElement>('[data-equip-set]').forEach((btn) => {
              btn.addEventListener('click', () => {
                const sid = btn.dataset.equipSet ?? '';
                const setItem = WORLD_OUTFIT_SETS.find((x) => x.id === sid);
                if (!setItem) return;
                const isOwned = ownedCosmetics.has(`set:${setItem.id}`) || setItem.priceXu === 0;
                shopNotice = '';
                pendingBuy = null;
                if (isOwned) {
                  pendingSet = null;
                  avatar = { ...avatar, ...setItem.patch };
                  previewAvatar = { ...avatar };
                  saveChibiAvatar(avatar);
                  engine.setAvatar(avatar);
                  refreshMiniPortrait();
                  audioService.playSfx('ok');
                  showWorldToast(`✨ Đã mặc trọn ${setItem.nameVi}!`);
                } else {
                  pendingSet = setItem;
                  previewAvatar = { ...avatar, ...setItem.patch };
                  audioService.playSfx('ok');
                }
                renderTabsAndGrid();
              });
            });
            return;
          }

          const list = items.filter((it) => it.category === activeCat);
          const currentVal = avatar[activeCat as keyof ChibiAvatarConfig];
          grid.innerHTML = list
            .map((it) => {
              const isGenderSlot = it.category === 'gender';
              const key = `${it.category}:${it.id}`;
              const isOwned = !isGenderSlot && (ownedCosmetics.has(key) || it.priceXu === 0);
              const eq = currentVal === it.id;
              const trying =
                (pendingBuy?.id === it.id && pendingBuy?.category === it.category) ||
                (isGenderSlot && pendingGender === it.id);
              const statusTxt = isGenderSlot
                ? eq
                  ? '✓ Giới tính hiện tại'
                  : trying
                    ? `Đang xem · 💎 ${GENDER_CHANGE_JADE_COST} Ngọc`
                    : `💎 Đổi (${GENDER_CHANGE_JADE_COST} Ngọc)`
                : eq
                  ? '✓ Đang mặc'
                  : isOwned
                    ? 'Đã sở hữu · Mặc'
                    : trying
                      ? `Đang thử · ${it.priceXu} Xu`
                      : `🎋 ${it.priceXu} Xu`;
              return `
                <button type="button" class="yw-item-btn ${eq || trying ? 'is-active' : ''}" data-equip-id="${escapeHtml(it.id)}">
                  ${
                    it.swatch
                      ? `<span style="width:30px;height:30px;border-radius:999px;background:${it.swatch};border:2px solid #3B2A2E;"></span>`
                      : `<span style="font-size:24px;">${it.emoji}</span>`
                  }
                  <div style="font-size:11.5px;font-weight:800;line-height:1.2;color:#1F1B2E;">${escapeHtml(it.nameVi)}</div>
                  <div class="hanzi" style="font-size:10.5px;color:#6A637B;">${escapeHtml(it.nameZh)}</div>
                  <div style="font-size:10.5px;font-weight:800;color:${eq ? '#0E7A64' : isOwned ? '#2563EB' : '#C5314E'};">
                    ${statusTxt}
                  </div>
                </button>
              `;
            })
            .join('');

          grid.querySelectorAll<HTMLElement>('[data-equip-id]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const id = btn.dataset.equipId ?? '';
              const item = list.find((x) => x.id === id);
              if (!item) return;
              shopNotice = '';
              pendingSet = null;
              if (item.category === 'gender') {
                pendingBuy = null;
                if (id === avatar.gender) {
                  pendingGender = null;
                  previewAvatar = { ...avatar };
                } else {
                  const g = id as AvatarGender;
                  const preset = presetAvatarForGender(g);
                  pendingGender = g;
                  previewAvatar = { ...avatar, gender: g, hairStyle: preset.hairStyle };
                  audioService.playSfx('ok');
                }
                renderTabsAndGrid();
                return;
              }
              pendingGender = null;
              const key = `${item.category}:${item.id}`;
              const isOwned = ownedCosmetics.has(key) || item.priceXu === 0;
              if (isOwned) {
                pendingBuy = null;
                avatar = applySlotChange(avatar, activeCat, id);
                previewAvatar = { ...avatar };
                saveChibiAvatar(avatar);
                engine.setAvatar(avatar);
                refreshMiniPortrait();
                audioService.playSfx('ok');
              } else {
                pendingBuy = item;
                previewAvatar = applySlotChange(avatar, activeCat, id);
                audioService.playSfx('ok');
              }
              renderTabsAndGrid();
            });
          });
        };

        renderTabsAndGrid();
      },
    );
  };

  const openGarageModal = (focusVehicleId?: string) => {
    let selectedId =
      focusVehicleId && WORLD_VEHICLE_BY_ID.has(focusVehicleId)
        ? focusVehicleId
        : (vehicleOwnership.activeVehicleId ?? WORLD_VEHICLES[0].id);
    let garageNotice = '';
    let garageNoticeTone: 'ok' | 'err' = 'ok';

    const renderBody = (card: HTMLElement) => {
      if (previewRaf !== null) {
        cancelAnimationFrame(previewRaf);
        previewRaf = null;
      }
      const veh = WORLD_VEHICLE_BY_ID.get(selectedId) ?? WORLD_VEHICLES[0];
      const owned = isVehicleOwned(vehicleOwnership, veh.id);
      const curColor = engine.getVehicleColor(veh.id);
      const equippedId = vehicleOwnership.activeVehicleId;
      const chromaMode = getVehicleChromaMode(veh.id);
      const chromaLabel = chromaMode === 'hue' ? 'Màu đèn Neon' : 'Màu sơn';
      const isTrangNguyen = rank.titleVi === 'Trạng Nguyên';

      const renderVehThumb = (vId: string, nameVi: string) => {
        const url = getVehicleThumbUrl(vId);
        if (url) {
          return `<img src="${url}" alt="${escapeHtml(nameVi)}" width="68" height="42" style="width:68px;height:42px;object-fit:contain;display:block;margin:0 auto 2px;" draggable="false" />`;
        }
        return `<canvas data-veh-thumb="${vId}" width="96" height="58" style="width:68px;height:42px;display:block;margin:0 auto 2px;"></canvas>`;
      };

      const buyBtnLabel =
        veh.unlockRankTitle && isTrangNguyen
          ? 'Mở khóa miễn phí (Trạng Nguyên)'
          : `Mua xe · ${formatVehiclePriceBadge(veh)}`;

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:20px;display:flex;align-items:center;gap:7px;">${renderUiIcon('garage', 'ui-garage', 20)}<span>Showroom Gara (${WORLD_VEHICLES.length} Phương Tiện)</span></h3>
            <div style="font-size:12.5px;color:#6A637B;">Đang sở hữu <strong>${vehicleOwnership.ownedIds.length}/${WORLD_VEHICLES.length}</strong> xe · Số dư: <strong>${coins.toLocaleString('vi-VN')} Xu</strong> · <strong>${jadePaid} Ngọc nạp</strong> · <strong>${jadeLocked} Ngọc Khóa</strong></div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>

        <div style="display:grid;grid-template-columns:220px 1fr;gap:12px;margin-bottom:10px;align-items:center;padding:12px;border-radius:18px;background:linear-gradient(155deg,#1E263D 0%,#2F3B5C 100%);border:2px solid #5C4033;color:#FFF;">
          <canvas data-veh-preview width="210" height="150" style="width:210px;height:150px;"></canvas>
          <div>
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">
              <span style="font-weight:800;font-size:17px;">${escapeHtml(veh.nameVi)}</span>
              ${
                veh.tier === 'legendary'
                  ? `<span style="font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;background:#F59E0B;color:#1F1B2E;">Huyền Thoại · Chỉ Ngọc nạp</span>`
                  : ''
              }
              ${
                owned
                  ? `<span style="font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;background:#10B981;color:#FFFFFF;">Đã sở hữu</span>`
                  : `<span style="font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.16);color:#FFE066;">Chưa mua</span>`
              }
            </div>
            <div style="font-size:12.5px;color:#CBD5E8;margin-top:4px;">
              Tốc độ: <strong>${veh.speedKmh} km/h</strong> · Tăng tốc: <strong>${veh.accelTierVi}</strong> · Ghế: <strong>${veh.seats} chỗ (+ Pet)</strong> · ${veh.raceEligible ? 'Đua được ở Trường Đua' : 'Phương tiện bay (không đua)'}
            </div>
            <div style="display:flex;align-items:center;gap:6px;margin-top:9px;flex-wrap:wrap;">
              <span style="display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:800;color:#FFE066;">${HUD_SVG.palette}<span>${chromaLabel}:</span></span>
              ${veh.chromaColors
                .map(
                  (c) => `<button type="button" data-paint="${c.hex}" title="${escapeHtml(c.name)}" style="width:24px;height:24px;border-radius:999px;background:${c.hex};border:${curColor === c.hex ? '3px solid #FFFFFF' : '1.5px solid #999'};cursor:pointer;"></button>`,
                )
                .join('')}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:11px;">
              ${
                owned
                  ? `
                    <button type="button" class="btn btn-sm btn-read" data-equip-veh style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.key}<span>${veh.id === equippedId ? '✓ Đang gắn phím F · Lái luôn' : 'Gắn phím F & Lái luôn'}</span></button>
                    <button type="button" class="btn btn-sm btn-comm" data-test-drive style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.flag}<span>${veh.raceEligible ? 'Ra Đường Đua Gara' : 'Bay thử tại Gara'}</span></button>
                  `
                  : `
                    <button type="button" class="btn btn-sm btn-comm" data-buy-veh style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.coin}<span>${escapeHtml(buyBtnLabel)}</span></button>
                  `
              }
            </div>
          </div>
        </div>
        ${
          garageNotice
            ? `<div style="margin-bottom:9px;padding:7px 11px;border-radius:11px;font-size:12.5px;font-weight:800;background:${garageNoticeTone === 'ok' ? '#ECFDF5' : '#FEF2F2'};border:1.5px solid ${garageNoticeTone === 'ok' ? '#10B981' : '#EF4444'};color:${garageNoticeTone === 'ok' ? '#065F46' : '#B91C1C'};">${escapeHtml(garageNotice)}</div>`
            : ''
        }

        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:7px;max-height:228px;overflow-y:auto;padding-right:4px;">
          ${WORLD_VEHICLES.map((v) => {
            const vOwned = isVehicleOwned(vehicleOwnership, v.id);
            const vEquipped = v.id === equippedId && vOwned;
            return `
            <button type="button" class="yw-item-btn ${v.id === selectedId ? 'is-active' : ''}" data-sel-veh="${v.id}" style="padding:8px;${!vOwned ? 'opacity:0.86;' : ''}">
              ${renderVehThumb(v.id, v.nameVi)}
              <div style="font-size:12px;font-weight:800;color:#352832;">${escapeHtml(v.nameVi)}</div>
              <div style="font-size:10.5px;color:#6A637B;">${v.speedKmh} km/h · ${v.seats} ghế</div>
              <div style="font-size:10px;font-weight:800;color:${vEquipped ? '#047857' : vOwned ? '#2563EB' : v.tier === 'legendary' ? '#B45309' : '#C5314E'};">
                ${vEquipped ? '✓ Đang gắn phím F' : vOwned ? '✓ Đã sở hữu' : escapeHtml(formatVehiclePriceBadge(v))}
              </div>
            </button>`;
          }).join('')}
        </div>
      `;

      // Vẽ thumbnail sprite 2D thật lên các thẻ xe chưa có file `.webp` (0 Emoji hệ thống)
      card.querySelectorAll<HTMLCanvasElement>('[data-veh-thumb]').forEach((tc) => {
        const vid = tc.dataset.vehThumb;
        const vSpec = vid ? WORLD_VEHICLE_BY_ID.get(vid) : undefined;
        const tctx = tc.getContext('2d');
        if (!vSpec || !tctx) return;
        const st = {
          time: 0.4,
          wheelAngle: 0,
          speedRatio: 0,
          boostTimer: 0,
          paintColor: engine.getVehicleColor(vSpec.id),
          night: false,
        };
        tctx.save();
        tctx.translate(48, vSpec.id === 'truc-thang' ? 54 : 50);
        const sc = vSpec.id === 'limousine' ? 0.46 : vSpec.id === 'truc-thang' ? 0.48 : 0.56;
        tctx.scale(sc, sc);
        drawWorldVehicleWheels(tctx, vSpec.id, st);
        drawWorldVehicleBack(tctx, vSpec.id, st);
        drawWorldVehicleFront(tctx, vSpec.id, st);
        tctx.restore();
      });

      const vCanvas = card.querySelector('[data-veh-preview]') as HTMLCanvasElement | null;
      const vCtx = vCanvas?.getContext('2d');
      const tickVeh = (ts: number) => {
        if (!activeModalEl || !vCtx || !vCanvas) return;
        const t = ts / 1000;
        vCtx.clearRect(0, 0, vCanvas.width, vCanvas.height);
        const vst = {
          time: t,
          wheelAngle: t * 3.2,
          speedRatio: 0.4,
          boostTimer: 0.3,
          paintColor: curColor,
          night: false,
        };
        vCtx.save();
        vCtx.translate(105, veh.id === 'truc-thang' ? 132 : 122);
        const sc = veh.id === 'limousine' ? 0.8 : veh.id === 'truc-thang' ? 0.82 : 1.02;
        vCtx.scale(sc, sc);
        const sepWheels = hasSeparateVehicleWheels(veh.id);
        const useSandwich =
          ((veh.id === 'xe-may' || veh.id === 'xe-dap-dien') && veh.riderPose === 'ride_moto') ||
          (veh.id === 'xe-dap' && veh.riderPose === 'ride_bike');
        const bob = sepWheels ? Math.sin(t * 14) * 1.35 : 0;
        if (sepWheels) drawWorldVehicleWheels(vCtx, veh.id, vst);
        vCtx.save();
        if (bob !== 0) vCtx.translate(0, bob);
        if (useSandwich) {
          drawChibiCharacter(vCtx, avatar, veh.driverSeat.x, veh.driverSeat.y, {
            dir: 'right',
            pose: veh.riderPose,
            walking: veh.riderPose === 'ride_bike',
            pedalAngle: t * 3.5,
            time: t,
            scale: veh.driverSeat.scale,
            hideShadow: true,
            hideShoes: veh.hideShoes,
            hideProp: true,
            renderLayer: 'farLimbs',
          });
        }
        drawWorldVehicleBack(vCtx, veh.id, vst);
        if (useSandwich) drawVehicleContactShadows(vCtx, veh.id);
        drawPetBao(vCtx, veh.petSeat.x, veh.petSeat.y, {
          dir: 'right',
          species: avatar.petSpecies,
          skin: avatar.petSkin,
          walking: false,
          time: t,
          onCloud: veh.petSeat.onCloud,
          scale: veh.petSeat.scale,
          hideShadow: true,
          syncToVehicle: true,
          tiltRad: veh.id === 'xe-may' ? 0.11 : 0,
        });
        drawChibiCharacter(vCtx, avatar, veh.driverSeat.x, veh.driverSeat.y, {
          dir: 'right',
          pose: veh.riderPose,
          walking: veh.riderPose === 'ride_bike',
          pedalAngle: t * 3.5,
          time: t,
          scale: veh.driverSeat.scale,
          hideShadow: true,
          hideShoes: veh.hideShoes,
          hideProp: true,
          renderLayer: useSandwich ? 'main' : 'all',
        });
        drawWorldVehicleFront(vCtx, veh.id, vst);
        vCtx.restore();
        vCtx.restore();
        previewRaf = requestAnimationFrame(tickVeh);
      };
      previewRaf = requestAnimationFrame(tickVeh);

      card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
      card.querySelectorAll<HTMLElement>('[data-sel-veh]').forEach((b) => {
        b.addEventListener('click', () => {
          selectedId = b.dataset.selVeh ?? selectedId;
          garageNotice = '';
          renderBody(card);
        });
      });
      card.querySelectorAll<HTMLElement>('[data-paint]').forEach((b) => {
        b.addEventListener('click', () => {
          const hex = b.dataset.paint;
          if (hex) {
            engine.setVehicleColor(veh.id, hex);
            vehicleOwnership = {
              ...vehicleOwnership,
              paintColors: { ...vehicleOwnership.paintColors, [veh.id]: hex },
            };
            saveVehicleOwnership(vehicleOwnership, currentAccountUid);
            renderBody(card);
          }
        });
      });
      card.querySelector('[data-buy-veh]')?.addEventListener('click', () => {
        void (async () => {
          const res = await purchaseVehicleFromShowroom(
            vehicleOwnership,
            veh.id,
            {
              spendXu: async (amt) => {
                const r = await spendWorldCoins(amt);
                if (r.ok) updateCoinsDisplay(r.coins);
                return { ok: r.ok, error: r.ok ? undefined : `Chưa đủ ${amt.toLocaleString('vi-VN')} Xu! Hiện có ${r.coins.toLocaleString('vi-VN')} Xu.` };
              },
              spendJade: async (amt, opts) => {
                const r = await spendWorldJade(amt, opts);
                if (r.ok) updateJadeDisplay(r.jade, r.jadePaid, r.jadeLocked);
                return { ok: r.ok, error: r.error };
              },
              isTrangNguyenRank: isTrangNguyen,
            },
            currentAccountUid,
          );
          if (!res.ok) {
            audioService.playSfx('err');
            garageNoticeTone = 'err';
            garageNotice = res.error ?? 'Chưa đủ Xu/Ngọc để mua xe này!';
            renderBody(card);
            return;
          }
          vehicleOwnership = res.nextState;
          engine.setOwnedVehicles(vehicleOwnership.ownedIds, vehicleOwnership.activeVehicleId);
          audioService.playSfx('ok');
          confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
          garageNoticeTone = 'ok';
          garageNotice = `Chúc mừng! Bạn đã sở hữu ${veh.nameVi} và gắn sẵn vào phím F!`;
          renderBody(card);
        })();
      });
      card.querySelector('[data-equip-veh]')?.addEventListener('click', () => {
        if (!isVehicleOwned(vehicleOwnership, veh.id)) return;
        vehicleOwnership = { ...vehicleOwnership, activeVehicleId: veh.id };
        saveVehicleOwnership(vehicleOwnership, currentAccountUid);
        engine.setOwnedVehicles(vehicleOwnership.ownedIds, veh.id);
        engine.selectVehicle(veh.id, engine.getScene().allowVehicles);
        audioService.playSfx('ok');
        closeModal();
      });
      card.querySelector('[data-test-drive]')?.addEventListener('click', () => {
        if (!isVehicleOwned(vehicleOwnership, veh.id)) return;
        closeModal();
        if (veh.raceEligible) {
          vehicleOwnership = { ...vehicleOwnership, activeVehicleId: veh.id };
          saveVehicleOwnership(vehicleOwnership, currentAccountUid);
          openRacetrack();
        } else {
          engine.launchGarageTestDrive(veh.id);
        }
      });
    };

    openModal('', renderBody);
  };

  const openBobaRoleplayModal = () => {
    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="margin:0;">🍵 Quầy Gọi Trà Sữa Ngọc Bảo</h3>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="padding:12px 14px;border-radius:14px;background:#FFF2F5;border:1.5px solid #FDECEF;margin-bottom:12px;">
        <div style="font-size:12px;font-weight:800;color:#C5314E;margin-bottom:4px;">Tiểu Linh mỉm cười chào khách:</div>
        <div style="font-size:14.5px;font-weight:800;color:#352832;">"Chào bạn! Hôm nay bạn muốn thưởng thức món trà sữa nào để cầm đi dạo phố nào?"</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button type="button" class="btn btn-soft" data-boba-ans="0" style="text-align:left;justify-content:flex-start;">
          ${HUD_SVG.propLeft} <strong>Trà Sữa Trân Châu Đường Đen — ít đường, ít đá!</strong>
        </button>
        <button type="button" class="btn btn-soft" data-boba-ans="1" style="text-align:left;justify-content:flex-start;">
          🍵 <strong>Matcha Kem Cheese Full Topping — cho mình 2 ly nhé!</strong>
        </button>
      </div>
    `,
      (card) => {
        card.querySelectorAll<HTMLElement>('[data-boba-ans]').forEach((b) => {
          b.addEventListener('click', () => {
            audioService.playSfx('ok');
            avatar = { ...avatar, prop: 'boba_tea' };
            saveChibiAvatar(avatar);
            engine.setAvatar(avatar);
            refreshMiniPortrait();
            claimDailyWorldCoins('boba_roleplay', 15, 'Gọi món tại Quán Trà Sữa');
            engine.sayPlayer(
              b.dataset.bobaAns === '0'
                ? { zh: '', py: '', vi: 'Cho tớ 1 ly trà sữa trân châu đường đen ít đường ít đá nha!' }
                : { zh: '', py: '', vi: 'Cảm ơn! Cho tớ 2 ly Matcha Kem Cheese full topping nhé!' },
            );
            closeModal();
          });
        });
      },
    );
  };

  const openArenaModal = () => {
    const left = [...ARENA_PAIRS].sort(() => Math.random() - 0.5);
    const right = [...ARENA_PAIRS].sort(() => Math.random() - 0.5);
    let pickedZh: string | null = null;
    const done = new Set<string>();

    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <h3 style="margin:0;">⚔️ Lôi Đài Hán Tự (汉字擂台)</h3>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <p style="margin:0 0 12px;font-size:13px;color:#6A637B;">Ghép nhanh 6 cặp <strong>Hán tự ↔ Nghĩa Việt</strong> trong Thành Phố Ngọc Bảo!</p>
      <div data-arena-grid style="display:grid;grid-template-columns:1fr 1fr;gap:10px;"></div>
      <div data-arena-msg style="margin-top:12px;text-align:center;font-weight:800;min-height:22px;color:#0E7A64;"></div>
    `,
      (card) => {
        const grid = card.querySelector('[data-arena-grid]') as HTMLElement;
        const msg = card.querySelector('[data-arena-msg]') as HTMLElement;
        const redraw = () => {
          grid.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${left
                .map(
                  (p) => `<button type="button" class="btn btn-sm ${done.has(p.zh) ? 'btn-read' : pickedZh === p.zh ? 'btn-comm' : 'btn-soft'}" data-azh="${p.zh}" ${done.has(p.zh) ? 'disabled' : ''}>
                    <span class="hanzi" style="font-size:17px;">${escapeHtml(p.zh)}</span>
                    <span style="font-size:11px;opacity:.75;">${escapeHtml(p.py)}</span>
                  </button>`,
                )
                .join('')}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${right
                .map(
                  (p) => `<button type="button" class="btn btn-sm ${done.has(p.zh) ? 'btn-read' : 'btn-soft'}" data-avi="${p.zh}" ${done.has(p.zh) ? 'disabled' : ''}>${escapeHtml(p.vi)}</button>`,
                )
                .join('')}
            </div>
          `;
          grid.querySelectorAll<HTMLElement>('[data-azh]').forEach((b) => {
            b.addEventListener('click', () => {
              pickedZh = b.dataset.azh ?? null;
              redraw();
            });
          });
          grid.querySelectorAll<HTMLElement>('[data-avi]').forEach((b) => {
            b.addEventListener('click', () => {
              if (!pickedZh) {
                msg.textContent = 'Hãy chọn 1 chữ Hán bên trái trước nhé!';
                return;
              }
              if (b.dataset.avi === pickedZh) {
                done.add(pickedZh);
                pickedZh = null;
                audioService.playSfx('ok');
                msg.textContent = `Chuẩn xác! (${done.size}/${ARENA_PAIRS.length})`;
                redraw();
                if (done.size === ARENA_PAIRS.length) {
                  confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
                  const ar = claimDailyWorldCoins('arena_win', 30, 'Thắng Lôi Đài Hán Tự');
                  msg.textContent = ar.ok
                    ? `Chiến thắng Võ Đường Lôi Đài Hán Tự! (+30 Xu · ${ar.count}/${ar.max} lượt hôm nay)`
                    : `Chiến thắng Lôi Đài! (Đã nhận đủ ${ar.max}/${ar.max} lượt thưởng Xu hôm nay)`;
                  engine.sayPlayer({ zh: '我赢啦！太棒了！', py: 'Wǒ yíng la! Tài bàng le!', vi: 'Tớ thắng Lôi Đài rồi!' });
                }
              } else {
                audioService.playSfx('err');
                msg.textContent = 'Chưa khớp rồi, thử lại nha!';
                pickedZh = null;
                redraw();
              }
            });
          });
        };
        redraw();
      },
    );
  };

  const persistHousingState = (next: HousingSaveData) => {
    housingState = next;
    saveHousingState(housingState);
    void getSignedInIdToken().then((tok) => {
      if (tok) void syncHousingLayoutToServer(tok, housingState);
    });
  };

  const launchHouseInterior = (visitingFriend: FriendHouseShowcase | null = null) => {
    if (activeHouseView) {
      activeHouseView.destroy();
      activeHouseView = null;
    }
    closeModal();
    activeHouseView = new HouseInteriorView(
      root,
      {
        getAvatar: () => avatar,
        getHousingState: () => housingState,
        onSaveHousingState: (st) => persistHousingState(st),
        getUnlockedFishIds: () => Object.keys(loadFishingState().dex),
        onRefundXu: (amt, reason) => {
          void grantWorldCoins(amt, reason);
        },
        onOpenWardrobe: () => {
          openBoutiqueModal('all', '👗 Tủ Đồ Trang Phục & Set Đồ (Mở từ Phòng ngủ)');
        },
        onOpenMirror: () => {
          openBoutiqueModal('shop_hair', '🪞 Gương Soi Đổi Tóc & Gương Mặt');
        },
        onOpenStudy: () => {
          activeHouseView?.destroy();
          activeHouseView = null;
          void openAcademyModal();
        },
        onOpenFurnitureShop: () => {
          openFurnitureShopModal(buildHousingModalContext());
        },
        onOpenMyHomes: () => {
          openMyHomesModal(buildHousingModalContext());
        },
        onShowToast: (msg) => showWorldToast(msg),
        onExit: () => {
          activeHouseView = null;
          if (engine.getScene().id === 'int_home') {
            engine.travelToScene('street_lakeside', 780);
          }
        },
      },
      visitingFriend,
    );
  };

  const buildHousingModalContext = (): HousingModalContext => ({
    openModal,
    closeModal,
    getCoins: () => coins,
    getJadeBreakdown: () => ({ paid: jadePaid, locked: jadeLocked, total: jadePaid + jadeLocked }),
    getIdToken: () => getSignedInIdToken(),
    spendXu: async (amount: number) => {
      const res = await spendWorldCoins(amount);
      if (res.ok) updateCoinsDisplay(res.coins);
      return res;
    },
    onSyncWalletFromServer: (w) => {
      const jp = typeof w.jadePaid === 'number' ? w.jadePaid : jadePaid;
      const jl = typeof w.jadeLocked === 'number' ? w.jadeLocked : jadeLocked;
      updateJadeDisplay(jp + jl, jp, jl);
    },
    getHousingState: () => housingState,
    onSaveHousingState: (st) => {
      persistHousingState(st);
      activeHouseView?.refresh();
    },
    onEquipHouse: (houseId: HouseStyleId) => {
      avatar = { ...avatar, houseStyle: houseId };
      saveChibiAvatar(avatar);
      engine.setAvatar(avatar);
      activeHouseView?.refresh();
    },
    onEnterMyHouse: () => launchHouseInterior(null),
    onVisitFriendHouse: (friend) => launchHouseInterior(friend),
    onGoToRealEstateStreet: () => {
      activeHouseView?.destroy();
      activeHouseView = null;
      engine.travelToScene('street_shopping', 3380);
      openRealEstateShopModal(buildHousingModalContext());
    },
    onGoToFurnitureStreet: () => {
      activeHouseView?.destroy();
      activeHouseView = null;
      engine.travelToScene('street_shopping', 3860);
      openFurnitureShopModal(buildHousingModalContext());
    },
    onShowToast: (msg) => showWorldToast(msg),
  });

  const openHomeModal = () => {
    openMyHomesModal(buildHousingModalContext());
  };

  const launchLearningRoute = (hash: string) => {
    try {
      sessionStorage.setItem('yubao-return-world', '1');
    } catch {
      // Bỏ qua
    }
    closeModal();
    window.location.hash = hash;
  };

  /** Bảng Học Viện Tiếng Trung chuẩn Yubao World 2D (chỉ dùng lõi giáo trình 4 Cấp · 28 Chủ Đề, bỏ hoàn toàn trang hành trình 34 thành phố cũ). */
  const openAcademyModal = async () => {
    const [curriculum, cards] = await Promise.all([loadCurriculum(), getAllCards()]);
    const completedSet = new Set(progress.completedLessons);
    const dueCount = filterQueue(cards, 'due').length;
    const mistakeCount = getMistakeCount();

    const allTopics: TopicMeta[] = curriculum.stages.flatMap((s) => s.topics);
    const isTopicDone = (t: TopicMeta) =>
      t.lessonIds.length > 0 && t.lessonIds.every((id) => completedSet.has(id));
    const doneTopicsCount = allTopics.filter(isTopicDone).length;
    const currentTopic: TopicMeta = allTopics.find((t) => !isTopicDone(t)) ?? allTopics[0];

    const routeForLesson = (l: LessonItem): string => {
      if (l.type === 'giao-tiep') return `#/lesson/${l.id}`;
      if (l.type === 'nghe') return `#/listening/${l.id}`;
      if (l.type === 'viet') return `#/writing/${l.id}`;
      if (l.type === 'doc') return `#/reading/${l.readingId ?? 'r-t1'}`;
      return `#/stage-test/${l.id}`;
    };

    const skillBadge = (type: LessonItem['type']): { icon: string; label: string; cls: string } => {
      if (type === 'giao-tiep') return { icon: '💬', label: 'Giao tiếp & Từ mới', cls: 'btn-comm' };
      if (type === 'nghe') return { icon: '🎧', label: 'Luyện nghe', cls: 'btn-listen' };
      if (type === 'viet') return { icon: '✍️', label: 'Viết chữ Hán', cls: 'btn-write' };
      if (type === 'doc') return { icon: '📖', label: 'Đọc hiểu', cls: 'btn-read' };
      return { icon: '🏆', label: 'Kiểm tra cấp', cls: 'btn-vocab' };
    };

    const stageCache = new Map<number, LessonItem[]>();
    const getStageLessons = async (stageId: number): Promise<LessonItem[]> => {
      if (!stageCache.has(stageId)) {
        const bundle = await loadStageBundle(stageId);
        stageCache.set(stageId, bundle.lessons);
      }
      return stageCache.get(stageId) ?? [];
    };

    const curStageLessons = await getStageLessons(currentTopic.stage);
    const curLessonMap = new Map(curStageLessons.map((l) => [l.id, l]));
    const curPlayable = currentTopic.lessonIds
      .map((id) => curLessonMap.get(id))
      .filter((l): l is LessonItem => !!l && l.type !== 'stage-test');
    const nextLesson = curPlayable.find((l) => !completedSet.has(l.id)) ?? curPlayable[0];
    const quickStartRoute = nextLesson ? routeForLesson(nextLesson) : '#/review';
    const quickListen = curPlayable.find((l) => l.type === 'nghe');
    const quickWrite = curPlayable.find((l) => l.type === 'viet');
    const quickRead = curPlayable.find((l) => l.type === 'doc');

    let activeStageId = currentTopic.stage;
    let selectedTopicId: number | null = currentTopic.id;

    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:10px;">
        <div>
          <h3 style="margin:0;font-size:20px;">🏫 Học Viện Tiếng Trung Ngọc Bảo (玉宝中文学院)</h3>
          <div style="font-size:12.5px;color:#6A637B;">Vào thẳng bài học lõi ngay trong Thành Phố — học xong nhận <strong>Xu</strong> và quay về phố ngay lập tức!</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>

      <!-- Thẻ Nhân vật Chibi 2D + Bài học tiếp theo -->
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:14px;border-radius:18px;background:linear-gradient(135deg,#FFF3DC 0%,#FDECEF 52%,#E3F8F3 100%);border:2px solid #EAE2D7;margin-bottom:14px;">
        <canvas data-academy-avatar width="128" height="110" style="width:128px;height:110px;flex:none;"></canvas>
        <div style="flex:1;min-width:210px;">
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
            <span class="yw-pill" style="padding:3px 9px;font-size:11.5px;background:${rank.bg};color:${rank.color};">${rank.badgeEmoji} ${escapeHtml(rank.titleVi)}</span>
            <span class="yw-pill" style="padding:3px 9px;font-size:11.5px;">🔥 ${progress.streak} ngày</span>
            <span class="yw-pill" style="padding:3px 9px;font-size:11.5px;">📚 ${doneTopicsCount}/${allTopics.length} chủ đề</span>
          </div>
          <div style="font-weight:800;font-size:18px;color:#1F1B2E;">
            Chủ đề ${currentTopic.id}/${allTopics.length} · ${escapeHtml(currentTopic.title)}
          </div>
          <div style="font-size:13px;color:#6A637B;margin-bottom:10px;">
            ${escapeHtml(nextLesson ? `Bài tiếp theo: ${nextLesson.title}` : currentTopic.subtitle)} · Hoàn thành nhận học bổng <strong>+Xu</strong>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-comm" data-ac-go="#/duo/unit/${currentTopic.id}">⚡ Học Nhanh 3 Phút</button>
            <button type="button" class="btn btn-sm btn-read" data-ac-go="#/path">🗺️ Lộ Trình Path</button>
            <button type="button" class="btn btn-sm btn-listen" data-ac-go="${escapeHtml(quickStartRoute)}">▶ Bài chuyên sâu</button>
            <button type="button" class="btn btn-sm btn-vocab" data-ac-arena>⚔️ Lôi Đài</button>
          </div>
        </div>
      </div>

      <!-- 4 Chế độ đặc trưng chuẩn Duolingo -->
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px;">
        <button type="button" class="yw-item-btn" data-ac-go="#/path" style="padding:8px;background:#ECFDF5;border-color:#16A34A;">
          <span style="font-size:19px;">🗺️</span>
          <span style="font-size:11.5px;font-weight:800;color:#166534;">Lộ Trình Path</span>
        </button>
        <button type="button" class="yw-item-btn" data-ac-go="#/pinyin-lab" style="padding:8px;background:#E0F2FE;border-color:#0284C7;">
          <span style="font-size:19px;">🔤</span>
          <span style="font-size:11.5px;font-weight:800;color:#075985;">Pinyin & 4 Thanh</span>
        </button>
        <button type="button" class="yw-item-btn" data-ac-go="#/match-madness" style="padding:8px;background:#F3E8FF;border-color:#7C3AED;">
          <span style="font-size:19px;">⚡</span>
          <span style="font-size:11.5px;font-weight:800;color:#5B21B6;">Ghép Cặp 60s</span>
        </button>
        <button type="button" class="yw-item-btn" data-ac-go="#/duo/mistakes" style="padding:8px;background:#FFF1F2;border-color:#E11D48;">
          <span style="font-size:19px;">🎯</span>
          <span style="font-size:11.5px;font-weight:800;color:#9F1239;">Sửa Lỗi (${mistakeCount})</span>
        </button>
      </div>

      <!-- 4 Phòng kỹ năng nhanh + Ôn FSRS -->
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px;">
        <button type="button" class="yw-item-btn" data-ac-go="#/speaking" style="padding:8px;">
          <span style="font-size:19px;">🗣️</span>
          <span style="font-size:11.5px;font-weight:800;">Luyện Nói</span>
        </button>
        <button type="button" class="yw-item-btn" data-ac-go="${escapeHtml(quickListen ? routeForLesson(quickListen) : '#/listening/t1-nghe')}" style="padding:8px;">
          <span style="font-size:19px;">🎧</span>
          <span style="font-size:11.5px;font-weight:800;">Luyện Nghe</span>
        </button>
        <button type="button" class="yw-item-btn" data-ac-go="${escapeHtml(quickWrite ? routeForLesson(quickWrite) : '#/writing/t1-viet')}" style="padding:8px;">
          <span style="font-size:19px;">✍️</span>
          <span style="font-size:11.5px;font-weight:800;">Viết Chữ Hán</span>
        </button>
        <button type="button" class="yw-item-btn" data-ac-go="${escapeHtml(quickRead ? routeForLesson(quickRead) : '#/reading/r-t1')}" style="padding:8px;">
          <span style="font-size:19px;">📖</span>
          <span style="font-size:11.5px;font-weight:800;">Đọc Hiểu</span>
        </button>
        <button type="button" class="yw-item-btn" data-ac-go="#/review" style="padding:8px;">
          <span style="font-size:19px;">🧠</span>
          <span style="font-size:11.5px;font-weight:800;">Ôn FSRS (${dueCount})</span>
        </button>
      </div>

      <!-- Chương trình 4 Cấp Học · 28 Chủ Đề (chọn chủ đề mở bài học ngay tại đây) -->
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
        <div style="font-weight:800;font-size:14px;">📚 Giáo trình 4 Cấp Học · ${allTopics.length} Chủ Đề:</div>
        <div data-ac-stage-test></div>
      </div>
      <div data-ac-stages style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;"></div>
      <div data-ac-topics style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;margin-bottom:12px;"></div>
      <div data-ac-lessons></div>
    `,
      (card) => {
        const avCanvas = card.querySelector('[data-academy-avatar]') as HTMLCanvasElement;
        const avCtx = avCanvas.getContext('2d');
        const animateAv = (ts: number) => {
          if (!activeModalEl) return;
          if (avCtx) {
            avCtx.clearRect(0, 0, avCanvas.width, avCanvas.height);
            drawChibiCharacter(avCtx, avatar, 48, 98, { dir: 'down', pose: 'walk', walking: false, time: ts / 1000, scale: 1.05 });
            drawPetBao(avCtx, 96, 100, { dir: 'down', species: avatar.petSpecies, skin: avatar.petSkin, walking: false, time: ts / 1000, scale: 0.95 });
          }
          previewRaf = requestAnimationFrame(animateAv);
        };
        previewRaf = requestAnimationFrame(animateAv);

        card.querySelectorAll<HTMLElement>('[data-ac-go]').forEach((b) => {
          b.addEventListener('click', () => {
            const h = b.dataset.acGo;
            if (h) launchLearningRoute(h);
          });
        });
        card.querySelector('[data-ac-arena]')?.addEventListener('click', openArenaModal);

        const stagesEl = card.querySelector('[data-ac-stages]') as HTMLElement;
        const stageTestEl = card.querySelector('[data-ac-stage-test]') as HTMLElement;
        const topicsEl = card.querySelector('[data-ac-topics]') as HTMLElement;
        const lessonsEl = card.querySelector('[data-ac-lessons]') as HTMLElement;

        const renderTopicLessons = async (topic: TopicMeta) => {
          lessonsEl.innerHTML = `<div style="padding:12px;border-radius:14px;background:#FFF9EE;border:1.5px solid #EAE2D7;font-size:13px;color:#6A637B;">Đang mở danh sách bài học Chủ đề ${topic.id}…</div>`;
          const stageLessons = await getStageLessons(topic.stage);
          if (!activeModalEl) return;
          const byId = new Map(stageLessons.map((l) => [l.id, l]));
          const playable = topic.lessonIds
            .map((id) => byId.get(id))
            .filter((l): l is LessonItem => !!l && l.type !== 'stage-test');
          const gtLesson = playable.find((l) => l.type === 'giao-tiep');

          lessonsEl.innerHTML = `
            <div style="padding:14px;border-radius:16px;background:#FFFBF3;border:2px solid #EAE2D7;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
                <div>
                  <div style="font-size:11.5px;font-weight:800;color:#C5314E;">CHỦ ĐỀ ${topic.id}/${allTopics.length} · CẤP ${topic.stage}</div>
                  <div style="font-weight:800;font-size:16px;color:#1F1B2E;">${escapeHtml(topic.title)}</div>
                  <div style="font-size:12px;color:#6A637B;">${escapeHtml(topic.subtitle)}</div>
                </div>
                ${
                  gtLesson
                    ? `<button type="button" class="btn btn-sm btn-soft" data-ac-lesson-go="#/dialogue/${escapeHtml(gtLesson.id)}">🗣️ Hội thoại riêng</button>`
                    : ''
                }
              </div>
              <div style="display:flex;flex-direction:column;gap:7px;">
                ${playable
                  .map((lesson) => {
                    const meta = skillBadge(lesson.type);
                    const done = completedSet.has(lesson.id);
                    const coinBonus = lesson.coinReward ?? (lesson.type === 'giao-tiep' ? 40 : 30);
                    return `
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border-radius:12px;background:#FFFFFF;border:1.5px solid ${done ? '#86EFAC' : '#EAE2D7'};">
                        <div style="min-width:0;flex:1;">
                          <div style="font-weight:800;font-size:13.5px;color:#1F1B2E;">${meta.icon} ${escapeHtml(meta.label)} — ${escapeHtml(lesson.title)}</div>
                          <div style="font-size:11.5px;color:#6A637B;font-weight:700;">+${lesson.xp} XP · +${coinBonus} Xu ${done ? '· ✅ Đã xong' : ''}</div>
                        </div>
                        <button type="button" class="btn btn-sm ${meta.cls}" data-ac-lesson-go="${escapeHtml(routeForLesson(lesson))}">
                          ${done ? 'Học lại' : '▶ Vào học'}
                        </button>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
          `;
          lessonsEl.querySelectorAll<HTMLElement>('[data-ac-lesson-go]').forEach((b) => {
            b.addEventListener('click', () => {
              const h = b.dataset.acLessonGo;
              if (h) launchLearningRoute(h);
            });
          });
        };

        const renderStageTopics = () => {
          const stage = curriculum.stages.find((s) => s.id === activeStageId) ?? curriculum.stages[0];
          stagesEl.innerHTML = curriculum.stages
            .map(
              (s) => `<button type="button" class="yw-pill yw-btn ${s.id === stage.id ? 'yw-btn-primary' : ''}" data-pick-stage="${s.id}" style="padding:5px 11px;font-size:12px;">Cấp ${s.id} · ${escapeHtml(s.title)}</button>`,
            )
            .join('');
          stagesEl.querySelectorAll<HTMLElement>('[data-pick-stage]').forEach((b) => {
            b.addEventListener('click', () => {
              activeStageId = Number(b.dataset.pickStage ?? 1);
              const nextStage = curriculum.stages.find((s) => s.id === activeStageId);
              selectedTopicId = nextStage?.topics[0]?.id ?? selectedTopicId;
              renderStageTopics();
            });
          });

          stageTestEl.innerHTML = stage.stageTestId
            ? `<button type="button" class="btn btn-sm btn-vocab" data-ac-test="#/stage-test/${escapeHtml(stage.stageTestId)}" style="padding:4px 10px;font-size:11.5px;">🏆 Thi tổng hợp Cấp ${stage.id}</button>`
            : '';
          stageTestEl.querySelector<HTMLElement>('[data-ac-test]')?.addEventListener('click', (e) => {
            const h = (e.currentTarget as HTMLElement).dataset.acTest;
            if (h) launchLearningRoute(h);
          });

          topicsEl.innerHTML = stage.topics
            .map((t) => {
              const done = isTopicDone(t);
              const doneCnt = t.lessonIds.filter((id) => completedSet.has(id)).length;
              const isSelected = t.id === selectedTopicId;
              const isCur = t.id === currentTopic.id;
              return `
                <button type="button" class="yw-item-btn ${isSelected ? 'is-active' : ''}" data-pick-topic="${t.id}" style="align-items:flex-start;text-align:left;padding:10px;border-width:2px;">
                  <div style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:6px;margin-bottom:3px;">
                    <span style="font-size:11px;font-weight:800;color:${done ? '#0E7A64' : isCur ? '#C5314E' : '#6A637B'};">
                      ${done ? '✅ Đã xong' : isCur ? '⭐ Đang học' : `Chủ đề ${t.id}`}
                    </span>
                    <span style="font-size:10.5px;font-weight:800;color:#6A637B;">${doneCnt}/${t.lessonIds.length} bài</span>
                  </div>
                  <div style="font-weight:800;font-size:13px;color:#1F1B2E;line-height:1.3;">${escapeHtml(t.title)}</div>
                  <div style="font-size:11px;color:#6A637B;line-height:1.35;margin-top:2px;">${escapeHtml(t.subtitle)}</div>
                </button>
              `;
            })
            .join('');

          topicsEl.querySelectorAll<HTMLElement>('[data-pick-topic]').forEach((b) => {
            b.addEventListener('click', () => {
              selectedTopicId = Number(b.dataset.pickTopic ?? stage.topics[0]?.id ?? 1);
              renderStageTopics();
            });
          });

          const chosen = stage.topics.find((t) => t.id === selectedTopicId) ?? stage.topics[0];
          if (chosen) {
            selectedTopicId = chosen.id;
            void renderTopicLessons(chosen);
          }
        };
        renderStageTopics();
      },
    );
  };

  // === TRẠNG THÁI KHO VẬT PHẨM & CHĂM SÓC PET (10 LOÀI · ĐỘ NO · ĐIỂM THÂN THIẾT · THOẠI TIẾNG VIỆT) ===
  let petState: PetCareState = loadPetCareState(currentAccountUid);
  const savePetState = () => {
    savePetCareState(petState, currentAccountUid);
  };

  const syncDeliveryBar = () => {
    if (!activeDelivery) {
      deliveryBar.style.display = 'none';
      return;
    }
    const arrived = engine.getScene().id === activeDelivery.targetScene;
    deliveryBar.style.display = 'inline-flex';
    deliveryTxt.innerHTML = arrived
      ? `✅ Đã tới <strong>${escapeHtml(activeDelivery.targetNameVi)}</strong>! Giao <span class="hanzi">${escapeHtml(activeDelivery.itemZh)}</span>!`
      : `📦 Giao <span class="hanzi" style="color:#C5314E;">${escapeHtml(activeDelivery.itemZh)}</span> (${escapeHtml(activeDelivery.itemVi)}) → <strong>${escapeHtml(activeDelivery.targetNameVi)}</strong>`;
    deliveryClaimBtn.style.display = arrived ? 'inline-flex' : 'none';
  };

  /** 🚌 TÍNH NĂNG MỚI 1: Tour Du Hành 34 Thành Phố & Sổ Hộ Chiếu Con Dấu */
  const openTourBusModal = () => {
    const allPlaces = JOURNEY_LEGS.flatMap((leg, legIdx) =>
      leg.places.map((place, pIdx) => ({ place, legTitle: leg.title, day: legIdx * 5 + pIdx + 1 })),
    );
    let selectedSlug = allPlaces[0].place.sceneSlug;

    const drawTour = (card: HTMLElement) => {
      const cur = allPlaces.find((p) => p.place.sceneSlug === selectedSlug) ?? allPlaces[0];
      const stamped = passportStamps.has(cur.place.sceneSlug);

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:20px;">🚌 Xe Buýt Du Lịch · Hành Trình 34 Địa Danh</h3>
            <div style="font-size:12.5px;color:#6A637B;">Lên xe cùng Bác Tài Cáo A Ly ngắm cảnh thật & đóng <strong>Con Dấu Hộ Chiếu (${passportStamps.size}/34)</strong>!</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>

        <div style="position:relative;border-radius:18px;overflow:hidden;border:2px solid #EAE2D7;margin-bottom:12px;background:#1F1B2E;">
          <img src="${sceneUrl(cur.place)}" alt="${escapeHtml(cur.place.name)}" style="width:100%;height:190px;object-fit:cover;display:block;" />
          ${
            stamped
              ? `<div style="position:absolute;top:12px;right:12px;padding:6px 12px;border-radius:12px;background:rgba(238,82,112,0.92);color:#FFF;font-weight:800;font-size:12px;transform:rotate(6deg);border:2px dashed #FFE066;">✓ ĐÃ ĐÓNG MỘC HỘ CHIẾU</div>`
              : ''
          }
          <div style="padding:12px 14px;background:#FFFBF3;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div>
                <div style="font-weight:800;font-size:17px;">📍 ${escapeHtml(cur.place.name)} <span style="font-size:12px;color:#6A637B;">(${escapeHtml(cur.legTitle)})</span></div>
                <div style="font-size:12.5px;color:#6A637B;margin-top:3px;line-height:1.45;">${escapeHtml(cur.place.intro)}</div>
              </div>
              <button type="button" class="btn btn-sm ${stamped ? 'btn-read' : 'btn-comm'}" data-stamp-city>
                ${stamped ? '📸 Check-in lại' : '🔖 Đóng mộc Hộ chiếu (+10 EXP Pet)'}
              </button>
            </div>
          </div>
        </div>

        <div style="font-weight:800;font-size:13px;margin-bottom:6px;">Chọn điểm dừng trên chuyến Tour 34 thành phố:</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:6px;max-height:190px;overflow-y:auto;">
          ${allPlaces
            .map((p) => {
              const isSt = passportStamps.has(p.place.sceneSlug);
              return `
                <button type="button" class="yw-item-btn ${p.place.sceneSlug === selectedSlug ? 'is-active' : ''}" data-tour-slug="${p.place.sceneSlug}" style="padding:6px;">
                  <img src="${sceneThumbUrl(p.place)}" alt="${escapeHtml(p.place.name)}" loading="lazy" style="width:100%;height:44px;object-fit:cover;border-radius:8px;" />
                  <div style="font-size:11.5px;font-weight:800;color:#1F1B2E;">${isSt ? '🔖 ' : ''}${escapeHtml(p.place.name)}</div>
                </button>`;
            })
            .join('')}
        </div>
      `;

      card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
      card.querySelectorAll<HTMLElement>('[data-tour-slug]').forEach((b) => {
        b.addEventListener('click', () => {
          selectedSlug = b.dataset.tourSlug ?? selectedSlug;
          drawTour(card);
        });
      });
      card.querySelector('[data-stamp-city]')?.addEventListener('click', () => {
        const isFirstStamp = !passportStamps.has(cur.place.sceneSlug);
        if (!isFirstStamp) {
          showWorldToast(`Bạn đã đóng mộc Hộ chiếu tại ${cur.place.name} rồi!`);
          return;
        }
        // Làn 2 (N-040): Chỉ đóng mộc & thưởng +10 EXP Pet + 15 Xu ĐÚNG 1 LẦN duy nhất cho mỗi địa danh!
        passportStamps.add(cur.place.sceneSlug);
        savePassportStamps(passportStamps);
        petState.exp += 10;
        if (petState.exp >= 100) {
          petState.level++;
          petState.exp -= 100;
        }
        savePetState();
        audioService.playSfx('ok');
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
        void grantWorldCoins(15, `Đóng mộc Hộ chiếu ${cur.place.name}`);
        engine.sayPlayer({ zh: '', py: '', vi: `Vừa đóng mộc Hộ chiếu tại ${cur.place.name} (+15 Xu & +10 EXP Pet)!` });
        drawTour(card);
      });
    };

    openModal('', drawTour);
  };

  /** 📮 TÍNH NĂNG MỚI 2: Bưu Điện Giao Hàng Shipper (Lý do thực chiến để lái xe nhanh!) */
  const openDeliveryPostModal = () => {
    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-size:20px;">📮 Bưu Điện Giao Hàng Ngọc Bảo</h3>
          <div style="font-size:12.5px;color:#6A637B;">Nhận đơn → lên xe chạy sang đúng Quận đích để giao hàng nhận Xu! (Đã giao: <strong>${petState.deliveriesDone}</strong> đơn)</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;">
        ${DELIVERY_ORDERS.map(
          (o) => `
          <div style="padding:12px;border-radius:16px;background:#FFFFFF;border:2px solid ${activeDelivery?.id === o.id ? '#15B89A' : '#EAE2D7'};">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:15.5px;font-weight:800;color:#C5314E;">📦 ${escapeHtml(o.itemVi)}</span>
              <span class="yw-pill" style="padding:2px 8px;font-size:11.5px;background:#FEF7DE;">+${o.rewardXu} Xu</span>
            </div>
            <div style="font-size:12.5px;font-weight:700;color:#1F1B2E;margin:6px 0 8px;">
              📍 Giao tới: <strong>${escapeHtml(o.targetNameVi)}</strong>
            </div>
            <button type="button" class="btn btn-sm ${activeDelivery?.id === o.id ? 'btn-read' : 'btn-comm'}" data-accept-ord="${o.id}" style="width:100%;">
              ${activeDelivery?.id === o.id ? '✓ Đang giao đơn này' : '🛵 Nhận đơn & Lên xe giao ngay!'}
            </button>
          </div>`,
        ).join('')}
      </div>
    `,
      (card) => {
        card.querySelectorAll<HTMLElement>('[data-accept-ord]').forEach((b) => {
          b.addEventListener('click', () => {
            const ord = DELIVERY_ORDERS.find((x) => x.id === b.dataset.acceptOrd);
            if (!ord) return;
            activeDelivery = ord;
            syncDeliveryBar();
            audioService.playSfx('ok');
            closeModal();
            engine.sayPlayer({
              zh: '',
              py: '',
              vi: `Xuất phát giao ${ord.itemVi} tới ${ord.targetNameVi}!`,
            });
          });
        });
      },
    );
  };

  /** 🎣 KHU CÂU CÁ HÁN TỰ TOP-DOWN RỘNG LỚN (Ao Sen Hồ Tây · Bến Sông · Vịnh Biển Bắc Minh) */
  const openFishingZone = (initialZone: FishZone = 'west_lake') => {
    closeModal();
    closeNpcPopup();
    if (activeFishingCleanup) activeFishingCleanup();
    activeFishingCleanup = openFishingZoneView(root, {
      initialZone,
      avatar,
      playerName: learnerName,
      night: engine.isNightLike(),
      onExit: (w) => {
        activeFishingCleanup = null;
        updateCoinsDisplay(w.coins);
        updateJadeDisplay(w.jadePaid + w.jadeLocked, w.jadePaid, w.jadeLocked);
      },
    });
  };

  /** 🎓 TÍNH NĂNG MỚI 4: Sân Huấn Luyện Pet (Nuôi cấp Lv.1..20 · Cho ăn Măng/Cá · Dạy kỹ năng!) */
  const openPetTrainingModal = () => {
    const trainQuestions = [
      { zh: '坐下', py: 'zuò xià', vi: 'Ngồi xuống', opts: ['Ngồi xuống', 'Bay lên', 'Đi ngủ'] },
      { zh: '你好', py: 'nǐ hǎo', vi: 'Xin chào', opts: ['Tạm biệt', 'Xin chào', 'Cảm ơn'] },
      { zh: '加油', py: 'jiā yóu', vi: 'Cố lên', opts: ['Cố lên', 'Đói bụng', 'Rất nhanh'] },
    ];
    let qIdx = 0;
    let trainMsg = 'Cho Pet ăn Măng/Cá hoặc dạy khẩu lệnh tiếng Trung để tăng EXP lên cấp!';

    const drawTrain = (card: HTMLElement) => {
      const q = trainQuestions[qIdx % trainQuestions.length];
      const skillText =
        petState.level >= 5
          ? '⭐ Đã thành thạo: Ngồi ngoan · Vẫy tay · Cổ vũ tiếng Trung!'
          : petState.level >= 3
            ? '✨ Đã học: Ngồi ngoan · Vẫy tay (Lv.5 mở Cổ vũ)'
            : '🌱 Đã học: Bám theo & Ngồi trong xe (Lv.3 mở Vẫy tay)';

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:20px;">🎓 Sân Huấn Luyện Thú Cưng (宠物训练场)</h3>
            <div style="font-size:12.5px;color:#6A637B;">Chăm sóc & huấn luyện Pet Bao đồng hành lên cấp cao hơn!</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <div class="yw-shop-layout">
          <div style="text-align:center;padding:12px;border-radius:18px;background:linear-gradient(160deg,#E3F8F3,#FFF6DB);border:1.5px solid #EAE2D7;">
            <canvas data-pet-train-cv width="160" height="140" style="width:160px;height:140px;"></canvas>
            <div style="font-weight:800;font-size:16px;">Pet Đồng Hành · Lv.${petState.level}</div>
            <div style="font-size:11.5px;color:#0E7A64;font-weight:700;margin-top:2px;">EXP: ${petState.exp}/100 · No: ${petState.hunger}% · Vui: ${petState.mood}%</div>
            <div style="font-size:11.5px;color:${computeAffectionTier(petState.affection).color};font-weight:800;margin-top:2px;">Thân thiết: ${petState.affection} (${escapeHtml(computeAffectionTier(petState.affection).titleVi)})</div>
            <div style="height:8px;border-radius:999px;background:#E6DDD0;overflow:hidden;margin:6px 0;">
              <div style="height:100%;width:${Math.min(100, petState.exp)}%;background:#15B89A;"></div>
            </div>
            <div style="font-size:11px;color:#6A637B;">${skillText}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div style="padding:10px 12px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;">
              <div style="font-weight:800;font-size:13.5px;margin-bottom:6px;">Chăm sóc & Cho Pet ăn:</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button type="button" class="btn btn-sm btn-read" data-feed-bamboo ${petState.bambooCount <= 0 ? 'disabled' : ''}>Măng tre (${petState.bambooCount}) · +25 EXP</button>
                <button type="button" class="btn btn-sm btn-vocab" data-feed-fish ${petState.fishCount <= 0 ? 'disabled' : ''}>Cá Hồ Tây (${petState.fishCount}) · +35 EXP</button>
                <button type="button" class="btn btn-sm btn-comm" data-pet-cuddle>Vuốt ve (+12 Thân thiết)</button>
              </div>
            </div>
            <div style="padding:10px 12px;border-radius:14px;background:#FFF7EB;border:1.5px solid #F5C443;">
              <div style="font-weight:800;font-size:13.5px;margin-bottom:4px;">🗣️ Dạy khẩu lệnh tiếng Trung (+30 EXP):</div>
              <div style="margin-bottom:8px;"><span class="hanzi" style="font-size:24px;font-weight:800;">${escapeHtml(q.zh)}</span> <span style="font-size:13px;color:#6A637B;">(${escapeHtml(q.py)}) nghĩa là gì?</span></div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                ${shuffleArr(q.opts).map((o) => `<button type="button" class="btn btn-sm btn-soft" data-train-ans="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join('')}
              </div>
            </div>
            <div style="font-size:12.5px;font-weight:800;color:#0E7A64;">${escapeHtml(trainMsg)}</div>
          </div>
        </div>
      `;

      const cv = card.querySelector('[data-pet-train-cv]') as HTMLCanvasElement;
      const c2 = cv.getContext('2d');
      const anim = (ts: number) => {
        if (!activeModalEl) return;
        if (c2) {
          c2.clearRect(0, 0, cv.width, cv.height);
          drawPetBao(c2, 80, 122, { dir: 'down', species: avatar.petSpecies, skin: avatar.petSkin, walking: true, time: ts / 1000, scale: 2.0 });
        }
        previewRaf = requestAnimationFrame(anim);
      };
      if (previewRaf !== null) cancelAnimationFrame(previewRaf);
      previewRaf = requestAnimationFrame(anim);

      const grantPetExp = (amount: number, msg: string) => {
        petState.exp += amount;
        petState.hunger = Math.min(100, petState.hunger + 15);
        petState.mood = Math.min(100, petState.mood + 10);
        petState.affection = Math.min(1000, petState.affection + 18);
        if (petState.exp >= 100) {
          petState.level++;
          petState.exp -= 100;
          confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
          trainMsg = `CHÚC MỪNG! Pet vừa lên Cấp Lv.${petState.level}!`;
        } else {
          trainMsg = msg;
        }
        savePetState();
        void getSignedInIdToken().then((tok) => recordUnifiedQuestProgress('dq_pet', 1, tok, currentAccountUid));
        engine.showPetSpeech(pickPetVietnameseSpeech(avatar.petSpecies, petState));
        audioService.playSfx('ok');
        drawTrain(card);
      };

      card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
      card.querySelector('[data-pet-cuddle]')?.addEventListener('click', () => {
        petState = cuddlePetCare(petState);
        savePetState();
        void getSignedInIdToken().then((tok) => recordUnifiedQuestProgress('dq_pet', 1, tok, currentAccountUid));
        const line = pickPetVietnameseSpeech(avatar.petSpecies, petState);
        engine.showPetSpeech(line);
        trainMsg = `Pet vui vẻ (+12 Thân thiết): "${line}"`;
        audioService.playSfx('ok');
        drawTrain(card);
      });
      card.querySelector('[data-feed-bamboo]')?.addEventListener('click', () => {
        if (petState.bambooCount <= 0) return;
        petState.bambooCount--;
        grantPetExp(25, '🎋 Pet Bao ăn măng ngon lành! (+25 EXP)');
      });
      card.querySelector('[data-feed-fish]')?.addEventListener('click', () => {
        if (petState.fishCount <= 0) return;
        petState.fishCount--;
        grantPetExp(35, '🐟 Pet Bao thích mê cá Tây Hồ! (+35 EXP)');
      });
      card.querySelectorAll<HTMLElement>('[data-train-ans]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.trainAns === q.vi) {
            qIdx++;
            grantPetExp(30, `👏 Chuẩn xác! Pet Bao đã hiểu lệnh "${q.zh}" (+30 EXP)!`);
          } else {
            audioService.playSfx('err');
            trainMsg = 'Chưa đúng khẩu lệnh rồi, thử lại nhé!';
            drawTrain(card);
          }
        });
      });
    };

    openModal('', drawTrain);
  };

  /** 👤 TÍNH NĂNG MỚI 5: Hồ Sơ Nhân Vật & Kho Đồ Cá Nhân (4 ngăn: Thời trang · Gara Xe · Thú Cưng · Vật phẩm) */
  const openCharacterInventoryModal = () => {
    let invTab: 'fashion' | 'vehicles' | 'houses' | 'pet' | 'bag' = 'fashion';
    let pDir: FacingDir = 'down';

    const drawInv = (card: HTMLElement) => {
      const curHouseSpec = WORLD_HOUSE_BY_ID.get(avatar.houseStyle) ?? WORLD_HOUSES[0];
      const renderInvVehThumb = (vId: string, nameVi: string) => {
        const url = getVehicleThumbUrl(vId);
        if (url) {
          return `<img src="${url}" alt="${escapeHtml(nameVi)}" width="64" height="38" style="width:64px;height:38px;object-fit:contain;display:block;margin:0 auto 2px;" draggable="false" />`;
        }
        return `<canvas data-inv-veh-thumb="${vId}" width="92" height="54" style="width:64px;height:38px;display:block;margin:0 auto 2px;"></canvas>`;
      };
      const slotSpecs: readonly [string, string, string, HudIconKey, string][] = [
        ['Kiểu tóc', 'hairStyle', avatar.hairStyle, 'hair', 'ui-hair'],
        ['Kiểu mắt', 'eyeStyle', avatar.eyeStyle, 'eyes', 'ui-eyes'],
        ['Kiểu mặt', 'faceStyle', avatar.faceStyle, 'smile', 'ui-face'],
        ['Áo & Váy', 'outfit', avatar.outfit, 'outfit', 'ui-outfit'],
        ['Quần / Váy', 'bottom', avatar.bottom, 'bottom', 'ui-bottom'],
        ['Giày / Chân', 'shoes', avatar.shoes, 'shoes', 'ui-shoes'],
        ['Đầu / Mũ', 'hat', avatar.hat, 'hat', 'ui-hat'],
        ['Kính / Mặt', 'glasses', avatar.glasses, 'glasses', 'ui-glasses'],
        ['Phụ kiện lưng', 'wing', avatar.wing, 'wing', 'ui-wing'],
        ['Hào quang', 'aura', avatar.aura, 'sparkle', 'ui-aura'],
        ['Vệt chạy xe', 'vehicleTrail', avatar.vehicleTrail ?? 'none', 'trail', 'ui-trail'],
        ['Tay trái', 'prop', avatar.prop, 'propLeft', 'ui-prop-left'],
        ['Tay phải', 'rightProp', avatar.rightProp, 'propRight', 'ui-prop-right'],
        ['Cầm 2 tay', 'twoHandProp', avatar.twoHandProp, 'propTwo', 'ui-prop-two'],
      ];
      const tabContent =
        invTab === 'fashion'
          ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
              <div style="font-weight:800;font-size:13.5px;">Trang phục đang mặc:</div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-sm btn-comm" data-inv-dress style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.shop}<span>Mở SHOP Mua & Thử Đồ</span></button>
                <button type="button" class="btn btn-sm btn-read" data-inv-go-shop style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.pin}<span>Tới Phố Mua Sắm</span></button>
              </div>
            </div>
            <div class="yw-item-grid" style="max-height:290px;overflow-y:auto;">
              ${slotSpecs
                .map(([lbl, cat, val, icoKey, assetName]) => {
                  const found = WORLD_COSMETICS.find((c) => c.category === cat && c.id === val);
                  const thumbHint = val && val !== 'none' ? val.replace(/_/g, '-') : assetName;
                  return `<div class="yw-item-btn is-active" style="cursor:default;padding:7px;gap:3px;">${renderUiIcon(icoKey, thumbHint, 24)}<div style="font-size:10.5px;color:#6A637B;">${lbl}</div><div style="font-size:11.5px;font-weight:800;color:#352832;">${escapeHtml(found?.nameVi ?? val)}</div></div>`;
                })
                .join('')}
            </div>`
          : invTab === 'vehicles'
            ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
              <div style="font-weight:800;font-size:13px;">Gara cá nhân (${vehicleOwnership.ownedIds.length}/${WORLD_VEHICLES.length} xe đã sở hữu):</div>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-sm btn-comm" data-inv-open-garage style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.garage}<span>Showroom Mua & Sơn Xe</span></button>
                <button type="button" class="btn btn-sm btn-vocab" data-inv-buy-trails style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.trail}<span>Mua Vệt Chạy Xe</span></button>
              </div>
            </div>
            ${
              vehicleOwnership.ownedIds.length === 0
                ? `<div style="padding:12px 14px;border-radius:14px;background:#FFF7EB;border:1.5px solid #F5C443;margin-bottom:8px;font-size:12.5px;color:#5C4033;">
                    <strong>Bạn chưa sở hữu phương tiện nào.</strong> Hãy bấm <strong>Showroom Mua &amp; Sơn Xe</strong> (hoặc bấm vào mẫu xe bên dưới) để mua chiếc xe đầu tiên nhé!
                  </div>`
                : ''
            }
            <div class="yw-item-grid" style="max-height:260px;overflow-y:auto;">
              ${WORLD_VEHICLES.slice()
                .sort((a, b) => Number(isVehicleOwned(vehicleOwnership, b.id)) - Number(isVehicleOwned(vehicleOwnership, a.id)))
                .map((v) => {
                  const vOwned = isVehicleOwned(vehicleOwnership, v.id);
                  const isActive = vOwned && v.id === vehicleOwnership.activeVehicleId;
                  return `
                <button type="button" class="yw-item-btn ${isActive ? 'is-active' : ''}" data-inv-veh="${v.id}" data-inv-veh-owned="${vOwned ? '1' : '0'}" style="${vOwned ? '' : 'opacity:0.62;'}">
                  ${renderInvVehThumb(v.id, v.nameVi)}
                  <div style="font-size:11.5px;font-weight:800;color:#352832;">${escapeHtml(v.nameVi)}</div>
                  <div style="font-size:10px;color:${isActive ? '#047857' : vOwned ? '#2563EB' : '#9A3412'};font-weight:800;">
                    ${isActive ? '✓ Đang gắn phím F' : vOwned ? 'Bấm để lái' : `🔒 Chưa mua · ${escapeHtml(formatVehiclePriceBadge(v))}`}
                  </div>
                </button>`;
                })
                .join('')}
            </div>`
            : invTab === 'houses'
              ? (() => {
                  const hs = computeHomeScore(housingState);
                  return `
                  <div style="padding:14px;border-radius:16px;background:#FFF7EB;border:2px solid #5C4033;">
                    <div style="font-weight:800;font-size:16px;display:flex;align-items:center;gap:6px;">${HUD_SVG.house}<span>Đang ở: ${escapeHtml(curHouseSpec.nameVi)} (${curHouseSpec.infra.floors} tầng · ${curHouseSpec.rooms.length} phòng)</span></div>
                    <div style="font-size:12.5px;color:#574E66;margin:4px 0 6px;">${escapeHtml(curHouseSpec.infra.summaryVi)}</div>
                    <div style="font-size:12.5px;color:#047857;font-weight:800;margin-bottom:10px;display:flex;align-items:center;gap:5px;">${HUD_SVG.trophy}<span>Điểm Nhà: ${hs.totalScore.toLocaleString('vi-VN')} (${escapeHtml(hs.rankBadgeVi)}) · Đang sở hữu ${housingState.ownedHouses.length}/10 nhà</span></div>
                    <div style="display:flex;gap:8px;flex-wrap:wrap;">
                      <button type="button" class="btn btn-sm btn-comm" data-inv-open-home style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.key}<span>Mở Nhà Của Tôi (Quản lý & Thăm bạn)</span></button>
                    </div>
                  </div>`;
                })()
              : invTab === 'pet'
                ? `
              <div style="padding:14px;border-radius:16px;background:#E3F8F3;border:2px solid #5C4033;">
                <div style="font-weight:800;font-size:16px;display:flex;align-items:center;gap:6px;">${HUD_SVG.paw}<span>Pet Đồng Hành · Lv.${petState.level}</span></div>
                <div style="font-size:13px;color:#352832;margin:4px 0 10px;">EXP: <strong>${petState.exp}/100</strong> · Độ no: <strong>${petState.hunger}%</strong> · Độ vui: <strong>${petState.mood}%</strong></div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-sm btn-comm" data-inv-train-pet style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.book}<span>Vào Sân Huấn Luyện Pet</span></button>
                  <button type="button" class="btn btn-sm btn-read" data-inv-pet-skin style="display:inline-flex;align-items:center;gap:5px;">${HUD_SVG.paw}<span>Đổi 5 Loài Pet & Đồ Pet</span></button>
                </div>
              </div>`
                : `
              <div class="yw-item-grid">
                <div class="yw-item-btn">${HUD_SVG.bamboo}<div style="font-weight:800;font-size:12.5px;">Măng Tre</div><div style="font-size:11.5px;color:#047857;">x${petState.bambooCount} (Cho Pet ăn)</div></div>
                <div class="yw-item-btn">${HUD_SVG.fish}<div style="font-weight:800;font-size:12.5px;">Cá Tây Hồ</div><div style="font-size:11.5px;color:#047857;">x${petState.fishCount} (Cho Pet ăn)</div></div>
                <div class="yw-item-btn">${HUD_SVG.stamp}<div style="font-weight:800;font-size:12.5px;">Tem Hộ Chiếu</div><div style="font-size:11.5px;color:#C5314E;">${passportStamps.size}/34 thành phố</div></div>
                <div class="yw-item-btn">${HUD_SVG.box}<div style="font-weight:800;font-size:12.5px;">Đơn Shipper</div><div style="font-size:11.5px;color:#D97706;">${petState.deliveriesDone} đơn đã giao</div></div>
              </div>`;

      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div>
            <h3 style="margin:0;font-size:20px;display:flex;align-items:center;gap:7px;">${HUD_SVG.user}<span>Thông Tin Nhân Vật & Kho Đồ Cá Nhân</span></h3>
            <div style="font-size:12.5px;color:#6A637B;display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:2px;">
              <span>${escapeHtml(rank.titleVi)}</span>
              <span style="display:inline-flex;align-items:center;gap:3px;">${HUD_SVG.coin}${coins} Xu</span>
              <span style="display:inline-flex;align-items:center;gap:3px;">${HUD_SVG.jade}${jade} Ngọc</span>
              <span style="display:inline-flex;align-items:center;gap:3px;">${HUD_SVG.streak}Streak ${progress.streak} ngày</span>
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <div class="yw-shop-layout">
          <div style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px;border-radius:18px;background:linear-gradient(160deg,#FFF3D6,#E3F8F3);border:2px solid #5C4033;">
            <canvas data-inv-cv width="180" height="190" style="width:180px;height:190px;"></canvas>
            <div style="font-weight:800;font-size:15px;">${escapeHtml(learnerName)}</div>
            <div style="display:flex;gap:4px;">
              <button type="button" class="yw-pill yw-btn" data-idir="down" style="padding:3px 8px;font-size:11px;">Trước</button>
              <button type="button" class="yw-pill yw-btn" data-idir="right" style="padding:3px 8px;font-size:11px;">Ngang</button>
              <button type="button" class="yw-pill yw-btn" data-idir="up" style="padding:3px 8px;font-size:11px;">Sau</button>
            </div>
            <button type="button" class="btn btn-sm btn-read" data-inv-social style="width:100%;justify-content:center;">Tài khoản · Bạn bè · Cài đặt</button>
          </div>
          <div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:10px;">
              <button type="button" class="yw-pill yw-btn ${invTab === 'fashion' ? 'yw-btn-primary' : ''}" data-itab="fashion">${HUD_SVG.outfit}<span>Thời trang</span></button>
              <button type="button" class="yw-pill yw-btn ${invTab === 'vehicles' ? 'yw-btn-primary' : ''}" data-itab="vehicles">${HUD_SVG.garage}<span>Xe (${vehicleOwnership.ownedIds.length}/${WORLD_VEHICLES.length})</span></button>
              <button type="button" class="yw-pill yw-btn ${invTab === 'houses' ? 'yw-btn-primary' : ''}" data-itab="houses">${HUD_SVG.house}<span>Nhà</span></button>
              <button type="button" class="yw-pill yw-btn ${invTab === 'pet' ? 'yw-btn-primary' : ''}" data-itab="pet">${HUD_SVG.paw}<span>Pet</span></button>
              <button type="button" class="yw-pill yw-btn ${invTab === 'bag' ? 'yw-btn-primary' : ''}" data-itab="bag">${HUD_SVG.bag}<span>Túi</span></button>
            </div>
            ${tabContent}
          </div>
        </div>
      `;

      // Vẽ thumbnail sprite 2D thật lên các thẻ xe trong tab Xe của Kho Đồ
      card.querySelectorAll<HTMLCanvasElement>('[data-inv-veh-thumb]').forEach((tc) => {
        const vid = tc.dataset.invVehThumb;
        const vSpec = vid ? WORLD_VEHICLE_BY_ID.get(vid) : undefined;
        const tctx = tc.getContext('2d');
        if (!vSpec || !tctx) return;
        const st = {
          time: 0.4,
          wheelAngle: 0,
          speedRatio: 0,
          boostTimer: 0,
          paintColor: engine.getVehicleColor(vSpec.id),
          night: false,
        };
        tctx.save();
        tctx.translate(46, vSpec.id === 'truc-thang' ? 50 : 46);
        const sc = vSpec.id === 'limousine' ? 0.42 : vSpec.id === 'truc-thang' ? 0.44 : 0.52;
        tctx.scale(sc, sc);
        drawWorldVehicleWheels(tctx, vSpec.id, st);
        drawWorldVehicleBack(tctx, vSpec.id, st);
        drawWorldVehicleFront(tctx, vSpec.id, st);
        tctx.restore();
      });

      const cv = card.querySelector('[data-inv-cv]') as HTMLCanvasElement;
      const c2 = cv.getContext('2d');
      const anim = (ts: number) => {
        if (!activeModalEl) return;
        if (c2) {
          c2.clearRect(0, 0, cv.width, cv.height);
          const charX = pDir === 'up' ? 106 : pDir === 'right' ? 102 : 74;
          const petX = pDir === 'up' ? 40 : pDir === 'right' ? 42 : 140;
          const petDir: FacingDir = pDir === 'up' ? 'up' : pDir === 'right' ? 'right' : 'down';
          drawPetBao(c2, petX, 162, { dir: petDir, species: avatar.petSpecies, skin: avatar.petSkin, walking: false, time: ts / 1000, scale: 1.1 });
          drawChibiCharacter(c2, avatar, charX, 158, { dir: pDir, pose: 'walk', walking: false, time: ts / 1000, scale: 1.5 });
        }
        previewRaf = requestAnimationFrame(anim);
      };
      if (previewRaf !== null) cancelAnimationFrame(previewRaf);
      previewRaf = requestAnimationFrame(anim);

      const syncInvDirBtns = () => {
        card.querySelectorAll<HTMLElement>('[data-idir]').forEach((b) => {
          b.classList.toggle('yw-btn-primary', b.dataset.idir === pDir);
        });
      };
      syncInvDirBtns();
      card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
      card.querySelectorAll<HTMLElement>('[data-idir]').forEach((b) => {
        b.addEventListener('click', () => {
          pDir = (b.dataset.idir as FacingDir) ?? 'down';
          syncInvDirBtns();
        });
      });
      card.querySelectorAll<HTMLElement>('[data-itab]').forEach((b) => {
        b.addEventListener('click', () => {
          invTab = (b.dataset.itab as typeof invTab) ?? 'fashion';
          drawInv(card);
        });
      });
      card.querySelector('[data-inv-dress]')?.addEventListener('click', () =>
        openBoutiqueModal('all', '🛍️ SHOP Thời Trang & Hiệu Ứng (Mua & Thử Tại Chỗ)'),
      );
      card.querySelector('[data-inv-go-shop]')?.addEventListener('click', () => {
        closeModal();
        engine.travelToScene('street_shopping', 1360);
      });
      card.querySelector('[data-inv-buy-trails]')?.addEventListener('click', () =>
        openBoutiqueModal('shop_wings', '🌈 SHOP Phụ Kiện Lưng · Hào Quang & Vệt Chạy Xe'),
      );
      card.querySelector('[data-inv-open-garage]')?.addEventListener('click', () => openGarageModal());
      card.querySelector('[data-inv-open-home]')?.addEventListener('click', openHomeModal);
      card.querySelectorAll<HTMLElement>('[data-inv-veh]').forEach((b) => {
        b.addEventListener('click', () => {
          const vid = b.dataset.invVeh;
          if (!vid) return;
          // A1: Chỉ lái được xe đã sở hữu; xe chưa mua dẫn thẳng tới Showroom để mua
          if (!isVehicleOwned(vehicleOwnership, vid)) {
            openGarageModal(vid);
            return;
          }
          vehicleOwnership = { ...vehicleOwnership, activeVehicleId: vid };
          saveVehicleOwnership(vehicleOwnership, currentAccountUid);
          engine.setOwnedVehicles(vehicleOwnership.ownedIds, vid);
          engine.selectVehicle(vid, engine.getScene().allowVehicles);
          closeModal();
        });
      });
      card.querySelector('[data-inv-train-pet]')?.addEventListener('click', openPetTrainingModal);
      card.querySelector('[data-inv-pet-skin]')?.addEventListener('click', () =>
        openBoutiqueModal('shop_pet', '🐼 Đổi Skin Pet Bao'),
      );
      card.querySelector('[data-inv-social]')?.addEventListener('click', () =>
        openAccountAndFriendsModal(
          openModal,
          () => {
            void renderWorldScreen(root);
          },
          openRenameInWorldModal,
        ),
      );
      card.querySelector('[data-inv-about-lic]')?.addEventListener('click', () => openAboutAndLicensesModal());
    };

    openModal('', drawInv);
  };

  /** ✏️ Đổi tên nhân vật THẬT ngay trong game (qua planNameChange + renameLearner + kiểm duyệt 3 ngôn ngữ). */
  const openRenameInWorldModal = () => {
    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-size:20px;">✏️ Đổi Tên Nhân Vật</h3>
          <div style="font-size:12.5px;color:#6A637B;">
            Phí đổi tên: <strong>${NAME_CHANGE_COST} Xu</strong> (Ví hiện có: 🎋 ${coins} Xu)
          </div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="padding:10px 12px;border-radius:12px;background:#FFF7EB;border:1.5px solid #F5C443;font-size:12px;color:#6A5018;margin-bottom:12px;">
        🛡️ <strong>Quy tắc đặt tên an toàn:</strong> Cấm tuyệt đối từ tục tĩu, link lạ, SĐT, tên chính trị/lãnh tụ, nhân vật bị cấm hoặc giả mạo Admin/Ngân hàng (Việt · Trung · Anh).
      </div>
      <form data-rename-form style="display:flex;flex-direction:column;gap:10px;">
        <input type="text" data-rename-input maxlength="32" value="${escapeHtml(learnerName)}" placeholder="Nhập tên nhân vật mới (2–32 ký tự)..." style="padding:10px 14px;border-radius:14px;border:2px solid #EAE2D7;font:inherit;font-size:15px;font-weight:700;background:#FFFFFF;color:#1F1B2E;" />
        <div data-rename-err style="display:none;padding:8px 12px;border-radius:12px;background:#FDECEF;border:1.5px solid #EE5270;color:#C5314E;font-size:12.5px;font-weight:800;"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button type="button" class="btn btn-sm btn-soft" data-rename-back>◀ Quay lại Kho đồ</button>
          <button type="submit" class="btn btn-sm btn-comm">✓ Đổi tên (${NAME_CHANGE_COST} Xu)</button>
        </div>
      </form>
    `,
      (card) => {
        const form = card.querySelector('[data-rename-form]') as HTMLFormElement;
        const input = card.querySelector('[data-rename-input]') as HTMLInputElement;
        const errEl = card.querySelector('[data-rename-err]') as HTMLElement;
        input.focus();

        card.querySelector('[data-rename-back]')?.addEventListener('click', openCharacterInventoryModal);

        form.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const candidate = input.value.trim();
          const check = validateDisplayName(candidate);
          if (!check.allowed) {
            audioService.playSfx('err');
            errEl.textContent = check.messageVi ?? 'Tên không hợp lệ.';
            errEl.style.display = 'block';
            return;
          }
          const previewPlan = planNameChange(learnerName, check.sanitized, coins);
          if (!previewPlan.ok) {
            audioService.playSfx('err');
            errEl.textContent = previewPlan.error ?? 'Chưa thể đổi tên lúc này.';
            errEl.style.display = 'block';
            return;
          }
          const res = await renameLearner(check.sanitized);
          if (!res.ok) {
            audioService.playSfx('err');
            errEl.textContent = res.error ?? 'Không thể đổi tên lúc này.';
            errEl.style.display = 'block';
            return;
          }
          learnerName = res.settings?.learnerName ?? check.sanitized;
          updateCoinsDisplay(getCoins(res.progress));
          const nameEl = root.querySelector('[data-yw-player-name]');
          if (nameEl) nameEl.textContent = learnerName;
          engine.setPlayerName(learnerName);
          audioService.playSfx('ok');
          confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
          engine.sayPlayer({
            zh: `大家好，我叫${learnerName}！`,
            py: 'Dà jiā hǎo!',
            vi: `Xin chào mọi người, tên mới của tớ là ${learnerName}!`,
          });
          openCharacterInventoryModal();
        });
      },
    );
  };

  /** 🥟 TÍNH NĂNG MỚI 6: Quán Bánh Bao & Mì Kéo (Đọc thực đơn chữ Hán -> Nấu món nhận Xu & đồ ăn Pet!) */
  const openFoodStallModal = () => {
    const dishes = [
      { zh: '小笼包', py: 'xiǎo lóng bāo', vi: 'Bánh bao tiểu long hấp', opts: ['Bánh bao tiểu long hấp', 'Mì bò kéo tay', 'Cơm chiên trứng'] },
      { zh: '牛肉拉面', py: 'niú ròu lā miàn', vi: 'Mì bò kéo tay', opts: ['Há cảo hấp', 'Mì bò kéo tay', 'Trà sữa trân châu'] },
      { zh: '饺子', py: 'jiǎo zi', vi: 'Sủi cảo / Há cảo', opts: ['Sủi cảo / Há cảo', 'Bánh trung thu', 'Đậu phụ tứ xuyên'] },
      { zh: '蛋炒饭', py: 'dàn chǎo fàn', vi: 'Cơm chiên trứng', opts: ['Cháo trắng', 'Mì xào tương đen', 'Cơm chiên trứng'] },
    ];
    let idx = Math.floor(Math.random() * dishes.length);
    let msg = 'Khách vừa gọi món bằng tiếng Trung — chọn đúng món để đầu bếp ra lò ngay!';

    const drawFood = (card: HTMLElement) => {
      const d = dishes[idx % dishes.length];
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:20px;">Quán Bánh Bao & Mì Kéo (包子拉面馆)</h3>
            <div style="font-size:12.5px;color:#6A637B;">Phục vụ đúng món chữ Hán để kiếm <strong>+20 Xu</strong> & <strong>+1 Đồ ăn Pet</strong>!</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <div style="text-align:center;padding:18px;border-radius:18px;background:linear-gradient(160deg,#FFF3E0,#FFE8D6);border:2px solid #F5B87A;margin-bottom:12px;">
          <div style="font-size:12.5px;font-weight:800;color:#B84222;">Đơn hàng nóng hổi:</div>
          <div class="hanzi" style="font-size:40px;font-weight:800;color:#261B2E;margin:4px 0;">${escapeHtml(d.zh)}</div>
          <div style="font-size:14.5px;font-weight:700;color:#6A637B;">${escapeHtml(d.py)}</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;">
          ${shuffleArr(d.opts).map((o) => `<button type="button" class="btn btn-soft" data-food-opt="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join('')}
        </div>
        <div style="text-align:center;font-size:13px;font-weight:800;color:#0E7A64;">${escapeHtml(msg)}</div>
      `;
      card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
      card.querySelectorAll<HTMLElement>('[data-food-opt]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.foodOpt === d.vi) {
            audioService.playSfx('ok');
            confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
            const fq = claimDailyWorldCoins('food_stall_quiz', 20, `Phục vụ ${d.vi}`);
            if (fq.ok) {
              petState.bambooCount++;
              savePetState();
              msg = `Chuẩn vị! Ra lò ${d.vi} (+20 Xu & +1 đồ ăn Pet · ${fq.count}/${fq.max} lượt hôm nay)!`;
            } else {
              msg = `Chuẩn vị ${d.vi}! (Đã nhận đủ ${fq.max}/${fq.max} lượt thưởng hôm nay — luyện thêm miễn phí nha!)`;
            }
            idx++;
            drawFood(card);
          } else {
            audioService.playSfx('err');
            msg = 'Nhầm món rồi, đọc kỹ chữ Hán phía trên rồi chọn lại nhé!';
            drawFood(card);
          }
        });
      });
    };
    openModal('', drawFood);
  };

  /** 🎡 TÍNH NĂNG MỚI 7: Vòng Quay Tiếng Trung May Mắn (Trả lời nhanh 1 từ -> Quay nhận thưởng Xu!) */
  const openLuckyWheelModal = () => {
    const quizzes = [
      { zh: '漂亮', py: 'piào liang', vi: 'Xinh đẹp', opts: ['Xinh đẹp', 'Đắt quá', 'Nhanh lên'] },
      { zh: '便宜', py: 'pián yi', vi: 'Rẻ', opts: ['Rẻ', 'Mới mẻ', 'Lớn'] },
      { zh: '礼物', py: 'lǐ wù', vi: 'Quà tặng', opts: ['Quần áo', 'Quà tặng', 'Bưu điện'] },
      { zh: '开心', py: 'kāi xīn', vi: 'Vui vẻ', opts: ['Buồn ngủ', 'Vui vẻ', 'Mệt mỏi'] },
    ];
    let qIdx = Math.floor(Math.random() * quizzes.length);
    let canSpin = false;
    let status = 'Trả lời đúng 1 từ vựng mua sắm để mở lượt quay miễn phí!';

    const drawWheel = (card: HTMLElement) => {
      const q = quizzes[qIdx % quizzes.length];
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:20px;">Vòng Quay Tiếng Trung (幸运转盘)</h3>
            <div style="font-size:12.5px;color:#6A637B;">Đoán đúng từ vựng để quay thưởng <strong>+15 đến +50 Xu</strong>!</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        ${
          !canSpin
            ? `
          <div style="text-align:center;padding:16px;border-radius:18px;background:#FFF2F6;border:2px solid #F7B4C8;margin-bottom:12px;">
            <div class="hanzi" style="font-size:40px;font-weight:800;color:#261B2E;">${escapeHtml(q.zh)}</div>
            <div style="font-size:14px;font-weight:700;color:#6A637B;">${escapeHtml(q.py)}</div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;">
            ${shuffleArr(q.opts).map((o) => `<button type="button" class="btn btn-soft" data-lw-ans="${escapeHtml(o)}">${escapeHtml(o)}</button>`).join('')}
          </div>`
            : `
          <div style="text-align:center;padding:20px;border-radius:18px;background:linear-gradient(145deg,#FFF7DE,#E4FAF3);border:2px solid #F5C443;margin-bottom:12px;">
            <div style="font-size:15px;font-weight:800;color:#0E7A64;margin-bottom:12px;">Đã mở khóa lượt quay thưởng!</div>
            <button type="button" class="btn btn-comm" data-lw-spin style="padding:12px 28px;font-size:16px;">Quay Vòng Quay Ngay!</button>
          </div>`
        }
        <div style="text-align:center;font-size:13px;font-weight:800;color:#C5314E;">${escapeHtml(status)}</div>
      `;
      card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
      card.querySelectorAll<HTMLElement>('[data-lw-ans]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.lwAns === q.vi) {
            canSpin = true;
            audioService.playSfx('ok');
            status = 'Chính xác! Bấm nút để quay nhận thưởng!';
            drawWheel(card);
          } else {
            audioService.playSfx('err');
            status = 'Chưa đúng rồi, thử lại nhé!';
            drawWheel(card);
          }
        });
      });
      card.querySelector('[data-lw-spin]')?.addEventListener('click', () => {
        const rewards = [15, 20, 25, 35, 50];
        const prize = rewards[Math.floor(Math.random() * rewards.length)];
        canSpin = false;
        qIdx++;
        audioService.playSfx('ok');
        const lq = claimDailyWorldCoins('lucky_wheel', prize, 'Trúng thưởng Vòng Quay');
        if (lq.ok) {
          confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
          status = `Chúc mừng bạn quay trúng +${prize} Xu (${lq.count}/${lq.max} lượt hôm nay)!`;
        } else {
          status = `Bạn đã quay hết ${lq.max}/${lq.max} lượt thưởng hôm nay — hẹn ngày mai nhé!`;
        }
        drawWheel(card);
      });
    };
    openModal('', drawWheel);
  };

  /** 🍵 TÍNH NĂNG MỚI 8: Trà Quán Thành Ngữ Giang Nam (文人茶馆 — Học Thành ngữ 4 chữ kiếm 25 Xu!) */
  const openIdiomTeaModal = () => {
    const idioms = [
      { zh: '一举两得', py: 'yī jǔ liǎng dé', vi: 'Một công đôi việc', opts: ['Một công đôi việc', 'Đi một ngày đàng', 'Nước đến chân mới nhảy'] },
      { zh: '马马虎虎', py: 'mǎ mǎ hū hū', vi: 'Qua loa, bình thường', opts: ['Rất nhanh nhẹn', 'Qua loa, bình thường', 'Cẩn thận tỉ mỉ'] },
      { zh: '半途而废', py: 'bàn tú ér fèi', vi: 'Bỏ cuộc giữa chừng', opts: ['Kiên trì tới cùng', 'Học rộng tài cao', 'Bỏ cuộc giữa chừng'] },
      { zh: '画蛇添足', py: 'huà shé tiān zú', vi: 'Vẽ rắn thêm chân (thừa thãi)', opts: ['Vẽ rắn thêm chân (thừa thãi)', 'Nhanh như cắt', 'Trăm nghe không bằng một thấy'] },
    ];
    let iIdx = Math.floor(Math.random() * idioms.length);
    let msg = 'Thưởng trà cùng văn nhân và giải mã câu thành ngữ 4 chữ (成语)!';

    const drawIdiom = (card: HTMLElement) => {
      const it = idioms[iIdx % idioms.length];
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:20px;">Trà Quán Thành Ngữ (文人茶馆)</h3>
            <div style="font-size:12.5px;color:#6A637B;">Giải đúng mỗi câu Thành ngữ 4 chữ thưởng ngay <strong>+25 Xu</strong>!</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <div style="text-align:center;padding:18px;border-radius:18px;background:linear-gradient(160deg,#E6F8F3,#FFF9EC);border:2px solid #8CE0CA;margin-bottom:12px;">
          <div class="hanzi" style="font-size:38px;font-weight:800;color:#14594B;letter-spacing:4px;">${escapeHtml(it.zh)}</div>
          <div style="font-size:14px;font-weight:700;color:#6A637B;margin-top:4px;">${escapeHtml(it.py)}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">
          ${shuffleArr(it.opts).map((o) => `<button type="button" class="btn btn-soft" data-id-opt="${escapeHtml(o)}" style="justify-content:flex-start;text-align:left;">${escapeHtml(o)}</button>`).join('')}
        </div>
        <div style="text-align:center;font-size:13px;font-weight:800;color:#0E7A64;">${escapeHtml(msg)}</div>
      `;
      card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
      card.querySelectorAll<HTMLElement>('[data-id-opt]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.idOpt === it.vi) {
            audioService.playSfx('ok');
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
            const iq = claimDailyWorldCoins('idiom_puzzle', 25, `Giải thành ngữ ${it.zh}`);
            msg = iq.ok
              ? `Xuất sắc! "${it.zh}" nghĩa là "${it.vi}" (+25 Xu · ${iq.count}/${iq.max} lượt hôm nay)!`
              : `Xuất sắc! "${it.zh}" nghĩa là "${it.vi}" (đã đủ ${iq.max}/${iq.max} lượt thưởng hôm nay)!`;
            iIdx++;
            drawIdiom(card);
          } else {
            audioService.playSfx('err');
            msg = 'Chưa chính xác rồi, nhấp ngụm trà rồi thử lại nhé!';
            drawIdiom(card);
          }
        });
      });
    };
    openModal('', drawIdiom);
  };

  /** 🍲 + 🏮 + 🎭 + 🖌️ + 🏛️ + 🚄 6 HOẠT ĐỘNG MỚI CHO 3 KHU PHỐ MỚI & CỔNG LIÊN THÀNH! */
  const openThemedChineseQuiz = (opts: {
    title: string;
    subtitle: string;
    rewardXu: number;
    givePetFood?: boolean;
    questions: { zh: string; py: string; answer: string; choices: string[]; hint?: string }[];
  }) => {
    let idx = Math.floor(Math.random() * opts.questions.length);
    let msg = opts.subtitle;

    const drawQuiz = (card: HTMLElement) => {
      const q = opts.questions[idx % opts.questions.length];
      const shuffled = shuffleArr(q.choices);
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:20px;">${escapeHtml(opts.title)}</h3>
            <div style="font-size:12.5px;color:#6A637B;">Trả lời đúng nhận <strong>+${opts.rewardXu} Xu</strong>${opts.givePetFood ? ' & <strong>+1 Đồ ăn Pet</strong>' : ''}!</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <div style="text-align:center;padding:18px;border-radius:18px;background:linear-gradient(160deg,#FFF5E6,#FDECEF);border:2px solid #F2C4A8;margin-bottom:12px;">
          ${q.hint ? `<div style="font-size:12px;font-weight:800;color:#B84222;margin-bottom:4px;">${escapeHtml(q.hint)}</div>` : ''}
          <div class="hanzi" style="font-size:38px;font-weight:800;color:#261B2E;letter-spacing:2px;">${escapeHtml(q.zh)}</div>
          <div style="font-size:14.5px;font-weight:700;color:#6A637B;margin-top:4px;">${escapeHtml(q.py)}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">
          ${shuffled.map((c) => `<button type="button" class="btn btn-soft" data-tq-opt="${escapeHtml(c)}" style="justify-content:flex-start;text-align:left;">${escapeHtml(c)}</button>`).join('')}
        </div>
        <div style="text-align:center;font-size:13px;font-weight:800;color:#0E7A64;">${escapeHtml(msg)}</div>
      `;
      card.querySelector('[data-modal-close]')?.addEventListener('click', closeModal);
      card.querySelectorAll<HTMLElement>('[data-tq-opt]').forEach((b) => {
        b.addEventListener('click', () => {
          if (b.dataset.tqOpt === q.answer) {
            audioService.playSfx('ok');
            confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
            const cq = claimDailyWorldCoins('cultural_quiz', opts.rewardXu, opts.title);
            if (cq.ok && opts.givePetFood) {
              petState.bambooCount++;
              savePetState();
            }
            msg = cq.ok
              ? `Chính xác! "${q.zh}" → ${q.answer} (+${opts.rewardXu} Xu · ${cq.count}/${cq.max} lượt hôm nay)!`
              : `Chính xác! "${q.zh}" → ${q.answer} (đã nhận đủ ${cq.max}/${cq.max} lượt thưởng hôm nay)!`;
            idx++;
            drawQuiz(card);
          } else {
            audioService.playSfx('err');
            msg = 'Chưa đúng rồi, thử chọn lại đáp án khác nhé!';
            drawQuiz(card);
          }
        });
      });
    };
    openModal('', drawQuiz);
  };

  const openIntercityHubModal = () => {
    const cities = [
      { nameVi: 'Thành Phố Ngọc Bảo', nameZh: '玉宝城', badge: 'Đang ở đây · 8 Khu phố', desc: 'Quảng trường, Học viện, Phố mua sắm, Gara, Chợ đêm, Văn hóa, Nhà ga & Hồ Tây Hồ.', ready: true },
      { nameVi: 'Thượng Hải Tân Thế Giới', nameZh: '上海外滩', badge: 'Sắp mở · Thành phố 2', desc: 'Bến Thượng Hải, Tháp Minh Châu Phương Đông, Phố Nam Kinh & Cảng Du Thuyền!', ready: false },
      { nameVi: 'Cổ Đô Trường An', nameZh: '大唐长安', badge: 'Sắp mở · Thành phố 3', desc: 'Đại Đường Bất Dạ Thành, Tháp Đại Nhạn, Đèn Lồng Nghìn Năm & Phố Hán Phục!', ready: false },
      { nameVi: 'Thành Đô Vương Quốc Gấu Trúc', nameZh: '成都熊猫谷', badge: 'Sắp mở · Thành phố 4', desc: 'Thung lũng Gấu Trúc, Phố Cổ Cẩm Lý, Trà Quán & Lẩu Tứ Xuyên Đại Tiệc!', ready: false },
    ];
    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-size:20px;">🚄 Nhà Ga Cao Tốc Liên Thành (玉宝高铁站)</h3>
          <div style="font-size:12.5px;color:#6A637B;">Cổng kết nối sang các <strong>Thành Phố Mới</strong> — Hộ chiếu của bạn đang có <strong>${passportStamps.size}/34</strong> con dấu!</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;margin-bottom:14px;">
        ${cities
          .map(
            (c) => `
          <div style="padding:12px 14px;border-radius:16px;background:${c.ready ? '#E6FAF4' : '#F8F6F2'};border:2px solid ${c.ready ? '#15B89A' : '#E2DACF'};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong style="font-size:14.5px;color:#1F1B2E;">${escapeHtml(c.nameVi)}</strong>
              <span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:${c.ready ? '#15B89A' : '#FFF0D6'};color:${c.ready ? '#FFF' : '#9E6210'};font-weight:800;">${escapeHtml(c.badge)}</span>
            </div>
            <div class="hanzi" style="font-size:13px;color:#C5314E;font-weight:700;margin:2px 0 4px;">${escapeHtml(c.nameZh)}</div>
            <div style="font-size:12px;color:#574E66;line-height:1.4;">${escapeHtml(c.desc)}</div>
          </div>`,
          )
          .join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:10px;border-top:1.5px dashed #E2DACF;">
        <span style="font-size:12px;color:#574E66;">Đóng mộc vé tàu sớm tại Nhà Ga để tích lũy Xu chuẩn bị xuất hành!</span>
        <button type="button" class="btn btn-sm btn-comm" data-station-checkin ${getDailyActivityRemaining('station_checkin', currentAccountUid) <= 0 ? 'disabled' : ''}>${getDailyActivityRemaining('station_checkin', currentAccountUid) <= 0 ? '✓ Đã điểm danh Nhà Ga hôm nay' : 'Check-in Ga Cao Tốc (+20 Xu · 1 lần/ngày)'}</button>
      </div>
    `,
      (card) => {
        card.querySelector('[data-station-checkin]')?.addEventListener('click', () => {
          const sq = claimDailyWorldCoins('station_checkin', 20, 'Check-in Nhà Ga Cao Tốc Liên Thành');
          if (!sq.ok) {
            closeModal();
            return;
          }
          audioService.playSfx('ok');
          confetti({ particleCount: 60, spread: 65, origin: { y: 0.6 } });
          engine.sayPlayer({ zh: '买好高铁票，准备去下一个城市啦！', py: 'Mǎi hǎo gāo tiě piào, zhǔn bèi qù xià yí gè chéng shì la!', vi: 'Đã check-in vé Tàu Cao Tốc hôm nay (+20 Xu)!' });
          closeModal();
        });
      },
    );
  };

  const handleStationAction = (action: StationActionId, station?: InteriorStation) => {
    engine.clearInputs();
    switch (action) {
      case 'open_tour_bus':
        openTourBusModal();
        break;
      case 'open_delivery_post':
        openDeliveryPostModal();
        break;
      case 'open_fishing_lake':
        openFishingZone('west_lake');
        break;
      case 'open_fishing_river':
        openFishingZone('river');
        break;
      case 'open_fishing_sea':
        openFishingZone('sea');
        break;
      case 'open_cinema':
        openCinemaTheaterModal(openModal, {
          onCoinsChange: (c) => updateCoinsDisplay(c),
          onToast: showWorldToast,
        });
        break;
      case 'open_racetrack':
        openRacetrack();
        break;
      case 'open_music_cafe':
        openMusicCafeModal(openModal, {
          playerName: learnerName,
          onCoinsChange: (c) => updateCoinsDisplay(c),
          onToast: showWorldToast,
        });
        break;
      case 'open_fish_shop': {
        let localFishState = loadFishingState();
        openFishShopModal(root, 'Tiệm Cá Hồ Tây', {
          getState: () => localFishState,
          setState: (next) => {
            localFishState = next;
          },
          onWalletChanged: (c, jp, jl) => {
            updateCoinsDisplay(c);
            updateJadeDisplay(jp + jl, jp, jl);
          },
          onToast: showWorldToast,
        });
        break;
      }
      case 'open_food_stall':
        openFoodStallModal();
        break;
      case 'open_lucky_wheel':
        openLuckyWheelModal();
        break;
      case 'open_idiom_tea':
        openIdiomTeaModal();
        break;
      case 'open_hotpot_quiz':
        openThemedChineseQuiz({
          title: '🍲 Nhà Hàng Lẩu Tứ Xuyên (四川火锅店)',
          subtitle: 'Chọn đúng món lẩu khách gọi bằng tiếng Trung để phục vụ!',
          rewardXu: 25,
          givePetFood: true,
          questions: [
            { zh: '鸳鸯火锅', py: 'yuān yāng huǒ guō', answer: 'Lẩu Uyên Ương 2 ngăn', choices: ['Lẩu Uyên Ương 2 ngăn', 'Mì vịt tiềm', 'Gà nướng mật ong'] },
            { zh: '微辣', py: 'wēi là', answer: 'Cay nhẹ (ít cay)', choices: ['Siêu cay tê', 'Cay nhẹ (ít cay)', 'Không bỏ hành'] },
            { zh: '肥牛卷', py: 'féi niú juǎn', answer: 'Ba chỉ bò cuộn nhúng lẩu', choices: ['Tôm viên thả lẩu', 'Nấm kim châm', 'Ba chỉ bò cuộn nhúng lẩu'] },
            { zh: '金针菇', py: 'jīn zhēn gū', answer: 'Nấm kim châm', choices: ['Rau cải thảo', 'Nấm kim châm', 'Đậu phụ non'] },
          ],
        });
        break;
      case 'open_lantern_riddle':
        openThemedChineseQuiz({
          title: '🏮 Đèn Lồng Đố Chữ Nguyên Tiêu (元宵灯谜)',
          subtitle: 'Giải câu đố ghép bộ thủ Hán tự treo trên đèn lồng!',
          rewardXu: 25,
          questions: [
            { hint: 'Câu đố: Mặt trời (日) + Mặt trăng (月) ghép thành chữ gì?', zh: '日 + 月 = ?', py: 'míng (sáng rực)', answer: '明 (Minh — Sáng rõ)', choices: ['明 (Minh — Sáng rõ)', '好 (Hảo — Tốt đẹp)', '休 (Hưu — Nghỉ ngơi)'] },
            { hint: 'Câu đố: Người (亻) tựa gốc cây (木) là chữ gì?', zh: '亻 + 木 = ?', py: 'xiū (nghỉ ngơi)', answer: '休 (Hưu — Nghỉ ngơi)', choices: ['林 (Lâm — Rừng cây)', '休 (Hưu — Nghỉ ngơi)', '体 (Thể — Cơ thể)'] },
            { hint: 'Câu đố: Phụ nữ (女) bên cạnh con nhỏ (子) là chữ gì?', zh: '女 + 子 = ?', py: 'hǎo (tốt, yêu thương)', answer: '好 (Hảo — Tốt đẹp)', choices: ['安 (An — Bình an)', '家 (Gia — Gia đình)', '好 (Hảo — Tốt đẹp)'] },
          ],
        });
        break;
      case 'open_theater_quiz':
        openThemedChineseQuiz({
          title: '🎭 Rạp Hát & Cổ Nhạc Đường (古风戏院)',
          subtitle: 'Thử thách nhận diện Nhạc cụ cổ phong & Thanh điệu Pinyin!',
          rewardXu: 25,
          questions: [
            { zh: '古筝', py: 'gǔ zhēng', answer: 'Đàn Tranh Cổ (Cổ Tranh)', choices: ['Đàn Tranh Cổ (Cổ Tranh)', 'Sáo Trúc', 'Trống Lễ Hội'] },
            { zh: '琵琶', py: 'pí pa', answer: 'Đàn Tỳ Bà', choices: ['Đàn Nhị Hồ', 'Đàn Tỳ Bà', 'Chuông Đồng'] },
            { hint: 'Thanh điệu: "mā · má · mǎ · mà" — chữ 妈 (mā) thuộc thanh mấy?', zh: '妈 (mā)', py: 'Mẹ', answer: 'Thanh 1 (ngang cao)', choices: ['Thanh 1 (ngang cao)', 'Thanh 2 (đi lên)', 'Thanh 3 (uốn xuống lên)'] },
            { hint: 'Thanh điệu: chữ 马 (mǎ) nghĩa là Con Ngựa thuộc thanh mấy?', zh: '马 (mǎ)', py: 'Con ngựa', answer: 'Thanh 3 (uốn xuống lên)', choices: ['Thanh 4 (xuống dứt khoát)', 'Thanh 1 (ngang cao)', 'Thanh 3 (uốn xuống lên)'] },
          ],
        });
        break;
      case 'open_calligraphy_quiz':
        openThemedChineseQuiz({
          title: '🖌️ Thư Pháp Đường (书法馆)',
          subtitle: 'Đọc đúng chữ thư pháp & Văn phòng tứ bảo Trung Hoa!',
          rewardXu: 25,
          questions: [
            { zh: '毛笔', py: 'máo bǐ', answer: 'Bút lông viết thư pháp', choices: ['Giấy tuyên chỉ', 'Bút lông viết thư pháp', 'Nghiên mực đá'] },
            { zh: '山水画', py: 'shān shuǐ huà', answer: 'Tranh thủy mặc sơn thủy', choices: ['Tranh thủy mặc sơn thủy', 'Chữ khắc ấn triện', 'Đèn lồng giấy'] },
            { zh: '福', py: 'fú', answer: 'Phúc (May mắn, hạnh phúc)', choices: ['Lộc (Tài lộc)', 'Thọ (Trường thọ)', 'Phúc (May mắn, hạnh phúc)'] },
          ],
        });
        break;
      case 'open_museum_quiz':
        openThemedChineseQuiz({
          title: '🏛️ Bảo Tàng Văn Hóa Ngọc Bảo (文化博物馆)',
          subtitle: 'Khám phá di sản văn hóa & danh thắng nổi tiếng Trung Hoa!',
          rewardXu: 25,
          questions: [
            { zh: '万里长城', py: 'Wàn lǐ Cháng chéng', answer: 'Vạn Lý Trường Thành', choices: ['Tử Cấm Thành', 'Vạn Lý Trường Thành', 'Tây Hồ Hàng Châu'] },
            { zh: '青花瓷', py: 'qīng huā cí', answer: 'Gốm sứ Hoa Lam (Thanh Hoa)', choices: ['Lụa tơ tằm Tô Châu', 'Trà Long Tỉnh', 'Gốm sứ Hoa Lam (Thanh Hoa)'] },
            { zh: '兵马俑', py: 'Bīng mǎ yǒng', answer: 'Đội quân Đất Nung Tây An', choices: ['Đội quân Đất Nung Tây An', 'Chùa Thiếu Lâm', 'Cố Cung Bắc Kinh'] },
          ],
        });
        break;
      case 'open_intercity_hub':
        openIntercityHubModal();
        break;
      case 'open_study_34':
        void openAcademyModal();
        break;
      case 'open_review_fsrs':
        launchLearningRoute('#/review');
        break;
      case 'open_pass':
        launchLearningRoute('#/pass');
        break;
      case 'open_arena_game':
        openArenaModal();
        break;
      case 'open_shop_hair':
        openBoutiqueModal('shop_hair', '✂️ Salon Tóc & Biểu Cảm');
        break;
      case 'open_shop_fashion':
        openBoutiqueModal('shop_fashion', '🛍️ Tiệm Thời Trang · Thử & Mua Tại Chỗ');
        break;
      case 'open_shop_wings':
        openBoutiqueModal('shop_wings', '✨ Tiệm Phụ Kiện Lưng · Hào Quang & Vệt Xe');
        break;
      case 'open_shop_pet':
        openBoutiqueModal('shop_pet', '🐾 Tiệm Thú Cưng Bao');
        break;
      case 'open_shop_realestate':
        openRealEstateShopModal(buildHousingModalContext());
        break;
      case 'open_shop_furniture':
        openFurnitureShopModal(buildHousingModalContext());
        break;
      case 'open_my_homes':
        openMyHomesModal(buildHousingModalContext());
        break;
      case 'open_pet_training':
        openPetTrainingModal();
        break;
      case 'open_garage_showroom':
        openGarageModal(station?.showcaseVehicleId);
        break;
      case 'open_boba_roleplay':
        openBobaRoleplayModal();
        break;
      case 'open_home_wardrobe':
        openHomeModal();
        break;
      case 'open_bamboo_harvest': {
        const bq = claimDailyWorldCoins('bamboo_harvest', 10, 'Thu hoạch Vườn Tre');
        if (!bq.ok) break;
        petState.bambooCount += 2;
        savePetState();
        confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
        audioService.playSfx('ok');
        engine.sayPlayer({
          zh: '',
          py: '',
          vi: `Thu hoạch +10 Xu & +2 Măng Tre (${bq.count}/${bq.max} lần hôm nay) — mang về cho Pet ăn nha!`,
        });
        break;
      }
      case 'open_cathedral_bless': {
        const alreadyBlessed = getDailyActivityRemaining('cathedral_bless', currentAccountUid) <= 0;
        const blessings = [
          'Chúc bạn luôn giữ tâm an lành, học tập tiến bộ và gặp thật nhiều niềm vui!',
          'Ngọn nến bình an đã được thắp sáng — cầu chúc mọi điều tốt đẹp đến với bạn và gia đình.',
          'Mỗi ngày kiên trì một chút sẽ đưa bạn đi thật xa. Chúc bạn một ngày tràn đầy ánh sáng!',
        ];
        const msg = blessings[Math.floor(Math.random() * blessings.length)];
        openModal(
          `
          <div style="text-align:center;padding:8px 6px;">
            <h3 style="margin:0 0 8px;font-size:21px;color:#352832;">Thánh Đường Ngọc Bảo</h3>
            <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#5C4033;">${escapeHtml(msg)}</p>
            <button type="button" class="btn btn-read" data-cathedral-light ${alreadyBlessed ? 'disabled' : ''}>${alreadyBlessed ? '✓ Đã thắp nến cầu bình an hôm nay' : 'Thắp nến cầu bình an (+10 Xu · 1 lần/ngày)'}</button>
          </div>`,
          (card) => {
            card.querySelector('[data-cathedral-light]')?.addEventListener('click', () => {
              const cq = claimDailyWorldCoins('cathedral_bless', 10, 'Thắp nến bình an tại Thánh Đường');
              if (!cq.ok) {
                closeModal();
                return;
              }
              confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
              audioService.playSfx('ok');
              closeModal();
            });
          },
        );
        break;
      }
      case 'open_temple_wish': {
        const alreadyWished = getDailyActivityRemaining('temple_wish', currentAccountUid) <= 0;
        const fortunes = [
          'Quẻ Đại Cát: Học một biết mười, mọi dự định hôm nay đều thuận buồm xuôi gió!',
          'Quẻ Bình An: Tâm tĩnh trí sáng, gặp quý nhân giúp đỡ trên đường học tập.',
          'Quẻ Hanh Thông: Nỗ lực bền bỉ của bạn sắp hái được quả ngọt rực rỡ!',
        ];
        const picked = fortunes[Math.floor(Math.random() * fortunes.length)];
        openModal(
          `
          <div style="text-align:center;padding:8px 6px;">
            <h3 style="margin:0 0 8px;font-size:21px;color:#92400E;">Chính Điện Đại Bảo Tự</h3>
            <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#5C4033;">${escapeHtml(picked)}</p>
            <button type="button" class="btn btn-comm" data-temple-draw ${alreadyWished ? 'disabled' : ''}>${alreadyWished ? '✓ Đã dâng hoa sen hôm nay' : 'Dâng hoa sen & Nhận lời chúc (+10 Xu · 1 lần/ngày)'}</button>
          </div>`,
          (card) => {
            card.querySelector('[data-temple-draw]')?.addEventListener('click', () => {
              const tq = claimDailyWorldCoins('temple_wish', 10, 'Dâng hoa sen tại Chùa Đại Bảo Tự');
              if (!tq.ok) {
                closeModal();
                return;
              }
              confetti({ particleCount: 45, spread: 60, origin: { y: 0.6 } });
              audioService.playSfx('ok');
              closeModal();
            });
          },
        );
        break;
      }
      case 'open_police_report':
        openPoliceStationModal(openModal, {
          initialTab: 'player_report',
          sceneName: engine.getScene().nameVi,
          playerName: learnerName,
          recentChatLines: collectRecentChatContext(),
          getIdToken: getSignedInIdToken,
          onFeedback: (msg) => engine.sayPlayer(msg),
        });
        break;
      case 'open_bug_report':
        openPoliceStationModal(openModal, {
          initialTab: 'bug_report',
          sceneName: engine.getScene().nameVi,
          playerName: learnerName,
          recentChatLines: collectRecentChatContext(),
          getIdToken: getSignedInIdToken,
          onFeedback: (msg) => engine.sayPlayer(msg),
        });
        break;
      case 'open_hospital_clinic': {
        void (async () => {
          const allCards = await getAllCards();
          const weak = allCards
            .slice()
            .sort((a, b) => (b.card.lapses ?? 0) - (a.card.lapses ?? 0))
            .slice(0, 6)
            .map((c) => ({
              zh: c.hanzi,
              py: c.pinyin || generatePinyin(c.hanzi),
              vi: `${c.meaningVi} (quên ${c.card.lapses ?? 0} lần)`,
            }));
          openHospitalModal(openModal, {
            weakWords: weak,
            petName: 'Pet Bao',
            petLevel: petState.level,
            accountId: currentAccountUid,
            onRewardCoins: (amt, reason) => {
              audioService.playSfx('ok');
              void grantWorldCoins(amt, reason);
            },
            onHealPet: () => {
              petState.exp += 30;
              petState.hunger = 100;
              petState.mood = 100;
              if (petState.exp >= 100) {
                petState.level++;
                petState.exp -= 100;
              }
              savePetState();
              audioService.playSfx('ok');
              confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
            },
            onSay: (m) => engine.sayPlayer(m),
          });
        })();
        break;
      }
      case 'open_city_library':
        openCityLibraryModal();
        break;
      case 'open_city_bank':
        openCityBankModal();
        break;
      case 'open_street_vendor':
        openStreetVendorModal(station?.vendorKind);
        break;
      case 'open_night_fashion_bargain':
        openNightMarketFashionModal();
        break;
    }
  };

  const openCityLibraryModal = () => {
    const stories = [
      {
        title: 'Buổi sáng ở Thành Phố Ngọc Bảo',
        zh: '早上好！我和玉宝一起去奶茶小店喝珍珠奶茶，再去中文学院上课。',
        vi: 'Chào buổi sáng! Tôi cùng Bé Bao đi quán Trà Sữa uống trà sữa trân châu, rồi tới Học Viện học tiếng Trung.',
      },
      {
        title: 'Dạo Phố Chợ Đêm rực rỡ',
        zh: '夜市的冰糖葫芦又酸又甜，羊肉串非常香！我们还在平价摊买了新衣服。',
        vi: 'Kẹo hồ lô Chợ Đêm chua chua ngọt ngọt, xiên nướng cừu cực kỳ thơm! Tụi mình còn mua được quần áo mới giá hời ở sạp bình dân.',
      },
      {
        title: 'Chèo thuyền trên Hồ Tây Hồ',
        zh: '西湖的风景真美呀！微风吹过柳树，我们划龙舟还钓到了汉字锦鲤！',
        vi: 'Cảnh Hồ Tây Hồ đẹp quá trời! Gió nhẹ thổi qua rặng liễu, tụi mình chèo thuyền rồng còn câu được cá chép Hán Tự!',
      },
    ];
    let idx = 0;
    const renderLib = () => {
      const s = stories[idx % stories.length];
      const alreadyClaimed = getDailyActivityRemaining('library_story', currentAccountUid) <= 0;
      openModal(
        `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:19px;">📚 Thư Viện Song Ngữ Ngọc Bảo</h3>
            <div style="font-size:12.5px;color:#6A637B;">Đọc truyện ngắn song ngữ Hán-Pinyin-Việt & bấm từ vàng để tra nghĩa</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          ${stories.map((_st, i) => `<button type="button" class="btn btn-sm ${i === idx ? 'btn-comm' : 'btn-soft'}" data-lib-pick="${i}">Truyện ${i + 1}</button>`).join('')}
        </div>
        <div style="padding:14px;border-radius:14px;background:#FBF7EE;border:1.5px solid #E6D8C0;margin-bottom:12px;">
          <div style="font-weight:800;font-size:15px;color:#2D6A62;margin-bottom:8px;">📖 ${escapeHtml(s.title)}</div>
          <div style="font-size:18px;line-height:1.9;">${renderClickableHanzi(s.zh)}</div>
          <div style="font-size:13px;font-weight:600;color:#4B445E;font-family:'Segoe UI','Noto Sans',Arial,sans-serif;margin-top:6px;">${escapeHtml(generatePinyin(s.zh))}</div>
          <div style="font-size:13px;color:#574E66;margin-top:8px;padding-top:8px;border-top:1px dashed #DFD2BC;">${escapeHtml(s.vi)}</div>
        </div>
        <button type="button" class="btn btn-sm btn-comm" data-lib-claim ${alreadyClaimed ? 'disabled' : ''}>${alreadyClaimed ? '✓ Đã nhận thưởng đọc truyện hôm nay (quay lại ngày mai nhé!)' : '✨ Đã đọc xong truyện (+20 Xu / ngày)'}</button>
      `,
        (card) => {
          wireWordChips(card);
          card.querySelectorAll<HTMLElement>('[data-lib-pick]').forEach((b) => {
            b.addEventListener('click', () => {
              idx = Number(b.dataset.libPick ?? 0);
              renderLib();
            });
          });
          card.querySelector('[data-lib-claim]')?.addEventListener('click', () => {
            const lq = claimDailyWorldCoins('library_story', 20, 'Đọc truyện song ngữ tại Thư Viện');
            if (!lq.ok) {
              closeModal();
              return;
            }
            audioService.playSfx('ok');
            confetti({ particleCount: 50, spread: 60, origin: { y: 0.65 } });
            engine.sayPlayer({ zh: '读书真有趣！', py: 'Dú shū zhēn yǒu qù!', vi: 'Đọc truyện song ngữ ở Thư Viện nhận +20 Xu hôm nay!' });
            closeModal();
          });
        },
      );
    };
    renderLib();
  };

  const openCityBankModal = () => {
    const claimed = getDailyActivityRemaining('bank_interest', currentAccountUid) <= 0;
    const interest = Math.min(100, 20 + progress.streak * 5);
    openModal(
      `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;font-size:19px;">🏦 Ngân Hàng Ngọc Bảo</h3>
          <div style="font-size:12.5px;color:#6A637B;">Gửi tiết kiệm chuỗi ngày học (Streak) nhận lãi Xu mỗi ngày!</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
        <div style="padding:12px;border-radius:14px;background:#FFFBEB;border:1.5px solid #F5C443;">
          <div style="font-size:11.5px;color:#92400E;font-weight:700;">Số dư Xu</div>
          <div style="font-size:22px;font-weight:900;color:#B45309;">🎋 ${coins} Xu</div>
        </div>
        <div style="padding:12px;border-radius:14px;background:#EFF6FF;border:1.5px solid #93C5FD;">
          <div style="font-size:11.5px;color:#1E40AF;font-weight:700;">Ngọc & Streak</div>
          <div style="font-size:18px;font-weight:900;color:#1D4ED8;">💎 ${jadeBal} · 🔥 ${progress.streak} ngày</div>
        </div>
      </div>
      <div style="padding:12px;border-radius:14px;background:#F7F3EC;border:1.5px solid #E6DDD0;margin-bottom:12px;">
        <div style="font-weight:800;font-size:14px;">💰 Lãi suất Streak hôm nay: <span style="color:#0E7A64;">+${interest} Xu</span></div>
        <div style="font-size:12px;color:#6A637B;margin-top:3px;">Công thức: 20 Xu cơ bản + 5 Xu × số ngày Streak liên tiếp (tối đa 100 Xu/ngày).</div>
      </div>
      <button type="button" class="btn btn-comm" data-bank-claim ${claimed ? 'disabled' : ''} style="width:100%;justify-content:center;">
        ${claimed ? '✓ Đã nhận lãi suất hôm nay (quay lại ngày mai nhé!)' : `✨ Nhận ngay +${interest} Xu`}
      </button>
    `,
      (card) => {
        card.querySelector('[data-bank-claim]')?.addEventListener('click', () => {
          const bq = claimDailyWorldCoins('bank_interest', interest, 'Nhận lãi suất Streak Ngân Hàng Ngọc Bảo');
          if (!bq.ok) {
            closeModal();
            return;
          }
          audioService.playSfx('ok');
          confetti({ particleCount: 65, spread: 70, origin: { y: 0.6 } });
          engine.sayPlayer({ zh: '', py: '', vi: `Nhận +${interest} Xu lãi suất Streak tại Ngân Hàng!` });
          closeModal();
        });
      },
    );
  };

  const openStreetVendorModal = (vendorKind?: string) => {
    const bag = loadSnackBag();
    const list = vendorKind && vendorKind !== 'cheap_fashion' ? STREET_FOODS.filter((f) => f.vendorKind === vendorKind) : STREET_FOODS;
    const shown = list.length > 0 ? list : STREET_FOODS;
    let msg = '';
    const renderVendor = () => {
      const curBag = loadSnackBag();
      openModal(
        `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:19px;">🍡 Món Hot Lề Đường & Hàng Rong</h3>
            <div style="font-size:12.5px;color:#6A637B;">Ví: <strong>${coins} Xu</strong> · Mua ăn ngay hoặc cất túi giao cho nhiệm vụ NPC!</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        ${msg ? `<div style="padding:7px 10px;margin-bottom:9px;border-radius:10px;background:#E8FAF4;border:1.5px solid #15B89A;color:#0E7A64;font-size:12px;font-weight:800;">${escapeHtml(msg)}</div>` : ''}
        <div class="yw-item-grid" style="max-height:330px;overflow-y:auto;">
          ${shown
            .map(
              (f) => `
            <div class="yw-item-btn" style="align-items:flex-start;text-align:left;padding:10px;cursor:default;">
              <div style="font-size:24px;">${f.emoji}</div>
              <div style="font-weight:800;font-size:12.5px;">${escapeHtml(f.nameVi)}</div>
              ${
                isChineseEnvScene(engine.getScene().id)
                  ? `<div style="font-size:12px;font-weight:700;color:#C5314E;">${escapeHtml(f.nameZh)} · <span style="font-family:'Segoe UI','Noto Sans',Arial,sans-serif;font-weight:600;color:#5D5670;">${escapeHtml(f.py)}</span></div>`
                  : ''
              }
              <div style="font-size:11px;color:#0E7A64;font-weight:700;margin:2px 0 6px;">Đang có: x${curBag[f.id] ?? 0}</div>
              <button type="button" class="btn btn-sm btn-comm" data-buy-food="${f.id}" style="width:100%;justify-content:center;">Mua (${f.priceXu} Xu)</button>
            </div>`,
            )
            .join('')}
        </div>
      `,
        (card) => {
          card.querySelectorAll<HTMLElement>('[data-buy-food]').forEach((b) => {
            b.addEventListener('click', async () => {
              const f = STREET_FOODS.find((x) => x.id === b.dataset.buyFood);
              if (!f) return;
              const res = await spendWorldCoins(f.priceXu);
              if (!res.ok) {
                audioService.playSfx('err');
                msg = res.error ?? 'Chưa đủ Xu!';
                renderVendor();
                return;
              }
              updateCoinsDisplay(res.coins);
              addSnackToBag(f.id, 1);
              audioService.playSfx('ok');
              const zhAllowed = isChineseEnvScene(engine.getScene().id);
              engine.sayPlayer(zhAllowed ? { zh: f.eatZh, py: generatePinyin(f.eatZh), vi: f.eatVi } : { zh: '', py: '', vi: f.eatVi });
              msg = `✅ Đã mua 1 ${f.nameVi} (lưu vào túi ăn vặt & có thể giao cho NPC)!`;
              renderVendor();
            });
          });
        },
      );
    };
    void bag;
    renderVendor();
  };

  const openNightMarketFashionModal = () => {
    let bargained = false;
    let msg = '';
    const vnBargainLines = [
      { text: 'Cô ơi bớt em chút nhé, em mua liền mấy món luôn!', ok: true },
      { text: 'Đẹp quá cô ơi, giảm giá khách quen cho tụi em nha!', ok: true },
      { text: 'Bán đắt quá trời luôn á!', ok: false },
    ];

    const renderNm = () => {
      openModal(
        `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:19px;">🏮 Sạp Quần Áo Giá Rẻ Chợ Đêm</h3>
            <div style="font-size:12.5px;color:#6A637B;">Ví: <strong>${coins} Xu</strong> · Đồ bình dân 14–45 Xu · Mặc cả khéo giảm ngay 30%!</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        ${
          !bargained
            ? `
          <div style="padding:10px 12px;margin-bottom:10px;border-radius:12px;background:#FFF7EB;border:1.5px solid #F59414;">
            <div style="font-weight:800;font-size:13px;color:#B45309;margin-bottom:6px;">💬 Chọn câu mặc cả lịch sự để giảm giá 30%:</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${vnBargainLines
                .map(
                  (line, i) => `<button type="button" class="btn btn-sm btn-soft" data-bargain-idx="${i}">${escapeHtml(line.text)}</button>`,
                )
                .join('')}
            </div>
          </div>`
            : `<div style="padding:8px 11px;margin-bottom:10px;border-radius:10px;background:#E8FAF4;border:1.5px solid #15B89A;color:#0E7A64;font-size:12.5px;font-weight:800;">🎉 Mặc cả thành công! Toàn bộ sạp Chợ Đêm đã GIẢM GIÁ 30%!</div>`
        }
        ${msg ? `<div style="padding:7px 10px;margin-bottom:8px;border-radius:10px;background:#FDECEF;color:#C5314E;font-size:12px;font-weight:800;">${escapeHtml(msg)}</div>` : ''}
        <div class="yw-item-grid" style="max-height:280px;overflow-y:auto;">
          ${NIGHT_MARKET_DEALS.map((d) => {
            const owned = ownedCosmetics.has(d.cosmeticKey);
            const price = bargained ? d.bargainPriceXu : d.basePriceXu;
            return `
              <div class="yw-item-btn ${owned ? 'is-active' : ''}" style="padding:9px;cursor:default;">
                <span style="font-size:24px;">${d.emoji}</span>
                <div style="font-weight:800;font-size:12px;">${escapeHtml(d.nameVi)}</div>
                <button type="button" class="btn btn-sm ${owned ? 'btn-soft' : 'btn-comm'}" data-buy-nm="${d.id}" style="margin-top:6px;width:100%;justify-content:center;">
                  ${owned ? '✓ Đã sở hữu · Mặc ngay' : `${price} Xu${bargained ? ` (Gốc ${d.basePriceXu})` : ''}`}
                </button>
              </div>`;
          }).join('')}
        </div>
      `,
        (card) => {
          card.querySelectorAll<HTMLElement>('[data-bargain-idx]').forEach((b) => {
            b.addEventListener('click', () => {
              const idx = Number(b.dataset.bargainIdx);
              if (vnBargainLines[idx]?.ok) {
                bargained = true;
                msg = '';
                audioService.playSfx('ok');
                confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
                engine.sayPlayer({ zh: '', py: '', vi: 'Mặc cả thành công tại Chợ Đêm, giảm giá 30%!' });
              } else {
                audioService.playSfx('err');
                msg = 'Cô chủ sạp cười: "Nói khéo một chút cô mới giảm giá nha!"';
              }
              renderNm();
            });
          });
          card.querySelectorAll<HTMLElement>('[data-buy-nm]').forEach((b) => {
            b.addEventListener('click', async () => {
              const deal = NIGHT_MARKET_DEALS.find((x) => x.id === b.dataset.buyNm);
              if (!deal) return;
              if (!ownedCosmetics.has(deal.cosmeticKey)) {
                const price = bargained ? deal.bargainPriceXu : deal.basePriceXu;
                const res = await spendWorldCoins(price);
                if (!res.ok) {
                  audioService.playSfx('err');
                  msg = res.error ?? 'Chưa đủ Xu!';
                  renderNm();
                  return;
                }
                updateCoinsDisplay(res.coins);
                ownedCosmetics.add(deal.cosmeticKey);
                saveOwnedCosmetics(ownedCosmetics);
              }
              avatar = { ...avatar, ...deal.patch };
              saveChibiAvatar(avatar);
              engine.setAvatar(avatar);
              refreshMiniPortrait();
              audioService.playSfx('ok');
              msg = `✨ Đã mặc ${deal.nameVi}!`;
              renderNm();
            });
          });
        },
      );
    };
    renderNm();
  };

  const openPrivateDmModal = (peerId: string, peerName: string, roleVi: string) => {
    let errMsg = '';
    const renderDm = () => {
      const thread = loadDmThread(peerId);
      openModal(
        `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:18px;">💬 Nhắn tin riêng · ${escapeHtml(peerName)}</h3>
            <div style="font-size:12px;color:#6A637B;">${escapeHtml(roleVi)} · Trò chuyện văn minh</div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <div style="height:220px;overflow-y:auto;padding:10px;border-radius:14px;background:#F7F3EC;border:1.5px solid #E6DDD0;display:flex;flex-direction:column;gap:8px;margin-bottom:10px;" data-dm-list>
          ${
            thread.length === 0
              ? `<div style="text-align:center;color:#6A637B;font-size:12.5px;margin-top:70px;">Chưa có tin nhắn nào. Gửi lời chào tiếng Trung hoặc tiếng Việt tới ${escapeHtml(peerName)} nhé!</div>`
              : thread
                  .map(
                    (m) => `
                <div style="align-self:${m.from === 'me' ? 'flex-end' : 'flex-start'};max-width:82%;padding:8px 11px;border-radius:12px;background:${m.from === 'me' ? '#15B89A' : '#FFFFFF'};color:${m.from === 'me' ? '#FFFFFF' : '#2E2438'};border:1px solid ${m.from === 'me' ? '#0E967D' : '#E6DDD0'};font-size:13px;">
                  <div style="font-weight:700;">${escapeHtml(m.text)}</div>
                  ${m.py ? `<div style="font-size:11.5px;opacity:0.85;font-family:'Segoe UI','Noto Sans',Arial,sans-serif;">${escapeHtml(m.py)}</div>` : ''}
                  ${m.vi ? `<div style="font-size:11.5px;opacity:0.8;">${escapeHtml(m.vi)}</div>` : ''}
                  <div style="font-size:10px;opacity:0.65;margin-top:2px;text-align:right;">${escapeHtml(m.at)}</div>
                </div>`,
                  )
                  .join('')
          }
        </div>
        ${errMsg ? `<div style="padding:6px 10px;margin-bottom:8px;border-radius:9px;background:#FDECEF;color:#C5314E;font-size:12px;font-weight:700;">${escapeHtml(errMsg)}</div>` : ''}
        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
          ${['Xin chào bạn!', 'Cùng đi dạo Chợ Đêm chơi không?', 'Trang phục bạn đẹp quá!'].map((q) => `<button type="button" class="yw-pill yw-btn" data-dm-quick="${q}" style="padding:3px 9px;font-size:11.5px;">${q}</button>`).join('')}
        </div>
        <form data-dm-form style="display:flex;gap:8px;">
          <input name="text" maxlength="120" required placeholder="Nhập tin nhắn riêng (tiếng Việt)..." style="flex:1;padding:8px 11px;border-radius:10px;border:1.5px solid #DDD3C5;font:inherit;" />
          <button type="submit" class="btn btn-sm btn-comm">Gửi</button>
        </form>
      `,
        (card) => {
          const listEl = card.querySelector<HTMLElement>('[data-dm-list]');
          if (listEl) listEl.scrollTop = listEl.scrollHeight;
          const send = (txt: string) => {
            const res = sendSafeDm(peerId, peerName, txt, chatLimiter);
            if (!res.ok) {
              audioService.playSfx('err');
              errMsg = res.errorVi ?? 'Tin nhắn không hợp lệ!';
            } else {
              audioService.playSfx('ok');
              errMsg = '';
            }
            renderDm();
          };
          card.querySelectorAll<HTMLElement>('[data-dm-quick]').forEach((b) => {
            b.addEventListener('click', () => send(b.dataset.dmQuick ?? 'Chào bạn!'));
          });
          card.querySelector<HTMLFormElement>('[data-dm-form]')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget as HTMLFormElement);
            send(String(fd.get('text') ?? ''));
          });
        },
      );
    };
    renderDm();
  };

  const openNpcQuestModal = (npcId: string, npcName: string) => {
    const info = getNpcQuestStatus(npcId);
    if (!info) return;
    const { quest, status } = info;
    let feedback = '';
    const renderQ = () => {
      const latest = getNpcQuestStatus(npcId);
      const curSt = latest?.status ?? status;
      const order = quest.quizChoices ? shuffledOrder(quest, quest.quizChoices.length) : [];
      openModal(
        `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <div>
            <h3 style="margin:0;font-size:18px;">📜 Nhiệm vụ · ${escapeHtml(quest.titleVi)}</h3>
            <div style="font-size:12px;color:#6A637B;">Từ ${escapeHtml(npcName)} · Phần thưởng: <strong style="color:#0E7A64;">+${quest.rewardXu} Xu</strong></div>
          </div>
          <button type="button" class="btn btn-sm btn-soft" data-modal-close>✕</button>
        </div>
        <div style="padding:12px;border-radius:14px;background:#F7F3EC;border:1.5px solid #E6DDD0;margin-bottom:12px;">
          ${
            isChineseEnvScene(engine.getScene().id)
              ? `<div style="font-size:16px;font-weight:800;">${escapeHtml(quest.introZh)}</div>
                 <div style="font-size:12.5px;color:#5D5670;font-family:'Segoe UI','Noto Sans',Arial,sans-serif;margin-top:2px;">${escapeHtml(generatePinyin(quest.introZh))}</div>`
              : ''
          }
          <div style="font-size:13px;font-weight:700;color:#352832;margin-top:3px;">${escapeHtml(quest.introVi)}</div>
        </div>
        ${feedback ? `<div style="padding:7px 10px;margin-bottom:10px;border-radius:10px;background:#FFF7EB;border:1.5px solid #F59414;color:#B45309;font-size:12px;font-weight:800;">${escapeHtml(feedback)}</div>` : ''}
        ${
          curSt === 'completed'
            ? `<div style="padding:10px;border-radius:12px;background:#E8FAF4;color:#0E7A64;font-weight:800;text-align:center;">Bạn đã hoàn thành nhiệm vụ này rồi!</div>`
            : quest.kind === 'quiz_talk' && quest.quizChoices
              ? `
            <div style="font-weight:700;font-size:13px;margin-bottom:8px;">${escapeHtml(quest.quizQuestionVi ?? '')}</div>
            <div style="display:flex;flex-direction:column;gap:7px;">
              ${order.map((i) => `<button type="button" class="btn btn-soft" data-q-ans="${escapeHtml(quest.quizChoices![i])}" style="justify-content:flex-start;">${escapeHtml(quest.quizChoices![i])}</button>`).join('')}
            </div>`
              : curSt === 'ready'
                ? `<button type="button" class="btn btn-comm" data-q-deliver style="width:100%;justify-content:center;">Giao đồ &amp; Nhận +${quest.rewardXu} Xu!</button>`
                : curSt === 'active'
                  ? `<div style="padding:10px 12px;border-radius:12px;background:#FFF7EB;border:1.5px solid #F5C443;font-size:12.5px;color:#5C4033;">
                      <strong>Chỉ đường (B6):</strong> Hãy đi tới đúng xe hàng rong ở <strong>Khu Người Hoa</strong> hoặc <strong>Chợ Đêm</strong> mua món mới sau khi nhận nhiệm vụ, rồi mang quay lại gặp <strong>${escapeHtml(npcName)}</strong> để trả thưởng!
                    </div>`
                  : `<button type="button" class="btn btn-comm" data-q-accept style="width:100%;justify-content:center;">Nhận Nhiệm Vụ (+${quest.rewardXu} Xu)</button>`
        }
      `,
        (card) => {
          card.querySelector('[data-q-accept]')?.addEventListener('click', () => {
            const st = loadQuestStore();
            if (!st.active.includes(quest.id)) st.active.push(quest.id);
            saveQuestStore(st);
            audioService.playSfx('ok');
            feedback = 'Đã nhận nhiệm vụ! Hãy ghé xe hàng rong mua món ăn và mang lại đây nhé!';
            renderQ();
          });
          card.querySelector('[data-q-open-food]')?.addEventListener('click', () => openStreetVendorModal());
          card.querySelector('[data-q-deliver]')?.addEventListener('click', () => {
            if (quest.requireFoodId) addSnackToBag(quest.requireFoodId, -1);
            const st = loadQuestStore();
            st.active = st.active.filter((id) => id !== quest.id);
            if (!st.completed.includes(quest.id)) st.completed.push(quest.id);
            saveQuestStore(st);
            audioService.playSfx('ok');
            confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
            void grantWorldCoins(quest.rewardXu, `Hoàn thành nhiệm vụ: ${quest.titleVi}`);
            engine.sayPlayer({ zh: quest.doneZh, py: generatePinyin(quest.doneZh), vi: quest.doneVi });
            closeModal();
          });
          card.querySelectorAll<HTMLElement>('[data-q-ans]').forEach((b) => {
            b.addEventListener('click', () => {
              if (b.dataset.qAns === quest.quizCorrect) {
                const st = loadQuestStore();
                st.active = st.active.filter((id) => id !== quest.id);
                if (!st.completed.includes(quest.id)) st.completed.push(quest.id);
                saveQuestStore(st);
                audioService.playSfx('ok');
                confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
                void grantWorldCoins(quest.rewardXu, `Hoàn thành nhiệm vụ: ${quest.titleVi}`);
                engine.sayPlayer({ zh: quest.doneZh, py: generatePinyin(quest.doneZh), vi: quest.doneVi });
                closeModal();
              } else {
                audioService.playSfx('err');
                feedback = 'Chưa chính xác rồi, thử lại nhé!';
                renderQ();
              }
            });
          });
        },
      );
    };
    renderQ();
  };

  const openNpcMenu = (npc: LiveNpc, sx: number, sy: number) => {
    closeNpcPopup();
    const pop = document.createElement('div');
    pop.className = 'yw-npc-popup';
    pop.style.maxHeight = 'calc(100vh - 96px)';
    pop.style.overflowY = 'auto';

    const ph = npc.bubble ?? npc.def.phrases[0] ?? { zh: '', py: '', vi: 'Xin chào bạn!' };
    const npcAllowZh = isChineseEnvScene(engine.getScene().id) && /[\u4e00-\u9fff]/.test(ph.zh);
    const canRide = engine.getScene().allowVehicles && !npc.def.isPandaNpc;
    const questInfo = getNpcQuestStatus(npc.def.id);

    pop.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <div>
          <div style="font-weight:800;font-size:15px;display:flex;align-items:center;gap:5px;">
            ${npc.def.isPandaNpc ? HUD_SVG.paw : HUD_SVG.user}
            <span>${escapeHtml(npc.def.name)}</span>
            <span style="display:inline-flex;align-items:center;gap:2px;color:#D97706;font-size:12px;">${HUD_SVG.streak}${npc.def.streak}</span>
          </div>
          <div style="font-size:11.5px;color:#6A637B;">${escapeHtml(npc.def.roleVi)}</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-npc-x style="padding:2px 8px;">✕</button>
      </div>
      <div style="padding:9px 11px;border-radius:14px;background:#FFFDF7;border:2px solid #5C4033;margin-bottom:10px;position:relative;">
        ${
          npcAllowZh
            ? `
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">
                <span style="font-size:11px;color:#6A637B;font-weight:700;">Bấm từ vàng để tra nghĩa:</span>
                <button type="button" data-npc-speak-zh="${escapeHtml(ph.zh)}" title="Nghe phát âm tiếng Trung" style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;border:1.5px solid #352832;background:#10B981;color:#FFFFFF;font:800 11px inherit;cursor:pointer;">${HUD_SVG.speaker}<span>Nghe</span></button>
              </div>
              <div style="line-height:1.8;">${renderClickableHanzi(ph.zh)}</div>
              <div style="font-size:12px;color:#0D826C;font-family:'Segoe UI','Noto Sans',Arial,sans-serif;font-weight:700;margin-top:2px;">${escapeHtml(resolveDisplayPinyin(ph.zh, ph.py))}</div>
              <div style="font-size:11.5px;color:#6A637B;margin-top:3px;">${escapeHtml(ph.vi)}</div>
            `
            : `<div style="font-size:13.5px;font-weight:700;color:#352832;line-height:1.5;">${escapeHtml(ph.vi || ph.zh)}</div>`
        }
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        ${
          questInfo && questInfo.status !== 'completed'
            ? `<button type="button" class="btn btn-sm btn-comm" data-npc-quest style="grid-column:1 / -1;justify-content:center;">${questInfo.status === 'ready' ? 'Trả nhiệm vụ (+Xu!)' : questInfo.status === 'active' ? 'Xem nhiệm vụ đang làm' : 'Nhận nhiệm vụ (+Xu!)'}</button>`
            : ''
        }
        ${canRide ? `<button type="button" class="btn btn-sm btn-read" data-npc-ride style="gap:4px;">${HUD_SVG.garage}<span>Mời lên xe</span></button>` : ''}
        ${npc.def.actionOnTalk ? `<button type="button" class="btn btn-sm btn-comm" data-npc-act style="gap:4px;">${HUD_SVG.sparkle}<span>Tương tác</span></button>` : ''}
        <button type="button" class="btn btn-sm btn-vocab" data-npc-wave>Vẫy tay</button>
        <button type="button" class="btn btn-sm btn-soft" data-npc-dance>Nhảy cùng</button>
      </div>
      <div style="margin-top:8px;padding-top:8px;border-top:1.5px dashed #EAE2D7;display:grid;grid-template-columns:1fr 1fr;gap:5px;">
        <button type="button" class="btn btn-sm ${isUserFollowed(npc.def.id, currentAccountUid) ? 'btn-read' : 'btn-soft'}" data-npc-follow>${isUserFollowed(npc.def.id, currentAccountUid) ? 'Đang theo dõi' : 'Theo dõi'}</button>
        <button type="button" class="btn btn-sm ${isLocalFriend(npc.def.id) ? 'btn-read' : 'btn-soft'}" data-npc-friend>${isLocalFriend(npc.def.id) ? 'Đã kết bạn' : '+ Kết bạn'}</button>
        <button type="button" class="btn btn-sm btn-soft" data-npc-dm>Chat riêng 1–1</button>
        <button type="button" class="btn btn-sm btn-soft" data-npc-block>${blockedUsers.has(npc.def.id) ? 'Bỏ chặn' : 'Chặn'}</button>
        <button type="button" class="btn btn-sm btn-soft" data-npc-report style="grid-column:1 / -1;color:#B91C1C;">Báo cáo người chơi</button>
      </div>
    `;

    wireWordChips(pop);
    pop.querySelector<HTMLElement>('[data-npc-speak-zh]')?.addEventListener('click', (ev) => {
      const zh = (ev.currentTarget as HTMLElement).dataset.npcSpeakZh;
      if (zh && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(zh);
          u.lang = 'zh-CN';
          u.rate = 0.92;
          window.speechSynthesis.speak(u);
        } catch {
          // ignore
        }
      }
    });
    pop.querySelector('[data-npc-x]')?.addEventListener('click', closeNpcPopup);
    pop.querySelector('[data-npc-quest]')?.addEventListener('click', () => {
      closeNpcPopup();
      openNpcQuestModal(npc.def.id, npc.def.name);
    });
    pop.querySelector('[data-npc-friend]')?.addEventListener('click', () => {
      const added = toggleLocalFriend({ id: npc.def.id, name: npc.def.name, roleVi: npc.def.roleVi });
      audioService.playSfx('ok');
      showWorldToast(added ? `Đã kết bạn với ${npc.def.name}!` : `Đã hủy kết bạn với ${npc.def.name}.`);
      openNpcMenu(npc, sx, sy);
    });
    pop.querySelector('[data-npc-follow]')?.addEventListener('click', () => {
      const res = toggleFollowUser({ id: npc.def.id, name: npc.def.name, roleVi: npc.def.roleVi }, currentAccountUid);
      audioService.playSfx('ok');
      showWorldToast(res.following ? `Đã Theo dõi ${npc.def.name}!` : `Đã bỏ theo dõi ${npc.def.name}.`);
      openNpcMenu(npc, sx, sy);
    });
    pop.querySelector('[data-npc-dm]')?.addEventListener('click', () => {
      if (blockedUsers.has(npc.def.id)) {
        showWorldToast(`Bạn đang chặn ${npc.def.name} — hãy bỏ chặn trước khi nhắn riêng.`);
        return;
      }
      if (!isLocalFriend(npc.def.id)) {
        showWorldToast(`Hãy bấm "+ Kết bạn" với ${npc.def.name} trước khi nhắn riêng 1–1 nhé!`);
        return;
      }
      closeNpcPopup();
      openPrivateDmModal(npc.def.id, npc.def.name, npc.def.roleVi);
    });
    pop.querySelector('[data-npc-block]')?.addEventListener('click', () => {
      if (blockedUsers.has(npc.def.id)) {
        blockedUsers.delete(npc.def.id);
        showWorldToast(`Đã bỏ chặn ${npc.def.name}.`);
      } else {
        blockedUsers.add(npc.def.id);
        showWorldToast(`Đã chặn ${npc.def.name}. Bạn sẽ không nhận tin nhắn từ người này.`);
      }
      saveBlockedUsers();
      openNpcMenu(npc, sx, sy);
    });
    pop.querySelector('[data-npc-ride]')?.addEventListener('click', () => {
      engine.inviteNpcToCar(npc.def.id);
      closeNpcPopup();
    });
    pop.querySelector('[data-npc-act]')?.addEventListener('click', () => {
      const act = npc.def.actionOnTalk;
      closeNpcPopup();
      if (act) {
        // B3: Tìm đúng station gần NPC nhất cùng action để truyền vendorKind (mở đúng thực đơn của xe đó!)
        const matchedStation = engine
          .getScene()
          .stations.filter((st) => st.action === act)
          .sort((a, b) => Math.abs(a.x - npc.x) - Math.abs(b.x - npc.x))[0];
        handleStationAction(act, matchedStation);
      }
    });
    pop.querySelector('[data-npc-wave]')?.addEventListener('click', () => {
      engine.reactNpc(npc.def.id, 'wave');
      closeNpcPopup();
    });
    pop.querySelector('[data-npc-dance]')?.addEventListener('click', () => {
      engine.reactNpc(npc.def.id, 'dance');
      closeNpcPopup();
    });
    pop.querySelector('[data-npc-report]')?.addEventListener('click', () => {
      closeNpcPopup();
      openPoliceStationModal(openModal, {
        initialTab: 'player_report',
        prefillTarget: npc.def.name,
        sceneName: engine.getScene().nameVi,
        playerName: learnerName,
        recentChatLines: collectRecentChatContext(),
        getIdToken: getSignedInIdToken,
        onFeedback: (msg) => engine.sayPlayer(msg),
      });
    });

    hostEl.appendChild(pop);
    // Đo chiều cao & rộng thực tế sau khi render để KHÔNG BAO GIỜ bị cắt mép dưới/trên/trái/phải!
    const popW = pop.offsetWidth || 292;
    const popH = pop.offsetHeight || 320;
    const left = Math.max(12, Math.min(hostEl.clientWidth - popW - 12, sx - popW / 2));
    const top = Math.max(64, Math.min(hostEl.clientHeight - popH - 16, sy - popH * 0.45));
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
    npcPopupEl = pop;
  };

  // ==================== KHỞI CHẠY WORLD ENGINE ====================

  let engineReady = false;
  const gpsBarEl = root.querySelector('[data-yw-gps-bar]') as HTMLElement | null;
  const gpsDirEl = root.querySelector('[data-yw-gps-dir]') as HTMLElement | null;
  const gpsTextEl = root.querySelector('[data-yw-gps-text]') as HTMLElement | null;
  const gpsToggleAutoBtn = root.querySelector('[data-yw-gps-toggle-auto]') as HTMLButtonElement | null;
  const gpsCancelBtn = root.querySelector('[data-yw-gps-cancel]') as HTMLButtonElement | null;

  const refreshGpsBar = () => {
    if (!engineReady || !gpsBarEl || !gpsDirEl || !gpsTextEl || !gpsToggleAutoBtn) return;
    const status = engine.getNavigationStatus();
    if (!status.waypoint || !status.guide || status.guide.direction === 'arrived') {
      gpsBarEl.style.display = 'none';
      return;
    }
    gpsBarEl.style.display = 'inline-flex';
    gpsBarEl.classList.toggle('is-auto', status.autoWalking);
    gpsDirEl.textContent = status.guide.direction === 'left' ? '⬅' : '➡';
    const modePrefix = status.autoWalking ? 'Đang tự đi · ' : '';
    gpsTextEl.textContent = `${modePrefix}${status.guide.hintVi}`;
    gpsToggleAutoBtn.textContent = status.autoWalking ? '⏸ Dừng auto' : '🚶 Tự đi';
    gpsToggleAutoBtn.className = `yw-gps-act ${status.autoWalking ? 'is-stop' : 'is-primary'}`;
  };

  gpsToggleAutoBtn?.addEventListener('click', () => {
    if (!engineReady) return;
    const nextAuto = !engine.isAutoWalking();
    engine.setAutoWalk(nextAuto);
    refreshGpsBar();
    showWorldToast(nextAuto ? 'Đã bật Tự động đi tới — bấm phím di chuyển bất kỳ để dừng!' : 'Đã chuyển sang Tự đi theo chỉ dẫn GPS.');
  });

  gpsCancelBtn?.addEventListener('click', () => {
    if (!engineReady) return;
    engine.setNavWaypoint(null);
    refreshGpsBar();
    showWorldToast('Đã tắt dẫn đường GPS.');
  });

  const refreshMinimap = () => {
    if (!engineReady) return;
    const mmCv = root.querySelector('[data-yw-minimap]') as HTMLCanvasElement | null;
    if (mmCv) {
      const mctx = mmCv.getContext('2d');
      if (mctx) {
        mctx.save();
        mctx.setTransform(2, 0, 0, 2, 0, 0);
        drawLiveMinimap(mctx, 216, 74, engine.getMinimapSnapshot(activeDistrictId));
        mctx.restore();
      }
    }
    refreshGpsBar();
  };

  const engine = new WorldEngine(canvas, {
    playerName: learnerName,
    rankTitle: `${rank.badgeEmoji} ${rank.titleVi}`,
    avatar,
    initialScene: 'street_plaza',
    initialVehicleId: vehicleOwnership.activeVehicleId,
    ownedVehicleIds: vehicleOwnership.ownedIds,
    initialVehicleColors: vehicleOwnership.paintColors,
    callbacks: {
      onNeedVehicle: () => {
        showWorldToast('Bạn chưa sở hữu xe này — mở Showroom Gara để mua xe nhé!');
        openGarageModal();
      },
      onSceneChange: (scene) => {
        closeNpcPopup();
        const shortName = scene.nameVi.replace(/^Nội thất · /, '');
        scenePill.textContent = shortName;
        // B1.6: Tooltip ngoài 2 khu phép CHỈ hiện tiếng Việt thuần
        scenePill.title = isChineseEnvScene(scene.id) && scene.nameZh ? `${scene.nameVi} (${scene.nameZh})` : scene.nameVi;
        syncDeliveryBar();
        const hrNow = new Date().getHours();
        const isNightNow = hrNow >= 19 || hrNow < 5;
        worldBgmManager.playTrack(resolveBgmTrackForScene(scene.id, isNightNow, false));
        if (scene.id === 'int_home') {
          launchHouseInterior(null);
        }
        if (scene.kind === 'street' && !visitedOutdoorScenes.has(scene.id)) {
          visitedOutdoorScenes.add(scene.id);
          void getSignedInIdToken().then((tok) => recordUnifiedQuestProgress('dq_explore', 1, tok, currentAccountUid));
        }
      },
      onNearbyChange: (near: NearbyInteractable | null) => {
        if (near) {
          const cleanLbl = near.label.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/gu, '').trim();
          interactBtn.innerHTML = `${HUD_SVG.door}<span>${escapeHtml(cleanLbl || near.label)} (E)</span>`;
          interactBtn.classList.add('is-open');
        } else {
          interactBtn.classList.remove('is-open');
        }
      },
      onStationTrigger: handleStationAction,
      onNpcClick: openNpcMenu,
      onHudUpdate: (st) => {
        const veh = WORLD_VEHICLE_BY_ID.get(st.vehicleId) ?? WORLD_VEHICLES[0];
        const clockTxt = clockBtn.querySelector('[data-yw-clock-txt]');
        if (clockTxt) clockTxt.textContent = st.clockLabel;
        const mountLbl = mountBtn.querySelector('[data-yw-mount-lbl]');
        const actionLbl = actionBtn.querySelector('[data-yw-action-lbl]');

        if (!st.allowVehicles) {
          mountBtn.style.opacity = '0.55';
          mountBtn.classList.remove('is-mounted');
          if (mountLbl) mountLbl.textContent = 'Trong nhà';
          if (actionLbl) actionLbl.textContent = 'Nhảy';
          speedPill.textContent = 'Trong nhà';
        } else if (st.mounted) {
          mountBtn.style.opacity = '1';
          mountBtn.classList.add('is-mounted');
          if (mountLbl) mountLbl.textContent = 'Xuống xe';
          if (actionLbl) actionLbl.textContent = veh.controller === 'fly' ? 'Bay cao' : 'Tăng tốc';
          speedPill.textContent =
            veh.controller === 'fly'
              ? `Bay · ${st.speedKmh} km/h · ${st.altitudeM}m`
              : `${st.speedKmh} km/h`;
        } else if (!st.hasOwnedVehicle) {
          mountBtn.style.opacity = '0.78';
          mountBtn.classList.remove('is-mounted');
          if (mountLbl) mountLbl.textContent = 'Mua xe';
          if (actionLbl) actionLbl.textContent = 'Nhảy';
          speedPill.textContent = `${st.speedKmh} km/h`;
        } else {
          mountBtn.style.opacity = '1';
          mountBtn.classList.remove('is-mounted');
          if (mountLbl) mountLbl.textContent = 'Lên xe';
          if (actionLbl) actionLbl.textContent = 'Nhảy';
          speedPill.textContent = `${st.speedKmh} km/h`;
        }

        if (st.passengerName) {
          passengerPill.style.display = 'inline-flex';
          passengerPill.textContent = `Đang chở: ${st.passengerName}`;
        } else {
          passengerPill.style.display = 'none';
        }

        // Vẽ Minimap sống theo thời gian thực ngay góc trên phải
        refreshMinimap();
      },
    },
  });
  engineReady = true;
  refreshMinimap();

  // ==================== GẮN SỰ KIỆN HUD (LUÔN .blur() ĐỂ KHÔNG TRÙNG PHÍM SPACE/F) ====================

  const blurClick = (el: HTMLElement | null, fn: () => void) => {
    el?.addEventListener('click', (e) => {
      (e.currentTarget as HTMLElement).blur();
      fn();
    });
  };

  blurClick(mountBtn, () => {
    closeNpcPopup();
    engine.toggleMount();
  });
  blurClick(actionBtn, () => engine.triggerPrimaryAction());
  blurClick(interactBtn, () => engine.triggerNearbyInteract());
  blurClick(clockBtn, () => engine.cycleDayPeriod());
  blurClick(weatherBtn, () => engine.cycleWeather());
  blurClick(root.querySelector('[data-yw-profile-btn]'), openCharacterInventoryModal);
  blurClick(root.querySelector('[data-yw-social-quick]'), () =>
    openAccountAndFriendsModal(
      openModal,
      () => {
        void renderWorldScreen(root);
      },
      openRenameInWorldModal,
    ),
  );
  blurClick(root.querySelector('[data-yw-map-btn]'), () => openCityMapModal('city'));
  blurClick(root.querySelector('[data-yw-district-btn]'), () => openCityMapModal('district'));
  const socialHubCb = {
    getIdToken: getSignedInIdToken,
    accountId: currentAccountUid,
    onGrantLocalReward: async (xu: number, jadeLockedReward: number, _reason: string) => {
      if (xu > 0) {
        const u = await earnWorldCoins(xu);
        if (typeof u.coins === 'number') updateCoinsDisplay(u.coins);
      }
      if (jadeLockedReward > 0) {
        jadeLocked += jadeLockedReward;
        jade = jadePaid + jadeLocked;
        updateJadeDisplay(jade, jadePaid, jadeLocked);
      }
    },
    onToast: showWorldToast,
    onNavigateQuestAction: (cat: 'study' | 'world' | 'fishing' | 'pet' | 'race' | 'social') => {
      if (cat === 'study') void openAcademyModal();
      else if (cat === 'fishing') openFishingZone('west_lake');
      else if (cat === 'pet') openPetTrainingModal();
      else if (cat === 'race') openRacetrack();
      else if (cat === 'social') openMonthlyCheckinModal(openModal, closeModal, socialHubCb);
      else openCityMapModal('city');
    },
  };
  blurClick(root.querySelector('[data-yw-checkin-btn]'), () => openMonthlyCheckinModal(openModal, closeModal, socialHubCb));
  blurClick(root.querySelector('[data-yw-quests-btn]'), () => openUnifiedQuestsModal(openModal, closeModal, socialHubCb));
  blurClick(root.querySelector('[data-yw-guide-btn]'), () =>
    openNewbieGuideModal(openModal, closeModal, (act) => {
      if (act === 'study') void openAcademyModal();
      else if (act === 'fishing') openFishingZone('west_lake');
      else if (act === 'housing') openMyHomesModal(buildHousingModalContext());
      else if (act === 'race') openRacetrack();
    }),
  );

  // Pet tự động nói câu thoại dễ thương bằng tiếng Việt theo loài & độ no/thân thiết mỗi 22 giây
  const petSpeechTimerId = window.setInterval(() => {
    if (document.visibilityState !== 'visible' || activeModalEl || activeFishingCleanup || activeRacetrackCleanup) return;
    engine.showPetSpeech(pickPetVietnameseSpeech(avatar.petSpecies, petState), 4.2);
  }, 22_000);
  blurClick(root.querySelector('[data-yw-study-now]'), () => void openAcademyModal());
  blurClick(root.querySelector('[data-yw-garage-quick]'), () => openGarageModal());
  blurClick(root.querySelector('[data-yw-wardrobe-quick]'), openCharacterInventoryModal);

  blurClick(deliveryClaimBtn, () => {
    if (!activeDelivery || engine.getScene().id !== activeDelivery.targetScene) return;
    const doneOrd = activeDelivery;
    activeDelivery = null;
    syncDeliveryBar();
    const dq = claimDailyWorldCoins('delivery_order', doneOrd.rewardXu, `Giao xong ${doneOrd.itemVi}`);
    if (dq.ok) {
      petState.deliveriesDone++;
      petState.exp += 20;
      if (petState.exp >= 100) {
        petState.level++;
        petState.exp -= 100;
      }
      savePetState();
    }
    audioService.playSfx('ok');
    confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
    engine.sayPlayer({
      zh: '',
      py: '',
      vi: dq.ok
        ? `Giao xong ${doneOrd.itemVi} (+${doneOrd.rewardXu} Xu & +20 EXP Pet · ${dq.count}/${dq.max} đơn hôm nay)!`
        : `Giao xong ${doneOrd.itemVi} (đã nhận đủ ${dq.max}/${dq.max} đơn thưởng Xu hôm nay)!`,
    });
  });

  // Chat 4 kênh (Gần · Khu · Bạn · Tổng) + Chat riêng 1–1 thuần tiếng Việt & bộ lọc cứng PII/gạ gẫm
  // Lưu ý kiến trúc (A2.3): hiện tại xử lý phạm vi kênh ở mức local + NPC kênh Gần;
  // đồng bộ kênh giữa nhiều người chơi thật sẽ đi qua WebSocket/Durable Objects ở Phần E.
  const chatLimiter = new ChatRateLimiter({ persistMute: true });
  // Làn 3.2 (N-010): Đồng bộ án khóa chat 24h & số lần vi phạm từ server KV khi mở World
  void getSignedInIdToken()
    .then((tok) => fetchServerChatStatus(tok))
    .then((st) => {
      if (st) chatLimiter.syncServerChatState(st.mutedUntil, st.severeViolations);
    })
    .catch(() => {});
  const chatForm = root.querySelector('[data-yw-chat-form]') as HTMLFormElement;
  const chatInput = root.querySelector('[data-yw-chat-input]') as HTMLInputElement;
  const chatWarn = root.querySelector('[data-yw-chat-warn]') as HTMLElement;
  const chatLogEl = root.querySelector('[data-yw-chat-log]') as HTMLElement;
  const channelHintEl = root.querySelector('[data-yw-channel-hint]') as HTMLElement;
  const dmPickerEl = root.querySelector('[data-yw-dm-picker]') as HTMLElement;
  const quickWrapEl = root.querySelector('[data-yw-quick-wrap]') as HTMLElement;

  const formatHm = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const renderChatChannelView = () => {
    const meta = CHAT_CHANNEL_TABS.find((t) => t.id === activeChatChannel) ?? CHAT_CHANNEL_TABS[1];
    channelHintEl.textContent = meta.hint;
    // Câu mẫu chỉ hiện ở kênh Gần + Khu (Phần A mục 4)
    quickWrapEl.style.display = activeChatChannel === 'near' || activeChatChannel === 'zone' ? 'block' : 'none';

    if (activeChatChannel === 'dm') {
      const friends = loadLocalFriends();
      dmPickerEl.style.display = 'block';
      if (friends.length === 0) {
        dmPickerEl.innerHTML = `<div style="font-size:11.5px;color:#9A3412;background:#FEF3C7;padding:6px 9px;border-radius:10px;font-weight:700;">Chưa có bạn bè nào — hãy chạm vào người chơi ngoài phố bấm "Kết bạn" để mở Chat riêng 1–1!</div>`;
        chatLogEl.innerHTML = `<div style="color:#6A637B;font-size:12px;">Chat riêng chỉ mở giữa bạn bè đã kết bạn (bảo vệ an toàn).</div>`;
        return;
      }
      if (!friends.some((f) => f.id === activeDmFriendId)) {
        activeDmFriendId = friends[0].id;
      }
      dmPickerEl.innerHTML = `<div style="display:flex;gap:5px;flex-wrap:wrap;">${friends
        .map(
          (f) =>
            `<button type="button" data-dm-friend="${escapeHtml(f.id)}" class="yw-pill yw-btn ${f.id === activeDmFriendId ? 'yw-btn-primary' : ''}" style="padding:3px 9px;font-size:11.5px;">💬 ${escapeHtml(f.name)}</button>`,
        )
        .join('')}</div>`;
      dmPickerEl.querySelectorAll<HTMLElement>('[data-dm-friend]').forEach((b) => {
        b.addEventListener('click', () => {
          activeDmFriendId = b.dataset.dmFriend ?? '';
          renderChatChannelView();
        });
      });
      const curFriend = friends.find((f) => f.id === activeDmFriendId);
      const msgs = loadDmThread(activeDmFriendId);
      chatLogEl.innerHTML =
        msgs.length === 0
          ? `<div style="color:#6A637B;font-size:12px;">Bắt đầu trò chuyện riêng cùng bạn bè (mọi tin nhắn đều qua bộ lọc an toàn).</div>`
          : msgs
              .slice(-20)
              .map(
                (m) =>
                  `<div><strong style="color:${m.from === 'me' ? '#EE5270' : '#0E7A64'};">${escapeHtml(m.from === 'me' ? learnerName : (curFriend?.name ?? 'Bạn'))}:</strong> <span>${escapeHtml(m.vi || m.text)}</span></div>`,
              )
              .join('');
      chatLogEl.scrollTop = chatLogEl.scrollHeight;
      return;
    }

    dmPickerEl.style.display = 'none';
    const list = channelLogs[activeChatChannel];
    chatLogEl.innerHTML = list
      .slice(-20)
      .map(
        (m) =>
          `<div>${m.time ? `<span style="color:#9CA3AF;font-size:10.5px;">[${m.time}] </span>` : ''}<strong style="color:${m.sender === learnerName ? '#EE5270' : '#0E7A64'};">${escapeHtml(m.sender)}:</strong> <span>${escapeHtml(m.text)}</span></div>`,
      )
      .join('');
    chatLogEl.scrollTop = chatLogEl.scrollHeight;
  };

  const dispatchChatMessage = (rawText: string, closeAfterNear = false) => {
    const res = chatLimiter.checkAndRecord(rawText, Date.now(), activeChatChannel);
    if (!res.allowed) {
      audioService.playSfx('err');
      chatWarn.textContent = res.messageVi ?? 'Tin nhắn không hợp lệ.';
      chatWarn.style.display = 'block';
      // Làn 3.2 (N-010): Đồng bộ vi phạm PII/gạ gẫm lên server KV để tích lũy & khóa 24h xuyên tải lại trang / đổi máy!
      if (res.reason === 'pii_contact' || res.reason === 'grooming_lure') {
        void getSignedInIdToken()
          .catch(() => null)
          .then((token) =>
            recordServerChatViolation(token, {
              reason: res.reason ?? 'pii_contact',
              channel: activeChatChannel,
              sample: String(rawText ?? '').trim().slice(0, 160),
              sceneName: engine.getScene().nameVi,
              reporterName: learnerName,
            }),
          )
          .then((srv) => {
            if (srv?.ok && srv.mutedUntil) {
              chatLimiter.syncServerChatState(srv.mutedUntil, srv.severeViolations ?? 0);
            }
          })
          .catch(() => {});
      }
      // A2.4 + F2: Vi phạm xin thông tin cá nhân / gạ gẫm lần 3 → tự khóa chat 24h & gửi báo cáo quản trị thật!
      if (res.autoReport) {
        const rep = res.autoReport;
        void getSignedInIdToken()
          .catch(() => null)
          .then((token) =>
            submitSafetyReport(
              {
                ticketId: rep.id,
                kind: 'auto_chat_mod',
                reporterName: learnerName,
                targetOrCategory: learnerName,
                reason: rep.reason,
                details: 'Tự động khóa chat 24 giờ sau 3 lần vi phạm xin thông tin cá nhân / gạ gẫm.',
                sceneName: engine.getScene().nameVi,
                channel: rep.channel,
                chatContext: rep.blockedMessages,
                muteDurationMs: rep.muteDurationMs,
                createdAtMs: rep.createdAt,
              },
              token,
            ),
          );
      }
      return false;
    }
    chatWarn.style.display = 'none';
    const clean = res.sanitized;

    if (activeChatChannel === 'dm') {
      const friend = loadLocalFriends().find((f) => f.id === activeDmFriendId);
      if (!friend) {
        chatWarn.textContent = 'Chat riêng 1–1 chỉ dành cho bạn bè đã kết bạn nhé!';
        chatWarn.style.display = 'block';
        return false;
      }
      if (blockedUsers.has(friend.id)) {
        chatWarn.textContent = `Bạn đang chặn ${friend.name} — hãy bỏ chặn trước khi nhắn tin.`;
        chatWarn.style.display = 'block';
        return false;
      }
      const dmRes = sendSafeDm(friend.id, friend.name, clean, chatLimiter);
      if (!dmRes.ok) {
        chatWarn.textContent = dmRes.errorVi ?? 'Tin nhắn bị chặn bởi bộ lọc an toàn.';
        chatWarn.style.display = 'block';
        return false;
      }
      engine.sayPlayer({ zh: clean, py: '', vi: clean });
      renderChatChannelView();
      return true;
    }

    if (activeChatChannel === 'friends' && loadLocalFriends().length === 0) {
      chatWarn.textContent = 'Kênh Bạn bè yêu cầu có ít nhất 1 bạn bè — hãy bấm vào cư dân để kết bạn nhé!';
      chatWarn.style.display = 'block';
      return false;
    }

    const scopePrefix =
      activeChatChannel === 'zone'
        ? `[${engine.getScene().nameVi}] `
        : activeChatChannel === 'friends'
          ? '[Bạn bè] '
          : activeChatChannel === 'global'
            ? '[Tổng] '
            : '';

    channelLogs[activeChatChannel].push({
      sender: learnerName,
      text: `${scopePrefix}${clean}`,
      time: formatHm(),
    });
    if (channelLogs[activeChatChannel].length > 40) channelLogs[activeChatChannel].shift();

    // A2.1: Gửi tin ở MỌI kênh đều hiện bong bóng thoại trên đầu nhân vật ngay lập tức
    engine.sayPlayer({ zh: clean, py: '', vi: clean });

    // A2.2: Kênh Gần — NPC trong tầm nghe (≤260px) quay mặt & trả lời theo ngữ cảnh vào log
    if (activeChatChannel === 'near') {
      const npcReply = engine.replyNearbyNpc(clean);
      if (npcReply) {
        channelLogs.near.push({
          sender: npcReply.npcName,
          text: npcReply.replyVi,
          time: formatHm(),
        });
        if (channelLogs.near.length > 40) channelLogs.near.shift();
      }
      if (closeAfterNear) {
        safeChatOpen = false;
        chatDrawer.classList.remove('is-open');
      }
    }
    renderChatChannelView();
    return true;
  };

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (dispatchChatMessage(chatInput.value, activeChatChannel === 'near')) {
      chatInput.value = '';
      chatInput.blur();
    }
  });

  const renderSafeChatList = () => {
    const grp = SAFE_CHAT_GROUPS.find((g) => g.id === activeChatGroup) ?? SAFE_CHAT_GROUPS[0];
    chatList.innerHTML = grp.phrases
      .map(
        (text, idx) => `
        <button type="button" class="btn btn-sm btn-soft" data-send-safe="${idx}" style="justify-content:flex-start;text-align:left;width:100%;font-size:12.5px;">
          💬 ${escapeHtml(text)}
        </button>`,
      )
      .join('');
    chatList.querySelectorAll<HTMLElement>('[data-send-safe]').forEach((b) => {
      b.addEventListener('click', () => {
        const text = grp.phrases[Number(b.dataset.sendSafe)];
        if (text) dispatchChatMessage(text, activeChatChannel === 'near');
      });
    });
  };
  renderSafeChatList();
  renderChatChannelView();

  root.querySelectorAll<HTMLElement>('[data-chat-channel]').forEach((b) => {
    b.addEventListener('click', () => {
      b.blur();
      activeChatChannel = (b.dataset.chatChannel as ChatChannelId) ?? 'zone';
      chatWarn.style.display = 'none';
      root.querySelectorAll<HTMLElement>('[data-chat-channel]').forEach((x) => {
        x.classList.toggle('yw-btn-primary', x.dataset.chatChannel === activeChatChannel);
      });
      renderChatChannelView();
    });
  });

  root.querySelectorAll<HTMLElement>('[data-chat-grp]').forEach((b) => {
    b.addEventListener('click', () => {
      b.blur();
      activeChatGroup = b.dataset.chatGrp ?? activeChatGroup;
      root.querySelectorAll<HTMLElement>('[data-chat-grp]').forEach((x) => {
        x.classList.toggle('yw-btn-primary', x.dataset.chatGrp === activeChatGroup);
      });
      renderSafeChatList();
    });
  });

  blurClick(root.querySelector('[data-yw-chat-toggle]'), () => {
    closeNpcPopup();
    safeChatOpen = !safeChatOpen;
    chatDrawer.classList.toggle('is-open', safeChatOpen);
    if (safeChatOpen) renderChatChannelView();
  });

  const emotePop = root.querySelector('[data-yw-emote-pop]') as HTMLElement | null;
  blurClick(root.querySelector('[data-yw-emote-toggle]'), () => {
    closeNpcPopup();
    safeChatOpen = false;
    chatDrawer.classList.remove('is-open');
    emotePop?.classList.toggle('is-open');
  });

  root.querySelectorAll<HTMLElement>('[data-yw-emote]').forEach((b) => {
    blurClick(b, () => {
      engine.triggerEmote((b.dataset.ywEmote as WorldEmote) ?? 'wave');
      emotePop?.classList.remove('is-open');
    });
  });

  // Đóng popup chat/emote nếu click ra nền canvas trống
  canvas.addEventListener('pointerdown', () => {
    if (safeChatOpen) {
      safeChatOpen = false;
      chatDrawer.classList.remove('is-open');
    }
    emotePop?.classList.remove('is-open');
  });

  // === CẦN GẠT TRÒN CẢM ỨNG 360° (VIRTUAL ANALOG JOYSTICK — PC & MOBILE!) ===
  const joyBase = root.querySelector('[data-yw-joystick]') as HTMLElement | null;
  const joyKnob = root.querySelector('[data-yw-joy-knob]') as HTMLElement | null;
  let activeJoyPointerId: number | null = null;
  const maxJoyRadius = 34;

  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
    if (!joyBase || !joyKnob) return;
    const rect = joyBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxJoyRadius) {
      dx = (dx / dist) * maxJoyRadius;
      dy = (dy / dist) * maxJoyRadius;
    }
    joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    const nx = Math.abs(dx) < 5 ? 0 : dx / maxJoyRadius;
    const ny = Math.abs(dy) < 5 ? 0 : dy / maxJoyRadius;
    engine.setJoystick(nx, ny);
  };

  const resetJoystick = () => {
    activeJoyPointerId = null;
    if (joyKnob) {
      joyKnob.classList.remove('is-dragging');
      joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
    }
    engine.setJoystick(0, 0);
  };
  resetJoyRef = resetJoystick;

  const onWindowPointerEnd = (e: PointerEvent) => {
    if (activeJoyPointerId !== null && e.pointerId === activeJoyPointerId) {
      resetJoystick();
    }
  };
  window.addEventListener('pointerup', onWindowPointerEnd);
  window.addEventListener('pointercancel', resetJoystick);
  window.addEventListener('blur', resetJoystick);

  if (joyBase && joyKnob) {
    joyBase.addEventListener('pointerdown', (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      activeJoyPointerId = e.pointerId;
      joyKnob.classList.add('is-dragging');
      try {
        joyBase.setPointerCapture(e.pointerId);
      } catch {
        // Bỏ qua nếu môi trường test không hỗ trợ pointer capture
      }
      updateJoystickFromEvent(e.clientX, e.clientY);
    });
    joyBase.addEventListener('pointermove', (e: PointerEvent) => {
      if (activeJoyPointerId !== e.pointerId) return;
      e.preventDefault();
      updateJoystickFromEvent(e.clientX, e.clientY);
    });
    joyBase.addEventListener('pointerup', (e: PointerEvent) => {
      if (activeJoyPointerId !== e.pointerId) return;
      resetJoystick();
    });
    joyBase.addEventListener('pointercancel', resetJoystick);
    joyBase.addEventListener('lostpointercapture', resetJoystick);
  }

  // Mở màn Tạo Nhân Vật Nam / Nữ + Đặt tên CHỈ SAU KHI đã qua Cổng Đăng nhập & Đồng ý Điều khoản v1.1!
  let closeCreatorFn: (() => void) | null = null;
  const maybeOpenCreator = () => {
    if (closeCreatorFn || hasCompletedCharacterCreation() || isWorldEntryGateActive()) return;
    closeCreatorFn = openCharacterCreatorModal(avatar, {
      allowClose: true,
      initialName: learnerName,
      onComplete: (nextAvatar, chosenName) => {
        closeCreatorFn = null;
        avatar = nextAvatar;
        engine.setAvatar(avatar);
        if (chosenName) {
          learnerName = chosenName;
          engine.setPlayerName(learnerName);
          const nameEl = root.querySelector('[data-yw-name]');
          if (nameEl) nameEl.textContent = learnerName;
          void saveSettings({ learnerName });
        }
        refreshMiniPortrait();
        audioService.playSfx('ok');
        showWorldToast(`Chào mừng ${learnerName} gia nhập Thành Phố Ngọc Bảo!`);
      },
    });
  };
  maybeOpenCreator();
  window.addEventListener('yubao-entry-gate-passed', maybeOpenCreator);

  // Làn 4 (N-007 — NĐ 147/2024): Đếm giờ chơi Yubao World phía server theo ngày VN; dưới 18 tuổi dừng World đúng 60 phút/ngày (Học viện không giới hạn!)
  let under18CutoffEl: HTMLElement | null = null;
  const showUnder18CutoffModal = () => {
    if (under18CutoffEl) return;
    engine.clearInputs();
    const wrap = document.createElement('div');
    wrap.className = 'yw-modal-backdrop';
    wrap.style.zIndex = '98';
    wrap.innerHTML = `
      <div class="yw-modal-card" role="dialog" aria-modal="true" style="max-width:460px;text-align:center;">
        <h3 style="margin:0 0 8px;font-size:20px;color:#B91C1C;">Đã hết 60 phút chơi Yubao World hôm nay</h3>
        <p style="margin:0 0 10px;font-size:13.5px;line-height:1.55;color:#352832;">
          Theo quy định <strong>Nghị định 147/2024/NĐ-CP</strong> dành cho người chơi dưới 18 tuổi, thời gian chơi trong Yubao World tối đa <strong>60 phút/ngày</strong> (giờ Việt Nam) và sẽ mở lại vào ngày mai.
        </p>
        <p style="margin:0 0 14px;font-size:13px;color:#0E7A64;font-weight:700;">
          Phần Học Tiếng Trung (Học Viện, Ôn tập, Nghe, Viết) vẫn mở không giới hạn!
        </p>
        <button type="button" class="btn btn-read" data-u18-go-learn style="width:100%;justify-content:center;">Chuyển sang Học Viện Tiếng Trung ngay</button>
      </div>
    `;
    wrap.querySelector('[data-u18-go-learn]')?.addEventListener('click', () => {
      wrap.remove();
      under18CutoffEl = null;
      window.location.hash = '#/practice';
    });
    document.body.appendChild(wrap);
    under18CutoffEl = wrap;
  };

  const runComplianceHeartbeat = async (deltaSec: number) => {
    const token = await getSignedInIdToken().catch(() => null);
    const hb = await sendWorldPlaytimeHeartbeat(token, deltaSec, currentAccountUid);
    if (hb.blocked) showUnder18CutoffModal();
  };
  void runComplianceHeartbeat(1);
  const complianceHeartbeatId = window.setInterval(() => {
    if (document.visibilityState === 'visible') {
      void runComplianceHeartbeat(60);
    }
  }, 60_000);
  const localCompProfile = loadLocalComplianceProfile(currentAccountUid);
  if (localCompProfile) {
    root.dataset.ageTier = localCompProfile.ageTier;
    root.dataset.ageLabel = ageTierLabelVi(localCompProfile.ageTier);
  }

  // Theo dõi thời gian chơi trong ngày: đạt 3 tiếng (180 phút) hiện thông báo nhắc nghỉ ngơi đúng quy định Việt Nam
  const stopPlaytimeGuard = startWorldPlaytimeGuard((reminderMessage) => {
    openModal(
      `
      <div style="text-align:center;padding:10px 6px;">
        <div style="display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;border-radius:999px;background:#FEF3C7;border:2px solid #D97706;margin-bottom:10px;">
          ${HUD_SVG.info}
        </div>
        <h3 style="margin:0 0 8px;font-size:20px;color:#352832;">Nhắc nhở sức khỏe</h3>
        <p style="margin:0 0 8px;font-size:15px;font-weight:800;color:#B45309;line-height:1.5;">${escapeHtml(reminderMessage)}</p>
        <p style="margin:0 0 16px;font-size:12.5px;color:#6A637B;">${escapeHtml(VN_HEALTH_WARNING_TEXT)}.</p>
        <button type="button" class="btn btn-read" data-modal-close style="min-width:180px;justify-content:center;">Đã hiểu, tôi sẽ nghỉ ngơi</button>
      </div>`,
    );
  });

  // Cầu điều hướng & đọc trạng thái cho bộ kiểm thử QA tự động (qa/world.spec.ts — F1)
  const qaBridge = {
    goScene: (sceneId: SceneId, spawnX?: number) => {
      closeModal();
      closeNpcPopup();
      if (activeFishingCleanup) {
        activeFishingCleanup();
        activeFishingCleanup = null;
      }
      if (activeHouseView) {
        activeHouseView.destroy();
        activeHouseView = null;
      }
      engine.jumpToSceneImmediate(sceneId, spawnX);
    },
    openFishing: (zone: FishZone) => {
      closeModal();
      closeNpcPopup();
      openFishingZone(zone);
    },
    closeFishing: () => {
      if (activeFishingCleanup) {
        activeFishingCleanup();
        activeFishingCleanup = null;
      }
    },
    openGarage: () => openGarageModal(),
    openInventory: () => openCharacterInventoryModal(),
    closeModal: () => closeModal(),
    getState: () => ({
      ...engine.getQaSnapshot(),
      fishingOpen: Boolean(activeFishingCleanup),
    }),
  };
  (window as unknown as { __yubaoWorldQa?: typeof qaBridge }).__yubaoWorldQa = qaBridge;

  // N-069: Phím Escape đóng ngay modal, popup NPC hoặc hộp chat đang mở
  const onGlobalEscape = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return;
    if (activeModalEl) {
      closeModal();
    } else if (npcPopupEl) {
      closeNpcPopup();
    } else if (safeChatOpen) {
      safeChatOpen = false;
      chatDrawer.classList.remove('is-open');
    }
  };
  window.addEventListener('keydown', onGlobalEscape);

  return () => {
    unsubAdminSync();
    window.removeEventListener('keydown', onGlobalEscape);
    window.clearInterval(petSpeechTimerId);
    activeRacetrackCleanup?.();
    worldBgmManager.fadeOutAndStop();
    window.clearInterval(complianceHeartbeatId);
    under18CutoffEl?.remove();
    delete (window as unknown as { __yubaoWorldQa?: typeof qaBridge }).__yubaoWorldQa;
    stopPlaytimeGuard();
    window.removeEventListener('yubao-entry-gate-passed', maybeOpenCreator);
    window.removeEventListener('pointerup', onWindowPointerEnd);
    window.removeEventListener('pointercancel', resetJoystick);
    window.removeEventListener('blur', resetJoystick);
    closeCreatorFn?.();
    activeFishingCleanup?.();
    activeHouseView?.destroy();
    closeModal();
    closeNpcPopup();
    engine.dispose();
  };
}
