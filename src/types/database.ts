export type VisaType = 'H-2A' | 'H-2B';

export type ApplicationStatus =
  | 'ignored'
  | 'queued'
  | 'ready'
  | 'applied'
  | 'responded'
  | 'interview'
  | 'rejected';

export interface WorkExperienceItem {
  role: string;
  company: string;
  location: string;
  start_date: string;
  end_date: string;
  highlights: string[];
}

export interface EducationItem {
  degree: string;
  institution: string;
  year: string;
}

export interface CandidateProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  passport_status: 'valid' | 'in_progress' | 'none';
  preferred_visas: VisaType[];
  english_level: string;
  drivers_license: string | null;
  summary_base: string | null;
  work_experience: WorkExperienceItem[];
  education: EducationItem[];
  skills: string[];
  certifications: string[];
  cover_letter_notes: string | null;
}

export interface H2Job {
  id: string;
  case_number: string;
  visa_type: VisaType;
  title: string;
  employer_name: string;
  employer_h2_history_count: number;
  address: string | null;
  city: string | null;
  state: string | null;
  hourly_wage: number | null;
  weekly_hours: number;
  published_at: string | null;
  start_date: string | null;
  end_date: string | null;
  housing_info: string | null;
  description: string | null;
  requirements: string | null;
  red_flags: string[];
  contact_email: string | null;
  contact_phone: string | null;
  apply_url: string | null;
  created_at: string;
}

export interface TailoredCv {
  full_name: string;
  contact_line: string;
  professional_summary: string;
  core_skills: string[];
  experience: Array<{
    role: string;
    company: string;
    location: string;
    period: string;
    bullets: string[];
  }>;
  certifications_and_licenses: string[];
  languages: string;
}

export interface UserApplication {
  id: string;
  user_id: string;
  job_id: string;
  status: ApplicationStatus;
  match_score: number | null;
  tailored_cv_json: TailoredCv | null;
  cover_letter: string | null;
  email_subject: string | null;
  pdf_path: string | null;
  notes: string | null;
  interview_date: string | null;
  applied_at: string | null;
}