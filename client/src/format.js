export const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value ?? 0);
export const date = (value) => (value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
export const dateTime = (value) => (value ? new Date(value).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const words = (value) => {
  const text = String(value ?? '').replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
export const STAGES = { SOURCING: 'Sourcing', SCREENING: 'Blind screening', INTERVIEW: 'Interviews', CALIBRATION: 'Calibration', OFFER: 'Offer', HIRED: 'Hired', REJECTED: 'Not selected', WITHDRAWN: 'Withdrawn' };
export const POSITIONS = { RECRUITER: 'Recruiter', HIRING_MANAGER: 'Hiring manager', INTERVIEWER: 'Interviewer' };
export const OFFER_STATUS = { PENDING: 'Waiting for approval', APPROVED: 'Ready to send', SENT: 'Waiting for signature', COUNTERED: 'Candidate replied', ACCEPTED: 'Signed', DECLINED: 'Declined', REPLACED: 'Replaced' };
export const SCORE_WORDS = ['', 'Not shown', 'Partly shown', 'Clearly shown', 'Shown with real depth'];
