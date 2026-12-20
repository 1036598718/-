(() => {
  const HB = window.HB;
  HB.views = HB.views || {};

  function getSpecObj(id) {
    return (HB.specialtiesDoc?.specialties || []).find((s) => s.id === id) || null;
  }

  function calcShortName(cid) {
    const all = [...(HB.calcsDoc?.formulas || []), ...(HB.calcsDoc?.scores || [])];
    const hit = all.find((x) => x.id === cid);
    return hit ? (hit.short || hit.name) : cid;
  }

  function drugChipName(drug) {
    return String(drug?.name || '').replace(/\s*[（(][^（）()]*[）)]\s*/g, '').trim();
  }

  function openOrderFromMonograph(d, tpl = null) {
    if (!d) return;
    const names = HB.expandCuratedDrugNames ? HB.expandCuratedDrugNames(d) : [drugChipName(d)];
    if (tpl) {
      HB.openQuickOrderModal(tpl.text, `${names[0]} · ${tpl.label}`, tpl.type || 'long', { itemName: names[0] });
      return;
    }
    if (names.length <= 1) {
      const single = names[0] || drugChipName(d);
      HB.openQuickOrderModal(d.orderTemplate || single, single, 'long', { itemName: single });
      return;
    }
    HB.modal.open('选择具体单药开嘱', `
      <div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:8px">当前专论涵盖多个代表药，请选择要开立的具体单药：</div>
      <div class="ios-group" style="margin-bottom:0">
        ${names.map((nm) => `
          <div class="ios-row" data-pick-mono-drug="${HB.escapeHtml(nm)}">
            <span class="row-icon tone-teal">${HB.ico('pill', 15)}</span>
            <div class="row-body"><div class="row-title">${HB.escapeHtml(nm)}</div></div>
            <span class="row-chev">${HB.ico('chevron', 16)}</span>
          </div>
        `).join('')}
      </div>
    `, (mb) => {
      mb.querySelectorAll('[data-pick-mono-drug]').forEach((row) => {
        row.onclick = () => {
          const nm = row.dataset.pickMonoDrug;
          HB.modal.close();
          HB.openQuickOrderModal(nm, nm, 'long', { itemName: nm });
        };
      });
    });
  }

  function getEgfrBandIdx(egfr) {
    if (!Number.isFinite(egfr)) return -1;
    if (egfr >= 60) return 0;
    if (egfr >= 45) return 1;
    if (egfr >= 30) return 2;
    if (egfr >= 15) return 3;
    return 4;
  }

  function bandMark(cls) {
    if (cls === 'avoid') return '✕';
    if (cls === 'adjust') return '◆';
    return '✓';
  }

  function buildDrugCardHtml(d, latestEgfr, opts = {}) {
    const ov = HB.state.hospitalDrugOverrides?.[d.id];
    const bIdx = getEgfrBandIdx(latestEgfr);
    const bands = [
      { k: 'g60', lbl: '≥60', cls: 'ok' },
      { k: 'g45', lbl: '45–59', cls: d.renalFlags?.lt60 || 'ok' },
      { k: 'g30', lbl: '30–44', cls: d.renalFlags?.lt45 || 'ok' },
      { k: 'g15', lbl: '15–29', cls: d.renalFlags?.lt30 || 'ok' },
      { k: 'esrd', lbl: '<15', cls: d.renalFlags?.lt15 || 'ok' },
    ];
    return `
      <div class="card" style="${opts.flat ? 'margin-bottom:0;border:none;padding:0;box-shadow:none;background:transparent' : ''}">
        ${opts.hideHeader ? '' : `
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:4px">
            <div>
              <div style="font-size:calc(16px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-text)">${HB.escapeHtml(d.name)}</div>
              <div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-blue);font-weight:600">${HB.escapeHtml(d.enName)} · ${HB.escapeHtml(d.subclass)}</div>
            </div>
            <button class="primary-btn xs" data-add-drug-order="${HB.escapeHtml(d.id)}" type="button">+ 医嘱</button>
          </div>
        `}
        <div class="spec-bar">
          <span><strong>规格</strong>：${HB.escapeHtml(ov?.spec || d.defaultSpec)}${ov ? ' · 本院' : ''}</span>
          ${opts.hideSpecEdit ? '' : `<button class="table-switch-btn" data-edit-drug-spec="${HB.escapeHtml(d.id)}" type="button">修改</button>`}
        </div>
        ${(d.mechanism || d.indications || d.pk) ? `
          <div class="drug-sec-hd">药理机制与体内过程</div>
          <div class="drug-kv-list">
            ${d.mechanism ? `<div class="drug-kv-row"><div class="drug-kv-k">作用机制</div><div class="drug-kv-v">${HB.escapeHtml(d.mechanism)}</div></div>` : ''}
            ${d.indications ? `<div class="drug-kv-row"><div class="drug-kv-k">临床应用与定位</div><div class="drug-kv-v">${HB.escapeHtml(d.indications)}</div></div>` : ''}
            ${d.pk ? `<div class="drug-kv-row"><div class="drug-kv-k">药代动力学与时机</div><div class="drug-kv-v">${HB.escapeHtml(d.pk)}</div></div>` : ''}
          </div>
        ` : ''}
        <div class="drug-sec-hd">临床用法与滴定</div>
        <div class="drug-kv-list">
          <div class="drug-kv-row">
            <div class="drug-kv-k">用法与滴定</div>
            <div class="drug-kv-v">${HB.escapeHtml(d.dosage)}${d.titration ? `；${HB.escapeHtml(d.titration)}` : ''}</div>
          </div>
          ${d.maxDose ? `<div class="drug-kv-row"><div class="drug-kv-k">极量与调速</div><div class="drug-kv-v">${HB.escapeHtml(d.maxDose)}</div></div>` : ''}
        </div>
        <div class="drug-sec-hd">安全、相互作用与监护</div>
        <div class="drug-kv-list">
          ${d.adverseReactions ? `<div class="drug-kv-row"><div class="drug-kv-k">不良反应分级处置</div><div class="drug-kv-v">${HB.escapeHtml(d.adverseReactions)}</div></div>` : ''}
          ${d.ddi ? `<div class="drug-kv-row"><div class="drug-kv-k">高危相互作用</div><div class="drug-kv-v">${HB.escapeHtml(d.ddi)}</div></div>` : ''}
          ${d.monitoring ? `<div class="drug-kv-row"><div class="drug-kv-k">用药监护与随访</div><div class="drug-kv-v">${HB.escapeHtml(d.monitoring)}</div></div>` : ''}
        </div>
        <div class="drug-note-danger"><strong>▲ 禁忌与警示</strong>：${HB.escapeHtml(d.contraindications)}</div>
        <div class="drug-note-tip"><strong>床旁要点</strong>：${HB.escapeHtml(d.pearls)}</div>
        <div class="drug-sec-hd">特殊人群调量${Number.isFinite(latestEgfr) ? ` · eGFR ${latestEgfr}` : ''}</div>
        <div class="renal-list">
          ${bands.map((b, i) => `<div class="renal-row ${b.cls} ${i === bIdx ? 'is-current' : ''}">
            <span class="renal-badge">${bandMark(b.cls)} ${b.lbl}</span>
            <span class="renal-desc">${HB.escapeHtml(d.renalBands?.[b.k] || '免调')}</span>
          </div>`).join('')}
        </div>
        <div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted);margin-top:8px">肝损：${HB.escapeHtml(d.hepatic)} · 妊娠：${HB.escapeHtml(d.pregnancy)}</div>
        ${Array.isArray(d.orderTemplates) && d.orderTemplates.length ? `
          <div class="drug-tpl-wrap">
            <div class="drug-tpl-lbl">一键套用场景医嘱</div>
            <div class="chip-row" style="margin:5px 0 0">
              ${d.orderTemplates.map((t, idx) => `<button class="chip drug-tpl-chip" data-add-drug-tpl="${HB.escapeHtml(d.id)}:${idx}" type="button">+ ${HB.escapeHtml(t.label)}</button>`).join('')}
            </div>
          </div>
        ` : ''}
        <div class="drug-src-wrap">
          <div class="drug-tpl-lbl">循证来源</div>
          <div class="chip-row" style="margin:5px 0 0">
            ${(d.sources || []).map((sid) => `<button class="source-pill drug-src-pill" data-src="${HB.escapeHtml(sid)}" type="button">${HB.escapeHtml(HB.formatSourcePill(sid))}</button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  HB.openQuickDrugModal = function openQuickDrugModal(drugId) {
    const d = HB.drugMap.get(drugId);
    if (!d) { HB.showToast('未找到药物条目'); return; }
    const activePt = HB.getActivePatient();
    const egfrInfo = HB.getPatientLatestEgfr(activePt);
    const latestEgfr = egfrInfo.value;

    HB.modal.open(drugChipName(d), `
      ${buildDrugCardHtml(d, latestEgfr, { flat: true, hideSpecEdit: true })}
      <div style="margin-top:12px;text-align:right">
        <button class="table-switch-btn" id="btnDrugFullPage" type="button">打开完整药库详情 ›</button>
      </div>
    `, (body) => {
      body.querySelectorAll('[data-src]').forEach((b) => {
        b.onclick = () => HB.openEvidenceModal(b.dataset.src, 1, d.name);
      });
      const ordBtn = body.querySelector('[data-add-drug-order]');
      if (ordBtn) {
        ordBtn.onclick = () => openOrderFromMonograph(d);
      }
      body.querySelectorAll('[data-add-drug-tpl]').forEach((b) => {
        b.onclick = () => {
          const idx = Number(String(b.dataset.addDrugTpl || '').split(':')[1]);
          const tpl = Array.isArray(d.orderTemplates) ? d.orderTemplates[idx] : null;
          if (tpl) openOrderFromMonograph(d, tpl);
        };
      });
      body.querySelector('#btnDrugFullPage').onclick = () => {
        HB.modal.close();
        HB.navigate(`#/drugs?q=${encodeURIComponent(d.name)}`);
      };
    });
  };

  function specVisual(id) {
    const map = {
      endo: { ico: 'droplet', tone: 'tone-amber' },
      cardio: { ico: 'heart', tone: 'tone-red' },
      nephro: { ico: 'activity', tone: 'tone-teal' },
      emergency: { ico: 'bolt', tone: 'tone-red' },
      gastro: { ico: 'layers', tone: 'tone-amber' },
      neuro: { ico: 'activity', tone: '' },
      pulm: { ico: 'shield', tone: 'tone-teal' },
      rheum: { ico: 'flame', tone: 'tone-amber' },
      infect: { ico: 'flask', tone: 'tone-teal' },
      heme: { ico: 'droplet', tone: 'tone-red' },
      onco: { ico: 'shield', tone: '' },
    };
    return map[id] || { ico: 'building', tone: '' };
  }

  HB.startCountdownTimer = function startCountdownTimer(minutes, label, loop = false, opts = {}) {
    const numMin = Number(minutes);
    const sec = Math.max(10, Math.round((Number.isFinite(numMin) && numMin > 0 ? numMin : 15) * 60));
    const id = `tm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let pt = null;
    if (opts.patient) {
      pt = opts.patient;
    } else if (opts.patientId === '') {
      pt = null;
    } else if (opts.patientId) {
      pt = HB.patientsRepo?.get?.(opts.patientId) || null;
    } else if (opts.autoBindActive !== false) {
      pt = HB.getActivePatient?.() || null;
    }
    const timerObj = {
      id,
      label: String(label || `${numMin || 15} 分钟提醒`).trim(),
      endAt: Date.now() + sec * 1000,
      durationSec: sec,
      loop: Boolean(loop),
      fired: false,
      patientId: pt?.id || '',
      patientBed: pt?.bed || '',
      patientName: pt?.name || '',
      patientDiag: pt ? (HB.formatPatientMainDiag(pt) || '') : '',
      createdAt: Date.now(),
    };
    HB.state.activeTimers = [timerObj, ...(HB.state.activeTimers || [])].slice(0, 20);
    HB.saveState();
    const payload = HB.formatTimerNotifyPayload(timerObj);
    HB.scheduleNotify(id, payload.title, payload.body, sec, { loop: timerObj.loop, patientId: timerObj.patientId });
    HB.haptic('success');
    const ptPrefix = [timerObj.patientBed, timerObj.patientName].filter(Boolean).join(' ');
    HB.showToast(`已启动：${ptPrefix ? `${ptPrefix} · ` : ''}${timerObj.label}`);
    if (HB.refreshFloatingTimerBar) HB.refreshFloatingTimerBar();
    if (HB.route?.name === 'patient' && HB.route?.param && timerObj.patientId === HB.route.param) {
      HB.views?.renderPatientDetail?.(timerObj.patientId);
    }
    return timerObj;
  };

  HB.stopCountdownTimer = function stopCountdownTimer(id) {
    const prev = (HB.state.activeTimers || []).find((x) => x.id === id);
    HB.cancelNotify(id);
    HB.state.activeTimers = (HB.state.activeTimers || []).filter((x) => x.id !== id);
    HB.saveState();
    if (HB.refreshFloatingTimerBar) HB.refreshFloatingTimerBar();
    if (HB.route?.name === 'timer' && HB.views?.renderTimer) HB.views.renderTimer();
    if (prev?.patientId && HB.route?.name === 'patient' && HB.route?.param === prev.patientId) {
      HB.views?.renderPatientDetail?.(prev.patientId);
    }
  };

  HB.extendCountdownTimer = function extendCountdownTimer(id, extraMinutes = 5) {
    const t = (HB.state.activeTimers || []).find((x) => x.id === id);
    if (!t) return null;
    const addMs = Math.max(1, Number(extraMinutes) || 5) * 60 * 1000;
    t.endAt = Math.max(Date.now(), t.endAt || Date.now()) + addMs;
    t.fired = false;
    HB.saveState();
    const remSec = Math.max(1, Math.ceil((t.endAt - Date.now()) / 1000));
    const payload = HB.formatTimerNotifyPayload(t);
    HB.cancelNotify(t.id);
    HB.scheduleNotify(t.id, payload.title, payload.body, remSec, { loop: t.loop, patientId: t.patientId });
    HB.haptic('light');
    HB.showToast(`已延时 +${extraMinutes} 分钟：${t.label}`);
    if (HB.refreshFloatingTimerBar) HB.refreshFloatingTimerBar();
    if (HB.route?.name === 'timer' && HB.views?.renderTimer) HB.views.renderTimer();
    return t;
  };

  HB.restartCountdownTimer = function restartCountdownTimer(id) {
    const t = (HB.state.activeTimers || []).find((x) => x.id === id);
    if (!t) return null;
    const sec = Math.max(10, Number(t.durationSec) || 60);
    t.endAt = Date.now() + sec * 1000;
    t.fired = false;
    HB.saveState();
    const payload = HB.formatTimerNotifyPayload(t);
    HB.cancelNotify(t.id);
    HB.scheduleNotify(t.id, payload.title, payload.body, sec, { loop: t.loop, patientId: t.patientId });
    HB.haptic('light');
    HB.showToast(`已重新计时：${t.label}`);
    if (HB.refreshFloatingTimerBar) HB.refreshFloatingTimerBar();
    if (HB.route?.name === 'timer' && HB.views?.renderTimer) HB.views.renderTimer();
    return t;
  };

  HB.clearDueTimers = function clearDueTimers() {
    const now = Date.now();
    const keep = [];
    let removed = 0;
    for (const t of HB.state.activeTimers || []) {
      if (!t.loop && (t.fired || (t.endAt || 0) <= now)) {
        HB.cancelNotify(t.id);
        removed += 1;
      } else {
        keep.push(t);
      }
    }
    if (!removed) return 0;
    HB.state.activeTimers = keep;
    HB.saveState();
    if (HB.refreshFloatingTimerBar) HB.refreshFloatingTimerBar();
    if (HB.route?.name === 'timer' && HB.views?.renderTimer) HB.views.renderTimer();
    if (HB.route?.name === 'patient' && HB.route?.param) HB.views?.renderPatientDetail?.(HB.route.param);
    HB.showToast(`已清空 ${removed} 条已到点计时`);
    return removed;
  };

  HB.syncAllTimerNotifications = function syncAllTimerNotifications() {
    const now = Date.now();
    let dirty = false;
    for (const t of HB.state.activeTimers || []) {
      const durMs = Math.max(10, Number(t.durationSec) || 60) * 1000;
      if (t.loop && (t.endAt || 0) <= now) {
        while (t.endAt <= now) t.endAt += durMs;
        t.fired = false;
        dirty = true;
      }
      const remSec = Math.ceil(((t.endAt || 0) - now) / 1000);
      if (remSec > 1 && !t.fired) {
        const payload = HB.formatTimerNotifyPayload(t);
        HB.scheduleNotify(t.id, payload.title, payload.body, remSec, { loop: t.loop, patientId: t.patientId });
      }
    }
    if (dirty) HB.saveState();
  };

  HB.openQuickTimerModal = function openQuickTimerModal(patient = null) {
    const pt = patient || HB.getActivePatient?.() || null;
    const ptTitle = pt ? `${pt.bed} ${pt.name}` : '通用计时';
    const presets = [
      { m: 15, l: '低血糖 15m 复测', loop: false },
      { m: 30, l: '复测血压/心电', loop: false },
      { m: 60, l: '复查血钾血糖', loop: false },
      { m: 2, l: 'ACLS 2m 循环', loop: true },
    ];
    const activeForPt = pt ? HB.sortTimersByUrgency((HB.state.activeTimers || []).filter((t) => t.patientId === pt.id)) : [];
    const html = `
      <div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:10px">绑定对象：<strong style="color:var(--hb-text)">${HB.escapeHtml(ptTitle)}</strong>${pt ? ` · ${HB.escapeHtml(HB.formatPatientMainDiag(pt) || '当前床旁患者')}` : ''}</div>
      <div class="grid-2" style="margin-bottom:10px">
        ${presets.map((p, i) => `
          <div class="tile-card" style="min-height:66px;padding:10px 12px" data-qt-preset="${i}">
            <div class="tile-card-title" style="font-size:calc(14px * var(--hb-font-scale,1))">${p.m} 分钟${p.loop ? ' · 循环' : ''}</div>
            <div class="tile-card-sub">${HB.escapeHtml(p.l)}</div>
          </div>
        `).join('')}
      </div>
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:8px">
        <input class="form-input" id="qtMinInp" type="number" inputmode="decimal" placeholder="分钟" value="30" style="width:80px">
        <input class="form-input" id="qtLblInp" placeholder="如 复查血气 / 停微泵复评" style="flex:1">
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px">
        <label style="display:inline-flex;align-items:center;gap:6px;font-size:calc(13px * var(--hb-font-scale,1));color:var(--hb-text);cursor:pointer">
          <input type="checkbox" id="qtLoopChk" style="width:16px;height:16px"> 循环提醒
        </label>
        <button class="primary-btn xs" id="btnQtStart" type="button">启动倒计时</button>
      </div>
      ${activeForPt.length ? `
        <div class="sec-label" style="margin:6px 0 6px">该患者运行中 · ${activeForPt.length}</div>
        <div class="ios-group" style="margin-bottom:10px">
          ${activeForPt.map((t) => `
            <div class="ios-row" style="padding:9px 12px">
              <div class="row-body">
                <div class="row-title" style="font-size:calc(13.5px * var(--hb-font-scale,1))">${HB.escapeHtml(t.label)} ${t.loop ? '<span class="pill pill-id">循环</span>' : ''}</div>
                <div class="row-sub" data-tm-countdown="${HB.escapeHtml(t.id)}">${HB.fmtTimerClock(Math.ceil((t.endAt - Date.now()) / 1000))}</div>
              </div>
              <div style="display:flex;gap:5px">
                <button class="table-switch-btn" data-qt-ext="${HB.escapeHtml(t.id)}" type="button">+5m</button>
                <button class="table-switch-btn" data-qt-stop="${HB.escapeHtml(t.id)}" type="button">停止</button>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}
      <div style="text-align:right">
        <button class="table-switch-btn" id="btnQtManageAll" type="button">管理全部倒计时 ›</button>
      </div>
    `;
    HB.modal.open(`快捷计时 · ${ptTitle}`, html, (bd) => {
      bd.querySelectorAll('[data-qt-preset]').forEach((el) => {
        el.onclick = () => {
          const p = presets[Number(el.dataset.qtPreset)];
          HB.startCountdownTimer(p.m, p.l, p.loop, { patient: pt, patientId: pt ? pt.id : '' });
          HB.modal.close();
        };
      });
      bd.querySelector('#btnQtStart').onclick = () => {
        const m = parseFloat(bd.querySelector('#qtMinInp').value) || 15;
        const l = bd.querySelector('#qtLblInp').value.trim() || `${m} 分钟提醒`;
        const loop = Boolean(bd.querySelector('#qtLoopChk').checked);
        HB.startCountdownTimer(m, l, loop, { patient: pt, patientId: pt ? pt.id : '' });
        HB.modal.close();
      };
      bd.querySelectorAll('[data-qt-ext]').forEach((b) => {
        b.onclick = () => { HB.extendCountdownTimer(b.dataset.qtExt, 5); HB.openQuickTimerModal(pt); };
      });
      bd.querySelectorAll('[data-qt-stop]').forEach((b) => {
        b.onclick = () => { HB.stopCountdownTimer(b.dataset.qtStop); HB.openQuickTimerModal(pt); };
      });
      bd.querySelector('#btnQtManageAll').onclick = () => {
        HB.modal.close();
        HB.navigate(pt ? `#/timer?pt=${encodeURIComponent(pt.id)}` : '#/timer');
      };
    });
  };

  HB.openEvidenceModal = function openEvidenceModal(sourceId, page = 1, section = '') {
    const src = HB.sourceMap.get(sourceId);
    if (!src) { HB.showToast(`未找到来源 ${sourceId}`); return; }
    const imported = (HB.nativePdfs || []).some((x) => x.sourceId === sourceId);
    const regionLbl = src.region === 'domestic' ? '国内权威' : src.region === 'international' ? '国际权威' : '本院规范';
    const catLbl = src.category === 'textbook' ? '教材' : src.category === 'guideline' ? '指南' : src.category === 'consensus' ? '专家共识' : '药典标准';

    const html = `
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
        <span class="pill pill-id">${HB.escapeHtml(src.tier)}</span>
        <span class="pill pill-meta">${regionLbl} · ${catLbl}</span>
        <span class="pill pill-done">${HB.escapeHtml(src.currentEdition)}</span>
      </div>
      <div style="font-weight:700;font-size:calc(15.5px * var(--hb-font-scale,1));color:var(--hb-text);margin-bottom:4px">${HB.escapeHtml(src.fullTitle)}</div>
      <div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:10px">${HB.escapeHtml(src.scope)} · 下次复核 ${HB.escapeHtml(src.nextCheckDate)}</div>
      ${section ? `<div class="card" style="background:var(--hb-blue-soft)"><strong>定位章节</strong>：${HB.escapeHtml(section)} · 第 ${page || 1} 页</div>` : ''}
      ${(src.keyHighlights || []).length ? `<div class="card"><div style="font-weight:700;margin-bottom:5px">核心要点</div><ul style="margin:0;padding-left:18px;font-size:calc(13.5px * var(--hb-font-scale,1))">${src.keyHighlights.map((h) => `<li>${HB.escapeHtml(h)}</li>`).join('')}</ul></div>` : ''}
      ${src.changelog ? `<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:12px">版本更新：${HB.escapeHtml(src.changelog)}</div>` : ''}
      <div class="card" style="background:var(--hb-zebra)">
        <div style="font-weight:700;font-size:calc(13.5px * var(--hb-font-scale,1));margin-bottom:4px">原文文件 · ${HB.escapeHtml(src.defaultFilename)}</div>
        <div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:10px">${imported ? '✓ 已绑定本机原文，可直接跳转指定页码' : '尚未导入原文文件，绑定后支持直接翻页'}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="primary-btn xs" id="btnEvOpenPdf" type="button">打开第 ${page || 1} 页</button>
          <button class="primary-btn xs secondary" id="btnEvImportPdf" type="button">${imported ? '替换原文' : '导入原文'}</button>
        </div>
      </div>
    `;
    HB.modal.open(src.shortName, html, () => {
      document.getElementById('btnEvOpenPdf').onclick = () => HB.openNativePdf(sourceId, page || 1, src.shortName);
      document.getElementById('btnEvImportPdf').onclick = () => HB.importNativePdf(sourceId);
    });
  };

  HB.openNoteModal = function openNoteModal(noteKey, titleLabel) {
    const existing = HB.state.hospitalNotes?.[noteKey]?.text || '';
    const html = `
      <div class="form-field">
        <label>${HB.escapeHtml(titleLabel)}</label>
        <textarea class="form-textarea" id="modalNoteInp" placeholder="记录本院药房规格、送检要求或常用医嘱方案">${HB.escapeHtml(existing)}</textarea>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        ${existing ? '<button class="primary-btn secondary" id="btnDelNote" type="button">清空</button>' : ''}
        <button class="primary-btn" id="btnSaveNote" type="button">保存</button>
      </div>
    `;
    HB.modal.open('本院备注', html, () => {
      document.getElementById('btnSaveNote').onclick = () => {
        const val = document.getElementById('modalNoteInp').value.trim();
        if (val) HB.state.hospitalNotes[noteKey] = { text: val, updatedAt: HB.nowDateTime() };
        else delete HB.state.hospitalNotes[noteKey];
        HB.saveState();
        HB.modal.close();
        HB.showToast('已保存');
        if (HB.rerenderCurrentRoute) HB.rerenderCurrentRoute();
        else window.dispatchEvent(new HashChangeEvent('hashchange'));
      };
      const del = document.getElementById('btnDelNote');
      if (del) {
        del.onclick = () => {
          delete HB.state.hospitalNotes[noteKey];
          HB.saveState();
          HB.modal.close();
          HB.showToast('已清空');
          if (HB.rerenderCurrentRoute) HB.rerenderCurrentRoute();
          else window.dispatchEvent(new HashChangeEvent('hashchange'));
        };
      }
    });
  };

  HB.openQuickOrderModal = function openQuickOrderModal(defaultContent, defaultReason, defaultKind = 'stat', extra = {}) {
    const patients = (HB.patientsRepo.list() || []).filter((p) => !p.archived);
    if (patients.length === 0) {
      HB.showToast('请先在管床页新建患者');
      HB.navigate('#/patients');
      return;
    }
    const activeId = HB.state.activePatientId || patients[0].id;
    const html = `
      <div class="form-field">
        <label>目标患者</label>
        <select class="form-select" id="qoPtSelect">
          ${patients.map((p) => `<option value="${p.id}" ${p.id === activeId ? 'selected' : ''}>${HB.escapeHtml(p.bed)} ${HB.escapeHtml(p.name)}</option>`).join('')}
        </select>
      </div>
      <div id="qoComposerBox"></div>
      <button class="primary-btn" id="btnQoSave" type="button" style="width:100%">写入医嘱本</button>
    `;
    HB.modal.open('下达医嘱', html, (modalBody) => {
      const ptSel = modalBody.querySelector('#qoPtSelect');
      const saveBtn = modalBody.querySelector('#btnQoSave');
      const composer = HB.ui.mountOrderComposer(modalBody.querySelector('#qoComposerBox'), {
        defaultKind,
        defaultContent,
        defaultItemName: extra.itemName || '',
        defaultDose: extra.dose || '',
        defaultUnit: extra.unit || '',
        defaultRoute: extra.route || '',
        defaultFreq: extra.freq || '',
        defaultSolvent: extra.solvent || '',
        defaultReason,
        getPatient: () => HB.patientsRepo.get(ptSel.value),
        onQueueChange: (qCnt) => {
          if (saveBtn) saveBtn.textContent = qCnt > 0 ? `成组写入医嘱本（待加 +${qCnt} 项）` : '写入医嘱本';
        },
      });
      ptSel.onchange = () => {
        const cur = composer.getOrderRecord();
        composer.fillFromOrder(cur);
      };
      saveBtn.onclick = async () => {
        const pid = ptSel.value;
        const pt = HB.patientsRepo.get(pid);
        if (!pt) return;
        const recList = composer.getOrderRecords();
        if (!recList.length) { HB.showToast('请选择或输入医嘱内容'); return; }
        const nowTs = Date.now();
        const newEntries = recList.map((r, idx) => ({
          id: `ord-${nowTs}-${idx}`,
          stoppedAt: '',
          done: r.kind !== 'long',
          ...r,
        }));
        const orders = [...newEntries, ...(pt.orders || [])];
        await HB.patientsRepo.upsert({ ...pt, orders });
        HB.state.activePatientId = pid;
        HB.saveState();
        HB.modal.close();
        HB.haptic('success');
        HB.showToast(`已写入 ${pt.bed} ${pt.name}（${newEntries.length} 条）`);
      };
    });
  };

  function decorateInlineHtml(html) {
    const out = String(html || '').replace(/\[待核实\]/g, '<span class="placeholder-tag" data-ph-edit="1">待核实</span>');
    return typeof HB.annotateAbbrHtml === 'function' ? HB.annotateAbbrHtml(out) : out;
  }

  /* ==========================================================================
     Tab 1：急救首页 · 2×3 醒目急救大磁贴
     ========================================================================== */
  HB.views.renderEmergency = function renderEmergency() {
    HB.setTopNav({ title: '急救', showBack: false });
    const em = HB.emergencyIndex || {};
    const scripts = em.scripts || [];
    const symptoms = em.symptoms || [];
    const cvs = HB.criticalValues?.items || [];
    const activePt = HB.getActivePatient();
    const activePts = (HB.patientsRepo.list() || []).filter((p) => !p.archived);
    const latestEgfr = HB.getPatientLatestEgfr(activePt).value;

    const heroItems = [
      { id: 'script-acls', title: '心脏骤停', cue: 'ACLS 流程', ico: 'bolt', tone: '' },
      { id: 'script-shock-sepsis', title: '休克与脓毒症', cue: 'MAP < 65', ico: 'syringe', tone: '' },
      { id: 'script-acute-heart-failure', title: '急性左心衰', cue: '端坐 · 低氧', ico: 'heart', tone: 'tone-clay' },
      { id: 'script-hyperkalemia', title: '重度高钾血症', cue: 'K⁺ ≥ 6.0', ico: 'activity', tone: 'tone-clay' },
      { id: 'script-hypertensive-emergency', title: '高血压急症', cue: 'BP ≥ 180/120', ico: 'shield', tone: 'tone-ochre' },
      { id: 'script-dka-hhs', title: '高血糖危象', cue: 'DKA · HHS', ico: 'droplet', tone: 'tone-ochre' },
    ];
    const heroIds = new Set(heroItems.map((x) => x.id));
    const moreScripts = scripts.filter((s) => !heroIds.has(s.topicId));

    const main = document.getElementById('appMain');
    main.innerHTML = `
      <button class="ios-search-btn" id="emSearchTrigger" type="button">
        ${HB.ico('search', 17)}
        <span>搜索急救、检验、药库、患者</span>
      </button>

      ${activePt ? `
      <div class="pt-link-bar">
        <div class="pt-link-main" id="btnEmGoPt" style="cursor:pointer">
          <span class="row-icon tone-teal" style="width:28px;height:28px;border-radius:8px">${HB.ico('user', 14)}</span>
          <div style="min-width:0;flex:1">
            <div class="pt-link-title">联动 · ${HB.escapeHtml(activePt.bed)} ${HB.escapeHtml(activePt.name)}</div>
            <div class="pt-link-sub">${HB.escapeHtml([HB.formatPatientMainDiag(activePt) || '进入床旁工作台', activePt.weight ? `${activePt.weight}kg` : '', Number.isFinite(latestEgfr) ? `eGFR ${latestEgfr}` : ''].filter(Boolean).join(' · '))}</div>
          </div>
        </div>
        <div class="pt-link-actions">
          <button class="table-switch-btn" id="btnEmSwitchPt" type="button">切换</button>
        </div>
      </div>` : `
      <div class="pt-link-bar is-unlinked">
        <div class="pt-link-main">
          <span class="row-icon tone-stone" style="width:26px;height:26px;border-radius:8px">${HB.ico('user', 13)}</span>
          <span class="pt-link-sub">未联动患者（通用参考）</span>
        </div>
        <button class="table-switch-btn" id="btnEmSwitchPt" type="button">${activePts.length ? '选择患者' : '去新收'}</button>
      </div>`}

      <div class="em-tile-grid">
        ${heroItems.map((it) => `
          <div class="em-tile ${it.tone}" data-jump-topic="${it.id}">
            <div class="em-tile-top">
              <span class="em-tile-icon">${HB.ico(it.ico, 17)}</span>
              <span class="em-tile-chev">${HB.ico('chevron', 16)}</span>
            </div>
            <div>
              <div class="em-tile-title">${HB.escapeHtml(it.title)}</div>
              <div class="em-tile-cue">${HB.escapeHtml(it.cue)}</div>
            </div>
          </div>
        `).join('')}
      </div>

      ${moreScripts.length ? `
      <div class="chip-scroll" style="margin-bottom:10px">
        <span style="flex-shrink:0;font-size:calc(12px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-muted);align-self:center">更多抢救</span>
        ${moreScripts.map((s) => `<button class="chip" style="border-color:rgba(184,80,66,0.28);color:var(--hb-danger-title);background:var(--hb-danger-bg)" data-jump-topic="${HB.escapeHtml(s.topicId)}" type="button">${HB.ico('bolt', 13)} ${HB.escapeHtml(s.title)}</button>`).join('')}
      </div>` : ''}

      <div class="segmented" style="margin-bottom:10px">
        <button class="seg-btn ${(HB.state.emSubTab || 'cv') === 'cv' ? 'active' : ''}" data-emsub="cv" type="button">检验危急值 (${cvs.length})</button>
        <button class="seg-btn ${HB.state.emSubTab === 'triage' ? 'active' : ''}" data-emsub="triage" type="button">急诊分流 (${symptoms.length})</button>
      </div>

      ${(HB.state.emSubTab || 'cv') === 'cv' ? `
        <div class="ios-group">
          ${cvs.map((cv) => `
            <div class="ios-row" data-open-cv="${HB.escapeHtml(cv.id)}">
              <span class="row-icon tone-red">${HB.ico('alert', 16)}</span>
              <div class="row-body">
                <div class="row-title">${HB.escapeHtml(cv.title)}</div>
                <div class="row-sub is-cv-val">${HB.escapeHtml(cv.condition)}</div>
              </div>
              <span class="row-right">
                <span class="row-chev">${HB.ico('chevron', 16)}</span>
              </span>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="grid-2">
          ${symptoms.map((sym) => `
            <div class="tile-card" data-jump-topic="${HB.escapeHtml(sym.topicId)}">
              <div class="tile-card-top">
                <span class="row-icon">${HB.ico('stetho', 17)}</span>
                <span class="row-chev">${HB.ico('chevron', 16)}</span>
              </div>
              <div>
                <div class="tile-card-title">${HB.escapeHtml(sym.title)}</div>
                <div class="tile-card-sub">${HB.escapeHtml(sym.subtitle || '')}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `}
    `;

    main.querySelectorAll('[data-emsub]').forEach((b) => {
      b.onclick = () => { HB.state.emSubTab = b.dataset.emsub; HB.views.renderEmergency(); };
    });

    document.getElementById('emSearchTrigger').onclick = () => HB.navigate('#/search');
    const goPt = document.getElementById('btnEmGoPt');
    if (goPt) goPt.onclick = () => HB.navigate(`#/patient/${activePt.id}`);
    const emSwitch = document.getElementById('btnEmSwitchPt');
    if (emSwitch) {
      emSwitch.onclick = (e) => {
        e.stopPropagation();
        HB.openPatientPickerModal({
          title: '切换急救联动患者',
          allowUnlink: true,
          onSelect: () => HB.views.renderEmergency(),
        });
      };
    }
    main.querySelectorAll('[data-jump-topic]').forEach((el) => {
      el.onclick = () => HB.navigate(`#/topic/${encodeURIComponent(el.dataset.jumpTopic)}`);
    });
    main.querySelectorAll('[data-open-cv]').forEach((el) => {
      el.onclick = () => {
        const cv = cvs.find((x) => x.id === el.dataset.openCv);
        if (!cv) return;
        HB.modal.open(cv.title, `
          <div style="margin-bottom:10px"><span class="pill pill-danger">▲ ${HB.escapeHtml(cv.condition)}</span></div>
          <div class="card card-accent-red" style="background:var(--hb-danger-bg)">
            <div style="font-size:calc(14px * var(--hb-font-scale,1));line-height:1.55;font-weight:600;color:var(--hb-text)">${HB.escapeHtml(cv.actionSummary)}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">
            <button class="primary-btn" id="cvGoScript" type="button">查看抢救流程</button>
            <button class="primary-btn warn" id="cvGoTimer" type="button">启动 ${cv.recheckMinutes} 分钟复查计时</button>
            <button class="primary-btn secondary" id="cvGoOrder" type="button">开立临时医嘱</button>
          </div>
        `, () => {
          document.getElementById('cvGoScript').onclick = () => { HB.modal.close(); HB.navigate(`#/topic/${encodeURIComponent('script-' + cv.scriptId)}`); };
          document.getElementById('cvGoTimer').onclick = () => { HB.modal.close(); HB.startCountdownTimer(Number(cv.recheckMinutes) || 60, cv.recheckLabel, false); };
          document.getElementById('cvGoOrder').onclick = () => { HB.modal.close(); HB.openQuickOrderModal(cv.quickOrder, cv.title, 'stat'); };
        });
      };
    });
  };

  /* ==========================================================================
     Tab 2：科室目录与动态排序 + 轮转计划自动更新
     ========================================================================== */
  HB.openRotationPlanModal = function openRotationPlanModal() {
    const allSpecs = HB.specialtiesDoc?.specialties || [];
    if (!allSpecs.length) {
      HB.showToast('科室数据尚未加载');
      return;
    }
    const specShort = (id) => allSpecs.find((s) => s.id === id)?.shortName || id;
    const specFull = (id) => allSpecs.find((s) => s.id === id)?.name || id;
    let editingId = null;

    HB.modal.open('轮转计划', '<div id="rpModalHost"></div>', (mb) => {
      const host = mb.querySelector('#rpModalHost');

      const getDefaultForm = (status) => {
        if (editingId) {
          const found = status.items.find((x) => x.id === editingId);
          if (found) return { specialtyId: found.specialtyId, startDate: found.startDate, endDate: found.endDate, note: found.note || '' };
          editingId = null;
        }
        const lastItem = status.items.length ? status.items[status.items.length - 1] : null;
        const startDate = lastItem ? HB.addDaysToDate(lastItem.endDate, 1) : HB.todayDate();
        const endDate = HB.addMonthsInclusiveEnd(startDate, 1);
        const usedIds = new Set(status.items.map((x) => x.specialtyId));
        const unusedSpec = allSpecs.find((s) => !usedIds.has(s.id));
        const specialtyId = unusedSpec?.id || HB.state.currentRotation || allSpecs[0].id;
        return { specialtyId, startDate, endDate, note: '' };
      };

      const render = (overrideDraft) => {
        const status = HB.getRotationPlanStatus();
        const today = status.today;
        const isOverridden = Boolean(status.active && HB.state.rotationPlanOverride?.planId === status.active.id);
        const form = overrideDraft || getDefaultForm(status);

        const activeHtml = status.active ? `
          <div class="rp-status-row">
            <div>
              <strong>当前计划：${HB.escapeHtml(specFull(status.active.specialtyId))}</strong>
              <div class="rp-item-dates">${HB.escapeHtml(status.active.startDate)} 至 ${HB.escapeHtml(status.active.endDate)} · 剩余 ${Math.max(1, HB.diffDays(today, status.active.endDate) + 1)} 天</div>
            </div>
            ${isOverridden ? '<button class="table-switch-btn" id="btnRpSyncNow" type="button" style="flex-shrink:0">按计划同步</button>' : '<span class="pill pill-done" style="flex-shrink:0">自动同步中</span>'}
          </div>
          ${isOverridden ? `<div style="margin-top:4px;font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted)">当前已手动切换为「${HB.escapeHtml(specShort(HB.state.currentRotation) || '未设定')}」，进入下一站计划时会自动恢复同步。</div>` : ''}
        ` : (status.items.length ? '<div>今日不在任何轮转时段内，到达下一站开始日期后将自动切换。</div>' : '<div>添加各科轮转起止日期，到期后「轮转」科室会自动更新。</div>');

        const nextHtml = status.next ? `
          <div style="margin-top:${status.active || status.items.length ? '4px' : '0'};font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted)">
            下一站：${HB.escapeHtml(specShort(status.next.specialtyId))}（${HB.escapeHtml(status.next.startDate)} 起，${HB.diffDays(today, status.next.startDate)} 天后）
          </div>
        ` : '';

        const listHtml = status.items.length ? `
          <div class="rp-list">
            ${status.items.map((it, idx) => {
              const isAct = status.active?.id === it.id;
              const isPast = it.endDate < today;
              const prev = idx > 0 ? status.items[idx - 1] : null;
              const hasOverlap = Boolean(prev && prev.endDate >= it.startDate);
              const days = Math.max(1, HB.diffDays(it.startDate, it.endDate) + 1);
              return `
                <div class="rp-item ${isAct ? 'is-active' : isPast ? 'is-past' : ''}">
                  <div class="rp-item-head">
                    <div class="rp-item-title">
                      <span>${HB.escapeHtml(specFull(it.specialtyId))}</span>
                      ${isAct ? '<span class="pill pill-id">进行中</span>' : isPast ? '<span class="pill pill-meta">已结束</span>' : '<span class="pill pill-done">待轮转</span>'}
                      ${hasOverlap ? '<span class="pill pill-todo">日期重叠</span>' : ''}
                    </div>
                    <div class="rp-item-actions">
                      <button class="table-switch-btn" data-rp-edit="${HB.escapeHtml(it.id)}" type="button">编辑</button>
                      <button class="table-switch-btn" data-rp-del="${HB.escapeHtml(it.id)}" type="button">删除</button>
                    </div>
                  </div>
                  <div class="rp-item-dates">${HB.escapeHtml(it.startDate)} 至 ${HB.escapeHtml(it.endDate)} · 共 ${days} 天</div>
                  ${it.note ? `<div class="rp-item-note">${HB.escapeHtml(it.note)}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:10px">
            <button class="table-switch-btn" id="btnRpClear" type="button" style="color:var(--hb-danger-title)">清空计划</button>
          </div>
        ` : '<div class="empty-state" style="padding:18px 10px">暂无轮转计划</div>';

        host.innerHTML = `
          <div class="rp-status">${activeHtml}${nextHtml}</div>
          <div class="card" style="margin-bottom:8px">
            <div style="font-size:calc(13px * var(--hb-font-scale,1));font-weight:700;margin-bottom:8px">${editingId ? '编辑轮转时段' : '新增轮转时段'}</div>
            <div class="form-field" style="margin-bottom:8px">
              <label>轮转科室</label>
              <select class="form-select" id="rpSpec">
                ${allSpecs.map((s) => `<option value="${s.id}" ${s.id === form.specialtyId ? 'selected' : ''}>${HB.escapeHtml(s.name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-grid-2" style="gap:8px;margin-bottom:7px">
              <div class="form-field" style="margin-bottom:0">
                <label>开始日期</label>
                <input class="form-input" id="rpStart" type="date" value="${HB.escapeHtml(form.startDate)}">
              </div>
              <div class="form-field" style="margin-bottom:0">
                <label>结束日期</label>
                <input class="form-input" id="rpEnd" type="date" value="${HB.escapeHtml(form.endDate)}">
              </div>
            </div>
            <div class="chip-row" style="margin:0 0 8px">
              <button class="chip" data-rp-dur="2w" type="button">+2周</button>
              <button class="chip" data-rp-dur="1m" type="button">+1个月</button>
              <button class="chip" data-rp-dur="2m" type="button">+2个月</button>
              <button class="chip" data-rp-dur="3m" type="button">+3个月</button>
            </div>
            <div class="form-field" style="margin-bottom:9px">
              <input class="form-input" id="rpNote" placeholder="备注（选填，如 病区 / 带教老师）" value="${HB.escapeHtml(form.note)}">
            </div>
            <div style="display:flex;gap:8px">
              ${editingId ? '<button class="primary-btn secondary" id="btnRpCancel" type="button" style="flex:1">取消编辑</button>' : ''}
              <button class="primary-btn" id="btnRpSave" type="button" style="flex:2">${editingId ? '保存修改' : '+ 添加到计划'}</button>
            </div>
          </div>
          ${listHtml}
        `;

        const syncNowBtn = host.querySelector('#btnRpSyncNow');
        if (syncNowBtn) {
          syncNowBtn.onclick = () => {
            HB.state.rotationPlanOverride = null;
            HB.syncRotationFromPlan({ force: true });
            HB.saveState();
            HB.haptic('success');
            HB.showToast('已按轮转计划同步');
            render();
            if (HB.route.name === 'departments') HB.views.renderDepartments();
          };
        }

        const startInp = host.querySelector('#rpStart');
        const endInp = host.querySelector('#rpEnd');
        host.querySelectorAll('[data-rp-dur]').forEach((btn) => {
          btn.onclick = () => {
            const st = startInp.value || HB.todayDate();
            if (!startInp.value) startInp.value = st;
            const dur = btn.dataset.rpDur;
            if (dur === '2w') endInp.value = HB.addDaysToDate(st, 13);
            else if (dur === '1m') endInp.value = HB.addMonthsInclusiveEnd(st, 1);
            else if (dur === '2m') endInp.value = HB.addMonthsInclusiveEnd(st, 2);
            else if (dur === '3m') endInp.value = HB.addMonthsInclusiveEnd(st, 3);
          };
        });

        const cancelBtn = host.querySelector('#btnRpCancel');
        if (cancelBtn) {
          cancelBtn.onclick = () => { editingId = null; render(); };
        }

        host.querySelector('#btnRpSave').onclick = () => {
          const specialtyId = host.querySelector('#rpSpec').value;
          const startDate = startInp.value.trim();
          const endDate = endInp.value.trim();
          const note = host.querySelector('#rpNote').value.trim();
          if (!specialtyId || !HB.parseLocalDate(startDate) || !HB.parseLocalDate(endDate)) {
            HB.showToast('请选择完整的科室与起止日期');
            return;
          }
          if (startDate > endDate) {
            HB.showToast('结束日期不能早于开始日期');
            return;
          }
          const cur = Array.isArray(HB.state.rotationPlan) ? HB.state.rotationPlan.slice() : [];
          if (editingId) {
            const idx = cur.findIndex((x) => x.id === editingId);
            if (idx >= 0) cur[idx] = { ...cur[idx], specialtyId, startDate, endDate, note };
          } else {
            cur.push({ id: `rp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, specialtyId, startDate, endDate, note });
          }
          cur.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));
          HB.state.rotationPlan = cur;
          HB.state.rotationPlanOverride = null;
          HB.syncRotationFromPlan({ force: true });
          HB.saveState();
          const wasEdit = Boolean(editingId);
          editingId = null;
          HB.haptic('success');
          HB.showToast(wasEdit ? '已更新轮转计划' : '已添加到轮转计划');
          render();
          if (HB.route.name === 'departments') HB.views.renderDepartments();
        };

        host.querySelectorAll('[data-rp-edit]').forEach((b) => {
          b.onclick = () => {
            editingId = b.dataset.rpEdit;
            render();
            host.querySelector('#rpSpec')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          };
        });

        host.querySelectorAll('[data-rp-del]').forEach((b) => {
          b.onclick = () => {
            const id = b.dataset.rpDel;
            HB.state.rotationPlan = (HB.state.rotationPlan || []).filter((x) => x.id !== id);
            if (editingId === id) editingId = null;
            HB.state.rotationPlanOverride = null;
            HB.syncRotationFromPlan({ force: true });
            HB.saveState();
            HB.haptic('light');
            HB.showToast('已删除该轮转时段');
            render();
            if (HB.route.name === 'departments') HB.views.renderDepartments();
          };
        });

        const clearBtn = host.querySelector('#btnRpClear');
        if (clearBtn) {
          clearBtn.onclick = () => {
            if (!window.confirm('确定清空全部轮转计划吗？')) return;
            HB.state.rotationPlan = [];
            HB.state.rotationPlanOverride = null;
            editingId = null;
            HB.saveState();
            HB.haptic('light');
            HB.showToast('已清空轮转计划');
            render();
            if (HB.route.name === 'departments') HB.views.renderDepartments();
          };
        }
      };

      render();
    });
  };

  HB.views.renderDepartments = function renderDepartments() {
    HB.setTopNav({ title: '科室', showBack: false });
    if (HB._prefMenuCleanup) {
      HB._prefMenuCleanup();
      HB._prefMenuCleanup = null;
    }
    HB.syncRotationFromPlan();
    const planStatus = HB.getRotationPlanStatus();
    const isOverridden = Boolean(planStatus.active && HB.state.rotationPlanOverride?.planId === planStatus.active.id);

    const allSpecs = HB.specialtiesDoc?.specialties || [];
    const sortedSpecs = HB.sortSpecialtiesForUser();
    const last = HB.state.lastRead;
    const topicsBySpec = new Map();
    for (const t of HB.deptTopicsIndex?.topics || []) {
      topicsBySpec.set(t.specialty, (topicsBySpec.get(t.specialty) || 0) + 1);
    }

    const mySpecObj = allSpecs.find((s) => s.id === HB.state.mySpecialty);
    const rotSpecObj = allSpecs.find((s) => s.id === HB.state.currentRotation);
    const isAutoSynced = Boolean(planStatus.active && !isOverridden && rotSpecObj?.id === planStatus.active.specialtyId);
    const activePlanShort = planStatus.active ? (allSpecs.find((s) => s.id === planStatus.active.specialtyId)?.shortName || '') : '';
    const chevSvg = '<svg class="pref-pill-chev" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 6.5 8 10l3.5-3.5"/></svg>';
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="pref-strip" id="prefStrip">
        <div class="pref-item">
          <button class="pref-pill ${mySpecObj ? '' : 'is-empty'}" id="btnMySpec" type="button" aria-haspopup="listbox" aria-expanded="false">
            <span class="pref-pill-lbl">本专业</span>
            <span class="pref-pill-val">${HB.escapeHtml(mySpecObj ? mySpecObj.shortName : '通用')}</span>
            ${chevSvg}
          </button>
          <div class="pref-menu" id="menuMySpec" role="listbox" hidden>
            <button class="pref-opt ${!HB.state.mySpecialty ? 'is-selected' : ''}" data-my-opt="" type="button" role="option" aria-selected="${!HB.state.mySpecialty}">通用</button>
            ${allSpecs.map((s) => {
              const sel = s.id === HB.state.mySpecialty;
              return `<button class="pref-opt ${sel ? 'is-selected' : ''}" data-my-opt="${s.id}" type="button" role="option" aria-selected="${sel}">${HB.escapeHtml(s.shortName)}</button>`;
            }).join('')}
          </div>
        </div>
        <div class="pref-item">
          <button class="pref-pill ${rotSpecObj ? '' : 'is-empty'}" id="btnCurRot" type="button" aria-haspopup="listbox" aria-expanded="false">
            <span class="pref-pill-lbl">轮转</span>
            ${isAutoSynced ? '<span class="pref-auto-dot" title="按轮转计划自动同步"></span>' : ''}
            <span class="pref-pill-val">${HB.escapeHtml(rotSpecObj ? rotSpecObj.shortName : '未设定')}</span>
            ${chevSvg}
          </button>
          <div class="pref-menu" id="menuCurRot" role="listbox" hidden>
            ${isOverridden && activePlanShort ? `<button class="pref-opt is-restore" data-rot-restore="1" type="button">按计划恢复 · ${HB.escapeHtml(activePlanShort)}</button>` : ''}
            <button class="pref-opt ${!HB.state.currentRotation ? 'is-selected' : ''}" data-rot-opt="" type="button" role="option" aria-selected="${!HB.state.currentRotation}">未设定</button>
            ${allSpecs.map((s) => {
              const sel = s.id === HB.state.currentRotation;
              return `<button class="pref-opt ${sel ? 'is-selected' : ''}" data-rot-opt="${s.id}" type="button" role="option" aria-selected="${sel}">${HB.escapeHtml(s.shortName)}</button>`;
            }).join('')}
            <button class="pref-opt is-action" data-rot-open-plan="1" type="button">设置轮转计划…</button>
          </div>
        </div>
        <button class="pref-plan-btn ${planStatus.items.length ? 'has-plan' : ''}" id="btnRotPlan" type="button" title="设置轮转计划">
          ${HB.ico('calendar', 13)}
          <span>计划</span>
          ${planStatus.active ? '<span class="pref-auto-dot"></span>' : ''}
        </button>
      </div>

      <button class="ios-search-btn" id="deptSearchBtn" type="button">
        ${HB.ico('search', 17)}
        <span>搜索科室、病种与跨科联动</span>
      </button>

      ${last ? `
        <div class="ios-group">
          <div class="ios-row" id="btnResumeLast">
            <span class="row-icon tone-teal">${HB.ico('book', 17)}</span>
            <div class="row-body">
              <div class="row-title">继续阅读</div>
              <div class="row-sub">${HB.escapeHtml(last.title)}</div>
            </div>
            <span class="row-chev">${HB.ico('chevron', 16)}</span>
          </div>
        </div>
      ` : ''}

      <div class="sec-label">临床科室</div>
      <div class="ios-group">
        ${sortedSpecs.map((s) => {
          const isRot = s.id === HB.state.currentRotation;
          const isMy = s.id === HB.state.mySpecialty;
          const cnt = topicsBySpec.get(s.id) || 0;
          const vis = specVisual(s.id);
          return `
            <div class="ios-row" data-open-dept="${s.id}">
              <span class="row-icon ${vis.tone}">${HB.ico(vis.ico, 17)}</span>
              <div class="row-body">
                <div class="row-title">
                  <span>${HB.escapeHtml(s.name)}</span>
                  ${isRot ? '<span class="pill pill-danger">当前轮转</span>' : isMy ? '<span class="pill pill-done">本专业</span>' : ''}
                </div>
                <div class="row-sub">${HB.escapeHtml(s.summary)}</div>
              </div>
              <span class="row-right">
                <span>${cnt} 篇</span>
                <span class="row-chev">${HB.ico('chevron', 16)}</span>
              </span>
            </div>
          `;
        }).join('')}
      </div>
    `;

    const prefStrip = document.getElementById('prefStrip');
    const btnMy = document.getElementById('btnMySpec');
    const menuMy = document.getElementById('menuMySpec');
    const btnRot = document.getElementById('btnCurRot');
    const menuRot = document.getElementById('menuCurRot');

    const closeAllMenus = () => {
      if (menuMy) menuMy.hidden = true;
      if (menuRot) menuRot.hidden = true;
      if (btnMy) { btnMy.classList.remove('is-open'); btnMy.setAttribute('aria-expanded', 'false'); }
      if (btnRot) { btnRot.classList.remove('is-open'); btnRot.setAttribute('aria-expanded', 'false'); }
    };

    const toggleMenu = (btn, menu) => {
      const willOpen = menu.hidden;
      closeAllMenus();
      if (willOpen) {
        menu.hidden = false;
        btn.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        const selEl = menu.querySelector('.pref-opt.is-selected');
        if (selEl) selEl.scrollIntoView({ block: 'nearest' });
      }
    };

    btnMy.onclick = (e) => { e.stopPropagation(); toggleMenu(btnMy, menuMy); };
    btnRot.onclick = (e) => { e.stopPropagation(); toggleMenu(btnRot, menuRot); };
    document.getElementById('btnRotPlan').onclick = () => { closeAllMenus(); HB.openRotationPlanModal(); };

    menuMy.querySelectorAll('[data-my-opt]').forEach((opt) => {
      opt.onclick = (e) => {
        e.stopPropagation();
        HB.state.mySpecialty = opt.dataset.myOpt;
        HB.saveState();
        HB.haptic('light');
        closeAllMenus();
        HB.views.renderDepartments();
      };
    });

    menuRot.querySelectorAll('[data-rot-opt]').forEach((opt) => {
      opt.onclick = (e) => {
        e.stopPropagation();
        const val = opt.dataset.rotOpt;
        HB.state.currentRotation = val;
        if (planStatus.active) {
          if (val === planStatus.active.specialtyId) {
            HB.state.rotationPlanOverride = null;
          } else {
            HB.state.rotationPlanOverride = { planId: planStatus.active.id, date: planStatus.today };
          }
        }
        HB.saveState();
        HB.haptic('light');
        closeAllMenus();
        HB.views.renderDepartments();
      };
    });

    const restoreBtn = menuRot.querySelector('[data-rot-restore]');
    if (restoreBtn) {
      restoreBtn.onclick = (e) => {
        e.stopPropagation();
        HB.state.rotationPlanOverride = null;
        HB.syncRotationFromPlan({ force: true });
        HB.saveState();
        HB.haptic('light');
        HB.showToast('已恢复按轮转计划同步');
        closeAllMenus();
        HB.views.renderDepartments();
      };
    }

    const openPlanOpt = menuRot.querySelector('[data-rot-open-plan]');
    if (openPlanOpt) {
      openPlanOpt.onclick = (e) => {
        e.stopPropagation();
        closeAllMenus();
        HB.openRotationPlanModal();
      };
    }

    const onDocClick = (e) => {
      if (!prefStrip || !document.body.contains(prefStrip)) {
        if (HB._prefMenuCleanup) { HB._prefMenuCleanup(); HB._prefMenuCleanup = null; }
        return;
      }
      if (!prefStrip.contains(e.target)) closeAllMenus();
    };
    const onDocKey = (e) => {
      if (e.key === 'Escape') closeAllMenus();
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onDocKey);
    HB._prefMenuCleanup = () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onDocKey);
    };

    document.getElementById('deptSearchBtn').onclick = () => HB.navigate('#/search');
    const resBtn = document.getElementById('btnResumeLast');
    if (resBtn) resBtn.onclick = () => HB.navigate(`#/topic/${encodeURIComponent(last.topicId)}`);
    main.querySelectorAll('[data-open-dept]').forEach((el) => {
      el.onclick = () => HB.navigate(`#/dept/${el.dataset.openDept}`);
    });
  };

  HB.views.renderDeptDashboard = async function renderDeptDashboard(specId) {
    const spec = getSpecObj(specId);
    if (!spec) { HB.navigate('#/departments'); return; }
    HB.setTopNav({ title: spec.shortName, showBack: true });

    const subTab = HB.state.deptSubTab || 'diseases';
    const topics = (HB.deptTopicsIndex?.topics || []).filter((t) => t.specialty === specId);
    const links = HB.sortCrossLinksForUser((HB.crossLinksDoc?.links || []).filter((l) => l.specialties.includes(specId)));
    const scripts = (HB.emergencyIndex?.scripts || []).filter((s) => (s.relatedSpecialties || []).includes(specId));
    const overviewTopicId = `dept-${specId}-overview`;
    let overviewTopic = null;
    try { overviewTopic = await HB.loadTopic(overviewTopicId); } catch { overviewTopic = null; }

    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="topic-head dept-head">
        <span class="topic-kicker">临床专科</span>
        <h1 class="topic-title">${HB.escapeHtml(spec.name)}</h1>
        <div class="dept-head-sub">${HB.escapeHtml(spec.summary)}</div>
        <div class="chip-row" style="margin:0">
          ${(spec.defaultCalcs || []).map((cid) => `<button class="source-pill" data-open-calc="${cid}" type="button">${HB.ico('calc', 13)} ${HB.escapeHtml(calcShortName(cid))}</button>`).join('')}
        </div>
      </div>

      <div class="segmented">
        <button class="seg-btn ${subTab === 'diseases' ? 'active' : ''}" data-dsub="diseases" type="button">病种</button>
        <button class="seg-btn ${subTab === 'survival' ? 'active' : ''}" data-dsub="survival" type="button">入科</button>
        <button class="seg-btn ${subTab === 'night' ? 'active' : ''}" data-dsub="night" type="button">夜班</button>
        <button class="seg-btn ${subTab === 'links' ? 'active' : ''}" data-dsub="links" type="button">联动</button>
      </div>

      <div id="deptSubBody"></div>
    `;

    main.querySelectorAll('[data-open-calc]').forEach((b) => { b.onclick = () => HB.openQuickCalcModal(b.dataset.openCalc); });
    main.querySelectorAll('[data-src]').forEach((b) => { b.onclick = () => HB.openEvidenceModal(b.dataset.src, 1, spec.name); });
    main.querySelectorAll('[data-dsub]').forEach((b) => {
      b.onclick = () => { HB.state.deptSubTab = b.dataset.dsub; HB.views.renderDeptDashboard(specId); };
    });

    const bodyEl = document.getElementById('deptSubBody');
    if (subTab === 'diseases') {
      const chapters = HB.textbookToc?.departments?.[specId] || [];
      const selChap = chapters.some((c) => c.chapter === HB.state.deptChapFilter) ? HB.state.deptChapFilter : '';
      const icdAll = HB.getMergedIcd10Items();
      const visibleChapters = selChap ? chapters.filter((c) => c.chapter === selChap) : chapters;

      bodyEl.innerHTML = `
        <div class="subtab-bar">
          <button class="subtab-btn ${!selChap ? 'active' : ''}" data-dchap="" type="button">全部章节</button>
          ${chapters.map((c) => `<button class="subtab-btn ${selChap === c.chapter ? 'active' : ''}" data-dchap="${HB.escapeHtml(c.chapter)}" type="button">${HB.escapeHtml(c.chapter)}</button>`).join('')}
        </div>

        ${visibleChapters.map((ch, idx) => `
          <div class="sec-label">第 ${chapters.indexOf(ch) + 1} 章 · ${HB.escapeHtml(ch.chapter)}</div>
          <div class="ios-group">
            ${(ch.diseases || []).map((dis, dIdx) => {
              const targetId = dis.topicId || (dis.scriptId ? `script-${dis.scriptId}` : '');
              const firstCode = (dis.icdCodes || [])[0] || '';
              const extraCnt = (dis.icdCodes || []).length > 1 ? ` 等${dis.icdCodes.length}` : '';
              return `
                <div class="ios-row" data-toc-idx="${chapters.indexOf(ch)}:${dIdx}">
                  <span class="row-icon ${dis.scriptId ? 'tone-red' : ''}">${HB.ico(dis.scriptId ? 'bolt' : 'book', 16)}</span>
                  <div class="row-body">
                    <div class="row-title">
                      <span>${HB.escapeHtml(dis.name)}</span>
                      ${dis.topicId === 'endo-dm-dka' || dis.topicId === 'endo-hyperthyroidism' ? '<span class="pill pill-done">精编</span>' : !dis.topicId && dis.scriptId ? '<span class="pill pill-danger">急救</span>' : !dis.topicId ? '<span class="pill pill-meta">ICD</span>' : ''}
                    </div>
                    <div class="row-sub">${firstCode ? `<span class="icd-inline">${HB.escapeHtml(firstCode)}${extraCnt}</span> · ` : ''}${HB.escapeHtml(dis.brief || '')}</div>
                  </div>
                  <span class="row-right">
                    <span class="row-chev">${HB.ico('chevron', 16)}</span>
                  </span>
                </div>
              `;
            }).join('')}
          </div>
        `).join('') || '<div class="empty-state">暂无章节目录</div>'}
      `;

      bodyEl.querySelectorAll('[data-dchap]').forEach((b) => {
        b.onclick = () => { HB.state.deptChapFilter = b.dataset.dchap; HB.views.renderDeptDashboard(specId); };
      });
      bodyEl.querySelectorAll('[data-toc-idx]').forEach((el) => {
        el.onclick = () => {
          const [ci, di] = el.dataset.tocIdx.split(':').map(Number);
          const dis = chapters[ci]?.diseases?.[di];
          if (!dis) return;
          if (dis.topicId) {
            HB.navigate(`#/topic/${encodeURIComponent(dis.topicId)}`);
            return;
          }
          if (dis.scriptId) {
            HB.navigate(`#/topic/${encodeURIComponent('script-' + dis.scriptId)}`);
            return;
          }
          const matchedIcds = (dis.icdCodes || []).map((c) => icdAll.find((x) => x.code === c) || { code: c, name: dis.name });
          HB.modal.open(dis.name, `
            <div style="font-size:calc(13.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:10px">${HB.escapeHtml(dis.brief || spec.name)}</div>
            <div class="sec-label" style="margin-top:4px">对应医保 ICD-10 诊断编码</div>
            <div class="ios-group">
              ${matchedIcds.map((ic) => `
                <div class="ios-row" data-copy-icd="${HB.escapeHtml(ic.code)} ${HB.escapeHtml(ic.name)}">
                  <span class="icd-inline">${HB.escapeHtml(ic.code)}</span>
                  <div class="row-body"><div class="row-title">${HB.escapeHtml(ic.name)}</div></div>
                  <span class="row-right">复制</span>
                </div>
              `).join('')}
            </div>
            <div style="display:flex;flex-direction:column;gap:8px">
              <button class="primary-btn" id="tocGoDrugs" type="button">查看本科常用药物</button>
              <button class="primary-btn secondary" id="tocGoLabs" type="button">查看相关检验指标</button>
            </div>
          `, (bd) => {
            bd.querySelectorAll('[data-copy-icd]').forEach((r) => {
              r.onclick = () => HB.copyText(r.dataset.copyIcd, '已复制诊断编码');
            });
            document.getElementById('tocGoDrugs').onclick = () => {
              HB.modal.close();
              const ch = (spec.defaultDrugChapters || [])[0] || '';
              HB.navigate(ch ? `#/drugs?chap=${encodeURIComponent(ch)}` : '#/drugs');
            };
            document.getElementById('tocGoLabs').onclick = () => {
              HB.modal.close();
              HB.navigate(`#/lab-dict?q=${encodeURIComponent(dis.name.slice(0, 2))}`);
            };
          });
        };
      });
    } else if (subTab === 'survival') {
      bodyEl.innerHTML = overviewTopic
        ? `<div class="reader-stack rotation-handbook">${renderTopicBlocksHtml(overviewTopic.blocks || [], overviewTopic, { collapsible: true, defaultAllExpanded: true })}</div>`
        : '<div class="card empty-state">暂无入科指南</div>';
      bodyEl.querySelectorAll('.reader-sec-head.is-collapsible').forEach((btn) => {
        btn.onclick = () => {
          const card = btn.closest('.reader-sec-card');
          const secBody = card?.querySelector('.reader-sec-body');
          if (!card || !secBody) return;
          const willCollapse = !card.classList.contains('is-collapsed');
          card.classList.toggle('is-collapsed', willCollapse);
          secBody.hidden = willCollapse;
          HB.haptic('light');
        };
      });
    } else if (subTab === 'night') {
      bodyEl.innerHTML = scripts.length ? `
        <div class="ios-group">
          ${scripts.map((s) => `
            <div class="ios-row" data-jump-topic="${HB.escapeHtml(s.topicId)}">
              <span class="row-icon tone-red">${HB.ico('bolt', 16)}</span>
              <div class="row-body">
                <div class="row-title">${HB.escapeHtml(s.title)}</div>
                <div class="row-sub">${HB.escapeHtml(s.summary || '')}</div>
              </div>
              <span class="row-chev">${HB.ico('chevron', 16)}</span>
            </div>
          `).join('')}
        </div>
      ` : '<div class="empty-state">本科室暂未关联夜班抢救流程</div>';
    } else {
      bodyEl.innerHTML = links.map((lk) => {
        const isMine = HB.state.mySpecialty && lk.specialties.includes(HB.state.mySpecialty);
        return `
          <div class="card ${isMine ? 'card-accent-blue' : ''}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px">
              <span style="font-weight:600;font-size:calc(15px * var(--hb-font-scale,1))">${HB.escapeHtml(lk.title)}</span>
              ${isMine ? '<span class="pill pill-done">本专业相关</span>' : ''}
            </div>
            <div class="chip-row" style="margin:0 0 6px">
              ${lk.specialties.map((id) => {
                const sp = getSpecObj(id);
                return `<span class="pill pill-id">${sp ? sp.shortName : id}</span>`;
              }).join('')}
            </div>
            <div style="font-size:calc(13.5px * var(--hb-font-scale,1));margin-bottom:6px">${HB.escapeHtml(lk.summary)}</div>
            <ul style="margin:0;padding-left:18px;font-size:calc(13px * var(--hb-font-scale,1));color:var(--hb-muted)">
              ${(lk.keyActions || []).map((a) => `<li>${HB.escapeHtml(a)}</li>`).join('')}
            </ul>
            <div class="chip-row" style="margin:8px 0 0">
              ${(lk.sources || []).map((sid) => `<button class="source-pill" data-src="${HB.escapeHtml(sid)}" type="button">${HB.escapeHtml(HB.formatSourcePill(sid))}</button>`).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    bodyEl.querySelectorAll('[data-jump-topic]').forEach((el) => {
      el.onclick = () => HB.navigate(`#/topic/${encodeURIComponent(el.dataset.jumpTopic)}`);
    });
    bodyEl.querySelectorAll('[data-src]').forEach((b) => {
      b.onclick = () => HB.openEvidenceModal(b.dataset.src, 1, spec.name);
    });
  };

  /* ==========================================================================
     通用原子词条阅读器 (#/topic/:id)
     ========================================================================== */
  function renderTableCardView(b, tIdx) {
    const orient = b.orient || (b.headers.length >= 4 && /^(维度|项目|指标|特征|对比|场景)/.test(String(b.headers[0]).replace(/<[^>]+>/g, '')) ? 'col' : 'row');
    const items = orient === 'col' ? b.headers.slice(1) : b.rows;
    const activeIdx = 0;

    function buildCardHtml(idx) {
      if (orient === 'col') {
        const colIdx = idx + 1;
        return b.rows.map((r) => `
          <div class="card-kv-item">
            <div class="card-kv-label">${decorateInlineHtml(r[0])}</div>
            <div class="card-kv-val">${decorateInlineHtml(r[colIdx] || '—')}</div>
          </div>
        `).join('');
      }
      const row = b.rows[idx] || [];
      return row.slice(1).map((cell, ci) => `
        <div class="card-kv-item">
          <div class="card-kv-label">${decorateInlineHtml(b.headers[ci + 1] || '')}</div>
          <div class="card-kv-val">${decorateInlineHtml(cell || '—')}</div>
        </div>
      `).join('');
    }

    const pills = items.map((it, i) => {
      const lbl = orient === 'col' ? it : (it[0] || `项${i + 1}`);
      return `<button class="chip ${i === activeIdx ? 'active' : ''}" data-tcard-tab="${tIdx}:${i}" type="button">${lbl.replace(/<[^>]+>/g, '')}</button>`;
    }).join('');

    const fullTable = `
      <div class="table-scroll"><table>
        <thead><tr>${b.headers.map((h) => `<th>${decorateInlineHtml(h)}</th>`).join('')}</tr></thead>
        <tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${decorateInlineHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>
    `;

    return `
      <div class="table-box" data-table-idx="${tIdx}" data-orient="${orient}">
        <div class="table-bar">
          <span>单卡对比 · 共 ${items.length} 项</span>
          <button class="table-switch-btn" data-toggle-table="${tIdx}" type="button">横滑全表</button>
        </div>
        <div class="card-table-wrap" data-tview-card="${tIdx}">
          <div class="chip-scroll">${pills}</div>
          <div class="card-kv-list" data-tcard-body="${tIdx}">${buildCardHtml(0)}</div>
        </div>
        <div data-tview-full="${tIdx}" hidden>${fullTable}</div>
      </div>
    `;
  }

  const fcGraphRegistry = new Map();
  let fcSeq = 0;

  function cjkUnitLen(str) {
    let u = 0;
    for (const ch of String(str || '')) {
      if (/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch)) u += 1;
      else if (/[A-Z0-9≥≤↑↓＋－]/.test(ch)) u += 0.64;
      else u += 0.52;
    }
    return u;
  }

  function wrapCjkText(text, maxUnits, maxLines = 3) {
    const clean = String(text || '').trim().replace(/\s+/g, ' ');
    if (!clean) return [];
    const lines = [];
    let cur = '';
    let curU = 0;
    for (const ch of clean) {
      const u = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1 : (/[A-Z0-9≥≤↑↓＋－]/.test(ch) ? 0.64 : 0.52);
      if (cur && curU + u > maxUnits) {
        lines.push(cur.trim());
        if (lines.length >= maxLines) {
          const last = lines[maxLines - 1];
          lines[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1)}…` : `${last}…`;
          return lines;
        }
        cur = ch === ' ' ? '' : ch;
        curU = ch === ' ' ? 0 : u;
      } else {
        cur += ch;
        curU += u;
      }
    }
    if (cur.trim() && lines.length < maxLines) lines.push(cur.trim());
    return lines;
  }

  function splitNodeCopy(raw) {
    const fullLines = String(raw || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const fullText = fullLines.join(' ');
    let title = fullLines[0] || '';
    let detailLines = fullLines.slice(1);
    const colonM = title.match(/^([^：:]{2,18})[：:]\s*(.+)$/);
    if (colonM && cjkUnitLen(colonM[1]) <= 12.5 && cjkUnitLen(colonM[2]) >= 5) {
      title = colonM[1].trim();
      detailLines = [colonM[2].trim(), ...detailLines];
    }
    const shortSub = detailLines[0] || '';
    return { fullLines, fullText, title, detailLines, shortSub };
  }

  function inferNodeTone(fullText, shape, isRoot) {
    if (/禁用|急诊|危象|急救|休克|暴升|立刻|脓肿|恶变|爆增|高危/.test(fullText)) return 'danger';
    if (shape === 'decision') return 'decision';
    if (/首选|一线|确诊|根治|生理对照|良性|基石|四支柱/.test(fullText)) return 'teal';
    return isRoot ? 'primary' : 'primary';
  }

  function parseFlowchartGraph(code) {
    const rawLines = String(code || '').replace(/\r\n/g, '\n').split('\n');
    const nodes = [];
    const nodeMap = new Map();
    const edges = [];

    const upsertNode = (id, rawLabel, shape) => {
      let node = nodeMap.get(id);
      if (!node) {
        node = { id, rawLabel: rawLabel || id, shape: shape || 'rect', inEdges: [], outEdges: [] };
        nodeMap.set(id, node);
        nodes.push(node);
      } else {
        if (rawLabel && (node.rawLabel === id || rawLabel.length > node.rawLabel.length)) node.rawLabel = rawLabel;
        if (shape && shape !== 'rect') node.shape = shape;
      }
      return node;
    };

    const readNodeAt = (str, startIdx) => {
      let i = startIdx;
      while (i < str.length && /\s/.test(str[i])) i++;
      const idM = str.slice(i).match(/^([A-Za-z0-9_]+)/);
      if (!idM) return null;
      const id = idM[1];
      i += id.length;
      while (i < str.length && str[i] === ' ') i++;
      let rawLabel = '';
      let shape = 'rect';
      const openCh = str[i];
      if (openCh === '[' || openCh === '{' || openCh === '(') {
        const closeCh = openCh === '[' ? ']' : openCh === '{' ? '}' : ')';
        if (openCh === '{') shape = 'decision';
        i++;
        let quote = '';
        let buf = '';
        let depth = 1;
        while (i < str.length && depth > 0) {
          const c = str[i];
          if (quote) {
            if (c === quote) quote = '';
            else buf += c;
          } else if (c === '"' || c === "'") {
            quote = c;
          } else if (c === openCh) {
            depth++;
            buf += c;
          } else if (c === closeCh) {
            depth--;
            if (depth > 0) buf += c;
          } else {
            buf += c;
          }
          i++;
        }
        rawLabel = buf.trim();
      }
      return { id, rawLabel, shape, nextIdx: i };
    };

    const readArrowAt = (str, startIdx) => {
      const rest = str.slice(startIdx);
      let m = rest.match(/^\s*--\s*"([^"]*)"\s*-->\s*/);
      if (m) return { label: m[1].trim(), dashed: false, len: m[0].length };
      m = rest.match(/^\s*-\.\s*"([^"]*)"\s*\.->\s*/);
      if (m) return { label: m[1].trim(), dashed: true, len: m[0].length };
      m = rest.match(/^\s*==\s*"([^"]*)"\s*==>\s*/);
      if (m) return { label: m[1].trim(), dashed: false, len: m[0].length };
      m = rest.match(/^\s*-->\s*\|([^|]*)\|\s*/);
      if (m) return { label: m[1].trim(), dashed: false, len: m[0].length };
      m = rest.match(/^\s*-\.->\s*\|([^|]*)\|\s*/);
      if (m) return { label: m[1].trim(), dashed: true, len: m[0].length };
      m = rest.match(/^\s*==>\s*\|([^|]*)\|\s*/);
      if (m) return { label: m[1].trim(), dashed: false, len: m[0].length };
      m = rest.match(/^\s*-\.->\s*/);
      if (m) return { label: '', dashed: true, len: m[0].length };
      m = rest.match(/^\s*(?:-->|==>|---)\s*/);
      if (m) return { label: '', dashed: false, len: m[0].length };
      return null;
    };

    for (const rawLine of rawLines) {
      const line = rawLine.trim();
      if (!line || /^(?:flowchart|graph)\b/i.test(line) || line.startsWith('%%') || /^(?:style|classDef|subgraph|end|direction)\b/i.test(line)) continue;
      let cursor = 0;
      const first = readNodeAt(line, cursor);
      if (!first) continue;
      let prevNode = upsertNode(first.id, first.rawLabel, first.shape);
      cursor = first.nextIdx;
      while (cursor < line.length) {
        const arrow = readArrowAt(line, cursor);
        if (!arrow) break;
        cursor += arrow.len;
        const nextTok = readNodeAt(line, cursor);
        if (!nextTok) break;
        const nextNode = upsertNode(nextTok.id, nextTok.rawLabel, nextTok.shape);
        const edge = { from: prevNode.id, to: nextNode.id, label: arrow.label, dashed: arrow.dashed };
        edges.push(edge);
        prevNode.outEdges.push(edge);
        nextNode.inEdges.push(edge);
        prevNode = nextNode;
        cursor = nextTok.nextIdx;
      }
    }

    nodes.forEach((n, idx) => {
      const copy = splitNodeCopy(n.rawLabel);
      n.fullLines = copy.fullLines;
      n.fullText = copy.fullText;
      n.title = copy.title || n.id;
      n.detailLines = copy.detailLines;
      n.shortSub = copy.shortSub;
      n.hasDetail = copy.detailLines.length > 0 || copy.fullText.length > 16;
      n.tone = inferNodeTone(copy.fullText, n.shape, idx === 0 || n.inEdges.length === 0);
    });

    return { nodes, nodeMap, edges };
  }

  function layoutAndRenderFlowchartSvg(graph, opts = {}) {
    const mode = opts.mode || 'portrait';
    const isLand = mode === 'landscape';
    const TARGET_W = isLand ? 760 : 420;
    const PAD_X = isLand ? 14 : 6;
    const PAD_Y = isLand ? 14 : 10;

    if (!graph.nodes.length) return '';

    const rankOf = new Map();
    const roots = graph.nodes.filter((n) => n.inEdges.length === 0);
    const queue = (roots.length ? roots : [graph.nodes[0]]).map((n) => ({ id: n.id, r: 0 }));
    for (const q of queue) {
      if ((rankOf.get(q.id) ?? -1) < q.r) rankOf.set(q.id, q.r);
    }
    const maxVisits = graph.nodes.length * (graph.edges.length + 2);
    let steps = 0;
    while (queue.length && steps++ < maxVisits) {
      const cur = queue.shift();
      const node = graph.nodeMap.get(cur.id);
      const curR = rankOf.get(cur.id) ?? 0;
      for (const e of node?.outEdges || []) {
        const nextR = curR + 1;
        if ((rankOf.get(e.to) ?? -1) < nextR && nextR <= graph.nodes.length + 2) {
          rankOf.set(e.to, nextR);
          queue.push({ id: e.to, r: nextR });
        }
      }
    }
    for (const n of graph.nodes) {
      if (!rankOf.has(n.id)) rankOf.set(n.id, 0);
    }

    const ranks = [];
    graph.nodes.forEach((n, orderIdx) => {
      n._order = orderIdx;
      const r = rankOf.get(n.id) || 0;
      if (!ranks[r]) ranks[r] = [];
      ranks[r].push(n);
    });
    const cleanRanks = ranks.filter((r) => Array.isArray(r) && r.length > 0);

    const pos = new Map();
    let maxRowW = TARGET_W;
    cleanRanks.forEach((row) => {
      const gap = isLand ? 20 : (row.length >= 3 ? 8 : 16);
      const nodeW = isLand
        ? (row.length === 1 ? 350 : row.length === 2 ? 306 : row.length === 3 ? 228 : 176)
        : (row.length === 1 ? 276 : row.length === 2 ? 192 : row.length === 3 ? 132 : 120);
      const rowW = row.length * nodeW + (row.length - 1) * gap;
      if (rowW + PAD_X * 2 > maxRowW) maxRowW = rowW + PAD_X * 2;
    });

    const canvasW = Math.max(TARGET_W, maxRowW);
    const rankLayouts = cleanRanks.map((row, rIdx) => {
      if (rIdx > 0) {
        row.sort((a, b) => {
          const avgX = (node) => {
            const xs = node.inEdges.map((e) => pos.get(e.from)?.cx).filter(Number.isFinite);
            return xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : Number.MAX_SAFE_INTEGER;
          };
          const d = avgX(a) - avgX(b);
          return Math.abs(d) > 0.5 ? d : a._order - b._order;
        });
      }
      const nCount = row.length;
      const gap = isLand ? 20 : (nCount >= 3 ? 8 : 16);
      const nodeW = isLand
        ? (nCount === 1 ? 350 : nCount === 2 ? 306 : nCount === 3 ? 228 : 176)
        : (nCount === 1 ? 276 : nCount === 2 ? 192 : nCount === 3 ? 132 : 120);
      const rowW = nCount * nodeW + (nCount - 1) * gap;
      const startX = (canvasW - rowW) / 2;

      const titleFs = isLand ? 12.8 : (nCount === 1 ? 12.5 : nCount === 2 ? 11.8 : 11);
      const subFs = isLand ? 11 : (nCount === 1 ? 10.5 : nCount === 2 ? 10 : 9.4);
      const maxTitleUnits = isLand
        ? Math.floor((nodeW - 24) / titleFs)
        : (nCount === 1 ? 18.5 : nCount === 2 ? 13.5 : 9.5);
      const maxTitleLines = isLand ? 2 : (nCount >= 3 ? 3 : 2);
      const maxSubUnits = isLand
        ? Math.floor((nodeW - 24) / subFs)
        : (nCount === 1 ? 21 : nCount === 2 ? 15 : 10.8);
      const maxSubLines = isLand ? 2 : 1;

      const items = row.map((node, i) => {
        const titleLines = wrapCjkText(node.title, maxTitleUnits, maxTitleLines);
        const subLines = node.shortSub ? wrapCjkText(node.shortSub, maxSubUnits, maxSubLines) : [];
        const titleLH = titleFs * 1.36;
        const subLH = subFs * 1.32;
        const isDec = node.shape === 'decision';
        const innerH = titleLines.length * titleLH + (subLines.length ? subLines.length * subLH + 4 : 0);
        const h = Math.max(isLand ? 54 : 46, Math.round(innerH + (isDec ? 20 : 16)));
        const x = Math.round(startX + i * (nodeW + gap));
        return { node, x, w: nodeW, h, cx: Math.round(x + nodeW / 2), titleLines, subLines, titleFs, subFs, titleLH, subLH, isDec };
      });
      const maxH = Math.max(...items.map((it) => it.h));
      items.forEach((it) => { it.h = maxH; pos.set(it.node.id, it); });
      return items;
    });

    const edgePillMap = new Map();
    let curY = PAD_Y;
    rankLayouts.forEach((items, rIdx) => {
      if (rIdx > 0) {
        let maxLabelLines = 0;
        items.forEach((it) => {
          const labeledIn = it.node.inEdges.filter((e) => e.label);
          if (labeledIn.length) {
            const combined = labeledIn.map((e) => e.label).join(' / ');
            const pillUnits = Math.max(7.5, (it.w - 10) / 10);
            const lines = wrapCjkText(combined, pillUnits, 2);
            edgePillMap.set(it.node.id, lines);
            maxLabelLines = Math.max(maxLabelLines, lines.length);
          }
        });
        const gapY = maxLabelLines >= 2 ? 64 : maxLabelLines === 1 ? 48 : 30;
        curY += gapY;
      }
      items.forEach((it) => { it.y = curY; });
      curY += (items[0]?.h || 50);
    });
    const canvasH = Math.round(curY + PAD_Y);

    const uid = `fc${++fcSeq}`;
    const toneStyles = {
      primary: { fill: 'var(--hb-blue-soft)', stroke: 'var(--hb-blue)' },
      teal: { fill: 'var(--hb-tip-bg)', stroke: 'var(--hb-teal)' },
      decision: { fill: 'var(--hb-warn-bg)', stroke: 'var(--hb-amber)' },
      danger: { fill: 'var(--hb-danger-bg)', stroke: 'var(--hb-red)' },
    };

    const edgePathsHtml = graph.edges.map((e) => {
      const s = pos.get(e.from);
      const d = pos.get(e.to);
      if (!s || !d) return '';
      const sx = s.cx;
      const sy = s.y + s.h;
      const tx = d.cx;
      const ty = d.y - 3;
      const midY = Math.round((sy + ty) / 2);
      const stroke = e.dashed ? 'var(--hb-amber)' : 'var(--hb-blue)';
      const dash = e.dashed ? ' stroke-dasharray="4 3"' : '';
      const marker = e.dashed ? `url(#${uid}-dash)` : `url(#${uid}-arr)`;
      return `<path d="M ${sx} ${sy} C ${sx} ${midY}, ${tx} ${midY}, ${tx} ${ty}" fill="none" stroke="${stroke}" stroke-width="1.6"${dash} marker-end="${marker}" opacity="0.88"/>`;
    }).join('');

    const pillsHtml = [];
    edgePillMap.forEach((lines, nodeId) => {
      const d = pos.get(nodeId);
      if (!d || !lines.length) return;
      const pillFs = isLand ? 10 : 9.4;
      const lineH = pillFs * 1.28;
      const textMaxU = Math.max(...lines.map((l) => cjkUnitLen(l)), 2);
      const pillW = Math.min(d.w + 8, Math.round(textMaxU * pillFs + 12));
      const pillH = Math.round(lines.length * lineH + 6);
      const px = Math.round(d.cx - pillW / 2);
      const py = Math.round(d.y - pillH - 8);
      const firstTY = Math.round(py + (pillH - lines.length * lineH) / 2 + pillFs * 0.84);
      pillsHtml.push(`
        <g pointer-events="none">
          <rect x="${px}" y="${py}" width="${pillW}" height="${pillH}" rx="6" fill="var(--hb-surface)" stroke="var(--hb-blue-border)" stroke-width="0.9"/>
          ${lines.map((l, li) => `<text x="${d.cx}" y="${Math.round(firstTY + li * lineH)}" text-anchor="middle" font-size="${pillFs}" font-weight="600" fill="var(--hb-blue-deep)">${HB.escapeHtml(l)}</text>`).join('')}
        </g>
      `);
    });

    const nodesHtml = rankLayouts.flat().map((it) => {
      const { node, x, y, w, h, cx, titleLines, subLines, titleFs, subFs, titleLH, subLH, isDec } = it;
      const st = toneStyles[node.tone] || toneStyles.primary;
      const totalTextH = titleLines.length * titleLH + (subLines.length ? subLines.length * subLH + 3 : 0);
      const startTY = Math.round(y + (h - totalTextH) / 2 + (isDec ? 3 : 0) + titleFs * 0.82);
      const chamfer = isDec ? 11 : 0;
      const boxEl = isDec
        ? `<path class="fc-node-box" d="M ${x + chamfer} ${y} L ${x + w - chamfer} ${y} L ${x + w} ${y + h / 2} L ${x + w - chamfer} ${y + h} L ${x + chamfer} ${y + h} L ${x} ${y + h / 2} Z" fill="${st.fill}" stroke="${st.stroke}" stroke-width="1.5"/>
           <rect x="${cx - 15}" y="${y - 7}" width="30" height="13" rx="6.5" fill="var(--hb-amber)"/><text x="${cx}" y="${y + 2.5}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#fff">判断</text>`
        : `<rect class="fc-node-box" x="${x}" y="${y}" width="${w}" height="${h}" rx="11" fill="${st.fill}" stroke="${st.stroke}" stroke-width="1.35"/>`;

      const titleSvg = titleLines.map((l, li) =>
        `<text x="${cx}" y="${Math.round(startTY + li * titleLH)}" text-anchor="middle" font-size="${titleFs}" font-weight="700" fill="var(--hb-ink-strong)">${HB.escapeHtml(l)}</text>`
      ).join('');
      const subStartY = startTY + titleLines.length * titleLH + 2;
      const subSvg = subLines.map((l, li) =>
        `<text x="${cx}" y="${Math.round(subStartY + li * subLH)}" text-anchor="middle" font-size="${subFs}" font-weight="500" fill="var(--hb-muted)">${HB.escapeHtml(l)}</text>`
      ).join('');
      const cueX = x + w - (isDec ? 14 : 8);
      const cueY = y + h - 6;

      return `
        <g class="fc-node" data-fc-node="${HB.escapeHtml(node.id)}" role="button" tabindex="0">
          ${boxEl}
          ${titleSvg}
          ${subSvg}
          <text x="${cueX}" y="${cueY}" text-anchor="end" font-size="10" font-weight="700" fill="${st.stroke}" opacity="0.72">›</text>
        </g>
      `;
    }).join('');

    return `
      <svg class="fc-svg" viewBox="0 0 ${canvasW} ${canvasH}" width="${canvasW}" height="${canvasH}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <marker id="${uid}-arr" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--hb-blue)"/>
          </marker>
          <marker id="${uid}-dash" viewBox="0 0 10 10" refX="7.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
            <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="var(--hb-amber)"/>
          </marker>
        </defs>
        ${edgePathsHtml}
        ${pillsHtml.join('')}
        ${nodesHtml}
      </svg>
    `;
  }

  function matchNodeQuickLinks(node, topic) {
    const txt = String(node.fullText || '').toLowerCase();
    const matchedDrugs = (topic?.relatedDrugs || [])
      .map((id) => HB.drugMap.get(id))
      .filter((d) => {
        if (!d) return false;
        const base = drugChipName(d).toLowerCase();
        const toks = [d.name, base, d.enName, d.subclass]
          .flatMap((s) => String(s || '').toLowerCase().split(/[/\s（）()、,]+/))
          .filter((w) => w.length >= 2);
        return toks.some((tok) => txt.includes(tok));
      })
      .slice(0, 4);

    const matchedCalcs = (topic?.relatedCalcs || [])
      .filter((cid) => {
        const nm = calcShortName(cid).toLowerCase();
        return txt.includes(cid.toLowerCase()) || (nm.length >= 2 && txt.includes(nm));
      })
      .slice(0, 3);

    const matchedScripts = (topic?.relatedScripts || [])
      .map((sid) => (HB.emergencyIndex?.scripts || []).find((s) => s.id === sid))
      .filter((sc) => sc && (txt.includes('急救') || txt.includes('危象') || txt.includes('dka') || txt.includes('hhs') || txt.includes('低血糖')))
      .slice(0, 2);

    return { matchedDrugs, matchedCalcs, matchedScripts };
  }

  function openFlowchartNodeSheet(graph, nodeId, topic, onCloseOverlay) {
    const node = graph.nodeMap.get(nodeId);
    if (!node) return;
    HB.haptic('light');
    const toneLabels = { danger: '▲ 警示红线', decision: '◆ 关键判断分流', teal: '✓ 一线标准路径', primary: '● 临床决策节点' };
    const inTriggers = node.inEdges.map((e) => e.label).filter(Boolean);
    const { matchedDrugs, matchedCalcs, matchedScripts } = matchNodeQuickLinks(node, topic);

    HB.modal.open(node.title, `
      <span class="fc-sheet-badge tone-${node.tone}">${toneLabels[node.tone] || '临床节点'}</span>
      ${inTriggers.length ? `<div class="fc-sheet-trigger">进入条件：${decorateInlineHtml(HB.escapeHtml(inTriggers.join(' ／ ')))}</div>` : ''}
      <div class="fc-sheet-detail">
        ${node.fullLines.map((line) => `<p>${decorateInlineHtml(HB.escapeHtml(line))}</p>`).join('')}
      </div>
      ${(matchedDrugs.length || matchedCalcs.length || matchedScripts.length) ? `
        <div class="sec-label" style="margin-top:0">本节点直达临床工具</div>
        <div class="fc-sheet-links">
          ${matchedScripts.map((sc) => `<button class="source-pill" data-fc-script="${HB.escapeHtml(sc.id)}" type="button">${HB.ico('bolt', 12)} ${HB.escapeHtml(sc.title)}</button>`).join('')}
          ${matchedCalcs.map((cid) => `<button class="source-pill" data-fc-calc="${HB.escapeHtml(cid)}" type="button">${HB.ico('calc', 12)} ${HB.escapeHtml(calcShortName(cid))}</button>`).join('')}
          ${matchedDrugs.map((d) => `<button class="source-pill" data-fc-drug="${HB.escapeHtml(d.id)}" type="button">${HB.ico('pill', 12)} ${HB.escapeHtml(drugChipName(d))}</button>`).join('')}
        </div>
      ` : ''}
      ${node.outEdges.length ? `
        <div class="sec-label" style="margin-top:0">下一步分支走向（点击步进查看）</div>
        <div class="fc-sheet-edge-list">
          ${node.outEdges.map((e) => {
            const dst = graph.nodeMap.get(e.to);
            if (!dst) return '';
            return `<button class="fc-sheet-next-btn" data-fc-jump="${HB.escapeHtml(dst.id)}" type="button">
              <span>${e.label ? `<span class="fc-sheet-edge-lbl">${HB.escapeHtml(e.label)}</span>` : ''}${HB.escapeHtml(dst.title)}</span>
              <span>›</span>
            </button>`;
          }).join('')}
        </div>
      ` : ''}
    `, (mb) => {
      mb.querySelectorAll('[data-fc-jump]').forEach((btn) => {
        btn.onclick = () => openFlowchartNodeSheet(graph, btn.dataset.fcJump, topic, onCloseOverlay);
      });
      mb.querySelectorAll('[data-fc-drug]').forEach((btn) => {
        btn.onclick = () => { HB.modal.close(); HB.openQuickDrugModal(btn.dataset.fcDrug); };
      });
      mb.querySelectorAll('[data-fc-calc]').forEach((btn) => {
        btn.onclick = () => { HB.modal.close(); HB.openQuickCalcModal(btn.dataset.fcCalc); };
      });
      mb.querySelectorAll('[data-fc-script]').forEach((btn) => {
        btn.onclick = () => {
          HB.modal.close();
          if (typeof onCloseOverlay === 'function') onCloseOverlay();
          HB.navigate(`#/topic/${encodeURIComponent(btn.dataset.fcScript)}`);
        };
      });
    });
  }

  function openFlowchartFullscreen(graph, topic, startRotated) {
    document.querySelectorAll('.fc-fs-overlay').forEach((el) => el.remove());
    HB.haptic('light');
    let rotated = Boolean(startRotated);
    const ov = document.createElement('div');
    ov.className = 'fc-fs-overlay';
    ov.innerHTML = `
      <div class="fc-fs-shell ${rotated ? 'is-rotated' : ''}">
        <div class="fc-fs-bar">
          <div class="fc-fs-title">${HB.escapeHtml(topic?.title || '临床路径')} · 全览流程图</div>
          <div style="display:flex;gap:6px;flex-shrink:0">
            <button class="fc-act-btn primary" id="btnFcRotate" type="button">${HB.ico('rotate', 12)} <span>${rotated ? '切回竖屏' : '90°横屏'}</span></button>
            <button class="fc-act-btn" id="btnFcClose" type="button">关闭</button>
          </div>
        </div>
        <div class="fc-fs-stage" id="fcFsStage">
          <div class="fc-fs-canvas" id="fcFsCanvas">${layoutAndRenderFlowchartSvg(graph, { mode: 'landscape' })}</div>
        </div>
        <div class="fc-fs-foot">
          <button class="fc-act-btn" id="btnFcOut" type="button">－</button>
          <span style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-ink-strong);min-width:44px;text-align:center" id="fcFsPct">100%</span>
          <button class="fc-act-btn" id="btnFcIn" type="button">＋</button>
          <button class="fc-act-btn" id="btnFcFit" type="button">复原全览</button>
        </div>
      </div>
    `;
    document.body.appendChild(ov);

    const shell = ov.querySelector('.fc-fs-shell');
    const stage = ov.querySelector('#fcFsStage');
    const canvas = ov.querySelector('#fcFsCanvas');
    const svg = canvas.querySelector('svg');
    const pctEl = ov.querySelector('#fcFsPct');
    const natW = Number(svg?.getAttribute('width')) || 760;
    const natH = Number(svg?.getAttribute('height')) || 500;
    let scale = 1;
    let fitScale = 1;
    let tx = 0;
    let ty = 0;
    let mode = 'none';
    let sX = 0;
    let sY = 0;
    let sTx = 0;
    let sTy = 0;
    let moved = 0;
    let pDist = 0;
    let pScale = 1;
    let pAx = 0;
    let pAy = 0;
    let lastTap = 0;

    const toLocalDelta = (dx, dy) => (rotated ? { dx: dy, dy: -dx } : { dx, dy });
    const toLocalPoint = (cx, cy) => {
      const r = stage.getBoundingClientRect();
      return rotated ? { x: cy - r.top, y: r.right - cx } : { x: cx - r.left, y: cy - r.top };
    };
    const apply = () => {
      const sw = stage.clientWidth || 360;
      const sh = stage.clientHeight || 360;
      const w = natW * scale;
      const h = natH * scale;
      tx = w <= sw ? (sw - w) / 2 : Math.min(48, Math.max(sw - w - 48, tx));
      ty = h <= sh ? (sh - h) / 2 : Math.min(48, Math.max(sh - h - 48, ty));
      canvas.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
      pctEl.textContent = `${Math.round((scale / (fitScale || 1)) * 100)}%`;
    };
    const fit = () => {
      const sw = Math.max(stage.clientWidth || 360, 220);
      const sh = Math.max(stage.clientHeight || 360, 220);
      fitScale = Math.min((sw - 20) / natW, (sh - 20) / natH, 1.35);
      scale = fitScale;
      tx = (sw - natW * scale) / 2;
      ty = (sh - natH * scale) / 2;
      apply();
    };
    const zoomTo = (next, lx, ly) => {
      const cl = Math.min(Math.max(fitScale * 0.75, next), Math.max(fitScale * 4.5, 2.8));
      const ix = (lx - tx) / scale;
      const iy = (ly - ty) / scale;
      scale = cl;
      tx = lx - ix * scale;
      ty = ly - iy * scale;
      apply();
    };

    requestAnimationFrame(fit);

    ov.querySelector('#btnFcRotate').onclick = () => {
      rotated = !rotated;
      shell.classList.toggle('is-rotated', rotated);
      ov.querySelector('#btnFcRotate span').textContent = rotated ? '切回竖屏' : '90°横屏';
      requestAnimationFrame(fit);
    };
    const closeOv = () => ov.remove();
    ov.querySelector('#btnFcClose').onclick = closeOv;
    ov.querySelector('#btnFcFit').onclick = fit;
    ov.querySelector('#btnFcIn').onclick = () => zoomTo(scale * 1.28, (stage.clientWidth || 300) / 2, (stage.clientHeight || 300) / 2);
    ov.querySelector('#btnFcOut').onclick = () => zoomTo(scale / 1.28, (stage.clientWidth || 300) / 2, (stage.clientHeight || 300) / 2);

    ov.querySelectorAll('[data-fc-node]').forEach((g) => {
      g.onclick = (e) => {
        if (moved > 8) { e.stopPropagation(); return; }
        e.stopPropagation();
        openFlowchartNodeSheet(graph, g.dataset.fcNode, topic, closeOv);
      };
    });

    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        const now = Date.now();
        if (now - lastTap < 270 && !e.target.closest('[data-fc-node]')) {
          const p = toLocalPoint(t.clientX, t.clientY);
          scale > fitScale * 1.25 ? fit() : zoomTo(fitScale * 2.1, p.x, p.y);
          lastTap = 0;
          return;
        }
        lastTap = now;
        mode = 'pan';
        moved = 0;
        sX = t.clientX; sY = t.clientY; sTx = tx; sTy = ty;
      } else if (e.touches.length === 2) {
        e.preventDefault();
        mode = 'pinch';
        moved = 99;
        const [a, b] = e.touches;
        pDist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1;
        pScale = scale;
        const lp = toLocalPoint((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        pAx = (lp.x - tx) / scale;
        pAy = (lp.y - ty) / scale;
      }
    }, { passive: false });

    stage.addEventListener('touchmove', (e) => {
      if (mode === 'pan' && e.touches.length === 1) {
        e.preventDefault();
        const t = e.touches[0];
        moved = Math.max(moved, Math.hypot(t.clientX - sX, t.clientY - sY));
        const d = toLocalDelta(t.clientX - sX, t.clientY - sY);
        tx = sTx + d.dx;
        ty = sTy + d.dy;
        apply();
      } else if (e.touches.length === 2) {
        e.preventDefault();
        const [a, b] = e.touches;
        const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1;
        const lp = toLocalPoint((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
        scale = Math.min(Math.max(fitScale * 0.75, pScale * (dist / pDist)), Math.max(fitScale * 4.5, 2.8));
        tx = lp.x - pAx * scale;
        ty = lp.y - pAy * scale;
        apply();
      }
    }, { passive: false });

    stage.addEventListener('touchend', () => { mode = 'none'; }, { passive: true });
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      const lp = toLocalPoint(e.clientX, e.clientY);
      zoomTo(scale * (e.deltaY < 0 ? 1.14 : 1 / 1.14), lp.x, lp.y);
    }, { passive: false });
  }

  function bindFlowchartsInScope(scope, topic) {
    scope.querySelectorAll('.fc-card').forEach((card) => {
      const graph = fcGraphRegistry.get(card.dataset.fcId);
      if (!graph) return;
      const stage = card.querySelector('.fc-stage');
      const canvas = card.querySelector('.fc-canvas');
      const resetBtn = card.querySelector('.fc-zoom-reset');
      let scale = 1;
      let tx = 0;
      let ty = 0;
      let moved = 0;
      let mode = 'none';
      let sX = 0;
      let sY = 0;
      let sTx = 0;
      let sTy = 0;
      let pDist = 0;
      let pScale = 1;
      let pAx = 0;
      let pAy = 0;
      let lastTap = 0;

      const applyInline = () => {
        const sw = stage.clientWidth || 340;
        const sh = stage.clientHeight || 260;
        if (scale <= 1.02) {
          scale = 1; tx = 0; ty = 0;
          stage.classList.remove('is-zoomed');
          if (resetBtn) resetBtn.hidden = true;
          canvas.style.transform = '';
          return;
        }
        stage.classList.add('is-zoomed');
        if (resetBtn) resetBtn.hidden = false;
        tx = Math.min(20, Math.max(sw * (1 - scale) - 20, tx));
        ty = Math.min(20, Math.max(sh * (1 - scale) - 20, ty));
        canvas.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
      };

      if (resetBtn) resetBtn.onclick = (e) => { e.stopPropagation(); scale = 1; applyInline(); };
      const btnLand = card.querySelector('.fc-btn-land');
      const btnZoom = card.querySelector('.fc-btn-zoom');
      if (btnLand) btnLand.onclick = () => openFlowchartFullscreen(graph, topic, true);
      if (btnZoom) btnZoom.onclick = () => openFlowchartFullscreen(graph, topic, false);

      card.querySelectorAll('[data-fc-node]').forEach((g) => {
        g.onclick = (e) => {
          if (moved > 8) { e.stopPropagation(); return; }
          e.stopPropagation();
          card.querySelectorAll('[data-fc-node]').forEach((n) => n.classList.toggle('is-selected', n === g));
          openFlowchartNodeSheet(graph, g.dataset.fcNode, topic);
        };
      });

      if (stage) {
        stage.addEventListener('touchstart', (e) => {
          moved = 0;
          if (e.touches.length === 1) {
            const t = e.touches[0];
            const now = Date.now();
            if (now - lastTap < 270 && !e.target.closest('[data-fc-node]')) {
              const r = stage.getBoundingClientRect();
              const lx = t.clientX - r.left;
              const ly = t.clientY - r.top;
              if (scale > 1.05) { scale = 1; applyInline(); }
              else {
                scale = 1.85;
                tx = lx * (1 - scale);
                ty = ly * (1 - scale);
                applyInline();
              }
              lastTap = 0;
              return;
            }
            lastTap = now;
            if (scale > 1.02) {
              mode = 'pan';
              sX = t.clientX; sY = t.clientY; sTx = tx; sTy = ty;
            }
          } else if (e.touches.length === 2) {
            e.preventDefault();
            mode = 'pinch';
            moved = 99;
            const [a, b] = e.touches;
            const r = stage.getBoundingClientRect();
            pDist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1;
            pScale = scale;
            pAx = ((a.clientX + b.clientX) / 2 - r.left - tx) / scale;
            pAy = ((a.clientY + b.clientY) / 2 - r.top - ty) / scale;
          }
        }, { passive: false });

        stage.addEventListener('touchmove', (e) => {
          if (mode === 'pan' && e.touches.length === 1 && scale > 1.02) {
            e.preventDefault();
            const t = e.touches[0];
            moved = Math.max(moved, Math.hypot(t.clientX - sX, t.clientY - sY));
            tx = sTx + (t.clientX - sX);
            ty = sTy + (t.clientY - sY);
            applyInline();
          } else if (e.touches.length === 2) {
            e.preventDefault();
            const [a, b] = e.touches;
            const r = stage.getBoundingClientRect();
            const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY) || 1;
            const mx = (a.clientX + b.clientX) / 2 - r.left;
            const my = (a.clientY + b.clientY) / 2 - r.top;
            scale = Math.min(3.2, Math.max(1, pScale * (dist / pDist)));
            tx = mx - pAx * scale;
            ty = my - pAy * scale;
            applyInline();
          }
        }, { passive: false });

        stage.addEventListener('touchend', () => { mode = 'none'; }, { passive: true });
      }
    });
  }

  function renderSingleBlock(b, topic, state) {
    if (b.type === 'heading') return `<h${b.level} id="${HB.escapeHtml(b.anchor || '')}">${decorateInlineHtml(b.html)}</h${b.level}>`;
    if (b.type === 'paragraph') return `<p>${decorateInlineHtml(b.html)}</p>`;
    if (b.type === 'hr') return '<hr>';
    if (b.type === 'list') {
      const tag = b.ordered ? 'ol' : 'ul';
      const startAttr = b.ordered && b.start > 1 ? ` start="${b.start}"` : '';
      return `<${tag}${startAttr}>${(b.items || []).map((it) => `<li>${decorateInlineHtml(it)}</li>`).join('')}</${tag}>`;
    }
    if (b.type === 'checklist') {
      const saved = HB.state.checklists?.[topic.id] || {};
      return `<ul class="oncall-list">${(b.items || []).map((it, idx) => {
        const chk = saved[idx];
        const ts = chk && typeof chk === 'string' ? chk : '';
        return `<li class="oncall-step ${chk ? 'is-checked' : ''}" data-chk-idx="${idx}">
          <span class="oncall-box">${chk ? '☑' : '☐'}</span>
          <div style="flex:1"><div>${decorateInlineHtml(it.html)}</div>${ts ? `<div style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-tip-title);font-weight:600;margin-top:2px">完成于 ${HB.escapeHtml(ts)}</div>` : ''}</div>
        </li>`;
      }).join('')}</ul>`;
    }
    if (b.type === 'callout') {
      return `<div class="callout" data-callout="${HB.escapeHtml(b.calloutType || 'info')}"><div class="callout-title">${decorateInlineHtml(b.title || '')}</div><div>${decorateInlineHtml(b.bodyHtml || '')}</div></div>`;
    }
    if (b.type === 'table') {
      return `<div class="table-box"><div class="table-scroll"><table><thead><tr>${b.headers.map((h) => `<th>${decorateInlineHtml(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${decorateInlineHtml(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
    }
    if (b.type === 'wideTable') {
      return renderTableCardView(b, state.tblIdx++);
    }
    if (b.type === 'pathway') {
      return `<div class="pw-host" data-pw-idx="${state.pwIdx++}"></div>`;
    }
    if (b.type === 'scorecard') {
      return `<div class="sc-host" data-sc-idx="${state.scIdx++}"></div>`;
    }
    if (b.type === 'mermaid') {
      const graph = parseFlowchartGraph(b.code || '');
      const fcId = `fcg-${++fcSeq}`;
      fcGraphRegistry.set(fcId, graph);
      return `
        <div class="fc-card" data-fc-id="${fcId}">
          <div class="fc-bar">
            <span class="fc-bar-left">${HB.ico('gitBranch', 13)} <span>临床决策流程图</span></span>
            <div class="fc-bar-actions">
              <button class="fc-act-btn primary fc-btn-land" type="button">${HB.ico('rotate', 12)} <span>横屏全看</span></button>
              <button class="fc-act-btn fc-btn-zoom" type="button">${HB.ico('expand', 12)} <span>放大</span></button>
            </div>
          </div>
          <div class="fc-stage">
            <div class="fc-canvas">${layoutAndRenderFlowchartSvg(graph, { mode: 'portrait' })}</div>
            <button class="fc-zoom-reset" type="button" hidden>复原 1:1</button>
          </div>
        </div>
      `;
    }
    if (b.type === 'figure') {
      return `<figure class="hb-figure" data-zoom-src="${HB.escapeHtml(b.src)}"><img src="${HB.escapeHtml(b.src)}" alt="${HB.escapeHtml(b.caption || '')}">${b.caption ? `<figcaption>${HB.escapeHtml(b.caption)}</figcaption>` : ''}<span class="zoom-pill">双指缩放</span></figure>`;
    }
    return '';
  }

  function pickSectionIcon(title) {
    const t = String(title || '');
    if (/红线|铁律|禁忌/.test(t)) return { ico: 'shield', tone: 'tone-danger' };
    if (/流程|决策|分流/.test(t)) return { ico: 'gitBranch', tone: '' };
    if (/评分|切点|分诊|目标/.test(t)) return { ico: 'clipboardCheck', tone: '' };
    if (/药|处方|胰岛素|调糖/.test(t)) return { ico: 'pill', tone: 'tone-teal' };
    if (/更新|共识|指南/.test(t)) return { ico: 'sparkles', tone: 'tone-warn' };
    if (/机制|病因|检查|实验/.test(t)) return { ico: 'microscope', tone: '' };
    return { ico: 'bookOpen', tone: '' };
  }

  function summarizeSectionMeta(secBlocks, title) {
    if (/红线|铁律/.test(title || '')) return '高危必守红线';
    const sc = secBlocks.filter((b) => b.type === 'scorecard').length;
    const pw = secBlocks.filter((b) => b.type === 'pathway').length;
    const tbl = secBlocks.filter((b) => b.type === 'table' || b.type === 'wideTable').length;
    const mmd = secBlocks.filter((b) => b.type === 'mermaid').length;
    const parts = [];
    if (sc) parts.push(`${sc} 项点选评分`);
    if (pw) parts.push(`${pw} 套互动流程`);
    if (tbl) parts.push(`${tbl} 张速查表`);
    if (mmd) parts.push(`${mmd} 张流程图`);
    if (!parts.length) {
      const liCount = secBlocks.filter((b) => b.type === 'list').reduce((n, b) => n + (b.items?.length || 0), 0);
      if (liCount) parts.push(`${liCount} 条临床要点`);
    }
    return parts.join(' · ');
  }

  function renderSectionBlocksHtml(secBlocks, topic, state) {
    const scCount = secBlocks.filter((b) => b.type === 'scorecard').length;
    const pwCount = secBlocks.filter((b) => b.type === 'pathway').length;
    const groupScorecards = scCount >= 2;
    const groupPathways = pwCount >= 2;

    const scIndices = [];
    const pwIndices = [];
    let scGroupInserted = false;
    let pwGroupInserted = false;
    const out = [];

    for (let i = 0; i < secBlocks.length; i++) {
      const b = secBlocks[i];
      const next = secBlocks[i + 1];
      if (b.type === 'heading' && b.level === 3 && next && ((next.type === 'scorecard' && groupScorecards) || (next.type === 'pathway' && groupPathways))) {
        continue;
      }
      if (b.type === 'scorecard' && groupScorecards) {
        const idx = state.scIdx++;
        scIndices.push({ idx, b });
        if (!scGroupInserted) {
          scGroupInserted = true;
          out.push({ kind: 'sc-group' });
        }
        continue;
      }
      if (b.type === 'pathway' && groupPathways) {
        const idx = state.pwIdx++;
        pwIndices.push({ idx, b });
        if (!pwGroupInserted) {
          pwGroupInserted = true;
          out.push({ kind: 'pw-group' });
        }
        continue;
      }
      out.push({ kind: 'html', html: renderSingleBlock(b, topic, state) });
    }

    const renderGroupHtml = (items, typeKey) => {
      const gid = `${typeKey}-${items[0].idx}`;
      const tabs = items.map((it, k) => {
        const fullTitle = it.b.data?.shortTitle || it.b.data?.title || `${typeKey === 'sc' ? '评分' : '流程'} ${k + 1}`;
        return `<button class="widget-tab-btn ${k === 0 ? 'active' : ''}" data-wtab-btn="${gid}:${k}" type="button">${HB.escapeHtml(fullTitle)}</button>`;
      }).join('');
      const panes = items.map((it, k) => `
        <div class="widget-tab-pane" data-wtab-pane="${gid}:${k}" ${k > 0 ? 'hidden' : ''}>
          <div class="${typeKey === 'sc' ? 'sc-host' : 'pw-host'}" data-${typeKey}-idx="${it.idx}"></div>
        </div>
      `).join('');
      return `<div class="widget-tab-group" data-wtab-group="${gid}"><div class="widget-tab-bar">${tabs}</div>${panes}</div>`;
    };

    return out.map((entry) => {
      if (entry.kind === 'sc-group') return renderGroupHtml(scIndices, 'sc');
      if (entry.kind === 'pw-group') return renderGroupHtml(pwIndices, 'pw');
      return entry.html;
    }).join('');
  }

  function renderTopicBlocksHtml(blocks, topic, opts = {}) {
    const options = typeof opts === 'boolean' ? { quickOnly: opts } : (opts || {});
    const quickOnly = Boolean(options.quickOnly);
    const collapsible = Boolean(options.collapsible);
    const defaultAllExpanded = options.defaultAllExpanded !== false;

    let list = blocks || [];
    if (quickOnly) {
      const filtered = [];
      let keep = true;
      for (const b of list) {
        if (b.type === 'heading' && b.level === 2) {
          keep = /速查|绝对红线|Checklist|急救|红线|治疗/i.test(b.raw || b.html || '');
        }
        if (keep) filtered.push(b);
      }
      if (filtered.length > 0) list = filtered;
    }

    const sections = [];
    let cur = { heading: null, blocks: [] };
    for (const b of list) {
      if (b.type === 'heading' && b.level === 2) {
        if (cur.heading || cur.blocks.length) sections.push(cur);
        cur = { heading: b, blocks: [] };
      } else {
        cur.blocks.push(b);
      }
    }
    if (cur.heading || cur.blocks.length) sections.push(cur);

    const state = { tblIdx: 0, pwIdx: 0, scIdx: 0 };
    let secSeq = 0;
    return sections.map((sec) => {
      const inner = renderSectionBlocksHtml(sec.blocks, topic, state);
      if (!sec.heading) {
        return `<section class="reader-sec-card">${inner}</section>`;
      }
      secSeq += 1;
      const numStr = String(secSeq).padStart(2, '0');
      const rawTitle = sec.heading.raw || sec.heading.html.replace(/<[^>]+>/g, '');
      const { ico, tone } = pickSectionIcon(rawTitle);
      const isDefaultOpen = defaultAllExpanded || secSeq === 1 || /红线|铁律/.test(rawTitle);
      if (!collapsible) {
        return `
          <section class="reader-sec-card">
            <div class="reader-sec-head" id="${HB.escapeHtml(sec.heading.anchor || '')}">
              <span class="reader-sec-ico ${tone}">${HB.ico(ico, 15)}</span>
              <div class="reader-sec-head-text">
                <h2 class="reader-sec-title"><span class="reader-sec-num">${numStr}</span>${decorateInlineHtml(sec.heading.html)}</h2>
              </div>
            </div>
            ${inner}
          </section>
        `;
      }
      const metaText = summarizeSectionMeta(sec.blocks, rawTitle);
      return `
        <section class="reader-sec-card ${isDefaultOpen ? '' : 'is-collapsed'}" data-sec-default="${isDefaultOpen ? '1' : '0'}">
          <button class="reader-sec-head is-collapsible" id="${HB.escapeHtml(sec.heading.anchor || '')}" type="button" aria-expanded="${isDefaultOpen ? 'true' : 'false'}">
            <span class="reader-sec-ico ${tone}">${HB.ico(ico, 15)}</span>
            <div class="reader-sec-head-text">
              <div class="reader-sec-title"><span class="reader-sec-num">${numStr}</span>${decorateInlineHtml(sec.heading.html)}</div>
              <div class="reader-sec-meta">${HB.escapeHtml(metaText)}</div>
            </div>
            <span class="reader-sec-chev">${HB.ico('chevronDown', 16)}</span>
          </button>
          <div class="reader-sec-body" ${isDefaultOpen ? '' : 'hidden'}>${inner}</div>
        </section>
      `;
    }).join('');
  }

  function mountPathwayWidgets(scope, activeBlocks) {
    const pwList = (activeBlocks || []).filter((b) => b.type === 'pathway' && b.data);
    scope.querySelectorAll('.pw-host').forEach((host) => {
      const pwIdx = Number(host.dataset.pwIdx);
      const pw = pwList[pwIdx]?.data;
      if (!pw || !pw.nodes || !pw.nodes[pw.start]) return;

      let viewMode = 'step';
      let curId = pw.start;
      let trail = [];

      function buildTreeNodeHtml(nid, edgeLbl = '', depth = 0, visited = new Set()) {
        const node = pw.nodes[nid];
        if (!node || visited.has(nid)) return '';
        const nextVisited = new Set(visited);
        nextVisited.add(nid);
        const isRes = node.kind === 'result';
        const tone = node.tone || 'blue';
        return `
          <div class="pw-tree-node" style="${depth === 0 ? 'border-left:none;padding-left:0' : ''}">
            <button class="pw-tree-item" data-pw-jump="${HB.escapeHtml(nid)}" type="button">
              ${edgeLbl ? `<div class="pw-tree-edge">↳ ${HB.escapeHtml(edgeLbl)}</div>` : ''}
              <div class="pw-tree-label">${isRes ? '◆ 结论 · ' : ''}${HB.escapeHtml(node.title)}</div>
              ${node.summary ? `<div class="pw-tree-sub">${HB.escapeHtml(node.summary)}</div>` : ''}
            </button>
            ${Array.isArray(node.options) && node.options.length ? node.options.map((opt) => buildTreeNodeHtml(opt.next, opt.label, depth + 1, nextVisited)).join('') : ''}
          </div>
        `;
      }

      function render() {
        const curNode = pw.nodes[curId] || pw.nodes[pw.start];
        const canReset = trail.length > 0 || viewMode === 'overview';
        host.innerHTML = `
          <div class="pw-box" data-pw-rendered="${pwIdx}">
            <div class="pw-head">
              <div>
                <div class="pw-title">${HB.escapeHtml(pw.title || '临床互动决策流程')}</div>
                ${pw.source ? `<div class="pw-source">依据：${HB.escapeHtml(pw.source)}</div>` : ''}
              </div>
              <div class="pw-head-btns">
                <button class="pw-mini-btn" data-pw-mode type="button">${viewMode === 'overview' ? '步进决策' : '分支总览'}</button>
                ${canReset ? `<button class="pw-mini-btn" data-pw-reset type="button">重置</button>` : ''}
              </div>
            </div>
            ${viewMode === 'overview' ? `
              <div class="pw-tree">${buildTreeNodeHtml(pw.start)}</div>
            ` : `
              ${trail.length ? `
                <div class="pw-trail">
                  ${trail.map((tr, i) => `
                    <button class="pw-crumb" data-pw-back="${i}" type="button">
                      <span class="pw-crumb-step">第 ${i + 1} 步</span>
                      <span>${HB.escapeHtml(tr.qTitle)} → <strong>${HB.escapeHtml(tr.optLabel)}</strong></span>
                      <span class="pw-crumb-edit">重选</span>
                    </button>
                  `).join('')}
                </div>
              ` : ''}
              ${curNode.kind === 'result' ? `
                <div class="pw-result tone-${HB.escapeHtml(curNode.tone || 'blue')}">
                  <div class="pw-res-kicker">${HB.escapeHtml(curNode.kicker || '推荐方案')}</div>
                  <div class="pw-res-title">${HB.escapeHtml(curNode.title)}</div>
                  ${curNode.summary ? `<div class="pw-res-summary">${decorateInlineHtml(HB.escapeHtml(curNode.summary))}</div>` : ''}
                  ${Array.isArray(curNode.bullets) && curNode.bullets.length ? `
                    <ul class="pw-res-list">
                      ${curNode.bullets.map((li) => `<li>${decorateInlineHtml(HB.escapeHtml(li))}</li>`).join('')}
                    </ul>
                  ` : ''}
                  ${Array.isArray(curNode.actions) && curNode.actions.length ? `
                    <div class="pw-actions">
                      ${curNode.actions.map((act, ai) => `
                        <button class="pw-act-btn ${act.tone === 'danger' ? 'tone-danger' : ''}" data-pw-act="${ai}" type="button">${HB.escapeHtml(act.label)}</button>
                      `).join('')}
                    </div>
                  ` : ''}
                </div>
              ` : `
                <div class="pw-card">
                  <div class="pw-step-lbl">第 ${trail.length + 1} 步判断</div>
                  <div class="pw-q-title">${HB.escapeHtml(curNode.title)}</div>
                  ${curNode.detail ? `<div class="pw-q-detail">${decorateInlineHtml(HB.escapeHtml(curNode.detail))}</div>` : ''}
                  <div class="pw-opts">
                    ${(curNode.options || []).map((opt, oi) => `
                      <button class="pw-opt-btn" data-pw-opt="${oi}" type="button">
                        <span class="pw-dot tone-${HB.escapeHtml(opt.tone || 'blue')}"></span>
                        <span class="pw-opt-body">
                          <div class="pw-opt-lbl">${HB.escapeHtml(opt.label)}</div>
                          ${opt.sub ? `<div class="pw-opt-sub">${HB.escapeHtml(opt.sub)}</div>` : ''}
                        </span>
                        <span class="pw-opt-chev">${HB.ico('chevron', 15)}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
              `}
            `}
          </div>
        `;

        const modeBtn = host.querySelector('[data-pw-mode]');
        if (modeBtn) modeBtn.onclick = () => { viewMode = viewMode === 'overview' ? 'step' : 'overview'; render(); };
        const rstBtn = host.querySelector('[data-pw-reset]');
        if (rstBtn) rstBtn.onclick = () => { viewMode = 'step'; curId = pw.start; trail = []; render(); };

        host.querySelectorAll('[data-pw-opt]').forEach((b) => {
          b.onclick = () => {
            const opt = (curNode.options || [])[Number(b.dataset.pwOpt)];
            if (!opt || !pw.nodes[opt.next]) return;
            HB.haptic('light');
            trail.push({ nodeId: curId, qTitle: curNode.title, optLabel: opt.label });
            curId = opt.next;
            render();
          };
        });
        host.querySelectorAll('[data-pw-back]').forEach((b) => {
          b.onclick = () => {
            const idx = Number(b.dataset.pwBack);
            if (!Number.isFinite(idx) || !trail[idx]) return;
            curId = trail[idx].nodeId;
            trail = trail.slice(0, idx);
            render();
          };
        });
        host.querySelectorAll('[data-pw-jump]').forEach((b) => {
          b.onclick = () => {
            const targetId = b.dataset.pwJump;
            if (!pw.nodes[targetId]) return;
            viewMode = 'step';
            curId = targetId;
            trail = [];
            render();
          };
        });
        host.querySelectorAll('[data-pw-act]').forEach((b) => {
          b.onclick = () => {
            const act = (curNode.actions || [])[Number(b.dataset.pwAct)];
            if (!act) return;
            if (act.kind === 'drug') HB.openQuickDrugModal(act.id);
            else if (act.kind === 'calc') HB.openQuickCalcModal(act.id);
            else if (act.kind === 'script') HB.navigate(`#/topic/${encodeURIComponent('script-' + act.id)}`);
            else if (act.kind === 'order') HB.openQuickOrderModal(act.text || act.label, pw.title || '决策方案', act.orderType || 'long');
          };
        });
      }

      render();
    });
  }

  function mountScorecardWidgets(scope, activeBlocks) {
    const scList = (activeBlocks || []).filter((b) => b.type === 'scorecard' && b.data);
    scope.querySelectorAll('.sc-host').forEach((host) => {
      const scIdx = Number(host.dataset.scIdx);
      const sc = scList[scIdx]?.data;
      if (!sc || !Array.isArray(sc.items)) return;

      const values = {};
      const rfChecked = {};
      const resetState = () => {
        sc.items.forEach((it, i) => {
          if (it.type === 'check') values[i] = false;
          else values[i] = 0;
        });
        (sc.redFlags || []).forEach((_, rfi) => { rfChecked[rfi] = false; });
      };
      resetState();

      function render() {
        let total = 0;
        sc.items.forEach((it, i) => {
          if (it.type === 'check') {
            if (values[i]) total += Number(it.points ?? 1);
          } else {
            const opt = (it.options || [])[values[i] || 0];
            if (opt) total += Number(opt.points || 0);
          }
        });

        let activeRedFlag = null;
        (sc.redFlags || []).forEach((rf, rfi) => {
          if (rfChecked[rfi] && !activeRedFlag) activeRedFlag = rf;
        });

        const matchedTier = (sc.tiers || []).find((t) => {
          const minOk = t.min === undefined || t.min === null || total >= Number(t.min);
          const maxOk = t.max === undefined || t.max === null || total <= Number(t.max);
          return minOk && maxOk;
        }) || sc.tiers[0];

        const resTone = activeRedFlag ? (activeRedFlag.tone || 'danger') : (matchedTier?.tone || 'blue');
        const resTitle = activeRedFlag ? activeRedFlag.title : (matchedTier?.title || '');
        const resBadge = activeRedFlag ? (activeRedFlag.badge || '危急红线') : (matchedTier?.badge || '实时结论');
        const resSummary = activeRedFlag ? activeRedFlag.summary : (matchedTier?.summary || '');
        const resActions = activeRedFlag ? (activeRedFlag.actions || []) : (matchedTier?.actions || []);
        const unit = sc.unit || '分';

        host.innerHTML = `
          <div class="sc-box" data-sc-rendered="${scIdx}">
            <div class="pw-head">
              <div>
                <div class="pw-title">${HB.escapeHtml(sc.title || '临床评分量表')}</div>
                ${sc.source ? `<div class="pw-source">依据：${HB.escapeHtml(sc.source)}</div>` : ''}
              </div>
              <button class="pw-mini-btn" data-sc-reset type="button">重置</button>
            </div>
            <div class="sc-list">
              ${sc.items.map((it, i) => {
                if (it.type === 'check') {
                  const isOn = Boolean(values[i]);
                  const pts = Number(it.points ?? 1);
                  return `
                    <button class="sc-check-row ${isOn ? 'active' : ''}" data-sc-chk="${i}" type="button">
                      <span class="sc-chk-box">${isOn ? '✓' : ''}</span>
                      <span style="flex:1">${HB.escapeHtml(it.label)}${it.sub ? `<span style="display:block;font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted);font-weight:400">${HB.escapeHtml(it.sub)}</span>` : ''}</span>
                      <span class="sc-item-pts ${isOn ? 'has-pts' : ''}">+${pts}</span>
                    </button>
                  `;
                }
                const selIdx = values[i] || 0;
                const selOpt = (it.options || [])[selIdx];
                const pts = Number(selOpt?.points || 0);
                return `
                  <div class="sc-item">
                    <div class="sc-item-head">
                      <span class="sc-item-lbl">${HB.escapeHtml(it.label)}</span>
                      <span class="sc-item-pts ${pts >= 20 ? 'has-high' : pts > 0 ? 'has-pts' : ''}">+${pts} ${unit}</span>
                    </div>
                    <div class="sc-opts">
                      ${(it.options || []).map((opt, oi) => `
                        <button class="sc-opt ${selIdx === oi ? 'active' : ''} ${opt.tone ? 'tone-' + HB.escapeHtml(opt.tone) : ''}" data-sc-pick="${i}:${oi}" type="button">
                          <span>${HB.escapeHtml(opt.label)}</span>
                          ${opt.points > 0 ? `<span class="sc-opt-pts">+${opt.points}</span>` : ''}
                        </button>
                      `).join('')}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            ${(sc.redFlags || []).map((rf, rfi) => `
              <button class="sc-redflag-row ${rfChecked[rfi] ? 'active' : ''}" data-sc-rf="${rfi}" type="button">
                <span class="sc-chk-box">${rfChecked[rfi] ? '!' : ''}</span>
                <span style="flex:1">${HB.escapeHtml(rf.label)}</span>
              </button>
            `).join('')}
            <div class="sc-res tone-${HB.escapeHtml(resTone)}" data-sc-result>
              <div class="sc-res-top">
                <span class="sc-res-score">${sc.hideScore ? HB.escapeHtml(resBadge) : `${total}${sc.maxTotal ? ' / ' + sc.maxTotal : ''} ${unit}`}</span>
                <span class="sc-res-badge">${HB.escapeHtml(resBadge)}</span>
              </div>
              <div class="pw-res-title">${HB.escapeHtml(resTitle)}</div>
              ${resSummary ? `<div class="pw-res-summary">${decorateInlineHtml(HB.escapeHtml(resSummary))}</div>` : ''}
              ${resActions.length ? `
                <div class="pw-actions">
                  ${resActions.map((act, ai) => `<button class="pw-act-btn ${act.tone === 'danger' ? 'tone-danger' : ''}" data-sc-act="${ai}" type="button">${HB.escapeHtml(act.label)}</button>`).join('')}
                </div>
              ` : ''}
            </div>
          </div>
        `;

        host.querySelector('[data-sc-reset]').onclick = () => { resetState(); HB.haptic('light'); render(); };
        host.querySelectorAll('[data-sc-pick]').forEach((b) => {
          b.onclick = () => {
            const [ii, oi] = b.dataset.scPick.split(':').map(Number);
            values[ii] = oi;
            HB.haptic('light');
            render();
          };
        });
        host.querySelectorAll('[data-sc-chk]').forEach((b) => {
          b.onclick = () => {
            const ii = Number(b.dataset.scChk);
            values[ii] = !values[ii];
            HB.haptic('light');
            render();
          };
        });
        host.querySelectorAll('[data-sc-rf]').forEach((b) => {
          b.onclick = () => {
            const rfi = Number(b.dataset.scRf);
            rfChecked[rfi] = !rfChecked[rfi];
            HB.haptic('medium');
            render();
          };
        });
        host.querySelectorAll('[data-sc-act]').forEach((b) => {
          b.onclick = () => {
            const act = resActions[Number(b.dataset.scAct)];
            if (!act) return;
            if (act.kind === 'drug') HB.openQuickDrugModal(act.id);
            else if (act.kind === 'calc') HB.openQuickCalcModal(act.id);
            else if (act.kind === 'script') HB.navigate(`#/topic/${encodeURIComponent('script-' + act.id)}`);
            else if (act.kind === 'order') HB.openQuickOrderModal(act.text || act.label, sc.title || '评分处置', act.orderType || 'stat');
          };
        });
      }

      render();
    });
  }

  HB.openTopicSourcesSheet = function openTopicSourcesSheet(topic) {
    const sids = topic?.sources || [];
    if (!sids.length) { HB.showToast('暂无循证来源'); return; }
    const guides = [];
    const books = [];
    for (const sid of sids) {
      const s = HB.sourceMap.get(sid);
      if (s && s.category === 'textbook') books.push(sid);
      else guides.push(sid);
    }
    const renderGroup = (title, list) => list.length ? `
      <div class="sec-label" style="margin-top:6px">${title}</div>
      <div class="ios-group">
        ${list.map((sid) => {
          const s = HB.sourceMap.get(sid);
          const lbl = HB.formatSourcePill(sid, topic.verifiedEditions?.[sid]);
          const cat = s?.category === 'consensus' ? '专家共识' : s?.category === 'guideline' ? '权威指南' : '权威教材';
          return `
            <div class="ios-row" data-sheet-src="${HB.escapeHtml(sid)}">
              <div class="row-body">
                <div class="row-title">${HB.escapeHtml(lbl)}</div>
                <div class="row-sub">${cat}${s?.scope ? ' · ' + HB.escapeHtml(s.scope) : ''}</div>
              </div>
              <span class="row-right"><span class="row-chev">${HB.ico('chevron', 16)}</span></span>
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    HB.modal.open('循证依据与教材', `
      ${renderGroup('最新指南与专家共识（临床速查核心依据）', guides)}
      ${renderGroup('经典权威教材（课本精读理论框架）', books)}
    `, (body) => {
      body.querySelectorAll('[data-sheet-src]').forEach((el) => {
        el.onclick = () => HB.openEvidenceModal(el.dataset.sheetSrc, 1, topic.title);
      });
    });
  };

  HB.views.renderTopic = async function renderTopic(topicId) {
    if (HB._topicScrollSpyCleanup) {
      HB._topicScrollSpyCleanup();
      HB._topicScrollSpyCleanup = null;
    }
    HB.setTopNav({ title: '加载中…', showBack: true });
    const main = document.getElementById('appMain');
    const scrollAnchorTabIntoView = (tabBtn) => {
      if (!tabBtn) return;
      const scroller = tabBtn.closest('.chip-scroll');
      if (!scroller) return;
      const targetLeft = tabBtn.offsetLeft - (scroller.clientWidth - tabBtn.offsetWidth) / 2;
      const maxLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      const clampedLeft = Math.max(0, Math.min(targetLeft, maxLeft));
      if (scroller.scrollTo) scroller.scrollTo({ left: clampedLeft, behavior: 'smooth' });
      else scroller.scrollLeft = clampedLeft;
    };
    try {
      const topic = await HB.loadTopic(topicId);
      HB.setTopNav({ title: topic.title, showBack: true, topic });
      HB.state.lastRead = { topicId: topic.id, title: topic.title };
      HB.saveState();

      const activePt = HB.getActivePatient();
      const noteKey = `topic:${topic.id}`;
      const hospNote = HB.state.hospitalNotes?.[noteKey]?.text || '';
      const isQuick = HB.state.readerMode === 'quick';
      const hasDual = Boolean(topic.hasDualTracks && !topic.isScript && !topic.isSymptom);
      const activeBlocks = hasDual
        ? (isQuick ? (topic.quickBlocks || []) : (topic.studyBlocks || []))
        : (topic.blocks || []);
      const headings = activeBlocks.filter((b) => b.type === 'heading' && b.level === 2);

      // 将课本精读按 ## 章节分页用于左右翻页读书模式
      const bookPages = [];
      if (hasDual && !isQuick) {
        let curPg = { heading: null, blocks: [], tblStart: 0 };
        let tblCursor = 0;
        for (const b of activeBlocks) {
          if (b.type === 'heading' && b.level === 2) {
            if (curPg.heading || curPg.blocks.length) bookPages.push(curPg);
            curPg = { heading: b, blocks: [], tblStart: tblCursor };
          } else {
            curPg.blocks.push(b);
            if (b.type === 'wideTable') tblCursor += 1;
          }
        }
        if (curPg.heading || curPg.blocks.length) bookPages.push(curPg);
      }
      const studyStyle = HB.state.studyReadStyle || 'book';
      const isBookMode = Boolean(hasDual && !isQuick && studyStyle === 'book' && bookPages.length >= 2);
      HB.state.studyPageMap = HB.state.studyPageMap || {};
      let bookPageIdx = isBookMode ? Math.max(0, Math.min(Number(HB.state.studyPageMap[topic.id] || 0), bookPages.length - 1)) : 0;

      const allSrcs = topic.sources || [];
      const sortedSrcs = [...allSrcs].sort((a, b) => {
        const ca = HB.sourceMap.get(a)?.category === 'textbook' ? 1 : 0;
        const cb = HB.sourceMap.get(b)?.category === 'textbook' ? 1 : 0;
        return isQuick ? (ca - cb) : (cb - ca);
      });
      const srcPreviewText = sortedSrcs.slice(0, 2)
        .map((sid) => HB.formatSourcePill(sid, topic.verifiedEditions?.[sid]))
        .join(' · ') || '查看循证来源';

      const ptWt = parseFloat(activePt?.weight);
      let weightTips = '';
      if (topic.isScript && Number.isFinite(ptWt) && ptWt > 0) {
        if (topic.id === 'script-dka-hhs') weightTips = `按 ${activePt.bed} ${activePt.name} ${ptWt}kg：胰岛素起始 ${(ptWt * 0.1).toFixed(1)} U/h`;
        else if (topic.id === 'script-shock-sepsis') weightTips = `按 ${activePt.bed} ${activePt.name} ${ptWt}kg：晶体液复苏 ${Math.round(ptWt * 30)} mL`;
        else if (topic.id === 'script-acute-heart-failure') weightTips = `按 ${activePt.bed} ${activePt.name} ${ptWt}kg：记录出入量并关注血压下限`;
      }

      const spec = getSpecObj(topic.specialty);
      main.innerHTML = `
        <div class="topic-head">
          <span class="topic-kicker ${topic.isScript ? 'is-script' : ''}">${HB.escapeHtml(topic.isScript ? '急诊抢救剧本' : topic.isSymptom ? '急诊分流规范' : `${spec?.shortName || topic.deptTitle || ''} · ${topic.subgroup || '专病'}`)}</span>
          <h1 class="topic-title">${HB.escapeHtml(topic.title)}</h1>
          ${allSrcs.length ? `
            <button class="topic-src-line" id="btnTopicSources" type="button">
              <span class="topic-src-text">${HB.escapeHtml(srcPreviewText)}</span>
              <span class="topic-src-cnt">共 ${allSrcs.length} 部${HB.ico('chevron', 14)}</span>
            </button>
          ` : ''}
          ${!topic.isScript && !topic.isSymptom ? `
            <div class="topic-mode-bar" role="tablist">
              <button class="topic-mode-btn ${isQuick ? 'active' : ''}" data-rmode="quick" type="button" style="display:inline-flex;align-items:center;justify-content:center;gap:5px">${HB.ico('bolt', 14)}<span>临床速查</span></button>
              <button class="topic-mode-btn ${!isQuick ? 'active' : ''}" data-rmode="full" type="button" style="display:inline-flex;align-items:center;justify-content:center;gap:5px">${HB.ico('bookOpen', 14)}<span>课本精读</span></button>
            </div>
          ` : ''}
          ${(topic.isScript || topic.timerMinutes) ? `
            <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center">
              ${topic.timerMinutes ? `<button class="primary-btn xs warn" id="btnScriptTimer" type="button">${HB.ico('clock', 14)} 启动 ${topic.timerMinutes}m${topic.timerLoop ? ' 循环' : ''}计时</button>` : ''}
              ${activePt ? `<button class="primary-btn xs" id="btnSyncScriptPt" type="button">同步处置至 ${HB.escapeHtml(activePt.bed)}</button>` : ''}
              <button class="table-switch-btn" id="btnScriptSwitchPt" type="button">${activePt ? '切换患者' : '选择患者'}</button>
            </div>
          ` : ''}
          ${weightTips ? `<div style="margin-top:8px;padding:8px 11px;border-radius:10px;background:var(--hb-blue-soft);font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-blue);font-weight:600">${HB.escapeHtml(weightTips)}</div>` : ''}
        </div>

        ${headings.length > 1 ? `<div class="anchor-bar-sticky"><div class="chip-scroll">${headings.map((h, idx) => `<button class="anchor-tab ${(isBookMode ? idx === bookPageIdx : idx === 0) ? 'active' : ''}" data-anchor="${HB.escapeHtml(h.anchor)}" data-anchor-idx="${idx}" type="button">${HB.escapeHtml(h.anchorLabel || h.html.replace(/<[^>]+>/g, ''))}</button>`).join('')}</div></div>` : ''}

        ${hasDual && isQuick && headings.length >= 3 ? `
          <div class="quick-ctrl-bar">
            <button class="quick-toggle-all-btn" id="btnToggleAllSecs" type="button">全部展开</button>
          </div>
        ` : ''}

        ${hasDual && !isQuick && bookPages.length >= 2 ? `
          <div class="study-book-bar">
            <div class="book-prog-wrap">
              <span class="book-prog-lbl" id="bookProgLbl">${isBookMode ? `第 ${bookPageIdx + 1} / ${bookPages.length} 章` : `共 ${bookPages.length} 章`}</span>
              ${isBookMode ? `<div class="book-progress-track"><div class="book-progress-fill" id="bookProgFill" style="width:${Math.round(((bookPageIdx + 1) / bookPages.length) * 100)}%"></div></div>` : ''}
            </div>
            <button class="quick-toggle-all-btn" id="btnToggleStudyStyle" type="button">${isBookMode ? '切纵向连读' : '切翻页读书'}</button>
          </div>
        ` : ''}

        ${isBookMode ? `
          <div class="rotation-handbook" id="studyBookHost">
            <div class="book-snap-track" id="studyBookTrack">
              ${bookPages.map((pg, i) => {
                const numStr = String(i + 1).padStart(2, '0');
                const rawTitle = pg.heading ? (pg.heading.raw || pg.heading.html.replace(/<[^>]+>/g, '')) : topic.title;
                const { ico, tone } = pickSectionIcon(rawTitle);
                const pageState = { tblIdx: pg.tblStart, pwIdx: 0, scIdx: 0 };
                const bodyHtml = renderSectionBlocksHtml(pg.blocks, topic, pageState);
                return `
                  <article class="study-book-page ${i === bookPageIdx ? 'is-current-pg' : ''}" data-book-pg="${i}">
                    ${pg.heading ? `
                      <div class="reader-sec-head" id="${HB.escapeHtml(pg.heading.anchor || '')}">
                        <span class="reader-sec-ico ${tone}">${HB.ico(ico, 15)}</span>
                        <div class="reader-sec-head-text">
                          <h2 class="reader-sec-title"><span class="reader-sec-num">${numStr}</span>${decorateInlineHtml(pg.heading.html)}</h2>
                        </div>
                      </div>
                    ` : ''}
                    ${bodyHtml}
                  </article>
                `;
              }).join('')}
            </div>
            <div class="book-pager">
              <button class="book-nav-btn" id="btnBookPrev" type="button">‹ 上一章</button>
              <button class="book-dots-btn" id="btnBookToc" type="button"><span id="bookTocTxt">${bookPageIdx + 1} / ${bookPages.length}</span> · 目录 ▾</button>
              <button class="book-nav-btn" id="btnBookNext" type="button">下一章 ›</button>
            </div>
          </div>
        ` : `
          <div class="reader-stack rotation-handbook" id="topicReaderCard">
            ${renderTopicBlocksHtml(activeBlocks, topic, {
              quickOnly: !hasDual && isQuick && !topic.isScript && !topic.isSymptom,
              collapsible: !topic.isScript && !topic.isSymptom,
              defaultAllExpanded: !(hasDual && isQuick && headings.length >= 3),
            })}
          </div>
        `}

        <div class="local-note-box" style="margin-top:12px">
          <div class="local-note-head">
            <span>本院备注</span>
            <button class="table-switch-btn" id="btnTopicNote" type="button">${hospNote ? '编辑' : '添加'}</button>
          </div>
          ${hospNote ? `<div style="margin-top:6px;font-size:calc(13.5px * var(--hb-font-scale,1))">${HB.escapeHtml(hospNote)}</div>` : '<div style="margin-top:4px;font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted)">暂无备注</div>'}
        </div>

        ${(() => {
          const relCalcs = topic.relatedCalcs || [];
          const relDrugs = topic.relatedDrugs || [];
          const relScripts = (topic.relatedScripts || []).filter((sid) => sid !== topic.id && `script-${sid}` !== topic.id);
          const totalTools = relCalcs.length + relDrugs.length + relScripts.length;
          if (!totalTools) return '';
          return `
            <div class="topic-bottom-pad"></div>
            <div class="topic-tool-mask" id="topicToolMask" hidden></div>
            <div class="topic-fab-wrap">
              <div class="topic-tool-dock" id="topicToolDock" hidden>
                <div class="dock-head">
                  <span class="dock-head-title">${HB.ico('kit', 16)} 床旁工具箱</span>
                  <button class="dock-close-btn" id="btnCloseToolDock" type="button">✕</button>
                </div>
                <div class="dock-body">
                  ${relScripts.length ? `
                    <div class="topic-tool-sec">
                      <div class="topic-tool-lbl">关联抢救剧本</div>
                      <div class="dock-script-list">
                        ${relScripts.map((sid) => {
                          const scObj = (HB.emergencyIndex?.scripts || []).find((x) => x.id === sid || x.topicId === sid);
                          const targetTopicId = scObj?.topicId || `script-${sid}`;
                          return `<button class="dock-script-row" data-open-script="${HB.escapeHtml(targetTopicId)}" type="button"><span class="dock-script-left">${HB.ico('bolt', 14)} ${HB.escapeHtml(scObj?.title || sid)}</span>${HB.ico('chevron', 15)}</button>`;
                        }).join('')}
                      </div>
                    </div>
                  ` : ''}
                  ${relCalcs.length ? `
                    <div class="topic-tool-sec">
                      <div class="topic-tool-lbl">公式与评分</div>
                      <div class="dock-calc-grid">
                        ${relCalcs.map((cid) => `<button class="dock-calc-btn" data-open-calc="${HB.escapeHtml(cid)}" type="button">${HB.ico('calc', 14)} <span>${HB.escapeHtml(calcShortName(cid))}</span></button>`).join('')}
                      </div>
                    </div>
                  ` : ''}
                  ${relDrugs.length ? `
                    <div class="topic-tool-sec">
                      <div class="topic-tool-lbl">关联用药</div>
                      <div class="dock-drug-list">
                        ${relDrugs.map((did) => `<button class="dock-drug-btn" data-open-drug="${HB.escapeHtml(did)}" type="button">${HB.ico('pill', 13)} ${HB.escapeHtml(drugChipName(HB.drugMap.get(did)) || did)}</button>`).join('')}
                      </div>
                    </div>
                  ` : ''}
                </div>
              </div>
              <button class="topic-fab-btn" id="topicFabBtn" type="button" aria-expanded="false">
                ${HB.ico('kit', 16)} <span>工具</span> <span class="fab-cnt">${totalTools}</span>
              </button>
            </div>
          `;
        })()}
      `;

      main.querySelectorAll('[data-rmode]').forEach((b) => {
        b.onclick = () => { HB.state.readerMode = b.dataset.rmode; HB.views.renderTopic(topicId); };
      });
      const srcLineBtn = document.getElementById('btnTopicSources');
      if (srcLineBtn) srcLineBtn.onclick = () => HB.openTopicSourcesSheet(topic);
      main.querySelectorAll('[data-src]').forEach((b) => {
        b.onclick = () => HB.openEvidenceModal(b.dataset.src, 1, topic.title);
      });
      main.querySelectorAll('[data-ph-edit]').forEach((el) => {
        el.onclick = () => HB.openNoteModal(noteKey, topic.title);
      });
      document.getElementById('btnTopicNote').onclick = () => HB.openNoteModal(noteKey, topic.title);
      const togStyleBtn = document.getElementById('btnToggleStudyStyle');
      if (togStyleBtn) {
        togStyleBtn.onclick = () => {
          HB.state.studyReadStyle = (HB.state.studyReadStyle || 'book') === 'book' ? 'scroll' : 'book';
          HB.saveState();
          HB.views.renderTopic(topicId);
        };
      }

      const wideBlocks = activeBlocks.filter((b) => b.type === 'wideTable');
      const bindWideTables = (scope) => {
        scope.querySelectorAll('[data-tcard-tab]').forEach((btn) => {
          btn.onclick = () => {
            const [tIdx, cIdx] = btn.dataset.tcardTab.split(':').map(Number);
            const box = scope.querySelector(`[data-table-idx="${tIdx}"]`);
            const b = wideBlocks[tIdx];
            if (!box || !b) return;
            box.querySelectorAll('[data-tcard-tab]').forEach((x) => x.classList.toggle('active', x === btn));
            const orient = box.dataset.orient;
            let html = '';
            if (orient === 'col') {
              html = b.rows.map((r) => `<div class="card-kv-item"><div class="card-kv-label">${decorateInlineHtml(r[0])}</div><div class="card-kv-val">${decorateInlineHtml(r[cIdx + 1] || '—')}</div></div>`).join('');
            } else {
              const row = b.rows[cIdx] || [];
              html = row.slice(1).map((cell, ci) => `<div class="card-kv-item"><div class="card-kv-label">${decorateInlineHtml(b.headers[ci + 1] || '')}</div><div class="card-kv-val">${decorateInlineHtml(cell || '—')}</div></div>`).join('');
            }
            box.querySelector(`[data-tcard-body="${tIdx}"]`).innerHTML = html;
          };
        });
        scope.querySelectorAll('[data-toggle-table]').forEach((btn) => {
          btn.onclick = () => {
            const idx = btn.dataset.toggleTable;
            const cardEl = scope.querySelector(`[data-tview-card="${idx}"]`);
            const fullEl = scope.querySelector(`[data-tview-full="${idx}"]`);
            const toFull = !fullEl.hidden;
            cardEl.hidden = !toFull;
            fullEl.hidden = toFull;
            btn.textContent = toFull ? '横滑全表' : '单卡对比';
          };
        });
      };

      let jumpToBookPage = null;
      if (isBookMode) {
        const track = document.getElementById('studyBookTrack');
        const prevBtn = document.getElementById('btnBookPrev');
        const nextBtn = document.getElementById('btnBookNext');
        const tocBtn = document.getElementById('btnBookToc');
        const progLbl = document.getElementById('bookProgLbl');
        const progFill = document.getElementById('bookProgFill');
        const tocTxt = document.getElementById('bookTocTxt');
        const getStride = () => (track?.clientWidth || 360) + 12;

        const syncBookState = (idx) => {
          const clamped = Math.max(0, Math.min(idx, bookPages.length - 1));
          if (clamped !== bookPageIdx || track.querySelector('.is-current-pg')?.dataset.bookPg !== String(clamped)) {
            bookPageIdx = clamped;
            HB.state.studyPageMap[topic.id] = bookPageIdx;
            HB.saveState();
            track.querySelectorAll('[data-book-pg]').forEach((el) => {
              el.classList.toggle('is-current-pg', Number(el.dataset.bookPg) === bookPageIdx);
            });
          }
          if (progLbl) progLbl.textContent = `第 ${bookPageIdx + 1} / ${bookPages.length} 章`;
          if (progFill) progFill.style.width = `${Math.round(((bookPageIdx + 1) / bookPages.length) * 100)}%`;
          if (tocTxt) tocTxt.textContent = `${bookPageIdx + 1} / ${bookPages.length}`;
          if (prevBtn) prevBtn.disabled = bookPageIdx === 0;
          if (nextBtn) nextBtn.disabled = bookPageIdx === bookPages.length - 1;
          let activeAnchorTab = null;
          main.querySelectorAll('[data-anchor]').forEach((x) => {
            const on = Number(x.dataset.anchorIdx) === bookPageIdx;
            x.classList.toggle('active', on);
            if (on) activeAnchorTab = x;
          });
          if (activeAnchorTab) scrollAnchorTabIntoView(activeAnchorTab);
        };

        jumpToBookPage = (idx, smooth = true) => {
          const clamped = Math.max(0, Math.min(idx, bookPages.length - 1));
          syncBookState(clamped);
          const leftPos = clamped * getStride();
          if (smooth && track.scrollTo) track.scrollTo({ left: leftPos, behavior: 'smooth' });
          else track.scrollLeft = leftPos;
        };

        bindWideTables(track);
        track.querySelectorAll('[data-ph-edit]').forEach((el) => {
          el.onclick = () => HB.openNoteModal(noteKey, topic.title);
        });
        bindFlowchartsInScope(track, topic);

        let snapScrollTimer = null;
        track.addEventListener('scroll', () => {
          clearTimeout(snapScrollTimer);
          snapScrollTimer = setTimeout(() => {
            const cur = Math.round(track.scrollLeft / getStride());
            syncBookState(cur);
          }, 70);
        }, { passive: true });

        syncBookState(bookPageIdx);
        if (bookPageIdx > 0) {
          requestAnimationFrame(() => { track.scrollLeft = bookPageIdx * getStride(); });
        }

        prevBtn.onclick = () => {
          if (bookPageIdx > 0) {
            HB.haptic('light');
            jumpToBookPage(bookPageIdx - 1, true);
            track.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        };
        nextBtn.onclick = () => {
          if (bookPageIdx < bookPages.length - 1) {
            HB.haptic('light');
            jumpToBookPage(bookPageIdx + 1, true);
            track.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        };
        tocBtn.onclick = () => {
          HB.modal.open('章节目录', `
            <div class="ios-group">
              ${bookPages.map((pg, i) => `
                <div class="ios-row" data-jump-pg="${i}">
                  <span class="reader-sec-num" style="margin-right:8px">${String(i + 1).padStart(2, '0')}</span>
                  <div class="row-body"><div class="row-title">${HB.escapeHtml(pg.heading?.raw || pg.heading?.html.replace(/<[^>]+>/g, '') || `第 ${i + 1} 节`)}</div></div>
                  <span class="row-right">${i === bookPageIdx ? '<span class="pill pill-done">当前</span>' : ''}<span class="row-chev">${HB.ico('chevron', 16)}</span></span>
                </div>
              `).join('')}
            </div>
          `, (mb) => {
            mb.querySelectorAll('[data-jump-pg]').forEach((row) => {
              row.onclick = () => {
                const targetIdx = Number(row.dataset.jumpPg);
                HB.modal.close();
                jumpToBookPage(targetIdx, true);
                track.scrollIntoView({ behavior: 'smooth', block: 'start' });
              };
            });
          });
        };
      }

      let clickLockUntil = 0;
      let lastActiveIdx = isBookMode ? bookPageIdx : 0;
      if (!isBookMode && headings.length > 1) {
        const anchorItems = Array.from(main.querySelectorAll('.anchor-bar-sticky [data-anchor]'))
          .map((btn) => ({ btn, anchor: btn.dataset.anchor, el: document.getElementById(btn.dataset.anchor) }))
          .filter((item) => item.el);
        if (anchorItems.length > 1) {
          let rafId = 0;
          const setActiveAnchor = (idx, shouldScrollBar = true) => {
            anchorItems.forEach((item, i) => {
              item.btn.classList.toggle('active', i === idx);
            });
            if (shouldScrollBar && idx !== lastActiveIdx) {
              scrollAnchorTabIntoView(anchorItems[idx].btn);
            }
            lastActiveIdx = idx;
          };
          const updateScrollSpy = () => {
            if (Date.now() < clickLockUntil) return;
            const anchorBar = main.querySelector('.anchor-bar-sticky');
            const triggerY = (anchorBar ? anchorBar.getBoundingClientRect().bottom : 100) + 28;
            const atBottom = (window.innerHeight + window.scrollY) >= (document.documentElement.scrollHeight - 16);
            let activeIdx = 0;
            if (atBottom) {
              activeIdx = anchorItems.length - 1;
            } else {
              for (let i = 0; i < anchorItems.length; i += 1) {
                if (anchorItems[i].el.getBoundingClientRect().top <= triggerY) activeIdx = i;
                else break;
              }
            }
            setActiveAnchor(activeIdx, true);
          };
          const onScroll = () => {
            if (rafId) return;
            rafId = requestAnimationFrame(() => {
              rafId = 0;
              updateScrollSpy();
            });
          };
          window.addEventListener('scroll', onScroll, { passive: true });
          window.addEventListener('resize', onScroll, { passive: true });
          HB._topicScrollSpyCleanup = () => {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
            if (rafId) {
              cancelAnimationFrame(rafId);
              rafId = 0;
            }
          };
        }
      }

      main.querySelectorAll('[data-anchor]').forEach((b) => {
        b.onclick = async () => {
          const anchor = b.dataset.anchor;
          const anchorIdx = Number(b.dataset.anchorIdx || 0);
          clickLockUntil = Date.now() + 650;
          lastActiveIdx = anchorIdx;
          main.querySelectorAll('[data-anchor]').forEach((x) => x.classList.toggle('active', x === b));
          scrollAnchorTabIntoView(b);
          if (isBookMode && jumpToBookPage) {
            jumpToBookPage(anchorIdx, true);
            document.getElementById('studyBookTrack')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            return;
          }
          let t = document.getElementById(anchor);
          if (!t && HB.state.readerMode === 'quick' && !topic.isScript && !topic.isSymptom) {
            HB.state.readerMode = 'full';
            await HB.views.renderTopic(topicId);
            t = document.getElementById(anchor);
          }
          if (t) {
            const card = t.closest('.reader-sec-card');
            const secBody = card?.querySelector('.reader-sec-body');
            if (card && secBody && card.classList.contains('is-collapsed')) {
              card.classList.remove('is-collapsed');
              secBody.hidden = false;
              t.setAttribute('aria-expanded', 'true');
            }
            t.scrollIntoView({ behavior: 'smooth', block: 'start' });
            t.classList.add('jump-highlight');
          }
        };
      });
      main.querySelectorAll('.reader-sec-head.is-collapsible').forEach((btn) => {
        btn.onclick = () => {
          const card = btn.closest('.reader-sec-card');
          const secBody = card?.querySelector('.reader-sec-body');
          if (!card || !secBody) return;
          const willCollapse = !card.classList.contains('is-collapsed');
          card.classList.toggle('is-collapsed', willCollapse);
          secBody.hidden = willCollapse;
          btn.setAttribute('aria-expanded', willCollapse ? 'false' : 'true');
          HB.haptic('light');
        };
      });
      const togAllBtn = document.getElementById('btnToggleAllSecs');
      if (togAllBtn) {
        let allExpanded = false;
        togAllBtn.onclick = () => {
          allExpanded = !allExpanded;
          main.querySelectorAll('.reader-sec-card[data-sec-default]').forEach((card) => {
            const headBtn = card.querySelector('.reader-sec-head.is-collapsible');
            const secBody = card.querySelector('.reader-sec-body');
            if (!headBtn || !secBody) return;
            const open = allExpanded || card.dataset.secDefault === '1';
            card.classList.toggle('is-collapsed', !open);
            secBody.hidden = !open;
            headBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
          });
          togAllBtn.textContent = allExpanded ? '仅看核心' : '全部展开';
          HB.haptic('light');
        };
      }
      main.querySelectorAll('[data-wtab-btn]').forEach((btn) => {
        btn.onclick = () => {
          const [gid, kStr] = btn.dataset.wtabBtn.split(':');
          const grp = main.querySelector(`[data-wtab-group="${gid}"]`);
          if (!grp) return;
          grp.querySelectorAll('[data-wtab-btn]').forEach((b) => b.classList.toggle('active', b === btn));
          grp.querySelectorAll('[data-wtab-pane]').forEach((p) => {
            p.hidden = p.dataset.wtabPane !== `${gid}:${kStr}`;
          });
          HB.haptic('light');
        };
      });

      const fabBtn = document.getElementById('topicFabBtn');
      const dockEl = document.getElementById('topicToolDock');
      const maskEl = document.getElementById('topicToolMask');
      const closeDock = () => {
        if (dockEl) dockEl.hidden = true;
        if (maskEl) maskEl.hidden = true;
        if (fabBtn) fabBtn.setAttribute('aria-expanded', 'false');
      };
      if (fabBtn && dockEl && maskEl) {
        fabBtn.onclick = () => {
          const willOpen = dockEl.hidden;
          dockEl.hidden = !willOpen;
          maskEl.hidden = !willOpen;
          fabBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        };
        maskEl.onclick = closeDock;
        const closeBtn = document.getElementById('btnCloseToolDock');
        if (closeBtn) closeBtn.onclick = closeDock;
      }

      main.querySelectorAll('[data-open-calc]').forEach((b) => {
        b.onclick = () => { closeDock(); HB.openQuickCalcModal(b.dataset.openCalc); };
      });
      main.querySelectorAll('[data-open-drug]').forEach((b) => {
        b.onclick = () => { closeDock(); HB.openQuickDrugModal(b.dataset.openDrug); };
      });
      main.querySelectorAll('[data-open-script]').forEach((b) => {
        b.onclick = () => { closeDock(); HB.navigate(`#/topic/${encodeURIComponent(b.dataset.openScript)}`); };
      });

      const stBtn = document.getElementById('btnScriptTimer');
      if (stBtn) stBtn.onclick = () => HB.startCountdownTimer(topic.timerMinutes, topic.timerLabel || topic.title, topic.timerLoop, { patient: activePt || null, patientId: activePt ? activePt.id : '' });
      const swPtBtn = document.getElementById('btnScriptSwitchPt');
      if (swPtBtn) {
        swPtBtn.onclick = () => HB.openPatientPickerModal({
          title: '切换抢救联动患者',
          allowUnlink: true,
          onSelect: () => HB.views.renderTopic(topicId),
        });
      }

      const syncBtn = document.getElementById('btnSyncScriptPt');
      if (syncBtn && activePt) {
        syncBtn.onclick = () => {
          const chk = HB.state.checklists?.[topic.id] || {};
          const clBlock = (topic.blocks || []).find((b) => b.type === 'checklist');
          const doneTexts = [];
          if (clBlock) {
            (clBlock.items || []).forEach((it, idx) => {
              if (chk[idx]) doneTexts.push(`[${chk[idx]}] ${it.html.replace(/<[^>]+>/g, '').slice(0, 60)}`);
            });
          }
          const summary = doneTexts.length ? doneTexts.join('；') : `已按『${topic.title}』流程完成急诊处置`;
          HB.openQuickOrderModal(summary, topic.title, 'rescue');
        };
      }

      main.querySelectorAll('.oncall-step').forEach((li) => {
        li.onclick = () => {
          HB.haptic('medium');
          const idx = li.dataset.chkIdx;
          const map = HB.state.checklists[topic.id] || {};
          if (map[idx]) delete map[idx];
          else map[idx] = HB.nowDateTime().slice(11);
          HB.state.checklists[topic.id] = map;
          HB.saveState();
          HB.views.renderTopic(topicId);
        };
      });

      if (!isBookMode) {
        mountPathwayWidgets(main, activeBlocks);
        mountScorecardWidgets(main, activeBlocks);
        bindWideTables(main);
        main.querySelectorAll('.hb-figure').forEach((fig) => {
          fig.onclick = () => HB.lightbox.openImage(fig.dataset.zoomSrc, fig.querySelector('figcaption')?.textContent || topic.title);
        });
        bindFlowchartsInScope(main, topic);
      }
    } catch (e) {
      main.innerHTML = `<div class="empty-state">加载失败：${HB.escapeHtml(e.message)}</div>`;
    }
  };

  /* ==========================================================================
     Tab 4：药库
     ========================================================================== */
  HB.views.renderDrugs = function renderDrugs() {
    HB.setTopNav({ title: '药库', showBack: false });
    const subTab = HB.state.drugSubTab || 'chapters';
    const stdOrder = Boolean(HB.state.drugStdOrder);
    const activePt = HB.getActivePatient();
    const activePts = (HB.patientsRepo.list() || []).filter((p) => !p.archived);
    const egfrInfo = HB.getPatientLatestEgfr(activePt);
    const latestEgfr = egfrInfo.value;
    const egfrDisplayStr = Number.isFinite(latestEgfr) ? `eGFR ${latestEgfr}${egfrInfo.estimated ? '（估算）' : ''}` : '待录肾功';
    const activeWt = activePt?.weight ? parseFloat(activePt.weight) : null;
    const query = (HB.state.drugQuery || '').trim().toLowerCase();

    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="ios-search-bar">
        ${HB.ico('search', 17)}
        <input id="drugSearchInp" type="search" placeholder="搜索药名、英文名、调量或禁忌" value="${HB.escapeHtml(HB.state.drugQuery || '')}">
        <button class="search-clear-btn" id="btnDrugClr" type="button" ${query ? '' : 'hidden'}>✕</button>
      </div>

      ${activePt ? `
      <div class="pt-link-bar">
        <div class="pt-link-main" id="btnDrugPtInfo" style="cursor:pointer">
          <span class="row-icon tone-teal" style="width:28px;height:28px;border-radius:8px">${HB.ico('user', 14)}</span>
          <div style="min-width:0;flex:1">
            <div class="pt-link-title">联动 · ${HB.escapeHtml(activePt.bed)} ${HB.escapeHtml(activePt.name)}</div>
            <div class="pt-link-sub">${egfrDisplayStr}${Number.isFinite(activeWt) ? ` · ${activeWt}kg` : ''}</div>
          </div>
        </div>
        <div class="pt-link-actions">
          ${subTab !== 'safety' ? '<button class="table-switch-btn" id="btnDrugPtSafety" type="button">eGFR</button>' : ''}
          <button class="table-switch-btn" id="btnDrugPtSwitch" type="button">切换</button>
        </div>
      </div>` : (activePts.length ? `
      <div class="pt-link-bar is-unlinked">
        <div class="pt-link-main">
          <span class="row-icon tone-stone" style="width:26px;height:26px;border-radius:8px">${HB.ico('user', 13)}</span>
          <span class="pt-link-sub">未联动患者（通用参考）</span>
        </div>
        <button class="table-switch-btn" id="btnDrugPtSwitch" type="button">选择联动</button>
      </div>` : '')}

      <div class="segmented">
        <button class="seg-btn ${subTab === 'chapters' ? 'active' : ''}" data-drugsub="chapters" type="button">药理分类</button>
        <button class="seg-btn ${subTab === 'pumps' ? 'active' : ''}" data-drugsub="pumps" type="button">微泵</button>
        <button class="seg-btn ${subTab === 'safety' ? 'active' : ''}" data-drugsub="safety" type="button">安全</button>
      </div>

      <div id="drugBody"></div>
    `;

    const sInp = document.getElementById('drugSearchInp');
    const clrBtn = document.getElementById('btnDrugClr');
    sInp.oninput = (e) => {
      HB.state.drugQuery = e.target.value;
      if (clrBtn) clrBtn.hidden = !e.target.value.trim();
      renderDrugBody();
    };
    if (clrBtn) {
      clrBtn.onclick = () => {
        HB.state.drugQuery = '';
        sInp.value = '';
        clrBtn.hidden = true;
        renderDrugBody();
        sInp.focus();
      };
    }
    const ptSafetyBtn = document.getElementById('btnDrugPtSafety');
    if (ptSafetyBtn) ptSafetyBtn.onclick = () => { HB.state.drugSubTab = 'safety'; HB.views.renderDrugs(); };
    const ptInfoBtn = document.getElementById('btnDrugPtInfo');
    if (ptInfoBtn && activePt) {
      ptInfoBtn.onclick = () => {
        HB.openPatientPickerModal({
          title: '切换药库联动患者',
          allowUnlink: true,
          onSelect: () => HB.views.renderDrugs(),
        });
      };
    }
    const ptSwitchBtn = document.getElementById('btnDrugPtSwitch');
    if (ptSwitchBtn) {
      ptSwitchBtn.onclick = () => {
        HB.openPatientPickerModal({
          title: '切换药库联动患者',
          allowUnlink: true,
          onSelect: () => HB.views.renderDrugs(),
        });
      };
    }
    main.querySelectorAll('[data-drugsub]').forEach((b) => {
      b.onclick = () => { HB.state.drugSubTab = b.dataset.drugsub; HB.views.renderDrugs(); };
    });

    function renderDrugCard(d) {
      return buildDrugCardHtml(d, latestEgfr);
    }

    function openNrdlDrugModal(nd) {
      const reg = HB.parseDrugStartRegimen(nd);
      const { guide, matchedKey } = HB.resolveAtcClassGuide(nd);
      const { exactMatches, repMatches } = HB.findRelatedCuratedDrugs(nd, guide);
      const { routeSummary, formTips } = HB.inferDrugRouteAndFormTips(nd);
      const { ddis, sadmans } = HB.matchDrugSafetySignals(nd, guide);
      const ybCls = nd.ybClass === '甲' ? 'pill-done' : nd.ybClass === '国谈' ? 'pill-danger' : nd.ybClass === '竞价' ? 'pill-todo' : 'pill-id';
      const isTraditional = matchedKey === 'XV09G' || matchedKey === 'NONE';
      const renalEval = HB.evaluateDrugRenalRisk(nd, latestEgfr);
      const renalFlag = guide?.renalFlag || 'ok';
      const renalBadgeText = renalEval.label;
      const renalRowCls = renalFlag === 'avoid_severe' ? 'avoid' : renalFlag === 'ok' ? 'ok' : 'adjust';
      const egfrEstTag = egfrInfo.estimated ? '（估算）' : '';
      let ptEgfrBannerHtml = '';
      if (activePt && Number.isFinite(latestEgfr)) {
        const cls = renalEval.level === 'avoid' ? 'is-danger' : renalEval.level === 'ok' ? 'is-ok' : '';
        const headText = renalEval.level === 'avoid'
          ? '✕ 联动患者肾功高危提醒'
          : renalEval.level === 'adjust'
            ? '◆ 联动患者肾功调量提醒'
            : renalEval.level === 'caution'
              ? '◆ 联动患者肾功关注提醒'
              : '✓ 联动患者肾功已核查';
        ptEgfrBannerHtml = `
          <div class="nrdl-egfr-alert ${cls}">
            <strong>${headText}</strong>：${HB.escapeHtml(activePt.bed)} ${HB.escapeHtml(activePt.name)} · eGFR <strong>${latestEgfr}</strong>${egfrEstTag} · ${HB.escapeHtml(renalBadgeText)}<div style="margin-top:2px;opacity:0.92">${HB.escapeHtml(renalEval.level === 'ok' ? '本类在该 eGFR 分档常规多免调，开立仍请核对单药法定说明书。' : renalEval.detail)}</div>
          </div>`;
      } else if (activePt) {
        ptEgfrBannerHtml = `
          <div class="nrdl-egfr-alert is-neutral">
            <span>已联动 ${HB.escapeHtml(activePt.bed)} ${HB.escapeHtml(activePt.name)}，暂无 eGFR 或肌酐记录（待录肾功后自动分档警示）</span>
            <button type="button" class="nrdl-egfr-inline-btn" id="btnNrdlGoEgfr">录检验/估算 ›</button>
          </div>`;
      } else {
        ptEgfrBannerHtml = `
          <div class="nrdl-egfr-alert is-neutral">
            <span>未联动患者（通用参考）。联动患者后可自动按 eGFR 分档提醒。</span>
            ${activePts.length ? '<button type="button" class="nrdl-egfr-inline-btn" id="btnNrdlPickPt">选择联动 ›</button>' : ''}
          </div>`;
      }

      HB.modal.open(nd.name, `
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
          ${nd.ybClass ? `<span class="pill ${ybCls}">${HB.escapeHtml(nd.ybClass)}</span>` : ''}
          ${nd.atc ? `<span class="pill pill-meta">${HB.escapeHtml(nd.atc)}</span>` : ''}
          <span class="pill ${isTraditional ? 'pill-todo' : 'pill-id'}">${isTraditional ? '中成药/民族药参考' : '类属说明书'}</span>
        </div>

        ${exactMatches.length ? `
          <div class="nrdl-curated-jump">
            <div class="nrdl-curated-jump-title">✓ 已收录单药精编专论（含精确剂量、eGFR 5 档调量与医嘱模板）</div>
            <div class="chip-row" style="margin:6px 0 0">
              ${exactMatches.map((d) => `<button class="chip active" data-nrdl-jump-drug="${HB.escapeHtml(d.id)}" type="button">查看精编 · ${HB.escapeHtml(drugChipName(d))} ›</button>`).join('')}
            </div>
          </div>
        ` : ''}

        ${ptEgfrBannerHtml}

        <div class="card">
          <div style="font-size:calc(13px * var(--hb-font-scale,1));line-height:1.58">
            <div><strong>剂型归类</strong>：${HB.escapeHtml((nd.forms || []).join('、') || '见单药法定说明书')}</div>
            <div style="margin-top:4px"><strong>常见给药途径</strong>：${HB.escapeHtml(routeSummary)}</div>
            <div style="margin-top:4px;color:var(--hb-muted);font-size:calc(12px * var(--hb-font-scale,1))">具体剂量、规格与给药频次须以单药法定说明书核定（此处不显示统一占位频次）。</div>
            ${formTips.length ? `<ul class="nrdl-form-tips">${formTips.map((t) => `<li>${HB.escapeHtml(t)}</li>`).join('')}</ul>` : ''}
            ${nd.note ? `<div style="margin-top:7px;padding-top:6px;border-top:0.5px solid var(--hb-sep);color:var(--hb-warn-title)"><strong>医保支付 / 使用限定</strong>：${HB.escapeHtml(nd.note)}</div>` : ''}
          </div>
        </div>

        ${guide ? `
          <div class="nrdl-scope-banner">
            <div class="nrdl-scope-title">${isTraditional ? '分类临床参考' : 'ATC 类属参考'} · ${HB.escapeHtml(guide.title)}${matchedKey ? `（${HB.escapeHtml(matchedKey)}）` : ''}</div>
            <div class="nrdl-scope-sub">${HB.escapeHtml(HB.atcClassGuides?.scopeNotice || '类属临床参考仅用于床旁核查框架与安全防雷，具体单药剂量请核对法定说明书。')}</div>
          </div>

          <div class="drug-kv-list">
            <div class="drug-kv-row"><div class="drug-kv-k">药理机制</div><div class="drug-kv-v">${HB.escapeHtml(guide.mechanism)}</div></div>
            <div class="drug-kv-row"><div class="drug-kv-k">核心适应症</div><div class="drug-kv-v">${HB.escapeHtml(guide.indications)}</div></div>
            <div class="drug-kv-row"><div class="drug-kv-k">用法与给药要点</div><div class="drug-kv-v">${HB.escapeHtml(guide.usageTips)}</div></div>
            <div class="drug-kv-row"><div class="drug-kv-k">不良反应与监测</div><div class="drug-kv-v">${HB.escapeHtml(guide.adverseReactions)}<div style="margin-top:3px;color:var(--hb-muted)"><strong>建议监测</strong>：${HB.escapeHtml(guide.monitoring)}</div></div></div>
            <div class="drug-kv-row"><div class="drug-kv-k">药物相互作用</div><div class="drug-kv-v">${HB.escapeHtml(guide.interactions)}</div></div>
          </div>

          <div class="drug-note-danger"><strong>▲ 禁忌与警示</strong>：${HB.escapeHtml(guide.contraindications)}</div>

          <div style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:600;color:var(--hb-muted);margin-top:10px">eGFR 类属分档参考${Number.isFinite(latestEgfr) ? ` · 当前 ${latestEgfr}${egfrEstTag}` : ''}</div>
          <div class="renal-list">
            ${renalEval.bands.map((b, i) => `
              <div class="renal-row ${b.cls} ${i === renalEval.bandIdx ? 'is-current' : ''}">
                <span class="renal-badge">${bandMark(b.cls)} ${b.lbl}</span>
                <span class="renal-desc">${HB.escapeHtml(b.desc)}</span>
              </div>
            `).join('')}
          </div>

          <div style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:600;color:var(--hb-muted);margin-top:10px">特殊人群参考</div>
          <div class="renal-list">
            <div class="renal-row ${renalRowCls}">
              <span class="renal-badge">${HB.escapeHtml(renalBadgeText.split(' ')[0])} 肾功能</span>
              <span class="renal-desc">${HB.escapeHtml(guide.renal)}</span>
            </div>
            <div class="renal-row ok">
              <span class="renal-badge">肝功能</span>
              <span class="renal-desc">${HB.escapeHtml(guide.hepatic)}</span>
            </div>
            <div class="renal-row ok">
              <span class="renal-badge">妊娠/哺乳</span>
              <span class="renal-desc">${HB.escapeHtml(guide.pregnancy)}</span>
            </div>
          </div>
        ` : ''}

        ${sadmans.length ? `
          <div class="drug-tpl-wrap">
            <div class="drug-tpl-lbl">SADMANS 病假 / 围术期停药联动</div>
            ${sadmans.map((m) => `
              <div class="nrdl-safety-card is-warn">
                <div class="nrdl-safety-title">◆ ${HB.escapeHtml(m.letter)} · ${HB.escapeHtml(m.class)}</div>
                <div class="nrdl-safety-body">${HB.escapeHtml(m.action)}（风险：${HB.escapeHtml(m.risk)}）</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${ddis.length ? `
          <div class="drug-tpl-wrap">
            <div class="drug-tpl-lbl">关联高危药物相互作用 · ${ddis.length} 组</div>
            ${ddis.map((x) => `
              <div class="nrdl-safety-card ${x.severity === 'danger' ? 'is-danger' : 'is-warn'}">
                <div class="nrdl-safety-title">${x.severity === 'danger' ? '▲ 禁用' : '◆ 谨慎'} · ${HB.escapeHtml(x.title)}</div>
                <div class="nrdl-safety-body">风险：${HB.escapeHtml(x.risk)}<br>对策：${HB.escapeHtml(x.action)}</div>
              </div>
            `).join('')}
          </div>
        ` : ''}

        ${repMatches.length ? `
          <div class="drug-tpl-wrap">
            <div class="drug-tpl-lbl">同类精编代表药（可一键查看详细剂量与 eGFR 5 档）</div>
            <div class="chip-row" style="margin:5px 0 0">
              ${repMatches.map((d) => `<button class="chip drug-tpl-chip" data-nrdl-jump-drug="${HB.escapeHtml(d.id)}" type="button">${HB.escapeHtml(drugChipName(d))} ›</button>`).join('')}
            </div>
          </div>
        ` : ''}

        ${guide?.sources?.length ? `
          <div class="drug-src-wrap">
            <div class="drug-tpl-lbl">循证来源</div>
            <div class="chip-row" style="margin:5px 0 0">
              ${guide.sources.map((sid) => `<button class="source-pill drug-src-pill" data-nrdl-src="${HB.escapeHtml(sid)}" type="button">${HB.escapeHtml(HB.formatSourcePill(sid))}</button>`).join('')}
            </div>
          </div>
        ` : ''}

        <div style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin:10px 0 12px">目录来源：国家基本医疗保险药品目录（2026年版 · 依《中国药典》2025年版校名）。</div>
        <button class="primary-btn" id="btnNrdlToOrder" type="button" style="width:100%">+ 写入患者医嘱</button>
      `, (body) => {
        const pickPtBtn = body.querySelector('#btnNrdlPickPt');
        if (pickPtBtn) {
          pickPtBtn.onclick = () => {
            HB.openPatientPickerModal({
              title: '选择联动患者（按 eGFR 预警）',
              allowUnlink: true,
              onSelect: () => {
                HB.views.renderDrugs();
                // 延迟重开本药弹窗以实时反映新联动患者的 eGFR
                setTimeout(() => HB.views.renderDrugs() || undefined, 0);
                setTimeout(() => {
                  const row = document.querySelector(`[data-nrdl-id="${CSS.escape(nd.id)}"]`);
                  if (row) row.click();
                  else {
                    HB.modal.close();
                    HB.views.renderDrugs();
                  }
                }, 40);
              },
            });
          };
        }
        const goEgfrBtn = body.querySelector('#btnNrdlGoEgfr');
        if (goEgfrBtn) {
          goEgfrBtn.onclick = () => {
            HB.modal.close();
            HB.navigate('#/tools?calc=egfr');
          };
        }
        body.querySelectorAll('[data-nrdl-jump-drug]').forEach((b) => {
          b.onclick = () => {
            HB.modal.close();
            HB.openQuickDrugModal(b.dataset.nrdlJumpDrug);
          };
        });
        body.querySelectorAll('[data-nrdl-src]').forEach((b) => {
          b.onclick = () => HB.openEvidenceModal(b.dataset.nrdlSrc, 1, nd.name);
        });
        const ordBtn = document.getElementById('btnNrdlToOrder');
        if (ordBtn) {
          ordBtn.onclick = () => {
            HB.modal.close();
            HB.openQuickOrderModal(nd.name, '核对单药法定说明书', 'long', {
              itemName: nd.name,
              route: reg.route,
              freq: reg.freq,
            });
          };
        }
      });
    }

    function renderNrdlRowHtml(nd) {
      const ybCls = nd.ybClass === '甲' ? 'pill-done' : nd.ybClass === '国谈' ? 'pill-danger' : nd.ybClass === '竞价' ? 'pill-todo' : 'pill-id';
      const { guide } = HB.resolveAtcClassGuide(nd);
      const { exactMatches } = HB.findRelatedCuratedDrugs(nd, guide);
      const renalEval = HB.evaluateDrugRenalRisk(nd, latestEgfr);
      const renalTag = Number.isFinite(latestEgfr) && latestEgfr < 60
        ? (renalEval.level === 'avoid'
          ? '<span class="pill pill-danger">✕ 肾损高危</span>'
          : renalEval.level === 'adjust'
            ? '<span class="pill pill-todo">◆ 肾功调量</span>'
            : (renalEval.level === 'caution' && latestEgfr < 45
              ? '<span class="pill pill-todo">◆ 肾功关注</span>'
              : ''))
        : '';
      const subLabel = [nd.atc, guide?.title || nd.category, (nd.forms || []).slice(0, 2).join('/')].filter(Boolean).join(' · ');
      return `
        <div class="nrdl-row" data-nrdl-id="${HB.escapeHtml(nd.id)}">
          <div style="flex:1;min-width:0">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <span class="nrdl-name">${HB.escapeHtml(nd.name)}</span>
              ${nd.ybClass ? `<span class="pill ${ybCls}">${HB.escapeHtml(nd.ybClass)}</span>` : ''}
              ${exactMatches.length ? '<span class="pill pill-done">含精编</span>' : ''}
              ${renalTag}
            </div>
            <div class="nrdl-sub">${HB.escapeHtml(subLabel)}</div>
          </div>
          <span class="row-chev">${HB.ico('chevron', 15)}</span>
        </div>
      `;
    }

    function bindNrdlRows(scope, pool) {
      const map = new Map(pool.map((x) => [x.id, x]));
      scope.querySelectorAll('[data-nrdl-id]').forEach((el) => {
        el.onclick = () => {
          const nd = map.get(el.dataset.nrdlId);
          if (nd) openNrdlDrugModal(nd);
        };
      });
    }

    function renderDrugBody() {
      const q = (HB.state.drugQuery || '').trim().toLowerCase();
      const bodyEl = document.getElementById('drugBody');
      const allDrugs = HB.drugCatalog?.drugs || [];
      const officialDrugs = (HB.nrdlDrugList || []).filter((x) => x._officialCatalog);

      if (q) {
        const hits = allDrugs.filter((d) => `${d.name} ${d.enName} ${d.subclass} ${d.mechanism || ''} ${d.indications || ''} ${d.dosage} ${d.pk || ''} ${d.adverseReactions || ''} ${d.ddi || ''} ${d.monitoring || ''} ${d.pearls} ${d.contraindications}`.toLowerCase().includes(q));
        const offHits = officialDrugs.filter((nd) => nd._lc && nd._lc.includes(q));
        bodyEl.innerHTML = `
          <div class="sec-label">精编专论匹配 · ${hits.length} 项</div>
          ${hits.map(renderDrugCard).join('')}
          ${offHits.length ? `
            <div class="sec-label">2026 国家医保/中国药典西药匹配 · ${offHits.length} 项${offHits.length > 40 ? '（显示前 40）' : ''}</div>
            <div class="ios-group">${offHits.slice(0, 40).map(renderNrdlRowHtml).join('')}</div>
          ` : ''}
          ${!hits.length && !offHits.length ? '<div class="empty-state">未找到匹配药物</div>' : ''}
        `;
        bindDrugActions(bodyEl);
        bindNrdlRows(bodyEl, offHits);
        return;
      }

      if (subTab === 'chapters') {
        const chaps = HB.sortDrugChaptersForUser(stdOrder);
        const selChap = HB.state.drugSelChap || '';
        const listDrugs = selChap ? allDrugs.filter((d) => d.chapter === selChap) : [];
        const chapOfficial = selChap ? officialDrugs.filter((d) => d.chapter === selChap) : [];
        const showNrdl = Boolean(HB.state.drugShowNrdl);
        const subclasses = Array.from(new Set(listDrugs.map((d) => d.subclass).filter(Boolean)));
        const subFilter = subclasses.includes(HB.state.drugSubFilter) ? HB.state.drugSubFilter : '';
        const visibleDrugs = subFilter ? listDrugs.filter((d) => d.subclass === subFilter) : listDrugs;
        const expandAllDrugs = Boolean(HB.state.drugExpandAll);
        const egfrKey = Number.isFinite(latestEgfr)
          ? (latestEgfr < 15 ? 'lt15' : latestEgfr < 30 ? 'lt30' : latestEgfr < 45 ? 'lt45' : latestEgfr < 60 ? 'lt60' : '')
          : '';

        const mechCollapsed = Boolean(HB.state.drugMechCollapsed);
        const chapMechSvg = selChap && typeof HB.renderChapterMechSvg === 'function' ? HB.renderChapterMechSvg(selChap) : '';

        bodyEl.innerHTML = `
          <div class="sec-head-row">
            <span class="sec-label">${selChap ? chaps.find((c) => c.id === selChap)?.title || '章节详情' : `12 大药理章节 · 精编 ${allDrugs.length} + 国家目录 ${officialDrugs.length}`}</span>
            ${selChap
              ? '<button class="table-switch-btn" id="btnBackAllChaps" type="button">返回全部分类</button>'
              : `<div style="display:flex;gap:6px;flex-shrink:0"><button class="table-switch-btn" id="btnOpenMechAtlas" type="button">机制全景</button><button class="table-switch-btn" id="btnToggleStdOrder" type="button">${stdOrder ? '切按专业置顶' : '切教材顺序'}</button></div>`}
          </div>
          ${!selChap ? `
            <div class="ios-group">
              ${chaps.map((ch) => {
                const cnt = allDrugs.filter((d) => d.chapter === ch.id).length;
                const offCnt = officialDrugs.filter((d) => d.chapter === ch.id).length;
                return `
                  <div class="ios-row" data-open-dchap="${ch.id}">
                    <span class="row-icon" style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:700">${HB.escapeHtml(ch.number)}</span>
                    <div class="row-body">
                      <div class="row-title">${HB.escapeHtml(ch.title)}</div>
                      <div class="row-sub">${HB.escapeHtml((ch.subclasses || []).join(' · '))}</div>
                    </div>
                    <span class="row-right">
                      <span>${cnt}${offCnt ? ` + ${offCnt}` : ''}</span>
                      <span class="row-chev">${HB.ico('chevron', 16)}</span>
                    </span>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            ${chapMechSvg ? `
              <div class="mech-card">
                <div class="mech-head">
                  <span class="mech-head-title">${HB.ico('gitBranch', 14)} 本章药物机制全景图</span>
                  <div style="display:flex;gap:5px;flex-shrink:0">
                    <button class="table-switch-btn" id="btnChapMechFs" type="button">${HB.ico('rotate', 11)} 全屏</button>
                    <button class="table-switch-btn" id="btnChapMechTog" type="button">${mechCollapsed ? '展开' : '收起'}</button>
                  </div>
                </div>
                <div class="mech-svg-scroll" ${mechCollapsed ? 'hidden' : ''}>
                  ${chapMechSvg}
                </div>
              </div>
            ` : ''}
            ${subclasses.length > 1 ? `
              <div class="subtab-row">
                <div class="subtab-bar">
                  <button class="subtab-btn ${!subFilter ? 'active' : ''}" data-dsubfilt="" type="button">全部 (${listDrugs.length})</button>
                  ${subclasses.map((sc) => `<button class="subtab-btn ${subFilter === sc ? 'active' : ''}" data-dsubfilt="${HB.escapeHtml(sc)}" type="button">${HB.escapeHtml(sc)}</button>`).join('')}
                </div>
                <button class="quick-toggle-all-btn" id="btnDrugExpandAll" type="button" style="flex-shrink:0">${expandAllDrugs ? '收起其余' : '展开全部'}</button>
              </div>
            ` : ''}
            ${chapOfficial.length ? `
              <div class="accordion-card" style="margin:0 0 10px">
                <button class="accordion-head" id="btnToggleNrdlList" type="button">
                  <span>2026 国家医保/中国药典西药目录 · ${chapOfficial.length} 种</span>
                  <span>${showNrdl ? '▲' : '▾'}</span>
                </button>
                <div class="accordion-body" style="padding:0" ${showNrdl ? '' : 'hidden'}>
                  ${chapOfficial.map(renderNrdlRowHtml).join('')}
                </div>
              </div>
            ` : ''}
            ${visibleDrugs.map((d, idx) => {
              const isOpen = expandAllDrugs || idx === 0;
              const flag = egfrKey ? (d.renalFlags?.[egfrKey] || 'ok') : '';
              const flagBadge = flag === 'avoid' ? '<span class="pill pill-danger">✕ 禁用</span>' : flag === 'adjust' ? '<span class="pill pill-todo">◆ 减量</span>' : '';
              return `
                <div class="drug-sum-card">
                  <div class="drug-sum-head" data-tog-drug="${idx}">
                    <div style="flex:1;min-width:0">
                      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                        <span style="font-size:calc(15.5px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-ink-strong)">${HB.escapeHtml(d.name)}</span>
                        ${flagBadge}
                      </div>
                      <div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-blue);font-weight:600;margin-top:2px">${HB.escapeHtml(d.enName)} · ${HB.escapeHtml(d.subclass)}</div>
                      <div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${HB.escapeHtml(d.dosage)}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                      <button class="primary-btn xs" data-add-drug-order="${HB.escapeHtml(d.id)}" type="button">+ 医嘱</button>
                      <span class="row-chev">${HB.ico('chevronDown', 16)}</span>
                    </div>
                  </div>
                  <div class="drug-sum-body" id="drugBody_${idx}" ${isOpen ? '' : 'hidden'}>
                    ${buildDrugCardHtml(d, latestEgfr, { flat: true, hideHeader: true })}
                  </div>
                </div>
              `;
            }).join('')}
          `}
        `;
        const togBtn = document.getElementById('btnToggleStdOrder');
        if (togBtn) togBtn.onclick = () => { HB.state.drugStdOrder = !stdOrder; renderDrugBody(); };
        const atlasBtn = document.getElementById('btnOpenMechAtlas');
        if (atlasBtn && typeof HB.openDrugMechFullscreen === 'function') {
          atlasBtn.onclick = () => HB.openDrugMechFullscreen(chaps[0]?.id || 'ch01');
        }
        const chapMechFs = document.getElementById('btnChapMechFs');
        if (chapMechFs && typeof HB.openDrugMechFullscreen === 'function') {
          chapMechFs.onclick = () => HB.openDrugMechFullscreen(selChap);
        }
        const chapMechTog = document.getElementById('btnChapMechTog');
        if (chapMechTog) {
          chapMechTog.onclick = () => {
            HB.state.drugMechCollapsed = !mechCollapsed;
            HB.saveState();
            renderDrugBody();
          };
        }
        bodyEl.querySelectorAll('[data-mech-drug]').forEach((node) => {
          node.onclick = () => HB.openQuickDrugModal(node.dataset.mechDrug);
        });
        const backBtn = document.getElementById('btnBackAllChaps');
        if (backBtn) backBtn.onclick = () => { HB.state.drugSelChap = ''; HB.state.drugSubFilter = ''; HB.state.drugShowNrdl = false; renderDrugBody(); window.scrollTo(0, 0); };
        const nrdlBtn = document.getElementById('btnToggleNrdlList');
        if (nrdlBtn) nrdlBtn.onclick = () => { HB.state.drugShowNrdl = !showNrdl; renderDrugBody(); };
        bindNrdlRows(bodyEl, chapOfficial);
        bodyEl.querySelectorAll('[data-open-dchap]').forEach((el) => {
          el.onclick = () => { HB.state.drugSelChap = el.dataset.openDchap; HB.state.drugSubFilter = ''; renderDrugBody(); window.scrollTo(0, 0); };
        });
        bodyEl.querySelectorAll('[data-dsubfilt]').forEach((b) => {
          b.onclick = () => { HB.state.drugSubFilter = b.dataset.dsubfilt; renderDrugBody(); };
        });
        const expAllBtn = document.getElementById('btnDrugExpandAll');
        if (expAllBtn) expAllBtn.onclick = () => { HB.state.drugExpandAll = !expandAllDrugs; renderDrugBody(); };
        bodyEl.querySelectorAll('[data-tog-drug]').forEach((hd) => {
          hd.onclick = (ev) => {
            if (ev.target.closest('button')) return;
            const bd = document.getElementById(`drugBody_${hd.dataset.togDrug}`);
            if (bd) bd.hidden = !bd.hidden;
            HB.haptic('light');
          };
        });
      } else if (subTab === 'pumps') {
        const pumps = HB.pumpsDoc?.pumps || [];
        const wt = Number.isFinite(activeWt) && activeWt > 0 ? activeWt : Number(HB.state.pumpBenchWt || 65);
        bodyEl.innerHTML = `
          <div class="card" style="padding:10px 14px">
            <div class="inp-row" style="padding:2px 0">
              <span class="inp-lbl">计算体重 · kg</span>
              <input class="inp-box" id="inpPumpWt" type="number" value="${wt}">
            </div>
          </div>
          ${pumps.map((p, idx) => {
            const ugPerMl = (p.defaultMg * 1000) / p.defaultMl;
            let rate = 0;
            if (p.unitType === 'ug_kg_min') rate = (p.defaultDose * 60 * wt) / ugPerMl;
            else if (p.unitType === 'ug_min') rate = (p.defaultDose * 60) / ugPerMl;
            else if (p.unitType === 'mg_min') rate = (p.defaultDose * 60 * 1000) / ugPerMl;
            else if (p.unitType === 'u_kg_h') rate = (p.defaultDose * wt) / (p.defaultMg / p.defaultMl);
            else rate = p.defaultDose / (p.defaultMg / p.defaultMl);
            return `
              <div class="card card-accent-blue">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <span style="font-weight:600;font-size:calc(15.5px * var(--hb-font-scale,1))">${HB.escapeHtml(p.name)}</span>
                  <div style="display:flex;align-items:center;gap:6px">
                    <span class="pill pill-done">${rate.toFixed(1)} mL/h</span>
                    <button class="primary-btn xs" data-pump-order="${idx}:${rate.toFixed(1)}" type="button">+ 医嘱</button>
                  </div>
                </div>
                <div style="font-size:calc(13px * var(--hb-font-scale,1));color:var(--hb-blue);margin-top:5px">配法：${p.defaultMg} + ${p.defaultMl} mL · 常用 ${HB.escapeHtml(p.rangeText)}</div>
                <div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-top:3px">溶媒：${HB.escapeHtml(p.solvent)}</div>
                <div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-danger-title);margin-top:3px">▲ ${HB.escapeHtml(p.lineRule)}</div>
              </div>
            `;
          }).join('')}
        `;
        document.getElementById('inpPumpWt').onchange = (e) => {
          HB.state.pumpBenchWt = parseFloat(e.target.value) || 65;
          renderDrugBody();
        };
        bodyEl.querySelectorAll('[data-pump-order]').forEach((b) => {
          b.onclick = () => {
            const [piStr, rStr] = b.dataset.pumpOrder.split(':');
            const p = pumps[Number(piStr)];
            if (p) HB.openQuickOrderModal(`${p.name} ${p.defaultMg} + ${p.defaultMl} mL 起始 ${rStr} mL/h iv泵入`, `${p.name}微泵`, 'long');
          };
        });
      } else {
        const testEgfr = HB.state.safetyEgfr ?? (Number.isFinite(latestEgfr) ? latestEgfr : 35);
        const tierKey = testEgfr < 15 ? 'lt15' : testEgfr < 30 ? 'lt30' : testEgfr < 45 ? 'lt45' : 'lt60';
        const avoidDrugs = allDrugs.filter((d) => d.renalFlags?.[tierKey] === 'avoid');
        const adjustDrugs = allDrugs.filter((d) => d.renalFlags?.[tierKey] === 'adjust');
        const ddis = HB.ddiDoc?.interactions || [];
        const sad = HB.sadmansDoc?.mnemonic || [];

        const nrdlAvoidGroups = new Map();
        const nrdlAdjustGroups = new Map();
        let nrdlAvoidCount = 0;
        let nrdlAdjustCount = 0;
        const nrdlById = new Map();
        if (testEgfr < 60) {
          for (const nd of officialDrugs) {
            const ev = HB.evaluateDrugRenalRisk(nd, testEgfr);
            if (ev.level !== 'avoid' && ev.level !== 'adjust') continue;
            nrdlById.set(nd.id, nd);
            const gKey = ev.matchedKey || nd.chapter || 'OTHER';
            const targetMap = ev.level === 'avoid' ? nrdlAvoidGroups : nrdlAdjustGroups;
            if (!targetMap.has(gKey)) targetMap.set(gKey, { key: gKey, title: ev.guideTitle || gKey, items: [] });
            targetMap.get(gKey).items.push(nd);
            if (ev.level === 'avoid') nrdlAvoidCount++;
            else nrdlAdjustCount++;
          }
        }
        const renderNrdlSafetyGroups = (groupsMap, isAvoid) => {
          const arr = Array.from(groupsMap.values()).sort((a, b) => b.items.length - a.items.length);
          if (!arr.length) return '<div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted);margin-top:4px">当前 eGFR 分档无该类目录药</div>';
          return arr.map((g) => `
            <details class="safety-nrdl-group">
              <summary>
                <span class="safety-nrdl-sum-title">${isAvoid ? '✕' : '◆'} ${HB.escapeHtml(g.title)} <span style="color:var(--hb-muted);font-weight:500">(${HB.escapeHtml(g.key)})</span></span>
                <span class="pill ${isAvoid ? 'pill-danger' : 'pill-todo'}">${g.items.length} 种</span>
              </summary>
              <div class="safety-nrdl-chips">
                ${g.items.slice(0, 30).map((nd) => `<button class="pill ${isAvoid ? 'pill-danger' : 'pill-todo'}" data-safety-nrdl="${HB.escapeHtml(nd.id)}" type="button" style="cursor:pointer;border:none">${HB.escapeHtml(nd.name)}</button>`).join('')}
                ${g.items.length > 30 ? `<span style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted);align-self:center">另有 ${g.items.length - 30} 种（可回分类搜 ${HB.escapeHtml(g.key)}）</span>` : ''}
              </div>
            </details>
          `).join('');
        };

        bodyEl.innerHTML = `
          <div class="card">
            <div style="font-weight:700;margin-bottom:8px">eGFR 肾损筛查 · ${testEgfr}${Number.isFinite(latestEgfr) && Math.abs(testEgfr - latestEgfr) <= 0.5 && egfrInfo.estimated ? '（估算）' : ''}</div>
            <div class="chip-row" style="margin:0 0 10px">
              ${Number.isFinite(latestEgfr) ? `<button class="chip ${Math.abs(testEgfr - latestEgfr) <= 0.5 ? 'active' : ''}" data-segfr="${latestEgfr}" type="button">患者 ${latestEgfr}${egfrInfo.estimated ? '*' : ''}</button>` : ''}
              ${[75, 50, 35, 22, 10].map((v) => `<button class="chip ${Math.abs(testEgfr - v) <= 6 && !(Number.isFinite(latestEgfr) && Math.abs(testEgfr - latestEgfr) <= 0.5) ? 'active' : ''}" data-segfr="${v}" type="button">${v}</button>`).join('')}
            </div>
            <div style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:600;color:var(--hb-muted);margin-bottom:5px">精编专论（${allDrugs.length} 种）</div>
            <div style="font-size:calc(13px * var(--hb-font-scale,1));margin-bottom:6px"><strong style="color:var(--hb-danger-title)">✕ 禁用 · ${avoidDrugs.length}</strong><div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px">${avoidDrugs.map((d) => `<button class="pill pill-danger" data-safety-drug="${HB.escapeHtml(d.id)}" type="button" style="cursor:pointer;border:none">✕ ${HB.escapeHtml(d.name)}</button>`).join('') || '<span style="color:var(--hb-muted)">无</span>'}</div></div>
            <div style="font-size:calc(13px * var(--hb-font-scale,1));margin-top:8px"><strong style="color:var(--hb-warn-title)">◆ 减量 · ${adjustDrugs.length}</strong><div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:4px">${adjustDrugs.map((d) => `<button class="pill pill-todo" data-safety-drug="${HB.escapeHtml(d.id)}" type="button" style="cursor:pointer;border:none">◆ ${HB.escapeHtml(d.name)}</button>`).join('') || '<span style="color:var(--hb-muted)">无</span>'}</div></div>
          </div>

          <div class="card">
            <div style="font-weight:700;margin-bottom:4px">2026 国家目录 · 类属肾功筛查（eGFR ${testEgfr}）</div>
            <div style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:8px">基于 ATC 类属临床说明书聚合并联动当前 eGFR（共纳入 ${officialDrugs.length} 种目录西药，点击类属可展开单药）。</div>
            ${testEgfr >= 60 ? '<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-ok-title, var(--hb-blue))">✓ 当前 eGFR ≥60，无类属肾损高危/强制调量筛查项。</div>' : `
              <div style="font-size:calc(13px * var(--hb-font-scale,1));margin-bottom:8px">
                <strong style="color:var(--hb-danger-title)">✕ 严重肾损高危类 · ${nrdlAvoidGroups.size} 类 / ${nrdlAvoidCount} 种</strong>
                ${renderNrdlSafetyGroups(nrdlAvoidGroups, true)}
              </div>
              <div style="font-size:calc(13px * var(--hb-font-scale,1));margin-top:10px">
                <strong style="color:var(--hb-warn-title)">◆ 肾损调量类 · ${nrdlAdjustGroups.size} 类 / ${nrdlAdjustCount} 种</strong>
                ${renderNrdlSafetyGroups(nrdlAdjustGroups, false)}
              </div>
            `}
          </div>

          <div class="card card-accent-amber">
            <div style="font-weight:600;color:var(--hb-warn-title);margin-bottom:6px">SADMANS 病假停药原则</div>
            ${sad.map((m) => `<div style="font-size:calc(13px * var(--hb-font-scale,1));margin-bottom:4px"><strong>${m.letter} · ${HB.escapeHtml(m.class)}</strong>：${HB.escapeHtml(m.action)}</div>`).join('')}
            ${HB.sadmansDoc?.contrastPrep ? `<div style="margin-top:8px;padding:8px 10px;background:var(--hb-blue-soft);border-radius:8px;font-size:calc(12.5px * var(--hb-font-scale,1))">${HB.escapeHtml(HB.sadmansDoc.contrastPrep)}</div>` : ''}
          </div>

          <div class="sec-label">高危药物相互作用 · ${ddis.length} 组</div>
          ${ddis.map((x) => `
            <div class="card ${x.severity === 'danger' ? 'card-accent-red' : 'card-accent-amber'}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <span style="font-weight:700;font-size:calc(14.5px * var(--hb-font-scale,1))">${HB.escapeHtml(x.title)}</span>
                <span class="pill ${x.severity === 'danger' ? 'pill-danger' : 'pill-todo'}">${x.severity === 'danger' ? '▲ 禁用' : '◆ 谨慎'}</span>
              </div>
              <div style="font-size:calc(13px * var(--hb-font-scale,1));margin-top:5px;color:var(--hb-danger-title)">风险：${HB.escapeHtml(x.risk)}</div>
              <div style="font-size:calc(13px * var(--hb-font-scale,1));margin-top:3px">对策：${HB.escapeHtml(x.action)}</div>
            </div>
          `).join('')}
        `;
        bodyEl.querySelectorAll('[data-segfr]').forEach((b) => {
          b.onclick = () => { HB.state.safetyEgfr = Number(b.dataset.segfr); renderDrugBody(); };
        });
        bodyEl.querySelectorAll('[data-safety-drug]').forEach((b) => {
          b.onclick = () => HB.openQuickDrugModal(b.dataset.safetyDrug);
        });
        bodyEl.querySelectorAll('[data-safety-nrdl]').forEach((b) => {
          b.onclick = () => {
            const nd = nrdlById.get(b.dataset.safetyNrdl);
            if (nd) openNrdlDrugModal(nd);
          };
        });
      }
      bindDrugActions(bodyEl);
    }

    function bindDrugActions(scope) {
      scope.querySelectorAll('[data-src]').forEach((b) => {
        b.onclick = () => HB.openEvidenceModal(b.dataset.src, 1, '循证来源');
      });
      scope.querySelectorAll('[data-add-drug-order]').forEach((b) => {
        b.onclick = () => {
          const d = HB.drugMap.get(b.dataset.addDrugOrder);
          if (d) openOrderFromMonograph(d);
        };
      });
      scope.querySelectorAll('[data-add-drug-tpl]').forEach((b) => {
        b.onclick = () => {
          const [did, idxStr] = String(b.dataset.addDrugTpl || '').split(':');
          const d = HB.drugMap.get(did);
          const tpl = d && Array.isArray(d.orderTemplates) ? d.orderTemplates[Number(idxStr)] : null;
          if (d && tpl) openOrderFromMonograph(d, tpl);
        };
      });
      scope.querySelectorAll('[data-edit-drug-spec]').forEach((b) => {
        b.onclick = () => {
          const d = HB.drugMap.get(b.dataset.editDrugSpec);
          if (!d) return;
          const cur = HB.state.hospitalDrugOverrides?.[d.id]?.spec || d.defaultSpec;
          HB.modal.open(`本院规格 · ${d.name}`, `
            <div class="form-field"><label>参考规格：${HB.escapeHtml(d.defaultSpec)}</label>
            <input class="form-input" id="inpDrugSpec" value="${HB.escapeHtml(cur)}"></div>
            <button class="primary-btn" id="btnSaveSpec" type="button" style="width:100%">保存</button>
          `, () => {
            document.getElementById('btnSaveSpec').onclick = () => {
              HB.state.hospitalDrugOverrides[d.id] = { spec: document.getElementById('inpDrugSpec').value.trim() || d.defaultSpec };
              HB.saveState(); HB.modal.close(); renderDrugBody(); HB.showToast('已更新');
            };
          });
        };
      });
    }

    renderDrugBody();
    if (!HB.nrdlDrugList) {
      HB.ensureFullDrugCatalog().then(() => {
        if (HB.route?.name === 'drugs') renderDrugBody();
      });
    }
  };
})();
