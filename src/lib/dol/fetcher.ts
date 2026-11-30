import AdmZip from 'adm-zip';

export type VisaType = 'H-2A' | 'H-2B';

export interface NormalizedH2Job {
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
}

export interface FetchResult {
  jobs: NormalizedH2Job[];
  errors: string[];
}

type JsonObject = Record<string, unknown>;

const DEFAULT_H2A_FEED = process.env.DOL_H2A_FEED_URL ?? '';
const DEFAULT_H2B_FEED = process.env.DOL_H2B_FEED_URL ?? '';

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getNestedObject(obj: JsonObject, key: string): JsonObject | null {
  const val = obj[key];
  return isJsonObject(val) ? val : null;
}

function pickString(sources: Array<JsonObject | null>, keys: string[]): string | null {
  for (const source of sources) {
    if (!source) continue;
    for (const key of keys) {
      const val = source[key];
      if (typeof val === 'string' && val.trim().length > 0) {
        return val.trim();
      }
      if (typeof val === 'number' && Number.isFinite(val)) {
        return String(val);
      }
    }
  }
  return null;
}

function parseDateIso(value: string | null): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().split('T')[0];
}

function parseNumber(value: string | null): number | null {
  if (!value) return null;
  const cleaned = value.replace(/[^0-9.]/g, '');
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

function detectRedFlags(description: string | null, requirements: string | null): string[] {
  const text = `${description ?? ''} ${requirements ?? ''}`.toLowerCase();
  const flags: string[] = [];

  if (/\bcdl\b|commercial driver/i.test(text)) {
    flags.push('Exige CDL (CNH comercial EUA)');
  }
  if (/in-country only|already in the u\.?s\.?|transfer only/i.test(text)) {
    flags.push('Restrição In-Country Only');
  }
  if (/\b(6|12)\s+months?\s+(of\s+)?experience\b/i.test(text)) {
    flags.push('Exige 6+ meses de experiência');
  }
  if (/drug\s+test|background\s+check/i.test(text)) {
    flags.push('Exige Drug Test / Background Check');
  }

  return flags;
}

function isValidH2Case(caseNumber: string, expectedVisa: VisaType): boolean {
  const upper = caseNumber.toUpperCase().trim();
  if (expectedVisa === 'H-2A') {
    return upper.startsWith('H-300') || upper.includes('H-2A');
  }
  return upper.startsWith('H-400') || upper.includes('H-2B');
}

async function extractJsonFromResponse(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  const buffer = Buffer.from(await response.arrayBuffer());

  const isZip =
    contentType.includes('zip') ||
    (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b);

  if (isZip) {
    const zip = new AdmZip(buffer);
    const jsonEntry = zip
      .getEntries()
      .find((entry) => entry.entryName.toLowerCase().endsWith('.json'));

    if (!jsonEntry) {
      throw new Error('Arquivo ZIP do DOL não contém nenhum arquivo .json.');
    }

    return JSON.parse(jsonEntry.getData().toString('utf-8'));
  }

  return JSON.parse(buffer.toString('utf-8'));
}

async function fetchFeed(url: string, visaType: VisaType): Promise<NormalizedH2Job[]> {
  if (!url) {
    throw new Error(`URL do feed ${visaType} não configurada no .env.local.`);
  }

  const response = await fetch(url, {
    headers: { Accept: 'application/zip, application/json' },
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Falha ao baixar feed ${visaType} (HTTP ${response.status}): ${url}`);
  }

  const payload = await extractJsonFromResponse(response);
  const records = Array.isArray(payload) ? payload.filter(isJsonObject) : [];

  const todayIso = new Date().toISOString().split('T')[0];
  const normalized: NormalizedH2Job[] = [];

  for (const raw of records) {
    const jobOrder = getNestedObject(raw, 'jobOrder');
    const sources: Array<JsonObject | null> = [raw, jobOrder];

    const caseNumber = pickString(sources, ['caseNumber', 'CASE_NUMBER']);
    const employerName = pickString(sources, [
      'empBusinessName',
      'empTradeName',
      'employerName',
      'EMPLOYER_NAME',
    ]);
    const title = pickString(sources, [
      'tempneedJobtitle',
      'jobTitle',
      'tempneedSocTitle',
      'JOB_TITLE',
    ]);

    if (!caseNumber || !employerName || !title) continue;
    if (!isValidH2Case(caseNumber, visaType)) continue;

    const endDate = parseDateIso(
      pickString(sources, ['tempneedEnd', 'jobEndDate', 'EMPLOYMENT_END_DATE'])
    );
    if (endDate && endDate < todayIso) continue;

    const startDate = parseDateIso(
      pickString(sources, ['tempneedStart', 'jobBeginDate', 'EMPLOYMENT_BEGIN_DATE'])
    );
    const publishedAt = parseDateIso(
      pickString(sources, ['dateSubmitted', 'caseReceivedDate', 'datePosted', 'DATE_POSTED'])
    );

    const description = pickString(sources, [
      'jobDuties',
      'tempneedDescription',
      'JOB_DUTIES',
    ]);
    const requirements = pickString(sources, [
      'jobSpecialRequirements',
      'specialRequirements',
      'SPECIAL_REQUIREMENTS',
    ]);

    const hourlyWage = parseNumber(
      pickString(sources, [
        'jobWageOffer',
        'wageFrom',
        'wageRateOfPayFrom',
        'BASIC_RATE_OF_PAY',
      ])
    );
    const weeklyHours = Math.round(
      parseNumber(
        pickString(sources, ['jobHoursTotal', 'hoursPerWeek', 'HOURS_PER_WEEK'])
      ) ?? 40
    );

    const housingInfo =
      pickString(sources, [
        'housingAddr1',
        'housingAddress',
        'housingType',
        'HOUSING_INFO',
      ]) ?? (visaType === 'H-2A' ? 'Moradia obrigatória fornecida pelo empregador (H-2A)' : null);

    normalized.push({
      case_number: caseNumber,
      visa_type: visaType,
      title,
      employer_name: employerName,
      employer_h2_history_count: 1,
      address: pickString(sources, ['worksiteAddr1', 'worksiteAddress', 'empAddr1']),
      city: pickString(sources, ['worksiteCity', 'empCity']),
      state: pickString(sources, ['worksiteState', 'empState']),
      hourly_wage: hourlyWage,
      weekly_hours: weeklyHours > 0 ? weeklyHours : 40,
      published_at: publishedAt,
      start_date: startDate,
      end_date: endDate,
      housing_info: housingInfo,
      description,
      requirements,
      red_flags: detectRedFlags(description, requirements),
      contact_email: pickString(sources, ['recEmail', 'applyEmail', 'pocEmail', 'empEmail']),
      contact_phone: pickString(sources, ['recPhone', 'applyPhone', 'empPhone', 'pocPhone']),
      apply_url:
        pickString(sources, ['recUrl', 'applyUrl', 'APPLY_URL']) ??
        `https://seasonaljobs.dol.gov/jobs/${encodeURIComponent(caseNumber)}`,
    });
  }

  return normalized;
}

export async function fetchActiveH2Jobs(): Promise<FetchResult> {
  const results = await Promise.allSettled([
    fetchFeed(DEFAULT_H2A_FEED, 'H-2A'),
    fetchFeed(DEFAULT_H2B_FEED, 'H-2B'),
  ]);

  const allJobs: NormalizedH2Job[] = [];
  const errors: string[] = [];

  for (const result of results) {
    if (result.status === 'fulfilled') {
      allJobs.push(...result.value);
    } else {
      const msg =
        result.reason instanceof Error ? result.reason.message : String(result.reason);
      console.error('[DOL Fetcher] Erro em um dos feeds:', msg);
      errors.push(msg);
    }
  }

  const employerCounts = new Map<string, number>();
  for (const job of allJobs) {
    const key = job.employer_name.toLowerCase();
    employerCounts.set(key, (employerCounts.get(key) ?? 0) + 1);
  }

  const jobs = allJobs.map((job) => ({
    ...job,
    employer_h2_history_count: employerCounts.get(job.employer_name.toLowerCase()) ?? 1,
  }));

  return { jobs, errors };
}