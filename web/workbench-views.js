(() => {
  const HB = window.HB;
  HB.views = HB.views || {};

  /* ==========================================================================
     通用检验临床意义与个体化目标弹窗
     ========================================================================== */
  const SPECIAL_TARGET_STATES = ['elderly', 'pregnancy', 'ascvd', 'inpatient_bg'];

  HB.openLabInfoModal = function openLabInfoModal(key, patient, modalOpts = {}) {
    const item = HB.labMap.get(key);
    if (!item) return;
    const pt = patient || HB.getActivePatient();
    const tgt = HB.getPatientTarget(key, pt);
    const dispRef = HB.getLabDisplayRef(item, pt);
    const ov = HB.state.hospitalLabOverrides?.[key];
    const keepOpen = Boolean(modalOpts?.keepStatesOpen);
    const activeTags = pt ? HB.detectPatientTags(pt) : new Set();
    const tagLabelMap = new Map((HB.targetRules?.patientTags || []).map((t) => [t.id, t.label]));
    const activeLabels = Array.from(activeTags).map((tid) => tagLabelMap.get(tid) || tid).join(' · ');

    const html = `
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
        <span class="pill pill-id">${HB.escapeHtml(item.abbr)}</span>
        ${item.unit ? `<span class="pill pill-meta">${HB.escapeHtml(item.unit)}</span>` : ''}
        ${item.critLow !== undefined || item.critHigh !== undefined ? `<span class="pill pill-danger">▲ 危急 ${item.critLow ?? '-'} ～ ${item.critHigh ?? '-'}</span>` : ''}
      </div>
      <div class="card card-accent-teal" style="background:var(--hb-tip-bg)">
        <div style="font-weight:700;color:var(--hb-tip-title);font-size:calc(12.5px * var(--hb-font-scale,1))">
          ${pt ? `${HB.escapeHtml(pt.bed)} ${HB.escapeHtml(pt.name)} · 个体化目标` : '通用控制目标'}
        </div>
        <div style="font-size:calc(16px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-text);margin:4px 0">${HB.escapeHtml(tgt.label)}</div>
        <div style="font-size:calc(13px * var(--hb-font-scale,1));line-height:1.45">${HB.escapeHtml(tgt.rationale)}</div>
        ${pt ? `
          <div class="lab-tgt-bar">
            <span class="lab-tgt-active">推导依据：${HB.escapeHtml(activeLabels || '通用成人标准')}</span>
            <button class="table-switch-btn" id="btnToggleTargetStates" type="button">调整特殊状态 ${keepOpen ? '▴' : '▾'}</button>
          </div>
          <div class="lab-tgt-states" id="labTargetStatesPanel" ${keepOpen ? '' : 'hidden'}>
            <div class="chip-row" style="margin:0">
              ${SPECIAL_TARGET_STATES.map((sid) => `<button class="chip ${activeTags.has(sid) ? 'active' : ''}" data-lab-state="${sid}" type="button">${HB.escapeHtml(tagLabelMap.get(sid) || sid)}</button>`).join('')}
            </div>
            <div class="lab-tgt-hint">其余慢病目标由主副诊断、年龄及 eGFR 自动推导</div>
          </div>
        ` : ''}
      </div>
      <div class="card" style="background:var(--hb-zebra)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <span style="font-size:calc(13px * var(--hb-font-scale,1))"><strong>参考区间</strong>：${HB.escapeHtml(dispRef.text || '')}</span>
          <button class="table-switch-btn" id="btnOverrideLabRef" type="button">${ov ? '修改' : '校正本院'}</button>
        </div>
        ${item.convertHint ? `<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-blue);margin-top:5px">换算：${HB.escapeHtml(item.convertHint)}</div>` : ''}
      </div>
      <div class="card">
        <div style="font-size:calc(13.5px * var(--hb-font-scale,1));line-height:1.55">
          <div style="margin-bottom:6px"><strong style="color:var(--hb-danger-title)">↑ 升高</strong>：${HB.escapeHtml(item.significance?.high || '-')}</div>
          <div style="margin-bottom:6px"><strong style="color:var(--hb-blue)">↓ 降低</strong>：${HB.escapeHtml(item.significance?.low || '-')}</div>
          <div style="color:var(--hb-warn-title)"><strong>◆ 注意</strong>：${HB.escapeHtml(item.significance?.pitfall || '-')}</div>
        </div>
      </div>
      <div class="chip-row" style="margin:6px 0 0">
        ${(item.sources || []).map((sid) => `<button class="source-pill" data-lab-src="${HB.escapeHtml(sid)}" type="button">${HB.escapeHtml(HB.formatSourcePill(sid))}</button>`).join('')}
      </div>
    `;
    HB.modal.open(`${item.name} · ${item.abbr}`, html, (body) => {
      body.querySelectorAll('[data-lab-src]').forEach((b) => {
        b.onclick = () => HB.openEvidenceModal(b.dataset.labSrc, 1, item.name);
      });
      const togBtn = document.getElementById('btnToggleTargetStates');
      const statePanel = document.getElementById('labTargetStatesPanel');
      if (togBtn && statePanel) {
        togBtn.onclick = () => {
          const nextOpen = statePanel.hidden;
          statePanel.hidden = !nextOpen;
          togBtn.textContent = `调整特殊状态 ${nextOpen ? '▴' : '▾'}`;
        };
      }
      if (pt) {
        body.querySelectorAll('[data-lab-state]').forEach((btn) => {
          btn.onclick = async () => {
            const sid = btn.dataset.labState;
            const curActive = HB.detectPatientTags(pt).has(sid);
            const cSet = new Set(Array.isArray(pt.clinicalTags) ? pt.clinicalTags : []);
            const eSet = new Set(Array.isArray(pt.excludedClinicalTags) ? pt.excludedClinicalTags : []);
            if (curActive) {
              cSet.delete(sid);
              eSet.add(sid);
            } else {
              cSet.add(sid);
              eSet.delete(sid);
            }
            const nextPt = { ...pt, clinicalTags: Array.from(cSet), excludedClinicalTags: Array.from(eSet) };
            await HB.patientsRepo.upsert(nextPt);
            HB.haptic('light');
            HB.showToast('已更新个体化控制目标');
            if (HB.route?.name === 'patient' && HB.route?.param === nextPt.id) HB.views.renderPatientDetail(nextPt.id);
            else if (HB.rerenderCurrentRoute) HB.rerenderCurrentRoute();
            else window.dispatchEvent(new HashChangeEvent('hashchange'));
            HB.openLabInfoModal(key, nextPt, { keepStatesOpen: true });
          };
        });
      }
      document.getElementById('btnOverrideLabRef').onclick = () => {
        HB.modal.open(`校正参考值 · ${item.abbr}`, `
          <div class="form-grid-2">
            <div class="form-field"><label>下限</label><input class="form-input" id="ovLow" value="${HB.escapeHtml(ov?.low ?? dispRef.low ?? '')}"></div>
            <div class="form-field"><label>上限</label><input class="form-input" id="ovHigh" value="${HB.escapeHtml(ov?.high ?? dispRef.high ?? '')}"></div>
          </div>
          <div class="form-field"><label>单位</label><input class="form-input" id="ovUnit" value="${HB.escapeHtml(ov?.unit ?? item.unit ?? '')}"></div>
          <div style="display:flex;gap:8px;justify-content:flex-end">
            ${ov ? '<button class="primary-btn secondary" id="btnClrOv" type="button">恢复默认</button>' : ''}
            <button class="primary-btn" id="btnSaveOv" type="button">保存</button>
          </div>
        `, () => {
          document.getElementById('btnSaveOv').onclick = () => {
            HB.state.hospitalLabOverrides[key] = {
              low: document.getElementById('ovLow').value.trim(),
              high: document.getElementById('ovHigh').value.trim(),
              unit: document.getElementById('ovUnit').value.trim(),
            };
            HB.saveState(); HB.modal.close(); HB.showToast('已保存本院参考值');
            if (HB.rerenderCurrentRoute) HB.rerenderCurrentRoute();
            else window.dispatchEvent(new HashChangeEvent('hashchange'));
          };
          const clr = document.getElementById('btnClrOv');
          if (clr) clr.onclick = () => {
            delete HB.state.hospitalLabOverrides[key]; HB.saveState(); HB.modal.close();
            if (HB.rerenderCurrentRoute) HB.rerenderCurrentRoute();
            else window.dispatchEvent(new HashChangeEvent('hashchange'));
          };
        });
      };
    });
  };

  /* ---------------- 检验文本粘贴 / 拍照识字解析弹窗 ---------------- */
  HB.openLabParseModal = function openLabParseModal(patient, presetText = '', imageDataUrl = '') {
    const html = `
      ${imageDataUrl ? `<div style="margin-bottom:8px;text-align:center"><img src="${imageDataUrl}" style="max-height:140px;border-radius:8px;border:0.5px solid var(--hb-border)"></div>` : ''}
      <div class="form-field">
        <label>粘贴化验单文本</label>
        <textarea class="form-textarea" id="ocrRawInp" placeholder="例：K 6.4 Na 129 Glu 28.4 Cr 198 pH 7.18">${HB.escapeHtml(presetText)}</textarea>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <button class="primary-btn secondary" id="btnRunParse" type="button" style="flex:1">识别匹配</button>
        <button class="primary-btn secondary" id="btnWebImgMock" type="button">拍照</button>
      </div>
      <input type="file" id="webImgFileInp" accept="image/*" hidden>
      <div id="parsePreviewArea"></div>
    `;

    HB.modal.open('识字录入化验', html, () => {
      const renderParsed = (txt) => {
        const parsed = HB.parseLabText(txt);
        const keys = Object.keys(parsed);
        const area = document.getElementById('parsePreviewArea');
        if (keys.length === 0) {
          area.innerHTML = '<div class="empty-state" style="padding:16px">未匹配到指标，请检查输入或手动填报</div>';
          return;
        }
        area.innerHTML = `
          <div class="sec-label">已识别 ${keys.length} 项</div>
          <div class="form-field"><label>检验时间</label><input class="form-input" id="parsedLabTime" type="datetime-local" value="${HB.nowDateTimeLocal()}"></div>
          <div class="form-grid-2">
            ${keys.map((k) => {
              const it = HB.labMap.get(k);
              return `<div class="form-field"><label>${HB.escapeHtml(it?.name || k)} · ${HB.escapeHtml(it?.abbr || k)}</label><input class="form-input" data-parsed-key="${k}" value="${HB.escapeHtml(parsed[k])}"></div>`;
            }).join('')}
          </div>
          <button class="primary-btn" id="btnConfirmParsedLab" type="button" style="width:100%;margin-top:6px">写入 ${HB.escapeHtml(patient.bed)} 检验</button>
        `;
        document.getElementById('btnConfirmParsedLab').onclick = async () => {
          const vals = {};
          area.querySelectorAll('[data-parsed-key]').forEach((inp) => {
            const v = inp.value.trim();
            if (v !== '') vals[inp.dataset.parsedKey] = v;
          });
          if (Object.keys(vals).length === 0) return;
          const labs = (patient.labs || []).slice();
          labs.unshift({ id: 'lab-' + Date.now(), time: HB.fromDateTimeLocal(document.getElementById('parsedLabTime').value), values: vals });
          await HB.patientsRepo.upsert({ ...patient, labs });
          HB.modal.close();
          HB.haptic('success');
          HB.showToast(`已写入 ${Object.keys(vals).length} 项`);
          HB.views.renderPatientDetail(patient.id);
        };
      };

      document.getElementById('btnRunParse').onclick = () => renderParsed(document.getElementById('ocrRawInp').value);
      document.getElementById('btnWebImgMock').onclick = () => {
        if (HB.isNativeIos()) {
          HB.requestNativeOcr('lab', 'camera', (res) => {
            if (res.ok) HB.openLabParseModal(patient, res.text || '', res.imageDataUrl || '');
            else if (!res.cancelled) HB.showToast(res.error || '识别取消');
          });
        } else {
          document.getElementById('webImgFileInp').click();
        }
      };
      document.getElementById('webImgFileInp').onchange = (ev) => {
        const f = ev.target.files?.[0];
        if (f) HB.showToast(`已选择 ${f.name}`);
      };
      if (presetText) renderParsed(presetText);
    });
  };

  /* ==========================================================================
     Tab 3：管床工作台
     ========================================================================== */
  const getDrugFormVocab = () => {
    const vocab = HB.clinicalVocab?.orderVocab || {};
    return {
      drugs: HB.getMergedDrugItems(),
      units: vocab.units || ['mg', 'g', 'U', '片', '粒', 'mL', 'μg'],
      routes: vocab.routes || [{ code: 'po', label: '口服 po' }, { code: 'ih', label: '皮下 ih' }, { code: 'ivgtt', label: '静滴 ivgtt' }, { code: 'inh', label: '吸入 inh' }],
      freqs: vocab.frequencies || [{ code: 'qd8', label: '每日1次 08:00 (qd8)' }, { code: 'qd', label: '每日1次 qd' }, { code: 'bid(8-20)', label: '每日2次 08:00/20:00' }, { code: 'tid(餐前)', label: '三餐前 tid' }, { code: 'qn', label: '每晚睡前 qn (22:00)' }, { code: 'prn', label: '必要时 prn' }],
    };
  };

  const buildProfileFieldsHtml = (p = {}, prefix = 'np') => {
      const specs = HB.specialtiesDoc?.specialties || [];
      const defaultDeptId = p.deptId || specs.find((s) => s.name === p.dept)?.id || HB.state.currentRotation || HB.state.mySpecialty || '';
      const hasAlg = !p.allergyDenied && ((Array.isArray(p.allergyList) && p.allergyList.length > 0) || Boolean(HB.formatPatientAllergy(p)));
      const reacts = HB.clinicalVocab?.allergyReactions || [];
      const sevs = HB.clinicalVocab?.allergySeverities || [{ label: '轻度' }, { label: '中度' }, { label: '重度' }];
      const histTpls = HB.clinicalVocab?.historyTemplates || [];
      const algCats = ['全部', '药物', '食物', '医用耗材与消毒剂', '环境与吸入物'];

      return `
        <div class="form-grid-2">
          <div class="form-field"><label>床号</label><input class="form-input" id="${prefix}Bed" value="${HB.escapeHtml(p.bed || '')}" placeholder="32床"></div>
          <div class="form-field"><label>姓名</label><input class="form-input" id="${prefix}Name" value="${HB.escapeHtml(p.name || '')}" placeholder="患者姓名"></div>
          <div class="form-field"><label>住院号</label><input class="form-input" id="${prefix}HospNo" value="${HB.escapeHtml(p.hospNo || '')}" placeholder="ZY..."></div>
          <div class="form-field"><label>科室</label><select class="form-select" id="${prefix}DeptId">
            <option value="">请选择科室</option>
            ${specs.map((s) => `<option value="${s.id}" ${s.id === defaultDeptId ? 'selected' : ''}>${HB.escapeHtml(s.name)}</option>`).join('')}
          </select></div>
          <div class="form-field"><label>性别</label><select class="form-select" id="${prefix}Sex"><option value="男" ${p.sex !== '女' ? 'selected' : ''}>男</option><option value="女" ${p.sex === '女' ? 'selected' : ''}>女</option></select></div>
          <div class="form-field"><label>年龄</label><input class="form-input" id="${prefix}Age" type="number" value="${HB.escapeHtml(p.age || '')}" placeholder="65"></div>
          <div class="form-field"><label>体重 · kg</label><input class="form-input" id="${prefix}Wt" type="number" value="${HB.escapeHtml(p.weight || '')}" placeholder="65"></div>
          <div class="form-field"><label>入院时间</label><input class="form-input" id="${prefix}Admit" type="datetime-local" value="${HB.escapeHtml(p.admitDate ? HB.toDateTimeLocal(p.admitDate, '08:00') : HB.nowDateTimeLocal())}"></div>
        </div>

        <div class="form-field">
          <label>主诊断 · 医保 ICD-10（全量 3.3 万编码）</label>
          <div id="${prefix}MainDiagBox"></div>
        </div>

        <div class="form-field">
          <label>核心副诊断 · 并发症与基础病</label>
          <div id="${prefix}SecDiagBox"></div>
        </div>

        <div class="form-field" id="${prefix}DiagMedsSection">
          <label>诊断关联 · 当前 / 院前用药（按诊断归属）</label>
          <div id="${prefix}DiagMedsList"></div>
        </div>

        <div class="form-field">
          <div class="hist-head-row">
            <label style="margin:0">主诉与入院现病史</label>
            <select class="hist-tpl-sel" id="${prefix}HistTpl">
              <option value="">套用病史模板 ▾</option>
              ${histTpls.map((t) => `<option value="${HB.escapeHtml(t.id)}">${HB.escapeHtml(t.name)}</option>`).join('')}
            </select>
          </div>
          <textarea class="form-textarea" id="${prefix}History" style="min-height:84px" placeholder="选择上方模板一键生成骨架，或自由记录主诉、诱因及诊治经过">${HB.escapeHtml(p.history || '')}</textarea>
        </div>

        <div class="form-field">
          <label>过敏史（逐条绑定过敏原、具体反应与严重度）</label>
          <div class="chip-row" style="margin-bottom:8px">
            <button type="button" class="chip ${!hasAlg ? 'active' : ''}" id="${prefix}AlgNo">否认过敏史</button>
            <button type="button" class="chip ${hasAlg ? 'active' : ''}" id="${prefix}AlgYes">有过敏史</button>
          </div>
          <div id="${prefix}AlgDetail" ${hasAlg ? '' : 'hidden'}>
            <div class="alg-bound-list" id="${prefix}AlgBoundList"></div>
            <div class="alg-composer">
              <div class="subtab-bar" style="margin-bottom:8px">
                ${algCats.map((c, i) => `<button type="button" class="subtab-btn ${i === 0 ? 'active' : ''}" data-${prefix}-algcat="${c}">${c}</button>`).join('')}
              </div>
              <div id="${prefix}AlgBox" style="margin-bottom:7px"></div>
              <div class="form-grid-2" style="gap:7px">
                <div class="form-field" style="margin-bottom:0">
                  <select class="form-select" id="${prefix}AlgReact">
                    ${reacts.map((r) => `<option value="${HB.escapeHtml(r)}">${HB.escapeHtml(r)}</option>`).join('')}
                    <option value="__custom__">自定义表现...</option>
                  </select>
                </div>
                <div class="form-field" style="margin-bottom:0">
                  <select class="form-select" id="${prefix}AlgSev">
                    ${sevs.map((sv) => `<option value="${HB.escapeHtml(sv.label)}">${HB.escapeHtml(sv.label)}过敏</option>`).join('')}
                  </select>
                </div>
              </div>
              <input class="form-input" id="${prefix}AlgCustomRx" placeholder="输入具体过敏表现（如喉头水肿/大疱药疹）" hidden style="margin-top:6px">
              <button class="primary-btn xs" id="${prefix}BtnAddAlg" type="button" style="width:100%;margin-top:7px">+ 绑定添加此条过敏</button>
            </div>
          </div>
        </div>
      `;
    };

    const mountProfileFields = (rootEl, p = {}, prefix = 'np') => {
      const specs = HB.specialtiesDoc?.specialties || [];
      const algItems = HB.clinicalVocab?.allergies || [];
      const histTpls = HB.clinicalVocab?.historyTemplates || [];

      const deptSel = rootEl.querySelector(`#${prefix}DeptId`);
      const mainDiagInit = p.mainDiagnosis || (p.diagnosis ? { name: p.diagnosis } : null);
      const secDiagInit = Array.isArray(p.secondaryDiagnoses) ? p.secondaryDiagnoses : [];
      const algInit = Array.isArray(p.allergyList)
        ? p.allergyList.map((a) => ({
            ...a,
            reaction: a.reaction || p.allergyReaction || '皮疹与皮肤瘙痒',
            severity: a.severity || '中度',
          }))
        : (HB.formatPatientAllergy(p) ? [{ name: HB.formatPatientAllergy(p), category: '其他', reaction: p.allergyReaction || '既往记录', severity: '中度', custom: true }] : []);

      let icdPool = HB.getMergedIcd10Items();
      const ensureIcdLoaded = () => {
        if (HB.icd10FullList) return;
        HB.ensureFullIcd10().then((full) => {
          icdPool = full;
          mainCtrl.setItems(full);
          secCtrl.setItems(full);
        });
      };

      const diagKeyOf = (d) => (d ? (d.code || d.name || '') : '');
      const diagMedsMap = new Map();
      if (mainDiagInit && Array.isArray(mainDiagInit.currentMeds)) {
        diagMedsMap.set(diagKeyOf(mainDiagInit), mainDiagInit.currentMeds.map((m) => ({ ...m })));
      }
      for (const sd of secDiagInit) {
        if (sd && Array.isArray(sd.currentMeds)) {
          diagMedsMap.set(diagKeyOf(sd), sd.currentMeds.map((m) => ({ ...m })));
        }
      }

      const drugVocab = getDrugFormVocab();
      const diagMedsListEl = rootEl.querySelector(`#${prefix}DiagMedsList`);
      let activeDiagMedAdderKey = '';

      const renderDiagMeds = () => {
        if (!diagMedsListEl) return;
        const mD = mainCtrl ? mainCtrl.getValue() : mainDiagInit;
        const sDs = secCtrl ? secCtrl.getValue() : secDiagInit;
        const allDiags = [
          ...(mD ? [{ diag: mD, isMain: true }] : []),
          ...(sDs || []).map((sd) => ({ diag: sd, isMain: false })),
        ].filter((x) => diagKeyOf(x.diag));

        if (!allDiags.length) {
          diagMedsListEl.innerHTML = '<div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted);padding:4px 2px">选择主诊断或核心副诊断后，可为每条诊断附加当前用药</div>';
          return;
        }

        diagMedsListEl.innerHTML = allDiags.map(({ diag, isMain }) => {
          const dk = diagKeyOf(diag);
          const meds = diagMedsMap.get(dk) || [];
          const isAdding = activeDiagMedAdderKey === dk;
          return `
            <div class="diag-med-card" data-dm-card="${HB.escapeHtml(dk)}">
              <div class="diag-med-head">
                <div style="display:flex;align-items:center;gap:6px;min-width:0;flex:1">
                  <span class="pill ${isMain ? 'pill-id' : 'pill-meta'}">${isMain ? '主' : '副'}</span>
                  <span style="font-size:calc(13px * var(--hb-font-scale,1));font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${HB.escapeHtml(diag.name)}</span>
                </div>
                <button type="button" class="table-switch-btn" data-dm-toggle="${HB.escapeHtml(dk)}" style="flex-shrink:0">${isAdding ? '收起' : '+ 附加用药'}</button>
              </div>
              ${meds.length ? `
                <div class="diag-med-rows">
                  ${meds.map((m, mIdx) => {
                    const reg = [m.dose ? `${m.dose}${m.unit || ''}` : '', m.route, m.freq].filter(Boolean).join(' · ');
                    return `
                      <div class="diag-med-row">
                        <span class="diag-med-name">${HB.escapeHtml(m.name)}${reg ? ` <span class="diag-med-reg">${HB.escapeHtml(reg)}</span>` : ''}</span>
                        <button type="button" class="combo-tag-x" data-dm-rm="${HB.escapeHtml(dk)}::${mIdx}" title="移除">×</button>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : ''}
              ${isAdding ? (() => {
                const recDrugs = HB.getRelatedDrugsForDiagnosis(diag, drugVocab.drugs);
                return `
                  <div class="diag-med-adder" data-dm-adder="${HB.escapeHtml(dk)}">
                    ${recDrugs.length ? `
                      <div class="diag-rec-label">关联推荐药物（点选自动填入起始用法）</div>
                      <div class="chip-scroll" style="margin-bottom:6px">
                        ${recDrugs.map((rd, rIdx) => `<button type="button" class="chip diag-rec-chip" data-dm-rec="${rIdx}">${HB.escapeHtml(rd.name.replace(/（.*?）|\(.*?\)/g, '').trim())}</button>`).join('')}
                      </div>
                    ` : ''}
                    <div id="${prefix}DmDrugBox" style="margin-bottom:6px"></div>
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:5px">
                      <input class="form-input" id="${prefix}DmDose" placeholder="起始剂量" style="padding:6px 8px;font-size:calc(12.5px * var(--hb-font-scale,1))">
                      <select class="form-select" id="${prefix}DmUnit" style="padding:6px 6px;font-size:calc(12.5px * var(--hb-font-scale,1))">${drugVocab.units.map((u) => `<option value="${HB.escapeHtml(u)}">${HB.escapeHtml(u)}</option>`).join('')}</select>
                    </div>
                    <div style="display:grid;grid-template-columns:0.85fr 1.45fr;gap:5px;margin-bottom:6px">
                      <select class="form-select" id="${prefix}DmRoute" style="padding:6px 6px;font-size:calc(12.5px * var(--hb-font-scale,1))">${drugVocab.routes.map((r) => `<option value="${HB.escapeHtml(r.code)}">${HB.escapeHtml(r.label)}</option>`).join('')}</select>
                      <select class="form-select" id="${prefix}DmFreq" style="padding:6px 6px;font-size:calc(12.5px * var(--hb-font-scale,1))">${drugVocab.freqs.map((f) => `<option value="${HB.escapeHtml(f.code)}" ${f.code === 'qd8' ? 'selected' : ''}>${HB.escapeHtml(f.label)}</option>`).join('')}</select>
                    </div>
                    <button type="button" class="primary-btn xs" id="${prefix}DmConfirm" style="width:100%">确认附加至「${HB.escapeHtml(diag.name)}」</button>
                  </div>
                `;
              })() : ''}
            </div>
          `;
        }).join('');

        diagMedsListEl.querySelectorAll('[data-dm-toggle]').forEach((b) => {
          b.onclick = () => {
            const dk = b.dataset.dmToggle;
            activeDiagMedAdderKey = activeDiagMedAdderKey === dk ? '' : dk;
            renderDiagMeds();
          };
        });
        diagMedsListEl.querySelectorAll('[data-dm-rm]').forEach((b) => {
          b.onclick = () => {
            const [dk, idxStr] = b.dataset.dmRm.split('::');
            const list = (diagMedsMap.get(dk) || []).slice();
            list.splice(Number(idxStr), 1);
            diagMedsMap.set(dk, list);
            renderDiagMeds();
          };
        });

        if (activeDiagMedAdderKey) {
          const activeObj = allDiags.find((x) => diagKeyOf(x.diag) === activeDiagMedAdderKey);
          const recDrugs = activeObj ? HB.getRelatedDrugsForDiagnosis(activeObj.diag, drugVocab.drugs) : [];
          const recIds = new Set(recDrugs.map((d) => d.id));
          const orderedDrugs = [...recDrugs, ...drugVocab.drugs.filter((d) => !recIds.has(d.id))];

          const drugBox = diagMedsListEl.querySelector(`#${prefix}DmDrugBox`);
          const doseInp = diagMedsListEl.querySelector(`#${prefix}DmDose`);
          const unitSel = diagMedsListEl.querySelector(`#${prefix}DmUnit`);
          const routeSel = diagMedsListEl.querySelector(`#${prefix}DmRoute`);
          const freqSel = diagMedsListEl.querySelector(`#${prefix}DmFreq`);
          const addBtn = diagMedsListEl.querySelector(`#${prefix}DmConfirm`);

          const applyRegimen = (picked) => {
            if (!picked) return;
            const reg = HB.parseDrugStartRegimen(picked);
            if (doseInp) {
              doseInp.value = reg.dose || '';
              doseInp.setAttribute('value', reg.dose || '');
            }
            if (reg.unit && unitSel && Array.from(unitSel.options).some((o) => o.value === reg.unit)) unitSel.value = reg.unit;
            if (reg.route && routeSel && Array.from(routeSel.options).some((o) => o.value === reg.route)) routeSel.value = reg.route;
            if (reg.freq && freqSel && Array.from(freqSel.options).some((o) => o.value === reg.freq)) freqSel.value = reg.freq;
          };

          const dmCtrl = HB.ui.mountComboBox(drugBox, {
            placeholder: '搜索全量 2,200+ 药名或点上方推荐',
            items: orderedDrugs,
            multi: false,
            allowCustom: true,
            onChange: applyRegimen,
          });
          if (!HB.nrdlDrugList) {
            HB.ensureFullDrugCatalog().then((full) => {
              const ids = new Set(recDrugs.map((d) => d.id));
              dmCtrl.setItems([...recDrugs, ...full.filter((d) => !ids.has(d.id))]);
            });
          }
          diagMedsListEl.querySelectorAll('[data-dm-rec]').forEach((chip) => {
            chip.onclick = () => {
              const rd = recDrugs[Number(chip.dataset.dmRec)];
              if (!rd) return;
              dmCtrl.setValue(rd);
              applyRegimen(rd);
              diagMedsListEl.querySelectorAll('[data-dm-rec]').forEach((c) => c.classList.toggle('active', c === chip));
            };
          });
          const commitMed = () => {
            const typed = drugBox?.querySelector('.combo-inp')?.value.trim() || '';
            const picked = dmCtrl?.getValue();
            const medName = picked?.name || typed;
            if (!medName) { HB.showToast('请输入或选择药品名称'); return; }
            const list = (diagMedsMap.get(activeDiagMedAdderKey) || []).slice();
            list.push({
              id: picked?.id || '',
              name: medName,
              dose: doseInp?.value.trim() || '',
              unit: unitSel?.value || 'mg',
              route: routeSel?.value || 'po',
              freq: freqSel?.value || 'qd8',
            });
            diagMedsMap.set(activeDiagMedAdderKey, list);
            activeDiagMedAdderKey = '';
            renderDiagMeds();
          };
          if (addBtn) addBtn.onclick = commitMed;
          if (doseInp) doseInp.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); commitMed(); } };
        }
      };

      const mainCtrl = HB.ui.mountComboBox(rootEl.querySelector(`#${prefix}MainDiagBox`), {
        placeholder: '输入疾病名、拼音或医保编码（如 E05.500）',
        items: icdPool,
        multi: false,
        selected: mainDiagInit,
        onFocus: ensureIcdLoaded,
        onChange: (sel) => {
          if (sel && sel.specialty && deptSel && !deptSel.value) {
            deptSel.value = sel.specialty;
          }
          renderDiagMeds();
        },
      });

      const secCtrl = HB.ui.mountComboBox(rootEl.querySelector(`#${prefix}SecDiagBox`), {
        placeholder: '搜索并添加核心副诊断、并发症与基础疾病',
        items: icdPool,
        multi: true,
        selected: secDiagInit,
        onFocus: ensureIcdLoaded,
        onChange: () => renderDiagMeds(),
      });
      ensureIcdLoaded();
      renderDiagMeds();

      // 主诉与现病史模板
      const histInp = rootEl.querySelector(`#${prefix}History`);
      const histTplSel = rootEl.querySelector(`#${prefix}HistTpl`);
      if (histTplSel && histInp) {
        histTplSel.onchange = () => {
          const tpl = histTpls.find((t) => t.id === histTplSel.value);
          if (!tpl) return;
          const cur = histInp.value.trim();
          histInp.value = cur ? `${cur}\n${tpl.text}` : tpl.text;
          histTplSel.value = '';
          histInp.focus();
        };
      }

      // 逐条绑定过敏史管理器
      let boundAlgs = algInit.slice();
      let algDenied = !(!p.allergyDenied && boundAlgs.length > 0);
      const btnNo = rootEl.querySelector(`#${prefix}AlgNo`);
      const btnYes = rootEl.querySelector(`#${prefix}AlgYes`);
      const algDetail = rootEl.querySelector(`#${prefix}AlgDetail`);
      const algBoundList = rootEl.querySelector(`#${prefix}AlgBoundList`);
      const algReactSel = rootEl.querySelector(`#${prefix}AlgReact`);
      const algSevSel = rootEl.querySelector(`#${prefix}AlgSev`);
      const algCustomRx = rootEl.querySelector(`#${prefix}AlgCustomRx`);

      const renderBoundAlgs = () => {
        if (!algBoundList) return;
        algBoundList.innerHTML = boundAlgs.map((a, idx) => {
          const sevCls = a.severity === '轻度' ? 'is-mild' : a.severity === '重度' ? '' : 'is-moderate';
          const catTxt = [a.category, a.subcat].filter(Boolean).join(' · ');
          return `
            <div class="alg-bound-card ${sevCls}">
              <div style="min-width:0;flex:1">
                <div style="font-size:calc(13px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-ink-strong)">${HB.escapeHtml(a.name)}${catTxt ? ` <span style="font-size:calc(11px * var(--hb-font-scale,1));font-weight:500;color:var(--hb-muted)">(${HB.escapeHtml(catTxt)})</span>` : ''}</div>
                <div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-danger-title);margin-top:2px"><strong>${HB.escapeHtml(a.severity || '中度')}</strong> · ${HB.escapeHtml(a.reaction || '表现未注明')}</div>
              </div>
              <button class="table-switch-btn" data-rm-alg="${idx}" type="button" style="flex-shrink:0">移除</button>
            </div>
          `;
        }).join('') || '<div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted);padding:2px 2px 4px">请在下方选择过敏原并绑定对应症状反应</div>';
        algBoundList.querySelectorAll('[data-rm-alg]').forEach((b) => {
          b.onclick = () => {
            boundAlgs.splice(Number(b.dataset.rmAlg), 1);
            renderBoundAlgs();
          };
        });
      };

      let curAlgCat = '全部';
      const algCtrl = HB.ui.mountComboBox(rootEl.querySelector(`#${prefix}AlgBox`), {
        placeholder: '搜索药物 / 食物 / 耗材或直接输入过敏原名称',
        items: algItems,
        multi: false,
        selected: null,
        filterFn: (it) => curAlgCat === '全部' || it.category === curAlgCat,
      });
      rootEl.querySelectorAll(`[data-${prefix}-algcat]`).forEach((b) => {
        b.onclick = () => {
          curAlgCat = b.dataset[`${prefix}Algcat`];
          rootEl.querySelectorAll(`[data-${prefix}-algcat]`).forEach((x) => x.classList.toggle('active', x === b));
          algCtrl.setFilter((it) => curAlgCat === '全部' || it.category === curAlgCat);
        };
      });

      if (algReactSel && algCustomRx) {
        algReactSel.onchange = () => {
          algCustomRx.hidden = algReactSel.value !== '__custom__';
          if (!algCustomRx.hidden) algCustomRx.focus();
        };
      }

      const btnAddAlg = rootEl.querySelector(`#${prefix}BtnAddAlg`);
      if (btnAddAlg) {
        btnAddAlg.onclick = () => {
          const picked = algCtrl.getValue();
          if (!picked || !picked.name) {
            HB.showToast('请先选择或输入过敏原名称');
            return;
          }
          const rx = algReactSel.value === '__custom__'
            ? (algCustomRx.value.trim() || '过敏反应')
            : algReactSel.value;
          const sev = algSevSel.value || '中度';
          const cat = picked.category || (curAlgCat !== '全部' ? curAlgCat : '其他');
          boundAlgs.push({
            id: picked.id || `alg-${Date.now()}`,
            name: picked.name,
            category: cat,
            subcat: picked.subcat || '',
            reaction: rx,
            severity: sev,
            custom: Boolean(picked.custom),
          });
          algCtrl.setValue(null);
          if (algCustomRx) { algCustomRx.value = ''; algCustomRx.hidden = true; algReactSel.selectedIndex = 0; }
          renderBoundAlgs();
        };
      }

      const syncAlgUI = () => {
        btnNo.classList.toggle('active', algDenied);
        btnYes.classList.toggle('active', !algDenied);
        algDetail.hidden = algDenied;
      };
      btnNo.onclick = () => { algDenied = true; syncAlgUI(); };
      btnYes.onclick = () => { algDenied = false; syncAlgUI(); };
      renderBoundAlgs();

      return () => {
        const dId = deptSel.value;
        const dObj = specs.find((s) => s.id === dId);
        const rawMainD = mainCtrl.getValue();
        const rawSecDs = secCtrl.getValue();
        const mainD = rawMainD ? { ...rawMainD, currentMeds: (diagMedsMap.get(diagKeyOf(rawMainD)) || []).slice() } : null;
        const secDs = (rawSecDs || []).map((x) => ({ ...x, currentMeds: (diagMedsMap.get(diagKeyOf(x)) || []).slice() }));
        const algs = algDenied ? [] : boundAlgs.slice();
        const diagList = [mainD?.name, ...secDs.map((x) => x.name)].filter(Boolean);
        const allergyText = algDenied ? '否认' : algs.map((a) => `${a.name}(${[a.severity, a.reaction].filter(Boolean).join('·')})`).join('；');
        const rawAdmit = rootEl.querySelector(`#${prefix}Admit`).value.trim();
        return {
          bed: rootEl.querySelector(`#${prefix}Bed`).value.trim(),
          name: rootEl.querySelector(`#${prefix}Name`).value.trim(),
          hospNo: rootEl.querySelector(`#${prefix}HospNo`).value.trim(),
          deptId: dId,
          dept: dObj ? dObj.name : '',
          sex: rootEl.querySelector(`#${prefix}Sex`).value,
          age: rootEl.querySelector(`#${prefix}Age`).value.trim(),
          weight: rootEl.querySelector(`#${prefix}Wt`).value.trim(),
          admitDate: rawAdmit ? HB.fromDateTimeLocal(rawAdmit) : HB.nowDateTime(),
          mainDiagnosis: mainD,
          secondaryDiagnoses: secDs,
          diagnosis: diagList.join('；'),
          history: histInp ? histInp.value.trim() : (p.history || ''),
          allergyDenied: algDenied,
          allergyList: algs,
          allergy: allergyText || '否认',
          clinicalTags: Array.isArray(p.clinicalTags) ? p.clinicalTags.slice() : [],
          excludedClinicalTags: Array.isArray(p.excludedClinicalTags) ? p.excludedClinicalTags.slice() : [],
        };
      };
    };

    HB._patientFormHelper = { buildProfileFieldsHtml, mountProfileFields };

  HB.views.renderPatients = function renderPatients() {
    HB.setTopNav({ title: '管床', showBack: false });
    const patients = HB.patientsRepo.list() || [];
    const viewMode = HB.state.wardView || 'list';
    const filterArch = Boolean(HB.state.wardShowArchived);
    const visible = patients.filter((p) => Boolean(p.archived) === filterArch);
    const pendingTodoTotal = patients.filter((p) => !p.archived).reduce((sum, p) => sum + (p.todos || []).filter((t) => !t.done).length, 0);

    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="pt-head-row">
        <div class="segmented">
          <button class="seg-btn ${viewMode === 'list' ? 'active' : ''}" data-wv="list" type="button">管床</button>
          <button class="seg-btn ${viewMode === 'todos' ? 'active' : ''}" data-wv="todos" type="button">待办${pendingTodoTotal ? ` ${pendingTodoTotal}` : ''}</button>
          <button class="seg-btn ${viewMode === 'sbar' ? 'active' : ''}" data-wv="sbar" type="button">交班</button>
        </div>
        <button class="primary-btn xs" id="btnNewPt" type="button">${HB.ico('plus', 15)} 新收</button>
      </div>

      <div id="wardBody"></div>
    `;

    main.querySelectorAll('[data-wv]').forEach((b) => {
      b.onclick = () => { HB.state.wardView = b.dataset.wv; HB.views.renderPatients(); };
    });

    const openNewPtModal = () => {
      HB.modal.open('新建患者', `
        <div id="npFormWrap">${buildProfileFieldsHtml({}, 'np')}</div>
        <button class="primary-btn" id="btnSaveNewPt" type="button" style="width:100%">创建患者</button>
      `, (modalBody) => {
        const collectForm = mountProfileFields(modalBody, {}, 'np');
        document.getElementById('btnSaveNewPt').onclick = async () => {
          const data = collectForm();
          if (!data.bed || !data.name) { HB.showToast('请填写床号与姓名'); return; }
          const rec = await HB.patientsRepo.upsert({
            id: 'pt-' + Date.now(),
            archived: false, history: '', vitals: [], ioLogs: [], labs: [], exams: [], bg7: [], orders: [], todos: [],
            ...data,
          });
          HB.state.activePatientId = rec.id; HB.saveState(); HB.modal.close();
          HB.navigate(`#/patient/${rec.id}`);
        };
      });
    };

    document.getElementById('btnNewPt').onclick = openNewPtModal;

    const body = document.getElementById('wardBody');
    if (viewMode === 'todos') {
      const activePts = patients.filter((p) => !p.archived);
      const todoRows = [];
      for (const p of activePts) {
        for (const t of p.todos || []) {
          if (!t.done) todoRows.push({ pt: p, todo: t });
        }
      }
      body.innerHTML = `
        <div class="sec-label">待办 · ${todoRows.length} 项</div>
        ${todoRows.map(({ pt, todo }) => `
          <div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:10px">
            <div style="flex:1;cursor:pointer" data-go-pt="${pt.id}">
              <div><span class="pt-bed">${HB.escapeHtml(pt.bed)}</span> <strong>${HB.escapeHtml(pt.name)}</strong></div>
              <div style="font-size:calc(13.5px * var(--hb-font-scale,1));margin-top:4px">${HB.escapeHtml(todo.text)}</div>
            </div>
            <button class="primary-btn xs" data-done-todo="${pt.id}:${todo.id}" type="button">完成</button>
          </div>
        `).join('') || '<div class="empty-state">暂无未完成待办</div>'}
      `;
      body.querySelectorAll('[data-go-pt]').forEach((el) => { el.onclick = () => HB.navigate(`#/patient/${el.dataset.goPt}`); });
      body.querySelectorAll('[data-done-todo]').forEach((b) => {
        b.onclick = async () => {
          const [pid, tid] = b.dataset.doneTodo.split(':');
          const pt = HB.patientsRepo.get(pid);
          if (!pt) return;
          const todos = (pt.todos || []).map((t) => (t.id === tid ? { ...t, done: true } : t));
          await HB.patientsRepo.upsert({ ...pt, todos });
          HB.haptic('success'); HB.views.renderPatients();
        };
      });
      return;
    }

    if (viewMode === 'sbar') {
      const text = HB.buildWardSbar(patients);
      body.innerHTML = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <strong>全病区 SBAR 交班</strong>
            <button class="primary-btn xs" id="btnCopyWardSbar" type="button">复制</button>
          </div>
          <pre style="white-space:pre-wrap;font-family:inherit;font-size:calc(13px * var(--hb-font-scale,1));line-height:1.5;background:var(--hb-zebra);padding:10px;border-radius:10px;margin:0">${HB.escapeHtml(text)}</pre>
        </div>
      `;
      document.getElementById('btnCopyWardSbar').onclick = () => HB.copyText(text, '已复制交班表');
      return;
    }

    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <div class="chip-row" style="margin:0">
          <button class="chip ${!filterArch ? 'active' : ''}" id="btnArchOff" type="button">在院 ${patients.filter((p) => !p.archived).length}</button>
          <button class="chip ${filterArch ? 'active' : ''}" id="btnArchOn" type="button">已出院 ${patients.filter((p) => p.archived).length}</button>
        </div>
      </div>
      ${visible.map((p) => {
        const pendingCnt = (p.todos || []).filter((t) => !t.done).length;
        const lv = (p.vitals || [])[0];
        const ll = (p.labs || [])[0];
        const ev = ll ? HB.evaluateLabRecord(ll, p) : { alerts: [] };
        const allergyText = HB.formatPatientAllergy(p, true);
        const mainDiag = HB.formatPatientMainDiag(p);
        const secDiags = p.secondaryDiagnoses || [];
        const suppDiags = p.supplementDiagnoses || [];
        return `
          <div class="pt-card ${ev.alerts.length ? 'has-crit' : ''}" data-open-pt="${p.id}">
            <div class="pt-top">
              <div class="pt-name-line">
                <span class="pt-bed">${HB.escapeHtml(p.bed)}</span>
                <span class="pt-name">${HB.escapeHtml(p.name)}</span>
                <span class="pt-hospno">${HB.escapeHtml(p.sex || '')} ${p.age ? p.age + '岁' : ''}${p.dept ? ' · ' + HB.escapeHtml(p.dept) : ''}</span>
              </div>
              <span class="row-right">
                ${pendingCnt ? `<span class="pill pill-todo">◆ 待办 ${pendingCnt}</span>` : '<span class="pill pill-done">✓</span>'}
                <span class="row-chev">${HB.ico('chevron', 16)}</span>
              </span>
            </div>
            <div class="pt-diag">${HB.escapeHtml(mainDiag || '待补充主诊断')}</div>
              <div class="pt-badges">
                ${p.archived && (p.dischargeTime || p.dischargePlan?.dischargeTime) ? `<span class="pill pill-done">出院 ${HB.escapeHtml(String(p.dischargeTime || p.dischargePlan.dischargeTime).slice(5, 16))}</span>` : ''}
                ${p.archived && p.dischargePlan?.meds?.length ? `<span class="pill pill-meta">带药 ${p.dischargePlan.meds.length} 项</span>` : ''}
                ${secDiags.slice(0, 3).map((d) => `<span class="pill pill-id">${HB.escapeHtml(d.name)}</span>`).join('')}
                ${suppDiags.slice(0, 2).map((d) => `<span class="pill pill-todo">${d.kind === 'revised' ? '修' : '补'}·${HB.escapeHtml(d.name)}</span>`).join('')}
                ${allergyText ? `<span class="pill pill-danger">▲ 过敏 · ${HB.escapeHtml(allergyText)}</span>` : ''}
                ${ev.alerts.map((a) => `<span class="pill pill-danger">▲ ${HB.escapeHtml(a.msg)}</span>`).join('')}
                ${lv ? `<span class="pill pill-meta">BP ${lv.sbp}/${lv.dbp} · HR ${lv.hr}</span>` : ''}
                ${ll?.values?.k ? `<span class="pill pill-meta">K⁺ ${ll.values.k}</span>` : ''}
                ${ll?.values?.egfr ? `<span class="pill pill-meta">eGFR ${ll.values.egfr}</span>` : ''}
              </div>
          </div>
        `;
      }).join('') || `
        <div class="card empty-state" style="padding:36px 20px">
          <div class="row-icon" style="width:48px;height:48px;border-radius:14px;margin:0 auto 12px">${HB.ico('user', 24)}</div>
          <div style="font-size:calc(16px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-text);margin-bottom:5px">暂无在管患者</div>
          <div style="font-size:calc(13px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:16px">管理体征、检验、医嘱与交班</div>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
            <button class="primary-btn" id="btnEmptyNewPt" type="button">新建患者</button>
            <button class="primary-btn secondary" id="btnDemoEmpty" type="button">载入示例病例</button>
          </div>
        </div>
      `}
    `;

    document.getElementById('btnArchOff').onclick = () => { HB.state.wardShowArchived = false; HB.views.renderPatients(); };
    document.getElementById('btnArchOn').onclick = () => { HB.state.wardShowArchived = true; HB.views.renderPatients(); };
    const loadDemoFn = async () => {
      const demo = HB.createDemoPatient();
      await HB.patientsRepo.upsert(demo);
      HB.state.activePatientId = demo.id; HB.saveState();
      HB.haptic('success'); HB.showToast('已载入示例病例');
      HB.views.renderPatients();
    };
    const topDemo = document.getElementById('btnLoadDemo');
    if (topDemo) topDemo.onclick = loadDemoFn;
    const emptyDemo = document.getElementById('btnDemoEmpty');
    if (emptyDemo) emptyDemo.onclick = loadDemoFn;
    const emptyNew = document.getElementById('btnEmptyNewPt');
    if (emptyNew) emptyNew.onclick = openNewPtModal;
    body.querySelectorAll('[data-open-pt]').forEach((el) => {
      el.onclick = () => { HB.state.activePatientId = el.dataset.openPt; HB.saveState(); HB.navigate(`#/patient/${el.dataset.openPt}`); };
    });
  };

  /* ---------------- 单患者详情工作台 (#/patient/:id) ---------------- */
  HB.views.renderPatientDetail = function renderPatientDetail(id) {
    const pt = HB.patientsRepo.get(id);
    if (!pt) { HB.navigate('#/patients'); return; }
    HB.state.activePatientId = pt.id;
    HB.saveState();
    HB.setTopNav({ title: `${pt.bed} ${pt.name}`, showBack: true });

    const subTab = HB.state.ptSubTab || 'timeline';
    const monSub = HB.state.ptMonSub || 'labs';
    const allergyText = HB.formatPatientAllergy(pt, true);
    const symText = HB.formatPatientSymptoms(pt);
    const mainDiag = HB.formatPatientMainDiag(pt);
    const secDiags = pt.secondaryDiagnoses || [];
    const suppDiags = pt.supplementDiagnoses || [];
    const latestEgfr = pt.labs?.[0]?.values?.egfr ? parseFloat(pt.labs[0].values.egfr) : null;
    const tags = Array.from(HB.detectPatientTags(pt));

    const openDischargeModal = () => {
      const draft = HB.buildDischargeDraft(pt);
      const drugVocab = getDrugFormVocab();
      const baseMeds = HB.getPatientBaselineMeds(pt);
      const outcomes = ['好转出院', '治愈出院', '稳定带药随访', '转院 / 上级会诊', '自动出院'];
      const actions = ['继续', '新增', '调量', '停用'];

      HB.modal.open(`出院小结与出院治疗方案 · ${pt.bed} ${pt.name}`, `
        <div class="form-grid-2">
          <div class="form-field"><label>出院时刻</label><input class="form-input" id="disTime" type="datetime-local" value="${HB.escapeHtml(HB.toDateTimeLocal(draft.dischargeTime))}"></div>
          <div class="form-field"><label>出院转归</label><select class="form-select" id="disOutcome">${outcomes.map((o) => `<option value="${HB.escapeHtml(o)}" ${draft.outcome === o ? 'selected' : ''}>${HB.escapeHtml(o)}</option>`).join('')}</select></div>
        </div>
        <div class="form-field"><label>出院诊断</label><input class="form-input" id="disDiags" value="${HB.escapeHtml(draft.diagnosesText)}"></div>
        <div class="form-field"><label>住院诊治概要</label><textarea class="form-textarea" id="disCourse" style="min-height:66px">${HB.escapeHtml(draft.hospitalCourse)}</textarea></div>

        <div class="form-field">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <label style="margin:0">出院带药与治疗方案（自动汇总长嘱 + 院前用药）</label>
            <span style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted)" id="disMedCnt">${draft.meds.length} 项</span>
          </div>
          ${baseMeds.length ? `<div style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-blue);margin-bottom:6px">院前绑定：${HB.escapeHtml(baseMeds.map((b) => `${b.diagName}:${b.med.name}`).join(' · '))}</div>` : ''}
          <div id="disMedList"></div>
          <div class="diag-med-adder" style="margin-top:6px">
            <div id="disDrugBox" style="margin-bottom:6px"></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:5px">
              <input class="form-input" id="disDose" placeholder="起始剂量" style="padding:6px 8px;font-size:calc(12.5px * var(--hb-font-scale,1))">
              <select class="form-select" id="disUnit" style="padding:6px 6px;font-size:calc(12.5px * var(--hb-font-scale,1))">${drugVocab.units.map((u) => `<option value="${HB.escapeHtml(u)}">${HB.escapeHtml(u)}</option>`).join('')}</select>
            </div>
            <div style="display:grid;grid-template-columns:0.85fr 1.45fr;gap:5px;margin-bottom:6px">
              <select class="form-select" id="disRoute" style="padding:6px 6px;font-size:calc(12.5px * var(--hb-font-scale,1))">${drugVocab.routes.map((r) => `<option value="${HB.escapeHtml(r.code)}">${HB.escapeHtml(r.label)}</option>`).join('')}</select>
              <select class="form-select" id="disFreq" style="padding:6px 6px;font-size:calc(12.5px * var(--hb-font-scale,1))">${drugVocab.freqs.map((f) => `<option value="${HB.escapeHtml(f.code)}" ${f.code === 'qd8' ? 'selected' : ''}>${HB.escapeHtml(f.label)}</option>`).join('')}</select>
            </div>
            <div style="display:flex;gap:6px">
              <select class="form-select" id="disAction" style="width:86px;padding:6px;font-size:calc(12.5px * var(--hb-font-scale,1))">${actions.map((a) => `<option value="${a}">${a}</option>`).join('')}</select>
              <input class="form-input" id="disDuration" placeholder="疗程/注意事项（如 长期规律）" style="flex:1;padding:6px 8px;font-size:calc(12.5px * var(--hb-font-scale,1))">
              <button class="primary-btn xs" id="btnDisAddMed" type="button" style="flex-shrink:0">+ 添加</button>
            </div>
          </div>
        </div>

        <div class="form-field"><label>随访与复查计划</label><textarea class="form-textarea" id="disFollowup" style="min-height:66px">${HB.escapeHtml(draft.followup)}</textarea></div>
        <div class="form-field"><label>返诊红旗警示</label><textarea class="form-textarea" id="disRedFlags" style="min-height:54px">${HB.escapeHtml(draft.redFlags)}</textarea></div>

        <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px">
          <button class="primary-btn secondary" id="btnDisCopy" type="button" style="width:100%">复制出院方案文本</button>
          <div style="display:flex;gap:8px">
            <button class="primary-btn secondary" id="btnDisSaveOnly" type="button" style="flex:1">保存方案草稿</button>
            <button class="primary-btn" id="btnDisArchive" type="button" style="flex:1.2">${pt.archived ? '更新出院方案' : '确认出院并归档'}</button>
          </div>
          ${pt.archived ? '<button class="primary-btn xs warn" id="btnDisRestore" type="button" style="width:100%">恢复为在院状态</button>' : ''}
        </div>
      `, (mb) => {
        const listEl = mb.querySelector('#disMedList');
        const cntEl = mb.querySelector('#disMedCnt');
        const doseInp = mb.querySelector('#disDose');
        const unitSel = mb.querySelector('#disUnit');
        const routeSel = mb.querySelector('#disRoute');
        const freqSel = mb.querySelector('#disFreq');
        const actSel = mb.querySelector('#disAction');
        const durInp = mb.querySelector('#disDuration');

        const disDrugCtrl = HB.ui.mountComboBox(mb.querySelector('#disDrugBox'), {
          placeholder: '搜索全量 2,200+ 药名或手动输入出院带药',
          items: drugVocab.drugs,
          multi: false,
          allowCustom: true,
          onChange: (picked) => {
            if (!picked) return;
            const reg = HB.parseDrugStartRegimen(picked);
            if (reg.dose) doseInp.value = reg.dose;
            if (reg.unit && Array.from(unitSel.options).some((o) => o.value === reg.unit)) unitSel.value = reg.unit;
            if (reg.route && Array.from(routeSel.options).some((o) => o.value === reg.route)) routeSel.value = reg.route;
            if (reg.freq && Array.from(freqSel.options).some((o) => o.value === reg.freq)) freqSel.value = reg.freq;
          },
        });
        if (!HB.nrdlDrugList) {
          HB.ensureFullDrugCatalog().then((full) => disDrugCtrl.setItems(full));
        }

        const renderDisMeds = () => {
          if (cntEl) cntEl.textContent = `${draft.meds.length} 项`;
          listEl.innerHTML = draft.meds.map((m, idx) => `
            <div class="dis-med-card">
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
                <div style="min-width:0;flex:1">
                  <div style="font-size:calc(13px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-ink-strong)">${HB.escapeHtml(m.regimen || m.name)}</div>
                  ${m.diagRef ? `<div style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-top:2px">对应诊断：${HB.escapeHtml(m.diagRef)}</div>` : ''}
                </div>
                <button type="button" class="table-switch-btn" data-dis-rm="${idx}" style="flex-shrink:0">移除</button>
              </div>
              <div class="dis-act-row">
                ${actions.map((ac) => `<button type="button" class="dis-act-pill ${m.action === ac ? 'active' : ''}" data-dis-act="${idx}::${ac}">${ac}</button>`).join('')}
                <input class="form-input" data-dis-dur="${idx}" value="${HB.escapeHtml(m.duration || '')}" placeholder="疗程与嘱托" style="flex:1;min-width:110px;padding:4px 8px;font-size:calc(11.5px * var(--hb-font-scale,1))">
              </div>
            </div>
          `).join('') || '<div class="empty-state" style="padding:12px">暂无出院带药条目，可在下方搜索添加</div>';

          listEl.querySelectorAll('[data-dis-rm]').forEach((b) => {
            b.onclick = () => { draft.meds.splice(Number(b.dataset.disRm), 1); renderDisMeds(); };
          });
          listEl.querySelectorAll('[data-dis-act]').forEach((b) => {
            b.onclick = () => {
              const [idxStr, ac] = b.dataset.disAct.split('::');
              draft.meds[Number(idxStr)].action = ac;
              renderDisMeds();
            };
          });
          listEl.querySelectorAll('[data-dis-dur]').forEach((inp) => {
            inp.oninput = (ev) => { draft.meds[Number(inp.dataset.disDur)].duration = ev.target.value; };
          });
        };
        renderDisMeds();

        mb.querySelector('#btnDisAddMed').onclick = () => {
          const typed = mb.querySelector('#disDrugBox .combo-inp')?.value.trim() || '';
          const picked = disDrugCtrl?.getValue();
          const name = picked?.name || typed;
          if (!name) { HB.showToast('请输入或选择药品名称'); return; }
          const doseStr = doseInp.value.trim() ? `${doseInp.value.trim()}${unitSel.value}` : '';
          const regimen = [name, doseStr, routeSel.value, freqSel.value].filter(Boolean).join(' ');
          draft.meds.push({
            id: 'dm-' + Date.now(),
            name,
            regimen,
            action: actSel.value || '新增',
            diagRef: pt.mainDiagnosis?.name || '',
            duration: durInp.value.trim() || '按医嘱规律服用',
            note: '',
          });
          disDrugCtrl.setValue(null);
          doseInp.value = '';
          durInp.value = '';
          renderDisMeds();
        };

        const collectPlan = () => ({
          dischargeTime: HB.fromDateTimeLocal(mb.querySelector('#disTime').value),
          outcome: mb.querySelector('#disOutcome').value,
          diagnosesText: mb.querySelector('#disDiags').value.trim(),
          hospitalCourse: mb.querySelector('#disCourse').value.trim(),
          meds: draft.meds.map((m) => ({ ...m })),
          followup: mb.querySelector('#disFollowup').value.trim(),
          redFlags: mb.querySelector('#disRedFlags').value.trim(),
        });

        mb.querySelector('#btnDisCopy').onclick = () => {
          HB.copyText(HB.buildDischargeSummary(pt, collectPlan()), '已复制出院小结与治疗方案');
        };
        mb.querySelector('#btnDisSaveOnly').onclick = async () => {
          const plan = collectPlan();
          await HB.patientsRepo.upsert({ ...pt, dischargeTime: plan.dischargeTime, dischargePlan: plan });
          HB.modal.close();
          HB.haptic('success'); HB.showToast('出院方案草稿已保存');
          HB.state.ptSubTab = 'record';
          HB.state.ptHandoffFmt = 'discharge';
          HB.views.renderPatientDetail(pt.id);
        };
        mb.querySelector('#btnDisArchive').onclick = async () => {
          const plan = collectPlan();
          await HB.patientsRepo.upsert({ ...pt, archived: true, dischargeTime: plan.dischargeTime, dischargePlan: plan });
          HB.modal.close();
          HB.haptic('success'); HB.showToast('已生成出院方案并归档');
          HB.state.ptSubTab = 'record';
          HB.state.ptHandoffFmt = 'discharge';
          HB.views.renderPatientDetail(pt.id);
        };
        const restBtn = mb.querySelector('#btnDisRestore');
        if (restBtn) {
          restBtn.onclick = async () => {
            await HB.patientsRepo.upsert({ ...pt, archived: false });
            HB.modal.close();
            HB.haptic('light'); HB.showToast('已恢复在院');
            HB.views.renderPatientDetail(pt.id);
          };
        }
      });
    };

    const openEditProfileModal = () => {
      const formHtml = HB._patientFormHelper ? HB._patientFormHelper.buildProfileFieldsHtml(pt, 'ep') : '<div class="empty-state">请先从管床列表进入以加载完整档案表单</div>';
      const suppCount = (pt.supplementDiagnoses || []).length;
      HB.modal.open(`患者档案 · ${pt.bed} ${pt.name}`, `
        <div id="epModalBody">
          ${formHtml}
          ${suppCount ? `<button class="table-switch-btn" id="btnEpOpenSupp" type="button" style="width:100%;margin:4px 0 8px;text-align:left">已记录 ${suppCount} 条补充诊断 · 点击管理 ›</button>` : ''}
          <button class="primary-btn" id="btnSaveEpModal" type="button" style="width:100%;margin-top:8px;margin-bottom:10px">保存患者档案</button>
          <div style="display:flex;gap:8px">
            <button class="primary-btn xs warn" id="btnEpArchive" type="button" style="flex:1">${pt.archived ? '查看出院方案' : '出院与方案'}</button>
            ${pt.archived ? '<button class="primary-btn xs secondary" id="btnEpRestore" type="button" style="flex:0.8">恢复在院</button>' : ''}
            <button class="primary-btn xs danger" id="btnEpDelete" type="button" style="flex:1">删除患者</button>
          </div>
        </div>
      `, (mb) => {
        const collect = HB._patientFormHelper ? HB._patientFormHelper.mountProfileFields(mb, pt, 'ep') : null;
        const epSuppBtn = document.getElementById('btnEpOpenSupp');
        if (epSuppBtn) epSuppBtn.onclick = () => { HB.modal.close(); openSupplementDiagModal(); };
        document.getElementById('btnSaveEpModal').onclick = async () => {
          const formData = collect ? collect() : {};
          if (!formData.bed || !formData.name) { HB.showToast('请填写床号与姓名'); return; }
          await HB.patientsRepo.upsert({
            ...pt,
            ...formData,
          });
          HB.modal.close();
          HB.haptic('success'); HB.showToast('档案已保存');
          HB.views.renderPatientDetail(pt.id);
        };
        document.getElementById('btnEpArchive').onclick = () => {
          HB.modal.close();
          openDischargeModal();
        };
        const restEp = document.getElementById('btnEpRestore');
        if (restEp) {
          restEp.onclick = async () => {
            await HB.patientsRepo.upsert({ ...pt, archived: false });
            HB.modal.close();
            HB.showToast('已恢复在院');
            HB.views.renderPatientDetail(pt.id);
          };
        }
        let delConfirm = false;
        let delTimer = null;
        document.getElementById('btnEpDelete').onclick = async () => {
          const delBtn = document.getElementById('btnEpDelete');
          if (!delConfirm) {
            delConfirm = true;
            delBtn.textContent = '确认永久删除？';
            delTimer = setTimeout(() => { delConfirm = false; if (delBtn) delBtn.textContent = '删除患者'; }, 3500);
            return;
          }
          if (delTimer) clearTimeout(delTimer);
          await HB.patientsRepo.remove(pt.id);
          HB.modal.close();
          HB.showToast('已删除');
          HB.navigate('#/patients');
        };
      });
    };

    const openPtOrderModal = (reuseInput = null) => {
      const isGroupReuse = Array.isArray(reuseInput) && reuseInput.length > 1;
      const modalTitle = isGroupReuse ? '整组复用下达医嘱' : (reuseInput ? '复用下达医嘱' : `下达医嘱 · ${pt.bed} ${pt.name}`);
      HB.modal.open(modalTitle, `
        <div id="ordModalComposer"></div>
        <button class="primary-btn" id="btnOrdModalSave" type="button" style="width:100%">保存医嘱</button>
      `, (mb) => {
        const saveBtn = mb.querySelector('#btnOrdModalSave');
        const composer = HB.ui.mountOrderComposer(mb.querySelector('#ordModalComposer'), {
          patient: pt,
          onQueueChange: (qCnt) => {
            if (saveBtn) saveBtn.textContent = qCnt > 0 ? `成组下达（待加 +${qCnt} 项）` : '保存医嘱';
          },
        });
        if (isGroupReuse) composer.fillFromOrderGroup(reuseInput);
        else if (reuseInput) composer.fillFromOrder(reuseInput);
        saveBtn.onclick = async () => {
          const recList = composer.getOrderRecords();
          if (!recList.length) { HB.showToast('请选择或输入医嘱内容'); return; }
          const nowTs = Date.now();
          const newRecs = recList.map((r, idx) => ({
            id: `ord-${nowTs}-${idx}`,
            stoppedAt: '',
            done: false,
            ...r,
          }));
          await HB.patientsRepo.upsert({ ...pt, orders: [...newRecs, ...(pt.orders || [])] });
          HB.modal.close();
          HB.haptic('success');
          HB.showToast(newRecs.length >= 2 ? `已成组保存 ${newRecs.length} 条医嘱` : '医嘱已保存');
          HB.state.ptSubTab = 'orders';
          HB.views.renderPatientDetail(pt.id);
        };
      });
    };

    const openPtVitalModal = () => {
      const vNotes = HB.clinicalVocab?.orderVocab?.vitalNotes || [];
      HB.modal.open('记录生命体征', `
        <div class="form-grid-2">
          <div class="form-field"><label>时间</label><input class="form-input" id="vtTime" type="datetime-local" value="${HB.nowDateTimeLocal()}"></div>
          <div class="form-field"><label>体温 · ℃</label><input class="form-input" id="vtT" type="number" step="0.1" placeholder="36.8"></div>
          <div class="form-field"><label>收缩压 · mmHg</label><input class="form-input" id="vtSbp" type="number" placeholder="125"></div>
          <div class="form-field"><label>舒张压 · mmHg</label><input class="form-input" id="vtDbp" type="number" placeholder="76"></div>
          <div class="form-field"><label>心率 · /分</label><input class="form-input" id="vtHr" type="number" placeholder="82"></div>
          <div class="form-field"><label>呼吸 · /分</label><input class="form-input" id="vtRr" type="number" placeholder="18"></div>
          <div class="form-field"><label>血氧 · %</label><input class="form-input" id="vtSpo2" type="number" placeholder="98"></div>
          <div class="form-field"><label>状态备注</label><input class="form-input" id="vtNote" placeholder="可点下方快捷词"></div>
        </div>
        ${vNotes.length ? `<div class="chip-scroll">${vNotes.map((n) => `<button type="button" class="chip" data-vnote="${HB.escapeHtml(n)}">${HB.escapeHtml(n)}</button>`).join('')}</div>` : ''}
        <button class="primary-btn" id="btnAddVital" type="button" style="width:100%">保存体征</button>
      `, (mb) => {
        mb.querySelectorAll('[data-vnote]').forEach((b) => { b.onclick = () => { const inp = document.getElementById('vtNote'); inp.value = inp.value ? `${inp.value} · ${b.dataset.vnote}` : b.dataset.vnote; }; });
        document.getElementById('btnAddVital').onclick = async () => {
          const item = {
            id: 'v-' + Date.now(), time: HB.fromDateTimeLocal(document.getElementById('vtTime').value),
            t: document.getElementById('vtT').value.trim(), sbp: document.getElementById('vtSbp').value.trim(),
            dbp: document.getElementById('vtDbp').value.trim(), hr: document.getElementById('vtHr').value.trim(),
            rr: document.getElementById('vtRr').value.trim(), spo2: document.getElementById('vtSpo2').value.trim(),
            note: document.getElementById('vtNote').value.trim(),
          };
          if (!item.t && !item.sbp && !item.dbp && !item.hr && !item.rr && !item.spo2) {
            HB.showToast('请至少填写 1 项体征数值'); return;
          }
          await HB.patientsRepo.upsert({ ...pt, vitals: [item, ...(pt.vitals || [])] });
          HB.modal.close(); HB.haptic('success'); HB.showToast('体征已保存');
          HB.state.ptSubTab = 'monitor'; HB.state.ptMonSub = 'vitals';
          HB.views.renderPatientDetail(pt.id);
        };
      });
    };

    const openPtIoModal = () => {
      HB.modal.open('记录出入量', `
        <div class="form-grid-2">
          <div class="form-field"><label>统计截止时刻</label><input class="form-input" id="ioTime" type="datetime-local" value="${HB.nowDateTimeLocal()}"></div>
          <div class="form-field"><label>时段</label><select class="form-select" id="ioPeriod"><option value="24h">24h</option><option value="白班">白班</option><option value="夜班">夜班</option></select></div>
          <div class="form-field"><label>静脉入量 · mL</label><input class="form-input" id="ioIv" type="number" placeholder="1500"></div>
          <div class="form-field"><label>经口入量 · mL</label><input class="form-input" id="ioPo" type="number" placeholder="800"></div>
          <div class="form-field"><label>尿量 · mL</label><input class="form-input" id="ioUrine" type="number" placeholder="1800"></div>
          <div class="form-field"><label>其他出量 · mL</label><input class="form-input" id="ioOther" type="number" placeholder="0"></div>
        </div>
        <button class="primary-btn" id="btnAddIo" type="button" style="width:100%">保存出入量</button>
      `, () => {
        document.getElementById('btnAddIo').onclick = async () => {
          const ioTime = HB.fromDateTimeLocal(document.getElementById('ioTime').value);
          const rec = {
            id: 'io-' + Date.now(), time: ioTime, date: ioTime.slice(0, 10),
            period: document.getElementById('ioPeriod').value, ivIn: document.getElementById('ioIv').value.trim(),
            poIn: document.getElementById('ioPo').value.trim(), urineOut: document.getElementById('ioUrine').value.trim(),
            otherOut: document.getElementById('ioOther').value.trim(),
          };
          if (!rec.ivIn && !rec.poIn && !rec.urineOut && !rec.otherOut) {
            HB.showToast('请至少填写 1 项出入量数值'); return;
          }
          await HB.patientsRepo.upsert({ ...pt, ioLogs: [rec, ...(pt.ioLogs || [])] });
          HB.modal.close(); HB.haptic('success'); HB.showToast('出入量已保存');
          HB.state.ptSubTab = 'monitor'; HB.state.ptMonSub = 'vitals';
          HB.views.renderPatientDetail(pt.id);
        };
      });
    };

    const openPtBg7Modal = () => {
      const bgSlots = [
        { k: 'fast', l: '空腹', t: '06:30' }, { k: 'b2h', l: '早后', t: '09:00' }, { k: 'preL', l: '午前', t: '11:30' }, { k: 'l2h', l: '午后', t: '14:00' },
        { k: 'preD', l: '晚前', t: '17:30' }, { k: 'd2h', l: '晚后', t: '20:00' }, { k: 'bed', l: '睡前', t: '22:00' }, { k: 'h3', l: '夜间', t: '03:00' },
      ];
      HB.modal.open('录入 7/8 点血糖谱 · mmol/L', `
        <div class="form-field"><label>记录基准时刻</label><input class="form-input" id="bgTime" type="datetime-local" value="${HB.nowDateTimeLocal()}"></div>
        <div class="bg7-grid" style="margin-bottom:12px">
          ${bgSlots.map((s) => `<div><div class="bg7-k">${s.l} <span style="font-size:9.5px;opacity:0.75">${s.t}</span></div><input class="form-input" style="padding:5px;text-align:center" data-bgk="${s.k}" type="number" step="0.1" placeholder="-"></div>`).join('')}
        </div>
        <button class="primary-btn" id="btnSaveBg7" type="button" style="width:100%">保存血糖谱</button>
      `, (mb) => {
        document.getElementById('btnSaveBg7').onclick = async () => {
          const bgTime = HB.fromDateTimeLocal(document.getElementById('bgTime').value);
          const rec = { time: bgTime, date: bgTime.slice(0, 10) };
          let hasAny = false;
          mb.querySelectorAll('[data-bgk]').forEach((i) => {
            const v = i.value.trim();
            rec[i.dataset.bgk] = v;
            if (v !== '') hasAny = true;
          });
          if (!hasAny) { HB.showToast('请至少填写 1 个时间点血糖'); return; }
          await HB.patientsRepo.upsert({ ...pt, bg7: [rec, ...(pt.bg7 || [])] });
          HB.modal.close(); HB.haptic('success'); HB.showToast('血糖谱已保存');
          HB.state.ptSubTab = 'monitor'; HB.state.ptMonSub = 'vitals';
          HB.views.renderPatientDetail(pt.id);
        };
      });
    };

    /* -------------------- 共用组件：检验极速录入（持久化草稿 + 定性胶囊 + 实时异常提示） -------------------- */
    const getLabDraftState = (ptId) => {
      HB.state.ptLabDrafts = HB.state.ptLabDrafts || {};
      if (!HB.state.ptLabDrafts[ptId]) {
        HB.state.ptLabDrafts[ptId] = { time: HB.nowDateTimeLocal(), values: {}, customItems: [] };
      }
      const d = HB.state.ptLabDrafts[ptId];
      if (!d.values || typeof d.values !== 'object') d.values = {};
      if (!Array.isArray(d.customItems)) d.customItems = [];
      if (!d.time) d.time = HB.nowDateTimeLocal();
      return d;
    };

    const evalDraftSingle = (item, rawVal, ptObj) => {
      const s = String(rawVal ?? '').trim();
      if (!s) return null;
      const ev = HB.evaluateLabRecord({ values: { [item.key]: s } }, ptObj);
      const st = ev.statuses?.[item.key]?.status || 'ok';
      if (st === 'crit') return { status: 'crit', text: '▲ 危急' };
      if (st === 'warn') {
        const tgt = ev.statuses?.[item.key]?.target;
        const nv = parseFloat(s);
        if (Number.isFinite(nv) && tgt?.low !== null && tgt?.low !== undefined && nv < tgt.low) return { status: 'warn', text: '↓ 偏低' };
        if (Number.isFinite(nv) && tgt?.high !== null && tgt?.high !== undefined && nv > tgt.high) return { status: 'warn', text: '↑ 偏高' };
        return { status: 'warn', text: '◆ 异常' };
      }
      return { status: 'ok', text: '✓ 达标' };
    };

    const openQuickSingleLabModal = (key, ptObj, onSaved) => {
      const item = HB.labMap.get(key);
      if (!item) return;
      const prevVal = (ptObj.labs || [])[0]?.values?.[key];
      const tgt = HB.getPatientTarget(key, ptObj);
      const isQual = item.type === 'qual';
      const qualOpts = isQual ? HB.getLabQualOptions(item) : [];
      let curVal = '';

      HB.modal.open(`快录 · ${item.abbr} ${item.name}`, `
        <div class="card card-accent-teal" style="background:var(--hb-tip-bg);padding:8px 11px;margin-bottom:10px">
          <div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted)">个体化目标：<strong style="color:var(--hb-text)">${HB.escapeHtml(tgt.label || '-')}</strong>${prevVal !== undefined && prevVal !== '' ? ` · 上次：<strong class="num-tab">${HB.escapeHtml(String(prevVal))}</strong>` : ''}</div>
        </div>
        <div class="form-field" style="margin-bottom:8px">
          <label>采血 / 回报时间</label>
          <input class="form-input" id="qsLabTime" type="datetime-local" value="${HB.nowDateTimeLocal()}">
        </div>
        ${isQual ? `
          <div class="form-field" style="margin-bottom:10px">
            <label>点选结果（或下方手填）</label>
            <div class="lab-qual-pills" style="margin-bottom:8px">
              ${qualOpts.map((op) => `<button type="button" class="lab-qual-pill" data-qsl-opt="${HB.escapeHtml(op)}">${HB.escapeHtml(op)}</button>`).join('')}
            </div>
            <input class="form-input" id="qsLabVal" placeholder="其他定性/滴度描述" value="">
          </div>
        ` : `
          <div class="form-field" style="margin-bottom:10px">
            <label style="display:flex;justify-content:space-between;align-items:center">
              <span>检测数值</span>
              <span id="qsLabLive" class="lab-live-tag"></span>
            </label>
            <div class="lab-inp-wrap">
              <input class="form-input" id="qsLabVal" type="text" inputmode="decimal" placeholder="${HB.escapeHtml(prevVal !== undefined ? '上次 ' + prevVal : '输入数值')}" autofocus>
              ${item.unit ? `<span class="lab-inp-unit">${HB.escapeHtml(item.unit)}</span>` : ''}
            </div>
          </div>
        `}
        <button class="primary-btn" id="btnQsLabSave" type="button" style="width:100%">保存这一项</button>
      `, (mb) => {
        const inp = mb.querySelector('#qsLabVal');
        const live = mb.querySelector('#qsLabLive');
        const syncLive = () => {
          curVal = inp.value.trim();
          if (live) {
            const ev = evalDraftSingle(item, curVal, ptObj);
            live.textContent = ev ? ev.text : '';
            live.className = `lab-live-tag${ev ? ' is-' + ev.status : ''}`;
          }
        };
        inp.oninput = syncLive;
        mb.querySelectorAll('[data-qsl-opt]').forEach((b) => {
          b.onclick = () => {
            const v = b.dataset.qslOpt;
            mb.querySelectorAll('[data-qsl-opt]').forEach((x) => x.classList.toggle('active', x === b));
            inp.value = v;
            syncLive();
          };
        });
        mb.querySelector('#btnQsLabSave').onclick = async () => {
          const val = inp.value.trim();
          if (!val) { HB.showToast('请输入或点选检验结果'); return; }
          const rec = { id: `lab-${Date.now()}`, time: HB.fromDateTimeLocal(mb.querySelector('#qsLabTime').value), values: { [key]: val } };
          await HB.patientsRepo.upsert({ ...ptObj, labs: [rec, ...(ptObj.labs || [])] });
          HB.modal.close();
          HB.haptic('success');
          HB.showToast(`已保存 ${item.abbr}: ${val}${item.unit ? ' ' + item.unit : ''}`);
          if (typeof onSaved === 'function') onSaved();
          else HB.views.renderPatientDetail(ptObj.id);
        };
      });
    };

    const mountLabEntryUI = (container, ptObj, opts = {}) => {
      const cats = HB.labCatalog?.categories || [];
      const pkgs = HB.labCatalog?.quickPackages || [];
      const labsList = ptObj.labs || [];
      const draft = getLabDraftState(ptObj.id);
      let activePkg = opts.initialPkg !== undefined ? opts.initialPkg : (HB.state.ptLabPkg || (opts.compact ? (pkgs[0]?.id || '') : ''));
      let retestKeys = opts.retestKeys || HB.state.ptLabRetestKeys || null;
      let searchQ = '';
      const openCats = new Set(cats.slice(0, 1).map((c) => c.id));

      const lastLabKeys = labsList[0] ? Object.keys(labsList[0].values || {}).filter((k) => HB.labMap.has(k)) : [];

      container.innerHTML = `
        <div class="entry-top-bar">
          ${opts.showOcr ? `
            <button class="primary-btn xs secondary" id="leOcrBtn" type="button">${HB.ico('camera', 14)} 拍单识字</button>
            <button class="primary-btn xs secondary" id="lePasteBtn" type="button">${HB.ico('file', 14)} 粘贴</button>
          ` : ''}
          <input class="form-input entry-time-inp" id="leTime" type="datetime-local" value="${HB.escapeHtml(draft.time)}">
        </div>
        <div id="leDraftHost"></div>
        <div class="hb-search-box" style="margin-bottom:8px;background:var(--hb-zebra)">
          ${HB.ico('search', 14)}
          <input id="leSearch" type="search" placeholder="搜索检验项：K+ / 肌酐 / 尿蛋白 / 血气 / xj">
          <button class="search-clear-btn" id="leSearchClr" type="button" hidden>✕</button>
        </div>
        <div class="chip-scroll" id="lePkgBar" style="margin:0 0 8px">
          <button class="chip ${!activePkg && !retestKeys ? 'active' : ''}" data-le-pkg="" type="button">按 15 大类</button>
          ${lastLabKeys.length ? `<button class="chip ${retestKeys ? 'active' : ''}" data-le-pkg="__retest__" type="button">复测上次 (${lastLabKeys.length})</button>` : ''}
          ${pkgs.map((pk) => `<button class="chip ${activePkg === pk.id && !retestKeys ? 'active' : ''}" data-le-pkg="${pk.id}" type="button">${HB.escapeHtml(pk.name)}</button>`).join('')}
        </div>
        <div id="leFieldsHost"></div>
        <div class="lab-custom-add">
          <div style="font-size:calc(11.5px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-muted);margin-bottom:5px">自定义其他指标（可连续添加）</div>
          <div style="display:grid;grid-template-columns:1.2fr 0.9fr 0.7fr auto;gap:5px">
            <input class="form-input" id="leCustomK" placeholder="指标名" style="padding:6px 7px;font-size:calc(12px * var(--hb-font-scale,1))">
            <input class="form-input" id="leCustomV" placeholder="数值/结果" style="padding:6px 7px;font-size:calc(12px * var(--hb-font-scale,1))">
            <input class="form-input" id="leCustomU" placeholder="单位" style="padding:6px 7px;font-size:calc(12px * var(--hb-font-scale,1))">
            <button class="primary-btn xs secondary" id="leCustomAddBtn" type="button" style="padding:0 10px">添加</button>
          </div>
        </div>
        <button class="primary-btn" id="leSaveBtn" type="button" style="width:100%;margin-top:10px">保存化验单</button>
      `;

      const draftHost = container.querySelector('#leDraftHost');
      const fieldsHost = container.querySelector('#leFieldsHost');
      const saveBtn = container.querySelector('#leSaveBtn');
      const searchInp = container.querySelector('#leSearch');
      const searchClr = container.querySelector('#leSearchClr');
      const timeInp = container.querySelector('#leTime');

      timeInp.onchange = () => { draft.time = timeInp.value; };

      const countDraftItems = () => Object.values(draft.values).filter((v) => String(v).trim() !== '').length + draft.customItems.length;

      const renderDraftBar = () => {
        const entries = Object.entries(draft.values).filter(([, v]) => String(v).trim() !== '');
        const total = entries.length + draft.customItems.length;
        saveBtn.textContent = total > 0 ? `保存化验单（已填 ${total} 项）` : '保存化验单';
        if (!total) { draftHost.innerHTML = ''; return; }
        draftHost.innerHTML = `
          <div class="lab-draft-bar">
            <div class="lab-draft-head">
              <span>已填 <strong>${total}</strong> 项草稿（切套餐/换搜索不丢失）</span>
              <button class="table-switch-btn" id="leClearDraft" type="button" style="color:var(--hb-danger-title)">清空</button>
            </div>
            <div class="lab-draft-chips">
              ${entries.map(([k, v]) => {
                const it = HB.labMap.get(k) || { key: k, abbr: k, name: k };
                const ev = evalDraftSingle(it, v, ptObj);
                const cls = ev?.status === 'crit' ? 'is-crit' : ev?.status === 'warn' ? 'is-warn' : 'is-ok';
                return `<span class="lab-draft-chip ${cls}">${HB.escapeHtml(it.abbr)} <strong>${HB.escapeHtml(String(v))}</strong><button type="button" data-le-rm="${HB.escapeHtml(k)}" aria-label="移除">×</button></span>`;
              }).join('')}
              ${draft.customItems.map((ci, idx) => `<span class="lab-draft-chip">${HB.escapeHtml(ci.k)} <strong>${HB.escapeHtml(ci.v)}</strong>${ci.u ? ` ${HB.escapeHtml(ci.u)}` : ''}<button type="button" data-le-rmc="${idx}" aria-label="移除">×</button></span>`).join('')}
            </div>
          </div>
        `;
        draftHost.querySelector('#leClearDraft').onclick = () => {
          draft.values = {};
          draft.customItems = [];
          renderDraftBar();
          renderFields();
        };
        draftHost.querySelectorAll('[data-le-rm]').forEach((b) => {
          b.onclick = () => {
            delete draft.values[b.dataset.leRm];
            renderDraftBar();
            renderFields();
          };
        });
        draftHost.querySelectorAll('[data-le-rmc]').forEach((b) => {
          b.onclick = () => {
            draft.customItems.splice(Number(b.dataset.leRmc), 1);
            renderDraftBar();
          };
        });
      };

      const renderItemRow = (it) => {
        const curVal = draft.values[it.key] ?? '';
        const prevVal = labsList[0]?.values?.[it.key];
        const tgt = HB.getPatientTarget(it.key, ptObj);
        const ev = evalDraftSingle(it, curVal, ptObj);
        if (it.type === 'qual') {
          const qOpts = HB.getLabQualOptions(it);
          return `
            <div class="lab-entry-card ${ev ? 'is-' + ev.status : ''}" data-le-card="${it.key}">
              <div class="lab-entry-head">
                <span class="lab-entry-title"><strong>${HB.escapeHtml(it.abbr)}</strong> ${HB.escapeHtml(it.name)}</span>
                <span class="lab-entry-meta">
                  <span class="lab-live-tag${ev ? ' is-' + ev.status : ''}" data-le-live="${it.key}">${ev ? ev.text : ''}</span>
                  <button type="button" class="lab-info-dot" data-le-info="${it.key}" title="临床意义">ⓘ</button>
                </span>
              </div>
              <div class="lab-qual-pills">
                ${qOpts.map((op) => `<button type="button" class="lab-qual-pill ${curVal === op ? 'active' : ''}" data-le-qkey="${it.key}" data-le-qval="${HB.escapeHtml(op)}">${HB.escapeHtml(op)}</button>`).join('')}
                <input class="form-input lab-qual-other" data-le-inp="${it.key}" placeholder="其他" value="${qOpts.includes(curVal) ? '' : HB.escapeHtml(curVal)}">
              </div>
            </div>
          `;
        }
        return `
          <div class="lab-entry-card ${ev ? 'is-' + ev.status : ''}" data-le-card="${it.key}">
            <div class="lab-entry-head">
              <span class="lab-entry-title"><strong>${HB.escapeHtml(it.abbr)}</strong> ${HB.escapeHtml(it.name)}</span>
              <span class="lab-entry-meta">
                <span class="lab-live-tag${ev ? ' is-' + ev.status : ''}" data-le-live="${it.key}">${ev ? ev.text : ''}</span>
                <button type="button" class="lab-info-dot" data-le-info="${it.key}" title="临床意义">ⓘ</button>
              </span>
            </div>
            <div class="lab-inp-wrap">
              <input class="form-input" data-le-inp="${it.key}" type="text" inputmode="decimal" placeholder="${HB.escapeHtml(prevVal !== undefined ? '上次 ' + prevVal : (tgt.label || '输入数值'))}" value="${HB.escapeHtml(curVal)}">
              ${it.unit ? `<span class="lab-inp-unit">${HB.escapeHtml(it.unit)}</span>` : ''}
            </div>
          </div>
        `;
      };

      const renderFields = () => {
        const q = searchQ.trim();
        if (q) {
          const hits = HB.searchLabs(q).slice(0, 36);
          fieldsHost.innerHTML = hits.length
            ? `<div class="lab-entry-grid">${hits.map(renderItemRow).join('')}</div>`
            : `<div class="empty-state" style="padding:18px 8px">未找到「${HB.escapeHtml(q)}」，可在下方「自定义其他指标」添加</div>`;
        } else if (retestKeys && retestKeys.length) {
          const items = retestKeys.map((k) => HB.labMap.get(k)).filter(Boolean);
          fieldsHost.innerHTML = `<div class="lab-entry-grid">${items.map(renderItemRow).join('')}</div>`;
        } else if (activePkg) {
          const pk = pkgs.find((x) => x.id === activePkg);
          const items = (pk?.keys || []).map((k) => HB.labMap.get(k)).filter(Boolean);
          fieldsHost.innerHTML = `<div class="lab-entry-grid">${items.map(renderItemRow).join('')}</div>`;
        } else {
          fieldsHost.innerHTML = cats.map((c) => {
            const isOpen = openCats.has(c.id);
            const filledCnt = (c.items || []).filter((it) => String(draft.values[it.key] || '').trim() !== '').length;
            return `
              <div class="accordion-card" style="margin-bottom:6px">
                <button class="accordion-head" data-le-acc="${c.id}" type="button">
                  <span>${c.order}. ${HB.escapeHtml(c.shortName || c.name)} · ${(c.items || []).length}${filledCnt ? ` <strong style="color:var(--hb-blue)">(${filledCnt}已填)</strong>` : ''}</span>
                  <span>${isOpen ? '▲' : '▾'}</span>
                </button>
                <div class="accordion-body" style="padding:8px" ${isOpen ? '' : 'hidden'}>
                  <div class="lab-entry-grid">${(c.items || []).map(renderItemRow).join('')}</div>
                </div>
              </div>
            `;
          }).join('');
          fieldsHost.querySelectorAll('[data-le-acc]').forEach((b) => {
            b.onclick = () => {
              const cid = b.dataset.leAcc;
              if (openCats.has(cid)) openCats.delete(cid); else openCats.add(cid);
              renderFields();
            };
          });
        }

        const updateCardFeedback = (key, val) => {
          const it = HB.labMap.get(key);
          if (!it) return;
          const ev = evalDraftSingle(it, val, ptObj);
          const card = fieldsHost.querySelector(`[data-le-card="${key}"]`);
          const live = fieldsHost.querySelector(`[data-le-live="${key}"]`);
          if (card) {
            card.classList.remove('is-ok', 'is-warn', 'is-crit');
            if (ev) card.classList.add(`is-${ev.status}`);
          }
          if (live) {
            live.textContent = ev ? ev.text : '';
            live.className = `lab-live-tag${ev ? ' is-' + ev.status : ''}`;
          }
        };

        fieldsHost.querySelectorAll('[data-le-inp]').forEach((inp) => {
          inp.oninput = (e) => {
            const k = inp.dataset.leInp;
            const v = e.target.value.trim();
            if (v) draft.values[k] = v; else delete draft.values[k];
            if (inp.classList.contains('lab-qual-other') && v) {
              fieldsHost.querySelectorAll(`[data-le-qkey="${k}"]`).forEach((b) => b.classList.remove('active'));
            }
            updateCardFeedback(k, v);
            renderDraftBar();
          };
        });
        fieldsHost.querySelectorAll('[data-le-qkey]').forEach((btn) => {
          btn.onclick = () => {
            const k = btn.dataset.leQkey;
            const val = btn.dataset.leQval;
            if (draft.values[k] === val) {
              delete draft.values[k];
              btn.classList.remove('active');
              updateCardFeedback(k, '');
            } else {
              draft.values[k] = val;
              fieldsHost.querySelectorAll(`[data-le-qkey="${k}"]`).forEach((b) => b.classList.toggle('active', b === btn));
              const otherInp = fieldsHost.querySelector(`.lab-qual-other[data-le-inp="${k}"]`);
              if (otherInp) otherInp.value = '';
              updateCardFeedback(k, val);
            }
            renderDraftBar();
          };
        });
        fieldsHost.querySelectorAll('[data-le-info]').forEach((b) => {
          b.onclick = () => HB.openLabInfoModal(b.dataset.leInfo, ptObj);
        });
      };

      const ocrBtn = container.querySelector('#leOcrBtn');
      if (ocrBtn) {
        ocrBtn.onclick = () => {
          if (opts.inModal) HB.modal.close();
          HB.requestNativeOcr('lab', 'camera', (res) => {
            if (res.ok) HB.openLabParseModal(ptObj, res.text || '', res.imageDataUrl || '');
            else if (!res.cancelled) HB.openLabParseModal(ptObj, '', '');
          });
        };
      }
      const pasteBtn = container.querySelector('#lePasteBtn');
      if (pasteBtn) {
        pasteBtn.onclick = () => {
          if (opts.inModal) HB.modal.close();
          HB.openLabParseModal(ptObj, '', '');
        };
      }

      searchInp.oninput = (e) => {
        searchQ = e.target.value;
        searchClr.hidden = !searchQ.trim();
        renderFields();
      };
      searchClr.onclick = () => {
        searchQ = '';
        searchInp.value = '';
        searchClr.hidden = true;
        renderFields();
        searchInp.focus();
      };

      container.querySelectorAll('[data-le-pkg]').forEach((b) => {
        b.onclick = () => {
          const p = b.dataset.lePkg;
          if (p === '__retest__') {
            activePkg = '';
            retestKeys = lastLabKeys;
            HB.state.ptLabRetestKeys = lastLabKeys;
            HB.state.ptLabPkg = '';
          } else {
            retestKeys = null;
            HB.state.ptLabRetestKeys = null;
            activePkg = p;
            HB.state.ptLabPkg = p;
          }
          container.querySelectorAll('[data-le-pkg]').forEach((x) => x.classList.toggle('active', x === b));
          searchQ = ''; searchInp.value = ''; searchClr.hidden = true;
          renderFields();
        };
      });

      container.querySelector('#leCustomAddBtn').onclick = () => {
        const k = container.querySelector('#leCustomK').value.trim();
        const v = container.querySelector('#leCustomV').value.trim();
        const u = container.querySelector('#leCustomU').value.trim();
        if (!k || !v) { HB.showToast('请填写自定义指标名与数值'); return; }
        draft.customItems.push({ k, v, u });
        container.querySelector('#leCustomK').value = '';
        container.querySelector('#leCustomV').value = '';
        container.querySelector('#leCustomU').value = '';
        renderDraftBar();
      };

      saveBtn.onclick = async () => {
        const vals = {};
        for (const [k, v] of Object.entries(draft.values)) {
          if (String(v).trim() !== '') vals[k] = String(v).trim();
        }
        const pendingCk = container.querySelector('#leCustomK').value.trim();
        const pendingCv = container.querySelector('#leCustomV').value.trim();
        const pendingCu = container.querySelector('#leCustomU').value.trim();
        const allCustom = [...draft.customItems];
        if (pendingCk && pendingCv) allCustom.push({ k: pendingCk, v: pendingCv, u: pendingCu });
        for (const ci of allCustom) vals[ci.k] = ci.u ? `${ci.v} ${ci.u}` : ci.v;
        if (!Object.keys(vals).length) { HB.showToast('请至少填写 1 项指标'); return; }
        const rec = { id: `lab-${Date.now()}`, time: HB.fromDateTimeLocal(timeInp.value), values: vals };
        await HB.patientsRepo.upsert({ ...ptObj, labs: [rec, ...(ptObj.labs || [])] });
        delete HB.state.ptLabDrafts[ptObj.id];
        HB.state.ptLabFormOpen = false;
        HB.state.ptLabRetestKeys = null;
        HB.haptic('success');
        HB.showToast(`已保存 ${Object.keys(vals).length} 项检验`);
        if (typeof opts.onSaved === 'function') opts.onSaved(rec);
        else HB.views.renderPatientDetail(ptObj.id);
      };

      renderDraftBar();
      renderFields();
    };

    /* -------------------- 共用组件：检查极速录入（与检验 1:1 同构：持久化草稿 + 平铺卡片 + 批量保存） -------------------- */
    const EXAM_PACKAGES = [
      { id: 'common', name: '常用检查', ids: ['ecg12', 'tte', 'chest_ct', 'head_ct', 'abd_us', 'cxr', 'lower_vein_us', 'ctpa'] },
      { id: 'admission', name: '入院常规套', ids: ['ecg12', 'cxr', 'abd_us', 'tte', 'renal_us'] },
      { id: 'cardiac', name: '胸痛心衰套', ids: ['ecg12', 'tte', 'chest_ct', 'ctpa', 'coronary_cta', 'holter'] },
      { id: 'stroke', name: '卒中头颅套', ids: ['head_ct', 'brain_mri', 'head_cta', 'carotid_us', 'ecg12'] },
      { id: 'endo', name: '内分泌腺体套', ids: ['thyroid_us', 'adrenal_ct', 'pituitary_mri', 'dxa', 'fundus', 'abi'] },
      { id: 'infection', name: '感染发热套', ids: ['chest_ct', 'abd_us', 'tte', 'bronchoscopy', 'pleural_fluid'] },
    ];

    const getExamDraftState = (ptId) => {
      HB.state.ptExamDrafts = HB.state.ptExamDrafts || {};
      if (!HB.state.ptExamDrafts[ptId]) {
        HB.state.ptExamDrafts[ptId] = { time: HB.nowDateTimeLocal(), items: {}, customItems: [], sharedMedia: '' };
      }
      const d = HB.state.ptExamDrafts[ptId];
      if (!d.items || typeof d.items !== 'object') d.items = {};
      if (!Array.isArray(d.customItems)) d.customItems = [];
      if (!d.time) d.time = HB.nowDateTimeLocal();
      return d;
    };

    const isExamDraftFilled = (entry) => {
      if (!entry) return false;
      const hasMetrics = entry.metrics && Object.values(entry.metrics).some((v) => String(v || '').trim() !== '');
      return Boolean(String(entry.impression || '').trim() || String(entry.findings || '').trim() || hasMetrics || entry.mediaDataUrl);
    };

    const mountExamEntryUI = (container, ptObj, opts = {}) => {
      const cats = HB.examTemplates?.categories || [];
      const findExamById = (id) => {
        for (const c of cats) {
          const hit = (c.items || []).find((i) => i.id === id);
          if (hit) return { cat: c, item: hit };
        }
        return null;
      };
      const draft = getExamDraftState(ptObj.id);
      let activePkg = opts.initialPkg !== undefined ? opts.initialPkg : (HB.state.ptExamPkg || '');
      let searchQ = opts.initialSearch || '';
      const openCats = new Set(cats.slice(0, 1).map((c) => c.id));
      const openExtras = new Set();

      const ensureItemDraft = (id) => {
        if (!draft.items[id]) draft.items[id] = { status: 'normal', impression: '', findings: '', metrics: {}, mediaDataUrl: '' };
        if (!draft.items[id].metrics) draft.items[id].metrics = {};
        if (!draft.items[id].status) draft.items[id].status = 'normal';
        return draft.items[id];
      };

      const cleanupEmptyDraft = (id) => {
        const d = draft.items[id];
        if (d && !isExamDraftFilled(d)) delete draft.items[id];
      };

      container.innerHTML = `
        <div class="entry-top-bar">
          <button class="primary-btn xs secondary" id="exOcrBtn" type="button">${HB.ico('camera', 14)} 拍报告识字</button>
          <button class="primary-btn xs secondary" id="exPickImgBtn" type="button">${draft.sharedMedia ? '✓ 已附原图' : '附原图'}</button>
          <input class="form-input entry-time-inp" id="exTimeInp" type="datetime-local" value="${HB.escapeHtml(draft.time)}">
        </div>
        <input type="file" id="exSharedFileInp" accept="image/*" hidden>
        <div id="exDraftHost"></div>
        <div class="hb-search-box" style="margin-bottom:8px;background:var(--hb-zebra)">
          ${HB.ico('search', 14)}
          <input id="exSearch" type="search" placeholder="搜索检查项：心超 / 胸CT / 肺CTA / 支气管镜 / yc" value="${HB.escapeHtml(searchQ)}">
          <button class="search-clear-btn" id="exSearchClr" type="button" ${searchQ ? '' : 'hidden'}>✕</button>
        </div>
        <div class="chip-scroll" id="exPkgBar" style="margin:0 0 8px">
          <button class="chip ${!activePkg ? 'active' : ''}" data-ex-pkg="" type="button">按 8 大类</button>
          ${EXAM_PACKAGES.map((pk) => `<button class="chip ${activePkg === pk.id ? 'active' : ''}" data-ex-pkg="${pk.id}" type="button">${HB.escapeHtml(pk.name)}</button>`).join('')}
        </div>
        <div id="exFieldsHost"></div>
        <div class="lab-custom-add">
          <div style="font-size:calc(11.5px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-muted);margin-bottom:5px">自定义其他检查（可连续添加）</div>
          <div style="display:grid;grid-template-columns:1fr 1.2fr auto auto;gap:5px">
            <input class="form-input" id="exCustomName" placeholder="检查名" style="padding:6px 7px;font-size:calc(12px * var(--hb-font-scale,1))">
            <input class="form-input" id="exCustomImp" placeholder="结论/所见" style="padding:6px 7px;font-size:calc(12px * var(--hb-font-scale,1))">
            <select class="form-select" id="exCustomSt" style="padding:6px 6px;font-size:calc(12px * var(--hb-font-scale,1))">
              <option value="normal">正常</option>
              <option value="abnormal">异常</option>
              <option value="crit">危急</option>
            </select>
            <button class="primary-btn xs secondary" id="exCustomAddBtn" type="button" style="padding:0 10px">添加</button>
          </div>
        </div>
        <button class="primary-btn" id="exSaveBtn" type="button" style="width:100%;margin-top:10px">保存检查</button>
      `;

      const draftHost = container.querySelector('#exDraftHost');
      const fieldsHost = container.querySelector('#exFieldsHost');
      const saveBtn = container.querySelector('#exSaveBtn');
      const searchInp = container.querySelector('#exSearch');
      const searchClr = container.querySelector('#exSearchClr');
      const timeInp = container.querySelector('#exTimeInp');
      const sharedImgBtn = container.querySelector('#exPickImgBtn');
      const sharedFileInp = container.querySelector('#exSharedFileInp');

      timeInp.onchange = () => { draft.time = timeInp.value; };

      const renderDraftBar = () => {
        const filledEntries = Object.entries(draft.items).filter(([, v]) => isExamDraftFilled(v));
        const total = filledEntries.length + draft.customItems.length;
        saveBtn.textContent = total > 0 ? `保存检查（已填 ${total} 项）` : '保存检查';
        if (!total) { draftHost.innerHTML = ''; return; }
        draftHost.innerHTML = `
          <div class="lab-draft-bar">
            <div class="lab-draft-head">
              <span>已填 <strong>${total}</strong> 项草稿（切套餐/换搜索不丢失）</span>
              <button class="table-switch-btn" id="exClearDraft" type="button" style="color:var(--hb-danger-title)">清空</button>
            </div>
            <div class="lab-draft-chips">
              ${filledEntries.map(([id, d]) => {
                const found = findExamById(id);
                const lbl = found?.item?.abbr || found?.item?.name || id;
                const cls = d.status === 'crit' ? 'is-crit' : d.status === 'abnormal' ? 'is-warn' : 'is-ok';
                const tag = d.status === 'crit' ? '危急' : d.status === 'abnormal' ? '异常' : '正常';
                return `<span class="lab-draft-chip ${cls}">${HB.escapeHtml(lbl)} <strong>${tag}</strong><button type="button" data-ex-rm="${HB.escapeHtml(id)}" aria-label="移除">×</button></span>`;
              }).join('')}
              ${draft.customItems.map((ci, idx) => {
                const cls = ci.status === 'crit' ? 'is-crit' : ci.status === 'abnormal' ? 'is-warn' : 'is-ok';
                return `<span class="lab-draft-chip ${cls}">${HB.escapeHtml(ci.name)}<button type="button" data-ex-rmc="${idx}" aria-label="移除">×</button></span>`;
              }).join('')}
            </div>
          </div>
        `;
        draftHost.querySelector('#exClearDraft').onclick = () => {
          draft.items = {};
          draft.customItems = [];
          draft.sharedMedia = '';
          sharedImgBtn.textContent = '附原图';
          renderDraftBar();
          renderFields();
        };
        draftHost.querySelectorAll('[data-ex-rm]').forEach((b) => {
          b.onclick = () => {
            delete draft.items[b.dataset.exRm];
            renderDraftBar();
            renderFields();
          };
        });
        draftHost.querySelectorAll('[data-ex-rmc]').forEach((b) => {
          b.onclick = () => {
            draft.customItems.splice(Number(b.dataset.exRmc), 1);
            renderDraftBar();
          };
        });
      };

      const renderItemCard = (item) => {
        const d = draft.items[item.id];
        const filled = isExamDraftFilled(d);
        const curSt = d?.status || 'normal';
        const stCls = filled ? (curSt === 'crit' ? 'is-crit' : curSt === 'abnormal' ? 'is-warn' : 'is-ok') : '';
        const isExtraOpen = openExtras.has(item.id);
        const mList = Array.isArray(item.metrics) ? item.metrics : [];
        const qfs = Array.isArray(item.quickFindings) ? item.quickFindings : [];
        const curImp = d?.impression || '';
        const curFind = d?.findings || '';
        return `
          <div class="lab-entry-card ${stCls}" data-ex-card="${item.id}">
            <div class="lab-entry-head">
              <span class="lab-entry-title"><strong>${HB.escapeHtml(item.abbr || item.name)}</strong>${item.abbr && item.abbr !== item.name ? ` ${HB.escapeHtml(item.name)}` : ''}</span>
              <span class="lab-entry-meta">
                <span class="exam-status-pills">
                  <button type="button" class="exam-status-pill is-normal ${curSt === 'normal' ? 'active' : ''}" data-ex-st-id="${item.id}" data-ex-st="normal">正常</button>
                  <button type="button" class="exam-status-pill is-abnormal ${curSt === 'abnormal' ? 'active' : ''}" data-ex-st-id="${item.id}" data-ex-st="abnormal">异常</button>
                  <button type="button" class="exam-status-pill is-crit ${curSt === 'crit' ? 'active' : ''}" data-ex-st-id="${item.id}" data-ex-st="crit">危急</button>
                </span>
                <button type="button" class="table-switch-btn exam-more-btn" data-ex-more="${item.id}">${isExtraOpen ? '收起 ▲' : (curFind || d?.mediaDataUrl ? '所见● ▾' : '所见 ▾')}</button>
              </span>
            </div>
            ${mList.length ? `
              <div class="exam-card-metrics">
                ${mList.map((m) => `
                  <div class="lab-inp-wrap">
                    <input class="form-input" data-ex-mid="${item.id}" data-ex-mkey="${HB.escapeHtml(m.key)}" type="text" inputmode="decimal" placeholder="${HB.escapeHtml(m.label)}" value="${HB.escapeHtml(d?.metrics?.[m.key] || '')}">
                    ${m.unit ? `<span class="lab-inp-unit">${HB.escapeHtml(m.unit)}</span>` : ''}
                  </div>
                `).join('')}
              </div>
            ` : ''}
            <input class="form-input exam-imp-inp" data-ex-imp="${item.id}" type="text" placeholder="核心印象与结论（可点下方快捷词）" value="${HB.escapeHtml(curImp)}">
            ${qfs.length ? `
              <div class="lab-qual-pills" style="margin-top:6px">
                ${qfs.map((qf) => {
                  const txt = typeof qf === 'string' ? qf : qf.text;
                  const st = typeof qf === 'object' && qf.status ? qf.status : '';
                  const isAct = curImp.includes(txt);
                  return `<button type="button" class="lab-qual-pill ${isAct ? 'active' : ''}" data-ex-qfid="${item.id}" data-ex-qftxt="${HB.escapeHtml(txt)}" data-ex-qfst="${st}">${HB.escapeHtml(txt)}</button>`;
                }).join('')}
              </div>
            ` : ''}
            ${isExtraOpen ? `
              <div class="exam-extra-panel">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                  <span style="font-size:calc(11px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-muted)">详细所见</span>
                  <div style="display:flex;gap:8px;align-items:center">
                    ${item.template ? `<button type="button" class="table-switch-btn" data-ex-tpl="${item.id}" style="font-size:calc(11px * var(--hb-font-scale,1))">填入模板</button>` : ''}
                    <button type="button" class="table-switch-btn" data-ex-img="${item.id}" style="font-size:calc(11px * var(--hb-font-scale,1))">${d?.mediaDataUrl ? '✓ 已附图片' : '附图片'}</button>
                  </div>
                </div>
                <textarea class="form-textarea" data-ex-find="${item.id}" style="min-height:58px;font-size:calc(12.5px * var(--hb-font-scale,1))" placeholder="${HB.escapeHtml(item.template || '输入检查关键所见')}">${HB.escapeHtml(curFind)}</textarea>
                <input type="file" accept="image/*" data-ex-file="${item.id}" hidden>
              </div>
            ` : ''}
          </div>
        `;
      };

      const syncCardVisual = (id) => {
        const card = fieldsHost.querySelector(`[data-ex-card="${id}"]`);
        if (!card) return;
        const d = draft.items[id];
        const filled = isExamDraftFilled(d);
        const st = d?.status || 'normal';
        card.classList.remove('is-ok', 'is-warn', 'is-crit');
        if (filled) card.classList.add(st === 'crit' ? 'is-crit' : st === 'abnormal' ? 'is-warn' : 'is-ok');
        card.querySelectorAll(`[data-ex-st-id="${id}"]`).forEach((b) => {
          b.classList.toggle('active', b.dataset.exSt === st);
        });
      };

      const bindFieldEvents = () => {
        fieldsHost.querySelectorAll('[data-ex-st-id]').forEach((b) => {
          b.onclick = () => {
            const id = b.dataset.exStId;
            const d = ensureItemDraft(id);
            d.status = b.dataset.exSt;
            if (!isExamDraftFilled(d)) delete draft.items[id];
            const card = fieldsHost.querySelector(`[data-ex-card="${id}"]`);
            if (card) card.querySelectorAll(`[data-ex-st-id="${id}"]`).forEach((x) => x.classList.toggle('active', x === b));
            syncCardVisual(id);
            renderDraftBar();
          };
        });
        fieldsHost.querySelectorAll('[data-ex-mid]').forEach((inp) => {
          inp.oninput = (e) => {
            const id = inp.dataset.exMid;
            const mk = inp.dataset.exMkey;
            const d = ensureItemDraft(id);
            const v = e.target.value.trim();
            if (v) d.metrics[mk] = v; else delete d.metrics[mk];
            cleanupEmptyDraft(id);
            syncCardVisual(id);
            renderDraftBar();
          };
        });
        fieldsHost.querySelectorAll('[data-ex-imp]').forEach((inp) => {
          inp.oninput = (e) => {
            const id = inp.dataset.exImp;
            const d = ensureItemDraft(id);
            d.impression = e.target.value;
            cleanupEmptyDraft(id);
            syncCardVisual(id);
            renderDraftBar();
          };
        });
        fieldsHost.querySelectorAll('[data-ex-qfid]').forEach((btn) => {
          btn.onclick = () => {
            const id = btn.dataset.exQfid;
            const txt = btn.dataset.exQftxt;
            const st = btn.dataset.exQfst;
            const d = ensureItemDraft(id);
            const parts = String(d.impression || '').split('；').map((s) => s.trim()).filter(Boolean);
            const idx = parts.indexOf(txt);
            if (idx >= 0) {
              parts.splice(idx, 1);
              d.impression = parts.join('；');
              btn.classList.remove('active');
            } else {
              parts.push(txt);
              d.impression = parts.join('；');
              btn.classList.add('active');
              if (st === 'crit') d.status = 'crit';
              else if (st === 'abnormal' && d.status === 'normal') d.status = 'abnormal';
              else if (st === 'normal' && parts.length === 1) d.status = 'normal';
            }
            const impEl = fieldsHost.querySelector(`[data-ex-imp="${id}"]`);
            if (impEl) impEl.value = d.impression;
            cleanupEmptyDraft(id);
            syncCardVisual(id);
            renderDraftBar();
          };
        });
        fieldsHost.querySelectorAll('[data-ex-more]').forEach((b) => {
          b.onclick = () => {
            const id = b.dataset.exMore;
            if (openExtras.has(id)) openExtras.delete(id); else openExtras.add(id);
            renderFields();
          };
        });
        fieldsHost.querySelectorAll('[data-ex-tpl]').forEach((b) => {
          b.onclick = () => {
            const id = b.dataset.exTpl;
            const found = findExamById(id);
            if (!found?.item?.template) return;
            const d = ensureItemDraft(id);
            d.findings = found.item.template;
            const ta = fieldsHost.querySelector(`[data-ex-find="${id}"]`);
            if (ta) ta.value = d.findings;
            syncCardVisual(id);
            renderDraftBar();
          };
        });
        fieldsHost.querySelectorAll('[data-ex-find]').forEach((ta) => {
          ta.oninput = (e) => {
            const id = ta.dataset.exFind;
            const d = ensureItemDraft(id);
            d.findings = e.target.value;
            cleanupEmptyDraft(id);
            syncCardVisual(id);
            renderDraftBar();
          };
        });
        fieldsHost.querySelectorAll('[data-ex-img]').forEach((b) => {
          b.onclick = () => {
            const fi = fieldsHost.querySelector(`[data-ex-file="${b.dataset.exImg}"]`);
            if (fi) fi.click();
          };
        });
        fieldsHost.querySelectorAll('[data-ex-file]').forEach((fi) => {
          fi.onchange = (ev) => {
            const f = ev.target.files?.[0];
            if (!f) return;
            const id = fi.dataset.exFile;
            const reader = new FileReader();
            reader.onload = () => {
              const d = ensureItemDraft(id);
              d.mediaDataUrl = reader.result;
              const btn = fieldsHost.querySelector(`[data-ex-img="${id}"]`);
              if (btn) btn.textContent = '✓ 已附图片';
              syncCardVisual(id);
              renderDraftBar();
              HB.showToast(`已附加图片：${f.name}`);
            };
            reader.readAsDataURL(f);
          };
        });
      };

      const renderFields = () => {
        const q = searchQ.trim();
        if (q) {
          const hits = HB.searchExams(q).map((r) => r.item).slice(0, 30);
          fieldsHost.innerHTML = hits.length
            ? `<div class="lab-entry-grid">${hits.map(renderItemCard).join('')}</div>`
            : `<div class="empty-state" style="padding:18px 8px">未找到「${HB.escapeHtml(q)}」，可在下方「自定义其他检查」添加</div>`;
        } else if (activePkg) {
          const pk = EXAM_PACKAGES.find((x) => x.id === activePkg);
          const items = (pk?.ids || []).map((id) => findExamById(id)?.item).filter(Boolean);
          fieldsHost.innerHTML = `<div class="lab-entry-grid">${items.map(renderItemCard).join('')}</div>`;
        } else {
          fieldsHost.innerHTML = cats.map((c, idx) => {
            const isOpen = openCats.has(c.id);
            const filledCnt = (c.items || []).filter((it) => isExamDraftFilled(draft.items[it.id])).length;
            return `
              <div class="accordion-card" style="margin-bottom:6px">
                <button class="accordion-head" data-ex-acc="${c.id}" type="button">
                  <span>${idx + 1}. ${HB.escapeHtml(c.shortName || c.name)} · ${(c.items || []).length}${filledCnt ? ` <strong style="color:var(--hb-blue)">(${filledCnt}已填)</strong>` : ''}</span>
                  <span>${isOpen ? '▲' : '▾'}</span>
                </button>
                <div class="accordion-body" style="padding:8px" ${isOpen ? '' : 'hidden'}>
                  <div class="lab-entry-grid">${(c.items || []).map(renderItemCard).join('')}</div>
                </div>
              </div>
            `;
          }).join('');
          fieldsHost.querySelectorAll('[data-ex-acc]').forEach((b) => {
            b.onclick = () => {
              const cid = b.dataset.exAcc;
              if (openCats.has(cid)) openCats.delete(cid); else openCats.add(cid);
              renderFields();
            };
          });
        }
        bindFieldEvents();
      };

      container.querySelector('#exOcrBtn').onclick = () => {
        HB.requestNativeOcr('exam', 'camera', (res) => {
          if (res.ok) {
            if (res.imageDataUrl) {
              draft.sharedMedia = res.imageDataUrl;
              sharedImgBtn.textContent = '✓ 已附原图';
            }
            const firstId = (searchQ.trim() ? HB.searchExams(searchQ.trim())[0]?.item?.id : null)
              || Object.keys(draft.items)[0]
              || (activePkg ? EXAM_PACKAGES.find((x) => x.id === activePkg)?.ids?.[0] : null)
              || 'ecg12';
            const d = ensureItemDraft(firstId);
            d.findings = res.text || d.findings;
            if (res.imageDataUrl) d.mediaDataUrl = res.imageDataUrl;
            openExtras.add(firstId);
            const found = findExamById(firstId);
            if (found) openCats.add(found.cat.id);
            renderDraftBar();
            renderFields();
            HB.showToast(`已填入「${found?.item?.name || firstId}」所见`);
          } else if (!res.cancelled) HB.showToast(res.error || '请直接录入或附加图片');
        });
      };

      sharedImgBtn.onclick = () => sharedFileInp.click();
      sharedFileInp.onchange = (ev) => {
        const f = ev.target.files?.[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          draft.sharedMedia = reader.result;
          sharedImgBtn.textContent = '✓ 已附原图';
          HB.showToast(`已附加图片：${f.name}（保存时随记录写入）`);
        };
        reader.readAsDataURL(f);
      };

      searchInp.oninput = (e) => {
        searchQ = e.target.value;
        searchClr.hidden = !searchQ.trim();
        renderFields();
      };
      searchClr.onclick = () => {
        searchQ = '';
        searchInp.value = '';
        searchClr.hidden = true;
        renderFields();
        searchInp.focus();
      };

      container.querySelectorAll('[data-ex-pkg]').forEach((b) => {
        b.onclick = () => {
          activePkg = b.dataset.exPkg;
          HB.state.ptExamPkg = activePkg;
          container.querySelectorAll('[data-ex-pkg]').forEach((x) => x.classList.toggle('active', x === b));
          searchQ = ''; searchInp.value = ''; searchClr.hidden = true;
          renderFields();
        };
      });

      container.querySelector('#exCustomAddBtn').onclick = () => {
        const name = container.querySelector('#exCustomName').value.trim();
        const imp = container.querySelector('#exCustomImp').value.trim();
        const st = container.querySelector('#exCustomSt').value;
        if (!name || !imp) { HB.showToast('请填写自定义检查名与结论'); return; }
        draft.customItems.push({ name, impression: imp, status: st });
        container.querySelector('#exCustomName').value = '';
        container.querySelector('#exCustomImp').value = '';
        renderDraftBar();
      };

      saveBtn.onclick = async () => {
        const filledEntries = Object.entries(draft.items).filter(([, v]) => isExamDraftFilled(v));
        const pendingCn = container.querySelector('#exCustomName').value.trim();
        const pendingCi = container.querySelector('#exCustomImp').value.trim();
        const pendingCs = container.querySelector('#exCustomSt').value;
        const allCustom = [...draft.customItems];
        if (pendingCn && pendingCi) allCustom.push({ name: pendingCn, impression: pendingCi, status: pendingCs });
        if (!filledEntries.length && !allCustom.length) {
          HB.showToast('请至少填写 1 项检查指标、结论或所见');
          return;
        }
        const timeStr = HB.fromDateTimeLocal(timeInp.value);
        const nowTs = Date.now();
        const newRecs = [];
        let sharedUsed = false;

        for (let i = 0; i < filledEntries.length; i++) {
          const [id, d] = filledEntries[i];
          const found = findExamById(id);
          const mDefs = Array.isArray(found?.item?.metrics) ? found.item.metrics : [];
          const savedMetrics = mDefs
            .map((m) => ({ key: m.key, label: m.label, value: String(d.metrics?.[m.key] || '').trim(), unit: m.unit || '' }))
            .filter((m) => m.value !== '');
          const metricSummary = savedMetrics.map((m) => `${m.label} ${m.value}${m.unit}`).join(' · ');
          const findingsRaw = String(d.findings || '').trim();
          const findings = metricSummary && findingsRaw ? `${metricSummary}\n${findingsRaw}` : (findingsRaw || metricSummary);
          let mediaId = '';
          const rawImg = d.mediaDataUrl || (!sharedUsed && draft.sharedMedia ? ((sharedUsed = true), draft.sharedMedia) : '');
          if (rawImg) {
            mediaId = `med-${nowTs}-${i}`;
            await HB.patientsRepo.saveMedia(mediaId, rawImg);
          }
          newRecs.push({
            id: `ex-${nowTs}-${i}`,
            time: timeStr,
            category: found?.cat?.name || '',
            name: found?.item?.name || id,
            status: d.status || 'normal',
            findings,
            impression: String(d.impression || '').trim() || metricSummary,
            metrics: savedMetrics,
            mediaId,
          });
        }
        for (let j = 0; j < allCustom.length; j++) {
          const ci = allCustom[j];
          let mediaId = '';
          if (!sharedUsed && draft.sharedMedia) {
            sharedUsed = true;
            mediaId = `med-${nowTs}-c${j}`;
            await HB.patientsRepo.saveMedia(mediaId, draft.sharedMedia);
          }
          newRecs.push({
            id: `ex-${nowTs}-c${j}`,
            time: timeStr,
            category: '其他检查',
            name: ci.name,
            status: ci.status || 'normal',
            findings: '',
            impression: ci.impression,
            metrics: [],
            mediaId,
          });
        }

        await HB.patientsRepo.upsert({ ...ptObj, exams: [...newRecs, ...(ptObj.exams || [])] });
        delete HB.state.ptExamDrafts[ptObj.id];
        HB.state.ptExamFormOpen = false;
        HB.state.ptExamFocusName = '';
        HB.haptic('success');
        HB.showToast(`已保存 ${newRecs.length} 项检查`);
        if (typeof opts.onSaved === 'function') opts.onSaved(newRecs);
        else {
          HB.modal.close();
          HB.state.ptSubTab = 'monitor'; HB.state.ptMonSub = 'exams';
          HB.views.renderPatientDetail(ptObj.id);
        }
      };

      renderDraftBar();
      renderFields();
    };

    const openPtExamModal = () => {
      HB.modal.open('新建检查结果', '<div id="ptExamModalHost"></div>', (mb) => {
        mountExamEntryUI(mb.querySelector('#ptExamModalHost'), pt, {
          onSaved: () => {
            HB.modal.close();
            HB.state.ptSubTab = 'monitor'; HB.state.ptMonSub = 'exams';
            HB.views.renderPatientDetail(pt.id);
          },
        });
      });
    };

    const openPtSymptomModal = () => {
      const presetPool = [...new Set([
        ...(pt.symptomList || []).map((x) => x.name).filter(Boolean),
        '胸闷气促加重', '意识模糊 / 烦躁', '恶心呕吐腹痛', '发热寒战', '尿量明显减少', '心悸大汗抖动', '症状明显缓解',
      ])];
      HB.modal.open('记录症状与病情演变', `
        <div class="chip-scroll" style="margin-bottom:10px">
          ${presetPool.map((p) => `<button class="chip" data-sym-preset="${HB.escapeHtml(p)}" type="button">${HB.escapeHtml(p)}</button>`).join('')}
        </div>
        <div class="form-field"><label>记录时间</label><input class="form-input" id="symTime" type="datetime-local" value="${HB.nowDateTimeLocal()}"></div>
        <div class="form-field"><label>主要症状 / 病情变化</label><input class="form-input" id="symSummary" placeholder="如：口干多饮加重伴呼吸深快、或症状较前明显缓解"></div>
        <div class="form-field"><label>体查补充与诱因细节</label><textarea class="form-textarea" id="symDetail" placeholder="持续时间、诱因、神志/肺部啰音/腹部压痛等床旁所见"></textarea></div>
        <label style="display:flex;align-items:center;gap:8px;font-size:calc(13px * var(--hb-font-scale,1));font-weight:600;color:var(--hb-danger-title);margin-bottom:12px;cursor:pointer">
          <input type="checkbox" id="symCrit"> 标记为危急加重节点（大表标红高亮）
        </label>
        <button class="primary-btn" id="btnSaveSym" type="button" style="width:100%">保存症状记录</button>
      `, (mb) => {
        mb.querySelectorAll('[data-sym-preset]').forEach((b) => {
          b.onclick = () => {
            const inp = document.getElementById('symSummary');
            const v = b.dataset.symPreset;
            inp.value = inp.value.trim() ? `${inp.value.trim()}、${v}` : v;
          };
        });
        document.getElementById('btnSaveSym').onclick = async () => {
          const summary = document.getElementById('symSummary').value.trim();
          if (!summary) { HB.showToast('请填写症状或病情变化'); return; }
          const rec = {
            id: 'sym-' + Date.now(),
            time: HB.fromDateTimeLocal(document.getElementById('symTime').value),
            summary,
            detail: document.getElementById('symDetail').value.trim(),
            crit: !!document.getElementById('symCrit').checked,
          };
          await HB.patientsRepo.upsert({ ...pt, symptomLogs: [rec, ...(pt.symptomLogs || [])] });
          HB.modal.close(); HB.haptic('success'); HB.showToast('症状演变已记录');
          HB.state.ptSubTab = 'timeline';
          HB.views.renderPatientDetail(pt.id);
        };
      });
    };

    const openSupplementDiagModal = () => {
      const basisPresets = ['检验回报确诊', '影像/超声提示', '电生理/病理确诊', '会诊意见', '住院新发并发症'];
      const curSupp = () => (Array.isArray(pt.supplementDiagnoses) ? pt.supplementDiagnoses : []);
      const getExistingDiagTargets = () => {
        const out = [];
        const mObj = pt.mainDiagnosis && typeof pt.mainDiagnosis === 'object' ? pt.mainDiagnosis : null;
        const mName = String(mObj?.name || pt.diagnosis || '').trim();
        if (mName) {
          out.push({ key: 'main', role: 'main', roleLabel: '主诊', name: mName, code: String(mObj?.code || '').trim() });
        }
        (Array.isArray(pt.secondaryDiagnoses) ? pt.secondaryDiagnoses : []).forEach((d, idx) => {
          const nm = String(d?.name || '').trim();
          if (!nm) return;
          out.push({ key: `sec-${idx}`, role: 'secondary', index: idx, roleLabel: '副诊', name: nm, code: String(d?.code || '').trim() });
        });
        curSupp().forEach((sd) => {
          if (!sd || sd.supersededBy || !String(sd.name || '').trim()) return;
          out.push({
            key: `supp-${sd.id}`,
            role: 'supplement',
            id: sd.id,
            roleLabel: sd.kind === 'revised' ? '已修正' : '补诊',
            name: String(sd.name || '').trim(),
            code: String(sd.code || '').trim(),
          });
        });
        return out;
      };
      let selKind = 'supplement';
      let pickedTargetKey = getExistingDiagTargets()[0]?.key || '';
      let pickedDiag = null;
      let pickedRecDrug = null;

      const openOrderForDiag = (diag, preferredDrug = null) => {
        const drugItems = HB.getMergedDrugItems();
        const recs = HB.getRelatedDrugsForDiagnosis(diag, drugItems);
        const topDrug = preferredDrug || recs[0] || null;
        if (topDrug && typeof HB.openQuickOrderModal === 'function') {
          const reg = HB.parseDrugStartRegimen(topDrug);
          HB.openQuickOrderModal(topDrug.name, `针对诊断：${diag.name}`, 'long', {
            itemName: topDrug.name,
            dose: reg.dose || '',
            unit: reg.unit || 'mg',
            route: reg.route || 'po',
            freq: reg.freq || 'qd8',
          });
          return;
        }
        openPtOrderModal();
      };

      const renderExistingListHtml = () => {
        const list = curSupp();
        if (!list.length) {
          return '<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);padding:6px 0">暂无补充或修正诊断</div>';
        }
        return list.map((sd, idx) => `
          <div class="supp-diag-item ${sd.kind === 'revised' ? 'is-revised' : ''} ${sd.supersededBy ? 'is-superseded' : ''}">
            <div class="supp-diag-top">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0">
                <span class="pill ${sd.kind === 'revised' ? 'pill-danger' : 'pill-todo'}">${sd.kind === 'revised' ? '修正诊断' : '补充诊断'}</span>
                ${sd.supersededBy ? '<span class="pill pill-meta">已被修正</span>' : ''}
                <span class="supp-diag-time">${HB.escapeHtml(String(sd.time || '').slice(5, 16) || '未记时刻')}</span>
              </div>
              <div style="display:flex;align-items:center;gap:5px;flex-shrink:0">
                ${sd.supersededBy ? '' : `<button class="table-switch-btn" data-sd-order="${idx}" type="button">+ 针对开嘱</button>`}
                <button class="table-switch-btn" data-sd-del="${idx}" type="button" style="color:var(--hb-danger-title)">删除</button>
              </div>
            </div>
            ${sd.kind === 'revised' && sd.replacedName ? `<div class="sd-replaced-line">原「<del>${HB.escapeHtml(sd.replacedName)}${sd.replacedCode ? ` ${HB.escapeHtml(sd.replacedCode)}` : ''}</del>」→ 修正为</div>` : ''}
            <div class="supp-diag-name">${HB.escapeHtml(sd.name || '')}${sd.code ? ` <span class="supp-diag-code">${HB.escapeHtml(sd.code)}</span>` : ''}</div>
            ${sd.basis ? `<div class="supp-diag-basis">${HB.escapeHtml(sd.basis)}</div>` : ''}
          </div>
        `).join('');
      };

      const renderReviseTargetsHtml = () => {
        const targets = getExistingDiagTargets();
        if (!targets.length) {
          return '<div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted);padding:6px 0">当前无既有诊断，请先使用「补充诊断」</div>';
        }
        if (!targets.some((t) => t.key === pickedTargetKey)) pickedTargetKey = targets[0].key;
        return targets.map((t) => `
          <button type="button" class="sd-target-opt ${pickedTargetKey === t.key ? 'active' : ''}" data-sd-target="${HB.escapeHtml(t.key)}">
            <span class="pill ${t.role === 'main' ? 'pill-danger' : t.role === 'secondary' ? 'pill-id' : 'pill-todo'}">${HB.escapeHtml(t.roleLabel)}</span>
            <span class="sd-target-name">${HB.escapeHtml(t.name)}</span>
            ${t.code ? `<span class="supp-diag-code">${HB.escapeHtml(t.code)}</span>` : ''}
          </button>
        `).join('');
      };

      HB.modal.open('补充诊断 · 诊断演变', `
        <div class="supp-admit-bar">
          <strong>入院主诊</strong>：${HB.escapeHtml(mainDiag || '未设定')}${secDiags.length ? ` <span class="supp-admit-sub">· 副诊 ${secDiags.length} 项</span>` : ''}
        </div>

        <div id="sdExistingList" style="margin-bottom:10px">${renderExistingListHtml()}</div>

        <div class="supp-diag-form">
          <div style="font-size:calc(13px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-ink-strong);margin-bottom:7px">新增诊断演变</div>
          <div class="form-grid-2" style="gap:7px;margin-bottom:8px;align-items:end">
            <div class="form-field" style="margin-bottom:0">
              <label>类型</label>
              <div class="chip-row" style="margin:0;gap:5px">
                <button class="chip active" data-sd-kind="supplement" type="button" style="flex:1;text-align:center;padding:6px 4px">补充诊断</button>
                <button class="chip" data-sd-kind="revised" type="button" style="flex:1;text-align:center;padding:6px 4px">修正诊断</button>
              </div>
            </div>
            <div class="form-field" style="margin-bottom:0">
              <label>确诊时刻</label>
              <input class="form-input" id="sdTime" type="datetime-local" value="${HB.nowDateTimeLocal()}" style="padding:6px 8px;font-size:calc(12.5px * var(--hb-font-scale,1))">
            </div>
          </div>

          <div class="form-field" id="sdReviseWrap" style="margin-bottom:8px" hidden>
            <label>选择要修正的已有诊断（必选）</label>
            <div class="sd-target-list" id="sdTargetList">${renderReviseTargetsHtml()}</div>
            <label style="display:flex;align-items:center;gap:6px;font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-text);margin-top:6px;cursor:pointer;font-weight:500">
              <input type="checkbox" id="sdSyncDiag" checked> 同步更新患者当前主/副诊断（原诊断在演变流水留痕）
            </label>
          </div>

          <div class="form-field" style="margin-bottom:8px">
            <label id="sdDiagLabel">ICD-10 标准诊断</label>
            <div id="sdDiagBox"></div>
          </div>

          <div class="form-field" style="margin-bottom:8px">
            <label>诊断依据 / 来源</label>
            <input class="form-input" id="sdBasis" placeholder="诊断依据/检查结果/会诊意见（选填）" style="font-size:calc(13px * var(--hb-font-scale,1));margin-bottom:6px">
            <div class="chip-scroll" style="margin:0">
              ${basisPresets.map((bp) => `<button class="chip" data-sd-bp="${HB.escapeHtml(bp)}" type="button">${HB.escapeHtml(bp)}</button>`).join('')}
            </div>
          </div>

          <div id="sdRecBox" class="supp-rec-box" hidden></div>

          <div style="display:flex;gap:8px;margin-top:10px">
            <button class="primary-btn" id="btnSaveSuppDiag" type="button" style="flex:1">保存补充诊断</button>
            <button class="primary-btn secondary" id="btnSaveSuppAndOrder" type="button" style="flex:1">保存并开立医嘱</button>
          </div>
        </div>
      `, (mb) => {
        const listEl = mb.querySelector('#sdExistingList');
        const basisInp = mb.querySelector('#sdBasis');
        const recBox = mb.querySelector('#sdRecBox');
        const reviseWrap = mb.querySelector('#sdReviseWrap');
        const targetListEl = mb.querySelector('#sdTargetList');
        const diagLabelEl = mb.querySelector('#sdDiagLabel');
        const saveBtnEl = mb.querySelector('#btnSaveSuppDiag');

        const bindTargetClicks = () => {
          targetListEl.querySelectorAll('[data-sd-target]').forEach((btn) => {
            btn.onclick = () => {
              pickedTargetKey = btn.dataset.sdTarget;
              targetListEl.querySelectorAll('[data-sd-target]').forEach((x) => x.classList.toggle('active', x === btn));
            };
          });
        };
        bindTargetClicks();

        const syncKindUI = () => {
          const isRev = selKind === 'revised';
          reviseWrap.hidden = !isRev;
          diagLabelEl.textContent = isRev ? '修正为（新 ICD-10 诊断）' : 'ICD-10 标准诊断';
          saveBtnEl.textContent = isRev ? '保存修正诊断' : '保存补充诊断';
          if (isRev) {
            targetListEl.innerHTML = renderReviseTargetsHtml();
            bindTargetClicks();
          }
        };

        const bindExistingActions = () => {
          listEl.querySelectorAll('[data-sd-order]').forEach((b) => {
            b.onclick = () => {
              const item = curSupp()[Number(b.dataset.sdOrder)];
              if (!item) return;
              HB.modal.close();
              openOrderForDiag(item);
            };
          });
          listEl.querySelectorAll('[data-sd-del]').forEach((b) => {
            b.onclick = async () => {
              const idx = Number(b.dataset.sdDel);
              const next = curSupp().filter((_, i) => i !== idx);
              pt.supplementDiagnoses = next;
              await HB.patientsRepo.upsert({ ...pt, supplementDiagnoses: next });
              HB.haptic('light');
              HB.showToast('已删除补充诊断');
              listEl.innerHTML = renderExistingListHtml();
              bindExistingActions();
              if (selKind === 'revised') {
                targetListEl.innerHTML = renderReviseTargetsHtml();
                bindTargetClicks();
              }
              HB.views.renderPatientDetail(pt.id);
            };
          });
        };
        bindExistingActions();

        mb.querySelectorAll('[data-sd-kind]').forEach((b) => {
          b.onclick = () => {
            selKind = b.dataset.sdKind;
            mb.querySelectorAll('[data-sd-kind]').forEach((x) => x.classList.toggle('active', x === b));
            syncKindUI();
          };
        });
        mb.querySelectorAll('[data-sd-bp]').forEach((b) => {
          b.onclick = () => {
            const v = b.dataset.sdBp;
            basisInp.value = basisInp.value.trim() ? `${basisInp.value.trim()}；${v}` : v;
          };
        });

        const renderRecDrugs = (diag) => {
          pickedRecDrug = null;
          if (!diag || !diag.name) {
            recBox.hidden = true;
            recBox.innerHTML = '';
            return;
          }
          const recs = HB.getRelatedDrugsForDiagnosis(diag, HB.getMergedDrugItems()).slice(0, 6);
          if (!recs.length) {
            recBox.hidden = true;
            recBox.innerHTML = '';
            return;
          }
          recBox.hidden = false;
          recBox.innerHTML = `
            <div style="font-size:calc(11.5px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-blue);margin-bottom:5px">关联推荐药物（点选后可用于快速开嘱）</div>
            <div class="chip-row" style="margin:0">
              ${recs.map((dr, i) => `<button class="chip diag-rec-chip" data-sd-rec="${i}" type="button">${HB.escapeHtml(dr.name)}</button>`).join('')}
            </div>
          `;
          recBox.querySelectorAll('[data-sd-rec]').forEach((ch) => {
            ch.onclick = () => {
              const dr = recs[Number(ch.dataset.sdRec)];
              pickedRecDrug = pickedRecDrug?.name === dr?.name ? null : dr;
              recBox.querySelectorAll('[data-sd-rec]').forEach((x) => x.classList.toggle('active', pickedRecDrug && x === ch));
            };
          });
        };

        const sdDiagCtrl = HB.ui.mountComboBox(mb.querySelector('#sdDiagBox'), {
          placeholder: '搜索 37,722 条官方 ICD-10（支持简称如 2型糖尿病周围神经病变）',
          items: HB.getMergedIcd10Items(),
          multi: false,
          allowCustom: true,
          onChange: (val) => {
            pickedDiag = val || null;
            renderRecDrugs(pickedDiag);
          },
        });
        if (!HB.icd10FullList) {
          HB.ensureFullIcd10().then((full) => sdDiagCtrl.setItems(full));
        }

        const saveHandler = async (andOrder) => {
          const val = sdDiagCtrl.getValue() || pickedDiag;
          if (!val || !String(val.name || '').trim()) {
            HB.showToast(selKind === 'revised' ? '请选择修正后的新诊断' : '请选择或输入要补充的诊断');
            return;
          }
          const newCode = String(val.code || '').trim();
          const newName = String(val.name || '').trim();
          const rec = {
            id: 'sdiag-' + Date.now(),
            kind: selKind,
            code: newCode,
            name: newName,
            specialty: val.specialty || '',
            autoTags: Array.isArray(val.autoTags) ? val.autoTags.slice() : [],
            time: HB.fromDateTimeLocal(mb.querySelector('#sdTime').value),
            basis: basisInp.value.trim(),
            currentMeds: [],
          };
          let baseSupp = curSupp().map((x) => ({ ...x }));
          const patch = {};
          if (selKind === 'revised') {
            const targets = getExistingDiagTargets();
            const target = targets.find((t) => t.key === pickedTargetKey);
            if (!target) {
              HB.showToast('请选择要修正的已有诊断');
              return;
            }
            if (target.name === newName && String(target.code || '') === newCode) {
              HB.showToast('修正后的诊断与原诊断相同，请调整');
              return;
            }
            rec.replacedName = target.name;
            rec.replacedCode = target.code || '';
            rec.replacedRole = target.role;
            rec.replacedRoleLabel = target.roleLabel;
            const syncCurrent = Boolean(mb.querySelector('#sdSyncDiag')?.checked);
            if (syncCurrent) {
              if (target.role === 'main') {
                patch.mainDiagnosis = {
                  ...(pt.mainDiagnosis && typeof pt.mainDiagnosis === 'object' ? pt.mainDiagnosis : {}),
                  code: newCode,
                  name: newName,
                  specialty: rec.specialty,
                  autoTags: rec.autoTags,
                  currentMeds: Array.isArray(pt.mainDiagnosis?.currentMeds) ? pt.mainDiagnosis.currentMeds : [],
                };
                patch.diagnosis = newName;
              } else if (target.role === 'secondary') {
                const nextSec = Array.isArray(pt.secondaryDiagnoses) ? pt.secondaryDiagnoses.map((x) => ({ ...x })) : [];
                if (nextSec[target.index]) {
                  nextSec[target.index] = {
                    ...nextSec[target.index],
                    code: newCode,
                    name: newName,
                    specialty: rec.specialty,
                    autoTags: rec.autoTags,
                    currentMeds: Array.isArray(nextSec[target.index].currentMeds) ? nextSec[target.index].currentMeds : [],
                  };
                  patch.secondaryDiagnoses = nextSec;
                }
              } else if (target.role === 'supplement') {
                baseSupp = baseSupp.map((sd) => (sd.id === target.id ? { ...sd, supersededBy: rec.id } : sd));
              }
            }
          }
          const next = [rec, ...baseSupp].sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')));
          Object.assign(pt, patch, { supplementDiagnoses: next });
          await HB.patientsRepo.upsert({ ...pt, ...patch, supplementDiagnoses: next });
          HB.modal.close();
          HB.haptic('success');
          HB.showToast(selKind === 'revised' ? `已修正「${rec.replacedName}」→「${rec.name}」` : '已添加补充诊断');
          if (andOrder) {
            openOrderForDiag(rec, pickedRecDrug);
          } else {
            HB.state.ptSubTab = 'timeline';
            HB.views.renderPatientDetail(pt.id);
          }
        };

        mb.querySelector('#btnSaveSuppDiag').onclick = () => saveHandler(false);
        mb.querySelector('#btnSaveSuppAndOrder').onclick = () => saveHandler(true);
      });
    };

    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="pt-slim-head">
        <div class="pt-slim-row">
          <div class="pt-slim-main">
            <span class="pt-bed">${HB.escapeHtml(pt.bed)}</span>
            <span class="pt-name">${HB.escapeHtml(pt.name)}</span>
            <span class="pt-hospno">${HB.escapeHtml(pt.sex || '')}${pt.age ? ' ' + pt.age + '岁' : ''}${pt.weight ? '·' + pt.weight + 'kg' : ''}</span>
            <span class="pt-slim-diag" id="ptSlimDiagLink" style="cursor:pointer">${HB.escapeHtml(mainDiag || '待补充主诊断')}${secDiags.length ? ` +${secDiags.length}` : ''}</span>
          </div>
          <div class="pt-slim-actions">
            ${(HB.patientsRepo.list() || []).filter((p) => !p.archived).length >= 2 ? '<button class="table-switch-btn" id="btnPtSwitchBed" type="button">换床</button>' : ''}
            ${(() => {
              const ptTimersCnt = (HB.state.activeTimers || []).filter((t) => t.patientId === pt.id).length;
              return `<button class="table-switch-btn" id="btnPtQuickTimer" type="button" style="display:inline-flex;align-items:center;gap:3px">${HB.ico('clock', 12)} 计时${ptTimersCnt ? ` <span class="pt-slim-supp-pill" style="margin-left:1px">${ptTimersCnt}</span>` : ''}</button>`;
            })()}
            <button class="table-switch-btn" id="btnPtSuppDiag" type="button" style="display:inline-flex;align-items:center;gap:3px">+ 补诊${suppDiags.length ? ` <span class="pt-slim-supp-pill" style="margin-left:1px">${suppDiags.length}</span>` : ''}</button>
            <button class="table-switch-btn" id="btnPtEditProfile" type="button" style="display:inline-flex;align-items:center;gap:4px">${HB.ico('edit', 12)} 档案</button>
          </div>
        </div>
        ${(allergyText || (Number.isFinite(latestEgfr) && latestEgfr < 60)) ? `
          <div class="pt-slim-alerts">
            ${allergyText ? `<span>▲ 过敏: ${HB.escapeHtml(allergyText)}</span>` : ''}
            ${Number.isFinite(latestEgfr) && latestEgfr < 60 ? `<button class="pt-slim-alert-link" id="btnEgfrGoDrugs" type="button">◆ eGFR ${latestEgfr} 核对调量 ›</button>` : ''}
          </div>
        ` : ''}
      </div>

      <div class="segmented">
        <button class="seg-btn ${subTab === 'timeline' ? 'active' : ''}" data-psub="timeline" type="button">总览</button>
        <button class="seg-btn ${subTab === 'monitor' ? 'active' : ''}" data-psub="monitor" type="button">监测</button>
        <button class="seg-btn ${subTab === 'orders' ? 'active' : ''}" data-psub="orders" type="button">医嘱</button>
        <button class="seg-btn ${subTab === 'record' ? 'active' : ''}" data-psub="record" type="button">交班</button>
      </div>

      <div id="ptSubBody"></div>
    `;

    document.getElementById('btnPtEditProfile').onclick = openEditProfileModal;
    document.getElementById('btnPtSuppDiag').onclick = openSupplementDiagModal;
    const ptTmBtn = document.getElementById('btnPtQuickTimer');
    if (ptTmBtn) ptTmBtn.onclick = () => HB.openQuickTimerModal(pt);
    const swBedBtn = document.getElementById('btnPtSwitchBed');
    if (swBedBtn) {
      swBedBtn.onclick = () => HB.openPatientPickerModal({
        title: '快捷切换床位',
        allowUnlink: false,
        onSelect: (picked) => { if (picked) HB.navigate(`#/patient/${picked.id}`); },
      });
    }
    const slimDiagEl = document.getElementById('ptSlimDiagLink');
    if (slimDiagEl) slimDiagEl.onclick = openSupplementDiagModal;
    const egBtn = document.getElementById('btnEgfrGoDrugs');
    if (egBtn) egBtn.onclick = () => HB.navigate('#/drugs?tab=safety');
    main.querySelectorAll('[data-psub]').forEach((b) => {
      b.onclick = () => { HB.state.ptSubTab = b.dataset.psub; HB.views.renderPatientDetail(pt.id); };
    });

    const body = document.getElementById('ptSubBody');

    /* -------------------- 子页 1：总览（A+B 融合双维度时刻/日期全景曲线与医嘱图） -------------------- */
    if (subTab === 'timeline') {
      const validTlFilters = ['all', 'crit', 'long', 'stat'];
      const tf = validTlFilters.includes(HB.state.ptTlFilter) ? HB.state.ptTlFilter : 'all';
      if (HB.state.ptTlFilter && tf !== HB.state.ptTlFilter) HB.state.ptTlFilter = tf;
      const allEvents = HB.buildPatientTimeline(pt);
      const events = allEvents.filter((e) => {
        if (tf === 'long') return e.type === 'order' && e.orderKind === 'long';
        if (tf === 'stat') return e.type === 'order' && e.orderKind !== 'long';
        if (tf === 'crit') return e.type !== 'order' && (e.crit || e.type === 'symptom' || e.type === 'diag');
        return true;
      });
      const typeLabelMap = { diag: '诊断演变', symptom: '症状', order: '医嘱', lab: '检验', exam: '检查', vital: '体征', io: '出入量' };

      if (!Array.isArray(HB.state.ptChartMetrics) || !HB.state.ptChartMetrics.length) {
        HB.state.ptChartMetrics = ['sbp', 'dbp', 'hr', 'spo2', 't'];
      }
      const chartRange = HB.state.ptChartRange || '3d';
      const chartData = HB.buildPatientDualTimeline(pt, chartRange);
      const evClusterMap = new Map((chartData.eventClusters || []).map((c) => [c.id, c]));
      const labClusterMap = new Map((chartData.labClusters || []).map((c) => [c.id, c]));
      const ordMap = new Map([...chartData.statOrders, ...chartData.longOrders].map((o) => [o.id, o]));

      const renderDualChartHtml = (data, activeKeys, opts = {}) => {
        const activeSet = new Set(activeKeys);
        const isLand = Boolean(opts.isLand);
        const PAD_L = 46;
        const PAD_R = 38;
        const landBaseW = data.spanHours <= 26 ? 730 : Math.max(760, Math.round(data.spanHours * 26));
        const plotW = isLand ? landBaseW : Math.max(opts.minPlotW || 640, Math.round(data.spanHours * data.pxPerHour));
        const canvasW = PAD_L + plotW + PAD_R;
        const xOf = (ms) => Math.round(PAD_L + ((Math.max(data.minMs, Math.min(data.maxMs, ms)) - data.minMs) / (data.maxMs - data.minMs || 1)) * plotW);

        // 1. 折线区高度
        const CURVE_H = isLand ? 110 : 168;
        const PLOT_TOP = isLand ? 13 : 16;
        const PLOT_BOT = CURVE_H - 12;
        const PLOT_H = PLOT_BOT - PLOT_TOP;

        const leftSeries = data.seriesList.filter((s) => activeSet.has(s.key) && s.axis === 'left' && s.points.length);
        let leftVals = leftSeries.flatMap((s) => s.points.map((p) => p.val));
        if (!leftVals.length) leftVals = [60, 160];
        const leftMax = Math.ceil((Math.max(140, ...leftVals) + 20) / 20) * 20;
        const leftMin = 0;
        const activeRight = data.seriesList.filter((s) => activeSet.has(s.key) && s.axis === 'right' && s.points.length);
        const primaryRight = activeRight.find((s) => s.isLab) || activeRight[0] || null;

        const yForPoint = (series, val) => {
          if (series.axis === 'left') {
            const ratio = Math.max(0, Math.min(1, (val - leftMin) / (leftMax - leftMin || 1)));
            return Math.round(PLOT_BOT - ratio * PLOT_H);
          }
          if (series.key === 't') {
            const r = Math.max(0, Math.min(1, (val - 35) / 6));
            return Math.round(PLOT_BOT - (0.08 + r * 0.84) * PLOT_H);
          }
          const vals = series.points.map((p) => p.val);
          const mn = Math.min(...vals);
          const mx = Math.max(...vals);
          const span = mx - mn;
          const r = span > 0 ? (val - mn) / span : 0.5;
          return Math.round(PLOT_BOT - (0.16 + r * 0.68) * PLOT_H);
        };

        const yGridLines = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const y = Math.round(PLOT_BOT - frac * PLOT_H);
          const lv = Math.round(leftMin + frac * (leftMax - leftMin));
          let rvTxt = '';
          if (primaryRight?.key === 't') {
            const tv = 35 + ((frac - 0.08) / 0.84) * 6;
            if (tv >= 34.8 && tv <= 41.2) rvTxt = tv.toFixed(1);
          } else if (primaryRight) {
            const vals = primaryRight.points.map((p) => p.val);
            const mn = Math.min(...vals);
            const mx = Math.max(...vals);
            if (mx > mn) {
              const vv = mn + ((frac - 0.16) / 0.68) * (mx - mn);
              if (vv >= mn * 0.9 && vv <= mx * 1.1) rvTxt = vv >= 100 ? String(Math.round(vv)) : vv.toFixed(1);
            }
          }
          return `
            <line x1="${PAD_L}" y1="${y}" x2="${PAD_L + plotW}" y2="${y}" stroke="var(--hb-sep)" stroke-width="1"/>
            <text x="${PAD_L - 7}" y="${y + 3}" text-anchor="end" font-size="9.5" fill="var(--hb-muted)">${lv}</text>
            ${rvTxt ? `<text x="${PAD_L + plotW + 6}" y="${y + 3}" text-anchor="start" font-size="9" fill="${primaryRight.color}">${rvTxt}</text>` : ''}
          `;
        }).join('');

        const activeSeries = data.seriesList.filter((s) => activeSet.has(s.key) && s.points.length);
        const seriesCoords = activeSeries.map((s) => ({
          s,
          coords: s.points.map((p) => ({ x: xOf(p.ms), y: yForPoint(s, p.val), val: p.val, ms: p.ms })),
        }));
        const allDots = seriesCoords.flatMap((sc) => sc.coords);
        const placedLbls = [];
        const canPlaceLbl = (lx, ly) => {
          if (ly < PLOT_TOP + 6 || ly > PLOT_BOT - 3) return false;
          for (const d of allDots) {
            if (Math.abs(lx - d.x) < 16 && Math.abs(ly - 3.5 - d.y) < 9.5) return false;
          }
          for (const p of placedLbls) {
            if (Math.abs(lx - p.x) < 28 && Math.abs(ly - p.y) < 12) return false;
          }
          return true;
        };

        const curvesSvg = seriesCoords.map(({ s, coords }) => {
          const pathD = coords.length >= 2
            ? coords.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`).join(' ')
            : '';
          const dots = coords.map((pt, idx) => {
            const wantLbl = s.isLab || s.key === 'sbp' || s.key === 'hr' || idx === coords.length - 1;
            let lblHtml = '';
            if (wantLbl) {
              const offsets = s.key === 't' || s.key === 'dbp' ? [14, -9, 22, -17] : [-9, 14, -18, 22];
              for (const dy of offsets) {
                const candY = pt.y + dy;
                if (canPlaceLbl(pt.x, candY)) {
                  placedLbls.push({ x: pt.x, y: candY });
                  lblHtml = `<text x="${pt.x}" y="${candY}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${s.color}">${pt.val}</text>`;
                  break;
                }
              }
            }
            return `
              <circle cx="${pt.x}" cy="${pt.y}" r="3.8" fill="var(--hb-surface)" stroke="${s.color}" stroke-width="2"/>
              ${lblHtml}
              <circle cx="${pt.x}" cy="${pt.y}" r="14" fill="transparent" data-ptl-moment="${pt.ms}" style="cursor:pointer"/>
            `;
          }).join('');
          return `
            ${pathD ? `<path d="${pathD}" fill="none" stroke="${s.color}" stroke-width="2"${s.dashed ? ' stroke-dasharray="4 3"' : ''} stroke-linecap="round" stroke-linejoin="round"/>` : ''}
            ${dots}
          `;
        }).join('');

        // 2. 上轨：异常/危急检验轨（HTML 微卡，2 行留足 44-46px）
        const labCardW = isLand ? 168 : 176;
        const labCardH = isLand ? 44 : 46;
        const labStepY = labCardH + 5;
        const labLaneRight = [];
        const placedLabs = (data.labClusters || []).map((lc) => {
          const cx = xOf(lc.ms);
          const x1 = Math.max(PAD_L + 4, Math.min(PAD_L + plotW - labCardW - 2, Math.round(cx - labCardW / 2)));
          let lane = labLaneRight.findIndex((r) => x1 >= r + 8);
          if (lane < 0) {
            lane = labLaneRight.length;
            labLaneRight.push(-999);
          }
          labLaneRight[lane] = x1 + labCardW;
          return { ...lc, cx, x1, w: labCardW, h: labCardH, y: 4 + lane * labStepY };
        });
        const LAB_H = Math.max(isLand ? 52 : 54, labLaneRight.length * labStepY + 6);

        // 3. 下轨：症状/检查/出入量 时刻聚合微卡（3 行留足 54-56px，彻底消灭底部截断）
        const evCardW = isLand ? 174 : 182;
        const evCardH = isLand ? 54 : 56;
        const evStepY = evCardH + 6;
        const evLaneRight = [];
        const placedEvs = (data.eventClusters || []).map((ec) => {
          const cx = xOf(ec.ms);
          const x1 = Math.max(PAD_L + 4, Math.min(PAD_L + plotW - evCardW - 2, Math.round(cx - evCardW / 2)));
          let lane = evLaneRight.findIndex((r) => x1 >= r + 8);
          if (lane < 0) {
            lane = evLaneRight.length;
            evLaneRight.push(-999);
          }
          evLaneRight[lane] = x1 + evCardW;
          return { ...ec, cx, x1, w: evCardW, h: evCardH, y: 4 + lane * evStepY };
        });
        const EV_H = Math.max(isLand ? 64 : 68, evLaneRight.length * evStepY + 10);

        // 4. 双层时刻/日期轴高度
        const AXIS_HOUR_H = isLand ? 20 : 22;
        const AXIS_DAY_H = isLand ? 19 : 21;
        const AXIS_H = AXIS_HOUR_H + AXIS_DAY_H;

        // 5. 医嘱处置区（HTML 竖钉 + 甘特条）
        const stLaneRight = [];
        const ordPinW = isLand ? 172 : 186;
        const placedStatOrders = data.statOrders.map((o) => {
          const cx = xOf(o.startMs);
          const x1 = Math.max(PAD_L + 4, Math.min(PAD_L + plotW - ordPinW - 2, Math.round(cx - ordPinW / 2)));
          let lane = stLaneRight.findIndex((r) => x1 >= r + 8);
          if (lane < 0) {
            lane = stLaneRight.length;
            stLaneRight.push(-999);
          }
          stLaneRight[lane] = x1 + ordPinW;
          return { ...o, cx, x1, w: ordPinW, y: 8 + lane * 26 };
        });
        const longTop = placedStatOrders.length ? (Math.max(...placedStatOrders.map((p) => p.y)) + 27) : 8;
        const ORD_H = Math.max(54, (placedStatOrders.length ? longTop : 8) + (data.longOrders.length * 26) + 8);

        const vGridBg = data.hourTicks.map((tk) => `<div class="ptl-vgrid ${tk.isMidnight ? 'is-midnight' : ''}" style="left:${xOf(tk.ms)}px"></div>`).join('');

        const labHtml = placedLabs.map((lc) => {
          const cls = lc.severity === 'crit' ? 'is-crit' : lc.severity === 'warn' ? 'is-warn' : '';
          const tokStr = lc.topItems.map((it) => {
            const vCls = it.status === 'crit' ? 'ptl-lab-val-crit' : it.status === 'warn' ? 'ptl-lab-val-warn' : '';
            const arrow = it.status === 'crit' ? '▲' : it.status === 'warn' ? '!' : '';
            return `<span class="${vCls}">${HB.escapeHtml(it.abbr)} ${HB.escapeHtml(it.val)}${arrow}</span>`;
          }).join(' · ');
          return `
            <button class="ptl-micro-card is-lab ${cls}" data-ptl-labc="${HB.escapeHtml(lc.id)}" type="button" style="left:${lc.x1}px;top:${lc.y}px;width:${lc.w}px;height:${lc.h}px">
              <div class="ptl-mc-top">
                <span class="ptl-hm">${HB.escapeHtml(lc.hm)}</span>
                ${lc.extraCount > 0 ? `<span class="ptl-more">+${lc.extraCount}</span>` : ''}
              </div>
              <div class="ptl-mc-line">${tokStr}</div>
            </button>
          `;
        }).join('');

        const evHtml = placedEvs.map((ec) => {
          const cls = ec.crit ? 'is-crit' : ec.warn ? 'is-warn' : '';
          const stemCol = ec.crit ? 'var(--hb-red)' : ec.warn ? 'var(--hb-amber)' : 'var(--hb-blue)';
          return `
            <div class="ptl-stem" style="left:${ec.cx}px;top:${ec.y + ec.h - 2}px;bottom:0;background:${stemCol}"></div>
            <button class="ptl-micro-card is-ev ${cls}" data-ptl-evc="${HB.escapeHtml(ec.id)}" type="button" style="left:${ec.x1}px;top:${ec.y}px;width:${ec.w}px;height:${ec.h}px">
              <div class="ptl-mc-top">
                <span class="ptl-hm">${HB.escapeHtml(ec.hm)}</span>
                ${ec.extraCount > 0 ? `<span class="ptl-more">+${ec.extraCount}</span>` : ''}
              </div>
              <div class="ptl-mc-line">${HB.escapeHtml(ec.line1)}</div>
              ${ec.line2 ? `<div class="ptl-mc-sub">${HB.escapeHtml(ec.line2)}</div>` : ''}
            </button>
          `;
        }).join('');

        const axisDots = placedEvs.map((ec) => {
          const col = ec.crit ? 'var(--hb-red)' : ec.warn ? 'var(--hb-amber)' : 'var(--hb-blue)';
          return `<span class="ptl-axis-dot" style="left:${ec.cx}px;background:${col}"></span>`;
        }).join('');

        const hourTicksHtml = data.hourTicks.map((tk) => `<span class="ptl-tick-lbl ${tk.isMidnight ? 'is-midnight' : ''}" style="left:${xOf(tk.ms)}px">${tk.label}</span>`).join('');
        const dayBandsHtml = data.dayBands.map((db, idx) => {
          const x1 = xOf(db.startMs);
          const w = Math.max(1, xOf(db.endMs) - x1);
          return `<div class="ptl-day-band ${idx % 2 === 0 ? 'is-alt' : ''}" style="left:${x1}px;width:${w}px">${HB.escapeHtml(db.dateLabel)}</div>`;
        }).join('');

        const statOrdHtml = placedStatOrders.map((o) => {
          const isResc = o.kind === 'rescue';
          const col = isResc ? 'var(--hb-red)' : 'var(--hb-amber)';
          const tag = isResc ? '抢救' : '临时';
          return `
            <div class="ptl-ord-stem" style="left:${o.cx}px;height:${o.y}px;background:${col}"></div>
            <span class="ptl-ord-dot" style="left:${o.cx}px;background:${col}"></span>
            <button class="ptl-ord-pin ${isResc ? 'is-rescue' : ''}" data-ptl-ord="${HB.escapeHtml(o.id)}" type="button" style="left:${o.x1}px;top:${o.y}px;width:${o.w}px">
              <span class="ptl-hm">${HB.escapeHtml(o.hm)}</span>
              <span class="ptl-ord-txt">${tag}·${HB.escapeHtml(o.content || '')}</span>
            </button>
          `;
        }).join('');

        const longOrdHtml = data.longOrders.map((o, idx) => {
          const x1 = xOf(o.barStartMs);
          const x2 = xOf(o.barEndMs);
          const bw = Math.max(168, x2 - x1);
          const bx = Math.min(PAD_L + plotW - bw, x1);
          const y = longTop + idx * 26;
          return `
            <button class="ptl-ord-bar" data-ptl-ord="${HB.escapeHtml(o.id)}" type="button" style="left:${bx}px;top:${y}px;width:${bw}px">
              <span class="ptl-hm">${HB.escapeHtml(o.hm)}起</span>
              <span class="ptl-ord-txt">${HB.escapeHtml(o.content || '')}</span>
            </button>
          `;
        }).join('');

        return `
          <div class="ptl-frame">
            <div class="ptl-side-rail">
              <div class="ptl-rail-seg" style="height:${CURVE_H}px">体征曲线</div>
              <div class="ptl-rail-seg is-lab-rail" style="height:${LAB_H}px">异常检验</div>
              <div class="ptl-rail-seg" style="height:${EV_H}px">症状检查</div>
              <div class="ptl-rail-seg is-axis" style="height:${AXIS_H}px">时刻<br>日期</div>
              <div class="ptl-rail-seg is-ord" style="height:${ORD_H}px">医嘱处置</div>
            </div>
            <div class="ptl-scroll">
              <div class="ptl-canvas" style="width:${canvasW}px">
                <div class="ptl-grid-bg">${vGridBg}</div>
                <div class="ptl-band" style="height:${CURVE_H}px">
                  <svg class="ptl-svg" width="${canvasW}" height="${CURVE_H}" viewBox="0 0 ${canvasW} ${CURVE_H}" xmlns="http://www.w3.org/2000/svg">
                    ${yGridLines}
                    ${curvesSvg}
                  </svg>
                </div>
                <div class="ptl-band ptl-band-labs" style="height:${LAB_H}px">
                  ${labHtml || `<span style="position:absolute;left:${PAD_L + 10}px;top:14px;font-size:calc(11px * var(--hb-font-scale,1));color:var(--hb-muted)">此时段无异常检验</span>`}
                </div>
                <div class="ptl-band ptl-band-events" style="height:${EV_H}px">
                  ${evHtml || `<span style="position:absolute;left:${PAD_L + 10}px;top:15px;font-size:calc(11px * var(--hb-font-scale,1));color:var(--hb-muted)">暂无症状/检查节点</span>`}
                </div>
                <div class="ptl-band ptl-band-axis" style="height:${AXIS_H}px">
                  ${axisDots}
                  <div class="ptl-axis-hours" style="height:${AXIS_HOUR_H}px">${hourTicksHtml}</div>
                  <div class="ptl-axis-days" style="height:${AXIS_DAY_H}px">${dayBandsHtml}</div>
                </div>
                <div class="ptl-band" style="height:${ORD_H}px">
                  ${statOrdHtml}
                  ${longOrdHtml}
                  ${!placedStatOrders.length && !data.longOrders.length ? `<span style="position:absolute;left:${PAD_L + 10}px;top:16px;font-size:calc(11px * var(--hb-font-scale,1));color:var(--hb-muted)">此时段暂无医嘱记录</span>` : ''}
                </div>
              </div>
            </div>
          </div>
        `;
      };

      const renderActiveStripHtml = (data, activeKeys) => {
        const activeSet = new Set(activeKeys);
        const shown = data.seriesList.filter((s) => activeSet.has(s.key));
        return `
          <div class="ptl-active-strip" data-open-metric-picker title="点击筛选或叠加曲线">
            ${shown.map((s) => `
              <span class="ptl-leg-item">
                <span class="ptl-dot" style="background:${s.color}"></span>${HB.escapeHtml(s.label)}
              </span>
            `).join('')}
          </div>
        `;
      };

      const openMetricPickerModal = (dataObj, onApply) => {
        const tempSet = new Set(HB.state.ptChartMetrics || ['sbp', 'dbp', 'hr', 'spo2', 't']);
        const vitalsGrp = dataObj.seriesList.filter((s) => !s.isLab);
        const abnLabGrp = dataObj.seriesList.filter((s) => s.isLab && (s.latestStatus === 'crit' || s.latestStatus === 'warn'));
        const okLabGrp = dataObj.seriesList.filter((s) => s.isLab && s.latestStatus === 'ok');

        HB.modal.open('筛选与叠加曲线', `
          <div class="hb-search-box" style="margin-bottom:10px">
            ${HB.ico('search', 15)}
            <input id="mpSearch" type="search" placeholder="搜索体征或检验指标（如 血糖 / K+ / 肌酐）">
          </div>
          <div id="mpList" style="max-height:52vh;overflow-y:auto"></div>
          <div style="display:flex;gap:8px;margin-top:12px">
            <button class="primary-btn secondary" id="btnMpReset" type="button" style="flex:1">仅看基础体征</button>
            <button class="primary-btn" id="btnMpApply" type="button" style="flex:1">确定 (<span id="mpCnt">${tempSet.size}</span>)</button>
          </div>
        `, (mb) => {
          const renderList = (qRaw = '') => {
            const q = qRaw.trim().toLowerCase();
            const match = (s) => !q || `${s.label} ${s.fullName || ''} ${s.key}`.toLowerCase().includes(q);
            const renderGrp = (title, arr) => {
              const items = arr.filter(match);
              if (!items.length) return '';
              return `
                <div class="sec-label" style="margin-top:6px">${title}</div>
                <div class="ios-group" style="margin-bottom:8px">
                  ${items.map((s) => {
                    const checked = tempSet.has(s.key);
                    const valTxt = s.latestVal !== '' ? `${s.latestVal}${s.unit ? ' ' + s.unit : ''}` : '无数据';
                    return `
                      <label class="ios-row" style="cursor:pointer">
                        <input type="checkbox" data-mp-k="${HB.escapeHtml(s.key)}" ${checked ? 'checked' : ''} style="margin-right:9px;accent-color:var(--hb-blue);width:17px;height:17px">
                        <span class="ptl-dot" style="background:${s.color};margin-right:7px"></span>
                        <div class="row-body">
                          <div class="row-title">${HB.escapeHtml(s.label)}${s.fullName && s.fullName !== s.label ? ` <span style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted)">${HB.escapeHtml(s.fullName)}</span>` : ''}</div>
                        </div>
                        <span class="row-right num-tab" style="font-size:calc(12px * var(--hb-font-scale,1))">${HB.escapeHtml(valTxt)}</span>
                      </label>
                    `;
                  }).join('')}
                </div>
              `;
            };
            const listEl = mb.querySelector('#mpList');
            listEl.innerHTML = (
              renderGrp('基础体征（默认）', vitalsGrp) +
              renderGrp('异常检验（推荐叠加）', abnLabGrp) +
              renderGrp('其他已测检验', okLabGrp)
            ) || '<div class="empty-state">无匹配指标</div>';
            listEl.querySelectorAll('[data-mp-k]').forEach((chk) => {
              chk.onchange = () => {
                const k = chk.dataset.mpK;
                if (chk.checked) tempSet.add(k);
                else if (tempSet.size > 1) tempSet.delete(k);
                else chk.checked = true;
                const cntEl = mb.querySelector('#mpCnt');
                if (cntEl) cntEl.textContent = String(tempSet.size);
              };
            });
          };
          renderList();
          mb.querySelector('#mpSearch').oninput = (e) => renderList(e.target.value);
          mb.querySelector('#btnMpReset').onclick = () => {
            tempSet.clear();
            ['sbp', 'dbp', 'hr', 'spo2', 't'].forEach((k) => tempSet.add(k));
            renderList(mb.querySelector('#mpSearch').value);
            const cntEl = mb.querySelector('#mpCnt');
            if (cntEl) cntEl.textContent = String(tempSet.size);
          };
          mb.querySelector('#btnMpApply').onclick = () => {
            HB.state.ptChartMetrics = Array.from(tempSet);
            HB.saveState();
            HB.modal.close();
            if (typeof onApply === 'function') onApply();
          };
        });
      };

      const bindDualChartInteractions = (scopeEl, curData, opts = {}) => {
        const scr = scopeEl.querySelector('.ptl-scroll');
        if (scr && scr.scrollWidth > scr.clientWidth) {
          // 24h 内或首屏从最左端起始（确保 21:00 与首组入院微卡完整不被腰斩），多日长病程滚到末尾
          scr.scrollLeft = (opts.isLand || curData.spanHours <= 30) ? 0 : (scr.scrollWidth - scr.clientWidth);
        }
        scopeEl.querySelectorAll('[data-ptl-labc]').forEach((el) => {
          el.onclick = () => {
            const lc = labClusterMap.get(el.dataset.ptlLabc);
            if (!lc) return;
            HB.haptic('light');
            HB.modal.open(`检验回报 · ${lc.timeStr}`, `
              ${(lc.alerts || []).length ? `<div class="allergy-bar" style="margin-bottom:10px">▲ ${HB.escapeHtml(lc.alerts.map((a) => a.msg).join('；'))}</div>` : ''}
              <div class="mon-lab-list">
                ${(lc.entries || []).map(([k, val]) => {
                  const meta = HB.labMap.get(k);
                  const st = lc.statuses?.[k]?.status || 'ok';
                  return `
                    <div class="mon-lab-item">
                      <button class="mon-lab-row" data-open-lab="${HB.escapeHtml(k)}" type="button">
                        <div class="mon-lab-left">
                          <div class="mon-lab-name">${HB.escapeHtml(meta?.abbr || k)} <span style="font-weight:500;color:var(--hb-muted);font-size:calc(12px * var(--hb-font-scale,1))">${HB.escapeHtml(meta?.name || '')}</span></div>
                        </div>
                        <div class="mon-lab-right">
                          <span class="mon-lab-val ${st === 'crit' ? 'is-crit' : st === 'warn' ? 'is-warn' : ''}">${HB.escapeHtml(String(val))} ${HB.escapeHtml(meta?.unit || '')}</span>
                          <span class="row-chev">${HB.ico('chevron', 14)}</span>
                        </div>
                      </button>
                    </div>
                  `;
                }).join('')}
              </div>
            `, (mb) => {
              mb.querySelectorAll('[data-open-lab]').forEach((b) => { b.onclick = () => HB.openLabInfoModal(b.dataset.openLab, pt); });
            });
          };
        });
        scopeEl.querySelectorAll('[data-ptl-evc]').forEach((el) => {
          el.onclick = async () => {
            const ec = evClusterMap.get(el.dataset.ptlEvc);
            if (!ec) return;
            HB.haptic('light');
            const sections = await Promise.all(ec.items.map(async (item) => {
              let imgHtml = '';
              if (item.mediaId) {
                const url = await HB.patientsRepo.getMedia(item.mediaId);
                if (url) imgHtml = `<img src="${url}" style="width:100%;border-radius:10px;margin-top:8px" alt="检查报告图">`;
              }
              const tag = item.kind === 'diag' ? (item.revised ? '修正诊断' : '补充诊断') : item.kind === 'symptom' ? '症状变化' : item.kind === 'exam' ? '辅助检查' : '出入量';
              return `
                <div class="card ${item.crit ? 'card-accent-red' : item.warn ? 'card-accent-amber' : ''}" style="margin-bottom:8px">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
                    <span class="pill ${item.crit ? 'pill-danger' : 'pill-id'}">${tag}</span>
                    <span style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted)">${HB.escapeHtml(item.timeStr)}</span>
                  </div>
                  <div style="font-size:calc(14px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-ink-strong)">${HB.escapeHtml(item.label)}</div>
                  ${item.sub ? `<div style="font-size:calc(13px * var(--hb-font-scale,1));color:var(--hb-text);margin-top:4px;line-height:1.5">${HB.escapeHtml(item.sub)}</div>` : ''}
                  ${item.findings ? `<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-top:4px;line-height:1.5">${HB.escapeHtml(item.findings)}</div>` : ''}
                  ${imgHtml}
                </div>
              `;
            }));
            HB.modal.open(`临床节点 · ${ec.hm}`, sections.join(''));
          };
        });
        scopeEl.querySelectorAll('[data-ptl-ord]').forEach((el) => {
          el.onclick = () => {
            const o = ordMap.get(el.dataset.ptlOrd);
            if (!o) return;
            HB.haptic('light');
            const kindLbl = o.kind === 'rescue' ? '▲ 抢救医嘱' : o.kind === 'stat' ? '◆ 临时医嘱' : '长期医嘱';
            HB.modal.open(kindLbl, `
              <div style="font-size:calc(15px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-ink-strong);margin-bottom:8px">${HB.escapeHtml(o.content)}</div>
              <div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:8px">开始时间：${HB.escapeHtml(o.startAt || '-')}${o.stoppedAt ? ` · 停止：${HB.escapeHtml(o.stoppedAt)}` : ''}</div>
              ${o.reason ? `<div style="font-size:calc(13.5px * var(--hb-font-scale,1));background:var(--hb-zebra);padding:10px 12px;border-radius:10px;color:var(--hb-text)">${HB.escapeHtml(o.reason)}</div>` : ''}
            `);
          };
        });
        scopeEl.querySelectorAll('[data-ptl-moment]').forEach((el) => {
          el.onclick = () => {
            const ms = Number(el.dataset.ptlMoment);
            if (!Number.isFinite(ms)) return;
            HB.haptic('light');
            const nearPts = curData.seriesList
              .filter((s) => activeMetricsContains(s.key))
              .map((s) => {
                const hit = s.points.find((p) => Math.abs(p.ms - ms) <= 45 * 60000);
                return hit ? { label: s.label, val: hit.val, unit: s.unit, timeStr: hit.timeStr, color: s.color } : null;
              })
              .filter(Boolean);
            const tTitle = nearPts[0]?.timeStr || '';
            HB.modal.open(`时刻快照 · ${tTitle}`, `
              <div class="ios-group">
                ${nearPts.map((x) => `
                  <div class="ios-row" style="cursor:default">
                    <span class="ptl-dot" style="background:${x.color};margin-right:8px"></span>
                    <div class="row-body"><div class="row-title">${HB.escapeHtml(x.label)}</div></div>
                    <span class="row-right num-tab" style="font-weight:700;color:var(--hb-ink-strong)">${x.val} ${HB.escapeHtml(x.unit)}</span>
                  </div>
                `).join('')}
              </div>
            `);
          };
        });
      };
      const activeMetricsContains = (k) => (HB.state.ptChartMetrics || []).includes(k);
      const showLogList = Boolean(HB.state.ptShowOverviewFeed);

      body.innerHTML = `
        <div class="ptl-card">
          <div class="ptl-toolbar">
            <button class="ptl-filter-btn" id="btnPtlMetricPicker" type="button">指标筛选 (${(HB.state.ptChartMetrics || []).length}) ▾</button>
            <div style="display:flex;align-items:center;gap:5px;flex-shrink:0">
              <div class="ptl-range-seg">
                <button class="ptl-range-btn ${chartRange === '24h' ? 'active' : ''}" data-ptl-range="24h" type="button">24h</button>
                <button class="ptl-range-btn ${chartRange === '3d' ? 'active' : ''}" data-ptl-range="3d" type="button">3天</button>
                <button class="ptl-range-btn ${chartRange === 'all' ? 'active' : ''}" data-ptl-range="all" type="button">全程</button>
              </div>
              <button class="table-switch-btn" id="btnQuickLogSheet" type="button">+ 速记</button>
              <button class="table-switch-btn" id="btnPtlLand" type="button">${HB.ico('rotate', 12)} 全屏</button>
            </div>
          </div>
          <div id="ptlLegendHost">${renderActiveStripHtml(chartData, HB.state.ptChartMetrics)}</div>
          <div id="ptlChartHost">${renderDualChartHtml(chartData, HB.state.ptChartMetrics)}</div>
        </div>

        <button class="table-switch-btn" id="btnTogOverviewFeed" type="button" style="width:100%;margin-bottom:8px">
          ${showLogList ? '收起文字流水 ▲' : `文字病程流水 (${allEvents.length} 条) ▾`}
        </button>

        ${showLogList ? `
          <div class="subtab-row" style="margin-bottom:10px">
            <div class="subtab-bar">
              <button class="subtab-btn ${tf === 'all' ? 'active' : ''}" data-tlf="all" type="button">全部</button>
              <button class="subtab-btn ${tf === 'crit' ? 'active' : ''}" data-tlf="crit" type="button">危重与症状</button>
              <button class="subtab-btn ${tf === 'long' ? 'active' : ''}" data-tlf="long" type="button">长嘱</button>
              <button class="subtab-btn ${tf === 'stat' ? 'active' : ''}" data-tlf="stat" type="button">临嘱</button>
            </div>
          </div>
          ${events.map((e, idx) => `
            <div class="tl-item type-${e.type} ${e.crit ? 'is-crit' : ''}" id="tl-ev-${idx}">
              <div class="tl-time">${HB.escapeHtml(e.displayTime || e.time)}${typeLabelMap[e.type] ? ` · ${typeLabelMap[e.type]}` : ''}</div>
              <div class="tl-title">${HB.escapeHtml(e.title)}</div>
              ${e.body ? `<div class="tl-body">${HB.escapeHtml(e.body)}</div>` : ''}
            </div>
          `).join('') || '<div class="empty-state">暂无记录</div>'}
        ` : ''}
      `;

      const redrawInlineChart = () => {
        const cntBtn = document.getElementById('btnPtlMetricPicker');
        if (cntBtn) cntBtn.textContent = `指标筛选 (${(HB.state.ptChartMetrics || []).length}) ▾`;
        document.getElementById('ptlLegendHost').innerHTML = renderActiveStripHtml(chartData, HB.state.ptChartMetrics);
        document.getElementById('ptlChartHost').innerHTML = renderDualChartHtml(chartData, HB.state.ptChartMetrics);
        const strip = document.querySelector('#ptlLegendHost [data-open-metric-picker]');
        if (strip) strip.onclick = () => openMetricPickerModal(chartData, redrawInlineChart);
        bindDualChartInteractions(document.getElementById('ptlChartHost'), chartData);
      };
      document.getElementById('btnPtlMetricPicker').onclick = () => openMetricPickerModal(chartData, redrawInlineChart);
      const inlineStrip = document.querySelector('#ptlLegendHost [data-open-metric-picker]');
      if (inlineStrip) inlineStrip.onclick = () => openMetricPickerModal(chartData, redrawInlineChart);
      bindDualChartInteractions(document.getElementById('ptlChartHost'), chartData);

      body.querySelectorAll('[data-ptl-range]').forEach((b) => {
        b.onclick = () => { HB.state.ptChartRange = b.dataset.ptlRange; HB.saveState(); HB.views.renderPatientDetail(pt.id); };
      });
      document.getElementById('btnTogOverviewFeed').onclick = () => {
        HB.state.ptShowOverviewFeed = !showLogList;
        HB.views.renderPatientDetail(pt.id);
      };

      const landBtn = document.getElementById('btnPtlLand');
      if (landBtn) {
        landBtn.onclick = () => {
          document.querySelectorAll('.fc-fs-overlay').forEach((el) => el.remove());
          HB.haptic('light');
          let ovRotated = true;
          let ovRange = chartRange;
          const ov = document.createElement('div');
          ov.className = 'fc-fs-overlay';
          const drawOv = () => {
            const ovData = HB.buildPatientDualTimeline(pt, ovRange);
            ov.innerHTML = `
              <div class="fc-fs-shell ${ovRotated ? 'is-rotated' : ''}">
                <div class="fc-fs-bar">
                  <div class="fc-fs-title">${HB.escapeHtml(pt.bed)} ${HB.escapeHtml(pt.name)} · 全景病程图</div>
                  <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;flex-shrink:0">
                    <button class="ptl-filter-btn" id="btnOvMetricPicker" type="button" style="padding:4px 8px;font-size:calc(11px * var(--hb-font-scale,1))">指标筛选 (${(HB.state.ptChartMetrics || []).length}) ▾</button>
                    <div class="ptl-range-seg">
                      <button class="ptl-range-btn ${ovRange === '24h' ? 'active' : ''}" data-ov-range="24h" type="button">24h</button>
                      <button class="ptl-range-btn ${ovRange === '3d' ? 'active' : ''}" data-ov-range="3d" type="button">3天</button>
                      <button class="ptl-range-btn ${ovRange === 'all' ? 'active' : ''}" data-ov-range="all" type="button">全程</button>
                    </div>
                    <button class="fc-act-btn primary" id="btnPtlOvRot" type="button">${HB.ico('rotate', 12)} <span>${ovRotated ? '切回竖屏' : '90°横屏'}</span></button>
                    <button class="fc-act-btn" id="btnPtlOvClose" type="button">关闭</button>
                  </div>
                </div>
                <div class="ptl-land-body">
                  <div id="ovLeg">${renderActiveStripHtml(ovData, HB.state.ptChartMetrics)}</div>
                  <div id="ovChart" style="flex:1;display:flex;flex-direction:column">${renderDualChartHtml(ovData, HB.state.ptChartMetrics, { isLand: true })}</div>
                </div>
              </div>
            `;
            ov.querySelector('#btnOvMetricPicker').onclick = () => openMetricPickerModal(ovData, drawOv);
            const ovStrip = ov.querySelector('#ovLeg [data-open-metric-picker]');
            if (ovStrip) ovStrip.onclick = () => openMetricPickerModal(ovData, drawOv);
            bindDualChartInteractions(ov.querySelector('#ovChart'), ovData, { isLand: true });
            ov.querySelectorAll('[data-ov-range]').forEach((rb) => {
              rb.onclick = () => { ovRange = rb.dataset.ovRange; HB.state.ptChartRange = ovRange; HB.saveState(); drawOv(); };
            });
            ov.querySelector('#btnPtlOvRot').onclick = () => { ovRotated = !ovRotated; drawOv(); };
            ov.querySelector('#btnPtlOvClose').onclick = () => { ov.remove(); HB.views.renderPatientDetail(pt.id); };
          };
          document.body.appendChild(ov);
          drawOv();
        };
      }
      body.querySelectorAll('[data-tlf]').forEach((b) => { b.onclick = () => { HB.state.ptTlFilter = b.dataset.tlf; HB.views.renderPatientDetail(pt.id); }; });
      const openQuickLogDrawer = (initialTab = 'bedside') => {
        let activeTab = initialTab;
        const vNotes = HB.clinicalVocab?.orderVocab?.vitalNotes || [];
        const symPresets = [...new Set([
          ...(pt.symptomList || []).map((x) => x.name).filter(Boolean),
          '胸闷气促加重', '意识模糊 / 烦躁', '恶心呕吐腹痛', '发热寒战', '尿量明显减少', '心悸大汗抖动', '症状明显缓解',
        ])];
        const bgSlots = [
          { k: 'fast', l: '空腹' }, { k: 'b2h', l: '早后' }, { k: 'preL', l: '午前' }, { k: 'l2h', l: '午后' },
          { k: 'preD', l: '晚前' }, { k: 'd2h', l: '晚后' }, { k: 'bed', l: '睡前' }, { k: 'h3', l: '03:00' },
        ];
        const pkgs = HB.labCatalog?.quickPackages || [];
        let selLabPkg = pkgs[0]?.id || '';
        const labDraft = {};

        const examCats = HB.examTemplates?.categories || [];
        let selExCat = HB.state.ptExamCat || examCats[0]?.id || 'ecg';
        let pendingExImg = '';

        HB.modal.open(`床旁速记 · ${pt.bed} ${pt.name}`, `
          <div class="segmented" id="qlTabs" style="margin-bottom:10px">
            <button class="seg-btn ${activeTab === 'bedside' ? 'active' : ''}" data-qltab="bedside" type="button">床旁</button>
            <button class="seg-btn ${activeTab === 'order' ? 'active' : ''}" data-qltab="order" type="button">医嘱</button>
            <button class="seg-btn ${activeTab === 'lab' ? 'active' : ''}" data-qltab="lab" type="button">检验</button>
            <button class="seg-btn ${activeTab === 'exam' ? 'active' : ''}" data-qltab="exam" type="button">检查</button>
          </div>
          <div id="qlBody"></div>
        `, (mb) => {
          const qlBody = mb.querySelector('#qlBody');

          const renderTab = () => {
            mb.querySelectorAll('[data-qltab]').forEach((b) => b.classList.toggle('active', b.dataset.qltab === activeTab));

            if (activeTab === 'bedside') {
              qlBody.innerHTML = `
                <div class="form-field" style="margin-bottom:8px">
                  <label>记录时间（体征 / 症状 / 出入量共用）</label>
                  <input class="form-input" id="qlTime" type="datetime-local" value="${HB.nowDateTimeLocal()}">
                </div>
                <div class="card" style="padding:10px 12px;margin-bottom:8px">
                  <div style="font-size:calc(12.5px * var(--hb-font-scale,1));font-weight:700;margin-bottom:6px;color:var(--hb-ink-strong)">生命体征</div>
                  <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:6px">
                    <input class="form-input" id="qlT" type="number" step="0.1" placeholder="体温 ℃" style="padding:6px 7px;font-size:calc(12.5px * var(--hb-font-scale,1))">
                    <input class="form-input" id="qlSbp" type="number" placeholder="收缩压" style="padding:6px 7px;font-size:calc(12.5px * var(--hb-font-scale,1))">
                    <input class="form-input" id="qlDbp" type="number" placeholder="舒张压" style="padding:6px 7px;font-size:calc(12.5px * var(--hb-font-scale,1))">
                    <input class="form-input" id="qlHr" type="number" placeholder="心率 /分" style="padding:6px 7px;font-size:calc(12.5px * var(--hb-font-scale,1))">
                    <input class="form-input" id="qlRr" type="number" placeholder="呼吸 /分" style="padding:6px 7px;font-size:calc(12.5px * var(--hb-font-scale,1))">
                    <input class="form-input" id="qlSpo2" type="number" placeholder="血氧 %" style="padding:6px 7px;font-size:calc(12.5px * var(--hb-font-scale,1))">
                  </div>
                  <input class="form-input" id="qlVNote" placeholder="体征备注（选填）" style="padding:6px 8px;font-size:calc(12.5px * var(--hb-font-scale,1))">
                  ${vNotes.length ? `<div class="chip-scroll" style="margin:6px 0 0">${vNotes.map((n) => `<button type="button" class="chip" data-ql-vnote="${HB.escapeHtml(n)}">${HB.escapeHtml(n)}</button>`).join('')}</div>` : ''}
                </div>
                <div class="card" style="padding:10px 12px;margin-bottom:8px">
                  <div style="font-size:calc(12.5px * var(--hb-font-scale,1));font-weight:700;margin-bottom:6px;color:var(--hb-ink-strong)">症状与病情变化</div>
                  <div class="chip-scroll" style="margin:0 0 6px">${symPresets.map((p) => `<button class="chip" data-ql-symp="${HB.escapeHtml(p)}" type="button">${HB.escapeHtml(p)}</button>`).join('')}</div>
                  <input class="form-input" id="qlSymSummary" placeholder="如：喘憋缓解 / 发热寒战 / 尿量减少" style="padding:6px 8px;font-size:calc(12.5px * var(--hb-font-scale,1));margin-bottom:6px">
                  <input class="form-input" id="qlSymDetail" placeholder="体查补充与诱因细节（选填）" style="padding:6px 8px;font-size:calc(12.5px * var(--hb-font-scale,1));margin-bottom:6px">
                  <label style="display:flex;align-items:center;gap:6px;font-size:calc(12px * var(--hb-font-scale,1));font-weight:600;color:var(--hb-danger-title);cursor:pointer">
                    <input type="checkbox" id="qlSymCrit"> 标记为危急加重节点
                  </label>
                </div>
                <details class="card" style="padding:9px 12px;margin-bottom:8px">
                  <summary style="font-size:calc(12.5px * var(--hb-font-scale,1));font-weight:700;cursor:pointer;color:var(--hb-text)">同时记录出入量（选填）</summary>
                  <div class="form-grid-2" style="gap:6px;margin-top:8px">
                    <select class="form-select" id="qlIoPeriod"><option value="24h">24h</option><option value="白班">白班</option><option value="夜班">夜班</option></select>
                    <input class="form-input" id="qlIoIv" type="number" placeholder="静脉入 mL">
                    <input class="form-input" id="qlIoPo" type="number" placeholder="经口入 mL">
                    <input class="form-input" id="qlIoUrine" type="number" placeholder="尿量 mL">
                    <input class="form-input" id="qlIoOther" type="number" placeholder="其他出 mL">
                  </div>
                </details>
                <details class="card" style="padding:9px 12px;margin-bottom:10px">
                  <summary style="font-size:calc(12.5px * var(--hb-font-scale,1));font-weight:700;cursor:pointer;color:var(--hb-text)">同时记录指尖/7点血糖（选填）</summary>
                  <div class="bg7-grid" style="margin-top:8px">
                    ${bgSlots.map((s) => `<div><div class="bg7-k">${s.l}</div><input class="form-input" style="padding:4px;text-align:center;font-size:calc(12px * var(--hb-font-scale,1))" data-ql-bgk="${s.k}" type="number" step="0.1" placeholder="-"></div>`).join('')}
                  </div>
                </details>
                <button class="primary-btn" id="btnQlSaveBedside" type="button" style="width:100%">保存床旁记录</button>
              `;

              qlBody.querySelectorAll('[data-ql-vnote]').forEach((b) => {
                b.onclick = () => {
                  const inp = qlBody.querySelector('#qlVNote');
                  inp.value = inp.value ? `${inp.value} · ${b.dataset.qlVnote}` : b.dataset.qlVnote;
                };
              });
              qlBody.querySelectorAll('[data-ql-symp]').forEach((b) => {
                b.onclick = () => {
                  const inp = qlBody.querySelector('#qlSymSummary');
                  inp.value = inp.value.trim() ? `${inp.value.trim()}、${b.dataset.qlSymp}` : b.dataset.qlSymp;
                };
              });
              qlBody.querySelector('#btnQlSaveBedside').onclick = async () => {
                const timeStr = HB.fromDateTimeLocal(qlBody.querySelector('#qlTime').value);
                const nowTs = Date.now();
                const savedParts = [];
                const patch = {};

                const vItem = {
                  id: `v-${nowTs}`, time: timeStr,
                  t: qlBody.querySelector('#qlT').value.trim(),
                  sbp: qlBody.querySelector('#qlSbp').value.trim(),
                  dbp: qlBody.querySelector('#qlDbp').value.trim(),
                  hr: qlBody.querySelector('#qlHr').value.trim(),
                  rr: qlBody.querySelector('#qlRr').value.trim(),
                  spo2: qlBody.querySelector('#qlSpo2').value.trim(),
                  note: qlBody.querySelector('#qlVNote').value.trim(),
                };
                if (vItem.t || vItem.sbp || vItem.dbp || vItem.hr || vItem.rr || vItem.spo2) {
                  patch.vitals = [vItem, ...(pt.vitals || [])];
                  savedParts.push('体征');
                }

                const symSum = qlBody.querySelector('#qlSymSummary').value.trim();
                if (symSum) {
                  const symRec = {
                    id: `sym-${nowTs}`, time: timeStr, summary: symSum,
                    detail: qlBody.querySelector('#qlSymDetail').value.trim(),
                    crit: Boolean(qlBody.querySelector('#qlSymCrit').checked),
                  };
                  patch.symptomLogs = [symRec, ...(pt.symptomLogs || [])];
                  savedParts.push('症状');
                }

                const ioRec = {
                  id: `io-${nowTs}`, time: timeStr, date: timeStr.slice(0, 10),
                  period: qlBody.querySelector('#qlIoPeriod').value,
                  ivIn: qlBody.querySelector('#qlIoIv').value.trim(),
                  poIn: qlBody.querySelector('#qlIoPo').value.trim(),
                  urineOut: qlBody.querySelector('#qlIoUrine').value.trim(),
                  otherOut: qlBody.querySelector('#qlIoOther').value.trim(),
                };
                if (ioRec.ivIn || ioRec.poIn || ioRec.urineOut || ioRec.otherOut) {
                  patch.ioLogs = [ioRec, ...(pt.ioLogs || [])];
                  savedParts.push('出入量');
                }

                const bgRec = { time: timeStr, date: timeStr.slice(0, 10) };
                let hasBg = false;
                qlBody.querySelectorAll('[data-ql-bgk]').forEach((i) => {
                  const v = i.value.trim();
                  bgRec[i.dataset.qlBgk] = v;
                  if (v !== '') hasBg = true;
                });
                if (hasBg) {
                  patch.bg7 = [bgRec, ...(pt.bg7 || [])];
                  savedParts.push('血糖');
                }

                if (!savedParts.length) {
                  HB.showToast('请至少填写体征、症状、出入量或血糖中的一项');
                  return;
                }
                await HB.patientsRepo.upsert({ ...pt, ...patch });
                HB.modal.close();
                HB.haptic('success');
                HB.showToast(`已记录：${savedParts.join(' · ')}`);
                HB.views.renderPatientDetail(pt.id);
              };
            } else if (activeTab === 'order') {
              qlBody.innerHTML = `
                <div id="qlOrderComposer"></div>
                <button class="primary-btn" id="btnQlOrdSave" type="button" style="width:100%">保存医嘱</button>
              `;
              const saveBtn = qlBody.querySelector('#btnQlOrdSave');
              const composer = HB.ui.mountOrderComposer(qlBody.querySelector('#qlOrderComposer'), {
                patient: pt,
                onQueueChange: (qCnt) => {
                  if (saveBtn) saveBtn.textContent = qCnt > 0 ? `成组下达（待加 +${qCnt} 项）` : '保存医嘱';
                },
              });
              saveBtn.onclick = async () => {
                const recList = composer.getOrderRecords();
                if (!recList.length) { HB.showToast('请选择或输入医嘱内容'); return; }
                const nowTs = Date.now();
                const newRecs = recList.map((r, idx) => ({ id: `ord-${nowTs}-${idx}`, stoppedAt: '', done: false, ...r }));
                await HB.patientsRepo.upsert({ ...pt, orders: [...newRecs, ...(pt.orders || [])] });
                HB.modal.close();
                HB.haptic('success');
                HB.showToast(newRecs.length >= 2 ? `已成组保存 ${newRecs.length} 条医嘱` : '医嘱已保存');
                HB.views.renderPatientDetail(pt.id);
              };
            } else if (activeTab === 'lab') {
              mountLabEntryUI(qlBody, pt, {
                compact: true,
                inModal: true,
                showOcr: true,
                onSaved: () => {
                  HB.modal.close();
                  HB.views.renderPatientDetail(pt.id);
                },
              });
            } else {
              mountExamEntryUI(qlBody, pt, {
                onSaved: () => {
                  HB.modal.close();
                  HB.views.renderPatientDetail(pt.id);
                },
              });
            }
          };

          mb.querySelectorAll('[data-qltab]').forEach((b) => {
            b.onclick = () => { activeTab = b.dataset.qltab; renderTab(); };
          });
          renderTab();
        });
      };
      document.getElementById('btnQuickLogSheet').onclick = () => openQuickLogDrawer('bedside');
      return;
    }

    /* -------------------- 子页 2：动态监测（合并为 检验 | 检查 | 体征 三栏，统一搜索 + 异常置顶 + 分类折叠） -------------------- */
    if (subTab === 'monitor') {
      let curMonSub = monSub;
      if (curMonSub === 'io' || curMonSub === 'bg7') {
        curMonSub = 'vitals';
        HB.state.ptMonSub = 'vitals';
      }
      body.innerHTML = `
        <div class="subtab-bar">
          <button class="subtab-btn ${curMonSub === 'labs' ? 'active' : ''}" data-pm="labs" type="button">检验</button>
          <button class="subtab-btn ${curMonSub === 'exams' ? 'active' : ''}" data-pm="exams" type="button">检查</button>
          <button class="subtab-btn ${curMonSub === 'vitals' ? 'active' : ''}" data-pm="vitals" type="button">体征</button>
        </div>
        <div id="monBody"></div>
      `;
      body.querySelectorAll('[data-pm]').forEach((b) => {
        b.onclick = () => { HB.state.ptMonSub = b.dataset.pm; HB.views.renderPatientDetail(pt.id); };
      });
      const mb = document.getElementById('monBody');

      if (curMonSub === 'vitals') {
        const vList = pt.vitals || [];
        const latestV = vList[0] || null;
        const vKey = HB.state.ptVitalMetric || 'sbp';
        const pts = vList.filter((v) => v[vKey] !== '' && v[vKey] !== undefined && Number.isFinite(parseFloat(v[vKey]))).map((v) => ({ time: v.time, val: parseFloat(v[vKey]) }));
        const tgt = HB.getPatientTarget(vKey, pt, 'vital');
        const showVHist = Boolean(HB.state.ptShowVitalHist);

        const ioList = pt.ioLogs || [];
        const latestIo = ioList[0] || null;
        const showIoHist = Boolean(HB.state.ptShowIoHist);

        const bgList = pt.bg7 || [];
        const latestBg = bgList[0] || null;
        const showBgHist = Boolean(HB.state.ptShowBgHist);
        const bgSlots = [
          { k: 'fast', l: '空腹' }, { k: 'b2h', l: '早后' }, { k: 'preL', l: '午前' }, { k: 'l2h', l: '午后' },
          { k: 'preD', l: '晚前' }, { k: 'd2h', l: '晚后' }, { k: 'bed', l: '睡前' }, { k: 'h3', l: '03:00' },
        ];

        const ioCardHtml = (() => {
          if (!latestIo) return '<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted)">暂无出入量记录</div>';
          const totIn = (Number(latestIo.ivIn) || 0) + (Number(latestIo.poIn) || 0);
          const totOut = (Number(latestIo.urineOut) || 0) + (Number(latestIo.otherOut) || 0);
          const net = totIn - totOut;
          const sumIO = totIn + totOut || 1;
          const inPct = Math.round((totIn / sumIO) * 100);
          const oligo = latestIo.period === '24h' && latestIo.urineOut !== '' && Number(latestIo.urineOut) < 400;
          return `
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
              <span style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted)">${HB.escapeHtml(latestIo.time || latestIo.date)} · ${HB.escapeHtml(latestIo.period)}</span>
              <span class="pill ${net > 500 ? 'pill-danger' : 'pill-done'} num-tab">净 ${net >= 0 ? '+' : ''}${net} mL</span>
            </div>
            <div class="io-bar-wrap">
              <div class="io-bar-in" style="width:${inPct}%"></div>
              <div class="io-bar-out" style="width:${100 - inPct}%"></div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-text)" class="num-tab">
              <span>总入 <strong>${totIn}</strong> mL</span>
              <span>总出 <strong>${totOut}</strong> mL · 尿 ${latestIo.urineOut || 0}</span>
            </div>
            ${oligo ? '<div style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-danger-title);margin-top:4px">▲ 少尿 &lt;400 mL/24h</div>' : ''}
          `;
        })();

        mb.innerHTML = `
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
              <div>
                <span style="font-weight:700;font-size:calc(14.5px * var(--hb-font-scale,1))">生命体征</span>
                ${latestV ? `<span style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-left:6px">${HB.escapeHtml(latestV.time)}</span>` : ''}
              </div>
              <button class="primary-btn xs" id="btnOpenVitalModal" type="button">+ 记录</button>
            </div>
            <div class="vital-quad">
              <button class="vital-tile ${vKey === 'sbp' || vKey === 'dbp' ? 'active' : ''}" data-vm="sbp" type="button">
                <div class="vital-tile-k">血压 BP (mmHg)</div>
                <div class="vital-tile-v">${latestV ? `${latestV.sbp || '-'}/${latestV.dbp || '-'}` : '-'}</div>
              </button>
              <button class="vital-tile ${vKey === 'hr' ? 'active' : ''}" data-vm="hr" type="button">
                <div class="vital-tile-k">心率 HR (次/分)</div>
                <div class="vital-tile-v">${latestV?.hr || '-'}</div>
              </button>
              <button class="vital-tile ${vKey === 'spo2' ? 'active' : ''}" data-vm="spo2" type="button">
                <div class="vital-tile-k">血氧 SpO₂ (%)</div>
                <div class="vital-tile-v">${latestV?.spo2 || '-'}</div>
              </button>
              <button class="vital-tile ${vKey === 't' ? 'active' : ''}" data-vm="t" type="button">
                <div class="vital-tile-k">体温 T (℃)</div>
                <div class="vital-tile-v">${latestV?.t || '-'}</div>
              </button>
            </div>
            ${pts.length ? HB.renderSparklineSvg(pts, tgt, vKey === 'sbp' ? '收缩压 SBP' : vKey === 'hr' ? '心率 HR' : vKey === 'spo2' ? '血氧 SpO₂' : '体温 T') : ''}
            ${vList.length > 1 ? `
              <button class="table-switch-btn" id="btnTogVHist" type="button" style="width:100%">${showVHist ? '收起历史体征 ▲' : `历史记录 (${vList.length} 次) ▾`}</button>
              ${showVHist ? vList.map((v) => `
                <div style="padding:7px 2px;border-bottom:0.5px solid var(--hb-sep);font-size:calc(12.5px * var(--hb-font-scale,1))" class="num-tab">
                  <span style="color:var(--hb-muted)">${HB.escapeHtml(v.time)}</span> · BP ${v.sbp || '-'}/${v.dbp || '-'} · HR ${v.hr || '-'} · T ${v.t || '-'} · SpO₂ ${v.spo2 || '-'}%
                </div>
              `).join('') : ''}
            ` : ''}
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <span style="font-weight:700;font-size:calc(14.5px * var(--hb-font-scale,1))">24h 出入量</span>
              <button class="primary-btn xs secondary" id="btnOpenIoModal" type="button">+ 记录</button>
            </div>
            ${ioCardHtml}
            ${ioList.length ? `
              <button class="table-switch-btn" id="btnTogIoHist" type="button" style="width:100%;margin-top:8px">${showIoHist ? '收起出入量明细 ▲' : `柱状图与历史 (${ioList.length} 天) ▾`}</button>
              ${showIoHist ? `<div style="margin-top:8px">${HB.renderIoChartSvg(ioList)}</div>` : ''}
            ` : ''}
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <div>
                <span style="font-weight:700;font-size:calc(14.5px * var(--hb-font-scale,1))">7 点血糖谱</span>
                ${latestBg ? `<span style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-left:6px">${HB.escapeHtml(latestBg.time || latestBg.date)}</span>` : ''}
              </div>
              <button class="primary-btn xs secondary" id="btnOpenBg7Modal" type="button">+ 记录</button>
            </div>
            ${latestBg ? `
              <div class="bg7-grid">
                ${bgSlots.map((s) => {
                  const val = parseFloat(latestBg[s.k]);
                  const cls = Number.isFinite(val) ? (val < 3.9 ? 'low' : val > 10.0 ? 'high' : '') : '';
                  return `<div class="bg7-cell ${cls} num-tab"><div class="bg7-k">${s.l}</div><div class="bg7-v">${latestBg[s.k] || '-'}</div></div>`;
                }).join('')}
              </div>
            ` : '<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted)">暂无 7 点血糖记录</div>'}
            ${bgList.length > 1 ? `
              <button class="table-switch-btn" id="btnTogBgHist" type="button" style="width:100%;margin-top:8px">${showBgHist ? '收起历史记录 ▲' : `历史血糖谱 (${bgList.length} 次) ▾`}</button>
              ${showBgHist ? bgList.slice(1).map((row) => `
                <div style="margin-top:8px;padding-top:8px;border-top:0.5px solid var(--hb-sep)">
                  <div style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:700;margin-bottom:5px">${HB.escapeHtml(row.time || row.date)}</div>
                  <div class="bg7-grid">
                    ${bgSlots.map((s) => {
                      const val = parseFloat(row[s.k]);
                      const cls = Number.isFinite(val) ? (val < 3.9 ? 'low' : val > 10.0 ? 'high' : '') : '';
                      return `<div class="bg7-cell ${cls} num-tab"><div class="bg7-k">${s.l}</div><div class="bg7-v">${row[s.k] || '-'}</div></div>`;
                    }).join('')}
                  </div>
                </div>
              `).join('') : ''}
            ` : ''}
          </div>
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <span style="font-weight:700;font-size:calc(14.5px * var(--hb-font-scale,1))">症状与病情演变</span>
              <button class="primary-btn xs secondary" id="btnOpenSymFromMon" type="button">+ 记录</button>
            </div>
            ${(pt.symptomLogs || []).length ? (pt.symptomLogs || []).slice(0, 5).map((s) => `
              <div style="padding:7px 0;border-bottom:0.5px solid var(--hb-sep)">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <span style="font-size:calc(13.5px * var(--hb-font-scale,1));font-weight:600;color:${s.crit ? 'var(--hb-danger-title)' : 'var(--hb-ink-strong)'}">${s.crit ? '▲ ' : ''}${HB.escapeHtml(s.summary || '病情记录')}</span>
                  <span style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted);flex-shrink:0" class="num-tab">${HB.escapeHtml(s.time || '')}</span>
                </div>
                ${s.detail ? `<div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted);margin-top:2px;line-height:1.45">${HB.escapeHtml(s.detail)}</div>` : ''}
              </div>
            `).join('') : '<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted)">暂无症状演变记录</div>'}
          </div>
        `;
        mb.querySelectorAll('[data-vm]').forEach((b) => { b.onclick = () => { HB.state.ptVitalMetric = b.dataset.vm; HB.views.renderPatientDetail(pt.id); }; });
        document.getElementById('btnOpenVitalModal').onclick = openPtVitalModal;
        document.getElementById('btnOpenSymFromMon').onclick = openPtSymptomModal;
        document.getElementById('btnOpenIoModal').onclick = openPtIoModal;
        document.getElementById('btnOpenBg7Modal').onclick = openPtBg7Modal;
        const tv = document.getElementById('btnTogVHist');
        if (tv) tv.onclick = () => { HB.state.ptShowVitalHist = !showVHist; HB.views.renderPatientDetail(pt.id); };
        const tio = document.getElementById('btnTogIoHist');
        if (tio) tio.onclick = () => { HB.state.ptShowIoHist = !showIoHist; HB.views.renderPatientDetail(pt.id); };
        const tbg = document.getElementById('btnTogBgHist');
        if (tbg) tbg.onclick = () => { HB.state.ptShowBgHist = !showBgHist; HB.views.renderPatientDetail(pt.id); };
      } else if (curMonSub === 'labs') {
        const labs = pt.labs || [];
        const pkgs = HB.labCatalog?.quickPackages || [];
        const cats = HB.labCatalog?.categories || [];
        const activePkg = HB.state.ptLabPkg || '';
        const showForm = Boolean(HB.state.ptLabFormOpen);
        const retestKeys = HB.state.ptLabRetestKeys || null;
        const showOlderLabs = Boolean(HB.state.ptShowOlderLabs);
        const labSearchQ = HB.state.ptMonLabQ || '';

        // 汇总每项已测指标最新值、前次值、趋势与全历史折线数据
        const latestEv = labs[0] ? HB.evaluateLabRecord(labs[0], pt) : { alerts: [], statuses: {}, derived: [] };
        const measuredMap = new Map();
        for (let i = 0; i < labs.length; i++) {
          const l = labs[i];
          const ev = HB.evaluateLabRecord(l, pt);
          for (const [k, rawV] of Object.entries(l.values || {})) {
            if (rawV === '' || rawV === null || rawV === undefined) continue;
            if (!measuredMap.has(k)) {
              measuredMap.set(k, {
                key: k,
                meta: HB.labMap.get(k),
                latestVal: rawV,
                latestTime: l.time || l.date || '',
                prevVal: null,
                statusObj: ev.statuses[k] || { status: 'ok', target: HB.getPatientTarget(k, pt) },
                pts: [],
              });
            } else if (measuredMap.get(k).prevVal === null) {
              measuredMap.get(k).prevVal = rawV;
            }
            const num = parseFloat(rawV);
            if (Number.isFinite(num)) {
              measuredMap.get(k).pts.push({ time: l.time || l.date || '', val: num });
            }
          }
        }
        const abnormalItems = Array.from(measuredMap.values())
          .filter((x) => x.statusObj.status === 'crit' || x.statusObj.status === 'warn')
          .sort((a, b) => (a.statusObj.status === 'crit' ? 0 : 1) - (b.statusObj.status === 'crit' ? 0 : 1));
        const chartableItems = Array.from(measuredMap.values())
          .filter((x) => x.pts.length > 0)
          .sort((a, b) => {
            const ra = (a.pts.length >= 2 ? 0 : 4) + (a.statusObj.status === 'crit' ? 0 : a.statusObj.status === 'warn' ? 1 : 2);
            const rb = (b.pts.length >= 2 ? 0 : 4) + (b.statusObj.status === 'crit' ? 0 : b.statusObj.status === 'warn' ? 1 : 2);
            return ra - rb;
          });
        if (!HB.state.ptMonLabOpenKey || !measuredMap.has(HB.state.ptMonLabOpenKey)) {
          HB.state.ptMonLabOpenKey = chartableItems[0]?.key || '';
        }

        mb.innerHTML = `
          <div class="hb-action-bar">
            <div class="hb-search-box">
              ${HB.ico('search', 15)}
              <input id="monLabSearch" type="search" placeholder="搜索检验项，如 K+ / 肌酐 / 血常规 / xj" value="${HB.escapeHtml(labSearchQ)}">
              <button class="search-clear-btn" id="monLabSearchClr" type="button" ${labSearchQ ? '' : 'hidden'}>✕</button>
            </div>
            <button class="primary-btn xs" id="btnLabAddMenu" type="button" style="flex-shrink:0;height:36px">${showForm ? '收起录入' : '+ 录入'}</button>
          </div>

          ${showForm ? `<div class="card" id="monLabEntryHost" style="border-top:3px solid var(--hb-blue)"></div>` : ''}

          <div id="monLabTrendHost"></div>
          <div id="monLabResults"></div>
        `;

        const renderTopTrendCard = () => {
          const host = document.getElementById('monLabTrendHost');
          if (!host) return;
          const q = (HB.state.ptMonLabQ || '').trim();
          if (q || !chartableItems.length) { host.innerHTML = ''; return; }
          const curK = measuredMap.get(HB.state.ptMonLabOpenKey)?.pts?.length ? HB.state.ptMonLabOpenKey : chartableItems[0].key;
          const curItem = measuredMap.get(curK);
          const meta = curItem?.meta;
          host.innerHTML = `
            <div class="mon-trend-card">
              <div class="mon-trend-head">
                <div style="display:flex;align-items:center;gap:6px;min-width:0">
                  <span style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-muted);white-space:nowrap">趋势折线</span>
                  <select class="mon-trend-sel" id="monLabTrendSel">
                    ${chartableItems.map((it) => `<option value="${HB.escapeHtml(it.key)}" ${it.key === curK ? 'selected' : ''}>${HB.escapeHtml(it.meta?.abbr || it.key)} · ${HB.escapeHtml(String(it.latestVal))} (${it.pts.length}次)</option>`).join('')}
                  </select>
                </div>
                <button class="table-switch-btn" id="btnTopLabInfo" type="button" style="flex-shrink:0">临床意义 ›</button>
              </div>
              ${HB.renderSparklineSvg(curItem.pts, curItem.statusObj.target, `${meta?.name || curK}${meta?.unit ? ' · ' + meta.unit : ''}`)}
            </div>
          `;
          document.getElementById('monLabTrendSel').onchange = (e) => {
            HB.state.ptMonLabOpenKey = e.target.value;
            renderTopTrendCard();
            renderLabResults();
          };
          document.getElementById('btnTopLabInfo').onclick = () => HB.openLabInfoModal(curK, pt);
        };

        const renderLabRowHtml = (item, isMeasured = true) => {
          const k = item.key;
          const meta = item.meta || HB.labMap.get(k);
          const isOpen = (HB.state.ptMonLabOpenKey || '') === k;
          if (!isMeasured) {
            const tgt = HB.getPatientTarget(k, pt);
            return `
              <div class="mon-lab-item">
                <div class="mon-lab-row" data-open-labinfo="${HB.escapeHtml(k)}" style="cursor:pointer">
                  <div class="mon-lab-left">
                    <div class="mon-lab-name">${HB.escapeHtml(meta?.abbr || k)} <span style="font-weight:500;color:var(--hb-muted);font-size:calc(12px * var(--hb-font-scale,1))">${HB.escapeHtml(meta?.name || '')}</span></div>
                    <div class="mon-lab-sub">目标: ${HB.escapeHtml(tgt.label || '-')}</div>
                  </div>
                  <div class="mon-lab-right">
                    <button class="primary-btn xs secondary" data-quick-rec-lab="${HB.escapeHtml(k)}" type="button" style="padding:4px 8px;font-size:calc(11.5px * var(--hb-font-scale,1))">+ 录值</button>
                    <span class="row-chev">${HB.ico('chevron', 14)}</span>
                  </div>
                </div>
              </div>
            `;
          }
          const st = item.statusObj?.status || 'ok';
          const tgtLbl = item.statusObj?.target?.label || '';
          const stBadge = st === 'crit' ? '<span class="pill pill-danger">▲ 危急</span>' : st === 'warn' ? '<span class="pill pill-todo">◆ 异常</span>' : '<span class="pill pill-done">✓ 达标</span>';
          let cmpTxt = '';
          if (item.prevVal !== null) {
            const curN = parseFloat(item.latestVal);
            const prvN = parseFloat(item.prevVal);
            if (Number.isFinite(curN) && Number.isFinite(prvN) && curN !== prvN) {
              cmpTxt = ` · 较前${item.prevVal}${curN > prvN ? '↑' : '↓'}`;
            }
          }
          return `
            <div class="mon-lab-item">
              <button class="mon-lab-row" data-tog-labrow="${HB.escapeHtml(k)}" type="button">
                <div class="mon-lab-left">
                  <div class="mon-lab-name" style="flex-wrap:wrap;gap:4px 6px">
                    <span style="white-space:nowrap">${HB.escapeHtml(meta?.abbr || k)}</span>
                    ${stBadge}
                  </div>
                  <div class="mon-lab-sub">${HB.escapeHtml(meta?.name || '')}${tgtLbl ? ` · 目标 ${HB.escapeHtml(tgtLbl)}` : ''}${cmpTxt ? `<span style="color:var(--hb-blue);font-weight:600">${HB.escapeHtml(cmpTxt)}</span>` : ''}</div>
                </div>
                <div class="mon-lab-right">
                  <span class="mon-lab-val ${st === 'crit' ? 'is-crit' : st === 'warn' ? 'is-warn' : ''}">${HB.escapeHtml(String(item.latestVal))} <span style="font-size:calc(11px * var(--hb-font-scale,1));font-weight:500;color:var(--hb-muted)">${HB.escapeHtml(meta?.unit || '')}</span></span>
                  <span class="row-chev">${HB.ico('chevron', 14)}</span>
                </div>
              </button>
              ${isOpen ? `
                <div class="mon-lab-detail">
                  ${item.pts.length ? HB.renderSparklineSvg(item.pts, item.statusObj.target, `${meta?.name || k}${meta?.unit ? ' · ' + meta.unit : ''}`) : ''}
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;gap:8px">
                    <button class="primary-btn xs secondary" data-quick-rec-lab="${HB.escapeHtml(k)}" type="button">+ 补录新值</button>
                    <button class="table-switch-btn" data-open-labinfo="${HB.escapeHtml(k)}" type="button">查看临床意义与个体化目标 ›</button>
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        };

        const renderLabResults = () => {
          const box = document.getElementById('monLabResults');
          if (!box) return;
          const q = (HB.state.ptMonLabQ || '').trim();
          if (q) {
            const hits = HB.searchLabs(q);
            const matchedMeasured = hits.map((it) => measuredMap.get(it.key)).filter(Boolean);
            const matchedUnmeasured = hits.filter((it) => !measuredMap.has(it.key));
            box.innerHTML = `
              ${matchedMeasured.length ? `<div class="sec-label">已测指标 (${matchedMeasured.length})</div><div class="mon-lab-list">${matchedMeasured.map((x) => renderLabRowHtml(x, true)).join('')}</div>` : ''}
              ${matchedUnmeasured.length ? `<div class="sec-label">检验库匹配 (${matchedUnmeasured.length})</div><div class="mon-lab-list">${matchedUnmeasured.slice(0, 30).map((it) => renderLabRowHtml({ key: it.key, meta: it }, false)).join('')}</div>` : ''}
              ${!matchedMeasured.length && !matchedUnmeasured.length ? '<div class="empty-state">无匹配检验指标，可点右上角「+ 录入」自定义添加</div>' : ''}
            `;
          } else {
            const catBlocks = cats.map((c) => {
              const catMeasured = (c.items || []).map((it) => measuredMap.get(it.key)).filter(Boolean);
              if (!catMeasured.length) return '';
              const isCatOpen = Boolean(HB.state.ptMonCatOpen?.[c.id]);
              return `
                <div class="accordion-card">
                  <button class="accordion-head" data-mon-cat="${c.id}" type="button">
                    <span>${HB.escapeHtml(c.shortName || c.name)} · ${catMeasured.length} 项</span>
                    <span>${isCatOpen ? '▲' : '▾'}</span>
                  </button>
                  <div class="accordion-body" style="padding:0" ${isCatOpen ? '' : 'hidden'}>
                    <div class="mon-lab-list" style="border:none;border-radius:0;margin:0">${catMeasured.map((x) => renderLabRowHtml(x, true)).join('')}</div>
                  </div>
                </div>
              `;
            }).join('');

            box.innerHTML = `
              ${latestEv.alerts.length ? `
                <div class="ddi-banner" style="margin-bottom:10px">
                  <div style="font-weight:700;color:var(--hb-danger-title);margin-bottom:6px">▲ 危急值 · ${latestEv.alerts.map((a) => HB.escapeHtml(a.msg)).join('；')}</div>
                  <div style="display:flex;flex-wrap:wrap;gap:6px">
                    ${latestEv.alerts.slice(0, 2).map((a) => {
                      const cv = (HB.criticalValues?.items || []).find((x) => x.id === a.cvId);
                      if (!cv) return '';
                      return `<button class="primary-btn xs" data-jump-script="${cv.scriptId}" type="button">${HB.escapeHtml(cv.title)}</button>
                              <button class="primary-btn xs warn" data-cv-timer="${cv.recheckMinutes}" data-cv-lbl="${HB.escapeHtml(cv.recheckLabel)}" type="button">${cv.recheckMinutes}m 复查</button>`;
                    }).join('')}
                  </div>
                </div>
              ` : ''}

              ${abnormalItems.length ? `
                <div class="sec-label">异常与危急 (${abnormalItems.length})</div>
                <div class="mon-lab-list">${abnormalItems.map((x) => renderLabRowHtml(x, true)).join('')}</div>
              ` : (measuredMap.size ? `
                <div class="sec-label">最近指标 (${measuredMap.size})</div>
                <div class="mon-lab-list">${Array.from(measuredMap.values()).slice(0, 8).map((x) => renderLabRowHtml(x, true)).join('')}</div>
              ` : '<div class="empty-state">暂无化验单，点击右上角「+ 录入」</div>')}

              ${catBlocks ? `<div class="sec-label">按检验大类浏览</div>${catBlocks}` : ''}

              ${labs.length ? `
                <button class="table-switch-btn" id="btnTogOlderLabs" type="button" style="width:100%;margin-top:4px">${showOlderLabs ? '收起化验单流水 ▲' : `按化验单时间查看 (${labs.length} 份) ▾`}</button>
                ${showOlderLabs ? labs.map((lab) => {
                  const ks = Object.keys(lab.values || {}).filter((k) => lab.values[k] !== '');
                  return `<div class="card" style="margin-top:8px">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                      <strong style="font-size:calc(13px * var(--hb-font-scale,1))">${HB.escapeHtml(lab.time || lab.date)}</strong>
                      <span class="pill pill-meta">${ks.length} 项</span>
                    </div>
                    <div style="font-size:calc(12.5px * var(--hb-font-scale,1));line-height:1.6;color:var(--hb-text)" class="num-tab">
                      ${ks.map((k) => `${HB.escapeHtml(HB.labMap.get(k)?.abbr || k)} <strong>${HB.escapeHtml(String(lab.values[k]))}</strong>`).join(' · ')}
                    </div>
                  </div>`;
                }).join('') : ''}
              ` : ''}
            `;
          }

          box.querySelectorAll('[data-tog-labrow]').forEach((btn) => {
            btn.onclick = () => {
              const k = btn.dataset.togLabrow;
              HB.state.ptMonLabOpenKey = HB.state.ptMonLabOpenKey === k ? '' : k;
              renderTopTrendCard();
              renderLabResults();
            };
          });
          box.querySelectorAll('[data-mon-cat]').forEach((btn) => {
            btn.onclick = () => {
              HB.state.ptMonCatOpen = HB.state.ptMonCatOpen || {};
              const cid = btn.dataset.monCat;
              HB.state.ptMonCatOpen[cid] = !HB.state.ptMonCatOpen[cid];
              renderLabResults();
            };
          });
          box.querySelectorAll('[data-open-labinfo]').forEach((el) => {
            el.onclick = (e) => {
              if (e.target.closest('[data-quick-rec-lab]')) return;
              HB.openLabInfoModal(el.dataset.openLabinfo, pt);
            };
          });
          box.querySelectorAll('[data-quick-rec-lab]').forEach((b) => {
            b.onclick = (e) => {
              e.stopPropagation();
              openQuickSingleLabModal(b.dataset.quickRecLab, pt);
            };
          });
          box.querySelectorAll('[data-jump-script]').forEach((b) => { b.onclick = () => HB.navigate(`#/topic/${encodeURIComponent('script-' + b.dataset.jumpScript)}`); });
          box.querySelectorAll('[data-cv-timer]').forEach((b) => { b.onclick = () => HB.startCountdownTimer(b.dataset.cvTimer, b.dataset.cvLbl, false, { patient: pt }); });
          const togOld = document.getElementById('btnTogOlderLabs');
          if (togOld) togOld.onclick = () => { HB.state.ptShowOlderLabs = !showOlderLabs; HB.views.renderPatientDetail(pt.id); };
        };

        renderTopTrendCard();
        renderLabResults();
        const monLabInp = document.getElementById('monLabSearch');
        const monLabClr = document.getElementById('monLabSearchClr');
        monLabInp.oninput = (e) => {
          HB.state.ptMonLabQ = e.target.value;
          if (monLabClr) monLabClr.hidden = !e.target.value.trim();
          renderTopTrendCard();
          renderLabResults();
        };
        if (monLabClr) {
          monLabClr.onclick = () => {
            HB.state.ptMonLabQ = '';
            monLabInp.value = '';
            monLabClr.hidden = true;
            renderTopTrendCard();
            renderLabResults();
            monLabInp.focus();
          };
        }
        document.getElementById('btnLabAddMenu').onclick = () => {
          if (showForm) {
            HB.state.ptLabFormOpen = false;
            HB.state.ptLabRetestKeys = null;
          } else {
            HB.state.ptLabFormOpen = true;
            HB.state.ptLabRetestKeys = null;
          }
          HB.views.renderPatientDetail(pt.id);
        };

        if (showForm) {
          const entryHost = document.getElementById('monLabEntryHost');
          if (entryHost) {
            mountLabEntryUI(entryHost, pt, {
              showOcr: true,
              retestKeys,
              initialPkg: retestKeys ? '' : activePkg,
            });
          }
        }
      } else {
        const exams = pt.exams || [];
        const examQ = HB.state.ptMonExamQ || '';
        const showExamForm = Boolean(HB.state.ptExamFormOpen);
        mb.innerHTML = `
          <div class="hb-action-bar">
            <div class="hb-search-box">
              ${HB.ico('search', 15)}
              <input id="monExamSearch" type="search" placeholder="搜索检查项，如 心超 / 胸CT / 支气管镜 / yc" value="${HB.escapeHtml(examQ)}">
              <button class="search-clear-btn" id="monExamSearchClr" type="button" ${examQ ? '' : 'hidden'}>✕</button>
            </div>
            <button class="primary-btn xs" id="btnOpenExamModal" type="button" style="flex-shrink:0;height:36px">${showExamForm ? '收起录入' : '+ 录入'}</button>
          </div>
          ${showExamForm ? `<div class="card" id="monExamEntryHost" style="border-top:3px solid var(--hb-blue)"></div>` : ''}
          <div id="monExamResults"></div>
        `;
        const renderExamList = () => {
          const rawQ = (HB.state.ptMonExamQ || '').trim();
          const q = HB.normalizeMedicalQuery(rawQ);
          const filtered = q ? exams.filter((ex) => HB.normalizeMedicalQuery(`${ex.name || ''} ${ex.category || ''} ${ex.impression || ''} ${ex.findings || ''}`).includes(q)) : exams;
          const resBox = document.getElementById('monExamResults');
          const renderRecCard = (ex) => `
            <div class="card ${ex.status === 'crit' ? 'card-accent-red' : ex.status === 'abnormal' ? 'card-accent-amber' : ''}">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <strong>${HB.escapeHtml(ex.name)}</strong>
                <span class="pill ${ex.status === 'crit' ? 'pill-danger' : ex.status === 'abnormal' ? 'pill-todo' : 'pill-done'} num-tab">${HB.escapeHtml(ex.time)}</span>
              </div>
              ${Array.isArray(ex.metrics) && ex.metrics.length ? `<div class="chip-row" style="margin:5px 0 0">${ex.metrics.map((m) => `<span class="pill pill-id num-tab">${HB.escapeHtml(m.label)} ${HB.escapeHtml(String(m.value))}${HB.escapeHtml(m.unit || '')}</span>`).join('')}</div>` : ''}
              <div style="font-size:calc(13.5px * var(--hb-font-scale,1));font-weight:700;margin-top:4px">${HB.escapeHtml(ex.impression || '')}</div>
              ${ex.findings ? `<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);white-space:pre-line;margin-top:3px">${HB.escapeHtml(ex.findings)}</div>` : ''}
              ${ex.mediaId ? `<div class="exam-thumb-row"><button class="table-switch-btn" data-open-media="${ex.mediaId}" data-media-title="${HB.escapeHtml(ex.name)}" type="button">查看原图</button></div>` : ''}
            </div>
          `;
          if (rawQ) {
            const libHits = HB.searchExams(rawQ);
            resBox.innerHTML = `
              ${filtered.length ? `<div class="sec-label">已录检查 (${filtered.length})</div>${filtered.map(renderRecCard).join('')}` : ''}
              ${libHits.length ? `<div class="sec-label">检查库匹配 (${libHits.length})</div><div class="mon-lab-list">${libHits.slice(0, 24).map(({ cat, item }) => `
                <div class="mon-lab-item">
                  <div class="mon-lab-row">
                    <div class="mon-lab-left">
                      <div class="mon-lab-name">${HB.escapeHtml(item.name)}${item.abbr ? ` <span style="font-weight:500;color:var(--hb-blue);font-size:calc(12px * var(--hb-font-scale,1))">${HB.escapeHtml(item.abbr)}</span>` : ''}</div>
                      <div class="mon-lab-sub">${HB.escapeHtml(cat.shortName || cat.name)}</div>
                    </div>
                    <div class="mon-lab-right">
                      <button class="primary-btn xs secondary" data-quick-rec-exam="${HB.escapeHtml(item.id)}" type="button" style="padding:4px 8px;font-size:calc(11.5px * var(--hb-font-scale,1))">+ 录入</button>
                    </div>
                  </div>
                </div>
              `).join('')}</div>` : ''}
              ${!filtered.length && !libHits.length ? '<div class="empty-state">无匹配检查记录，可点右上角「+ 录入」自定义添加</div>' : ''}
            `;
          } else {
            resBox.innerHTML = filtered.map(renderRecCard).join('') || '<div class="empty-state">暂无检查记录，点击右上角「+ 录入」</div>';
          }
          resBox.querySelectorAll('[data-open-media]').forEach((b) => {
            b.onclick = async () => {
              const url = await HB.patientsRepo.getMedia(b.dataset.openMedia);
              if (url) HB.lightbox.openImage(url, b.dataset.mediaTitle);
              else HB.showToast('未找到原图');
            };
          });
          resBox.querySelectorAll('[data-quick-rec-exam]').forEach((b) => {
            b.onclick = () => {
              const exId = b.dataset.quickRecExam;
              let exName = '';
              for (const c of HB.examTemplates?.categories || []) {
                const hit = (c.items || []).find((i) => i.id === exId);
                if (hit) { exName = hit.name; break; }
              }
              HB.state.ptExamItem = exId;
              HB.state.ptExamFocusName = exName;
              HB.state.ptExamFormOpen = true;
              HB.views.renderPatientDetail(pt.id);
            };
          });
        };
        renderExamList();
        const monExInp = document.getElementById('monExamSearch');
        const monExClr = document.getElementById('monExamSearchClr');
        monExInp.oninput = (e) => {
          HB.state.ptMonExamQ = e.target.value;
          if (monExClr) monExClr.hidden = !e.target.value.trim();
          renderExamList();
        };
        if (monExClr) {
          monExClr.onclick = () => {
            HB.state.ptMonExamQ = '';
            monExInp.value = '';
            monExClr.hidden = true;
            renderExamList();
            monExInp.focus();
          };
        }
        document.getElementById('btnOpenExamModal').onclick = () => {
          HB.state.ptExamFormOpen = !showExamForm;
          HB.state.ptExamFocusName = '';
          HB.views.renderPatientDetail(pt.id);
        };
        if (showExamForm) {
          const exHost = document.getElementById('monExamEntryHost');
          if (exHost) {
            const initSearch = HB.state.ptExamFocusName || '';
            HB.state.ptExamFocusName = '';
            mountExamEntryUI(exHost, pt, {
              initialSearch: initSearch,
              onSaved: () => {
                HB.state.ptExamFormOpen = false;
                HB.views.renderPatientDetail(pt.id);
              },
            });
          }
        }
      }
      return;
    }

    /* -------------------- 子页 3：一屏医嘱本（支持成组医嘱） -------------------- */
    if (subTab === 'orders') {
      const orders = pt.orders || [];
      const ddis = HB.detectOrderDDI(orders);
      const of = HB.state.ptOrderFilter || 'all';
      const filtered = orders.filter((o) => of === 'all' || (of === 'long' ? o.kind === 'long' : o.kind !== 'long'));

      // 聚合同一 groupId 的成组医嘱，保持原始出现顺序
      const groupBuckets = new Map();
      const blocks = [];
      for (const o of filtered) {
        if (o.groupId) {
          if (!groupBuckets.has(o.groupId)) {
            const items = [];
            groupBuckets.set(o.groupId, items);
            blocks.push({ isGroup: true, groupId: o.groupId, items });
          }
          groupBuckets.get(o.groupId).push(o);
        } else {
          blocks.push({ isGroup: false, item: o });
        }
      }

      const renderOrderPills = (o) => (o.dose || o.route || o.freq) ? `
        <div class="chip-row" style="margin:4px 0 0">
          ${o.dose ? `<span class="pill pill-id">${HB.escapeHtml(o.dose)}${HB.escapeHtml(o.unit || '')}</span>` : ''}
          ${o.route ? `<span class="pill pill-meta">${HB.escapeHtml(o.route)}</span>` : ''}
          ${o.freq ? `<span class="pill pill-meta">${HB.escapeHtml(o.freq)}</span>` : ''}
          ${o.solvent ? `<span class="pill pill-meta">${HB.escapeHtml(o.solvent)}</span>` : ''}
        </div>
      ` : '';

      const renderSingleOrderCard = (o) => {
        const isLong = o.kind === 'long';
        return `<div class="order-card ${o.kind} ${o.stoppedAt || o.done ? 'stopped' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-muted)">${isLong ? '长嘱' : o.kind === 'rescue' ? '▲ 抢救' : '◆ 临嘱'} · ${HB.escapeHtml(o.startAt)}</span>
            <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">
              <button class="table-switch-btn" data-reuse-ord="${o.id}" type="button">复用</button>
              ${isLong && !o.stoppedAt ? `<button class="table-switch-btn" data-stop-ord="${o.id}" type="button">停嘱</button>` : ''}
              ${!isLong ? `<button class="table-switch-btn" data-done-ord="${o.id}" type="button">${o.done ? '✓ 已执行' : '执行'}</button>` : ''}
              <button class="table-switch-btn" data-del-ord="${o.id}" type="button" style="color:var(--hb-danger-title)">删除</button>
            </div>
          </div>
          <div style="font-weight:700;font-size:calc(14.5px * var(--hb-font-scale,1));margin-top:5px">${HB.escapeHtml(o.content)}</div>
          ${renderOrderPills(o)}
          ${o.reason ? `<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-top:4px">${HB.escapeHtml(o.reason)}</div>` : ''}
          ${o.stoppedAt ? `<div style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-danger-title);margin-top:3px">已于 ${HB.escapeHtml(o.stoppedAt)} 停止</div>` : ''}
        </div>`;
      };

      const renderBlockHtml = (blk) => {
        if (!blk.isGroup || blk.items.length < 2) {
          return renderSingleOrderCard(blk.isGroup ? blk.items[0] : blk.item);
        }
        const items = blk.items;
        const head = items[0];
        const isLongGrp = items.every((x) => x.kind === 'long');
        const hasActiveLong = items.some((x) => x.kind === 'long' && !x.stoppedAt);
        const hasUndoneStat = items.some((x) => x.kind !== 'long' && !x.done);
        const allStoppedOrDone = items.every((x) => (x.kind === 'long' ? Boolean(x.stoppedAt) : Boolean(x.done)));
        const kindLbl = isLongGrp ? '长嘱' : head.kind === 'rescue' ? '▲ 抢救' : '◆ 临嘱';
        const grpLabel = head.groupLabel || head.reason || '';

        return `
          <div class="order-group-card ${head.kind} ${allStoppedOrDone ? 'stopped' : ''}">
            <div class="order-group-head">
              <span style="font-size:calc(12px * var(--hb-font-scale,1));font-weight:700;color:var(--hb-muted)">成组 ${kindLbl} · ${items.length} 项 · ${HB.escapeHtml(head.startAt)}</span>
              <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">
                <button class="table-switch-btn" data-reuse-grp="${HB.escapeHtml(blk.groupId)}" type="button">整组复用</button>
                ${hasActiveLong ? `<button class="table-switch-btn" data-stop-grp="${HB.escapeHtml(blk.groupId)}" type="button">整组停嘱</button>` : ''}
                ${hasUndoneStat ? `<button class="table-switch-btn" data-done-grp="${HB.escapeHtml(blk.groupId)}" type="button">整组执行</button>` : ''}
              </div>
            </div>
            ${grpLabel ? `<div class="order-group-label">${HB.escapeHtml(grpLabel)}</div>` : ''}
            <div class="order-group-items">
              ${items.map((o) => {
                const isLong = o.kind === 'long';
                return `
                  <div class="order-group-row ${o.stoppedAt || o.done ? 'is-muted' : ''}">
                    <div style="flex:1;min-width:0">
                      <div style="font-weight:700;font-size:calc(14px * var(--hb-font-scale,1));color:var(--hb-ink-strong)">${HB.escapeHtml(o.content)}</div>
                      ${renderOrderPills(o)}
                      ${o.stoppedAt ? `<div style="font-size:calc(11px * var(--hb-font-scale,1));color:var(--hb-danger-title);margin-top:2px">已于 ${HB.escapeHtml(o.stoppedAt)} 停止</div>` : ''}
                    </div>
                    <div style="display:flex;gap:4px;flex-shrink:0;align-items:center">
                      ${isLong && !o.stoppedAt ? `<button class="table-switch-btn" data-stop-ord="${o.id}" type="button" style="font-size:calc(11px * var(--hb-font-scale,1));padding:3px 7px">停</button>` : ''}
                      ${!isLong ? `<button class="table-switch-btn" data-done-ord="${o.id}" type="button" style="font-size:calc(11px * var(--hb-font-scale,1));padding:3px 7px">${o.done ? '✓' : '执行'}</button>` : ''}
                      <button class="table-switch-btn" data-del-ord="${o.id}" type="button" style="font-size:calc(11px * var(--hb-font-scale,1));padding:3px 7px;color:var(--hb-danger-title)">删</button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      };

      body.innerHTML = `
        ${ddis.length ? `
          <div class="ddi-banner">
            <div style="font-weight:700;color:var(--hb-danger-title);margin-bottom:4px">▲ 药物冲突预警 · ${ddis.length} 组</div>
            ${ddis.map((d) => `<div style="margin-top:4px"><strong>${HB.escapeHtml(d.title)}</strong>：${HB.escapeHtml(d.risk)} · ${HB.escapeHtml(d.action)}</div>`).join('')}
          </div>
        ` : ''}

        <div class="subtab-row">
          <div class="subtab-bar">
            <button class="subtab-btn ${of === 'all' ? 'active' : ''}" data-of="all" type="button">全部 ${orders.length}</button>
            <button class="subtab-btn ${of === 'long' ? 'active' : ''}" data-of="long" type="button">长嘱</button>
            <button class="subtab-btn ${of === 'stat' ? 'active' : ''}" data-of="stat" type="button">临嘱</button>
          </div>
          <button class="primary-btn xs" id="btnOpenPtOrderModal" type="button" style="flex-shrink:0">+ 下达医嘱</button>
        </div>

        ${blocks.map(renderBlockHtml).join('') || '<div class="empty-state">暂无医嘱，点击右上角「+ 下达医嘱」</div>'}
      `;

      document.getElementById('btnOpenPtOrderModal').onclick = () => openPtOrderModal();
      body.querySelectorAll('[data-of]').forEach((b) => { b.onclick = () => { HB.state.ptOrderFilter = b.dataset.of; HB.views.renderPatientDetail(pt.id); }; });
      body.querySelectorAll('[data-reuse-ord]').forEach((b) => {
        b.onclick = () => {
          const orig = orders.find((o) => o.id === b.dataset.reuseOrd);
          if (orig) openPtOrderModal(orig);
        };
      });
      body.querySelectorAll('[data-reuse-grp]').forEach((b) => {
        b.onclick = () => {
          const grp = orders.filter((o) => o.groupId === b.dataset.reuseGrp);
          if (grp.length) openPtOrderModal(grp);
        };
      });
      body.querySelectorAll('[data-stop-ord]').forEach((b) => {
        b.onclick = async () => {
          const next = orders.map((o) => (o.id === b.dataset.stopOrd ? { ...o, stoppedAt: HB.nowDateTime() } : o));
          await HB.patientsRepo.upsert({ ...pt, orders: next });
          HB.views.renderPatientDetail(pt.id);
        };
      });
      body.querySelectorAll('[data-stop-grp]').forEach((b) => {
        b.onclick = async () => {
          const nowT = HB.nowDateTime();
          const next = orders.map((o) => (o.groupId === b.dataset.stopGrp && o.kind === 'long' && !o.stoppedAt ? { ...o, stoppedAt: nowT } : o));
          await HB.patientsRepo.upsert({ ...pt, orders: next });
          HB.haptic('success');
          HB.views.renderPatientDetail(pt.id);
        };
      });
      body.querySelectorAll('[data-done-ord]').forEach((b) => {
        b.onclick = async () => {
          const next = orders.map((o) => (o.id === b.dataset.doneOrd ? { ...o, done: !o.done } : o));
          await HB.patientsRepo.upsert({ ...pt, orders: next });
          HB.views.renderPatientDetail(pt.id);
        };
      });
      body.querySelectorAll('[data-done-grp]').forEach((b) => {
        b.onclick = async () => {
          const next = orders.map((o) => (o.groupId === b.dataset.doneGrp && o.kind !== 'long' ? { ...o, done: true } : o));
          await HB.patientsRepo.upsert({ ...pt, orders: next });
          HB.haptic('success');
          HB.views.renderPatientDetail(pt.id);
        };
      });
      body.querySelectorAll('[data-del-ord]').forEach((b) => {
        let armed = false;
        let tmr = null;
        const origTxt = b.textContent;
        b.onclick = async () => {
          if (!armed) {
            armed = true;
            b.textContent = '确认?';
            tmr = setTimeout(() => { armed = false; if (document.body.contains(b)) b.textContent = origTxt; }, 3000);
            return;
          }
          if (tmr) clearTimeout(tmr);
          const next = orders.filter((o) => o.id !== b.dataset.delOrd);
          await HB.patientsRepo.upsert({ ...pt, orders: next });
          HB.haptic('light');
          HB.showToast('已删除该条医嘱');
          HB.views.renderPatientDetail(pt.id);
        };
      });
      return;
    }

    /* -------------------- 子页 4：所见即所得交班预览与联动待办 -------------------- */
    const allModules = HB.clinicalVocab?.todoModules || [];
    const showAllTpl = Boolean(HB.state.showAllTodoModules);
    const deptKey = pt.deptId || (HB.specialtiesDoc?.specialties || []).find((s) => s.name === pt.dept)?.id || '';
    const visibleModules = showAllTpl
      ? allModules
      : allModules.filter((m) => m.specialty === 'general' || (deptKey && m.specialty === deptKey));
    const handoffFmt = HB.state.ptHandoffFmt || 'sbar';

    body.innerHTML = `
      <div class="card">
        <div class="subtab-row" style="margin-bottom:8px">
          <div class="subtab-bar">
            <button class="subtab-btn ${handoffFmt === 'sbar' ? 'active' : ''}" data-hf="sbar" type="button">SBAR 交班</button>
            <button class="subtab-btn ${handoffFmt === 'rounds' ? 'active' : ''}" data-hf="rounds" type="button">查房汇报</button>
            <button class="subtab-btn ${handoffFmt === 'consult' ? 'active' : ''}" data-hf="consult" type="button">会诊摘要</button>
            <button class="subtab-btn ${handoffFmt === 'discharge' ? 'active' : ''}" data-hf="discharge" type="button">出院方案</button>
          </div>
          <button class="primary-btn xs" id="btnCopyHandoff" type="button" style="flex-shrink:0;white-space:nowrap">一键复制</button>
        </div>
        <pre class="handoff-preview" id="handoffPreviewBox">${HB.escapeHtml(HB.buildPatientSummary(pt, handoffFmt))}</pre>
        <div style="display:flex;justify-content:flex-end;margin-top:8px">
          <button class="primary-btn xs secondary" id="btnOpenDischargeFromRecord" type="button">${pt.archived ? '查看 / 编辑出院方案' : '生成出院方案与归档'}</button>
        </div>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <span style="font-weight:700">交班叮嘱</span>
          <button class="primary-btn xs" id="btnSaveHandoffNote" type="button" style="white-space:nowrap">保存叮嘱</button>
        </div>
        <textarea class="form-textarea" id="epHandoffNote" style="min-height:62px" placeholder="写明夜班观察重点、化验复查阈值或明日调整计划（自动写入上方交班摘要）">${HB.escapeHtml(pt.handoffNote || '')}</textarea>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <span style="font-weight:700">查房与交班待办</span>
          <button class="table-switch-btn" id="btnToggleAllMod" type="button" style="white-space:nowrap">${showAllTpl ? '仅看本科' : '全部科室模板'}</button>
        </div>
        <div class="chip-scroll">
          ${visibleModules.map((mod, i) => `<button class="chip" data-etpl="${i}" type="button">+ ${HB.escapeHtml(mod.label)}</button>`).join('')}
        </div>
        <div style="display:flex;gap:6px;margin-bottom:8px">
          <input class="form-input" id="inpNewTodo" placeholder="添加待办事项（未勾选自动列入交班）" style="min-width:0;flex:1">
          <button class="primary-btn xs" id="btnAddTodo" type="button" style="flex-shrink:0;white-space:nowrap">添加</button>
        </div>
        ${(pt.todos || []).map((t) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:0.5px solid var(--hb-sep)">
            <span style="cursor:pointer;font-size:calc(13.5px * var(--hb-font-scale,1));flex:1;min-width:0;${t.done ? 'text-decoration:line-through;color:var(--hb-muted)' : ''}" data-tog-todo="${t.id}">${t.done ? '☑' : '☐'} ${HB.escapeHtml(t.text)}</span>
            <button class="table-switch-btn" data-del-todo="${t.id}" type="button" style="flex-shrink:0;white-space:nowrap">删除</button>
          </div>
        `).join('') || '<div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted)">暂无待办</div>'}
      </div>
    `;

    const refreshPreview = (overrideNote) => {
      const curFmt = HB.state.ptHandoffFmt || 'sbar';
      const box = document.getElementById('handoffPreviewBox');
      if (!box) return;
      const tmpPt = overrideNote !== undefined ? { ...pt, handoffNote: overrideNote } : pt;
      box.textContent = HB.buildPatientSummary(tmpPt, curFmt);
    };
    body.querySelectorAll('[data-hf]').forEach((b) => {
      b.onclick = () => {
        HB.state.ptHandoffFmt = b.dataset.hf;
        body.querySelectorAll('[data-hf]').forEach((x) => x.classList.toggle('active', x === b));
        refreshPreview(document.getElementById('epHandoffNote')?.value);
      };
    });
    document.getElementById('btnCopyHandoff').onclick = () => {
      const fmt = HB.state.ptHandoffFmt || 'sbar';
      const note = document.getElementById('epHandoffNote')?.value ?? pt.handoffNote;
      const lbl = fmt === 'sbar' ? 'SBAR 交班' : fmt === 'rounds' ? '查房汇报' : fmt === 'consult' ? '会诊摘要' : '出院方案';
      HB.copyText(HB.buildPatientSummary({ ...pt, handoffNote: note }, fmt), `已复制${lbl}`);
    };
    document.getElementById('btnOpenDischargeFromRecord').onclick = openDischargeModal;
    document.getElementById('epHandoffNote').oninput = (e) => refreshPreview(e.target.value);
    document.getElementById('btnSaveHandoffNote').onclick = async () => {
      await HB.patientsRepo.upsert({
        ...pt,
        handoffNote: document.getElementById('epHandoffNote').value.trim(),
      });
      HB.haptic('success'); HB.showToast('交班叮嘱已保存并同步'); HB.views.renderPatientDetail(pt.id);
    };
    document.getElementById('btnToggleAllMod').onclick = () => {
      HB.state.showAllTodoModules = !showAllTpl;
      HB.views.renderPatientDetail(pt.id);
    };
    body.querySelectorAll('[data-etpl]').forEach((b) => {
      b.onclick = async () => {
        const tpl = visibleModules[Number(b.dataset.etpl)];
        if (!tpl) return;
        const added = tpl.items.map((txt, idx) => ({ id: 'td-' + Date.now() + '-' + idx, text: `${tpl.label} · ${txt}`, done: false }));
        await HB.patientsRepo.upsert({ ...pt, todos: [...added, ...(pt.todos || [])] });
        HB.haptic('success'); HB.showToast(`已添加 ${tpl.label}`); HB.views.renderPatientDetail(pt.id);
      };
    });
    const addTodoFn = async () => {
      const txt = document.getElementById('inpNewTodo').value.trim();
      if (!txt) { HB.showToast('请输入待办内容'); return; }
      await HB.patientsRepo.upsert({ ...pt, todos: [{ id: 'td-' + Date.now(), text: txt, done: false }, ...(pt.todos || [])] });
      HB.views.renderPatientDetail(pt.id);
    };
    document.getElementById('btnAddTodo').onclick = addTodoFn;
    document.getElementById('inpNewTodo').onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); addTodoFn(); } };
    body.querySelectorAll('[data-tog-todo]').forEach((el) => {
      el.onclick = async () => {
        const next = (pt.todos || []).map((t) => (t.id === el.dataset.togTodo ? { ...t, done: !t.done } : t));
        await HB.patientsRepo.upsert({ ...pt, todos: next }); HB.views.renderPatientDetail(pt.id);
      };
    });
    body.querySelectorAll('[data-del-todo]').forEach((b) => {
      b.onclick = async () => {
        const next = (pt.todos || []).filter((t) => t.id !== b.dataset.delTodo);
        await HB.patientsRepo.upsert({ ...pt, todos: next }); HB.views.renderPatientDetail(pt.id);
      };
    });
  };

  /* ==========================================================================
     Tab 5：工具
     ========================================================================== */
  HB.views.renderTools = function renderTools() {
    HB.setTopNav({ title: '工具', showBack: false });
    const packVer = HB.hotPack?.version || HB.appMeta?.contentPackVersion || '2.0';
    const bmList = HB.state.bookmarks || [];
    const activePt = HB.getActivePatient();
    const activePts = (HB.patientsRepo.list() || []).filter((p) => !p.archived);
    const latestEgfr = activePt?.labs?.[0]?.values?.egfr ? parseFloat(activePt.labs[0].values.egfr) : null;
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <button class="ios-search-btn" id="tlSearch" type="button">
        ${HB.ico('search', 17)}
        <span>全局搜索</span>
      </button>

      ${activePt ? `
      <div class="pt-link-bar">
        <div class="pt-link-main" id="btnToolsGoPt" style="cursor:pointer">
          <span class="row-icon tone-teal" style="width:28px;height:28px;border-radius:8px">${HB.ico('user', 14)}</span>
          <div style="min-width:0;flex:1">
            <div class="pt-link-title">联动 · ${HB.escapeHtml(activePt.bed)} ${HB.escapeHtml(activePt.name)}</div>
            <div class="pt-link-sub">${HB.escapeHtml([HB.formatPatientMainDiag(activePt) || '计算/计时/检验已联动', Number.isFinite(latestEgfr) ? `eGFR ${latestEgfr}` : '', activePt.weight ? `${activePt.weight}kg` : ''].filter(Boolean).join(' · '))}</div>
          </div>
        </div>
        <div class="pt-link-actions">
          <button class="table-switch-btn" id="btnToolsSwitchPt" type="button">切换</button>
        </div>
      </div>` : `
      <div class="pt-link-bar is-unlinked">
        <div class="pt-link-main">
          <span class="row-icon tone-stone" style="width:26px;height:26px;border-radius:8px">${HB.ico('user', 13)}</span>
          <span class="pt-link-sub">未联动患者（计算/计时/检验通用参考）</span>
        </div>
        <button class="table-switch-btn" id="btnToolsSwitchPt" type="button">${activePts.length ? '选择患者' : '去新收'}</button>
      </div>`}

      <div class="grid-2">
        <div class="tile-card" data-nav="#/calc/egfr">
          <div class="tile-card-top"><span class="row-icon">${HB.ico('calc', 17)}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></div>
          <div><div class="tile-card-title">计算与评分</div><div class="tile-card-sub">14 项临床工具</div></div>
        </div>
        <div class="tile-card" data-nav="#/timer">
          <div class="tile-card-top"><span class="row-icon tone-red">${HB.ico('clock', 17)}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></div>
          <div><div class="tile-card-title">床旁计时</div><div class="tile-card-sub">${(HB.state.activeTimers || []).length} 运行中</div></div>
        </div>
        <div class="tile-card" data-nav="#/lab-dict">
          <div class="tile-card-top"><span class="row-icon tone-teal">${HB.ico('flask', 17)}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></div>
          <div><div class="tile-card-title">检验百科</div><div class="tile-card-sub">${HB.labMap.size} 项指标</div></div>
        </div>
        <div class="tile-card" data-nav="#/library">
          <div class="tile-card-top"><span class="row-icon tone-amber">${HB.ico('book', 17)}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></div>
          <div><div class="tile-card-title">文献指南</div><div class="tile-card-sub">${(HB.evidenceSources?.sources || []).length} 部权威来源</div></div>
        </div>
        <div class="tile-card" data-nav="#/phones">
          <div class="tile-card-top"><span class="row-icon tone-teal">${HB.ico('phone', 17)}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></div>
          <div><div class="tile-card-title">院内电话</div><div class="tile-card-sub">点按拨号</div></div>
        </div>
        <div class="tile-card" data-nav="#/glossary">
          <div class="tile-card-top"><span class="row-icon">${HB.ico('list', 17)}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></div>
          <div><div class="tile-card-title">医学缩略词</div><div class="tile-card-sub">${(HB.glossary?.terms || []).length} 条词典</div></div>
        </div>
        <div class="tile-card" data-nav="#/flashcards">
          <div class="tile-card-top"><span class="row-icon tone-amber">${HB.ico('cards', 17)}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></div>
          <div><div class="tile-card-title">记忆闪卡</div><div class="tile-card-sub">红线速记</div></div>
        </div>
        <div class="tile-card" id="btnBookmarksTile">
          <div class="tile-card-top"><span class="row-icon">${HB.ico('bookmark', 17)}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></div>
          <div><div class="tile-card-title">我的收藏</div><div class="tile-card-sub">${bmList.length} 篇</div></div>
        </div>
      </div>

      <div class="sec-label">外观与数据</div>
      <div class="ios-group">
        <div class="setting-row">
          <span style="font-weight:600;font-size:calc(14px * var(--hb-font-scale,1))">主题模式</span>
          <div class="chip-row" style="margin:0">
            ${['auto', 'light', 'dark'].map((t) => `<button class="chip ${HB.state.theme === t ? 'active' : ''}" data-set-theme="${t}" type="button">${t === 'auto' ? '自动' : t === 'light' ? '浅色' : '深色'}</button>`).join('')}
          </div>
        </div>
        <div class="setting-row">
          <span style="font-weight:600;font-size:calc(14px * var(--hb-font-scale,1))">正文字号</span>
          <div class="chip-row" style="margin:0">
            ${[{ k: 'sm', l: '小' }, { k: 'md', l: '标准' }, { k: 'lg', l: '大' }, { k: 'xl', l: '特大' }].map((f) => `<button class="chip ${(HB.state.fontSize || 'md') === f.k ? 'active' : ''}" data-set-font="${f.k}" type="button">${f.l}</button>`).join('')}
          </div>
        </div>
        <div class="ios-row" id="btnToolsRotPlan">
          <span class="row-icon tone-teal">${HB.ico('calendar', 16)}</span>
          <div class="row-body"><div class="row-title">轮转计划</div></div>
          <span class="row-right"><span>${(() => {
            const st = HB.getRotationPlanStatus ? HB.getRotationPlanStatus() : { items: [], active: null };
            if (st.active) return (HB.specialtiesDoc?.specialties || []).find((s) => s.id === st.active.specialtyId)?.shortName || '进行中';
            return st.items.length ? `${st.items.length} 段` : '未设置';
          })()}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></span>
        </div>
        <input type="file" id="packFileInp" accept=".json,application/json" hidden>
        <input type="file" id="backupFileInp" accept=".json,application/json" hidden>
        <div class="ios-row" id="btnImportPack">
          <span class="row-icon">${HB.ico('layers', 16)}</span>
          <div class="row-body"><div class="row-title">更新内容包</div></div>
          <span class="row-right"><span>${HB.escapeHtml(packVer)}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></span>
        </div>
        ${HB.hotPack ? `
        <div class="ios-row" id="btnResetPack">
          <span class="row-icon tone-stone">${HB.ico('sliders', 16)}</span>
          <div class="row-body"><div class="row-title">还原初始内容</div></div>
          <span class="row-chev">${HB.ico('chevron', 16)}</span>
        </div>` : ''}
        <div class="ios-row" id="btnExportBackup">
          <span class="row-icon tone-teal">${HB.ico('backup', 16)}</span>
          <div class="row-body"><div class="row-title">导出个人备份</div></div>
          <span class="row-chev">${HB.ico('chevron', 16)}</span>
        </div>
        <div class="ios-row" id="btnImportBackup">
          <span class="row-icon tone-stone">${HB.ico('file', 16)}</span>
          <div class="row-body"><div class="row-title">恢复个人备份</div></div>
          <span class="row-chev">${HB.ico('chevron', 16)}</span>
        </div>
      </div>
    `;

    document.getElementById('tlSearch').onclick = () => HB.navigate('#/search');
    const tlGoPt = document.getElementById('btnToolsGoPt');
    if (tlGoPt && activePt) tlGoPt.onclick = () => HB.navigate(`#/patient/${activePt.id}`);
    const tlSwPt = document.getElementById('btnToolsSwitchPt');
    if (tlSwPt) {
      tlSwPt.onclick = (e) => {
        e.stopPropagation();
        HB.openPatientPickerModal({
          title: '切换工具联动患者',
          allowUnlink: true,
          onSelect: () => HB.views.renderTools(),
        });
      };
    }
    main.querySelectorAll('[data-nav]').forEach((el) => { el.onclick = () => HB.navigate(el.dataset.nav); });
    document.getElementById('btnBookmarksTile').onclick = () => {
      if (!bmList.length) { HB.showToast('暂无收藏词条'); return; }
      HB.modal.open('我的收藏', `
        <div class="ios-group">
          ${bmList.map((b) => `
            <div class="ios-row" data-bm-jump="${HB.escapeHtml(b.topicId)}">
              <div class="row-body">
                <div class="row-title">${HB.escapeHtml(b.title)}</div>
                <div class="row-sub">${HB.escapeHtml(b.kindLabel || '')}</div>
              </div>
              <span class="row-chev">${HB.ico('chevron', 16)}</span>
            </div>
          `).join('')}
        </div>
      `, (bd) => {
        bd.querySelectorAll('[data-bm-jump]').forEach((el) => {
          el.onclick = () => { HB.modal.close(); HB.navigate(`#/topic/${encodeURIComponent(el.dataset.bmJump)}`); };
        });
      });
    };

    main.querySelectorAll('[data-set-theme]').forEach((b) => {
      b.onclick = () => { HB.state.theme = b.dataset.setTheme; HB.saveState(); HB.applyAppearance(); HB.views.renderTools(); };
    });
    main.querySelectorAll('[data-set-font]').forEach((b) => {
      b.onclick = () => { HB.state.fontSize = b.dataset.setFont; HB.saveState(); HB.applyAppearance(); HB.views.renderTools(); };
    });
    const toolsRotBtn = document.getElementById('btnToolsRotPlan');
    if (toolsRotBtn && typeof HB.openRotationPlanModal === 'function') {
      toolsRotBtn.onclick = () => HB.openRotationPlanModal();
    }

    document.getElementById('btnImportPack').onclick = () => document.getElementById('packFileInp').click();
    document.getElementById('packFileInp').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        const pack = JSON.parse(await f.text());
        if (!pack || !pack.specialties || !pack.labCatalog) throw new Error('文件格式无效');
        await HB.idb.savePack(pack);
        HB.hotPack = pack; HB.hotPackLoaded = true; HB.resetMemoryCaches(); await HB.ensureCoreData();
        HB.haptic('success'); HB.showToast(`已更新至 ${pack.version || '新版'}`); HB.views.renderTools();
      } catch (err) { HB.showToast(`导入失败：${err.message}`); }
    };
    const rst = document.getElementById('btnResetPack');
    if (rst) rst.onclick = async () => {
      await HB.idb.clearPack(); HB.hotPack = null; HB.resetMemoryCaches(); await HB.ensureCoreData();
      HB.showToast('已还原'); HB.views.renderTools();
    };
    document.getElementById('btnExportBackup').onclick = async () => {
      const patients = await HB.patientsRepo.ensureLoaded();
      const mediaList = {};
      for (const p of patients) {
        for (const ex of p.exams || []) {
          if (ex.mediaId) { const u = await HB.patientsRepo.getMedia(ex.mediaId); if (u) mediaList[ex.mediaId] = u; }
        }
      }
      const payload = { exportedAt: HB.nowDateTime(), state: HB.state, patients, mediaList };
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `临床工作台备份_${HB.todayDate()}.json`; a.click();
      HB.showToast('已导出备份');
    };
    document.getElementById('btnImportBackup').onclick = () => document.getElementById('backupFileInp').click();
    document.getElementById('backupFileInp').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (data.state) { HB.state = { ...HB.state, ...data.state }; HB.saveState(); HB.applyAppearance(); }
        if (Array.isArray(data.patients)) {
          await HB.idb.clear('patients'); HB.patientsCache = []; HB.patientsLoaded = true;
          for (const p of data.patients) await HB.patientsRepo.upsert(p);
        }
        if (data.mediaList) {
          for (const [mid, url] of Object.entries(data.mediaList)) await HB.patientsRepo.saveMedia(mid, url);
        }
        HB.haptic('success'); HB.showToast('备份已恢复'); HB.views.renderTools();
      } catch (err) { HB.showToast(`恢复失败：${err.message}`); }
    };
  };

  /* ---------------- 14 合 1 计算器与评分 (#/calc/:id & 原地弹窗复用) ---------------- */
  HB.mountCalcPanel = function mountCalcPanel(id, container, opts = {}) {
    if (!container) return;
    const formulas = HB.calcsDoc?.formulas || [];
    const scores = HB.calcsDoc?.scores || [];
    const allItems = [...formulas, ...scores];
    const calcObj = allItems.find((x) => x.id === id) || allItems[0];
    const cid = calcObj?.id || id;

    const activePt = HB.getActivePatient();
    const ci = HB.state.calcInputs;
    const res = HB.computeCalc(cid, ci);

    function numInp(key, label) {
      return `<div class="inp-row"><span class="inp-lbl">${label}</span><input class="inp-box" data-ci="${key}" type="number" step="any" value="${HB.escapeHtml(ci[key] ?? '')}"></div>`;
    }
    function chkInp(key, label) {
      return `<label class="inp-row" style="cursor:pointer"><span class="inp-lbl">${label}</span><input type="checkbox" data-cchk="${key}" ${ci[key] ? 'checked' : ''} style="width:20px;height:20px"></label>`;
    }

    let inputsHtml = '';
    if (cid === 'corrNa') inputsHtml = numInp('naMeasured', '实测血钠 · mmol/L') + numInp('naGlu', '同期血糖 · mmol/L');
    else if (cid === 'osm') inputsHtml = numInp('osmNa', '血钠 Na⁺') + numInp('osmK', '血钾 K⁺') + numInp('osmGlu', '血糖 · mmol/L');
    else if (cid === 'corrCa') inputsHtml = numInp('caMeasured', '实测总钙 · mmol/L') + numInp('caAlb', '白蛋白 · g/L');
    else if (cid === 'ag') inputsHtml = numInp('agNa', 'Na⁺') + numInp('agCl', 'Cl⁻') + numInp('agHco3', 'HCO₃⁻') + numInp('agAlb', '白蛋白 · g/L');
    else if (cid === 'egfr') inputsHtml = numInp('egfrScr', '血肌酐 · μmol/L') + numInp('egfrAge', '年龄') + numInp('egfrWt', '体重 · kg')
      + `<div class="inp-row"><span class="inp-lbl">性别</span><select class="form-select" style="width:120px" data-ci="egfrSex"><option value="male" ${ci.egfrSex === 'male' ? 'selected' : ''}>男</option><option value="female" ${ci.egfrSex === 'female' ? 'selected' : ''}>女</option></select></div>`;
    else if (cid === 'tdd') inputsHtml = numInp('tddWeight', '体重 · kg') + `<div class="inp-row"><span class="inp-lbl">敏感度</span><select class="form-select" style="width:190px" data-ci="tddIdx">${HB.TDD_PROFILES.map((p, idx) => `<option value="${idx}" ${Number(ci.tddIdx) === idx ? 'selected' : ''}>${p.label}</option>`).join('')}</select></div>`;
    else if (cid === 'freeWater') inputsHtml = numInp('fwNa', '当前血钠') + numInp('fwWt', '体重 · kg') + numInp('fwInfuseNa', '输液含钠 · mmol/L') + `<div class="inp-row"><span class="inp-lbl">性别</span><select class="form-select" style="width:120px" data-ci="fwSex"><option value="male" ${ci.fwSex === 'male' ? 'selected' : ''}>男 · 0.6</option><option value="female" ${ci.fwSex === 'female' ? 'selected' : ''}>女 · 0.5</option></select></div>`;
    else if (cid === 'pump') inputsHtml = `
        <div class="segmented" style="margin-bottom:10px">
          <button class="seg-btn ${ci.pumpMode !== 'toDose' ? 'active' : ''}" data-pump-mode="toRate" type="button">剂量 → 泵速</button>
          <button class="seg-btn ${ci.pumpMode === 'toDose' ? 'active' : ''}" data-pump-mode="toDose" type="button">泵速 → 剂量</button>
        </div>`
      + numInp('pumpWeight', '体重 · kg') + numInp('pumpMg', '总药量 · mg') + numInp('pumpMl', '总液体 · mL')
      + (ci.pumpMode === 'toDose' ? numInp('pumpRate', '当前泵速 · mL/h') : numInp('pumpDose', '目标剂量 · μg/kg/min'));
    else if (cid === 'cha2ds2') inputsHtml = numInp('chaAge', '年龄') + `<div class="inp-row"><span class="inp-lbl">性别</span><select class="form-select" style="width:120px" data-ci="chaSex"><option value="male" ${ci.chaSex === 'male' ? 'selected' : ''}>男</option><option value="female" ${ci.chaSex === 'female' ? 'selected' : ''}>女 +1</option></select></div>`
      + chkInp('chaChf', 'C 心衰 / LVEF ≤40% +1') + chkInp('chaHtn', 'H 高血压 +1') + chkInp('chaDm', 'D 糖尿病 +1') + chkInp('chaStroke', 'S₂ 卒中 / TIA +2') + chkInp('chaVasc', 'V 血管疾病 +1');
    else if (cid === 'hasbled') inputsHtml = chkInp('hbHtn', 'H 未控高血压 >160') + chkInp('hbRenal', 'A 肾功异常') + chkInp('hbLiver', 'A 肝功异常') + chkInp('hbStroke', 'S 卒中史') + chkInp('hbBleed', 'B 出血史') + chkInp('hbLabile', 'L INR 波动') + chkInp('hbElderly', 'E 高龄 >65岁') + chkInp('hbDrugs', 'D 抗板 / NSAID / 饮酒');
    else if (cid === 'curb65') inputsHtml = chkInp('c65C', 'C 新发意识障碍') + chkInp('c65U', 'U BUN >7 mmol/L') + chkInp('c65R', 'R RR ≥30 次/分') + chkInp('c65B', 'B 低血压 SBP<90/DBP≤60') + chkInp('c65Age', '65 年龄 ≥65岁');
    else if (cid === 'gcs') inputsHtml = `<div class="inp-row"><span class="inp-lbl">睁眼 E</span><select class="form-select" style="width:170px" data-ci="gcsE"><option value="4" ${ci.gcsE == 4 ? 'selected' : ''}>4 自动睁眼</option><option value="3" ${ci.gcsE == 3 ? 'selected' : ''}>3 呼唤睁眼</option><option value="2" ${ci.gcsE == 2 ? 'selected' : ''}>2 刺痛睁眼</option><option value="1" ${ci.gcsE == 1 ? 'selected' : ''}>1 不睁眼</option></select></div>`
      + `<div class="inp-row"><span class="inp-lbl">言语 V</span><select class="form-select" style="width:170px" data-ci="gcsV"><option value="5" ${ci.gcsV == 5 ? 'selected' : ''}>5 回答切题</option><option value="4" ${ci.gcsV == 4 ? 'selected' : ''}>4 语无伦次</option><option value="3" ${ci.gcsV == 3 ? 'selected' : ''}>3 词不达意</option><option value="2" ${ci.gcsV == 2 ? 'selected' : ''}>2 仅发音</option><option value="1" ${ci.gcsV == 1 ? 'selected' : ''}>1 无言语</option></select></div>`
      + `<div class="inp-row"><span class="inp-lbl">运动 M</span><select class="form-select" style="width:170px" data-ci="gcsM"><option value="6" ${ci.gcsM == 6 ? 'selected' : ''}>6 遵嘱动作</option><option value="5" ${ci.gcsM == 5 ? 'selected' : ''}>5 刺痛定位</option><option value="4" ${ci.gcsM == 4 ? 'selected' : ''}>4 刺痛躲避</option><option value="3" ${ci.gcsM == 3 ? 'selected' : ''}>3 异常屈曲</option><option value="2" ${ci.gcsM == 2 ? 'selected' : ''}>2 异常伸直</option><option value="1" ${ci.gcsM == 1 ? 'selected' : ''}>1 无运动</option></select></div>`;
    else if (cid === 'childPugh') inputsHtml = numInp('cpBili', '总胆红素 · μmol/L') + numInp('cpAlb', '白蛋白 · g/L') + numInp('cpInr', 'INR')
      + `<div class="inp-row"><span class="inp-lbl">腹水</span><select class="form-select" style="width:140px" data-ci="cpAscites"><option value="1" ${ci.cpAscites == 1 ? 'selected' : ''}>1 无</option><option value="2" ${ci.cpAscites == 2 ? 'selected' : ''}>2 轻中量</option><option value="3" ${ci.cpAscites == 3 ? 'selected' : ''}>3 大量难控</option></select></div>`
      + `<div class="inp-row"><span class="inp-lbl">肝性脑病</span><select class="form-select" style="width:140px" data-ci="cpHe"><option value="1" ${ci.cpHe == 1 ? 'selected' : ''}>1 无</option><option value="2" ${ci.cpHe == 2 ? 'selected' : ''}>2 1–2期</option><option value="3" ${ci.cpHe == 3 ? 'selected' : ''}>3 3–4期</option></select></div>`;
    else if (cid === 'qsofa') inputsHtml = chkInp('qsRr', 'RR ≥22 次/分') + chkInp('qsAms', '意识改变 GCS <15') + chkInp('qsSbp', 'SBP ≤100 mmHg');

    container.innerHTML = `
      ${opts.compact ? '' : `<div class="subtab-bar">${allItems.map((x) => `<button class="subtab-btn ${x.id === cid ? 'active' : ''}" data-csw="${x.id}" type="button">${HB.escapeHtml(x.short)}</button>`).join('')}</div>`}
      ${activePt ? `<div style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:calc(13px * var(--hb-font-scale,1))"><span>联动 · <strong>${HB.escapeHtml(activePt.bed)} ${HB.escapeHtml(activePt.name)}</strong></span><div style="display:flex;gap:5px;flex-shrink:0"><button class="table-switch-btn" data-calc-switch-pt type="button">切换</button><button class="table-switch-btn" data-calc-autofill type="button">自动填参</button></div></div>` : ((HB.patientsRepo.list() || []).some((p) => !p.archived) ? `<div style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted)"><span>未联动患者</span><button class="table-switch-btn" data-calc-switch-pt type="button">选择联动患者</button></div>` : '')}
      <div class="res-panel ${res.level}" data-res-panel>
        <div class="res-label">${HB.escapeHtml(calcObj?.name || '')}</div>
        <div class="res-main"><span class="res-num" data-res-num>${HB.escapeHtml(res.value)}</span><span class="res-unit" data-res-unit>${HB.escapeHtml(res.unit)}</span></div>
        <div class="res-tip" data-res-tip>${HB.escapeHtml(res.tip)}</div>
        <div class="res-formula" data-res-form>${HB.escapeHtml(res.formula)}</div>
      </div>
      <div class="card" style="${opts.compact ? 'margin-bottom:0' : ''}">${inputsHtml}</div>
    `;

    if (!opts.compact) {
      const bar = container.querySelector('.subtab-bar');
      const activeBtn = bar?.querySelector('.subtab-btn.active');
      if (bar && activeBtn) {
        bar.scrollLeft = Math.max(0, activeBtn.offsetLeft - (bar.clientWidth - activeBtn.offsetWidth) / 2);
      }
    }
    container.querySelectorAll('[data-csw]').forEach((b) => {
      b.onclick = () => {
        if (typeof opts.onSwitch === 'function') opts.onSwitch(b.dataset.csw);
        else HB.views.renderCalc(b.dataset.csw);
      };
    });
    const updateRes = () => {
      const r = HB.computeCalc(cid, HB.state.calcInputs);
      const rp = container.querySelector('[data-res-panel]');
      if (rp) rp.className = `res-panel ${r.level}`;
      const numEl = container.querySelector('[data-res-num]');
      const unitEl = container.querySelector('[data-res-unit]');
      const tipEl = container.querySelector('[data-res-tip]');
      const formEl = container.querySelector('[data-res-form]');
      if (numEl) numEl.textContent = r.value;
      if (unitEl) unitEl.textContent = r.unit;
      if (tipEl) tipEl.textContent = r.tip;
      if (formEl) formEl.textContent = r.formula;
    };
    container.querySelectorAll('[data-ci]').forEach((el) => {
      el.oninput = () => { HB.state.calcInputs[el.dataset.ci] = el.value; HB.saveState(); updateRes(); };
      el.onchange = el.oninput;
    });
    container.querySelectorAll('[data-cchk]').forEach((el) => {
      el.onchange = () => { HB.state.calcInputs[el.dataset.cchk] = el.checked; HB.saveState(); updateRes(); };
    });
    container.querySelectorAll('[data-pump-mode]').forEach((b) => {
      b.onclick = () => {
        HB.state.calcInputs.pumpMode = b.dataset.pumpMode;
        HB.saveState();
        HB.mountCalcPanel(cid, container, opts);
      };
    });
    const swCalcPt = container.querySelector('[data-calc-switch-pt]');
    if (swCalcPt) {
      swCalcPt.onclick = () => HB.openPatientPickerModal({
        title: '切换计算器联动患者',
        allowUnlink: true,
        onSelect: () => HB.mountCalcPanel(cid, container, opts),
      });
    }
    const af = container.querySelector('[data-calc-autofill]');
    if (af && activePt) {
      af.onclick = () => {
        const lv = activePt.labs?.[0]?.values || {};
        if (activePt.weight) { ci.tddWeight = activePt.weight; ci.pumpWeight = activePt.weight; ci.egfrWt = activePt.weight; ci.fwWt = activePt.weight; }
        if (activePt.age) { ci.egfrAge = activePt.age; ci.chaAge = activePt.age; }
        ci.egfrSex = String(activePt.sex).includes('女') ? 'female' : 'male';
        if (lv.na) { ci.naMeasured = lv.na; ci.osmNa = lv.na; ci.agNa = lv.na; ci.fwNa = lv.na; }
        if (lv.k) ci.osmK = lv.k;
        if (lv.glu_rand || lv.fpg) { const g = lv.glu_rand || lv.fpg; ci.naGlu = g; ci.osmGlu = g; }
        if (lv.ca) ci.caMeasured = lv.ca;
        if (lv.alb) { ci.caAlb = lv.alb; ci.agAlb = lv.alb; ci.cpAlb = lv.alb; }
        if (lv.scr) ci.egfrScr = lv.scr;
        if (lv.cl) ci.agCl = lv.cl;
        if (lv.hco3_a || lv.hco3_v) ci.agHco3 = lv.hco3_a || lv.hco3_v;
        HB.saveState(); HB.showToast('已填入当前患者参数'); HB.mountCalcPanel(cid, container, opts);
      };
    }
  };

  HB.openQuickCalcModal = function openQuickCalcModal(calcId) {
    const allItems = [...(HB.calcsDoc?.formulas || []), ...(HB.calcsDoc?.scores || [])];
    const calcObj = allItems.find((x) => x.id === calcId) || allItems[0];
    HB.modal.open(calcObj?.name || '临床计算与评分', `
      <div id="quickCalcHost"></div>
      <div style="margin-top:10px;text-align:right">
        <button class="table-switch-btn" id="btnCalcFullPage" type="button">打开全部 14 项计算器 ›</button>
      </div>
    `, (body) => {
      HB.mountCalcPanel(calcId, body.querySelector('#quickCalcHost'), { compact: true });
      body.querySelector('#btnCalcFullPage').onclick = () => {
        HB.modal.close();
        HB.navigate(`#/calc/${encodeURIComponent(calcId)}`);
      };
    });
  };

  HB.views.renderCalc = function renderCalc(tabId) {
    const allItems = [...(HB.calcsDoc?.formulas || []), ...(HB.calcsDoc?.scores || [])];
    const id = allItems.some((x) => x.id === tabId) ? tabId : 'egfr';
    HB.state.calcTab = id; HB.saveState();
    HB.setTopNav({ title: '计算与评分', showBack: true });
    HB.mountCalcPanel(id, document.getElementById('appMain'), { compact: false });
  };

  /* ---------------- 计时器 / 检验百科 / 文献库 / 电话 / 缩略词 / 闪卡 / 全局搜索 ---------------- */
  HB.views.renderTimer = function renderTimer() {
    HB.setTopNav({ title: '床旁计时', showBack: true });
    const isNative = HB.isNativeIos();
    const perm = HB.checkNotifyPermission ? HB.checkNotifyPermission() : 'prompt';
    const presets = [
      { m: 15, l: '低血糖 15m 复测', loop: false },
      { m: 2, l: 'ACLS 2m 循环', loop: true },
      { m: 30, l: '复测血压 / 心电', loop: false },
      { m: 60, l: 'DKA 60m 复查血钾血糖', loop: false },
      { m: 60, l: '复查血气 / 乳酸', loop: false },
      { m: 120, l: 'OGTT 120m 采血', loop: false },
    ];
    const activePts = (HB.patientsRepo.list() || []).filter((p) => !p.archived);
    if (HB.state.timerBindPtId === undefined) {
      HB.state.timerBindPtId = HB.getActivePatient()?.id || '';
    }
    const selPtId = activePts.some((p) => p.id === HB.state.timerBindPtId) ? HB.state.timerBindPtId : '';
    const selPt = activePts.find((p) => p.id === selPtId) || null;

    const now = Date.now();
    const allTimers = HB.sortTimersByUrgency ? HB.sortTimersByUrgency(HB.state.activeTimers || [], now) : (HB.state.activeTimers || []);
    const distinctKeys = Array.from(new Set(allTimers.map((t) => t.patientId || '__general__')));
    const filterPt = distinctKeys.includes(HB.state.timerFilterPt) ? HB.state.timerFilterPt : '__all__';
    const shownTimers = filterPt === '__all__'
      ? allTimers
      : allTimers.filter((t) => (t.patientId || '__general__') === filterPt);
    const dueNonLoopCnt = allTimers.filter((t) => !t.loop && (t.fired || (t.endAt || 0) <= now)).length;
    const fmtClock = (diffSec) => (HB.fmtTimerClock ? HB.fmtTimerClock(diffSec) : `${Math.max(0, Math.floor(diffSec / 60))}:${String(Math.max(0, Math.floor(diffSec % 60))).padStart(2, '0')}`);
    const fmtEta = (ms) => {
      const d = new Date(ms);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };

    const permCls = perm === 'granted' ? 'is-ok' : perm === 'denied' ? 'is-warn' : '';
    const permTitle = isNative
      ? (perm === 'granted' ? 'iOS 后台离线推送已开启' : perm === 'denied' ? '通知权限已关闭' : '未开启后台离线推送')
      : (perm === 'granted' ? '浏览器后台通知已开启' : perm === 'denied' ? '浏览器通知已被拦截' : perm === 'unsupported' ? '当前环境不支持系统通知' : '建议开启后台提醒');
    const permSub = isNative
      ? (perm === 'granted' ? '锁屏或关闭软件后仍会按时响铃弹窗，点击直达对应患者。' : '开启后关闭软件或锁屏也能准时提醒复查与抢救循环。')
      : (perm === 'granted' ? '切到后台标签页时可弹窗响铃；彻底关闭浏览器前请点「日历」导出系统闹钟。' : '浏览模式下可开启系统通知；如需关闭软件仍响铃，请在每条计时点「日历」加入系统闹钟。');
    const permBtnHtml = perm === 'granted'
      ? ''
      : perm === 'denied'
        ? (isNative ? '<button class="table-switch-btn" id="btnTmPermAct" type="button">去系统设置</button>' : '')
        : perm === 'unsupported'
          ? ''
          : '<button class="primary-btn xs" id="btnTmPermAct" type="button">开启提醒</button>';

    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="timer-perm-bar ${permCls}">
        <div style="flex:1;min-width:0">
          <div class="timer-perm-title">${perm === 'granted' ? '✓ ' : '🔔 '}${permTitle}</div>
          <div class="timer-perm-sub">${permSub}</div>
        </div>
        ${permBtnHtml}
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
          <span style="font-weight:700">绑定患者</span>
          <span style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted)">${selPt ? `将绑定 ${HB.escapeHtml(selPt.bed)} ${HB.escapeHtml(selPt.name)}` : '通用计时（不绑定床位）'}</span>
        </div>
        <div class="chip-scroll" style="margin-bottom:10px">
          <button class="chip ${!selPtId ? 'active' : ''}" data-tm-bind="" type="button">通用</button>
          ${activePts.map((p) => `<button class="chip ${selPtId === p.id ? 'active' : ''}" data-tm-bind="${HB.escapeHtml(p.id)}" type="button">${HB.escapeHtml(p.bed)} ${HB.escapeHtml(p.name)}</button>`).join('')}
        </div>

        <div style="font-weight:700;margin-bottom:7px;font-size:calc(13.5px * var(--hb-font-scale,1))">快速启动</div>
        <div class="grid-2" style="margin-bottom:10px">
          ${presets.map((p, i) => `
            <div class="tile-card" style="min-height:62px;padding:10px 12px" data-preset="${i}">
              <div class="tile-card-title" style="font-size:calc(14px * var(--hb-font-scale,1))">${p.m} 分钟${p.loop ? ' · 循环' : ''}</div>
              <div class="tile-card-sub">${HB.escapeHtml(p.l)}</div>
            </div>
          `).join('')}
        </div>
        <div style="display:flex;gap:6px;align-items:center;margin-bottom:7px">
          <input class="form-input" id="tmCustM" type="number" inputmode="decimal" placeholder="分钟" style="width:82px">
          <input class="form-input" id="tmCustL" placeholder="提醒内容（如 复查血气）" style="flex:1">
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <label style="display:inline-flex;align-items:center;gap:6px;font-size:calc(13px * var(--hb-font-scale,1));cursor:pointer">
            <input type="checkbox" id="tmCustLoop" style="width:16px;height:16px"> 循环提醒
          </label>
          <button class="primary-btn xs" id="btnCustTm" type="button">+ 启动倒计时</button>
        </div>
      </div>

      <div class="sec-head-row">
        <span class="sec-label">运行中 · ${allTimers.length} / 20</span>
        <div style="display:flex;gap:6px;flex-shrink:0">
          ${dueNonLoopCnt > 0 ? `<button class="table-switch-btn" id="btnTmClearDue" type="button">清空已到点 (${dueNonLoopCnt})</button>` : ''}
          ${allTimers.length ? `<button class="table-switch-btn" id="btnTmToggleBar" type="button">${HB.state.timerBarCollapsed ? '展开悬浮条' : '收纳悬浮条'}</button>` : ''}
        </div>
      </div>

      ${distinctKeys.length > 1 ? `
        <div class="chip-scroll" style="margin-bottom:10px">
          <button class="chip ${filterPt === '__all__' ? 'active' : ''}" data-tm-filt="__all__" type="button">全部 (${allTimers.length})</button>
          ${distinctKeys.map((k) => {
            const sample = allTimers.find((t) => (t.patientId || '__general__') === k);
            const cnt = allTimers.filter((t) => (t.patientId || '__general__') === k).length;
            const lbl = k === '__general__' ? `通用 (${cnt})` : `${[sample?.patientBed, sample?.patientName].filter(Boolean).join(' ') || '患者'} (${cnt})`;
            return `<button class="chip ${filterPt === k ? 'active' : ''}" data-tm-filt="${HB.escapeHtml(k)}" type="button">${HB.escapeHtml(lbl)}</button>`;
          }).join('')}
        </div>
      ` : ''}

      ${shownTimers.map((t) => {
        const diff = Math.ceil(((t.endAt || 0) - now) / 1000);
        const isDue = diff <= 0;
        const ptTag = [t.patientBed, t.patientName].filter(Boolean).join(' ').trim();
        return `
          <div class="timer-card is-multi ${isDue ? 'done' : ''}">
            <div class="timer-card-top">
              ${ptTag
                ? `<button class="timer-pt-chip" data-tm-go-pt="${HB.escapeHtml(t.patientId || '')}" type="button">${HB.escapeHtml(ptTag)}${t.patientDiag ? ` · ${HB.escapeHtml(t.patientDiag.slice(0, 10))}` : ''} ›</button>`
                : '<span class="pill pill-meta">通用计时</span>'}
              <div style="display:flex;gap:5px;align-items:center">
                ${t.loop ? '<span class="pill pill-id">循环</span>' : ''}
                <span style="font-size:calc(11.5px * var(--hb-font-scale,1));color:var(--hb-muted)">预计 ${fmtEta(t.endAt)}</span>
              </div>
            </div>
            <div class="timer-card-lbl">${HB.escapeHtml(t.label)}</div>
            <div class="timer-display ${isDue ? 'is-due' : ''}" data-tm-countdown="${HB.escapeHtml(t.id)}">${fmtClock(diff)}</div>
            <div class="timer-card-actions">
              <button class="table-switch-btn" data-ext-tm="${HB.escapeHtml(t.id)}" type="button">+5 分钟</button>
              <button class="table-switch-btn" data-rst-tm="${HB.escapeHtml(t.id)}" type="button">重置</button>
              <button class="table-switch-btn" data-ics-tm="${HB.escapeHtml(t.id)}" type="button">日历闹钟</button>
              <button class="primary-btn xs ${isDue ? '' : 'secondary'}" data-del-tm="${HB.escapeHtml(t.id)}" type="button">${isDue ? '完成' : '停止'}</button>
            </div>
          </div>
        `;
      }).join('') || '<div class="empty-state">无运行中计时器，可选择上方患者并同时启动多个提醒</div>'}
    `;

    const permActBtn = document.getElementById('btnTmPermAct');
    if (permActBtn) {
      permActBtn.onclick = () => {
        if (perm === 'denied') HB.openNotifySettings();
        else HB.requestNotifyPermission();
      };
    }
    main.querySelectorAll('[data-tm-bind]').forEach((b) => {
      b.onclick = () => {
        HB.state.timerBindPtId = b.dataset.tmBind;
        HB.views.renderTimer();
      };
    });
    main.querySelectorAll('[data-tm-filt]').forEach((b) => {
      b.onclick = () => {
        HB.state.timerFilterPt = b.dataset.tmFilt;
        HB.views.renderTimer();
      };
    });
    const togBarBtn = document.getElementById('btnTmToggleBar');
    if (togBarBtn) {
      togBarBtn.onclick = () => {
        HB.state.timerBarCollapsed = !HB.state.timerBarCollapsed;
        HB.state.timerBarExpanded = false;
        HB.saveState();
        HB.refreshFloatingTimerBar();
        HB.views.renderTimer();
      };
    }
    const clrDueBtn = document.getElementById('btnTmClearDue');
    if (clrDueBtn) clrDueBtn.onclick = () => HB.clearDueTimers();

    main.querySelectorAll('[data-preset]').forEach((el) => {
      el.onclick = () => {
        const p = presets[Number(el.dataset.preset)];
        HB.startCountdownTimer(p.m, p.l, p.loop, { patient: selPt, patientId: selPtId });
        HB.views.renderTimer();
      };
    });
    document.getElementById('btnCustTm').onclick = () => {
      const m = parseFloat(document.getElementById('tmCustM').value) || 15;
      const l = document.getElementById('tmCustL').value.trim() || `${m} 分钟提醒`;
      const loop = Boolean(document.getElementById('tmCustLoop').checked);
      HB.startCountdownTimer(m, l, loop, { patient: selPt, patientId: selPtId });
      HB.views.renderTimer();
    };
    main.querySelectorAll('[data-tm-go-pt]').forEach((b) => {
      b.onclick = () => { if (b.dataset.tmGoPt) HB.navigate(`#/patient/${encodeURIComponent(b.dataset.tmGoPt)}`); };
    });
    main.querySelectorAll('[data-ext-tm]').forEach((b) => {
      b.onclick = () => HB.extendCountdownTimer(b.dataset.extTm, 5);
    });
    main.querySelectorAll('[data-rst-tm]').forEach((b) => {
      b.onclick = () => HB.restartCountdownTimer(b.dataset.rstTm);
    });
    main.querySelectorAll('[data-ics-tm]').forEach((b) => {
      b.onclick = () => {
        const t = (HB.state.activeTimers || []).find((x) => x.id === b.dataset.icsTm);
        if (t) HB.exportTimerIcs(t);
      };
    });
    main.querySelectorAll('[data-del-tm]').forEach((b) => {
      b.onclick = () => HB.stopCountdownTimer(b.dataset.delTm);
    });
  };

  HB.views.renderLabDict = function renderLabDict() {
    HB.setTopNav({ title: `检验百科 · ${HB.labMap.size}`, showBack: true });
    const cats = HB.labCatalog?.categories || [];
    const activePt = HB.getActivePatient();
    const activePts = (HB.patientsRepo.list() || []).filter((p) => !p.archived);
    const selCat = HB.state.labDictCat || '';
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="ios-search-bar">
        ${HB.ico('search', 17)}
        <input id="ldSearch" type="search" placeholder="搜索化验项目、缩写或临床意义" value="${HB.escapeHtml(HB.state.ldQ || '')}">
        <button class="search-clear-btn" id="btnLdClr" type="button" ${HB.state.ldQ ? '' : 'hidden'}>✕</button>
      </div>
      ${activePts.length ? `
      <div class="pt-link-bar ${activePt ? '' : 'is-unlinked'}">
        <div class="pt-link-main">
          <span class="row-icon ${activePt ? 'tone-teal' : 'tone-stone'}" style="width:26px;height:26px;border-radius:8px">${HB.ico('user', 13)}</span>
          <span class="${activePt ? 'pt-link-title' : 'pt-link-sub'}">${activePt ? `个体化参考 · ${HB.escapeHtml(activePt.bed)} ${HB.escapeHtml(activePt.name)}` : '通用参考范围'}</span>
        </div>
        <button class="table-switch-btn" id="btnLdSwitchPt" type="button">${activePt ? '切换' : '选择联动'}</button>
      </div>` : ''}
      <div class="subtab-bar">
        <button class="subtab-btn ${!selCat ? 'active' : ''}" data-ldc="" type="button">全部</button>
        ${cats.map((c) => `<button class="subtab-btn ${selCat === c.id ? 'active' : ''}" data-ldc="${c.id}" type="button">${HB.escapeHtml(c.shortName)}</button>`).join('')}
      </div>
      <div id="ldList"></div>
    `;
    const renderItems = () => {
      const q = (HB.state.ldQ || '').trim();
      let list = [];
      if (q) {
        list = HB.searchLabs(q, { includeSignificance: true });
      } else if (selCat) {
        list = (cats.find((c) => c.id === selCat)?.items) || [];
      } else {
        list = Array.from(HB.labMap.values());
      }
      const box = document.getElementById('ldList');
      box.innerHTML = list.length ? `<div class="ios-group">${list.map((it) => {
        const ref = HB.getLabDisplayRef(it, activePt);
        return `<div class="ios-row" data-open-lab="${it.key}">
          <div class="row-body">
            <div class="row-title">${HB.escapeHtml(it.name)} <span style="color:var(--hb-blue);font-size:calc(13px * var(--hb-font-scale,1))">${HB.escapeHtml(it.abbr)}</span></div>
            <div class="row-sub">${HB.escapeHtml(it.significance?.high || '')}</div>
          </div>
          <span class="row-right"><span class="pill pill-id">${HB.escapeHtml(ref.text || it.unit || '')}</span><span class="row-chev">${HB.ico('chevron', 16)}</span></span>
        </div>`;
      }).join('')}</div>` : '<div class="empty-state">无匹配检验项</div>';
      box.querySelectorAll('[data-open-lab]').forEach((el) => { el.onclick = () => HB.openLabInfoModal(el.dataset.openLab, activePt); });
    };
    const ldInp = document.getElementById('ldSearch');
    const ldClr = document.getElementById('btnLdClr');
    ldInp.oninput = (e) => {
      HB.state.ldQ = e.target.value;
      if (ldClr) ldClr.hidden = !e.target.value.trim();
      renderItems();
    };
    if (ldClr) {
      ldClr.onclick = () => { HB.state.ldQ = ''; ldInp.value = ''; ldClr.hidden = true; renderItems(); ldInp.focus(); };
    }
    const ldSwPt = document.getElementById('btnLdSwitchPt');
    if (ldSwPt) {
      ldSwPt.onclick = () => HB.openPatientPickerModal({
        title: '切换检验参考联动患者',
        allowUnlink: true,
        onSelect: () => HB.views.renderLabDict(),
      });
    }
    main.querySelectorAll('[data-ldc]').forEach((b) => { b.onclick = () => { HB.state.labDictCat = b.dataset.ldc; HB.views.renderLabDict(); }; });
    renderItems();
  };

  HB.views.renderLibrary = function renderLibrary() {
    HB.setTopNav({ title: '文献与指南', showBack: true });
    HB.listNativePdfs();
    const sources = HB.evidenceSources?.sources || [];
    const filter = HB.state.libFilter || 'all';
    const filtered = sources.filter((s) => filter === 'all' || s.category === filter);
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="subtab-bar">
        <button class="subtab-btn ${filter === 'all' ? 'active' : ''}" data-lf="all" type="button">全部 ${sources.length}</button>
        <button class="subtab-btn ${filter === 'textbook' ? 'active' : ''}" data-lf="textbook" type="button">经典教材</button>
        <button class="subtab-btn ${filter === 'guideline' ? 'active' : ''}" data-lf="guideline" type="button">权威指南</button>
        <button class="subtab-btn ${filter === 'consensus' ? 'active' : ''}" data-lf="consensus" type="button">专家共识</button>
        <button class="subtab-btn ${filter === 'formulary' ? 'active' : ''}" data-lf="formulary" type="button">药典规范</button>
      </div>
      ${filtered.map((s) => {
        const hasPdf = (HB.nativePdfs || []).some((x) => x.sourceId === s.id);
        return `<div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <span class="pill pill-id">${s.region === 'domestic' ? '国内' : s.region === 'international' ? '国际' : '本院'} · ${s.tier}</span>
            <span class="pill ${hasPdf ? 'pill-done' : 'pill-meta'}">${hasPdf ? '✓ 已绑定原文' : HB.escapeHtml(s.currentEdition)}</span>
          </div>
          <div style="font-weight:600;margin:6px 0 3px">${HB.escapeHtml(s.shortName)}</div>
          <div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted);margin-bottom:9px">${HB.escapeHtml(s.scope)}</div>
          <div style="display:flex;gap:7px;flex-wrap:wrap">
            <button class="primary-btn xs" data-lib-info="${s.id}" type="button">核心要点</button>
            <button class="primary-btn xs secondary" data-lib-imp="${s.id}" type="button">${hasPdf ? '替换原文' : '导入原文'}</button>
            ${hasPdf ? `<button class="primary-btn xs secondary" data-lib-open="${s.id}" type="button">阅读原文</button>` : ''}
          </div>
        </div>`;
      }).join('')}
    `;
    main.querySelectorAll('[data-lf]').forEach((b) => { b.onclick = () => { HB.state.libFilter = b.dataset.lf; HB.views.renderLibrary(); }; });
    main.querySelectorAll('[data-lib-info]').forEach((b) => { b.onclick = () => HB.openEvidenceModal(b.dataset.libInfo, 1, '文献详情'); });
    main.querySelectorAll('[data-lib-imp]').forEach((b) => { b.onclick = () => HB.importNativePdf(b.dataset.libImp); });
    main.querySelectorAll('[data-lib-open]').forEach((b) => { b.onclick = () => HB.openNativePdf(b.dataset.libOpen, 1, HB.sourceMap.get(b.dataset.libOpen)?.shortName || ''); });
  };

  HB.views.renderPhones = function renderPhones() {
    HB.setTopNav({ title: '院内电话', showBack: true });
    const list = HB.state.phoneBook || HB.DEFAULT_PHONES;
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px">新增常用分机</div>
        <div class="form-grid-2">
          <input class="form-input" id="phDept" placeholder="分组">
          <input class="form-input" id="phName" placeholder="科室或岗位">
        </div>
        <div class="form-grid-2" style="margin-top:6px">
          <input class="form-input" id="phExt" placeholder="号码">
          <input class="form-input" id="phNote" placeholder="备注">
        </div>
        <button class="primary-btn" id="btnAddPh" type="button" style="width:100%;margin-top:8px">保存</button>
      </div>
      <div class="card">
        ${list.map((p) => `<div class="phone-row">
          <div>
            <div style="font-weight:700">${HB.escapeHtml(p.name)} <span class="pill pill-meta">${HB.escapeHtml(p.dept)}</span></div>
            <div style="font-size:calc(12.5px * var(--hb-font-scale,1));color:var(--hb-muted)">${HB.escapeHtml(p.note || '')}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <a class="tel-link" href="tel:${HB.escapeHtml(p.ext)}">${HB.escapeHtml(p.ext)}</a>
            <button class="table-switch-btn" data-del-ph="${p.id}" type="button">删除</button>
          </div>
        </div>`).join('')}
      </div>
    `;
    document.getElementById('btnAddPh').onclick = () => {
      const name = document.getElementById('phName').value.trim();
      const ext = document.getElementById('phExt').value.trim();
      if (!name || !ext) return;
      HB.state.phoneBook = [{ id: 'ph-' + Date.now(), dept: document.getElementById('phDept').value.trim() || '常用', name, ext, note: document.getElementById('phNote').value.trim() }, ...list];
      HB.saveState(); HB.views.renderPhones();
    };
    main.querySelectorAll('[data-del-ph]').forEach((b) => {
      b.onclick = () => { HB.state.phoneBook = list.filter((x) => x.id !== b.dataset.delPh); HB.saveState(); HB.views.renderPhones(); };
    });
  };

  HB.views.renderGlossary = function renderGlossary() {
    HB.setTopNav({ title: '医学缩略词', showBack: true });
    const terms = HB.glossary?.terms || [];
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="ios-search-bar">${HB.ico('search', 17)}<input id="glSearch" type="search" placeholder="搜索缩略词、英文或中文"><button class="search-clear-btn" id="btnGlClr" type="button" hidden>✕</button></div>
      <div id="glList"></div>
    `;
    const render = (q = '') => {
      const k = q.trim().toLowerCase();
      const list = k ? terms.filter((t) => `${t.abbr} ${t.en} ${t.zh} ${t.note}`.toLowerCase().includes(k)) : terms;
      document.getElementById('glList').innerHTML = list.map((t) => `
        <div class="card" style="padding:12px 14px">
          <div><span class="dict-abbr">${HB.escapeHtml(t.abbr)}</span><span class="dict-zh">${HB.escapeHtml(t.zh)}</span></div>
          <div class="dict-en">${HB.escapeHtml(t.en)}</div>
          <div class="dict-desc">${HB.escapeHtml(t.note)}</div>
        </div>
      `).join('');
    };
    const glInp = document.getElementById('glSearch');
    const glClr = document.getElementById('btnGlClr');
    glInp.oninput = (e) => {
      if (glClr) glClr.hidden = !e.target.value.trim();
      render(e.target.value);
    };
    if (glClr) glClr.onclick = () => { glInp.value = ''; glClr.hidden = true; render(''); glInp.focus(); };
    render();
  };

  HB.views.renderFlashcards = async function renderFlashcards() {
    HB.setTopNav({ title: '记忆闪卡', showBack: true });
    const cards = (await HB.ensureFlashcards())?.cards || [];
    const mastered = HB.state.flashcardMastered || {};
    const onlyUn = Boolean(HB.state.fcOnlyUn);
    const pool = onlyUn ? cards.filter((c) => !mastered[c.id]) : cards;
    const idx = Math.min(HB.state.fcIdx || 0, Math.max(0, pool.length - 1));
    const cur = pool[idx];
    const main = document.getElementById('appMain');
    const doneCnt = cards.filter((c) => mastered[c.id]).length;
    main.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <span class="pill pill-done">已掌握 ${doneCnt} / ${cards.length}</span>
        <button class="chip ${onlyUn ? 'active' : ''}" id="btnFcFilt" type="button">${onlyUn ? '只看未掌握' : '全部卡片'}</button>
      </div>
      ${cur ? `
        <div class="flashcard" id="fcCard">
          <div style="display:flex;justify-content:space-between"><span class="pill ${cur.kind === 'danger' ? 'pill-danger' : 'pill-id'}">${cur.kind === 'danger' ? '▲ 临床红线' : '核心术语'}</span><span style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted)">${idx + 1} / ${pool.length}</span></div>
          <div class="fc-front-q">${HB.escapeHtml(cur.q)}</div>
          <div class="fc-back-a" id="fcBack" ${HB.state.fcFlipped ? '' : 'hidden'}>${HB.escapeHtml(cur.a)}</div>
          <div style="font-size:calc(12px * var(--hb-font-scale,1));color:var(--hb-muted);text-align:center">${HB.state.fcFlipped ? '选择掌握状态' : '点击卡片查看答案'}</div>
        </div>
        <div class="fc-actions">
          <button class="primary-btn secondary" id="btnFcReview" type="button">再复习</button>
          <button class="primary-btn" id="btnFcMaster" type="button">已掌握</button>
        </div>
      ` : '<div class="empty-state">当前范围闪卡已全部掌握</div>'}
    `;
    document.getElementById('btnFcFilt').onclick = () => { HB.state.fcOnlyUn = !onlyUn; HB.state.fcIdx = 0; HB.state.fcFlipped = false; HB.views.renderFlashcards(); };
    const cardEl = document.getElementById('fcCard');
    if (cardEl) cardEl.onclick = () => { HB.state.fcFlipped = !HB.state.fcFlipped; HB.views.renderFlashcards(); };
    const rBtn = document.getElementById('btnFcReview');
    if (rBtn && cur) rBtn.onclick = () => { delete mastered[cur.id]; HB.saveState(); HB.state.fcIdx = (idx + 1) % Math.max(1, pool.length); HB.state.fcFlipped = false; HB.views.renderFlashcards(); };
    const mBtn = document.getElementById('btnFcMaster');
    if (mBtn && cur) mBtn.onclick = () => { mastered[cur.id] = true; HB.state.flashcardMastered = mastered; HB.saveState(); HB.haptic('success'); HB.state.fcIdx = (idx + 1) % Math.max(1, pool.length); HB.state.fcFlipped = false; HB.views.renderFlashcards(); };
  };

  HB.views.renderSearch = async function renderSearch() {
    HB.setTopNav({ title: '全局搜索', showBack: true });
    const searchData = await HB.ensureSearchIndex();
    const main = document.getElementById('appMain');
    main.innerHTML = `
      <div class="ios-search-bar">${HB.ico('search', 17)}<input id="gSearchInp" type="search" placeholder="搜索急救、病种、检验、药物、患者或缩写" value="${HB.escapeHtml(HB.state.gQuery || '')}" autofocus><button class="search-clear-btn" id="btnGSearchClr" type="button" ${HB.state.gQuery ? '' : 'hidden'}>✕</button></div>
      <div id="gSearchRes"></div>
    `;
    const runSearch = (q) => {
      HB.state.gQuery = q;
      const k = q.trim().toLowerCase();
      const resEl = document.getElementById('gSearchRes');
      if (!k) { resEl.innerHTML = '<div class="empty-state">输入关键词开始检索</div>'; return; }

      const emHits = (searchData.items || []).filter((x) => x.group === 'emergency' && `${x.title} ${x.text}`.toLowerCase().includes(k)).slice(0, 6);
      const ptHits = (HB.patientsRepo.list() || []).filter((p) => `${p.bed} ${p.name} ${p.diagnosis} ${p.hospNo}`.toLowerCase().includes(k)).slice(0, 5);
      const labHits = Array.from(HB.labMap.values()).filter((it) => `${it.name} ${it.abbr} ${it.significance?.high}`.toLowerCase().includes(k)).slice(0, 8);
      const drugHits = (HB.drugCatalog?.drugs || []).filter((d) => `${d.name} ${d.enName} ${d.dosage} ${d.contraindications}`.toLowerCase().includes(k)).slice(0, 6);
      const termHits = (HB.glossary?.terms || []).filter((t) => `${t.abbr} ${t.en} ${t.zh} ${t.note}`.toLowerCase().includes(k)).slice(0, 5);
      const deptHits = (searchData.items || []).filter((x) => x.group === 'department' && `${x.title} ${x.text}`.toLowerCase().includes(k)).slice(0, 8);

      const mkGroup = (title, rowsHtml) => rowsHtml ? `<div class="sec-label">${title}</div><div class="ios-group">${rowsHtml}</div>` : '';
      resEl.innerHTML = [
        mkGroup('急救', emHits.map((x) => `<div class="ios-row" data-jump-topic="${x.topicId}"><span class="row-icon tone-red">${HB.ico('bolt', 16)}</span><div class="row-body"><div class="row-title">${HB.escapeHtml(x.title)}</div><div class="row-sub">${HB.escapeHtml(x.snippet)}</div></div><span class="row-chev">${HB.ico('chevron', 16)}</span></div>`).join('')),
        mkGroup('管床患者', ptHits.map((p) => `<div class="ios-row" data-jump-pt="${p.id}"><span class="row-icon">${HB.ico('user', 16)}</span><div class="row-body"><div class="row-title">${HB.escapeHtml(p.bed)} ${HB.escapeHtml(p.name)}</div><div class="row-sub">${HB.escapeHtml(p.diagnosis)}</div></div><span class="row-chev">${HB.ico('chevron', 16)}</span></div>`).join('')),
        mkGroup('检验指标', labHits.map((it) => `<div class="ios-row" data-open-lab="${it.key}"><span class="row-icon tone-teal">${HB.ico('flask', 16)}</span><div class="row-body"><div class="row-title">${HB.escapeHtml(it.name)} · ${HB.escapeHtml(it.abbr)}</div><div class="row-sub">${HB.escapeHtml(it.significance?.high || '')}</div></div><span class="row-chev">${HB.ico('chevron', 16)}</span></div>`).join('')),
        mkGroup('药库', drugHits.map((d) => `<div class="ios-row" data-jump-drug="${HB.escapeHtml(d.name)}"><span class="row-icon tone-amber">${HB.ico('pill', 16)}</span><div class="row-body"><div class="row-title">${HB.escapeHtml(d.name)}</div><div class="row-sub">${HB.escapeHtml(d.dosage)}</div></div><span class="row-chev">${HB.ico('chevron', 16)}</span></div>`).join('')),
        mkGroup('缩略词', termHits.map((t) => `<div class="ios-row is-static"><div class="row-body"><div class="row-title">${HB.escapeHtml(t.abbr)} · ${HB.escapeHtml(t.zh)}</div><div class="row-sub">${HB.escapeHtml(t.note)}</div></div></div>`).join('')),
        mkGroup('科室病种', deptHits.map((x) => `<div class="ios-row" data-jump-topic="${x.topicId}"><span class="row-icon">${HB.ico('book', 16)}</span><div class="row-body"><div class="row-title">${HB.escapeHtml(x.title)}</div><div class="row-sub">${HB.escapeHtml(x.snippet)}</div></div><span class="row-chev">${HB.ico('chevron', 16)}</span></div>`).join('')),
      ].join('') || '<div class="empty-state">未找到匹配结果</div>';

      resEl.querySelectorAll('[data-jump-topic]').forEach((el) => { el.onclick = () => HB.navigate(`#/topic/${encodeURIComponent(el.dataset.jumpTopic)}`); });
      resEl.querySelectorAll('[data-jump-pt]').forEach((el) => { el.onclick = () => HB.navigate(`#/patient/${el.dataset.jumpPt}`); });
      resEl.querySelectorAll('[data-open-lab]').forEach((el) => { el.onclick = () => HB.openLabInfoModal(el.dataset.openLab, HB.getActivePatient()); });
      resEl.querySelectorAll('[data-jump-drug]').forEach((el) => { el.onclick = () => HB.navigate(`#/drugs?q=${encodeURIComponent(el.dataset.jumpDrug)}`); });
    };
    const inp = document.getElementById('gSearchInp');
    const gClr = document.getElementById('btnGSearchClr');
    inp.oninput = (e) => {
      if (gClr) gClr.hidden = !e.target.value.trim();
      runSearch(e.target.value);
    };
    if (gClr) gClr.onclick = () => { inp.value = ''; gClr.hidden = true; runSearch(''); inp.focus(); };
    runSearch(inp.value);
  };
})();
