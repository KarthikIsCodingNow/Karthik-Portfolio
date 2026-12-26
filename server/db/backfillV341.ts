import { DbClient } from './client.js';
import { getSiteCustomizationV2 } from '../utils/customizationV2.js';

interface IslandSeed {
  island_key: 'profile' | 'projects' | 'certifications' | 'education' | 'skills' | 'resume';
  island_number: number;
  title: string;
  subtitle: string;
  overview_summary: string;
  detail_notes: string;
  plate_label: string;
  display_order: number;
}

function splitCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function splitAchievementList(raw: string): string[] {
  return raw
    .split('|')
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseExperienceOrg(rawOrg: string): { organization: string; location: string } {
  const parts = rawOrg.split(',').map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 3) {
    return {
      organization: `${parts[0]}, ${parts[1]}`,
      location: parts.slice(2).join(', '),
    };
  }
  return {
    organization: rawOrg.trim(),
    location: 'SRM University AP',
  };
}

/**
 * Idempotently populates experiences, skills_entries, achievements, and canonical
 * six-island section configs from verified existing portfolio records.
 * Never overwrites or duplicates rows once present.
 */
export async function ensureBackfillV341(db: DbClient, ownerId = 1): Promise<{
  insertedExperiences: number;
  insertedSkills: number;
  insertedAchievements: number;
  insertedIslands: number;
}> {
  const v2 = await getSiteCustomizationV2(db, ownerId);
  const profile = await db.queryOne<{
    full_name?: string;
    degree?: string;
    institution?: string;
    graduation_year?: string;
    objective?: string;
    availability_status?: string;
  }>(
    `SELECT full_name, degree, institution, graduation_year, objective, availability_status
     FROM portfolio_profile ORDER BY id ASC LIMIT 1`
  );

  let insertedExperiences = 0;
  let insertedSkills = 0;
  let insertedAchievements = 0;
  let insertedIslands = 0;

  const expCount = await db.queryOne<{ count: number | string }>(
    'SELECT COUNT(*) AS count FROM experiences'
  );
  if (Number(expCount?.count || 0) === 0 && v2.copy.practiceRole && v2.copy.practiceOrg) {
    const parsedOrg = parseExperienceOrg(v2.copy.practiceOrg);
    await db.execute(
      `INSERT INTO experiences (
        owner_id, role, organization, period, location, summary, tags,
        published, featured, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 0)`,
      [
        ownerId,
        v2.copy.practiceRole,
        parsedOrg.organization,
        v2.copy.practicePeriod || '',
        parsedOrg.location,
        v2.copy.practiceSummary || '',
        'Computer Vision, Sensor Fusion, 3D Point Cloud, AI/ML',
      ]
    );
    insertedExperiences += 1;
  }

  const skillCount = await db.queryOne<{ count: number | string }>(
    'SELECT COUNT(*) AS count FROM skills_entries'
  );
  if (Number(skillCount?.count || 0) === 0) {
    const groups: Array<{ category: string; items: string[] }> = [
      { category: 'languages', items: splitCommaList(v2.skills.languages || '') },
      { category: 'systems', items: splitCommaList(v2.skills.systemsAndWeb || '') },
      { category: 'ai', items: splitCommaList(v2.skills.aiAndData || '') },
    ];
    let sortIndex = 0;
    for (const group of groups) {
      for (const name of group.items) {
        await db.execute(
          `INSERT INTO skills_entries (
            owner_id, name, category, proficiency, summary,
            published, featured, sort_order
          ) VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
          [
            ownerId,
            name,
            group.category,
            'Core',
            `${group.category === 'languages' ? 'Programming language' : group.category === 'systems' ? 'Web, systems & infrastructure tool' : 'AI, computer vision & design discipline'}`,
            sortIndex < 6 ? 1 : 0,
            sortIndex,
          ]
        );
        insertedSkills += 1;
        sortIndex += 1;
      }
    }
  }

  const achCount = await db.queryOne<{ count: number | string }>(
    'SELECT COUNT(*) AS count FROM achievements'
  );
  if (Number(achCount?.count || 0) === 0) {
    const entries = splitAchievementList(v2.skills.competitiveProgramming || '');
    for (let i = 0; i < entries.length; i += 1) {
      const text = entries[i];
      await db.execute(
        `INSERT INTO achievements (
          owner_id, title, issuer, achieved_date, summary, metric,
          published, featured, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          ownerId,
          text,
          'Verified Record',
          '',
          text,
          'Milestone',
          i < 2 ? 1 : 0,
          i,
        ]
      );
      insertedAchievements += 1;
    }
  }

  const islandSeeds: IslandSeed[] = [
    {
      island_key: 'profile',
      island_number: 1,
      title: 'Profile',
      subtitle: v2.copy.heroEyebrow || 'Full-Stack & AI/Computer Vision Engineering',
      overview_summary:
        profile?.objective ||
        v2.copy.heroSubtitle ||
        'Computer Science undergraduate building full-stack and computer vision systems end to end.',
      detail_notes: `${profile?.full_name || 'Karthikeya Ganugula'} — ${profile?.degree || 'B.Tech CSE'} @ ${profile?.institution || 'SRM University AP'} (${profile?.graduation_year || '2024 - 2028'}). ${profile?.availability_status || ''}`.trim(),
      plate_label: '01 Profile',
      display_order: 1,
    },
    {
      island_key: 'projects',
      island_number: 2,
      title: 'Projects',
      subtitle: v2.copy.projectsEyebrow || 'Selected Engineering Systems',
      overview_summary:
        v2.copy.projectsHeading || 'Selected engineering systems and applied computer vision builds.',
      detail_notes: 'Open individual project cards to inspect architecture, stack, metrics, and repository links.',
      plate_label: '02 Projects',
      display_order: 2,
    },
    {
      island_key: 'certifications',
      island_number: 3,
      title: 'Certifications',
      subtitle: v2.copy.credentialsEyebrow || 'Verified Credentials',
      overview_summary: 'Technical certifications across cloud, Java, Python, machine learning, and systems engineering.',
      detail_notes: 'Browse credential issuers, verification IDs, skills tags, and certificate documents.',
      plate_label: '03 Certs',
      display_order: 3,
    },
    {
      island_key: 'education',
      island_number: 4,
      title: 'Education & Experience',
      subtitle: v2.copy.academicsHeading || 'SRM University AP & Research Experience',
      overview_summary: `${v2.copy.practiceRole || 'AI/ML & Computer Vision Intern'} at ${v2.copy.practiceOrg || 'Forest Ecology Lab, SRMAP'}.`,
      detail_notes: 'Includes university CGPA ledger, secondary schooling records, and research internship details.',
      plate_label: '04 Edu & Exp',
      display_order: 4,
    },
    {
      island_key: 'skills',
      island_number: 5,
      title: 'Skills & Achievements',
      subtitle: v2.copy.skillsHeading || 'Technical Stack & Milestones',
      overview_summary: 'Core languages, full-stack frameworks, AI/CV pipelines, and verified national/marathon achievements.',
      detail_notes: 'Organized by Programming Languages, Systems & Web, AI/Data, and Achievements.',
      plate_label: '05 Skills',
      display_order: 5,
    },
    {
      island_key: 'resume',
      island_number: 6,
      title: 'Resume & Contact',
      subtitle: v2.copy.availabilityLabel || 'Open to SWE & AI/ML Internships',
      overview_summary:
        v2.copy.footerSubcopy ||
        'Seeking software engineering, full-stack, or AI/ML internship opportunities to ship production systems.',
      detail_notes: 'Download or inspect the published LaTeX/PDF resume snapshot and direct contact channels.',
      plate_label: '06 Resume',
      display_order: 6,
    },
  ];

  for (const island of islandSeeds) {
    const existing = await db.queryOne<{ id: number }>(
      'SELECT id FROM island_sections WHERE island_key = ? LIMIT 1',
      [island.island_key]
    );
    if (!existing) {
      await db.execute(
        `INSERT INTO island_sections (
          owner_id, island_key, island_number, title, subtitle,
          overview_summary, detail_notes, plate_label, published, display_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
          ownerId,
          island.island_key,
          island.island_number,
          island.title,
          island.subtitle,
          island.overview_summary,
          island.detail_notes,
          island.plate_label,
          island.display_order,
        ]
      );
      insertedIslands += 1;
    }
  }

  return {
    insertedExperiences,
    insertedSkills,
    insertedAchievements,
    insertedIslands,
  };
}
