/**
 * SkillProof AI — Bilingual Dictionary (English & Kannada)
 * Focused on Onboarding and Assessment Prompts as specified, while persisting
 * preferred_language across Profile and Settings.
 */

import { STORAGE_KEYS } from './config.js';

export const TRANSLATIONS = {
  en: {
    // Onboarding
    onboarding_badge: 'Learner Onboarding • Step-by-Step Setup',
    onboarding_title: 'Tell us where you are starting from',
    onboarding_subtitle:
      'SkillProof AI never uses your college name, marks, or background to calculate skill scores. This setup only personalizes your starting challenges and learning roadmap.',
    onboarding_display_name: 'Display Name',
    onboarding_education: 'Education Level (Optional)',
    onboarding_skills: 'Current Self-Declared Skills',
    onboarding_role: 'Interested Job Role',
    onboarding_languages: 'Programming Languages Known',
    onboarding_preferred_lang: 'Preferred Language',
    onboarding_goals: 'Learning Goals',
    onboarding_skip: 'Skip Optional Fields',
    onboarding_save: 'Save & Go to Dashboard',
    onboarding_fairness_note:
      'Fairness Guarantee: College name, grades/marks, and demographic background are excluded from all scoring algorithms.',

    // Assessment Prompts & Labels
    assess_center_title: 'Skill Assessment Center',
    assess_center_subtitle:
      'Prove your practical abilities through coding challenges, real-world case studies, voice explanations, and mini-projects.',
    assess_adaptive_title: 'Adaptive Assessment Engine',
    assess_start_btn: 'Start Assessment',
    assess_run_btn: 'Run Tests',
    assess_submit_btn: 'Submit for Evaluation',
    assess_instructions: 'Instructions',
    assess_criteria: 'Evaluation Criteria',
    assess_time_est: 'Estimated Time',
    assess_skill_tested: 'Skill Tested',
    assess_coding_desc: 'Problem Description',
    assess_coding_examples: 'Input / Output Examples',
    assess_coding_constraints: 'Constraints',
    assess_case_prompt:
      'Analyze the scenario below: identify the root cause, explain your approach, propose a concrete fix, and justify your trade-offs.',
    assess_voice_prompt:
      'Record your spoken explanation clearly. Preview your audio before submitting.',
    assess_project_prompt:
      'Submit practical project evidence. Note: an uploaded certificate alone is never treated as proof of practical ability.',
  },
  kn: {
    // Onboarding (Kannada)
    onboarding_badge: 'ಕಲಿಯುವವರ ಪ್ರಾರಂಭಿಕ ಸೆಟಪ್ • ಹಂತ-ಹಂತದ ಮಾರ್ಗದರ್ಶಿ',
    onboarding_title: 'ನಿಮ್ಮ ಕಲಿಕೆಯ ಪ್ರಯಾಣವನ್ನು ತಿಳಿಸಿ',
    onboarding_subtitle:
      'SkillProof AI ನಿಮ್ಮ ಕೌಶಲ್ಯ ಅಂಕಗಳನ್ನು ಲೆಕ್ಕಹಾಕಲು ಕಾಲೇಜು ಹೆಸರು, ಅಂಕಗಳು ಅಥವಾ ಹಿನ್ನೆಲೆಯನ್ನು ಎಂದಿಗೂ ಬಳಸುವುದಿಲ್ಲ. ಇದು ನಿಮ್ಮ ಆರಂಭಿಕ ಸವಾಲುಗಳು ಮತ್ತು ಕಲಿಕಾ ಮಾರ್ಗಸೂಚಿಯನ್ನು ಮಾತ್ರ ವೈಯಕ್ತೀಕರಿಸುತ್ತದೆ.',
    onboarding_display_name: 'ಪ್ರದರ್ಶನ ಹೆಸರು (Display Name)',
    onboarding_education: 'ಶಿಕ್ಷಣ ಮಟ್ಟ (ಐಚ್ಛಿಕ)',
    onboarding_skills: 'ಪ್ರಸ್ತುತ ಸ್ವಯಂ-ಘೋಷಿತ ಕೌಶಲ್ಯಗಳು',
    onboarding_role: 'ಆಸಕ್ತಿಯ ಉದ್ಯೋಗ ಪಾತ್ರ',
    onboarding_languages: 'ತಿಳಿದಿರುವ ಪ್ರೋಗ್ರಾಮಿಂಗ್ ಭಾಷೆಗಳು',
    onboarding_preferred_lang: 'ಆದ್ಯತೆಯ ಭಾಷೆ (Preferred Language)',
    onboarding_goals: 'ಕಲಿಕೆಯ ಗುರಿಗಳು',
    onboarding_skip: 'ಐಚ್ಛಿಕ ಮಾಹಿತಿಯನ್ನು ಬಿಟ್ಟುಬಿಡಿ',
    onboarding_save: 'ಉಳಿಸಿ ಮತ್ತು ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹೋಗಿ',
    onboarding_fairness_note:
      'ನ್ಯಾಯಸಮ್ಮತ ಖಾತರಿ: ಕಾಲೇಜು ಹೆಸರು, ಅಂಕಗಳು ಮತ್ತು ಹಿನ್ನೆಲೆಯನ್ನು ಎಲ್ಲಾ ಮೌಲ್ಯಮಾಪನ ಅಂಕಗಳಿಂದ ಹೊರಗಿಡಲಾಗಿದೆ.',

    // Assessment Prompts & Labels (Kannada)
    assess_center_title: 'ಕೌಶಲ್ಯ ಮೌಲ್ಯಮಾಪನ ಕೇಂದ್ರ (Skill Assessment Center)',
    assess_center_subtitle:
      'ಕೋಡಿಂಗ್ ಸವಾಲುಗಳು, ನೈಜ ಪ್ರಕರಣ ಅಧ್ಯಯನಗಳು, ಧ್ವನಿ ವಿವರಣೆಗಳು ಮತ್ತು ಮಿನಿ-ಪ್ರಾಜೆಕ್ಟ್‌ಗಳ ಮೂಲಕ ನಿಮ್ಮ ಪ್ರಾಯೋಗಿಕ ಸಾಮರ್ಥ್ಯವನ್ನು ಸಾಬೀತುಪಡಿಸಿ.',
    assess_adaptive_title: 'ಅಡಾಪ್ಟಿವ್ ಮೌಲ್ಯಮಾಪನ ಎಂಜಿನ್',
    assess_start_btn: 'ಮೌಲ್ಯಮಾಪನ ಪ್ರಾರಂಭಿಸಿ',
    assess_run_btn: 'ಪರೀಕ್ಷೆಗಳನ್ನು ಚಲಾಯಿಸಿ',
    assess_submit_btn: 'ಮೌಲ್ಯಮಾಪನಕ್ಕೆ ಸಲ್ಲಿಸಿ',
    assess_instructions: 'ಸೂಚನೆಗಳು',
    assess_criteria: 'ಮೌಲ್ಯಮಾಪನ ಮಾನದಂಡಗಳು',
    assess_time_est: 'ಅಂದಾಜು ಸಮಯ',
    assess_skill_tested: 'ಪರೀಕ್ಷಿಸಲಾಗುವ ಕೌಶಲ್ಯ',
    assess_coding_desc: 'ಸಮಸ್ಯೆಯ ವಿವರಣೆ',
    assess_coding_examples: 'ಇನ್‌ಪುಟ್ / ಔಟ್‌ಪುಟ್ ಉದಾಹರಣೆಗಳು',
    assess_coding_constraints: 'ನಿರ್ಬಂಧಗಳು (Constraints)',
    assess_case_prompt:
      'ಕೆಳಗಿನ ಸನ್ನಿವೇಶವನ್ನು ವಿಶ್ಲೇಷಿಸಿ: ಮೂಲ ಕಾರಣವನ್ನು ಗುರುತಿಸಿ, ನಿಮ್ಮ ವಿಧಾನವನ್ನು ವಿವರಿಸಿ, ಪರಿಹಾರವನ್ನು ಸೂಚಿಸಿ ಮತ್ತು ನಿಮ್ಮ ನಿರ್ಧಾರಗಳನ್ನು ಸಮರ್ಥಿಸಿ.',
    assess_voice_prompt:
      'ನಿಮ್ಮ ಧ್ವನಿ ವಿವರಣೆಯನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ರೆಕಾರ್ಡ್ ಮಾಡಿ. ಸಲ್ಲಿಸುವ ಮೊದಲು ಆಡಿಯೋವನ್ನು ಪರಿಶೀಲಿಸಿ.',
    assess_project_prompt:
      'ಪ್ರಾಯೋಗಿಕ ಪ್ರಾಜೆಕ್ಟ್ ಪುರಾವೆಯನ್ನು ಸಲ್ಲಿಸಿ. ಗಮನಿಸಿ: ಕೇವಲ ಪ್ರಮಾಣಪತ್ರವನ್ನು ಪ್ರಾಯೋಗಿಕ ಸಾಮರ್ಥ್ಯದ ಪುರಾವೆಯಾಗಿ ಪರಿಗಣಿಸಲಾಗುವುದಿಲ್ಲ.',
  },
};

export function getPreferredLanguage() {
  const stored = localStorage.getItem(STORAGE_KEYS.LANG);
  return stored === 'kn' ? 'kn' : 'en';
}

export function setPreferredLanguage(lang) {
  const normalized = lang === 'kn' ? 'kn' : 'en';
  localStorage.setItem(STORAGE_KEYS.LANG, normalized);
  return normalized;
}

export function t(key, lang = getPreferredLanguage()) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  return dict[key] || TRANSLATIONS.en[key] || key;
}

export function applyTranslations(root = document, lang = getPreferredLanguage()) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) {
      el.textContent = t(key, lang);
    }
  });
}
