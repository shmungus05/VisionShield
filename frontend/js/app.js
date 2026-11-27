import {
    VIEW_META,
    appState,
    formatDisplayDate,
    formatFileSize,
    generateCaseId,
    savePreferences
} from './state.js';
import {
    renderDashboardLatestCase,
    renderRecommendationsView,
    renderResultsView
} from './components.js';

const MAX_UPLOAD_BYTES = 16 * 1024 * 1024;
let toastTimer = null;

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('visible');
    }, 3000);
}

function showUploadError(message) {
    const banner = document.getElementById('upload-error-banner');
    document.getElementById('upload-error-text').textContent = message;
    banner.classList.add('visible');
}

function clearUploadError() {
    document.getElementById('upload-error-banner').classList.remove('visible');
}

function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
    document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', 'false');
}

function openMobileSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-backdrop').classList.add('open');
    document.getElementById('mobile-menu-btn').setAttribute('aria-expanded', 'true');
}

export function navigateTo(viewName) {
    if (!VIEW_META[viewName]) return;
    if (viewName === 'recommendations' && !appState.latestSession) {
        viewName = 'results';
    }

    appState.currentView = viewName;

    document.querySelectorAll('.view-panel').forEach(panel => {
        panel.classList.toggle('active', panel.id === `view-${viewName}`);
    });

    const meta = VIEW_META[viewName];
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.nav === meta.nav);
    });

    const titleEl = document.getElementById('topbar-title');
    const subEl = document.getElementById('topbar-subtitle');
    titleEl.textContent = meta.title;

    if (viewName === 'results' && appState.latestSession) {
        subEl.textContent = `Case ${appState.latestSession.caseId} · Bilateral Fundus Screening Report`;
    } else if (viewName === 'recommendations' && appState.latestSession) {
        subEl.textContent = `General guidance and recommended next steps for Case ${appState.latestSession.caseId}`;
    } else {
        subEl.textContent = meta.subtitle;
    }

    if (viewName === 'results') {
        renderResultsView(appState.latestSession, openImageReviewModal);
    } else if (viewName === 'recommendations') {
        renderRecommendationsView(appState.latestSession);
    } else if (viewName === 'settings') {
        checkBackendHealth();
    }

    closeMobileSidebar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateProfileDisplay() {
    const { practitionerName, practitionerRole, precision } = appState.preferences;
    document.getElementById('profile-name').textContent = practitionerName;
    document.getElementById('profile-role').textContent = practitionerRole;
    document.getElementById('setting-practitioner-name').value = practitionerName;
    document.getElementById('setting-practitioner-role').value = practitionerRole;
    document.getElementById('setting-precision').value = String(precision);
}

function updateEyeUploadUI(side) {
    const upload = appState.uploads[side];
    const dropzone = document.getElementById(`${side}-dropzone`);
    const emptyState = document.getElementById(`${side}-empty-state`);
    const previewImg = document.getElementById(`${side}-preview-img`);
    const statusPill = document.getElementById(`${side}-status-pill`);
    const metaBar = document.getElementById(`${side}-meta-bar`);
    const fileNameEl = document.getElementById(`${side}-file-name`);
    const fileDetailsEl = document.getElementById(`${side}-file-details`);
    const replaceLabel = document.getElementById(`${side}-replace-label`);
    const removeBtn = document.getElementById(`${side}-remove-btn`);

    if (upload) {
        dropzone.classList.add('has-file');
        emptyState.hidden = true;
        previewImg.hidden = false;
        previewImg.src = upload.dataUrl;

        statusPill.className = 'pill-badge pill-success';
        statusPill.innerHTML = '✓ Uploaded';

        metaBar.classList.remove('empty');
        fileNameEl.textContent = upload.name;
        const dims = upload.width && upload.height ? ` · ${upload.width} × ${upload.height} px` : '';
        fileDetailsEl.textContent = `${formatFileSize(upload.sizeBytes)}${dims}`;

        replaceLabel.textContent = 'Replace';
        removeBtn.hidden = false;
    } else {
        dropzone.classList.remove('has-file');
        emptyState.hidden = false;
        previewImg.hidden = true;
        previewImg.removeAttribute('src');

        statusPill.className = 'pill-badge pill-neutral';
        statusPill.textContent = 'Pending Upload';

        metaBar.classList.add('empty');
        fileNameEl.textContent = 'No file selected';
        fileDetailsEl.textContent = 'Max 16 MB · JPG, JPEG, PNG';

        replaceLabel.textContent = 'Select File';
        removeBtn.hidden = true;
    }

    const readyCount = (appState.uploads.left ? 1 : 0) + (appState.uploads.right ? 1 : 0);
    const readyPill = document.getElementById('eyes-ready-pill');
    if (readyCount === 2) {
        readyPill.className = 'pill-badge pill-success';
        readyPill.textContent = '✓ 2 of 2 Eyes Ready';
    } else {
        readyPill.className = 'pill-badge pill-neutral';
        readyPill.textContent = `${readyCount} of 2 Eyes Ready`;
    }

    document.getElementById('analyze-btn').disabled = readyCount < 2;
}

function readImageFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read the selected image file.'));
        reader.onload = () => {
            const dataUrl = reader.result;
            const img = new Image();
            img.onload = () => {
                resolve({
                    file,
                    dataUrl,
                    name: file.name || 'fundus.jpg',
                    sizeBytes: file.size,
                    width: img.naturalWidth,
                    height: img.naturalHeight
                });
            };
            img.onerror = () => reject(new Error('The selected file does not appear to be a valid image.'));
            img.src = dataUrl;
        };
        reader.readAsDataURL(file);
    });
}

async function handleSelectedFile(file, side) {
    clearUploadError();

    if (!file) return;

    const validExtension = /\.(jpe?g|png|webp|bmp|tiff?)$/i.test(file.name || '');
    if (!file.type.startsWith('image/') && !validExtension) {
        showUploadError(`"${file.name}" is not a supported image format. Please choose a JPG, JPEG, or PNG fundus photograph.`);
        return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
        showUploadError(`"${file.name}" exceeds the 16 MB upload limit.`);
        return;
    }

    try {
        const media = await readImageFile(file);
        appState.uploads[side] = media;
        updateEyeUploadUI(side);
    } catch (err) {
        showUploadError(err.message);
    }
}

function clearEyeUpload(side) {
    clearUploadError();
    appState.uploads[side] = null;
    document.getElementById(`${side}-eye-input`).value = '';
    updateEyeUploadUI(side);
}

function setupEyeUploader(side) {
    const input = document.getElementById(`${side}-eye-input`);
    const dropzone = document.getElementById(`${side}-dropzone`);
    const card = document.getElementById(`${side}-upload-card`);
    const replaceBtn = document.getElementById(`${side}-replace-btn`);
    const removeBtn = document.getElementById(`${side}-remove-btn`);

    input.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (file) handleSelectedFile(file, side);
    });

    dropzone.addEventListener('click', () => {
        if (!appState.uploads[side]) {
            input.click();
        }
    });

    dropzone.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !appState.uploads[side]) {
            e.preventDefault();
            input.click();
        }
    });

    replaceBtn.addEventListener('click', () => input.click());
    removeBtn.addEventListener('click', () => clearEyeUpload(side));

    card.addEventListener('dragover', (e) => {
        e.preventDefault();
        card.classList.add('drag-over');
    });

    card.addEventListener('dragleave', (e) => {
        if (!card.contains(e.relatedTarget)) {
            card.classList.remove('drag-over');
        }
    });

    card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('drag-over');
        const file = e.dataTransfer?.files?.[0];
        if (file) handleSelectedFile(file, side);
    });
}

async function loadSamplePairIntoUploads() {
    clearUploadError();
    const [leftResp, rightResp] = await Promise.all([
        fetch('/assets/sample-os.png'),
        fetch('/assets/sample-od.jpg')
    ]);
    if (!leftResp.ok || !rightResp.ok) {
        throw new Error('Sample fundus images could not be loaded.');
    }

    const [leftBlob, rightBlob] = await Promise.all([leftResp.blob(), rightResp.blob()]);
    const leftFile = new File([leftBlob], 'OS_sample_fundus.png', { type: leftBlob.type || 'image/png' });
    const rightFile = new File([rightBlob], 'OD_sample_fundus.jpg', { type: rightBlob.type || 'image/jpeg' });

    const [leftMedia, rightMedia] = await Promise.all([
        readImageFile(leftFile),
        readImageFile(rightFile)
    ]);

    appState.uploads.left = leftMedia;
    appState.uploads.right = rightMedia;
    updateEyeUploadUI('left');
    updateEyeUploadUI('right');
}

async function prepareUploadBlob(media) {
    // Keep total bilateral POST well below Vercel's 4.5 MB serverless payload limit
    const MAX_DIM = 768;
    const MAX_BYTES = 1.5 * 1024 * 1024;
    if (media.sizeBytes <= MAX_BYTES && media.width <= MAX_DIM && media.height <= MAX_DIM) {
        return media.file;
    }

    const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Failed to prepare image for upload.'));
        image.src = media.dataUrl;
    });

    const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
    const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.90));
    return blob || media.file;
}

async function runAnalysis() {
    if (!appState.uploads.left || !appState.uploads.right) {
        showUploadError('Please upload both Left Eye (OS) and Right Eye (OD) images before running analysis.');
        return;
    }

    clearUploadError();

    // Populate AI Analysis loading screen with real image previews & filenames
    document.getElementById('analysis-left-thumb').src = appState.uploads.left.dataUrl;
    document.getElementById('analysis-left-name').textContent = appState.uploads.left.name;
    document.getElementById('analysis-right-thumb').src = appState.uploads.right.dataUrl;
    document.getElementById('analysis-right-name').textContent = appState.uploads.right.name;

    navigateTo('analysis');

    const controller = new AbortController();
    appState.abortController = controller;

    try {
        const [leftBlob, rightBlob] = await Promise.all([
            prepareUploadBlob(appState.uploads.left),
            prepareUploadBlob(appState.uploads.right)
        ]);

        const formData = new FormData();
        formData.append('left_eye', leftBlob, appState.uploads.left.name);
        formData.append('right_eye', rightBlob, appState.uploads.right.name);

        const response = await fetch('/api/analyze', {
            method: 'POST',
            body: formData,
            signal: controller.signal
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.error || `Server returned status ${response.status}`);
        }

        const session = {
            caseId: generateCaseId(),
            timestamp: new Date(),
            leftEye: { ...appState.uploads.left },
            rightEye: { ...appState.uploads.right },
            results: data
        };

        appState.latestSession = session;
        updateSidebarResultsBadge(session);
        renderDashboardLatestCase(session);
        navigateTo('results');
        showToast('Bilateral retinal screening completed.');
    } catch (err) {
        if (err.name === 'AbortError') {
            navigateTo('screening');
            showToast('Screening cancelled.');
            return;
        }
        navigateTo('screening');
        showUploadError(err.message || 'Analysis failed. Please verify the backend server is running and try again.');
    } finally {
        appState.abortController = null;
    }
}

function updateSidebarResultsBadge(session) {
    const badge = document.getElementById('nav-results-badge');
    if (!session) {
        badge.hidden = true;
        badge.textContent = '';
        badge.className = 'nav-badge';
        return;
    }
    const isRefer = (session.results.diagnosis || '').toUpperCase().includes('REFER');
    badge.hidden = false;
    badge.textContent = isRefer ? 'REFER' : 'NORMAL';
    badge.className = `nav-badge ${isRefer ? 'refer' : 'normal'}`;
}

function startNewScreening() {
    clearEyeUpload('left');
    clearEyeUpload('right');
    navigateTo('screening');
}

async function handleSampleAction() {
    if (appState.latestSession) {
        navigateTo('results');
        return;
    }
    try {
        await loadSamplePairIntoUploads();
        await runAnalysis();
    } catch (err) {
        navigateTo('screening');
        showUploadError(err.message);
    }
}

function openImageReviewModal() {
    const session = appState.latestSession;
    if (!session) return;

    document.getElementById('modal-left-img').src = session.leftEye.dataUrl;
    document.getElementById('modal-left-meta').textContent =
        `${session.leftEye.name} · ${formatDisplayDate(session.timestamp)}`;

    document.getElementById('modal-right-img').src = session.rightEye.dataUrl;
    document.getElementById('modal-right-meta').textContent =
        `${session.rightEye.name} · ${formatDisplayDate(session.timestamp)}`;

    document.getElementById('image-review-modal').classList.add('open');
}

function closeImageReviewModal() {
    document.getElementById('image-review-modal').classList.remove('open');
}

async function checkBackendHealth() {
    const pill = document.getElementById('health-status-pill');
    const countEl = document.getElementById('health-models-count');

    pill.className = 'pill-badge pill-neutral';
    pill.textContent = 'Checking...';

    try {
        const resp = await fetch('/api/health');
        const data = await resp.json();
        if (!resp.ok) throw new Error('Unhealthy');

        pill.className = 'pill-badge pill-success';
        pill.textContent = `● ${data.status || 'healthy'}`;
        countEl.textContent = `${data.models_loaded ?? 0} / 3 Active`;
    } catch {
        pill.className = 'pill-badge pill-danger';
        pill.textContent = 'Offline / Unreachable';
        countEl.textContent = '0 / 3';
    }
}

function bindEvents() {
    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', () => navigateTo(btn.dataset.nav));
    });

    document.querySelectorAll('[data-nav-link]').forEach(btn => {
        btn.addEventListener('click', () => navigateTo(btn.dataset.navLink));
    });

    document.querySelectorAll('[data-action="go-screening"]').forEach(btn => {
        btn.addEventListener('click', () => navigateTo('screening'));
    });

    document.querySelectorAll('[data-action="new-screening"]').forEach(btn => {
        btn.addEventListener('click', startNewScreening);
    });

    // Mobile sidebar drawer
    document.getElementById('mobile-menu-btn').addEventListener('click', openMobileSidebar);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

    // Dashboard & Empty Results sample actions
    document.getElementById('dashboard-sample-btn').addEventListener('click', handleSampleAction);
    document.getElementById('results-empty-sample-btn').addEventListener('click', async () => {
        try {
            await loadSamplePairIntoUploads();
            await runAnalysis();
        } catch (err) {
            navigateTo('screening');
            showUploadError(err.message);
        }
    });

    // Upload screen controls
    setupEyeUploader('left');
    setupEyeUploader('right');
    document.getElementById('upload-error-close').addEventListener('click', clearUploadError);
    document.getElementById('load-sample-pair-btn').addEventListener('click', async () => {
        try {
            await loadSamplePairIntoUploads();
            showToast('Sample bilateral fundus images loaded.');
        } catch (err) {
            showUploadError(err.message);
        }
    });
    document.getElementById('analyze-btn').addEventListener('click', runAnalysis);

    // Analysis screen cancel
    document.getElementById('cancel-analysis-btn').addEventListener('click', () => {
        if (appState.abortController) {
            appState.abortController.abort();
        } else {
            navigateTo('screening');
        }
    });

    // Results & Recommendations navigation
    document.getElementById('view-recommendations-btn').addEventListener('click', () => {
        navigateTo('recommendations');
    });
    document.getElementById('open-full-guidance-btn').addEventListener('click', () => {
        navigateTo('recommendations');
    });
    document.getElementById('back-to-results-btn').addEventListener('click', () => {
        navigateTo('results');
    });

    // Image Review Modal
    document.getElementById('review-images-btn').addEventListener('click', openImageReviewModal);
    document.getElementById('close-modal-btn').addEventListener('click', closeImageReviewModal);
    document.getElementById('image-review-modal').addEventListener('click', (e) => {
        if (e.target.id === 'image-review-modal') closeImageReviewModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeImageReviewModal();
    });

    // Settings
    document.getElementById('refresh-health-btn').addEventListener('click', checkBackendHealth);
    document.getElementById('settings-form').addEventListener('submit', (e) => {
        e.preventDefault();
        appState.preferences = {
            practitionerName: document.getElementById('setting-practitioner-name').value.trim() || 'Dr. Elena Vance',
            practitionerRole: document.getElementById('setting-practitioner-role').value.trim() || 'Ophthalmology Research',
            precision: document.getElementById('setting-precision').value === '0' ? 0 : 1
        };
        savePreferences(appState.preferences);
        updateProfileDisplay();
        if (appState.latestSession) {
            renderResultsView(appState.latestSession, openImageReviewModal);
            renderRecommendationsView(appState.latestSession);
        }
        showToast('Preferences saved.');
    });

    document.getElementById('clear-session-btn').addEventListener('click', () => {
        appState.latestSession = null;
        clearEyeUpload('left');
        clearEyeUpload('right');
        updateSidebarResultsBadge(null);
        renderDashboardLatestCase(null);
        showToast('Current screening session cleared.');
    });
}

document.addEventListener('DOMContentLoaded', () => {
    updateProfileDisplay();
    updateEyeUploadUI('left');
    updateEyeUploadUI('right');
    renderDashboardLatestCase(null);
    bindEvents();
});
