import {
    CONDITION_META,
    appState,
    escapeHtml,
    formatDisplayDate,
    formatProbability,
    getSignalTier
} from './state.js';

function statusIconSvg(level) {
    if (level === 'danger') {
        return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
    }
    if (level === 'warning') {
        return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    }
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>`;
}

export function renderResultsView(session, onOpenImageModal) {
    const emptyEl = document.getElementById('results-empty-state');
    const contentEl = document.getElementById('results-content');

    if (!session) {
        emptyEl.hidden = false;
        contentEl.hidden = true;
        return;
    }

    emptyEl.hidden = true;
    contentEl.hidden = false;

    const { caseId, timestamp, leftEye, rightEye, results } = session;
    const isRefer = (results.diagnosis || '').toUpperCase().includes('REFER');

    // Overall Hero Card
    document.getElementById('results-eyebrow').textContent =
        `OVERALL SCREENING STATUS · ${formatDisplayDate(timestamp)} · ${caseId}`;

    const badge = document.getElementById('results-overall-badge');
    badge.className = `results-status-badge ${isRefer ? 'pill-danger-outlined' : 'pill-success-outlined'}`;
    badge.innerHTML = `${statusIconSvg(isRefer ? 'danger' : 'success')}<span>${isRefer ? 'REFER' : 'NORMAL'}</span>`;

    document.getElementById('results-overall-heading').textContent = isRefer
        ? 'Potential signs detected'
        : 'No elevated signs detected';

    document.getElementById('results-overall-summary').textContent = isRefer
        ? 'Elevated screening signals were observed in one or more conditions. A comprehensive professional eye examination by a qualified ophthalmologist is recommended.'
        : 'All evaluated conditions scored below the 50% screening threshold in both eyes. Continue routine preventive eye examinations.';

    // Render Eye Result Cards (Left & Right)
    const eyeGrid = document.getElementById('eye-results-grid');
    eyeGrid.innerHTML = [
        renderEyeResultCard('left', 'LEFT EYE RESULTS (OS)', leftEye, results.left_eye),
        renderEyeResultCard('right', 'RIGHT EYE RESULTS (OD)', rightEye, results.right_eye)
    ].join('');

    eyeGrid.querySelectorAll('.eye-result-thumb-btn').forEach(btn => {
        btn.addEventListener('click', onOpenImageModal);
    });

    // Render Screening Summary Tiles (sorted highest peak probability first)
    const summaryTiles = CONDITION_META.map(cond => {
        const leftProb = results.left_eye?.[cond.key]?.probability ?? 0;
        const rightProb = results.right_eye?.[cond.key]?.probability ?? 0;
        const peak = Math.max(leftProb, rightProb);
        const tier = getSignalTier(peak);
        let peakLocation = 'Equal in Both Eyes';
        if (leftProb > rightProb) peakLocation = 'Peak in Left Eye (OS)';
        else if (rightProb > leftProb) peakLocation = 'Peak in Right Eye (OD)';

        return {
            cond,
            peak,
            tier,
            peakLocation
        };
    }).sort((a, b) => b.peak - a.peak);

    document.getElementById('summary-tiles-grid').innerHTML = summaryTiles.map(item => `
        <div class="summary-tile">
            <div>
                <div class="summary-tile-label">${escapeHtml(item.cond.shortName)}</div>
                <div class="summary-tile-sub">${escapeHtml(item.peakLocation)}</div>
            </div>
            <div class="summary-tile-value ${item.tier.level}">${escapeHtml(formatProbability(item.peak))}</div>
        </div>
    `).join('');

    // Render Care Recommendations Preview
    const elevated = summaryTiles.filter(item => item.peak >= 0.50);
    const previewGrid = document.getElementById('care-preview-grid');

    if (elevated.length === 0) {
        previewGrid.innerHTML = `
            <div class="care-callout-card care-callout-success" style="grid-column: 1 / -1;">
                ${statusIconSvg('success')}
                <div>
                    <h4>Routine Preventive Eye Care</h4>
                    <p>No elevated screening signals were observed above threshold. Maintain annual comprehensive eye exams and healthy visual habits.</p>
                </div>
            </div>
        `;
    } else {
        previewGrid.innerHTML = elevated.slice(0, 2).map(item => {
            const calloutClass = item.tier.level === 'danger' ? 'care-callout-danger' : 'care-callout-warning';
            const titleSuffix = item.tier.level === 'danger' ? 'Follow-Up' : 'Monitoring';
            const bodyText = item.tier.level === 'danger'
                ? item.cond.highSummary
                : item.cond.moderateSummary;

            return `
                <div class="care-callout-card ${calloutClass}">
                    ${statusIconSvg(item.tier.level)}
                    <div>
                        <h4>${escapeHtml(item.cond.name)} ${titleSuffix}</h4>
                        <p>${escapeHtml(bodyText)}</p>
                    </div>
                </div>
            `;
        }).join('');
    }
}

function renderEyeResultCard(side, heading, eyeMedia, eyeResults) {
    const probs = CONDITION_META.map(c => eyeResults?.[c.key]?.probability ?? 0);
    const eyeRefer = probs.some(p => p >= 0.50);
    const eyePillClass = eyeRefer ? 'pill-danger-outlined' : 'pill-success-outlined';
    const eyeStatusLabel = eyeRefer ? 'REFER' : 'NORMAL';

    const rowsHtml = CONDITION_META.map(cond => {
        const prob = eyeResults?.[cond.key]?.probability ?? 0;
        const pctWidth = Math.max(2, Math.min(100, prob * 100));
        const tier = getSignalTier(prob);

        return `
            <div class="disease-metric-row">
                <div class="disease-metric-top">
                    <span class="disease-metric-name">${escapeHtml(cond.name)}</span>
                    <div class="disease-metric-right">
                        <span class="pill-badge ${tier.pillClass}">
                            ${statusIconSvg(tier.level)}
                            ${escapeHtml(tier.label)}
                        </span>
                        <span class="disease-metric-pct">${escapeHtml(formatProbability(prob))}</span>
                    </div>
                </div>
                <div class="progress-track" role="progressbar" aria-valuenow="${Math.round(prob * 100)}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(cond.name)} probability">
                    <div class="progress-fill ${tier.level}" style="width: ${pctWidth.toFixed(1)}%;"></div>
                </div>
            </div>
        `;
    }).join('');

    return `
        <article class="card eye-result-card">
            <div class="eye-result-header">
                <div class="eye-result-identity">
                    <button type="button" class="eye-result-thumb-btn" title="Review full ${side === 'left' ? 'Left' : 'Right'} Eye image" aria-label="Review full ${side === 'left' ? 'Left' : 'Right'} Eye image">
                        <img src="${escapeHtml(eyeMedia.dataUrl)}" alt="${escapeHtml(heading)} thumbnail">
                    </button>
                    <div class="eye-result-title">
                        <h3>${escapeHtml(heading)}</h3>
                        <span>${escapeHtml(eyeMedia.name)}</span>
                    </div>
                </div>
                <span class="pill-badge ${eyePillClass}">
                    ${statusIconSvg(eyeRefer ? 'danger' : 'success')}
                    ${eyeStatusLabel}
                </span>
            </div>
            <div class="disease-metrics-list">
                ${rowsHtml}
            </div>
        </article>
    `;
}

export function renderRecommendationsView(session) {
    if (!session) return;

    const { results } = session;
    const isRefer = (results.diagnosis || '').toUpperCase().includes('REFER');

    const pill = document.getElementById('rec-overall-pill');
    pill.className = `pill-badge ${isRefer ? 'pill-danger-outlined' : 'pill-success-outlined'}`;
    pill.innerHTML = `${statusIconSvg(isRefer ? 'danger' : 'success')}<span>Overall Status: ${isRefer ? 'REFER' : 'NORMAL'}</span>`;

    const urgencySub = document.getElementById('rec-urgency-subtitle');
    urgencySub.className = `rec-hero-urgency-label ${isRefer ? 'refer' : 'normal'}`;
    urgencySub.textContent = isRefer ? 'Priority Follow-Up Recommended' : 'Routine Preventive Care';

    const ranked = CONDITION_META.map(cond => {
        const leftProb = results.left_eye?.[cond.key]?.probability ?? 0;
        const rightProb = results.right_eye?.[cond.key]?.probability ?? 0;
        const peak = Math.max(leftProb, rightProb);
        const tier = getSignalTier(peak);
        return { cond, leftProb, rightProb, peak, tier };
    }).sort((a, b) => b.peak - a.peak);

    const elevatedNames = ranked.filter(r => r.peak >= 0.50).map(r => r.cond.name);
    document.getElementById('rec-hero-description').textContent = elevatedNames.length > 0
        ? `Based on elevated screening signals in ${elevatedNames.join(' and ')}, please arrange a comprehensive dilated eye exam with a qualified ophthalmologist.`
        : 'All three screened conditions scored below threshold in both eyes. Maintain regular comprehensive eye examinations and preventive eye care.';

    document.getElementById('rec-conditions-list').innerHTML = ranked.map(item => {
        const { cond, leftProb, rightProb, tier } = item;
        const summary = tier.level === 'danger'
            ? cond.highSummary
            : tier.level === 'warning'
                ? cond.moderateSummary
                : cond.normalSummary;
        const steps = tier.level === 'danger'
            ? cond.highSteps
            : tier.level === 'warning'
                ? cond.moderateSteps
                : cond.normalSteps;

        return `
            <article class="card rec-condition-card">
                <div class="rec-card-top">
                    <div class="rec-card-heading">
                        <span class="rec-status-icon ${tier.level}">${statusIconSvg(tier.level)}</span>
                        <div>
                            <h4>${escapeHtml(cond.name)} — ${escapeHtml(tier.label)}</h4>
                            <div class="rec-card-scores">
                                Left Eye (OS): ${escapeHtml(formatProbability(leftProb))} · Right Eye (OD): ${escapeHtml(formatProbability(rightProb))}
                            </div>
                        </div>
                    </div>
                    <span class="pill-badge ${tier.pillClass}">${escapeHtml(tier.urgency)}</span>
                </div>
                <p class="rec-card-summary">${escapeHtml(summary)}</p>
                <ul class="rec-steps-list">
                    ${steps.map(step => `<li>${escapeHtml(step)}</li>`).join('')}
                </ul>
            </article>
        `;
    }).join('');

    const precautions = Array.isArray(results.precautions) ? results.precautions : [];
    const precautionsCard = document.getElementById('rec-precautions-card');
    const precautionsList = document.getElementById('rec-precautions-list');

    if (precautions.length > 0) {
        precautionsCard.hidden = false;
        precautionsList.innerHTML = precautions.map(item => `
            <li>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>${escapeHtml(item)}</span>
            </li>
        `).join('');
    } else {
        precautionsCard.hidden = true;
    }
}

export function renderDashboardLatestCase(session) {
    const labelEl = document.getElementById('dashboard-case-label');
    const idEl = document.getElementById('dashboard-case-id');
    const leftImg = document.getElementById('dashboard-thumb-left');
    const rightImg = document.getElementById('dashboard-thumb-right');
    const statusEl = document.getElementById('dashboard-case-status');
    const sampleBtn = document.getElementById('dashboard-sample-btn');

    if (!session) {
        labelEl.textContent = 'Sample Fundus Pair';
        idEl.textContent = 'VS-SAMPLE';
        leftImg.src = '/assets/sample-os.png';
        rightImg.src = '/assets/sample-od.jpg';
        statusEl.className = 'pill-badge pill-brand';
        statusEl.textContent = 'Ready to Screen';
        sampleBtn.textContent = 'View Sample Results';
        return;
    }

    const isRefer = (session.results.diagnosis || '').toUpperCase().includes('REFER');
    labelEl.textContent = 'Latest Screening Case';
    idEl.textContent = session.caseId;
    leftImg.src = session.leftEye.dataUrl;
    rightImg.src = session.rightEye.dataUrl;
    statusEl.className = `pill-badge ${isRefer ? 'pill-danger-outlined' : 'pill-success-outlined'}`;
    statusEl.innerHTML = `${statusIconSvg(isRefer ? 'danger' : 'success')}<span>${isRefer ? 'REFER' : 'NORMAL'}</span>`;
    sampleBtn.textContent = 'View Latest Results';
}
