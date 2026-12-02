import confetti from 'canvas-confetti';
import { renderAppShell } from '../components/AppShell';
import {
  createBao3DStage,
  loadSavedChromas,
  type Bao3DStageHandle,
} from '../components/Bao3DStage';
import { renderBaoPhoto, wireBaoPhoto } from '../components/BaoPhoto';
import { baoStageLayers, renderBaoStage } from '../components/BaoStage';
import { probeGlbAsset } from '../services/bao3d/probeGlb';
import {
  getOwnedItemIds,
  getUnlockedPoses,
  resolveEquippedPose,
  resolveWardrobe,
} from '../services/shopCatalog';
import { iconSvg } from '../components/Icons';
import { sceneArtHtml, wireSceneArt } from '../components/SceneArt';
import {
  buildJourney,
  completedTopicIds,
  currentNode,
  isJourneyComplete,
  isNodeDone,
  JOURNEY_LEGS,
  MAP_IMAGE_URL,
  placeIntroShort,
  type JourneyNode,
} from '../data/journey';
import { audioService } from '../services/audioPlayer';
import {
  collectStageAssetUrls,
  loadCurriculum,
  loadStageBundle,
} from '../services/contentLoader';
import { precacheStageAssets, requestPersistentStorage } from '../services/pwa';
import {
  ensureProgress,
  ensureSettings,
  filterQueue,
  getAllCards,
  getCoins,
  getTodayXp,
  passLessons,
} from '../services/srsEngine';
import type { StageMeta } from '../types/curriculum';
import { escapeHtml } from '../utils/html';

/** Màu huy hiệu số chặng trong danh sách ngày (trình bày thuần). */
const LEG_BADGE: { bg: string; lip: string }[] = [
  { bg: 'var(--comm)', lip: 'var(--comm-lip)' },
  { bg: 'var(--read)', lip: 'var(--read-lip)' },
  { bg: 'var(--listen)', lip: 'var(--listen-lip)' },
  { bg: 'var(--vocab)', lip: 'var(--vocab-lip)' },
  { bg: 'var(--write)', lip: 'var(--write-lip)' },
  { bg: 'var(--review)', lip: 'var(--review-lip)' },
  { bg: 'var(--comm)', lip: 'var(--comm-lip)' },
  { bg: 'var(--read)', lip: 'var(--read-lip)' },
];

const STAGE_PALETTE: Record<string, { bg: string; lip: string }> = {
  comm: { bg: 'var(--comm-soft)', lip: 'var(--comm)' },
  read: { bg: 'var(--read-soft)', lip: 'var(--read)' },
  review: { bg: 'var(--review-soft)', lip: 'var(--review)' },
  write: { bg: 'var(--write-soft)', lip: 'var(--write)' },
};

export async function renderMapScreen(root: HTMLElement): Promise<() => void> {
  const [curriculum, progress, settings, cards] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    getAllCards(),
  ]);

  const completedSet = new Set(progress.completedLessons);
  const coins = getCoins(progress);

  const nodes = buildJourney(curriculum);
  const doneTopicIds = completedTopicIds(curriculum, completedSet);
  const current = currentNode(nodes, completedSet);
  const journeyDone = isJourneyComplete(nodes, completedSet);

  const stageCompletionRatio = (st: StageMeta): number => {
    const ids = st.topics.flatMap((t) => t.lessonIds);
    if (ids.length === 0) return 0;
    const done = ids.filter((id) => completedSet.has(id)).length;
    return done / ids.length;
  };

  let activeModal: HTMLElement | null = null;
  let keyHandler: ((e: KeyboardEvent) => void) | null = null;

  const setKey = (fn: ((e: KeyboardEvent) => void) | null) => {
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    keyHandler = fn;
    if (fn) document.addEventListener('keydown', fn);
  };

  const closeModal = () => {
    activeModal?.remove();
    activeModal = null;
  };

  const dueCount = filterQueue(cards, 'due').length;
  const goalXp = settings.dailyGoalMinutes * 4;
  const pct = Math.min(100, Math.round((getTodayXp(progress) / Math.max(1, goalXp)) * 100));

  const body = renderAppShell({
    root,
    activeTab: 'map',
    title: 'Hành trình du học cùng Bao',
    progress,
    settings,
  });

  const pinHtml = (node: JourneyNode) => {
    const done = isNodeDone(node, completedSet, doneTopicIds);
    const isCurrent = node.day === current.day && !done;
    const cls = [
      'journey-pin',
      done ? 'is-done' : '',
      isCurrent ? 'is-current' : '',
      node.kind === 'review' ? 'is-review' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const label =
      node.kind === 'topic'
        ? `Ngày ${node.day}: ${node.place.name} — Chủ đề ${node.topic?.id ?? ''} ${node.topic?.title ?? ''}`
        : `Ngày ${node.day}: ${node.place.name} — Ngày ôn tập`;
    // Ghim LUÔN hiện số ngày; trạng thái chỉ qua màu nền + huy hiệu góc nhỏ
    // (✓ = đã xong, ↺ = ngày ôn tập) — không còn cảnh ↺ thay số ngày.
    const badge = done
      ? '<span class="journey-pin-badge is-done-badge" aria-hidden="true">✓</span>'
      : node.kind === 'review'
        ? '<span class="journey-pin-badge is-review-badge" aria-hidden="true">↺</span>'
        : '';
    const pinLabel = isCurrent
      ? `<span class="journey-pin-label">📍 ${escapeHtml(node.place.name)}</span>`
      : '';
    const topicLine =
      node.kind === 'topic'
        ? `Chủ đề ${node.topic?.id ?? ''}: ${escapeHtml(node.topic?.title ?? '')}`
        : `↻ Ngày ôn tập${node.uptoTopic ? ` · tới Chủ đề ${node.uptoTopic.id}` : ''}`;
    const statusChip = done
      ? '<span class="chip journey-status is-done">✓ Đã xong</span>'
      : isCurrent
        ? '<span class="chip journey-status is-current">▶ Đang tới</span>'
        : '<span class="chip journey-status">Chưa học</span>';
    return `
      <div class="journey-pin-wrap" style="left:${node.place.x}%;top:${node.place.y}%;" data-pin-wrap>
        <button type="button" class="${cls}" data-pin-btn aria-haspopup="true" aria-expanded="false"><span class="sr-only">${escapeHtml(label)}: </span>${pinLabel}${node.day}${badge}</button>
        <div class="journey-pop" role="dialog" aria-label="Thông tin ${escapeHtml(label)}">
          <div class="journey-pop-media">${sceneArtHtml(node.place, node.legIndex, { alt: `Cảnh ${node.place.name}`, pop: true })}</div>
          <div class="journey-pop-body">
            <div class="journey-pop-title">Ngày ${node.day}/34 · ${escapeHtml(node.place.name)}</div>
            <div class="journey-pop-meta">${escapeHtml(node.legTitle)}<br />${topicLine}</div>
            <p class="journey-pop-intro">${escapeHtml(placeIntroShort(node.place))}</p>
            <div class="journey-pop-foot">
              ${statusChip}
              ${done ? '' : `<button type="button" class="journey-pop-pass" data-pass-day="${node.day}" title="Đánh dấu ngày này đã hoàn thành (khôi phục tiến độ bị mất)">Pass</button>`}
              <a href="#/day/${node.day}" class="btn btn-sm btn-comm journey-pop-cta">Mở ngày này →</a>
            </div>
          </div>
          <button type="button" class="journey-pop-close" data-pop-close aria-label="Đóng thông tin">${iconSvg('close', 14)}</button>
        </div>
      </div>`;
  };

  const legHtml = (legIndex: number) => {
    const leg = JOURNEY_LEGS[legIndex];
    const legNodes = nodes.filter((n) => n.legIndex === legIndex);
    const legDone = legNodes.filter((n) => isNodeDone(n, completedSet, doneTopicIds)).length;
    const legPct = legNodes.length ? Math.round((legDone / legNodes.length) * 100) : 0;
    const badge = LEG_BADGE[legIndex % LEG_BADGE.length];
    return `
      <section class="clay-card journey-leg">
        <div class="journey-leg-head">
          <span class="journey-leg-badge" style="background:${badge.bg};box-shadow:0 3px 0 ${badge.lip};">${legIndex + 1}</span>
          <h3>${escapeHtml(leg.title)}</h3>
          <span class="journey-leg-progress">
            <span class="journey-leg-bar"><i style="--p:${legPct / 100};"></i></span>
            Xong ${legDone}/${legNodes.length}
          </span>
        </div>
        ${legNodes
          .map((node) => {
            const done = isNodeDone(node, completedSet, doneTopicIds);
            const isCurrent = node.day === current.day && !done;
            const sub =
              node.kind === 'topic'
                ? `Chủ đề ${node.topic?.id ?? ''} · ${escapeHtml(node.topic?.title ?? '')}`
                : `↻ Ôn tập ${node.uptoTopic ? `tới Chủ đề ${node.uptoTopic.id}` : 'toàn bộ đã học'}`;
            // Huy hiệu dòng ngày cũng luôn giữ số ngày + huy hiệu góc nhỏ, đồng bộ với ghim bản đồ.
            const rowBadge = done
              ? '<span class="journey-row-badge is-done-badge" aria-hidden="true">✓</span>'
              : node.kind === 'review'
                ? '<span class="journey-row-badge is-review-badge" aria-hidden="true">↺</span>'
                : '';
            const rowCls = [
              'journey-row',
              done ? 'is-done' : '',
              isCurrent ? 'is-current' : '',
              node.kind === 'review' ? 'is-review' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return `
              <a href="#/day/${node.day}" class="${rowCls}">
                <span class="journey-row-thumb">${sceneArtHtml(node.place, node.legIndex, { mini: true })}<span class="journey-row-day">${node.day}</span>${rowBadge}</span>
                <span class="journey-row-main">
                  <span class="journey-row-name">${escapeHtml(node.place.name)}</span>
                  <span class="journey-row-sub">${sub}</span>
                </span>
                ${
                  done
                    ? '<span class="chip journey-status is-done">✓ Xong</span>'
                    : isCurrent
                      ? '<span class="chip journey-status is-current">▶ Tiếp theo</span>'
                      : '<span class="chip journey-status">Chưa học</span>'
                }
                <span class="journey-row-arrow" aria-hidden="true">›</span>
              </a>
            `;
          })
          .join('')}
      </section>
    `;
  };

  const stageCardHtml = (st: StageMeta) => {
    const palette = STAGE_PALETTE[st.colorToken] ?? STAGE_PALETTE.comm;
    const ratioPct = Math.round(stageCompletionRatio(st) * 100);
    const storyId = st.storyChapter.readingId ?? `story-c${st.id}`;
    const testId = st.stageTestId ?? `stage-${st.id}-test`;
    const testDone = completedSet.has(testId);
    const storyDone = (progress.completedStories ?? []).includes(storyId);
    return `
      <section class="clay-card" style="padding:18px;background:${palette.bg};border-color:${palette.lip};">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
          <h3 style="margin:0;font-size:18px;font-weight:800;">${escapeHtml(st.title)}</h3>
          <span class="chip" style="font-size:12px;">${ratioPct}% hoàn thành</span>
        </div>
        <p style="margin:0 0 12px;color:var(--ink-muted);font-size:13.5px;">${escapeHtml(st.subtitle)}</p>

        <div style="padding:12px;border-radius:14px;background:var(--surface);border:1.5px solid var(--border);margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:14px;">🗣️ Luyện nói: ${escapeHtml(st.storyChapter.title)}</strong>
            ${storyDone ? iconSvg('crown', 16) : ''}
          </div>
          <p style="margin:4px 0 10px;font-size:12.5px;color:var(--ink-muted);">${escapeHtml(st.storyChapter.teaserVi)}</p>
          <a href="#/speaking" class="btn btn-sm btn-comm" style="width:100%;">Tới Luyện nói →</a>
        </div>

        <div style="padding:12px;border-radius:14px;background:var(--surface);border:1.5px solid var(--border);margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:14px;">🏆 Kiểm tra cuối chặng</strong>
            ${testDone ? iconSvg('crown', 16) : ''}
          </div>
          <p style="margin:4px 0 10px;font-size:12.5px;color:var(--ink-muted);">8 câu trộn 4 kỹ năng (+60 XP, +100 Xu Tre & huy hiệu).</p>
          <a href="#/stage-test/${escapeHtml(testId)}" class="btn btn-sm btn-review" style="width:100%;">${testDone ? 'Làm lại kiểm tra' : 'Kiểm tra cuối chặng →'}</a>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${
            st.grammarNotes.length > 0
              ? `<button type="button" class="btn btn-sm btn-soft" data-open-notebook="${st.id}">${iconSvg('book', 16)} Sổ tay ngữ pháp</button>`
              : ''
          }
          <button type="button" class="btn btn-sm btn-soft" data-cache-stage="${st.id}">${iconSvg('download', 16)} Tải offline</button>
        </div>
        <div data-cache-status="${st.id}" style="margin-top:8px;font-size:13px;color:var(--ink-muted);"></div>
      </section>
    `;
  };

  const heroNextSub =
    current.kind === 'topic'
      ? `Chủ đề ${current.topic?.id ?? ''}: ${escapeHtml(current.topic?.title ?? '')}`
      : 'Ngày ôn tập củng cố kiến thức';

  const heroWardrobe = resolveWardrobe(progress);
  const heroHasWardrobe = baoStageLayers(heroWardrobe).applied.length > 0;

  body.innerHTML = `
    <!-- Hero: Bao tương tác + tiến độ hành trình + điểm đến tiếp theo -->
    <section class="clay-card journey-hero">
      <div class="hero-grid">
        <div class="hero-bao" data-map-bao>
          ${
            heroHasWardrobe
              ? renderBaoStage(heroWardrobe, { height: 170, chips: false })
              : renderBaoPhoto({ size: 160 })
          }
        </div>
        <div class="hero-main">
          <div class="hero-greeting">✨ Chào ${escapeHtml(settings.learnerName)}!</div>
          <h2 class="hero-title">Hành trình 34 ngày vòng quanh Trung Quốc</h2>
          <div class="hero-chips">
            ${journeyDone
              ? `<span class="chip" style="background:var(--comm-soft);border-color:var(--comm);">🏁 Đã hoàn thành 34/34 ngày</span>`
              : `<span class="chip" style="background:var(--comm-soft);border-color:var(--comm);">📍 Ngày ${current.day}/34 · Chặng ${current.legIndex + 1}/8</span>`}
            <span class="chip" style="background:var(--read-soft);border-color:var(--read);">✓ Đã xong ${doneTopicIds.size}/28 chủ đề</span>
            <span class="chip coin-chip">🎋 ${coins} Xu Tre</span>
          </div>
          ${journeyDone
            ? `<p class="hero-next-line">
            🎉 Bạn đã đi hết 34 ngày — từ Quảng Châu tới Lhasa!
            Tiếp theo: giữ lửa bằng Ôn tập nhanh mỗi ngày — thẻ nào đến hạn, Bao sẽ nhắc bạn.
          </p>`
            : `<p class="hero-next-line">
            Tiếp theo: <strong style="color:var(--ink);">Ngày ${current.day} — ${escapeHtml(current.place.name)}</strong>
            ${current.kind === 'topic' ? `· Chủ đề ${current.topic?.id ?? ''}: ${escapeHtml(current.topic?.title ?? '')}` : '· Ngày ôn tập củng cố kiến thức'}
          </p>`}
          <div class="hero-cta">
            ${journeyDone
              ? `<a href="#/review/quick" class="btn btn-comm btn-lg" data-journey-start>⚡ Ôn tập nhanh →</a>`
              : `<a href="#/day/${current.day}" class="btn btn-comm btn-lg" data-journey-start>Tới Ngày ${current.day} →</a>`}
            <a href="#/shop" class="btn btn-review">🛍️ Tiệm Bao</a>
            <a href="#/review" class="btn btn-soft">Ôn tập (${dueCount})</a>
          </div>
        </div>
        ${journeyDone
          ? `<a class="hero-next" href="#/review/quick">
          <div class="hero-next-media">${sceneArtHtml(current.place, current.legIndex, { alt: `Cảnh 3D ${current.place.name}` })}</div>
          <div class="hero-next-body">
            <div class="hero-next-kicker">🏁 ĐÃ VỀ ĐÍCH · LHASA</div>
            <div class="hero-next-name">Bạn đã hoàn thành hành trình!</div>
            <div class="hero-next-sub">34 ngày · 34 địa điểm · 28 chủ đề tiếng Trung — từ lời chào đầu tiên ở Quảng Châu tới tình huống khẩn cấp ở Lhasa, bạn đã đi hết một vòng Trung Quốc cùng Bao.</div>
          </div>
        </a>`
          : `<a class="hero-next" href="#/day/${current.day}">
          <div class="hero-next-media">${sceneArtHtml(current.place, current.legIndex, { alt: `Cảnh 3D ${current.place.name}` })}</div>
          <div class="hero-next-body">
            <div class="hero-next-kicker">📍 Điểm đến tiếp theo · Ngày ${current.day}/34</div>
            <div class="hero-next-name">${escapeHtml(current.place.name)}</div>
            <div class="hero-next-sub">${heroNextSub}</div>
          </div>
        </a>`}
      </div>
    </section>

    <!-- Bản đồ hành trình 34 ngày -->
    <section class="clay-card journey-map-card">
      <div class="journey-map-head">
        <h2>🗺️ Bản đồ hành trình</h2>
        <span class="chip" style="background:var(--listen-soft);border-color:var(--listen);">34 ngày · 8 chặng</span>
      </div>
      <div class="journey-map">
        <img src="${MAP_IMAGE_URL}" alt="Bản đồ 3D Trung Quốc — hành trình 34 ngày của Bao" />
        <div class="journey-pop-backdrop" aria-hidden="true"></div>
        ${nodes.map(pinHtml).join('')}
        <div class="journey-legend" aria-hidden="true">
          <span><i class="dot" style="background:var(--read);"></i>Đã xong <b class="legend-badge is-done-badge">✓</b></span>
          <span><i class="dot" style="background:var(--comm);"></i>Đang tới</span>
          <span><i class="dot" style="background:var(--review);"></i>Ngày ôn tập <b class="legend-badge is-review-badge">↺</b></span>
          <span><i class="dot" style="background:#FFFFFF;border:1.5px solid var(--border-path);"></i>Chưa học</span>
        </div>
      </div>
      <p class="journey-map-hint">Di chuột hoặc chạm vào ghim số ngày để xem trước thông tin địa điểm — bấm “Mở ngày này” trong thẻ bật lên (hoặc dòng ngày bên dưới) để vào bài học của ngày đó.</p>
    </section>

    <div style="display:grid;grid-template-columns:minmax(0,750px) minmax(260px,330px);gap:24px;align-items:start;" class="map-grid">
      <div>
        ${JOURNEY_LEGS.map((_, idx) => legHtml(idx)).join('')}
      </div>

      <aside style="display:flex;flex-direction:column;gap:16px;position:sticky;top:20px;">
        <div class="clay-card" style="padding:18px;text-align:center;background:linear-gradient(180deg, #FFFFFF 0%, #FFF6D6 100%);border-color:var(--review);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span class="chip" style="font-size:12px;background:var(--surface);">🐼 Gấu trúc Bao</span>
            <span class="chip coin-chip" style="font-size:13px;">🎋 ${coins} Xu</span>
          </div>
          <div data-bao-card style="display:flex;justify-content:center;">${renderBaoPhoto({ size: 120 })}</div>
          <p style="margin:6px 0 12px;font-size:13px;color:var(--ink-muted);">Học thêm bài để nhận Xu Tre sắm mũ, áo hoodie, kính sao & trà sữa cho Bao!</p>
          <a href="#/shop" class="btn btn-comm btn-sm" style="width:100%;">🛍️ Mở Tiệm Thời Trang Bao</a>
        </div>

        <div class="clay-card" style="padding:18px;">
          <h2 style="margin:0 0 12px;font-size:18px;">Mục tiêu hôm nay</h2>
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
            <div style="width:62px;height:62px;border-radius:999px;background:conic-gradient(var(--read) ${pct * 3.6}deg, var(--border) 0deg);display:flex;align-items:center;justify-content:center;">
              <div style="width:46px;height:46px;border-radius:999px;background:var(--surface);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;">${pct}%</div>
            </div>
            <div>
              <div style="font-weight:800;">${settings.dailyGoalMinutes} phút/ngày (+40 Xu)</div>
              <div style="font-size:13px;color:var(--ink-muted);">${dueCount} thẻ đến hạn ôn tập</div>
            </div>
          </div>
          <a href="#/review" class="btn btn-review btn-sm" style="width:100%;">Ôn tập Flashcard (${dueCount})</a>
        </div>
      </aside>
    </div>

    <!-- Chặng học: truyện dài kỳ, kiểm tra, sổ tay, tải offline -->
    <h2 style="margin:26px 0 12px;font-size:20px;font-weight:800;">📚 Các chặng học & kiểm tra</h2>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-bottom:28px;">
      ${curriculum.stages.map(stageCardHtml).join('')}
    </div>

    <style>
      @media (max-width: 960px) {
        .map-grid { grid-template-columns: 1fr !important; }
      }
    </style>
  `;

  // Ảnh cảnh và Bao đều đăng ký disposer để dọn listener khi đổi route.
  const disposers: Array<() => void> = [wireSceneArt(body)];
  const baoScope = body.querySelector('[data-map-bao]');
  if (baoScope) {
    disposers.push(wireBaoPhoto(baoScope, {
      reducedMotion: settings.reducedMotion,
      onTap: () => {
        audioService.playSfx('pop');
        if (!settings.reducedMotion) {
          confetti({ particleCount: 14, spread: 45, origin: { x: 0.25, y: 0.25 } });
        }
      },
    }));
  }

  const cardBaoScope = body.querySelector('[data-bao-card]');
  if (cardBaoScope) {
    disposers.push(wireBaoPhoto(cardBaoScope, {
      reducedMotion: settings.reducedMotion,
      onTap: () => audioService.playSfx('pop'),
    }));
    let mapDisposed = false;
    let mapStage3d: Bao3DStageHandle | null = null;
    disposers.push(() => {
      mapDisposed = true;
      mapStage3d?.dispose();
      mapStage3d = null;
    });
    void probeGlbAsset().then((hasGlb) => {
      if (!hasGlb || mapDisposed || !cardBaoScope.isConnected) return;
      const ownedIds = getOwnedItemIds(progress);
      mapStage3d = createBao3DStage({
        height: 190,
        wardrobe: heroWardrobe,
        mood: 'happy',
        initialPose: resolveEquippedPose(heroWardrobe, ownedIds),
        unlockedPoses: getUnlockedPoses(ownedIds),
        chromas: loadSavedChromas(),
        reducedMotion: settings.reducedMotion,
        onTap: () => audioService.playSfx('pop'),
        getCaption: () => ({
          zh: `第${current.day}天：${current.place.name}！`,
          py: 'Yì qǐ lǚ xíng xué Zhōng wén!',
          vi: `Ngày ${current.day}/36 tại ${current.place.name}`,
        }),
      });
      cardBaoScope.innerHTML = '';
      cardBaoScope.appendChild(mapStage3d.element);
    });
  }

  body.querySelector('[data-journey-start]')?.addEventListener('click', () => {
    requestPersistentStorage();
  });

  // Ăn mừng hoàn thành hành trình: confetti đúng 1 lần mỗi phiên mở web
  // (cờ sessionStorage, không lưu thêm trường DB nào).
  if (journeyDone && !settings.reducedMotion) {
    try {
      if (!sessionStorage.getItem('baobao-journey-celebrated')) {
        sessionStorage.setItem('baobao-journey-celebrated', '1');
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.3 } });
      }
    } catch {
      /* sessionStorage không khả dụng — bỏ qua màn ăn mừng */
    }
  }

  // Popup thông tin ghim: hover do CSS lo; chạm/bấm thì bật-tắt trạng thái mở
  const pinWraps = Array.from(body.querySelectorAll<HTMLElement>('[data-pin-wrap]'));
  const closeAllPops = () => {
    pinWraps.forEach((w) => {
      w.classList.remove('is-open');
      w.querySelector('[data-pin-btn]')?.setAttribute('aria-expanded', 'false');
    });
  };

  // Định vị popup: ĐO kích thước thật của popup và khung bản đồ rồi CLAMP vị
  // trí (thay cơ chế lật hướng theo ngưỡng % cũ — không đo nên tràn/cắt ở mọi
  // cỡ màn hình và mọi vị trí ghim). Popup luôn nằm trọn trong khung bản đồ
  // với lề tối thiểu 8px: ưu tiên mở lên trên ghim, thiếu chỗ thì mở xuống
  // dưới, vẫn thiếu thì clamp sát lề. Mobile (≤640px) dùng thẻ cố định giữa
  // màn hình theo CSS nên gỡ inline để CSS lo.
  const mapEl = body.querySelector<HTMLElement>('.journey-map');
  const mobilePopQuery = window.matchMedia('(max-width: 640px)');
  const POP_MARGIN = 8;
  const POP_GAP = 12;
  const positionPop = (wrap: HTMLElement) => {
    const pop = wrap.querySelector<HTMLElement>('.journey-pop');
    if (!pop || !mapEl) return;
    if (mobilePopQuery.matches) {
      pop.style.left = '';
      pop.style.top = '';
      pop.style.transformOrigin = '';
      return;
    }
    const mapRect = mapEl.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    const popW = pop.offsetWidth;
    const popH = pop.offsetHeight;
    if (!popW || !popH || !mapRect.width || !mapRect.height) return;
    const pinCx = wrapRect.left + wrapRect.width / 2 - mapRect.left;
    const pinTop = wrapRect.top - mapRect.top;
    const pinBottom = pinTop + wrapRect.height;
    // Ngang: canh giữa theo tâm ghim, clamp vào [lề, bề rộng − lề − popup].
    const maxLeft = Math.max(POP_MARGIN, mapRect.width - POP_MARGIN - popW);
    const leftInMap = Math.min(Math.max(pinCx - popW / 2, POP_MARGIN), maxLeft);
    // Dọc: trên ghim trước; không đủ thì dưới ghim; không đủ nữa thì clamp.
    // transform-origin hướng về phía ghim để hiệu ứng scale mở popup
    // "mọc" từ ghim: popup nằm trên ghim → origin ở đáy; dưới ghim → ở đỉnh.
    let topInMap = pinTop - POP_GAP - popH;
    let originY = '100%';
    if (topInMap < POP_MARGIN) {
      const maxTop = Math.max(POP_MARGIN, mapRect.height - POP_MARGIN - popH);
      topInMap = Math.min(Math.max(pinBottom + POP_GAP, POP_MARGIN), maxTop);
      originY = '0%';
    }
    pop.style.transformOrigin = `50% ${originY}`;
    // Đổi từ toạ độ khung bản đồ sang toạ độ cục bộ của wrap (gốc là hộp
    // viền của wrap — transform của wrap là tịnh tiến thuần nên cộng trừ 1:1).
    pop.style.left = `${Math.round(leftInMap - (wrapRect.left - mapRect.left))}px`;
    pop.style.top = `${Math.round(topInMap - (wrapRect.top - mapRect.top))}px`;
  };
  const positionAllPops = () => pinWraps.forEach(positionPop);
  pinWraps.forEach((wrap) => {
    const onEnter = () => positionPop(wrap);
    wrap.addEventListener('mouseenter', onEnter);
    wrap.addEventListener('focusin', onEnter);
    disposers.push(() => {
      wrap.removeEventListener('mouseenter', onEnter);
      wrap.removeEventListener('focusin', onEnter);
    });
  });
  positionAllPops();
  const mapImg = mapEl?.querySelector('img');
  if (mapImg && !mapImg.complete) {
    const onMapLoad = () => positionAllPops();
    mapImg.addEventListener('load', onMapLoad);
    disposers.push(() => mapImg.removeEventListener('load', onMapLoad));
  }

  // Pulse của ghim "đang tới": chỉ chạy khi ghim nằm trong khung nhìn
  // và tab đang hiện — trước đây animation chạy thường trực khiến
  // compositor không được nghỉ kể cả khi ghim ở ngoài màn hình.
  const currentWrap = pinWraps.find((w) => w.querySelector('.journey-pin.is-current'));
  if (currentWrap) {
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            currentWrap.classList.toggle('pulse-live', en.isIntersecting && !document.hidden);
          });
        },
        { threshold: 0.2 },
      );
      io.observe(currentWrap);
      disposers.push(() => io.disconnect());
      const onVisPulse = () => {
        if (document.hidden) {
          currentWrap.classList.remove('pulse-live');
        } else {
          io.unobserve(currentWrap);
          io.observe(currentWrap);
        }
      };
      document.addEventListener('visibilitychange', onVisPulse);
      disposers.push(() => document.removeEventListener('visibilitychange', onVisPulse));
    } else {
      currentWrap.classList.add('pulse-live');
    }
  }
  const onWinResize = () => positionAllPops();
  window.addEventListener('resize', onWinResize);
  disposers.push(() => window.removeEventListener('resize', onWinResize));

  pinWraps.forEach((wrap) => {
    const btn = wrap.querySelector<HTMLButtonElement>('[data-pin-btn]');
    if (!btn) return;
    const onBtnClick = () => {
      const willOpen = !wrap.classList.contains('is-open');
      closeAllPops();
      if (willOpen) {
        positionPop(wrap);
        wrap.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    };
    btn.addEventListener('click', onBtnClick);
    disposers.push(() => btn.removeEventListener('click', onBtnClick));
    const closeBtn = wrap.querySelector<HTMLButtonElement>('[data-pop-close]');
    if (closeBtn) {
      const onCloseClick = () => {
        closeAllPops();
        btn.focus();
      };
      closeBtn.addEventListener('click', onCloseClick);
      disposers.push(() => closeBtn.removeEventListener('click', onCloseClick));
    }
    const passBtn = wrap.querySelector<HTMLButtonElement>('[data-pass-day]');
    if (passBtn) {
      const onPassClick = async () => {
        const node = nodes.find((n) => n.day === Number(passBtn.dataset.passDay));
        if (!node) return;
        passBtn.disabled = true;
        passBtn.textContent = 'Đang qua…';
        // Ngày chủ đề: qua đúng chủ đề đó. Ngày ôn tập: qua mọi chủ đề
        // tính tới mốc ôn (đúng điều kiện isReviewNodeDone).
        const ids =
          node.kind === 'topic'
            ? (node.topic?.lessonIds ?? [])
            : curriculum.stages
                .flatMap((s) => s.topics)
                .filter((t) => node.uptoTopic && t.id <= node.uptoTopic.id)
                .flatMap((t) => t.lessonIds);
        await passLessons(ids);
        location.reload();
      };
      passBtn.addEventListener('click', onPassClick);
      disposers.push(() => passBtn.removeEventListener('click', onPassClick));
    }
  });
  const onDocClick = (e: MouseEvent) => {
    if (!(e.target as HTMLElement).closest('[data-pin-wrap]')) closeAllPops();
  };
  document.addEventListener('click', onDocClick);
  disposers.push(() => document.removeEventListener('click', onDocClick));
  const onDocKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') closeAllPops();
  };
  document.addEventListener('keydown', onDocKey);
  disposers.push(() => document.removeEventListener('keydown', onDocKey));

  // Grammar notebook modal on any stage
  body.querySelectorAll<HTMLElement>('[data-open-notebook]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = Number(btn.dataset.openNotebook);
      const stObj = curriculum.stages.find((s) => s.id === sid);
      if (!stObj) return;
      closeModal();
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal-card" role="dialog" aria-label="Sổ tay ngữ pháp">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
            <h2 style="margin:0;">Sổ tay: ${escapeHtml(stObj.title)}</h2>
            <button type="button" class="btn btn-sm btn-soft" data-close-modal aria-label="Đóng sổ tay">${iconSvg('close', 16)}</button>
          </div>
          ${stObj.grammarNotes
            .map(
              (n) => `
            <div style="padding:14px;border-radius:16px;background:var(--bg);border:1.5px solid var(--border);margin-bottom:12px;">
              <div style="font-weight:800;margin-bottom:4px;">${escapeHtml(n.title)}</div>
              <div style="font-size:13px;color:var(--vocab-lip);font-weight:700;margin-bottom:6px;">${escapeHtml(n.pattern)}</div>
              <div style="font-size:14px;margin-bottom:8px;">${escapeHtml(n.explainVi)}</div>
              <div class="hanzi" style="font-size:20px;font-weight:600;">${escapeHtml(n.exampleHanzi)}</div>
              <div style="font-size:13px;color:var(--ink-muted);">${escapeHtml(n.exampleVi)}</div>
            </div>`
            )
            .join('')}
        </div>
      `;
      document.body.appendChild(backdrop);
      activeModal = backdrop;
      const closeAndClean = () => {
        closeModal();
        setKey(null);
      };
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeAndClean();
      });
      backdrop.querySelector('[data-close-modal]')?.addEventListener('click', closeAndClean);
      setKey((e) => {
        if (e.key === 'Escape') closeAndClean();
      });
    });
  });

  // Precache Stage N for offline
  body.querySelectorAll<HTMLButtonElement>('[data-cache-stage]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const sid = Number(btn.dataset.cacheStage);
      const statusEl = body.querySelector(`[data-cache-status="${sid}"]`) as HTMLElement;
      btn.disabled = true;
      const bundle = await loadStageBundle(sid);
      const urls = collectStageAssetUrls(sid, bundle.words, bundle.lessons, bundle.readings);
      if (statusEl) statusEl.textContent = `Đang tải sẵn ${urls.length} tệp Chặng ${sid}...`;
      const res = await precacheStageAssets(urls, (done, total) => {
        if (statusEl) statusEl.textContent = `Đã lưu ${done}/${total} tệp cho chế độ offline...`;
      });
      if (statusEl) statusEl.textContent = `Sẵn sàng offline: đã lưu ${res.ok}/${res.total} tệp Chặng ${sid}.`;
      btn.disabled = false;
    });
  });

  return () => {
    setKey(null);
    closeModal();
    disposers.forEach((d) => d());
  };
}
