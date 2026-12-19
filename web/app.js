(() => {
  const HB = window.HB;
  let timerIntervalId = null;
  let lastCheckedDate = HB.todayDate();

  function notifyRotationAutoUpdate(res) {
    if (!res || !res.changed) return;
    const specName = (HB.specialtiesDoc?.specialties || []).find((s) => s.id === res.specialtyId)?.shortName || res.specialtyId;
    HB.showToast(`轮转科室已按计划更新为「${specName}」`);
  }

  function fmtRemain(sec) {
    return HB.fmtTimerClock ? HB.fmtTimerClock(sec) : `${String(Math.max(0, Math.floor(sec / 60))).padStart(2, '0')}:${String(Math.max(0, Math.floor(sec % 60))).padStart(2, '0')}`;
  }

  function ptTagOf(t) {
    return [t?.patientBed, t?.patientName].filter(Boolean).join(' ').trim();
  }

  HB.refreshFloatingTimerBar = function refreshFloatingTimerBar() {
    const bar = document.getElementById('floatingTimerBar');
    if (!bar) return;
    const rawTimers = HB.state.activeTimers || [];
    if (!rawTimers.length) {
      bar.hidden = true;
      bar.className = 'floating-timer-bar';
      bar.innerHTML = '';
      HB.state.timerBarExpanded = false;
      return;
    }

    const now = Date.now();
    const sorted = HB.sortTimersByUrgency ? HB.sortTimersByUrgency(rawTimers, now) : rawTimers.slice();
    const primary = sorted[0];
    const primaryDiff = Math.ceil(((primary.endAt || 0) - now) / 1000);
    const dueCount = sorted.filter((t) => (t.endAt || 0) <= now).length;
    const isExpanded = Boolean(HB.state.timerBarExpanded);
    const isCollapsed = !isExpanded && Boolean(HB.state.timerBarCollapsed);

    bar.hidden = false;
    bar.className = `floating-timer-bar ${isExpanded ? 'is-expanded' : isCollapsed ? 'is-collapsed' : 'is-compact'} ${dueCount > 0 ? 'is-due' : ''}`;

    if (isCollapsed) {
      bar.innerHTML = `
        <button class="ftb-pill-btn" data-ftb-act="uncollapse" type="button" title="展开床旁计时">
          <span class="ftb-pill-ico">${dueCount > 0 ? '🔔' : primary.loop ? '🔄' : '⏱'}</span>
          <span class="ftb-pill-time" data-ftb-primary-time>${fmtRemain(primaryDiff)}</span>
          ${sorted.length > 1 ? `<span class="ftb-pill-cnt">${sorted.length}</span>` : ''}
        </button>
      `;
      bar.querySelector('[data-ftb-act="uncollapse"]').onclick = () => {
        HB.state.timerBarCollapsed = false;
        HB.state.timerBarExpanded = sorted.length > 1;
        HB.saveState();
        HB.haptic('light');
        HB.refreshFloatingTimerBar();
      };
      return;
    }

    if (isExpanded) {
      bar.innerHTML = `
        <div class="ftb-exp-head">
          <div class="ftb-exp-title">
            <span>${dueCount > 0 ? '🔔' : '⏱'} 床旁计时 · ${sorted.length} 个</span>
            ${dueCount > 0 ? `<span class="ftb-due-badge">${dueCount} 已到点</span>` : ''}
          </div>
          <div class="ftb-exp-actions">
            <button class="ftb-btn" data-ftb-act="manage" type="button">全部管理</button>
            <button class="ftb-btn" data-ftb-act="collapse" type="button">收纳</button>
          </div>
        </div>
        <div class="ftb-list">
          ${sorted.map((t) => {
            const diff = Math.ceil(((t.endAt || 0) - now) / 1000);
            const isDue = diff <= 0;
            const ptTag = ptTagOf(t);
            return `
              <div class="ftb-row ${isDue ? 'is-due' : ''}">
                <div class="ftb-row-main">
                  <div class="ftb-row-top">
                    ${ptTag
                      ? `<button class="ftb-pt-chip" data-ftb-go-pt="${HB.escapeHtml(t.patientId || '')}" type="button">${HB.escapeHtml(ptTag)}</button>`
                      : '<span class="ftb-pt-chip is-general">通用</span>'}
                    <span class="ftb-row-lbl">${HB.escapeHtml(t.label)}</span>
                    ${t.loop ? '<span class="ftb-loop-tag">循环</span>' : ''}
                  </div>
                </div>
                <div class="ftb-row-right">
                  <span class="ftb-row-time ${isDue ? 'is-due' : ''}" data-ftb-countdown="${HB.escapeHtml(t.id)}">${fmtRemain(diff)}</span>
                  <button class="ftb-mini-btn" data-ftb-ext="${HB.escapeHtml(t.id)}" type="button" title="延时5分钟">+5m</button>
                  <button class="ftb-mini-btn is-stop" data-ftb-stop="${HB.escapeHtml(t.id)}" type="button" title="结束计时">✕</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      bar.querySelector('[data-ftb-act="manage"]').onclick = () => {
        HB.state.timerBarExpanded = false;
        HB.navigate('#/timer');
      };
      bar.querySelector('[data-ftb-act="collapse"]').onclick = () => {
        HB.state.timerBarExpanded = false;
        HB.state.timerBarCollapsed = true;
        HB.saveState();
        HB.haptic('light');
        HB.refreshFloatingTimerBar();
      };
      bar.querySelectorAll('[data-ftb-go-pt]').forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          const pid = b.dataset.ftbGoPt;
          HB.state.timerBarExpanded = false;
          HB.navigate(pid ? `#/patient/${encodeURIComponent(pid)}` : '#/timer');
        };
      });
      bar.querySelectorAll('[data-ftb-ext]').forEach((b) => {
        b.onclick = (e) => { e.stopPropagation(); HB.extendCountdownTimer(b.dataset.ftbExt, 5); };
      });
      bar.querySelectorAll('[data-ftb-stop]').forEach((b) => {
        b.onclick = (e) => { e.stopPropagation(); HB.stopCountdownTimer(b.dataset.ftbStop); };
      });
      return;
    }

    // Compact slim bar
    const primaryPt = ptTagOf(primary);
    const extraCount = sorted.length > 1 ? ` +${sorted.length - 1}` : '';
    bar.innerHTML = `
      <div class="ftb-left" id="ftbOpenTimer">
        <span>${dueCount > 0 ? '🔔' : primary.loop ? '🔄' : '⏱'}</span>
        ${primaryPt ? `<span class="ftb-pt-pill">${HB.escapeHtml(primaryPt)}</span>` : ''}
        <span class="ftb-lbl">${HB.escapeHtml(primary.label)}${extraCount ? `<em class="ftb-more">${extraCount}</em>` : ''}</span>
      </div>
      <div class="ftb-right">
        <span class="ftb-time ${primaryDiff <= 0 ? 'is-due' : ''}" data-ftb-primary-time>${fmtRemain(primaryDiff)}</span>
        <button class="ftb-btn" data-ftb-act="expand" type="button">${sorted.length > 1 ? `展开(${sorted.length})` : '展开'}</button>
        <button class="ftb-btn" data-ftb-act="collapse" type="button">收纳</button>
        ${sorted.length === 1 ? '<button class="ftb-stop" id="ftbStopPrimary" type="button" title="结束计时">✕</button>' : ''}
      </div>
    `;

    bar.querySelector('#ftbOpenTimer').onclick = () => {
      if (sorted.length > 1) {
        HB.state.timerBarExpanded = true;
        HB.refreshFloatingTimerBar();
      } else {
        HB.navigate('#/timer');
      }
    };
    bar.querySelector('[data-ftb-act="expand"]').onclick = (e) => {
      e.stopPropagation();
      HB.state.timerBarExpanded = true;
      HB.haptic('light');
      HB.refreshFloatingTimerBar();
    };
    bar.querySelector('[data-ftb-act="collapse"]').onclick = (e) => {
      e.stopPropagation();
      HB.state.timerBarCollapsed = true;
      HB.saveState();
      HB.haptic('light');
      HB.refreshFloatingTimerBar();
    };
    const stopOne = bar.querySelector('#ftbStopPrimary');
    if (stopOne) {
      stopOne.onclick = (e) => {
        e.stopPropagation();
        HB.stopCountdownTimer(primary.id);
      };
    }
  };

  HB.tickFloatingTimerBar = function tickFloatingTimerBar() {
    const timers = HB.state.activeTimers || [];
    if (!timers.length) return;
    const now = Date.now();
    let dirty = false;
    let needsRefresh = false;

    timers.forEach((t) => {
      const rem = ((t.endAt || 0) - now) / 1000;
      if (rem <= 0) {
        if (t.loop) {
          const durSec = Math.max(10, Number(t.durationSec) || 120);
          while (t.endAt <= now) t.endAt += durSec * 1000;
          t.fired = false;
          dirty = true;
          needsRefresh = true;
          const ptTag = ptTagOf(t);
          HB.haptic('success');
          HB.playTimerAlertSound?.();
          HB.fireWebNotification?.(t);
          HB.showToast(`🔄 循环到点：${ptTag ? `${ptTag} · ` : ''}${t.label}`);
          if (durSec < 60 || !HB.isNativeIos?.()) {
            const payload = HB.formatTimerNotifyPayload(t);
            const nextRem = Math.max(1, Math.ceil((t.endAt - now) / 1000));
            HB.scheduleNotify(t.id, payload.title, payload.body, nextRem, { loop: true, patientId: t.patientId || '' });
          }
        } else if (!t.fired) {
          t.fired = true;
          dirty = true;
          needsRefresh = true;
          const ptTag = ptTagOf(t);
          HB.haptic('success');
          HB.playTimerAlertSound?.();
          HB.fireWebNotification?.(t);
          HB.showToast(`⏰ 计时到点：${ptTag ? `${ptTag} · ` : ''}${t.label}`);
        }
      }
    });

    if (dirty) HB.saveState();
    if (needsRefresh) {
      HB.refreshFloatingTimerBar();
      if (HB.route.name === 'timer') HB.views.renderTimer();
      return;
    }

    // Update visible clocks in place without rebuilding DOM (prevents flicker & dropped taps)
    const sorted = HB.sortTimersByUrgency ? HB.sortTimersByUrgency(timers, now) : timers;
    const primary = sorted[0];
    if (primary) {
      const pDiff = Math.ceil(((primary.endAt || 0) - now) / 1000);
      const pTxt = fmtRemain(pDiff);
      document.querySelectorAll('[data-ftb-primary-time]').forEach((el) => {
        el.textContent = pTxt;
        el.classList.toggle('is-due', pDiff <= 0);
      });
    }
    const tMap = new Map(timers.map((x) => [x.id, x]));
    document.querySelectorAll('[data-ftb-countdown], [data-tm-countdown]').forEach((el) => {
      const id = el.dataset.ftbCountdown || el.dataset.tmCountdown;
      const t = tMap.get(id);
      if (t) {
        const diff = Math.ceil(((t.endAt || 0) - now) / 1000);
        el.textContent = fmtRemain(diff);
        el.classList.toggle('is-due', diff <= 0);
      }
    });
  };

  function startTimerTicker() {
    if (timerIntervalId) clearInterval(timerIntervalId);
    timerIntervalId = setInterval(() => {
      const todayNow = HB.todayDate();
      if (todayNow !== lastCheckedDate) {
        lastCheckedDate = todayNow;
        const rotRes = HB.syncRotationFromPlan();
        if (rotRes.changed) {
          notifyRotationAutoUpdate(rotRes);
          renderRoute({ preserveState: true });
        }
      }
      HB.tickFloatingTimerBar();
    }, 1000);
  }

  function parseHash() {
    const rawHash = (location.hash || '#/emergency').replace(/^#/, '');
    const [pathPart, queryPart] = rawHash.split('?');
    const parts = pathPart.split('/').filter(Boolean);
    const query = {};
    if (queryPart) {
      for (const kv of queryPart.split('&')) {
        const [k, v = ''] = kv.split('=');
        if (k) query[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
      }
    }
    return { parts, query };
  }

  function resolveTabForRoute(name, param) {
    if (name === 'emergency') return 'emergency';
    if (name === 'departments' || name === 'dept') return 'departments';
    if (name === 'patients' || name === 'patient') return 'patients';
    if (name === 'drugs') return 'drugs';
    if (name === 'topic') {
      const id = String(param || '');
      if (id.startsWith('script-') || id.startsWith('sym-')) return 'emergency';
      return 'departments';
    }
    return 'tools';
  }

  function setActiveTab(tabName) {
    document.querySelectorAll('#tabBar .tab-item[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
  }

  function scrollPageTop() {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  function resetRouteViewState(name, param, query) {
    if (name === 'emergency') {
      HB.state.emSubTab = 'cv';
    } else if (name === 'dept') {
      HB.state.deptSubTab = 'diseases';
      HB.state.deptChapFilter = '';
    } else if (name === 'topic') {
      HB.state.readerMode = 'quick';
      HB.state.studyPageMap = HB.state.studyPageMap || {};
      if (param) HB.state.studyPageMap[param] = 0;
    } else if (name === 'patients') {
      HB.state.wardView = 'list';
      HB.state.wardShowArchived = false;
    } else if (name === 'patient') {
      HB.state.ptSubTab = 'timeline';
      HB.state.ptMonSub = 'labs';
      HB.state.ptTlFilter = 'all';
      HB.state.ptLabFormOpen = false;
      HB.state.ptExamFormOpen = false;
      HB.state.ptHandoffFmt = 'sbar';
      HB.state.ptShowOlderLabs = false;
      HB.state.ptShowVitalHist = false;
      HB.state.ptShowIoHist = false;
      HB.state.ptShowBgHist = false;
      HB.state.ptVitalMetric = 'bp';
    } else if (name === 'drugs') {
      HB.state.drugSubTab = query.tab === 'safety' || query.tab === 'pumps' ? query.tab : 'chapters';
      HB.state.drugSelChap = query.chap || '';
      HB.state.drugSubFilter = '';
      HB.state.drugQuery = query.q || '';
      HB.state.drugShowNrdl = false;
      HB.state.drugExpandAll = false;
    } else if (name === 'lab-dict') {
      HB.state.labDictCat = '';
      HB.state.ldQ = query.q || '';
    } else if (name === 'library') {
      HB.state.libFilter = 'all';
    } else if (name === 'flashcards') {
      HB.state.fcOnlyUn = false;
      HB.state.fcIdx = 0;
      HB.state.fcFlipped = false;
    } else if (name === 'search') {
      HB.state.gQuery = query.q || '';
    } else if (name === 'timer') {
      HB.state.timerBindPtId = query.pt !== undefined ? query.pt : undefined;
      HB.state.timerFilterPt = undefined;
    }
    HB.state.timerBarExpanded = false;
  }

  async function renderRoute(opts = {}) {
    const preserveState = Boolean(opts && opts.preserveState);
    if (HB._topicScrollSpyCleanup) {
      HB._topicScrollSpyCleanup();
      HB._topicScrollSpyCleanup = null;
    }
    HB.modal?.close?.();
    const fp = document.getElementById('hbFontPop');
    if (fp) fp.hidden = true;
    const ap = document.getElementById('hbAbbrPop');
    if (ap) ap.hidden = true;
    document.querySelectorAll('.fc-fs-overlay').forEach((el) => el.remove());

    const { parts, query } = parseHash();
    const name = parts[0] || 'emergency';
    const param = parts[1] ? decodeURIComponent(parts.slice(1).join('/')) : '';

    HB.route = { name, param, query };
    setActiveTab(resolveTabForRoute(name, param));
    if (!preserveState) {
      resetRouteViewState(name, param, query);
      scrollPageTop();
    }

    try {
      await HB.ensureCoreData();
      HB.syncRotationFromPlan();
      if (name === 'patients' || name === 'patient') {
        await HB.patientsRepo.ensureLoaded();
      }

      if (name === 'emergency') {
        HB.views.renderEmergency();
      } else if (name === 'departments') {
        HB.views.renderDepartments();
      } else if (name === 'dept') {
        await HB.views.renderDeptDashboard(param);
      } else if (name === 'topic') {
        await HB.views.renderTopic(param);
      } else if (name === 'patients') {
        HB.views.renderPatients();
      } else if (name === 'patient') {
        HB.views.renderPatientDetail(param);
      } else if (name === 'drugs') {
        if (query.q !== undefined) HB.state.drugQuery = query.q;
        HB.views.renderDrugs();
      } else if (name === 'tools') {
        HB.views.renderTools();
      } else if (name === 'search') {
        await HB.ensureSearchIndex();
        HB.views.renderSearch();
      } else if (name === 'calc') {
        HB.views.renderCalc(param || (preserveState ? HB.state.calcTab : '') || 'egfr');
      } else if (name === 'timer') {
        HB.views.renderTimer();
      } else if (name === 'lab-dict') {
        HB.views.renderLabDict();
      } else if (name === 'library') {
        HB.views.renderLibrary();
      } else if (name === 'glossary') {
        HB.views.renderGlossary();
      } else if (name === 'phones') {
        HB.views.renderPhones();
      } else if (name === 'flashcards') {
        await HB.ensureFlashcards();
        HB.views.renderFlashcards();
      } else {
        HB.views.renderEmergency();
      }
      if (!preserveState) {
        scrollPageTop();
        requestAnimationFrame(scrollPageTop);
      }
    } catch (err) {
      const main = document.getElementById('appMain');
      if (main) {
        main.innerHTML = `<div class="empty-state">页面装载失败：${HB.escapeHtml(err?.message || String(err))}</div>`;
      }
    }
  }

  HB.rerenderCurrentRoute = () => renderRoute({ preserveState: true });

  document.addEventListener('DOMContentLoaded', async () => {
    HB.modal.init();
    HB.lightbox.init();
    HB.applyAppearance();

    document.querySelectorAll('#tabBar .tab-item[data-tab]').forEach((btn) => {
      btn.onclick = () => HB.navigate(`#/${btn.dataset.tab}`);
    });

    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onSchemeChange = () => {
        if (HB.state.theme === 'auto') {
          HB.applyAppearance();
          renderRoute({ preserveState: true });
        }
      };
      if (mq.addEventListener) mq.addEventListener('change', onSchemeChange);
      else if (mq.addListener) mq.addListener(onSchemeChange);
    }

    await HB.ensureCoreData();
    HB.syncRotationFromPlan();
    await HB.patientsRepo.ensureLoaded();
    HB.listNativePdfs();
    HB.checkNotifyPermission?.();
    HB.syncAllTimerNotifications?.();
    HB.refreshFloatingTimerBar();
    startTimerTicker();

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        lastCheckedDate = HB.todayDate();
        HB.syncAllTimerNotifications?.();
        HB.refreshFloatingTimerBar();
        if (HB.route?.name === 'timer' && HB.views?.renderTimer) HB.views.renderTimer();
        const rotRes = HB.syncRotationFromPlan();
        if (rotRes.changed) {
          notifyRotationAutoUpdate(rotRes);
          renderRoute({ preserveState: true });
        }
      }
    });

    window.addEventListener('hashchange', () => renderRoute({ preserveState: false }));
    await renderRoute({ preserveState: false });
  });
})();
