import { SiteCustomization } from './customization.js';

export interface ResumeProfileRow {
  full_name: string;
  email: string;
  phone: string;
  location: string;
  degree: string;
  institution: string;
  graduation_year: string;
  current_cgpa: number | null;
  cgpa_scale: number;
  current_semester: string;
  availability_status: string;
  objective: string;
  inter_institution: string;
  inter_board: string;
  inter_stream: string;
  inter_score: string;
  inter_year: string;
  school_institution: string;
  school_board: string;
  school_score: string;
  school_year: string;
}

export interface ResumeCgpaRow {
  semester_label: string;
  sgpa: number;
  cgpa: number;
  credits: number | null;
  recorded_date: string;
}

export interface ResumeProjectRow {
  title: string;
  period: string;
  category: string;
  summary: string;
  stack: string;
  metric: string;
  repo_url: string;
}

export interface ResumeCertificateRow {
  title: string;
  kind: string;
  issuer: string;
  issued_date: string;
  credential_id: string;
  credential_url: string;
  skills: string;
}

export interface ResumeInput {
  profile: ResumeProfileRow;
  cgpaHistory: ResumeCgpaRow[];
  projects: ResumeProjectRow[];
  certificates: ResumeCertificateRow[];
  customization: SiteCustomization;
  generatedAt?: Date;
}

export interface ResumeSummaryJson {
  projectCount: number;
  certCount: number;
  cgpaText: string;
  generatedAtIso: string;
  generatedAt: string;
  profile: {
    fullName: string;
    email: string;
    phone: string;
    location: string;
    degree: string;
    institution: string;
    graduationYear: string;
    currentCgpa: number | null;
    cgpaScale: number;
    currentSemester: string;
    objective: string;
    interInstitution: string;
    interBoard: string;
    interStream: string;
    interScore: string;
    interYear: string;
    schoolInstitution: string;
    schoolBoard: string;
    schoolScore: string;
    schoolYear: string;
  };
  practice: {
    role: string;
    org: string;
    period: string;
    summary: string;
  };
  links: {
    githubUrl: string;
    linkedinUrl: string;
    websiteUrl: string;
  };
  skills: {
    languages: string;
    systemsAndWeb: string;
    aiAndData: string;
    competitiveProgramming: string;
  };
  cgpaHistory: {
    semesterLabel: string;
    sgpa: number;
    cgpa: number;
    credits: number | null;
  }[];
  projects: {
    title: string;
    period: string;
    category: string;
    summary: string;
    stack: string;
    metric: string;
    repoUrl: string;
  }[];
  certificates: {
    title: string;
    kind: string;
    issuer: string;
    issuedDate: string;
    credentialId: string;
  }[];
}

export interface GeneratedResumeResult {
  latexSource: string;
  createdDateLabel: string;
  versionLabel: string;
  summaryJson: string;
}

/**
 * Escapes arbitrary portfolio text for safe TeX/LaTeX compilation without
 * permitting raw command injection inside generated resume fields.
 */
export function escapeLatex(input: string | null | undefined): string {
  const raw = String(input ?? '').trim();
  if (!raw) return '';
  return raw
    .replace(/\r?\n+/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/—/g, '---')
    .replace(/–/g, '--')
    .replace(/·/g, '$\\cdot$')
    .replace(/•/g, '$\\bullet$')
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

function escapeHrefUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
    return u.toString().replace(/[%#&]/g, (c) => `\\${c}`);
  } catch {
    return '';
  }
}

export function formatResumeDateLabel(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function buildResumeLatex(input: ResumeInput): GeneratedResumeResult {
  const now = input.generatedAt ?? new Date();
  const createdDateLabel = formatResumeDateLabel(now);
  const stampCompact = now.toISOString().slice(0, 10).replace(/-/g, '.');
  const timeCompact = now.toISOString().slice(11, 16).replace(':', '');
  const versionLabel = `v${stampCompact}-${timeCompact}`;

  const { profile, cgpaHistory, projects, certificates, customization } = input;
  const fullName = escapeLatex(profile.full_name || 'Karthikeya Ganugula');
  const email = (customization.contactEmail || profile.email || '').trim();
  const phone = (customization.contactPhone || profile.phone || '').trim();
  const location = escapeLatex(profile.location || 'Vijayawada / Amaravati, India');

  const cgpaText =
    profile.current_cgpa !== null && profile.current_cgpa !== undefined
      ? `${profile.current_cgpa.toFixed(2)} / ${profile.cgpa_scale}`
      : 'In Progress';

  const socialItems: string[] = [];
  const githubSafe = escapeHrefUrl(customization.githubUrl);
  const linkedinSafe = escapeHrefUrl(customization.linkedinUrl);
  const leetcodeSafe = escapeHrefUrl(customization.leetcodeUrl);
  if (email) {
    socialItems.push(`\\href{mailto:${escapeLatex(email)}}{${escapeLatex(email)}}`);
  }
  if (phone) {
    socialItems.push(escapeLatex(phone));
  }
  if (linkedinSafe) {
    socialItems.push(`\\href{${linkedinSafe}}{\\textit{LinkedIn}}`);
  }
  if (githubSafe) {
    socialItems.push(`\\href{${githubSafe}}{\\textit{GitHub}}`);
  }
  if (leetcodeSafe) {
    socialItems.push(`\\href{${leetcodeSafe}}{\\textit{LeetCode}}`);
  }
  socialItems.push(location);

  const lines: string[] = [
    `% Monochrome ATS Resume with Blue Section Headings — Generated ${createdDateLabel}`,
    '\\documentclass[10.5pt,letterpaper]{article}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage[T1]{fontenc}',
    '\\usepackage[margin=0.52in]{geometry}',
    '\\usepackage{xcolor}',
    '\\usepackage{titlesec}',
    '\\usepackage{enumitem}',
    '\\usepackage{fancyhdr}',
    '\\usepackage[hidelinks]{hyperref}',
    '',
    '% Palette: strictly monochrome body/rules with crisp royal blue major headings',
    '\\definecolor{headingblue}{RGB}{22, 74, 148}',
    '\\definecolor{inkblack}{RGB}{18, 18, 22}',
    '\\definecolor{mutedink}{RGB}{75, 78, 86}',
    '',
    '\\pagestyle{fancy}',
    '\\fancyhf{}',
    '\\renewcommand{\\headrulewidth}{0pt}',
    `\\fancyfoot[R]{\\color{mutedink}\\footnotesize\\textit{Generated on ${escapeLatex(createdDateLabel)}}}`,
    '\\setlength{\\parindent}{0pt}',
    '\\setlength{\\parskip}{2pt}',
    '',
    '\\titleformat{\\section}{\\color{headingblue}\\large\\bfseries\\uppercase}{}{0em}{}[\\color{headingblue}\\titlerule]',
    '\\titlespacing*{\\section}{0pt}{8pt}{4pt}',
    '\\setlist[itemize]{noitemsep, topsep=2pt, leftmargin=1.35em}',
    '',
    '\\begin{document}',
    '\\color{inkblack}',
    '',
    '%---------- HEADER ----------',
    '\\begin{center}',
    `  {\\color{headingblue}\\Huge\\bfseries ${fullName}}\\\\[4pt]`,
    `  {\\small ${socialItems.join(' \\enspace$\\cdot$\\enspace ')}}`,
    '\\end{center}',
    '\\vspace{2pt}',
  ];

  if (profile.objective?.trim()) {
    lines.push(
      `{\\small\\textit{${escapeLatex(profile.objective)}}}`,
      '\\vspace{2pt}'
    );
  }

  // EDUCATION
  lines.push(
    '',
    '%---------- EDUCATION ----------',
    '\\section{Education}',
    `\\textbf{${escapeLatex(profile.institution)}} \\hfill \\textit{${escapeLatex(profile.graduation_year)}}\\\\`,
    `\\textit{${escapeLatex(profile.degree)}} \\hfill \\textbf{CGPA: ${escapeLatex(cgpaText)}} (${escapeLatex(profile.current_semester)})\\\\[3pt]`
  );

  if (cgpaHistory.length > 0) {
    const semSummary = cgpaHistory
      .slice(0, 6)
      .map(
        (g) =>
          `\\textbf{${escapeLatex(g.semester_label)}}: ${g.sgpa.toFixed(2)} SGPA`
      )
      .join(' \\enspace$\\cdot$\\enspace ');
    lines.push(`{\\small \\textit{Semester Trajectory:} ${semSummary}}\\\\[3pt]`);
  }

  lines.push(
    `\\textbf{${escapeLatex(profile.inter_institution)}} \\hfill \\textit{${escapeLatex(profile.inter_year)}}\\\\`,
    `\\textit{${escapeLatex(profile.inter_board)}${profile.inter_stream ? ` (${escapeLatex(profile.inter_stream)})` : ''}} \\hfill \\textbf{Score: ${escapeLatex(profile.inter_score)}}\\\\[3pt]`,
    `\\textbf{${escapeLatex(profile.school_institution)}} \\hfill \\textit{${escapeLatex(profile.school_year)}}\\\\`,
    `\\textit{${escapeLatex(profile.school_board)}} \\hfill \\textbf{Score: ${escapeLatex(profile.school_score)}}`
  );

  // EXPERIENCE
  if (customization.internshipTitle?.trim()) {
    lines.push(
      '',
      '%---------- EXPERIENCE ----------',
      '\\section{Experience}',
      `\\textbf{${escapeLatex(customization.internshipTitle)}} \\hfill \\textit{${escapeLatex(customization.internshipMeta)}}\\\\`,
      '\\begin{itemize}',
      `  \\item ${escapeLatex(customization.internshipSummary)}`
    );
    if (customization.internshipTags?.trim()) {
      lines.push(
        `  \\item \\textit{Technologies:} ${escapeLatex(customization.internshipTags)}`
      );
    }
    lines.push('\\end{itemize}');
  }

  // PROJECTS
  if (projects.length > 0) {
    lines.push('', '%---------- PROJECTS ----------', '\\section{Projects}');
    for (const proj of projects.slice(0, 8)) {
      const repoHref = escapeHrefUrl(proj.repo_url);
      const titlePart = repoHref
        ? `\\textbf{${escapeLatex(proj.title)}} \\enspace{\\small(\\href{${repoHref}}{\\textit{Repository}})}`
        : `\\textbf{${escapeLatex(proj.title)}}`;
      const metaRight = [proj.category, proj.period].filter(Boolean).map(escapeLatex).join(' $\\cdot$ ');
      lines.push(`${titlePart} \\hfill \\textit{${metaRight}}\\\\`);
      lines.push('\\begin{itemize}');
      if (proj.summary?.trim()) {
        lines.push(`  \\item ${escapeLatex(proj.summary)}`);
      }
      if (proj.metric?.trim()) {
        lines.push(`  \\item \\textbf{Outcome / Benchmark:} ${escapeLatex(proj.metric)}`);
      }
      if (proj.stack?.trim()) {
        lines.push(`  \\item \\textit{Stack:} ${escapeLatex(proj.stack)}`);
      }
      lines.push('\\end{itemize}');
    }
  }

  // TECHNICAL SKILLS & RECORDS
  lines.push(
    '',
    '%---------- TECHNICAL SKILLS & ACHIEVEMENTS ----------',
    '\\section{Technical Skills \\& Achievements}',
    '\\begin{itemize}',
    '  \\item \\textbf{Languages:} JavaScript, TypeScript, C, Python, Java, HTML5, CSS',
    '  \\item \\textbf{AI / Computer Vision:} Machine Learning, Computer Vision, TensorFlow, PyTorch, OpenCV, Algorithms \\& Data Structures',
    '  \\item \\textbf{Web \\& Cloud:} React, Node.js, Express, PostgreSQL, Neon, SQLite, Vercel, Git/GitHub',
    '  \\item \\textbf{Honors \\& Athletic Records:} \\textit{India Book of Records} (8 levels of Hindi language exams by age 11; equivalent Sanskrit exams); National-level Chess, Karate (State 2nd Place, Nationals Selection), Taekwondo (1st Place AP Inter-School), 10K Endurance Run (8:12/km)',
    '\\end{itemize}'
  );

  // CERTIFICATIONS & CREDENTIALS
  if (certificates.length > 0) {
    lines.push(
      '',
      '%---------- CERTIFICATIONS & BADGES ----------',
      '\\section{Certifications \\& Credentials}',
      '\\begin{itemize}'
    );
    for (const cert of certificates.slice(0, 12)) {
      const credLink = escapeHrefUrl(cert.credential_url);
      const linkSuffix = credLink
        ? ` \\enspace{\\small(\\href{${credLink}}{\\textit{Verify}})}`
        : '';
      const idSuffix = cert.credential_id?.trim()
        ? ` $\\cdot$ ID: ${escapeLatex(cert.credential_id)}`
        : '';
      lines.push(
        `  \\item \\textbf{${escapeLatex(cert.title)}} --- \\textit{${escapeLatex(cert.issuer)}} (${escapeLatex(cert.issued_date)}${idSuffix})${linkSuffix}`
      );
    }
    lines.push('\\end{itemize}');
  }

  lines.push('', '\\end{document}', '');

  const summaryPayload: ResumeSummaryJson = {
    projectCount: projects.length,
    certCount: certificates.length,
    cgpaText,
    generatedAtIso: now.toISOString(),
    generatedAt: now.toISOString(),
    profile: {
      fullName: profile.full_name,
      email,
      phone,
      location: profile.location,
      degree: profile.degree,
      institution: profile.institution,
      graduationYear: profile.graduation_year,
      currentCgpa: profile.current_cgpa,
      cgpaScale: profile.cgpa_scale,
      currentSemester: profile.current_semester,
      objective: profile.objective,
      interInstitution: profile.inter_institution,
      interBoard: profile.inter_board,
      interStream: profile.inter_stream,
      interScore: profile.inter_score,
      interYear: profile.inter_year,
      schoolInstitution: profile.school_institution,
      schoolBoard: profile.school_board,
      schoolScore: profile.school_score,
      schoolYear: profile.school_year,
    },
    practice: {
      role: customization.internshipTitle || 'AI/ML & Computer Vision Intern',
      org: customization.internshipMeta || 'Forest Ecology Lab, SRMAP, Amaravati',
      period: '',
      summary: customization.internshipSummary || '',
    },
    links: {
      githubUrl: customization.githubUrl || '',
      linkedinUrl: customization.linkedinUrl || '',
      websiteUrl: 'https://karthikeyag.vercel.app',
    },
    skills: {
      languages: 'JavaScript, TypeScript, C, Python, Java, HTML5, CSS',
      systemsAndWeb: 'React, Node.js, Express, PostgreSQL, Neon, SQLite, Vercel, Git/GitHub',
      aiAndData: 'Machine Learning, Computer Vision, TensorFlow, PyTorch, OpenCV, Algorithms & Data Structures',
      competitiveProgramming:
        'India Book of Records (8 levels of Hindi & Sanskrit exams by age 11); National-level Chess, Karate (State 2nd Place), Taekwondo (1st Place AP Inter-School), 10K Endurance Run (8:12/km)',
    },
    cgpaHistory: cgpaHistory.map((c) => ({
      semesterLabel: c.semester_label,
      sgpa: c.sgpa,
      cgpa: c.cgpa,
      credits: c.credits,
    })),
    projects: projects.map((p) => ({
      title: p.title,
      period: p.period,
      category: p.category,
      summary: p.summary,
      stack: p.stack,
      metric: p.metric,
      repoUrl: p.repo_url,
    })),
    certificates: certificates.map((c) => ({
      title: c.title,
      kind: c.kind,
      issuer: c.issuer,
      issuedDate: c.issued_date,
      credentialId: c.credential_id,
    })),
  };
  const summaryJson = JSON.stringify(summaryPayload);

  return {
    latexSource: lines.join('\n'),
    createdDateLabel,
    versionLabel,
    summaryJson,
  };
}
