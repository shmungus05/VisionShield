export const CONDITION_META = [
    {
        key: 'dr',
        name: 'Diabetic Retinopathy',
        shortName: 'Diabetic Retinopathy',
        code: 'DR',
        highSummary: 'Elevated retinal vascular patterns associated with diabetic retinopathy were detected. Prompt dilated retinal examination is recommended.',
        moderateSummary: 'A moderate screening signal was observed. Professional retinal examination is advised to assess retinal blood vessels directly.',
        normalSummary: 'No elevated screening signal for diabetic retinopathy was detected in either eye. Continue routine preventive eye care.',
        highSteps: [
            'Schedule a comprehensive dilated fundus examination with an ophthalmologist or retina specialist.',
            'Share routine HbA1c, blood pressure, and lipid management records with your eye care provider.'
        ],
        moderateSteps: [
            'Include a dilated retinal exam during your upcoming eye care visit.',
            'Maintain routine blood glucose, blood pressure, and lipid monitoring with your primary care physician.'
        ],
        normalSteps: [
            'Continue annual comprehensive dilated eye exams, especially if managing diabetes.'
        ]
    },
    {
        key: 'amd',
        name: 'Age-related Macular Degeneration',
        shortName: 'AMD',
        code: 'AMD',
        highSummary: 'Elevated macular screening signals consistent with drusen or pigmentary variations were observed. Timely specialist assessment is recommended.',
        moderateSummary: 'A moderate macular screening signal was observed. Consider scheduling an OCT and dilated macular evaluation.',
        normalSummary: 'No elevated screening signal for AMD was detected in either eye. Continue standard preventive eye care and annual checkups.',
        highSteps: [
            'Arrange a dilated macular exam and optical coherence tomography (OCT) with an ophthalmologist.',
            'Discuss Amsler grid self-monitoring and AREDS2 nutritional guidance if clinically appropriate.'
        ],
        moderateSteps: [
            'Discuss this macular screening estimate at your next optometry or ophthalmology visit.',
            'Protect eyes from UV light and monitor for central vision distortion.'
        ],
        normalSteps: [
            'Maintain annual eye examinations and UV-protective eyewear habits.'
        ]
    },
    {
        key: 'glaucoma',
        name: 'Glaucoma',
        shortName: 'Glaucoma',
        code: 'Glaucoma',
        highSummary: 'Elevated screening signals for optic nerve head patterns associated with glaucoma were observed. Early evaluation helps preserve peripheral vision.',
        moderateSummary: 'A moderate optic nerve head screening signal was observed. Intraocular pressure and optic disc evaluation are advised.',
        normalSummary: 'No elevated screening signal for glaucoma was detected in either eye. Continue routine eye pressure checks during regular exams.',
        highSteps: [
            'Schedule an appointment with an ophthalmologist or optometrist for intraocular pressure (IOP) testing and optical coherence tomography (OCT).',
            'Bring these screening images and any family history of glaucoma to your appointment.'
        ],
        moderateSteps: [
            'Schedule a routine eye exam including intraocular pressure (IOP) and visual field screening.',
            'Note any family history of glaucoma when speaking with your eye care provider.'
        ],
        normalSteps: [
            'Include routine intraocular pressure checks as part of periodic eye care.'
        ]
    }
];

export const VIEW_META = {
    dashboard: {
        nav: 'dashboard',
        title: 'Dashboard',
        subtitle: 'AI-assisted bilateral retinal fundus screening overview'
    },
    screening: {
        nav: 'screening',
        title: 'New Screening',
        subtitle: 'Upload bilateral retinal fundus photographs for AI evaluation'
    },
    analysis: {
        nav: 'screening',
        title: 'AI Analysis',
        subtitle: 'Evaluating bilateral retinal fundus photographs'
    },
    results: {
        nav: 'results',
        title: 'Screening Results',
        subtitle: 'Bilateral Fundus Screening Report'
    },
    recommendations: {
        nav: 'results',
        title: 'Care Recommendations',
        subtitle: 'General guidance and recommended next steps'
    },
    about: {
        nav: 'about',
        title: 'About Vision Shield',
        subtitle: 'Platform overview, AI screening workflow, privacy, and limitations'
    },
    settings: {
        nav: 'settings',
        title: 'Settings',
        subtitle: 'Server health status, display preferences, and session controls'
    }
};

const PREFS_KEY = 'visionshield_preferences_v1';

export function loadPreferences() {
    const defaults = {
        practitionerName: 'Dr. Elena Vance',
        practitionerRole: 'Ophthalmology Research',
        precision: 1
    };
    try {
        const raw = localStorage.getItem(PREFS_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
            practitionerName: typeof parsed.practitionerName === 'string' && parsed.practitionerName.trim()
                ? parsed.practitionerName.trim()
                : defaults.practitionerName,
            practitionerRole: typeof parsed.practitionerRole === 'string' && parsed.practitionerRole.trim()
                ? parsed.practitionerRole.trim()
                : defaults.practitionerRole,
            precision: parsed.precision === 0 ? 0 : 1
        };
    } catch {
        return defaults;
    }
}

export function savePreferences(prefs) {
    try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
        // Ignore storage quota errors
    }
}

export const appState = {
    currentView: 'dashboard',
    uploads: {
        left: null,  // { file, dataUrl, name, sizeBytes, width, height }
        right: null
    },
    latestSession: null, // { caseId, timestamp, leftEye, rightEye, results }
    abortController: null,
    preferences: loadPreferences()
};

/**
 * Maps a probability [0, 1] to clinical signal tier matching backend thresholds (0.50 / 0.75).
 */
export function getSignalTier(probability) {
    if (probability >= 0.75) {
        return {
            level: 'danger',
            label: 'High Signal',
            shortLabel: 'High signal',
            urgency: 'Prompt Specialist Evaluation',
            pillClass: 'pill-danger',
            icon: '!'
        };
    }
    if (probability >= 0.50) {
        return {
            level: 'warning',
            label: 'Moderate Signal',
            shortLabel: 'Moderate signal',
            urgency: 'Follow-Up Recommended',
            pillClass: 'pill-warning',
            icon: '⚠'
        };
    }
    return {
        level: 'success',
        label: 'Below Threshold',
        shortLabel: 'Below threshold',
        urgency: 'Routine Care',
        pillClass: 'pill-success',
        icon: '✓'
    };
}

export function formatProbability(probability, precision = appState.preferences.precision) {
    const pct = Math.max(0, Math.min(100, probability * 100));
    return `${pct.toFixed(precision)}%`;
}

export function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function generateCaseId() {
    const now = new Date();
    const year = now.getFullYear();
    const suffix = String(Math.floor(1000 + Math.random() * 9000));
    return `VS-${year}-${suffix}`;
}

export function formatDisplayDate(date) {
    return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    }).format(date);
}

export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
