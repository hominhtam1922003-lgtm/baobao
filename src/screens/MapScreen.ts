import confetti from 'canvas-confetti';
import { renderAppShell } from '../components/AppShell';
import {
  createBao3DStage,
  loadSavedChromas,
  type Bao3DStageHandle,
} from '../components/Bao3DStage';
import { renderBaoPhoto, wireBaoPhoto } from '../components/BaoPhoto';
import { baoStageLayers, renderBaoStage } from '../components/BaoStage';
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
import { probeGlbAsset } from '../services/bao3d/probeGlb';
import {
  collectStageAssetUrls,
  loadCurriculum,
  loadStageBundle,
} from '../services/contentLoader';
import { precacheStageAssets, requestPersistentStorage } from '../services/pwa';
import {
  getOwnedItemIds,
  getUnlockedPoses,
  resolveEquippedPose,
  resolveWardrobe,
} from '../services/shopCatalog';
import {
  ensureProgress,
  ensureSettings,
  filterQueue,
  getAllCards,
  passLessons,
} from '../services/srsEngine';
import type { StageMeta } from '../types/curriculum';
import { escapeHtml } from '../utils/html';

const LEG_ACCENT: { bg: string; fg: string }[] = [
  { bg: 'var(--comm-soft)', fg: 'var(--comm-ink)' },
  { bg: 'var(--read-soft)', fg: 'var(--read-ink)' },
  { bg: 'var(--listen-soft)', fg: 'var(--listen)' },
  { bg: 'var(--vocab-soft)', fg: 'var(--vocab-lip)' },
  { bg: 'var(--write-soft)', fg: 'var(--write-lip)' },
  { bg: 'var(--review-soft)', fg: 'var(--review-lip)' },
  { bg: 'var(--comm-soft)', fg: 'var(--comm-ink)' },
  { bg: 'var(--read-soft)', fg: 'var(--read-ink)' },
];

export async function renderMapScreen(root: HTMLElement): Promise<() => void> {
  const [curriculum, progress, settings, cards] = await Promise.all([
    loadCurriculum(),
    ensureProgress(),
    ensureSettings(),
    getAllCards(),
  ]);

  const completedSet = new Set(progress.completedLessons);
  const nodes = buildJourney(curriculum);
  const doneTopicIds = completedTopicIds(curriculum, completedSet);
  const current = currentNode(nodes, completedSet);
  const journeyDone = isJourneyComplete(nodes, completedSet);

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

  const body = renderAppShell({
    root,
    activeTab: 'map',
    title: 'Bản đồ hành trình',
    progress,
    settings,
  });

  // Map each leg to its matching curriculum stage (for Grammar Notebook / Stage Test / Offline cache)
  const stageForLeg = (legNodes: JourneyNode[]): StageMeta | undefined => {
    const topicIds = new Set(legNodes.map((n) => n.topic?.id).filter((id): id is number => typeof id === 'number'));
    if (topicIds.size === 0) return undefined;
    return curriculum.stages.find((st) => st.topics.some((t) => topicIds.has(t.id)));
  };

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
    const label = `Ngày ${node.day} — ${node.place.name}`;
    const pinLabel = done ? '<span class="sr-only">Đã hoàn thành · </span>' : '';
    const badge = done
      ? '<span class="pin-badge is-done-badge" aria-hidden="true">✓</span>'
      : node.kind === 'review'
        ? '<span class="pin-badge is-review-badge" aria-hidden="true">↺</span>'
        : '';
    const topicLine =
      node.kind === 'topic'
        ? `Chủ đề ${node.topic?.id ?? ''} · ${escapeHtml(node.topic?.title ?? '')}`
        : `Ôn tập tổng hợp${node.uptoTopic ? ` (tới Chủ đề ${node.uptoTopic.id})` : ''}`;
    const statusChip = done
      ? '<span class="chip journey-status is-done">✓ Đã hoàn thành</span>'
      : isCurrent
        ? '<span class="chip journey-status is-current">▶ Đang học</span>'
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

  const legAccordionHtml = (legIndex: number) => {
    const leg = JOURNEY_LEGS[legIndex];
    const legNodes = nodes.filter((n) => n.legIndex === legIndex);
    const legDone = legNodes.filter((n) => isNodeDone(n, completedSet, doneTopicIds)).length;
    const legPct = legNodes.length ? Math.round((legDone / legNodes.length) * 100) : 0;
    const isCurrentLeg = !journeyDone && legIndex === current.legIndex;
    const isAllDone = legNodes.length > 0 && legDone === legNodes.length;
    const isOpen = isCurrentLeg || (journeyDone && legIndex === JOURNEY_LEGS.length - 1);
    const accent = LEG_ACCENT[legIndex % LEG_ACCENT.length];
    const firstDay = legNodes[0]?.day ?? 1;
    const lastDay = legNodes[legNodes.length - 1]?.day ?? firstDay;
    const linkedStage = stageForLeg(legNodes);
    const testId = linkedStage?.stageTestId ?? (linkedStage ? `stage-${linkedStage.id}-test` : '');
    const testDone = testId ? completedSet.has(testId) : false;

    const statusBadge = isAllDone
      ? `<span class="chip journey-status is-done">✓ Xong ${legDone}/${legNodes.length}</span>`
      : isCurrentLeg
        ? `<span class="chip journey-status is-current">Đang học · ${legDone}/${legNodes.length}</span>`
        : `<span class="chip journey-status">${legDone}/${legNodes.length} ngày</span>`;

    return `
      <section class="yb-acc-card ${isOpen ? 'is-open' : ''}" data-acc-card="${legIndex}">
        <button type="button" class="yb-acc-head" data-acc-toggle="${legIndex}" aria-expanded="${isOpen ? 'true' : 'false'}">
          <div class="yb-acc-left">
            <span class="yb-acc-num" style="background:${isAllDone ? 'var(--read-soft)' : accent.bg};color:${isAllDone ? 'var(--read-ink)' : accent.fg};">
              ${isAllDone ? iconSvg('check', 16) : legIndex + 1}
            </span>
            <div class="yb-acc-title-wrap">
              <div class="yb-acc-title">
                <span>${escapeHtml(leg.title)}</span>
                ${statusBadge}
              </div>
              <div class="yb-acc-meta">Ngày ${firstDay}–${lastDay}${linkedStage ? ` · ${escapeHtml(linkedStage.title)}` : ''}</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:12px;flex-shrink:0;">
            <span class="journey-leg-bar hide-xs" style="width:74px;"><i style="--p:${legPct / 100};"></i></span>
            <span class="yb-acc-chev">${iconSvg('chevron-down', 18)}</span>
          </div>
        </button>

        <div class="yb-acc-body" data-acc-body="${legIndex}" ${isOpen ? '' : 'hidden'}>
          ${
            linkedStage
              ? `
            <div class="yb-acc-tools">
              <span style="color:var(--ink-muted);font-weight:700;">${escapeHtml(linkedStage.title)}: ${escapeHtml(linkedStage.subtitle)}</span>
              <div class="yb-acc-tool-btns">
                ${
                  linkedStage.grammarNotes.length > 0
                    ? `<button type="button" class="btn btn-sm btn-soft" data-open-notebook="${linkedStage.id}">${iconSvg('book', 15)} Sổ tay ngữ pháp</button>`
                    : ''
                }
                <a href="#/stage-test/${escapeHtml(testId)}" class="btn btn-sm btn-review">${testDone ? 'Làm lại kiểm tra' : 'Kiểm tra chặng'}</a>
                <button type="button" class="btn btn-sm btn-soft" data-cache-stage="${linkedStage.id}">${iconSvg('download', 15)} Tải offline</button>
              </div>
            </div>
            <div data-cache-status="${linkedStage.id}" style="font-size:12.5px;color:var(--ink-muted);"></div>`
              : ''
          }
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${legNodes
              .map((node) => {
                const done = isNodeDone(node, completedSet, doneTopicIds);
                const isCurrent = node.day === current.day && !done;
                const sub =
                  node.kind === 'topic'
                    ? `Chủ đề ${node.topic?.id ?? ''} · ${escapeHtml(node.topic?.title ?? '')}`
                    : `↻ Ôn tập ${node.uptoTopic ? `tới Chủ đề ${node.uptoTopic.id}` : 'toàn bộ đã học'}`;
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
                  </a>`;
              })
              .join('')}
          </div>
        </div>
      </section>
    `;
  };

  const heroNextSub =
    current.kind === 'topic'
      ? `Chủ đề ${current.topic?.id ?? ''}: ${escapeHtml(current.topic?.title ?? '')}`
      : 'Ngày ôn tập củng cố kiến thức';

  const heroWardrobe = resolveWardrobe(progress);
  const heroHasWardrobe = baoStageLayers(heroWardrobe).applied.length > 0;
  const doneDaysCount = nodes.filter((n) => isNodeDone(n, completedSet, doneTopicIds)).length;

  body.innerHTML = `
    <!-- WIDE OPEN INTERACTIVE 3D BAO DIORAMA HERO (Bao + Nhà + Xe + Phụ kiện) -->
    <section class="yb-diorama-hero">
      <div class="yb-diorama-stage-host" data-map-bao-3d>
        <div style="display:flex;align-items:center;justify-content:center;min-height:320px;padding:18px;" data-map-bao-fallback>
          ${
            heroHasWardrobe
              ? renderBaoStage(heroWardrobe, { height: 260, chips: false })
              : renderBaoPhoto({ size: 220 })
          }
        </div>
      </div>

      <div class="yb-diorama-hud-bar">
        <div class="yb-diorama-hud-meta">
          <div class="yb-diorama-kicker">
            ${
              journeyDone
                ? `<span>Chào ${escapeHtml(settings.learnerName)} · Đã về đích 34/34 ngày</span>`
                : `<span>Chào ${escapeHtml(settings.learnerName)} · Ngày ${current.day}/34 · Chặng ${current.legIndex + 1}/8</span>`
            }
          </div>
          <h2 class="yb-diorama-title">
            ${journeyDone ? 'Hoàn thành vòng quanh Trung Quốc cùng Bao!' : escapeHtml(current.place.name)}
          </h2>
          <div class="yb-diorama-sub">
            ${journeyDone ? '34/34 ngày · 28/28 chủ đề đã hoàn thành — giữ nhịp bằng ôn tập nhanh mỗi ngày.' : `${heroNextSub} · Đã xong ${doneTopicIds.size}/28 chủ đề`}
          </div>
        </div>

        <div class="yb-diorama-actions">
          ${
            journeyDone
              ? `<a href="#/review/quick" class="btn btn-comm" data-journey-start>${iconSvg('play', 16)} Ôn tập nhanh</a>`
              : `<a href="#/day/${current.day}" class="btn btn-comm" data-journey-start>${iconSvg('play', 16)} Tiếp tục Ngày ${current.day}</a>`
          }
          <a href="#/review" class="btn btn-sm btn-soft">${iconSvg('review', 16)} Ôn tập (${dueCount})</a>
          <a href="#/shop" class="btn btn-sm btn-soft">${iconSvg('shop', 16)} Phối đồ · Nhà · Xe</a>
        </div>
      </div>
    </section>

    <!-- LỘ TRÌNH 34 NGÀY: MẶC ĐỊNH ACCORDION GỌN | TAB PHỤ BẢN ĐỒ 34 ĐIỂM -->
    <div class="yb-section-head">
      <div>
        <h2>Lộ trình 34 ngày (8 chặng)</h2>
        <div style="font-size:13px;color:var(--ink-muted);margin-top:2px;">Đã đi ${doneDaysCount}/34 ngày · Bấm vào từng chặng để mở rộng hoặc chuyển sang bản đồ địa danh.</div>
      </div>
      <div class="segmented" role="tablist" aria-label="Chế độ xem hành trình">
        <button type="button" role="tab" aria-selected="true" class="is-active" data-view-tab="list">Danh sách chặng</button>
        <button type="button" role="tab" aria-selected="false" data-view-tab="map">Bản đồ 34 điểm</button>
      </div>
    </div>

    <!-- VIEW 1 (DEFAULT): 8-STAGE ACCORDION -->
    <div class="yb-accordion-list" data-view-panel="list">
      ${JOURNEY_LEGS.map((_, idx) => legAccordionHtml(idx)).join('')}
    </div>

    <!-- VIEW 2 (OPTIONAL TAB): 34-PIN ILLUSTRATED CHINA MAP -->
    <section class="clay-card journey-map-card" data-view-panel="map" hidden>
      <div class="journey-map-head">
        <h2>Bản đồ hành trình Trung Quốc</h2>
        <span class="chip">34 ngày · 8 chặng</span>
      </div>
      <div class="journey-map">
        <img src="${MAP_IMAGE_URL}" alt="Bản đồ 3D Trung Quốc — hành trình 34 ngày của Bao" />
        <div class="journey-pop-backdrop" aria-hidden="true"></div>
        ${nodes.map(pinHtml).join('')}
        <div class="journey-legend" aria-hidden="true">
          <span><i class="dot" style="background:var(--read);"></i>Đã xong <b class="legend-badge is-done-badge">✓</b></span>
          <span><i class="dot" style="background:var(--comm);"></i>Đang tới</span>
          <span><i class="dot" style="background:var(--review);"></i>Ngày ôn tập <b class="legend-badge is-review-badge">↺</b></span>
          <span><i class="dot" style="background:var(--surface);border:1.5px solid var(--border-path);"></i>Chưa học</span>
        </div>
      </div>
      <p class="journey-map-hint">Chạm vào ghim số ngày để xem địa điểm và mở bài học (hoặc dùng nút Pass để khôi phục tiến độ ngày cũ).</p>
    </section>
  `;

  const disposers: Array<() => void> = [wireSceneArt(body)];

  // Mount SINGLE wide interactive 3D Bao Diorama (Bao + House + Vehicle + Wearables)
  const stageHost = body.querySelector<HTMLElement>('[data-map-bao-3d]');
  const fallbackScope = body.querySelector('[data-map-bao-fallback]');
  if (fallbackScope) {
    disposers.push(
      wireBaoPhoto(fallbackScope, {
        reducedMotion: settings.reducedMotion,
        onTap: () => {
          audioService.playSfx('pop');
          if (!settings.reducedMotion) {
            confetti({ particleCount: 14, spread: 45, origin: { x: 0.5, y: 0.3 } });
          }
        },
      }),
    );
  }
  if (stageHost) {
    let mapDisposed = false;
    let mapStage3d: Bao3DStageHandle | null = null;
    disposers.push(() => {
      mapDisposed = true;
      mapStage3d?.dispose();
      mapStage3d = null;
    });
    void probeGlbAsset().then((hasGlb) => {
      if (!hasGlb || mapDisposed || !stageHost.isConnected) return;
      const ownedIds = getOwnedItemIds(progress);
      const isNarrow = window.innerWidth < 720;
      mapStage3d = createBao3DStage({
        height: isNarrow ? 260 : 320,
        wardrobe: heroWardrobe,
        mood: 'happy',
        showPoseBar: true,
        initialPose: resolveEquippedPose(heroWardrobe, ownedIds),
        unlockedPoses: getUnlockedPoses(ownedIds),
        chromas: loadSavedChromas(),
        reducedMotion: settings.reducedMotion,
        onTap: () => audioService.playSfx('pop'),
        getCaption: () => ({
          zh: `第${current.day}天：${current.place.name}！`,
          py: 'Yì qǐ lǚ xíng xué Zhōng wén!',
          vi: `Ngày ${current.day}/34 tại ${current.place.name}`,
        }),
      });
      stageHost.innerHTML = '';
      stageHost.appendChild(mapStage3d.element);
    });
  }

  // Accordion toggle
  body.querySelectorAll<HTMLButtonElement>('[data-acc-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = btn.dataset.accToggle;
      const card = body.querySelector<HTMLElement>(`[data-acc-card="${idx}"]`);
      const panel = body.querySelector<HTMLElement>(`[data-acc-body="${idx}"]`);
      if (!card || !panel) return;
      const willOpen = panel.hidden;
      panel.hidden = !willOpen;
      card.classList.toggle('is-open', willOpen);
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });
  });

  // View tab switcher (Danh sách chặng | Bản đồ 34 điểm)
  const listPanel = body.querySelector<HTMLElement>('[data-view-panel="list"]');
  const mapPanel = body.querySelector<HTMLElement>('[data-view-panel="map"]');
  const pinWraps = Array.from(body.querySelectorAll<HTMLElement>('[data-pin-wrap]'));

  const closeAllPops = () => {
    pinWraps.forEach((w) => {
      w.classList.remove('is-open');
      w.querySelector('[data-pin-btn]')?.setAttribute('aria-expanded', 'false');
    });
  };

  const positionPop = (wrap: HTMLElement) => {
    const mapEl = body.querySelector<HTMLElement>('.journey-map');
    const pop = wrap.querySelector<HTMLElement>('.journey-pop');
    if (!mapEl || !pop) return;
    const mapRect = mapEl.getBoundingClientRect();
    const wrapRect = wrap.getBoundingClientRect();
    if (mapRect.width === 0 || mapRect.height === 0) return;
    const rx = (wrapRect.left + wrapRect.width / 2 - mapRect.left) / mapRect.width;
    const ry = (wrapRect.top + wrapRect.height / 2 - mapRect.top) / mapRect.height;
    pop.classList.toggle('align-left', rx < 0.28);
    pop.classList.toggle('align-right', rx > 0.72);
    pop.classList.toggle('align-below', ry < 0.36);
  };

  const positionAllPops = () => pinWraps.forEach(positionPop);

  body.querySelectorAll<HTMLButtonElement>('[data-view-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const target = tabBtn.dataset.viewTab;
      body.querySelectorAll<HTMLButtonElement>('[data-view-tab]').forEach((b) => {
        const active = b.dataset.viewTab === target;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if (listPanel) listPanel.hidden = target !== 'list';
      if (mapPanel) mapPanel.hidden = target !== 'map';
      closeAllPops();
      if (target === 'map') {
        requestAnimationFrame(positionAllPops);
      }
    });
  });

  body.querySelector('[data-journey-start]')?.addEventListener('click', () => {
    requestPersistentStorage();
  });

  if (journeyDone && !settings.reducedMotion) {
    try {
      if (!sessionStorage.getItem('baobao-journey-celebrated')) {
        sessionStorage.setItem('baobao-journey-celebrated', '1');
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.3 } });
      }
    } catch {
      /* sessionStorage không khả dụng */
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

  // Grammar notebook modal (pure grammar only — separate from LegalModal!)
  body.querySelectorAll<HTMLElement>('[data-open-notebook]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = Number(btn.dataset.openNotebook);
      const stObj = curriculum.stages.find((s) => s.id === sid);
      if (!stObj) return;
      closeModal();
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal-card" role="dialog" aria-modal="true" aria-label="Sổ tay ngữ pháp">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;">
            <h2 style="margin:0;font-size:20px;">Sổ tay: ${escapeHtml(stObj.title)}</h2>
            <button type="button" class="btn btn-sm btn-soft" data-close-modal aria-label="Đóng sổ tay">${iconSvg('close', 16)}</button>
          </div>
          ${stObj.grammarNotes
            .map(
              (n) => `
            <div style="padding:14px;border-radius:16px;background:var(--surface-2);border:1.5px solid var(--border);margin-bottom:12px;">
              <div style="font-weight:800;margin-bottom:4px;">${escapeHtml(n.title)}</div>
              <div style="font-size:13px;color:var(--vocab-lip);font-weight:700;margin-bottom:6px;">${escapeHtml(n.pattern)}</div>
              <div style="font-size:14px;margin-bottom:8px;">${escapeHtml(n.explainVi)}</div>
              <div class="hanzi" style="font-size:20px;font-weight:600;">${escapeHtml(n.exampleHanzi)}</div>
              <div style="font-size:13px;color:var(--ink-muted);">${escapeHtml(n.exampleVi)}</div>
            </div>`,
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
      const statusEl = body.querySelector(`[data-cache-status="${sid}"]`) as HTMLElement | null;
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
