import { ATTEMPT_STATUS } from '../utils/constants.js';

/** Result-release rules: a student only sees scores once evaluation is complete AND the release setting allows it. */
export function canViewResult(attempt, exam, now = new Date()) {
  if (attempt.status !== ATTEMPT_STATUS.EVALUATED) return false;
  switch (exam.resultRelease) {
    case 'immediate':
      return true;
    case 'after_end':
      return now > new Date(exam.endDate);
    case 'manual':
      return Boolean(exam.resultsReleased);
    default:
      return false;
  }
}

export function examPhase(exam, now = new Date()) {
  if (now < new Date(exam.startDate)) return 'upcoming';
  if (now > new Date(exam.endDate)) return 'ended';
  return 'live';
}

export function examStatus(exam, now = new Date()) {
  if (!exam.isPublished) return 'draft';
  return examPhase(exam, now);
}
